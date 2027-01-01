import { formatCOP } from '@cuentasbot/shared';
import { answersDaily, DailySkill, followsQuestion, keepsIt, onlyDaily, onlyWhere } from './daily.js';
import { asksModel, isRecording } from './meetings.js';
import type { Made, Place } from './move.js';
import type { Deps, Outgoing, Store, WalletMemory } from './ports.js';
import type { DueReport } from './report.js';
import { clip, normalize } from './text.js';
import { answersWallet, debtOfOthers, paysDebt, WalletSkill, walletMemory } from './wallet.js';

/**
 * Hey Pascal paid (ADR-075): CuentaFacil configurations of the person are free (owner, 2026-11-28).
 * Settles their pending configuration charges as free and returns the ids of the charges it waived. During the
 * trial the configuration is still charged; paying Hey Pascal later waives it here or in the database.
 */
export async function waiveSetupsForHey(store: Store, userId: string): Promise<string[]> {
  if (!(await store.getHeySettings(userId)).enabled) return [];
  if (!(await store.getHeyState(userId)).paid) return [];
  const waived: string[] = [];
  for (const c of await store.listContracts(userId)) {
    const charge = await store.findCharge(c.id, 'setup', null);
    if (charge?.status !== 'pending') continue;
    await store.settleCharge(charge.id, 'free', 'hey_pascal');
    waived.push(charge.id);
  }
  return waived;
}

export const HEY_SETUP_FREE =
  '🎁 Con tu suscripción a Hey Pascal la configuración de tus contratos no tiene costo.';

// ---------------------------------------------------------------------------------------------------------
// Router (ADR-075): which skill a message is for. CuentaFacil keeps working exactly as before; Hey Pascal
// only answers what is clearly its own while Pascal waits for nothing (idle), and only in the
// person's own account: while a gestor works someone else's, only CuentaFacil answers (ADR-087).
// ---------------------------------------------------------------------------------------------------------

export const HEY_PRICE = 19_900;

const HELLO = /^(hey|hola) pascal$|^menu hey( pascal)?$/;
const SUBSCRIPTION = /\b(mi suscripcion|suscripcion de hey|mi plan de hey)\b/;
const TRIAL = /\b(probar hey pascal|prueba gratis de hey|activar (la )?prueba)\b/;
const WALLET = /^(hey pascal )?wallet$/;
const MAILBOX =
  /^(hey pascal )?((cual es|dame|quiero|ver|muestrame) )?((mi|el|un) )?(correo|direccion)( de| para)( reenviar)?( mis| las)? facturas$/;
const ONLY_WALLET = /\btopes?\b|\bpagos? fijos?\b|\bmis metas\b|\bmetas? de ahorro\b|\bmis deudas\b/;

const WALLET_HELP =
  /^(como|que|para que)\b.*\b(hacer|hace|funciona|sirve|usa|uso)\b.*\bwallet$|^(ayuda|que es) (de |con )?wallet$/;
/** Nothing to do but be kind: never «con eso no te puedo ayudar» (ADR-108). */
const THANKS =
  /^((ok|listo|bueno|vale|perfecto|dale|excelente|super|muy bien) )*((muchas|mil|muchisimas) )?gracias( (pascal|muy amable|por todo|por (la|tu) ayuda|de verdad))*$|^(que )?(chevere|genial|excelente|buenisimo|bacano|super)( pascal)?$/;
const LAUGH = /^(j[aeiou]){2,}j?$/;
const EMOJI = /^(\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200D|\s)+$/u;
/** A skill that found nothing for it in the message. */
const nothing = (o: Outgoing): boolean => o.type === 'text' && o.text.startsWith('🤔 No alcancé a entender');

const HAPPY =
  /^(muy )?(feliz|felices) (ano|navidad|dia|semana|fin de semana|fiestas|noche|tarde|cumpleanos)( (nuevo|pascal|para ti|y prospero ano))*$/;
const ROBOT =
  /^(pascal )?(tu )?(eres|es|sos|hablo con|estoy hablando con|me responde) (tu )?(un |una )?(robot|bot|maquina|persona|humano|ia|inteligencia artificial|persona real)( o (un |una )?(robot|bot|maquina|persona|humano|persona real))?$/;
