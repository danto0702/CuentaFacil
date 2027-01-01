import {
  addBusinessDays,
  addDays,
  happensOn,
  type IsoDate,
  MONTHS_ES,
  nextOccurrence,
  parseRrule,
  type Repeat,
  toRrule,
  weekday,
} from '@cuentasbot/shared';
import type { AgendaExtraction, AgendaItem, DailyItem, DocumentReading } from './domain.js';
import { MeetingSkill } from './meetings.js';
import type { Deps, Outgoing, WalletMemory } from './ports.js';
import { normalize } from './text.js';

/** Pascal Daily (ADR-092): agenda, tasks and lists, with repetition and reminders. */
const txt = (t: string): Outgoing => ({ type: 'text', text: t });
/** WhatsApp cuts a message with buttons at 1024 characters: a longer one goes whole, without them. */
const btns = (t: string, buttons: { id: string; title: string }[]): Outgoing =>
  buttons.length && t.length <= 1000 ? { type: 'buttons', text: t, buttons: buttons.slice(0, 3) } : txt(t);

/** Before a meeting or an appointment, when the person does not say. A task is reminded at its time. */
const EVENT_NOTICE = 30;
/** Open items a message can be about. */
const KNOWN = 60;
const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export const bogotaTime = (now: Date): string =>
  new Date(now.getTime() - 5 * 3600_000).toISOString().slice(11, 16);
const instant = (d: IsoDate, time: string) => new Date(`${d}T${time.slice(0, 5)}:00-05:00`);