/** «Hoy hice visitas y mañana a las 8 tengo comité»: what was done, and what is still to come (ADR-113). */
const DONE_AND_TO_COME =
  /^(.*\b(?:hoy|ayer|hice|hicimos|fui|realic[eé]|asist[ií]|particip[eé]|apoy[eé]|visit[eé])\b.*?)[,;.]?\s+y\s+((?:(?:para|el|la|este|esta)\s+)?(?:pr[oó]xim[oa]\s+)?(?:mañana|pasado mañana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b.*\b(?:tengo|hay|toca|tenemos|debo|voy)\b.*)$/iu;
export const doneAndToCome = (text: string): { done: string; next: string } | null => {
  const m = DONE_AND_TO_COME.exec(text.trim());
  return m ? { done: m[1]!.trim(), next: m[2]!.trim() } : null;
};
const STILL_TO_COME =
  /^(?!.*\b(ayer|hoy hice|hice|fui|realice|asisti)\b).*(?<!\b(la|de|por|cada) )\b(manana|proxim[oa]|que viene)\b/;

/** Below this the router asks, only between personal money and the contract. */
const ROUTE_SURE = 0.6;

const PAY_MONTH = { id: 'hey:pay:month', title: 'Pagar 1 mes' };

/** After an approved subscription payment (worker, Wompi event). */
export function heyPaidText(product: 'month' | 'year' | 'recording_pack', endsAt: string | null): string {
  if (product === 'recording_pack') return '✅ Recibí tu pago: sumé 120 minutos de grabación a este mes.';
  return `✅ Recibí tu pago. Tu suscripción a *Hey Pascal* está activa hasta el ${endsAt ? longDate(endsAt) : 'final del periodo'}.`;
}

export interface HeyInput {
  userId: string;
  text: string | null;
  replyId: string | null;
  /** Pascal is not in the middle of a CuentaFacil flow. */
  idle: boolean;
  /** Name of the person whose accounts a gestor is working (ADR-042); `userId` is always who writes. */
  forOther: string | null;
  /** What Wallet remembers of the conversation; it is updated in place (ADR-088). */
  memory: WalletMemory;
  /** A CuentaFacil command the message matched, if any. */
  command: string | null;
  /** The text came from a voice note. */
  fromVoice?: boolean;
  /** WhatsApp number writing (for the payment link). */
  phone?: string;
}

export interface HeyResult {
  handled: boolean;
  out: Outgoing[];
  /** The person chose CuentaFacil from the Hey Pascal menu: start the contract setup. */
  startSetup?: boolean;
  /** It could be personal money or contract work: the text waits for the answer (ADR-087). */
  ask?: string;
  /** «Es de mi informe»: a photo Wallet took as a receipt goes on to CuentaFacil. */
  photo?: { data: Buffer; mime: string };
  /** Daily took one part of the message; this is what is left for CuentaFacil (ADR-113). */
  rest?: string;
  /** «Es una nota de voz»: a long audio that is not a meeting goes on as a voice note (ADR-099). */
  audio?: { data: Buffer; mime: string };
}

const NOT_MINE: HeyResult = { handled: false, out: [] };

const SKILL_NAMES: Record<'wallet' | 'daily' | 'documents', string> = {
  wallet: '💰 *Pascal Wallet* (tus finanzas: gastos, ingresos, préstamos y facturas)',
  daily: '📅 *Pascal Daily* (tu agenda, tareas, recordatorios y actas de reuniones)',
  documents: '✍️ *Firmar y convertir PDF* con Pascal Sign y PascalPDF',
};

const longDate = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));

const looksXml = (data: Buffer) => /^(\uFEFF|ï»¿)?\s*</.test(data.subarray(0, 40).toString('latin1'));

const heyText = (t: string): Outgoing => ({ type: 'text', text: t });
const heyButtons = (t: string, items: { id: string; title: string }[]): Outgoing => ({
  type: 'buttons',
  text: t,
  buttons: items.slice(0, 3),
});

const placeQuestion = (text: string, hasContracts: boolean): Outgoing =>
  heyButtons(
    `🤔 ¿Dónde va «${clip(text, 80)}»? Todavía no lo anoté.\n\n💰 *Wallet*: tu plata\n📅 *Daily*: tu agenda y tus tareas${hasContracts ? '\n📄 *CuentaFacil*: lo que hiciste en tu contrato' : ''}`,
    [
      { id: 'hey:to:wallet', title: '💰 Wallet' },
      { id: 'hey:to:daily', title: '📅 Daily' },
      ...(hasContracts ? [{ id: 'hey:to:cf', title: '📄 CuentaFacil' }] : []),
    ],
  );

export class HeyPascal {
  private readonly wallet: WalletSkill;
  private readonly daily: DailySkill;

  constructor(
    private readonly deps: Pick<
      Deps,
      | 'store'
      | 'ai'
      | 'clock'
      | 'newId'
      | 'warn'
      | 'payments'
      | 'invoiceMailDomain'
      | 'walletFile'
      | 'recordingSeconds'
      | 'meetingFiles'
    >,
  ) {
    this.wallet = new WalletSkill(deps);
    this.daily = new DailySkill(deps);
  }

  /** Wallet and Daily need the trial or a paid subscription. */
  private async hasAccess(userId: string): Promise<boolean> {
    const st = await this.deps.store.getHeyState(userId);
    return st.status === 'trial' || st.status === 'active';
  }

  async enabled(userId: string | null): Promise<boolean> {
    return (await this.deps.store.getHeySettings(userId)).enabled;
  }

  /** First message after accepting the data policy: what Pascal does, to choose. */
  welcome(): Outgoing[] {
    return [heyText('✅ ¡Gracias! Soy Pascal, el asistente de PascalIA.'), this.menu()];
  }

  menu(): Outgoing {
    return {
      type: 'list',
      text: '¿Qué quieres hacer? Puedes escogerlo aquí o escribirme (o mandarme una nota de voz) lo que necesitas.\n\nSi anoto algo donde no era, dime «esto va en Daily» (o en Wallet, o en CuentaFacil) y lo muevo.',
      button: 'Ver opciones',
      rows: [
        { id: 'hey:wallet', title: '💰 Wallet', description: 'Tus gastos, ingresos, facturas y extractos' },
        { id: 'hey:daily', title: '📅 Daily', description: 'Agenda, tareas, recordatorios y actas' },
        {
          id: 'hey:cf',
          title: '📄 CuentaFacil',
          description: 'Tu cuenta de cobro de cada mes',
        },
        { id: 'hey:docs', title: '✍️ Firmar y PDF', description: 'Firmar, pedir firmas y convertir a PDF' },
        { id: 'hey:status', title: '⚙️ Mi suscripción', description: 'Hey Pascal: prueba, plan y pagos' },
      ],
    };
  }

  /** Files of a mail forwarded to the person's address (ADR-086). Null without Wallet. */
  async mail(
    userId: string,
    files: { data: Buffer; mime: string }[],
  ): Promise<{ out: Outgoing[]; found: boolean } | null> {
    if (!(await this.enabled(userId)) || !(await this.hasAccess(userId))) return null;
    const out: Outgoing[] = [];
    const memory = walletMemory(null, this.deps.clock.now());
    for (const f of files) {
      const got =
        (await this.wallet.statement(userId, { ...f, filename: null }, memory)) ??
        (f.mime === 'application/pdf'
          ? await this.wallet.receipt(userId, { ...f, caption: null }, false, memory)
          : await this.wallet.invoices(userId, f.data, memory));
      out.push(...(got ?? []));
    }
    return { out, found: out.length > 0 };
  }

  /** An audio that can be a meeting (ADR-099); not handled: a voice note like any other. */
  async recording(input: {
    userId: string;
    data: Buffer;
    mime: string;
    voice: boolean;
    forOther: boolean;
    memory: WalletMemory;
  }): Promise<HeyResult> {
    if (input.forOther || !(await this.enabled(input.userId)) || !(await this.hasAccess(input.userId)))
      return NOT_MINE;
    const out = await this.daily.meetings.receive(input.userId, input, input.memory);
    return out ? { handled: true, out } : NOT_MINE;
  }