/** «3:00 p. m.» */
export function clockText(time: string): string {
  const h = Number(time.slice(0, 2));
  return `${h % 12 || 12}:${time.slice(3, 5)} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** «hoy», «mañana», «lunes 4 de enero». */
export function dayText(d: IsoDate, today: IsoDate): string {
  if (d === today) return 'hoy';
  if (d === addDays(today, 1)) return 'mañana';
  if (d === addDays(today, -1)) return 'ayer';
  const month = MONTHS_ES[Number(d.slice(5, 7)) - 1]!.toLowerCase();
  const year = d.slice(0, 4) === today.slice(0, 4) || d < addDays(today, 180) ? '' : ` de ${d.slice(0, 4)}`;
  return `${DAYS[weekday(d) - 1]} ${Number(d.slice(8, 10))} de ${month}${year}`;
}

/** «cada lunes y miércoles», «el último viernes de cada mes». */
export function repeatText(r: Repeat, start: IsoDate): string {
  const names = r.weekdays.map((w) => DAYS[w - 1]!);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0];
  const n = r.interval;
  if (r.every === 'day') return n === 1 ? 'todos los días' : `cada ${n} días`;
  if (r.every === 'week') {
    const days = list ?? DAYS[weekday(start) - 1]!;
    if (names.length === 7) return 'todos los días';
    return n === 1 ? `cada ${days}` : `cada ${n} semanas, ${days}`;
  }
  const day = Number(start.slice(8, 10));
  if (r.every === 'year')
    return `cada ${n === 1 ? 'año' : `${n} años`}, el ${day} de ${MONTHS_ES[Number(start.slice(5, 7)) - 1]!.toLowerCase()}`;
  const months = n === 1 ? 'cada mes' : `cada ${n} meses`;
  if (r.nth && list) {
    const which = r.nth < 0 ? 'último' : ['primer', 'segundo', 'tercer', 'cuarto', 'quinto'][r.nth - 1];
    return `el ${which} ${list} de ${months}`;
  }
  return `el ${day} de ${months}`;
}

const rule = (i: Pick<DailyItem, 'repeat'>) => (i.repeat ? parseRrule(i.repeat) : null);
const on = (i: DailyItem, d: IsoDate) =>
  !!i.onDate && happensOn(i.onDate, rule(i), d) && !i.closed.includes(d);

/** When to remind next, after an instant; null when there is nothing left. */
export function nextReminder(i: DailyItem, after: Date): string | null {
  if (i.status !== 'open' || !i.onDate || !i.atTime || i.remindBefore === null) return null;
  // The first day whose reminder is still ahead: at most the notice (two weeks) before the day itself.
  let from = new Date(after.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
  for (let k = 0; k < 40; k++) {
    const d = nextOccurrence(i.onDate, rule(i), from, i.closed);
    if (!d) return null;
    const at = instant(d, i.atTime).getTime() - i.remindBefore * 60_000;
    if (at > after.getTime()) return new Date(at).toISOString();
    from = addDays(d, 1);
  }
  return null;
}

const byTime = (a: DailyItem, b: DailyItem) =>
  (a.atTime ?? '99').localeCompare(b.atTime ?? '99') || a.title.localeCompare(b.title);
const line = (i: DailyItem) =>
  `${i.kind === 'task' ? '☐ ' : '• '}${i.atTime ? `${clockText(i.atTime)} · ` : ''}${i.title}${i.place ? ` · ${i.place}` : ''}`;

/** What there is on a day, and what was left from before. */
export function dayItems(items: DailyItem[], d: IsoDate) {
  return {
    today: items.filter((i) => on(i, d)).sort(byTime),
    late: items.filter((i) => i.kind === 'task' && !i.repeat && i.onDate && i.onDate < d),
  };
}

/** The morning summary; null when the day is free (ADR-092). */
export function morningMessage(items: DailyItem[], today: IsoDate): Outgoing | null {
  const { today: now, late } = dayItems(items, today);
  if (!now.length && !late.length) return null;
  const parts = [`☀️ *Tu día*, ${DAYS[weekday(today) - 1]} ${Number(today.slice(8, 10))}`];
  if (now.length) parts.push(cut(now.map(line)));
  if (late.length)
    parts.push(
      `⏳ *Pendiente de antes*\n${cut(late.map((i) => `☐ ${i.title} (${dayText(i.onDate!, today)})`))}`,
    );
  return btns(parts.join('\n\n'), [{ id: 'dai:sumoff', title: 'No enviar más' }]);
}
const cut = (lines: string[], max = 15) =>
  [...lines.slice(0, max), ...(lines.length > max ? [`… y ${lines.length - max} más`] : [])].join('\n');

/** The reminder itself. `at`: the instant it was for; a postponed one no longer matches the time. */
export function reminderMessage(i: DailyItem, at: Date): Outgoing {
  const start = new Date(at.getTime() + (i.remindBefore ?? 0) * 60_000);
  const day = new Date(start.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
  const matches = !!i.atTime && bogotaTime(start) === i.atTime.slice(0, 5) && on(i, day);
  const today = new Date(at.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
  const when = matches ? ` · ${day === today ? '' : `${dayText(day, today)}, `}${clockText(i.atTime!)}` : '';
  const text = `⏰ *${i.title}*${when}${i.place ? `\n📍 ${i.place}` : ''}`;
  if (i.kind === 'event') return txt(text);
  return btns(text, [
    { id: `dai:done:${i.id}:${matches ? day : today}`, title: '✅ Listo' },
    { id: `dai:snz:${i.id}`, title: 'En 1 hora' },
    { id: `dai:tom:${i.id}`, title: 'Mañana' },
  ]);
}

/** What the notice says outside the 24-hour window. */
export const reminderNotice = (i: DailyItem): string => {
  const title = i.title.length > 60 ? `${i.title.slice(0, 59)}…` : i.title;
  return `tu recordatorio: ${title}${i.atTime ? `, ${clockText(i.atTime)}` : ''}`;
};

const AGENDA =
  /^(hey pascal )?((ver|muestrame|dime|cual es) )?(mi |la )?agenda( (de|para))?( hoy| manana| (la |esta )?semana)?$/;
const HAVE = /^que tengo (para )?(hoy|manana|esta semana|pendiente)$/;
const TASKS = /^((ver|muestrame) )?(mis|las) (tareas|pendientes)( pendientes)?$/;
const DAILY = /^(hey pascal )?daily$/;
/** «¿Qué puedes hacer en Daily?» */
const HELP =
  /^(como|que|para que)\b.*\b(hacer|hace|funciona|sirve|usa|uso)\b.*\bdaily$|^(ayuda|que es) (de |con )?daily$/;
const NO_SUMMARY =
  /^(por favor )?(ya )?(no (me |quiero )|deja de |quita(me)? |desactiva |para de |apaga ).*\bresumen (de la manana|del dia|diario|de daily|de cada manana)$/;
const SUMMARY =
  /^(activa|vuelve a (enviar|mandar)(me)?|enciende) .*\bresumen (de la manana|del dia|diario|de daily|de cada manana)$/;
/** «¿Y en qué?», «¿y el jueves?»: only makes sense with the question before it. */
const FOLLOWS =
  /^y (en que|el|la|los|las|de|del|esta|este|hoy|ayer|manana|pasado|cuanto|cuando|que|quien|con|por|para)\b/;
export const followsQuestion = (text: string): boolean => {
  const t = plain(text);
  return (
    FOLLOWS.test(t) &&
    t.split(' ').length <= 6 &&
    !/\d{3}|\b(mil|millon|millones|gaste|pague|compre)\b/.test(t)
  );
};
/** «Mañana toca sacar los antecedentes»: still to be done, also when it is for the contract (ADR-113). */
const TO_DO =
  /^(manana|pasado manana|(el|este|el proximo) (lunes|martes|miercoles|jueves|viernes|sabado|domingo)) (me |nos )?(toca|hay que|tengo que|tenemos que)\b(?!.*\b(hoy|ayer|gaste|pague|compre|hice)\b)/;
/** Whole messages only Daily uses: no need to ask the AI. */
export const onlyDaily = (text: string): boolean => {
  const t = plain(text);
  return [AGENDA, HAVE, TASKS, DAILY, HELP, NO_SUMMARY, SUMMARY, TO_DO].some((r) => r.test(t));
};
const plain = (t: string) =>
  normalize(t)
    .replace(/[¿?¡!.,]/g, '')
    .trim();

/** A bare answer to «¿a qué hora?» or «¿para qué día?». */
const WHEN =
  /^((a|para|el|la|las|los|es|seria|mejor|de|en|por|y|todo|que|dia|proximo|media|cuarto|tarde|noche|punto|[ap] ?m|\d{1,2}(:?\d{2})?|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|hoy|manana|pasado|lunes|martes|miercoles|jueves|viernes|sabado|domingo|mediodia|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)( |$))+$/;
/** «El jueves a las 4»: only when, nothing else. */
export const onlyWhen = (text: string): boolean => WHEN.test(plain(text));
/** «No, déjala», after taking something off the agenda. */
const KEEP_IT =
  /^(no |ay no |espera |mentira |perdon )*(dej(a|e)l[oa]s?( ahi| asi| quiet[oa])?|no (l[oa]s? )?(borres|quites|canceles|elimines)( nada)?|deshaz(lo)?|deshacer|me equivoque|devuelvel[oa]s?|siempre si( va| voy)?)$/;
export const keepsIt = (text: string): boolean => KEEP_IT.test(plain(text));
/** «Es en la alcaldía», right after an appointment. */
const WHERE =
  /^(y )?(es |sera |va a ser |queda )?(en|donde) (el |la |los |las |mi |su )?\p{L}[\p{L}\d ]{2,40}$/u;
export const onlyWhere = (text: string): boolean => {
  const t = plain(text);
  return WHERE.test(t) && t.split(' ').length <= 7 && !/\b(pague|gaste|hice|estuve|fui)\b/.test(t);
};
/** «Recuérdame mañana»: when, but not what. */
const UNTITLED = /^(por favor )?(recuerdame|acuerdame|avisame|agendame|recordarme) (.+)$/;
const untitled = (text: string): string | null => {
  const when = UNTITLED.exec(plain(text))?.[3];
  if (!when || !WHEN.test(when)) return null;
  // As they wrote it, with its accents.
  return text
    .trim()
    .split(/\s+/)
    .slice(-when.split(' ').length)
    .join(' ')
    .replace(/[.!]+$/, '');
};
export const answersDaily = (mem: WalletMemory, text: string): boolean =>
  !!mem.daily?.asked && WHEN.test(plain(text));

/** A sent document they want read (ADR-095). Money papers and supports belong to Wallet and CuentaFacil. */
const PAPER =
  /\b(documentos?|pdf|cartas?|oficios?|circular(es)?|archivos?|word|memorandos?|resolucion(es)?|comunicados?|citacion(es)?|notificacion(es)?|requerimientos?|derecho de peticion|tutela|escrito|(este|ese|un) informe)\b/;
/** What they ask Pascal to do. «Revisé la cadena de frío» is what they did, not a request (ADR-111). */
const READ =
  /\b((revisa|analiza|explica)(r|s)?(me|nos)?(lo|la|los|las)?|(revis|analic|expliqu)es|lee(r|s)?(me|nos)?(lo|la|los|las)?|leas|resum\w*|que (dice|pide|piden))\b|^((hola|pascal|por favor) )*(revise|lea|analice|explique)(me|lo|la)? (este|esta|ese|esa|esto)\b/;
const DID = /(^|[^\p{L}])(revisé|analicé|expliqué|leí|resumí)(?!\p{L})/iu;
const wantsIt = (text: string): boolean => READ.test(plain(text)) && !DID.test(text);
/** «Ponlo en pendientes», «agéndalo»: without this, a summary is only a summary. */
const SAVE_TOO =
  /\b(pendientes?|tareas?|agend\w*|calendario|anot\w*|apunt\w*|guard\w*|registr\w*|recuerd\w*|recorda\w*|program\w*|pon\w*|coloca\w*|agreg\w*)\b/;
const NOT_PAPER = /\b(extractos?|facturas?|recibos?|planillas?|pila|cuentas? de cobro|mi contrato)\b/;
export const asksReading = (text: string): boolean => {
  const t = plain(text);
  // «Revisa los documentos que faltan» is about their account.
  return (
    wantsIt(text) &&
    PAPER.test(t) &&
    !NOT_PAPER.test(t) &&
    !/\b(falta\w*|soportes?|cuentas?|contratos?)\b/.test(t)
  );
};
/** With the file in the same message, «hazme un resumen» or «ponlo en pendientes» is enough. */
const asksInCaption = (text: string): boolean => {
  const t = plain(text);
  return (
    !NOT_PAPER.test(t) && (wantsIt(text) || /\b(pendientes?|fecha limite|plazo|agenda(lo|la)?)\b/.test(t))
  );
};
const SAVE_IT =
  /^(si|dale|listo|ok|claro)?( |, )?(anota|pon|coloca|agrega|guarda|agenda)(lo|la|los|las)( (en|a) (mis |los |la )?(pendientes|tareas|agenda))?( por favor)?$/;
/** Minutes between «revisa este documento» and the document. */
const ASK_MINUTES = 15;

/** «YYYY-MM» of the month after a day. */
const addMonth = (d: IsoDate): string => addDays(`${d.slice(0, 7)}-28`, 4).slice(0, 7);

export class DailySkill {
  readonly meetings: MeetingSkill;

  constructor(
    private readonly deps: Pick<
      Deps,
      'store' | 'ai' | 'clock' | 'newId' | 'warn' | 'recordingSeconds' | 'meetingFiles' | 'minutesModel'
    >,
  ) {
    this.meetings = new MeetingSkill(deps, (userId, items, mem) => this.create(userId, items, mem));
  }

  intro(): Outgoing {
    return txt(
      `📅 *Pascal Daily*: cuéntame lo que tienes que hacer, por texto o nota de voz, y yo te lo recuerdo.\n\nPor ejemplo:\n• «Reunión con Ana el lunes a las 3 en el café»\n• «Recuérdame llamar al banco mañana a las 9»\n• «Agrega huevos y pan a la lista de mercado»\n• «Tomar la pastilla todos los días a las 8 de la noche»\n\n📄 También leo documentos: envíame un oficio, un informe o una carta (PDF, Word o foto, hasta 10 páginas; 50 al mes) y escribe «hazme un resumen y pon en pendientes lo que piden».\n\n🎙️ Y hago el acta de tus reuniones grabadas: escribe «quiero hacer un acta» y te digo cómo.\n\nPara ver lo que tienes: «mi agenda», «¿qué tengo mañana?» o «mis tareas». Cada mañana te envío lo del día.\n\nTu tablero: https://daily.pascalia.lat`,
    );
  }

  /** The file is a document to read: they said so with it, or just before. */
  wantsReading(mem: WalletMemory, caption: string | null): string | null {
    const before =
      mem.doc?.ask && this.deps.clock.now().getTime() - Date.parse(mem.doc.at) < ASK_MINUTES * 60_000
        ? mem.doc.ask
        : null;
    if (caption) return asksInCaption(caption) ? caption : null;
    return before;
  }

  /** «Revisa este documento…» without the file, or «anótalo» after reading one. Null: it is something else. */
  async aboutDocument(userId: string, text: string, mem: WalletMemory): Promise<Outgoing[] | null> {
    if (mem.doc?.items && SAVE_IT.test(plain(text))) return this.saveFromDocument(userId, mem);
    if (!asksReading(text)) return null;
    mem.at = this.deps.clock.now().toISOString();
    mem.doc = { ask: text, at: mem.at };
    return [
      txt('📎 Envíame el documento por aquí (PDF, Word o una foto clara, hasta 10 páginas) y hago eso.'),
    ];
  }

  /** Summary, what it asks and until when. Null when nothing can be read and they did not ask for it. */
  async document(
    userId: string,
    file: { data: Buffer; mime: string; filename: string | null },
    request: string | null,
    mem: WalletMemory,
  ): Promise<Outgoing[] | null> {
    const { ai, store, clock } = this.deps;
    const today = clock.today();
    const user = await store.getUser(userId);
    let left = { quota: 0, remaining: 0 };
    const take = async () => {
      const q = await store.useDocumentQuota(userId);
      left = q;
      return q.ok;
    };
    let r: Awaited<ReturnType<typeof ai.readDocument>>;
    try {
      r = await ai.readDocument(file, { today, request, docNumber: user.docNumber, take });
    } catch (e) {
      this.deps.warn?.('daily.document_failed', { userId, error: String(e) });
      return [txt('😕 No pude leer ese documento. Envíamelo de nuevo en unos minutos.')];
    }
    if ((r === 'unreadable' || r === 'quota') && !request) return null;
    delete mem.doc;
    if (typeof r === 'string')
      return [
        txt(
          {
            locked:
              '🔒 Ese documento tiene clave. Guárdalo sin clave (*Imprimir → Guardar como PDF*) y envíamelo de nuevo. No me escribas la clave por aquí.',
            too_long:
              '📄 Leo documentos de hasta *10 páginas* y ese tiene más. Envíame solo las páginas importantes: donde dice qué piden y para cuándo.',
            unsupported:
              '📄 Ese tipo de archivo no lo puedo leer todavía. Envíamelo en PDF, en Word (.docx) o en una foto.',
            unreadable:
              '🔎 No alcancé a leer lo que dice. Envíame una foto más clara, con toda la hoja a la vista.',
            quota: `📄 Ya leí los *${left.quota} documentos* que incluye tu plan este mes. Vuelvo a leer desde el *${dayText(`${addMonth(today)}-01`, today)}*. Mientras tanto, dime la solicitud y la fecha límite, y la anoto en tus pendientes.`,
          }[r],
        ),
      ];
    const { items, lines } = this.requests(r, today);
    const parts = [`📄 *${r.title}*${r.from ? `\nDe: ${r.from}` : ''}`];
    if (r.answer) parts.push(r.answer);
    if (r.summary.length) parts.push(r.summary.map((s) => `• ${s}`).join('\n'));
    parts.push(
      lines.length
        ? `📌 *Lo que piden*\n${lines.join('\n')}`
        : 'No encontré que te pidan algo ni una fecha límite.',
    );
    if (left.remaining <= 5)
      parts.push(
        left.remaining
          ? `_Te ${left.remaining === 1 ? 'queda 1 documento' : `quedan ${left.remaining} documentos`} por leer este mes._`
          : '_Este fue el último documento de este mes._',
      );
    const out: Outgoing[] = [txt(parts.join('\n\n').slice(0, 4000))];
    if (!items.length) return out;
    mem.at = clock.now().toISOString();
    mem.doc = { at: mem.at, items };
    if (r.save && SAVE_TOO.test(plain(request ?? '')))
      out.push(...(await this.saveFromDocument(userId, mem)));
    else out.push(btns('¿Lo anoto en tus pendientes?', [{ id: 'dai:doc', title: 'Anotar pendientes' }]));
    return out;
  }

  /** The dates are worked out here, not by the AI: business days without weekends or holidays. */
  private requests(r: DocumentReading, today: IsoDate): { items: AgendaItem[]; lines: string[] } {
    const items: AgendaItem[] = [];
    const lines: string[] = [];
    for (const q of r.requests.slice(0, 10)) {
      const t = q.term;
      const from = t?.from ?? today;
      const date = q.date ?? (t ? (t.business ? addBusinessDays : addDays)(from, t.days) : null);
      const when = !date
        ? 'sin fecha límite'
        : `${q.kind === 'event' ? '' : 'hasta '}${/^(hoy|mañana|ayer)$/.test(dayText(date, today)) ? '' : 'el '}${dayText(date, today)}${q.time ? `, ${clockText(q.time)}` : ''}`;
      const count =
        t && !q.date
          ? `\n   _${t.days} días${t.business ? ' hábiles' : ''} contados desde ${t.from ? `el ${dayText(t.from, today)}`.replace(/^el (hoy|ayer|mañana)$/, '$1') : 'hoy; si lo recibiste otro día, dime cuál es la fecha límite'}_`
          : '';
      lines.push(`• ${q.title}: *${when}*${date && date < today ? ' ⚠️ ya pasó' : ''}${count}`);
      items.push({
        kind: q.kind,
        title: q.title,
        list: null,
        date,
        time: q.time,
        place: q.place,
        repeat: null,
        remind: null,
        wantsReminder: false,
      });
    }
    return { items, lines };
  }

  private async saveFromDocument(userId: string, mem: WalletMemory): Promise<Outgoing[]> {
    const items = mem.doc?.items;
    delete mem.doc;
    if (!items?.length) return [txt('Ya no tengo ese documento a la mano. Envíamelo de nuevo.')];
    return this.create(userId, items, mem);
  }

  private async open(userId: string): Promise<DailyItem[]> {
    return this.deps.store.listDailyItems(userId, addDays(this.deps.clock.today(), -30));
  }

  /** The items a message can be about: the last ones first, then by date. */
  async known(userId: string, mem: WalletMemory): Promise<{ item: DailyItem; line: string }[]> {
    const items = await this.open(userId);
    const today = this.deps.clock.today();
    const next = (i: DailyItem) =>
      i.onDate ? (nextOccurrence(i.onDate, rule(i), today, i.closed) ?? i.onDate) : '9999';
    const last = mem.daily?.ids ?? [];
    const rank = (i: DailyItem) =>
      last.includes(i.id)
        ? `0${last.indexOf(i.id)}`
        : `${i.kind === 'event' && next(i) < today ? 2 : 1}${next(i)}${i.atTime ?? '99'}`;
    return items
      .sort((a, b) => rank(a).localeCompare(rank(b)))
      .slice(0, KNOWN)
      .map((item) => ({
        item,
        line: [
          item.kind,
          item.title,
          item.onDate ? next(item) : 'no date',
          item.atTime?.slice(0, 5),
          item.repeat,
          item.list && `list ${item.list}`,
          item.place,
          last.includes(item.id) && 'just mentioned',
        ]
          .filter(Boolean)
          .join(' | '),
      }));
  }

  private remember(mem: WalletMemory, ids: string[], asked = false): void {
    mem.at = this.deps.clock.now().toISOString();
    mem.last = { ...mem.last, agenda: true };
    mem.daily = { ids: [...new Set([...ids, ...(mem.daily?.ids ?? [])])].slice(0, 8), asked };
  }

  /** `asked`: this message can be the answer to Pascal's question about the first item. */
  async handle(userId: string, text: string, mem: WalletMemory, asked = false): Promise<Outgoing[]> {
    const { ai, clock } = this.deps;
    const today = clock.today();
    const t = plain(text);
    if (DAILY.test(t) || HELP.test(t)) return [this.intro()];
    if (NO_SUMMARY.test(t)) return this.onReply(userId, 'dai:sumoff', mem);
    if (SUMMARY.test(t)) return this.onReply(userId, 'dai:sumon', mem);
    if (TASKS.test(t) || t === 'que tengo pendiente') return this.tasks(userId, null);
    if (AGENDA.test(t) || HAVE.test(t)) {
      mem.last = { question: { place: 'daily', text } };
      if (/manana/.test(t)) return this.agenda(userId, addDays(today, 1), addDays(today, 1), mem);
      return this.agenda(userId, today, /hoy/.test(t) ? today : addDays(today, 6), mem);
    }
    const when = untitled(text);
    if (when) {
      mem.at = clock.now().toISOString();
      mem.last = { untitled: text };
      return [txt(`⏰ Claro. ¿Qué te recuerdo ${when}?`)];
    }
    if (!asked) mem.saying = text;
    const known = await this.known(userId, mem);
    let x: AgendaExtraction;
    try {
      x = await ai.extractAgenda(text, {
        today,
        time: bogotaTime(clock.now()),
        lists: [...new Set(known.flatMap((k) => k.item.list ?? []))],
        items: known.map((k) => k.line),
        asked,
      });
    } catch (e) {
      this.deps.warn?.('daily.extract_failed', { userId, error: String(e) });
      return [txt('😕 No pude anotar eso. ¿Me lo escribes de nuevo en un momento?')];
    }
    const out: Outgoing[] = [];
    if (x.items.length) out.push(...(await this.create(userId, x.items.slice(0, 20), mem)));
    if (x.update)
      out.push(
        ...(await this.change(
          userId,
          x.update,
          known.map((k) => k.item),
          mem,
        )),
      );
    if (x.question) {
      mem.last = { ...mem.last, question: { place: 'daily', text } };
      out.push(
        ...(await this.answer(
          userId,
          x.question,
          known.map((k) => k.item),
          mem,
        )),
      );
    }
    if (x.later === 'minutes') out.push(...this.meetings.how(mem));
    if (x.later === 'delegate')
      out.push(
        txt(
          '👥 Todavía no le puedo escribir a otra persona para encargarle algo; eso llega más adelante. Por ahora te lo recuerdo a ti.',
        ),
      );
    if (!out.length)
      return [
        txt(
          '🤔 No alcancé a entender qué anoto en tu agenda. Dime qué es y para cuándo. Por ejemplo: «cita médica el jueves a las 10» o «recuérdame pagar la luz mañana».',
        ),
      ];
    return out;
  }

  private build(userId: string, i: AgendaItem): DailyItem {
    const task = i.kind === 'task';
    const { clock } = this.deps;
    const today = clock.today();
    // A time without a day is the next time the clock shows it; something repeated starts today.
    const passed = !!i.time && i.time <= bogotaTime(clock.now());
    let date = i.date ?? (i.time ? (passed ? addDays(today, 1) : today) : i.repeat ? today : null);
    if (i.repeat && date === today && passed) date = addDays(today, 1);
    return {
      id: this.deps.newId(),
      userId,
      // Without a day it can only be something pending.
      kind: task || !date ? 'task' : 'event',
      title: i.title.trim().replace(/\s+/g, ' ').slice(0, 200),
      list: (task || !date) && i.list ? i.list.trim().toLowerCase().slice(0, 40) : null,
      onDate: date,
      atTime: i.time,
      place: i.place?.trim().slice(0, 120) || null,
      repeat: i.repeat ? toRrule(i.repeat) : null,
      closed: [],
      remindBefore: i.time ? (i.remind ?? (task ? 0 : EVENT_NOTICE)) : null,
      remindAt: null,
      status: 'open',
    };
  }

  private async create(userId: string, items: AgendaItem[], mem: WalletMemory): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const now = clock.now();
    const today = clock.today();
    const made = items.filter((i) => i.title.trim()).map((i) => this.build(userId, i));
    for (const m of made) {
      // «Cada lunes» said on a Wednesday starts next Monday.
      const r = rule(m);
      if (r && m.onDate) m.onDate = nextOccurrence(m.onDate, r, m.onDate) ?? m.onDate;
      m.remindAt = nextReminder(m, now);
      await store.saveDailyItem(m);
    }
    if (!made.length) return [];
    mem.made = [
      ...(mem.made ?? []),
      { undo: `dai:undo:${made.map((m) => m.id).join(',')}`, text: mem.saying ?? '' },
    ];
    this.remember(
      mem,
      made.map((m) => m.id),
    );
    if (made.length > 1) {
      const lists = new Set(made.map((m) => m.list));
      const list = lists.size === 1 ? made[0]!.list : null;
      return [
        btns(
          list
            ? `✅ Agregué a la lista *${list}*:\n${made.map((m) => `☐ ${m.title}`).join('\n')}`
            : `✅ Anoté:\n${made.map((m) => this.describe(m)).join('\n')}`,
          made.length <= 5 ? [{ id: `dai:undo:${made.map((m) => m.id).join(',')}`, title: 'Deshacer' }] : [],
        ),
      ];
    }
    const m = made[0]!;
    const undo = { id: `dai:undo:${m.id}`, title: 'Deshacer' };
    if (m.list && !m.onDate) return [btns(`✅ Agregué a la lista *${m.list}*: ${m.title}`, [undo])];
    if (m.onDate && !m.repeat && (m.onDate < today || (m.atTime && instant(m.onDate, m.atTime) <= now)))
      return [
        btns(`${this.describe(m, true)}\n\n⚠️ Esa hora ya pasó. ¿Lo dejo para mañana?`, [
          { id: `dai:tom:${m.id}`, title: 'Sí, para mañana' },
          undo,
        ]),
      ];
    // A meeting without a time, or something to remember without a day: recorded, and asked.
    if (m.kind === 'event' && !m.atTime && !m.repeat && !this.wholeDay(m.title)) {
      this.remember(mem, [m.id], true);
      return [btns(`${this.describe(m, true)}\n\n¿A qué hora es?`, [undo])];
    }
    // «Agéndame una cita»: an appointment is worth nothing without its day.
    if (!m.onDate && (items[0]!.wantsReminder || items[0]!.kind === 'event')) {
      this.remember(mem, [m.id], true);
      const ask = items[0]!.wantsReminder ? ' te lo recuerdo' : ' es';
      return [btns(`${this.describe(m, true)}\n\n¿Para qué día y a qué hora${ask}?`, [undo])];
    }
    return [btns(this.describe(m, true) + this.notice(m), [undo])];
  }

  private wholeDay(title: string): boolean {
    return /cumple|aniversario|festivo|vacacion|dia de|vence|entrega/.test(normalize(title));
  }

  private describe(m: DailyItem, long = false): string {
    const today = this.deps.clock.today();
    const r = rule(m);
    const when = m.onDate ? (r ? repeatText(r, m.onDate) : dayText(m.onDate, today)) : null;
    const time = m.atTime ? clockText(m.atTime) : null;
    const head = `${m.kind === 'event' ? '📅' : '☐'} ${long ? `*${m.title}*` : m.title}`;
    const rest = [when && time ? `${when}, ${time}` : when, m.place && `📍 ${m.place}`]
      .filter(Boolean)
      .join(' · ');
    if (!long) return rest ? `${head} · ${rest}` : head;
    const first = r && m.onDate ? `\nEmpieza ${dayText(m.onDate, today)}.` : '';
    return `✅ Anotado\n${head}${rest ? `\n${rest.charAt(0).toUpperCase()}${rest.slice(1)}` : ''}${first}`;
  }

  private notice(m: DailyItem): string {
    if (m.remindAt && m.remindBefore !== null)
      return m.remindBefore === 0
        ? '\n⏰ Te aviso a esa hora.'
        : `\n⏰ Te aviso ${minutes(m.remindBefore)} antes.`;
    if (m.onDate && !m.atTime)
      return '\n☀️ Te lo recuerdo en el resumen de esa mañana. Si quieres una hora exacta, dímela.';
    return '';
  }

  private async change(
    userId: string,
    u: NonNullable<AgendaExtraction['update']>,
    known: DailyItem[],
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const today = clock.today();
    const now = clock.now();
    // Without saying which, only what was just mentioned: never whatever comes first.
    const targets = (u.target.length ? u.target : mem.daily?.ids.length ? [1] : [])
      .flatMap((n) => known[n - 1] ?? [])
      .slice(0, 20);
    if (!targets.length)
      return [
        txt(
          '🔎 No encontré eso en tu agenda ni en tus tareas. Escribe «mi agenda» o «mis tareas» para verlas.',
        ),
      ];
    this.remember(
      mem,
      targets.map((t) => t.id),
    );
    if (u.action === 'done' || u.action === 'remove') {
      // Many at once: they say yes first (ADR-113).
      if (u.action === 'remove' && targets.length > 2) {
        mem.at = this.deps.clock.now().toISOString();
        mem.clear = targets.map((t) => t.id);
        mem.last = { confirm: 'clear' };
        return [
          btns(
            `🗑️ ¿Quito estas *${targets.length} cosas*? Todavía no he quitado nada.\n${cut(targets.map((t) => `• ${t.title}`))}`,
            [
              { id: 'dai:clear', title: 'Sí, quitarlas' },
              { id: 'dai:keep', title: 'No' },
            ],
          ),
        ];
      }
      const lines: string[] = [];
      for (const t of targets) {
        // Of something repeated, «ya lo hice» is one day; «ya no» is everything, unless they say only that day.
        const day = t.repeat && (u.action === 'done' || u.once) ? this.currentDay(t, u.date) : null;
        await this.close(t, u.action === 'done' ? 'done' : 'cancelled', day);
        lines.push(`${t.title}${day ? ` (${dayText(day, today)})` : ''}`);
      }
      mem.last = { ...mem.last, removed: targets.map((t) => t.id) };
      const head = u.action === 'done' ? '✅ ¡Listo!' : '🗑️ Quité';
      const text =
        lines.length === 1 ? `${head} *${lines[0]}*` : `${head}\n${lines.map((l) => `• ${l}`).join('\n')}`;
      return [
        targets.length <= 5
          ? btns(text, [{ id: `dai:open:${targets.map((t) => t.id).join(',')}`, title: 'Deshacer' }])
          : txt(text),
      ];
    }
    const out: string[] = [];
    let ask = false;
    for (const t of targets) {
      let next: DailyItem = {
        ...t,
        title: u.title?.trim().slice(0, 200) || t.title,
        place: u.place?.trim().slice(0, 120) || t.place,
        list: t.kind === 'task' && u.list ? u.list.trim().toLowerCase().slice(0, 40) : t.list,
      };
      if (t.repeat && u.once && (u.date || u.time)) {
        // Only this time: that day is closed and a single copy takes its place.
        const day = this.currentDay(t, null);
        await this.close(t, 'cancelled', day);
        next = { ...next, id: this.deps.newId(), onDate: day, repeat: null, closed: [] };
      }
      if (u.date) next.onDate = u.date;
      if (u.repeat) next.repeat = toRrule(u.repeat);
      if (u.time) {
        // A time without a day: today, or tomorrow when it already passed.
        next.onDate ??= u.time > bogotaTime(now) ? today : addDays(today, 1);
        next.atTime = u.time;
      }
      if (next.repeat && !next.onDate) next.onDate = today;
      const r = rule(next);
      if (r && next.onDate) next.onDate = nextOccurrence(next.onDate, r, next.onDate) ?? next.onDate;
      if (next.atTime)
        next.remindBefore = u.noReminder
          ? null
          : (u.remind ?? t.remindBefore ?? (t.atTime ? null : next.kind === 'task' ? 0 : EVENT_NOTICE));
      next.remindAt = nextReminder(next, now);
      await store.saveDailyItem(next);
      if (next.id !== t.id) this.remember(mem, [next.id]);
      const late = !!next.onDate && !next.repeat && !!next.atTime && instant(next.onDate, next.atTime) <= now;
      ask ||= late;
      out.push(
        this.describe(next, targets.length === 1).replace('✅ Anotado', '✏️ Así quedó') +
          (targets.length === 1
            ? late
              ? '\n\n⚠️ Esa hora ya pasó. ¿Para qué día es?'
              : this.notice(next)
            : ''),
      );
    }
    if (ask) mem.daily!.asked = true;
    return [txt(targets.length === 1 ? out[0]! : `✏️ Así quedaron:\n${out.join('\n')}`)];
  }

  /** The day of a repeated item they mean: the one said, the last that came, or the next. */
  private currentDay(i: DailyItem, said: IsoDate | null): IsoDate {
    if (said && on(i, said)) return said;
    const today = this.deps.clock.today();
    if (on(i, today)) return today;
    return nextOccurrence(i.onDate!, rule(i), today, i.closed) ?? today;
  }

  private async close(i: DailyItem, status: 'done' | 'cancelled', day: IsoDate | null): Promise<void> {
    const next: DailyItem = day ? { ...i, closed: [...i.closed, day] } : { ...i, status };
    next.remindAt = nextReminder(next, this.deps.clock.now());
    await this.deps.store.saveDailyItem(next);
  }

  private async answer(
    userId: string,
    q: NonNullable<AgendaExtraction['question']>,
    known: DailyItem[],
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const today = this.deps.clock.today();
    if (q.kind === 'tasks') return this.tasks(userId, q.list);
    if (q.kind === 'find') {
      const found = q.target.flatMap((n) => known[n - 1] ?? []);
      if (!found.length) return [txt('🔎 No tengo nada anotado sobre eso.')];
      if (found.length === 1) this.remember(mem, [found[0]!.id]);
      return [
        txt(
          `🔎 Esto encontré:\n${cut(
            found.map((i) => {
              const r = rule(i);
              const next = r && i.onDate ? nextOccurrence(i.onDate, r, today, i.closed) : null;
              return `${this.describe(i)}${next ? ` (sigue ${dayText(next, today)})` : ''}`;
            }),
          )}`,
        ),
      ];
    }
    const from = q.from ?? today;
    const to = q.to && q.to >= from ? q.to : from;
    return this.agenda(userId, from, to > addDays(from, 61) ? addDays(from, 61) : to, mem);
  }

  private async agenda(userId: string, from: IsoDate, to: IsoDate, mem: WalletMemory): Promise<Outgoing[]> {
    const items = await this.open(userId);
    // «¿Qué tengo mañana?» → «pásala para el viernes»: the only one there is.
    const shown = new Set<string>();
    for (let d = from; d <= to; d = addDays(d, 1)) for (const i of items) if (on(i, d)) shown.add(i.id);
    if (shown.size === 1) this.remember(mem, [...shown]);
    const today = this.deps.clock.today();
    const days: string[] = [];
    for (let d = from; d <= to && days.length < 14; d = addDays(d, 1)) {
      const list = items.filter((i) => on(i, d)).sort(byTime);
      const name = dayText(d, today);
      if (list.length) days.push(`*${name.charAt(0).toUpperCase()}${name.slice(1)}*\n${cut(list.map(line))}`);
    }
    const late = from <= today && to >= today ? dayItems(items, today).late : [];
    if (late.length)
      days.push(
        `⏳ *Pendiente de antes*\n${cut(late.map((i) => `☐ ${i.title} (${dayText(i.onDate!, today)})`))}`,
      );
    const undated = items.filter((i) => !i.onDate).length;
    const tail = undated
      ? `\n\nTambién tienes ${undated === 1 ? '1 tarea' : `${undated} tareas`} sin fecha: escribe «mis tareas».`
      : '';
    if (!days.length) {
      const span =
        from === to ? `para ${dayText(from, today)}` : `del ${dayText(from, today)} al ${dayText(to, today)}`;
      return [
        txt(
          `📅 No tienes nada anotado ${span}.${tail}`
            .replace('del hoy', 'de hoy')
            .replace('del mañana', 'de mañana'),
        ),
      ];
    }
    return [txt(`📅 *Tu agenda*\n\n${days.join('\n\n')}${tail}`.slice(0, 4000))];
  }

  private async tasks(userId: string, list: string | null): Promise<Outgoing[]> {
    const today = this.deps.clock.today();
    const name = list ? normalize(list) : null;
    const all = (await this.open(userId)).filter(
      (i) => i.kind === 'task' && (!name || (i.list && normalize(i.list) === name)),
    );
    if (!all.length)
      return [
        txt(
          list
            ? `📝 La lista *${list}* está vacía. Agrégale algo así: «agrega pan a la lista de ${list}».`
            : '🎉 No tienes tareas pendientes.',
        ),
      ];
    const due = (i: DailyItem) =>
      i.onDate ? (i.repeat ? nextOccurrence(i.onDate, rule(i), today, i.closed) : i.onDate) : null;
    const sorted = all
      .map((i) => ({ i, d: due(i) }))
      .sort((a, b) => (a.d ?? '9999').localeCompare(b.d ?? '9999') || byTime(a.i, b.i));
    const groups = [...new Set(sorted.map((x) => x.i.list))].sort((a, b) => (a ?? '').localeCompare(b ?? ''));
    const text = groups
      .map(
        (g) =>
          `*${g ? `Lista ${g}` : 'Tareas'}*\n${cut(
            sorted
              .filter((x) => x.i.list === g)
              .map(
                (x) =>
                  `☐ ${x.i.title}${x.d ? ` · ${dayText(x.d, today)}${x.i.atTime ? `, ${clockText(x.i.atTime)}` : ''}` : ''}`,
              ),
            25,
          )}`,
      )
      .join('\n\n');
    return [
      txt(`📝 ${text}`.slice(0, 4000)),
      {
        type: 'list',
        text: '¿Ya hiciste alguna? Tócala para marcarla, o dímelo: «ya compré el pan».',
        button: 'Marcar como lista',
        rows: sorted.slice(0, 10).map((x) => ({
          id: `dai:done:${x.i.id}${x.d ? `:${x.d}` : ''}`,
          title: x.i.title.length > 24 ? `${x.i.title.slice(0, 23)}…` : x.i.title,
          ...(x.d ? { description: dayText(x.d, today) } : {}),
        })),
      },
    ];
  }

  /** Buttons and list rows (`dai:*`). */
  async onReply(userId: string, replyId: string, mem: WalletMemory): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const [, action, ref = '', day] = replyId.split(':');
    if (action === 'sumoff' || action === 'sumon') {
      await store.setDailySummary(userId, action === 'sumon');
      return [
        action === 'sumon'
          ? txt('☀️ Listo, te vuelvo a enviar tu día cada mañana.')
          : btns('👌 No te envío más el resumen de la mañana. Los avisos con hora siguen igual.', [
              { id: 'dai:sumon', title: 'Volver a enviarlo' },
            ]),
      ];
    }
    if (action === 'clear' || action === 'keep') {
      const ids = mem.clear ?? [];
      delete mem.clear;
      if (action === 'keep') return [txt('👌 Listo, no quité nada.')];
      const items = (await Promise.all(ids.map((id) => store.getDailyItem(userId, id)))).filter(
        (i): i is DailyItem => i?.status === 'open',
      );
      if (!items.length) return [txt('Ya no tengo esa lista a la mano. Dime de nuevo qué quito.')];
      for (const x of items) await this.close(x, 'cancelled', null);
      mem.last = { removed: items.map((x) => x.id) };
      return [txt(`🗑️ Listo, quité ${items.length === 1 ? '1 cosa' : `${items.length} cosas`}.`)];
    }
    if (action === 'doc') return this.saveFromDocument(userId, mem);
    if (action?.startsWith('m')) return this.meetings.onReply(userId, action, ref, mem);
    const found = (await Promise.all(ref.split(',').map((id) => store.getDailyItem(userId, id)))).filter(
      (i): i is DailyItem => i !== null,
    );
    const i = found[0];
    if (!i) return [txt('Eso ya no está en tu agenda.')];
    const today = clock.today();
    if (action === 'undo') {
      for (const x of found) await store.saveDailyItem({ ...x, status: 'cancelled', remindAt: null });
      if (mem.daily)
        mem.daily = { ids: mem.daily.ids.filter((id) => !found.some((x) => x.id === id)), asked: false };
      return [txt(found.length === 1 ? `↩️ Listo, no anoté *${i.title}*.` : '↩️ Listo, no anoté nada de eso.')];
    }
    if (action === 'open') {
      for (const x of found) {
        const next: DailyItem =
          x.status === 'open' ? { ...x, closed: x.closed.slice(0, -1) } : { ...x, status: 'open' };
        next.remindAt = nextReminder(next, clock.now());
        await store.saveDailyItem(next);
      }
      return [
        txt(
          found.length === 1
            ? `↩️ Listo, *${i.title}* sigue pendiente.`
            : '↩️ Listo, todo eso sigue pendiente.',
        ),
      ];
    }
    if (i.status !== 'open') return [txt(`*${i.title}* ya no está pendiente.`)];
    this.remember(mem, [i.id]);
    if (action === 'done') {
      const d =
        i.repeat && i.onDate
          ? day && /^\d{4}-\d{2}-\d{2}$/.test(day)
            ? day
            : this.currentDay(i, null)
          : null;
      if (d && i.closed.includes(d)) return [txt(`*${i.title}* ya estaba lista.`)];
      await this.close(i, 'done', d);
      return [btns(`✅ ¡Listo! *${i.title}*`, [{ id: `dai:open:${i.id}`, title: 'Deshacer' }])];
    }
    if (action === 'snz') {
      const at = new Date(clock.now().getTime() + 3600_000);
      await store.saveDailyItem({ ...i, remindAt: at.toISOString() });
      return [
        txt(
          `⏰ Te aviso de *${i.title}* a la${/^0?1:/.test(clockText(bogotaTime(at))) ? '' : 's'} ${clockText(bogotaTime(at))}`,
        ),
      ];
    }
    if (action === 'tom') {
      const tomorrow = addDays(today, 1);
      if (i.repeat) {
        // The series does not move: only this notice goes to tomorrow at the same time.
        const at = instant(tomorrow, i.atTime ?? '08:00').toISOString();
        await store.saveDailyItem({ ...i, remindAt: at });
      } else {
        const next: DailyItem = { ...i, onDate: tomorrow };
        next.remindAt = nextReminder(next, clock.now());
        await store.saveDailyItem(next);
      }
      return [txt(`📅 *${i.title}* quedó para mañana${i.atTime ? `, ${clockText(i.atTime)}` : '.'}`)];
    }
    return [];
  }
}

function minutes(n: number): string {
  if (n % 1440 === 0) return n === 1440 ? '1 día' : `${n / 1440} días`;
  if (n % 60 === 0) return n === 60 ? '1 hora' : `${n / 60} horas`;
  return `${n} minutos`;
}