  /** A photo (or, without contracts, a file) that arrives with nothing pending: a receipt for Wallet? (ADR-084) */
  async file(input: {
    userId: string;
    data: Buffer;
    mime: string;
    caption: string | null;
    filename: string | null;
    forOther: boolean;
    memory: WalletMemory;
  }): Promise<HeyResult> {
    const { store } = this.deps;
    if (input.forOther || !(await this.enabled(input.userId)) || !(await this.hasAccess(input.userId)))
      return NOT_MINE;
    const image = input.mime.startsWith('image/');
    if (isRecording(input.mime, input.filename)) return this.recording({ ...input, voice: false });
    // The Word model of their minutes, when they were asked for it or say so (ADR-100).
    const model = await this.daily.meetings.model(input.userId, input, input.memory);
    if (model) return { handled: true, out: model };
    // «Revisa este documento, hazme un resumen…» (ADR-095): before anything else tries to read it.
    const request = this.daily.wantsReading(input.memory, input.caption);
    if (request) {
      const out = await this.daily.document(input.userId, input, request, input.memory);
      if (out) return { handled: true, out };
    }
    const contractor = (await store.listContracts(input.userId)).length > 0;
    if (!image) {
      try {
        // A locked PDF of a contractor can be a support: it is theirs to say that it is a statement.
        const sure = !contractor || /extracto|estado de cuenta/i.test(`${input.caption} ${input.filename}`);
        const out = await this.wallet.statement(input.userId, input, input.memory, sure);
        if (out) return { handled: true, out };
      } catch (e) {
        this.deps.warn?.('wallet.statement_failed', { userId: input.userId, error: String(e) });
        return {
          handled: true,
          out: [heyText('😕 No pude leer ese extracto. Envíamelo de nuevo en unos minutos.')],
        };
      }
    }
    // The XML of an electronic invoice can only be that, also from contractors (ADR-085).
    const zip = input.data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4]));
    const mime = input.mime.toLowerCase();
    if (!image && !mime.includes('officedocument') && (zip || looksXml(input.data))) {
      try {
        const out = await this.wallet.invoices(input.userId, input.data, input.memory);
        if (out) return { handled: true, out };
      } catch (e) {
        this.deps.warn?.('wallet.invoice_failed', { userId: input.userId, error: String(e) });
        return {
          handled: true,
          out: [heyText('😕 No pude leer esa factura. Envíamela de nuevo en unos minutos.')],
        };
      }
      if (contractor) return NOT_MINE;
      return {
        handled: true,
        out: [
          heyText(
            'En ese archivo no encontré ninguna factura electrónica de la DIAN. Envíame el ZIP tal como llegó a tu correo, o una foto de la factura.',
          ),
        ],
      };
    }
    // Contractors' files are the supports of their account.
    if (!image && (contractor || input.mime.split(';')[0] !== 'application/pdf')) return NOT_MINE;
    try {
      const out = await this.wallet.receipt(input.userId, input, contractor, input.memory);
      if (out) return { handled: true, out };
    } catch (e) {
      this.deps.warn?.('wallet.receipt_failed', { userId: input.userId, error: String(e) });
      if (!contractor)
        return {
          handled: true,
          out: [heyText('😕 No pude leer esa foto. Envíamela de nuevo en unos minutos.')],
        };
    }
    if (contractor) return NOT_MINE;
    // Not about money: a letter, a summons…
    const read = await this.daily.document(input.userId, input, null, input.memory);
    if (read) return { handled: true, out: read };
    return {
      handled: true,
      out: [
        heyText('No veo un recibo ni una factura ahí. Envíame la foto completa, con el total a la vista.'),
      ],
    };
  }

  async route(input: HeyInput): Promise<HeyResult> {
    if (!(await this.enabled(input.userId))) return NOT_MINE;
    if (input.forOther !== null) return this.whileManaging(input, input.forOther);
    if (input.replyId?.startsWith('wal:')) {
      if (!(await this.hasAccess(input.userId))) return this.skill(input.userId, 'wallet');
      if (input.replyId.startsWith('wal:rcf:')) {
        const photo = await this.wallet.takeBackPhoto(input.userId, input.replyId.slice(8));
        return photo
          ? { handled: true, out: [heyText('↩️ Listo, no es un gasto.')], photo }
          : { handled: true, out: [heyText('Esa foto ya no está guardada. Envíamela de nuevo.')] };
      }
      return { handled: true, out: await this.wallet.onReply(input.userId, input.replyId, input.memory) };
    }
    if (input.replyId?.startsWith('dai:')) {
      if (!(await this.hasAccess(input.userId))) return this.skill(input.userId, 'daily');
      if (input.replyId.startsWith('dai:mnote:')) {
        const audio = await this.daily.meetings.takeBack(input.userId, input.replyId.slice(10));
        return audio
          ? { handled: true, out: [], audio }
          : { handled: true, out: [heyText('Esa grabación ya no está guardada. Envíamela de nuevo.')] };
      }
      return { handled: true, out: await this.daily.onReply(input.userId, input.replyId, input.memory) };
    }
    const reply = input.replyId?.startsWith('hey:') ? input.replyId.slice(4) : null;
    if (reply?.startsWith('pay:')) return this.pay(input.userId, reply.slice(4), input.phone ?? '');
    if (reply) return this.onReply(input.userId, reply);
    if (!input.idle) return NOT_MINE;
    const t = input.text ? normalize(input.text).trim() : '';
    if (!t && /^[¿?¡!.\s]+$/.test(input.text ?? '') && /\?/.test(input.text ?? ''))
      return {
        handled: true,
        out: [
          heyButtons('🙂 ¿En qué te ayudo? Escríbeme lo que necesitas o mira las opciones.', [
            { id: 'hey:menu', title: 'Ver opciones' },
          ]),
        ],
      };
    if (!t) return NOT_MINE;
    if (ROBOT.test(t))
      return {
        handled: true,
        out: [
          heyText(
            '🤖 Soy Pascal, un asistente automático de PascalIA; no soy una persona. Si prefieres hablar con alguien del equipo, escribe *soporte*.',
          ),
        ],
      };
    if (HAPPY.test(t))
      return { handled: true, out: [heyText('🎉 ¡Igualmente! Aquí estoy para lo que necesites.')] };
    const follow = await this.afterLast(input, t);
    if (follow) return { handled: true, out: follow };
    if (HELLO.test(t)) return { handled: true, out: [this.menu()] };
    if (SUBSCRIPTION.test(t)) return this.status(input.userId);
    if (TRIAL.test(t)) return this.startTrial(input.userId);
    if (THANKS.test(t) || LAUGH.test(t) || EMOJI.test(t))
      return {
        handled: true,
        out: [heyText(THANKS.test(t) ? '😊 ¡Con gusto! Aquí estoy para lo que necesites.' : '😊')],
      };
    if (WALLET.test(t) || WALLET_HELP.test(t)) return this.skill(input.userId, 'wallet');

    // «mi correo de facturas» (ADR-086): the whole message, so notes about work that mention mail do not match.
    if (MAILBOX.test(t.replace(/[¿?¡!.]/g, '').trim()) && (await this.hasAccess(input.userId)))
      return { handled: true, out: await this.wallet.mailbox(input.userId) };

    // «Sí» to the statement that waits (ADR-089).
    const yes = /^(si|sip|dale|listo|ok|okay|claro|de una|anota(los|las|lo)?|si,? anota(los|las|lo)?)[.!]*$/;
    const no = /^(no|nop|no gracias|cancela(r)?|no (los|las|lo) anotes)[.!]*$/;
    if (input.memory.statement && (yes.test(t) || no.test(t)) && (await this.hasAccess(input.userId)))
      return {
        handled: true,
        out: await this.wallet.onReply(
          input.userId,
          `wal:${yes.test(t) ? 'stok' : 'stno'}:${input.memory.statement}`,
          input.memory,
        ),
      };

    // «Quiero hacer un acta», «mis actas», or the correction of a draft (ADR-099).
    if ((!input.command || asksModel(input.text ?? '')) && (await this.hasAccess(input.userId))) {
      const out = await this.daily.meetings.text(input.userId, input.text ?? '', input.memory);
      if (out) return { handled: true, out };
    }

    // «Revisa este documento» before sending it, or «anótalo» after (ADR-095).
    if (!input.command && (await this.hasAccess(input.userId))) {
      const out = await this.daily.aboutDocument(input.userId, input.text ?? '', input.memory);
      if (out) return { handled: true, out };
    }

    // The agenda (ADR-092): its own words, or the answer to «¿a qué hora?».
    const answer = answersDaily(input.memory, input.text ?? '');
    if (input.memory.daily) input.memory.daily.asked = false;
    if ((answer || (!input.command && onlyDaily(input.text ?? ''))) && (await this.hasAccess(input.userId)))
      return {
        handled: true,
        out: await this.daily.handle(input.userId, input.text ?? '', input.memory, answer),
      };

    // «¿Cuánto debo?» is CuentaFacil's for contractors, unless they keep debts in Wallet (ADR-093).
    if (
      input.command === 'payments' &&
      /^(cuanto|que|a quien) (le )?debo$/.test(t.replace(/[¿?¡!.]/g, '').trim()) &&
      (await this.hasAccess(input.userId))
    ) {
      const debts = await this.wallet.debts(input.userId);
      if (debts)
        return {
          handled: true,
          out: [
            debts,
            heyText('Si preguntas por lo que le debes a CuentaFacil, escribe «pagos pendientes».'),
          ],
        };
    }

    // «Carlos debe 25.000 a Carolina»: neither is the person, so Pascal asks (ADR-102).
    const others = input.command ? null : debtOfOthers(input.text ?? '');
    if (others && (await this.hasAccess(input.userId))) {
      input.memory.saying = input.text ?? '';
      return { handled: true, out: await this.wallet.othersDebt(input.userId, others) };
    }

    // Words only Wallet uses: «¿cómo voy con mis topes?» would otherwise be CuentaFacil's «cómo voy».
    if (
      (ONLY_WALLET.test(t) || paysDebt(input.text ?? '') || answersWallet(input.memory, input.text ?? '')) &&
      (await this.hasAccess(input.userId))
    )
      return {
        handled: true,
        out: await this.wallet.handle(input.userId, input.text ?? '', input.fromVoice === true, input.memory),
      };

    const hasContracts = (await this.deps.store.listContracts(input.userId)).length > 0;
    // Greetings and "menú" show everything Pascal does (ADR-087); "ayuda" is CuentaFacil's for contractors.
    if (input.command === 'menu' || (input.command === 'help' && !hasContracts))
      return { handled: true, out: [this.menu()] };
    if (input.command) return NOT_MINE;

    let skills: string[];
    let sure: boolean;
    try {
      const r = await this.deps.ai.routeMessage(input.text ?? '', {
        contractor: hasContracts,
        recent: (await this.wallet.recent(input.userId, input.memory)).map((x) => x.line),
        agenda: (await this.daily.known(input.userId, input.memory)).slice(0, 15).map((x) => x.line),
      });
      skills = r.skills;
      sure = r.confidence >= ROUTE_SURE;
    } catch (e) {
      this.deps.warn?.('hey.route_failed', { userId: input.userId, error: String(e) });
      // Never guess: they say where it goes (ADR-104).
      if (!(await this.hasAccess(input.userId))) return NOT_MINE;
      skills = ['wallet', 'daily'];
      sure = false;
    }
    const parts = hasContracts && skills.includes('cuentafacil') ? doneAndToCome(input.text ?? '') : null;
    if (parts && (await this.hasAccess(input.userId)))
      return {
        handled: false,
        out: await this.daily.handle(input.userId, parts.next, input.memory),
        rest: parts.done,
      };
    // Work still to come is the agenda's, however sure the AI is (ADR-109).
    if (skills.includes('daily') && skills.includes('cuentafacil') && STILL_TO_COME.test(t)) {
      skills = ['daily'];
      sure = true;
    }
    if (!sure && skills.some((s) => s === 'wallet' || s === 'daily') && (await this.hasAccess(input.userId)))
      return {
        handled: true,
        ask: input.text ?? '',
        out: [placeQuestion(input.text ?? '', hasContracts)],
      };
    // A contractor's message that is also about their contract stays in CuentaFacil.
    if (skills.includes('cuentafacil') && hasContracts) return NOT_MINE;
    const other = skills.find((s) => s !== 'cuentafacil');
    if (!other) return NOT_MINE;
    if (other === 'out_of_scope') return this.outOfScope();
    if (other === 'account') return this.status(input.userId);
    if ((skills.includes('wallet') || skills.includes('daily')) && (await this.hasAccess(input.userId))) {
      // One message can mix both: each skill takes its part.
      const text = input.text ?? '';
      const all: Outgoing[] = [];
      if (skills.includes('wallet'))
        all.push(...(await this.wallet.handle(input.userId, text, input.fromVoice === true, input.memory)));
      if (skills.includes('daily')) all.push(...(await this.daily.handle(input.userId, text, input.memory)));
      // When one of them took the message, the other has nothing to say; when none did, once is enough.
      const out = all.filter((o) => !nothing(o));
      return { handled: true, out: out.length ? out : all.slice(0, 1) };
    }
    return this.skill(input.userId, other as 'wallet' | 'daily' | 'documents');
  }

  /** What only makes sense with the message just before it (ADR-113); null when it stands alone. */
  private async afterLast(input: HeyInput, t: string): Promise<Outgoing[] | null> {
    const { memory, userId } = input;
    const text = input.text ?? '';
    const last = memory.last;
    delete memory.last;
    if (!last || !(await this.hasAccess(userId))) return null;
    const plain = t.replace(/\s+/g, ' ');
    if (last.confirm) {
      const yes =
        /^(si|sip|dale|claro|ok|okay|listo|de una|hazlo|confirmo)?( ?(borr|quit|elimin)a?l[oa]s)?( todos| todas)?( por favor)?$/;
      const no =
        /^(no|nop|mejor no|dejal[oa]s|no gracias|cancela|cancelar|no (los|las) (borres|quites|elimines))$/;
      const [go, stop] = last.confirm === 'bulk' ? ['wal:bulk', 'wal:bulkno'] : ['dai:clear', 'dai:keep'];
      const reply = yes.test(plain) ? go : no.test(plain) ? stop : null;
      const skill = last.confirm === 'bulk' ? this.wallet : this.daily;
      if (reply) return skill.onReply(userId, reply, memory);
    }
    if (last.removed?.length && keepsIt(text))
      return this.daily.onReply(userId, `dai:open:${last.removed.join(',')}`, memory);
    if (input.command) return null;
    if (
      last.untitled &&
      !/[¿?]/.test(text) &&
      !/^(no|nada|olvidalo|ya no|gaste|pague|compre|hoy|ayer)\b/.test(plain)
    )
      return this.daily.handle(userId, `${last.untitled} ${text}`, memory);
    if (last.agenda && onlyWhere(text)) return this.daily.handle(userId, text, memory, true);
    if (last.question && followsQuestion(text)) {
      const asked = `${text} (antes preguntó: «${clip(last.question.text, 200)}»)`;
      return last.question.place === 'wallet'
        ? this.wallet.handle(userId, asked, input.fromVoice === true, memory)
        : this.daily.handle(userId, asked, memory);
    }
    return null;
  }

  /**
   * A gestor working someone else's accounts: only CuentaFacil works there (owner, 2026-12-26). What is clearly
   * personal is not recorded anywhere; Pascal says why and offers to go back, keeping the message.
   */
  private async whileManaging(input: HeyInput, person: string): Promise<HeyResult> {
    const t = normalize(input.text ?? '')
      .replace(/[¿?¡!.]/g, '')
      .trim();
    let personal = input.replyId !== null;
    if (!personal) {
      if (!input.idle || !t) return NOT_MINE;
      personal =
        [HELLO, SUBSCRIPTION, TRIAL, WALLET, MAILBOX, ONLY_WALLET].some((r) => r.test(t)) || onlyDaily(t);
    }
    if (!personal) {
      if (input.command) return NOT_MINE;
      try {
        const r = await this.deps.ai.routeMessage(input.text ?? '', { contractor: true });
        personal =
          r.confidence >= ROUTE_SURE &&
          !r.skills.includes('cuentafacil') &&
          r.skills.some((s) => s === 'wallet' || s === 'daily' || s === 'account');
      } catch (e) {
        this.deps.warn?.('hey.route_failed', { userId: input.userId, error: String(e) });
      }
      if (!personal) return NOT_MINE;
    }
    return {
      handled: true,
      ask: input.text ?? '',
      out: [
        heyButtons(
          `Estás trabajando las cuentas de *${person}*, y ahí solo funciona CuentaFacil. Wallet y Hey Pascal son de tu cuenta personal. No anoté nada todavía.`,
          [
            { id: 'hey:to:me', title: 'Ir a mi cuenta' },
            ...(input.replyId ? [] : [{ id: 'hey:to:cf', title: 'Es de su contrato' }]),
          ],
        ),
      ],
    };
  }

  /** Where the message goes, for the person to say; null when only CuentaFacil works for them. */
  async askPlace(userId: string, text: string): Promise<Outgoing | null> {
    if (!(await this.enabled(userId)) || !(await this.hasAccess(userId))) return null;
    return placeQuestion(text, (await this.deps.store.listContracts(userId)).length > 0);
  }

  report(r: DueReport): Promise<Outgoing[]> {
    return this.wallet.report(r);
  }

  /** The person said where the message goes: Wallet or Daily takes it (ADR-104). */
  async to(
    place: Exclude<Place, 'cuentafacil'>,
    userId: string,
    text: string,
    fromVoice: boolean,
    memory: WalletMemory,
  ): Promise<Outgoing[]> {
    if (!(await this.enabled(userId)) || !(await this.hasAccess(userId)))
      return (await this.skill(userId, place)).out;
    return place === 'wallet'
      ? this.wallet.handle(userId, text, fromVoice, memory)
      : this.daily.handle(userId, text, memory);
  }

  /** Takes back what a message left in Wallet or Daily, to put it elsewhere. */
  async takeBack(userId: string, made: Made[], memory: WalletMemory): Promise<void> {
    for (const m of made)
      await (m.undo.startsWith('wal:') ? this.wallet : this.daily).onReply(userId, m.undo, memory);
  }

  private async onReply(userId: string, reply: string): Promise<HeyResult> {
    if (reply === 'cf') return { handled: true, out: [], startSetup: true };
    if (reply === 'menu') return { handled: true, out: [this.menu()] };
    if (reply === 'status') return this.status(userId);
    if (reply === 'trial') return this.startTrial(userId);
    if (reply === 'wallet' || reply === 'daily' || reply === 'docs')
      return this.skill(userId, reply === 'docs' ? 'documents' : reply);
    return { handled: true, out: [this.menu()] };
  }

  /** Wallet and Daily need access; the PDF tools come in a next phase (H1b) and say so. */
  private async skill(userId: string, skill: 'wallet' | 'daily' | 'documents'): Promise<HeyResult> {
    const st = await this.deps.store.getHeyState(userId);
    if (skill !== 'documents' && (st.status === 'trial' || st.status === 'active'))
      return { handled: true, out: [this[skill].intro()] };
    if (skill !== 'documents' && st.status === 'expired') return this.status(userId);
    if (skill !== 'documents')
      return {
        handled: true,
        out: [
          heyButtons(
            `${SKILL_NAMES[skill]} hace parte de *Hey Pascal*. Pruébalo gratis 7 días: no se renueva solo.`,
            [
              { id: 'hey:trial', title: 'Probar 7 días gratis' },
              { id: 'hey:menu', title: 'Ver opciones' },
            ],
          ),
        ],
      };
    const offer = st.trialUsed || st.paid ? [] : [{ id: 'hey:trial', title: 'Probar 7 días gratis' }];
    return {
      handled: true,
      out: [
        heyButtons(
          `${SKILL_NAMES[skill]} está en preparación y muy pronto lo podrás usar por aquí. Hace parte de *Hey Pascal*.`,
          [...offer, { id: 'hey:menu', title: 'Ver opciones' }],
        ),
      ],
    };
  }

  private outOfScope(): HeyResult {
    return {
      handled: true,
      out: [
        heyButtons(
          '🙂 Con eso no te puedo ayudar. Soy Pascal, el asistente de PascalIA, y te acompaño con tus finanzas (Wallet), tu agenda (Daily), tus cuentas de cobro (CuentaFacil) y tus documentos PDF.',
          [{ id: 'hey:menu', title: 'Ver opciones' }],
        ),
      ],
    };
  }

  private includes(): string {
    return `Incluye Wallet y Daily, 10 firmas con Pascal Sign y 10 conversiones con PascalPDF al mes, y la configuración de CuentaFacil sin costo. Vale ${formatCOP(HEY_PRICE)} al mes, IVA incluido.`;
  }

  async status(userId: string): Promise<HeyResult> {
    const st = await this.deps.store.getHeyState(userId);
    const menu = { id: 'hey:menu', title: 'Ver opciones' };
    if (st.status === 'active')
      return {
        handled: true,
        out: [
          heyButtons(`✅ Tu suscripción a *Hey Pascal* está activa hasta el ${longDate(st.endsAt!)}.`, [
            PAY_MONTH,
            menu,
          ]),
        ],
      };
    if (st.status === 'trial')
      return {
        handled: true,
        out: [
          heyButtons(
            `🎁 Tu prueba gratis de *Hey Pascal* va hasta el ${longDate(st.endsAt!)}. Al terminar no se cobra nada si no te suscribes.\n\n${this.includes()}`,
            [PAY_MONTH, menu],
          ),
        ],
      };
    if (st.status === 'expired')
      return {
        handled: true,
        out: [
          heyButtons(
            `Tu tiempo de *Hey Pascal* terminó. ${this.includes()}\n\nPara seguir, paga un mes. No se renueva solo.`,
            [PAY_MONTH, menu],
          ),
        ],
      };
    return {
      handled: true,
      out: [
        heyButtons(
          `Aún no tienes *Hey Pascal*. ${this.includes()}\n\nPuedes probarlo gratis 7 días. No se renueva solo.`,
          [{ id: 'hey:trial', title: 'Probar 7 días gratis' }, PAY_MONTH, menu],
        ),
      ],
    };
  }

  /**
   * «Pagar 1 mes»: a pending payment and its Wompi link; the worker confirms it. Only monthly (ADR-098): the
   * «Pagar 1 año» button of old messages shows the subscription.
   */
  private async pay(userId: string, product: string, phone: string): Promise<HeyResult> {
    if (product !== 'month' && product !== 'recording_pack') return this.status(userId);
    const p = await this.deps.store.openHeyPayment(userId, product);
    const intro =
      product === 'month'
        ? `💳 *Hey Pascal* por 1 mes: *${formatCOP(p.amount)}*, IVA incluido. No se renueva solo.`
        : `💳 *120 minutos de grabación* más para este mes: *${formatCOP(p.amount)}*, IVA incluido.`;
    const url = this.deps.payments?.checkoutUrl(p, phone);
    if (!url)
      return {
        handled: true,
        out: [
          heyButtons(
            `${intro}\n\nPara pagar en efectivo o por transferencia escribe *soporte* y te ayudamos.`,
            [{ id: 'menu:support', title: 'Hablar con soporte' }],
          ),
        ],
      };
    return {
      handled: true,
      out: [
        {
          type: 'cta_url',
          text: `${intro}\n\nApenas Wompi confirme el pago te aviso por aquí. Para pagar en efectivo o por transferencia escribe *soporte*.`,
          button: 'Pagar en línea',
          url,
        },
      ],
    };
  }

  private async startTrial(userId: string): Promise<HeyResult> {
    if (!(await this.deps.store.startHeyTrial(userId))) return this.status(userId);
    const st = await this.deps.store.getHeyState(userId);
    return {
      handled: true,
      out: [
        heyButtons(
          `🎉 Activé tu prueba gratis de *Hey Pascal* hasta el ${longDate(st.endsAt!)}. Al terminar no se cobra nada si no te suscribes.`,
          [{ id: 'hey:menu', title: 'Ver opciones' }],
        ),
      ],
    };
  }
}
