import { addDays, type IsoDate, parseCopAmount } from '@cuentasbot/shared';
import type {
  AgendaExtraction,
  BankReading,
  ContractExtraction,
  DocumentInput,
  DocumentProblem,
  DocumentReading,
  InvoiceReading,
  MeetingMinutes,
  MinutesMap,
  Note,
  Obligation,
  PreviousReportReading,
  ReceiptReading,
  SocialSecurity,
  StatementProblem,
  StatementReading,
  SupportSegment,
  WalletKind,
  WritingStyle,
} from './domain.js';
import type {
  AI,
  ClassifyResult,
  Clock,
  DebtItem,
  DraftResult,
  HeySkill,
  MessageIntent,
  MoneyExtraction,
  RouteResult,
  STT,
} from './ports.js';
import { normalize } from './text.js';

const STOPWORDS = new Set(
  'para como con las los del una que por este esta entre sobre donde cada cuando sean sea ante desde hasta según segun demás demas otros otras entidad contrato presente'.split(
    ' ',
  ),
);

function words(t: string): Set<string> {
  return new Set(
    normalize(t)
      .split(' ')
      .filter((w) => w.length > 3 && !STOPWORDS.has(w))
      .map((w) => w.slice(0, 6)), // crude stemming: "capacitación" ~ "capacité"
  );
}

const FIRST_PERSON: [RegExp, string][] = [
  [/^(hoy|ayer|antier|anteayer)\s+/i, ''],
  [
    /^(el|este)\s+(\d{1,2}(\/\d{1,2})?|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(\s+de\s+[a-z]+)?\s*,?\s+/i,
    '',
  ],
  [/^realic[eé](?=\s|$)/i, 'Se realizó'],
  [/^hice(?=\s|$)/i, 'Se hizo'],
  [/^asist[ií](?=\s|$)/i, 'Se asistió'],
  [/^particip[eé](?=\s|$)/i, 'Se participó'],
  [/^capacit[eé](?=\s|$)/i, 'Se capacitó'],
  [/^acompa[ñn][eé](?=\s|$)/i, 'Se acompañó'],
  [/^envi[eé](?=\s|$)/i, 'Se envió'],
  [/^coordin[eé](?=\s|$)/i, 'Se coordinó'],
  [/^elabor[eé](?=\s|$)/i, 'Se elaboró'],
  [/^revis[eé](?=\s|$)/i, 'Se revisó'],
  [/^hice seguimiento(?=\s|$)/i, 'Se hizo seguimiento'],
];

export function impersonal(text: string): string {
  let t = text.trim();
  for (const [re, rep] of FIRST_PERSON) t = t.replace(re, rep);
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/**
 * Deterministic stand-in for Claude, used by tests and the simulator.
 * It never invents: drafts are the contractor's own notes in impersonal form.
 */
/** Synthetic extraction (fictitious contractor) returned by FakeAI.extractContract. */
export function sampleExtraction(): ContractExtraction {
  return {
    secopId: 'CO1.PCCNTR.0000001',
    number: '0999',
    fullNumber: 'CPS-0999-2026',
    object: 'PRESTACIÓN DE SERVICIOS PROFESIONALES DE APOYO A LA GESTIÓN EN SALUD PÚBLICA.',
    entity: { name: 'ESE HOSPITAL REGIONAL NOROCCIDENTAL', nit: '807.008.842-9' },
    contractor: {
      fullName: 'MARÍA FERNANDA PRUEBA PÉREZ',
      docNumber: '1000000001',
      docIssuedIn: 'CÚCUTA',
      bankName: 'BANCOLOMBIA',
      accountType: 'ahorros',
      accountNumber: '00000000001',
    },
    totalValue: 12_000_000,
    monthlyValue: 4_000_000,
    paymentsCount: 3,
    termText: '3 MESES',
    startDate: null,
    endDate: '2026-12-31',
    processArea: 'SALUD PÚBLICA',
    supervisor: { name: 'SUPERVISOR DE PRUEBA', title: 'SUBGERENTE' },
    obligations: [
      { kind: 'specific', number: 1, text: 'Realizar seguimiento a la vigilancia en salud pública.' },
      { kind: 'specific', number: 2, text: 'Capacitar al personal en la ruta de misión médica.' },
      { kind: 'specific', number: 3, text: 'Reserva y confidencialidad de la información.' },
    ],
    schedule: [],
    warnings: [],
  };
}

export class FakeAI implements AI {
  /** The next PILAs read have no pension contribution (a pensioner's sheet). */
  pilaWithoutPension = false;

  /** What the next documents say, and what was asked about the last one. */
  document: DocumentReading | DocumentProblem = 'unreadable';
  documentAsk: string | null | undefined;
  async readDocument(
    _file: unknown,
    ctx: { request: string | null; take: () => Promise<boolean> },
  ): Promise<DocumentReading | DocumentProblem> {
    this.documentAsk = ctx.request;
    if (this.document !== 'locked' && !(await ctx.take())) return 'quota';
    return this.document;
  }

  /** What the next recordings hold; null: no meeting in them. */
  minutes: MeetingMinutes | null = null;
  async writeMinutes(): Promise<MeetingMinutes | null> {
    return structuredClone(this.minutes);
  }
  /** The first commitment without a person is of whoever the correction names. */
  async correctMinutes(m: MeetingMinutes, change: string): Promise<MeetingMinutes> {
    const who = /\b(Luis|Marta)\b/.exec(change)?.[1] ?? null;
    return { ...m, commitments: m.commitments.map((c) => ({ ...c, who: c.who ?? who })) };
  }

  /** What the next models hold; null: not one of minutes. */
  minutesMaps: (MinutesMap | null)[] = [];
  mapAsks: { problems?: string[]; change?: string }[] = [];
  async mapMinutesModel(
    _lines: string[],
    before: { map: MinutesMap; problems?: string[]; change?: string } | null,
  ): Promise<MinutesMap | null> {
    this.mapAsks.push({
      ...(before?.problems ? { problems: before.problems } : {}),
      ...(before?.change ? { change: before.change } : {}),
    });
    return this.minutesMaps.shift() ?? null;
  }

  /** What the next photos say; null: not a receipt. */
  receipt: ReceiptReading | null = null;
  receiptGate: boolean | null = null;
  /** What the next XML or ZIP files hold. */
  invoices: InvoiceReading[] = [];

  constructor(private readonly extraction: ContractExtraction = sampleExtraction()) {}

  async extractSocialSecurity(_doc: DocumentInput): Promise<Omit<SocialSecurity, 'userId'> | null> {
    return {
      contributionMonth: '2026-09-01',
      platform: 'APORTES EN LÍNEA',
      sheetNumber: '9000000001',
      pin: '100000001',
      bank: 'BANCOLOMBIA',
      paymentDate: '2026-09-23',
      ibc: 5_000_000,
      eps: 'EPS DE PRUEBA',
      epsValue: 625_000,
      afp: this.pilaWithoutPension ? '' : 'AFP DE PRUEBA',
      afpValue: this.pilaWithoutPension ? 0 : 800_000,
      fspValue: 0,
      afcValue: 0,
      arl: 'ARL DE PRUEBA',
      arlValue: 121_800,
      total: 1_546_800,
    };
  }

  /** Recognizes supports by file name, for tests (the real AI reads the PDF). */
  async classifySupports(
    doc: DocumentInput,
    _types: { code: string; label: string }[],
  ): Promise<SupportSegment[]> {
    const name = doc.label.toUpperCase();
    const seg = (code: string | null, page: number, note: string | null = null): SupportSegment => ({
      code,
      fromPage: page,
      toPage: page,
      issuedOn: '2026-09-20',
      note,
    });
    if (name.includes('AFILIACION')) return [seg('EPS', 1), seg('ARL', 2), seg('AFP', 3)];
    if (name.includes('ANTECEDENTE'))
      return [seg('POLICIA', 1), seg('RNMC', 2), seg('PROCURADURIA', 3), seg('CONTRALORIA', 4)];
    if (name.includes('CUMPLIMIENTO')) return [{ ...seg('CERT_CUMPLIMIENTO', 1), amount: 3_500_000 }];
    if (name.includes('SEGURIDAD') || name.includes('PILA'))
      return [{ ...seg('PILA', 1, 'periodo septiembre 2026'), toPage: 2 }];
    return [seg(null, 1)];
  }

  async extractContract(_docs: DocumentInput[], _checklist?: string[]): Promise<ContractExtraction> {
    return structuredClone(this.extraction);
  }

  /** Understands "el valor mensual es $N" for tests; otherwise returns the extraction unchanged. */
  async correctExtraction(e: ContractExtraction, instruction: string): Promise<ContractExtraction> {
    const m = /mensual\D+([\d.]+)/i.exec(instruction);
    return m ? { ...e, monthlyValue: Number(m[1]!.replace(/\./g, '')) } : structuredClone(e);
  }

  /** Rough stand-in for the intent model: requests about the report, acknowledgements, else an activity. */
  /** Keyword reading of money messages for tests and the simulator; the worker uses Claude (ADR-077). */
  async readReceipt(
    _doc: DocumentInput,
    ctx: Parameters<AI['readReceipt']>[1],
  ): Promise<ReceiptReading | null> {
    this.receiptGate = ctx.gate;
    return this.receipt;
  }

  statement: StatementReading | StatementProblem | null = null;
  async readStatement(): Promise<StatementReading | StatementProblem | null> {
    return this.statement;
  }

  async readInvoices(): Promise<InvoiceReading[]> {
    return this.invoices;
  }

  /** Debts the next money messages tell; the worker uses Claude. */
  debts: DebtItem[][] = [];
  async extractMoney(
    text: string,
    ctx: {
      today: IsoDate;
      accounts: string[];
      categories: { kind: 'expense' | 'income'; name: string }[];
      recent?: string[];
    },
  ): Promise<MoneyExtraction> {
    const t = text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const debts = this.debts.shift();
    if (debts) return { items: [], question: null, debts };
    if (/mis deudas/.test(t))
      return { items: [], question: { kind: 'loans', category: null, period: 'month' } };
    const listed = ctx.categories.find((c) =>
      t.includes(
        c.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, ''),
      ),
    );
    const renamed = /^cambia el nombre (?:a la cuenta debe ser|de (.+?) a) (.+)$/i.exec(text);
    if (renamed)
      return {
        items: [],
        question: null,
        plan: { kind: 'rename', name: renamed[2]!, account: renamed[1] ?? null },
      };
    if (
      ctx.recent?.length &&
      !/\b(gaste|pague|pago|compre|me pagaron|preste|pase|ahorre|cuanto|mis)\b/.test(t)
    ) {
      const bank = /(?:cuenta d[eé]bito de )?(bancolombia|nequi|efectivo)/i;
      // «No fue en efectivo, …»: what comes after the denial.
      const account = bank.exec(text.replace(/^no fue en efectivo/i, ''))?.[0] ?? null;
      const amount = parseCopAmount(text);
      const remove = /borralo|elimina/.test(t);
      // «Elimina los 100.000 de gasolina»: the line with those words, or 0 when there is none.
      const named = /^elimina .* de (\w+)$/.exec(t)?.[1];
      const line = ctx.recent.findIndex((l) => l.includes(`«${named}»`)) + 1;
      const counterparty = /^a ([A-Z][a-z]+)$/.exec(text)?.[1] ?? null;
      if (account || amount || remove || listed || counterparty)
        return {
          items: [],
          question: null,
          update: {
            target: /^todo/.test(t) ? ctx.recent.map((_, i) => i + 1) : named ? [line] : [],
            remove,
            kind: null,
            amount: remove ? null : amount,
            account,
            toAccount: null,
            category: listed?.name ?? null,
            counterparty,
            description: null,
            date: /\bayer\b/.test(t) ? addDays(ctx.today, -1) : null,
          },
        };
    }
    if (/mis metas|metas de ahorro/.test(t))
      return { items: [], question: { kind: 'goals', category: null, period: 'month' } };
    if (/recuerdame (apartar|ahorrar)/.test(t))
      return {
        items: [],
        question: null,
        plan: {
          kind: 'remind',
          name: /para (?:el |la )?([a-záéíóúñ]+)/i.exec(text)?.[1] ?? null,
          day: Number(/\blos (\d{1,2})\b/.exec(t)?.[1] ?? 0) || null,
        },
      };
    const saves = /\b(ahorre|aparte|saque)\b/.exec(t)?.[1];
    if (saves || /quiero ahorrar/.test(t)) {
      const name = /(?:para|del ahorro de) (?:el |la |un |una )?([a-záéíóúñ]+)/i.exec(text)?.[1] ?? null;
      const amount = parseCopAmount(text);
      return {
        items: [],
        question: null,
        plan: saves
          ? { kind: 'save', name, amount, out: saves === 'saque' }
          : {
              kind: 'goal',
              name: name ? name.charAt(0).toUpperCase() + name.slice(1) : '',
              amount,
              date: /antes de junio/.test(t) ? '2027-06-01' : null,
            },
      };
    }
    if (/mis topes|como voy con/.test(t))
      return { items: [], question: { kind: 'budgets', category: null, period: 'month' } };
    if (/que pagos|tengo que pagar/.test(t))
      return { items: [], question: { kind: 'bills', category: null, period: 'month' } };
    if (/\btope\b/.test(t))
      return {
        items: [],
        question: null,
        plan: { kind: 'budget', category: listed?.name ?? null, amount: parseCopAmount(text) },
      };
    if (/cada mes|todos los meses/.test(t)) {
      const day = /\b(?:los|el) (\d{1,2})\b/.exec(t)?.[1];
      const name = /(?:el|la|los) ([a-záéíóúñ]+)/i.exec(text)?.[1] ?? 'Pago';
      return {
        items: [],
        question: null,
        plan: {
          kind: 'recurring',
          name: name.charAt(0).toUpperCase() + name.slice(1),
          category: /arriendo/.test(t) ? 'Vivienda' : null,
          amount: parseCopAmount(text.replace(/\b(?:los|el) \d{1,2} de/i, '')),
          day: day ? Number(day) : null,
          everyMonths: 1,
        },
      };
    }
    if (/^mandame mis movimientos/.test(t))
      return {
        items: [],
        question: {
          kind: 'export',
          category: null,
          period: /este ano/.test(t) ? 'year' : 'month',
          format: /excel/.test(t) ? 'xlsx' : /pdf/.test(t) ? 'pdf' : null,
        },
      };
    if (/^(resumen de|como me fue)/.test(t))
      return {
        items: [],
        question: {
          kind: 'report',
          category: null,
          period: /semana pasada/.test(t)
            ? 'last_week'
            : /semana/.test(t)
              ? 'week'
              : /mes pasado/.test(t)
                ? 'last_month'
                : 'month',
        },
      };
    if (/^[\s¿¡]*(hey pascal,?[\s¿¡]*)?(cuanto|que saldo|mis saldos)/.test(t)) {
      const period = /hoy/.test(t)
        ? 'today'
        : /semana/.test(t)
          ? 'week'
          : /mes pasado/.test(t)
            ? 'last_month'
            : 'month';
      if (/me debe|debo|prest/.test(t))
        return { items: [], question: { kind: 'loans', category: null, period } };
      if (/tengo|saldo/.test(t)) return { items: [], question: { kind: 'balance', category: null, period } };
      const cat = ctx.categories.find((c) =>
        t.includes(
          c.name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, ''),
        ),
      );
      const kind = /recibi|me pagaron|ingres/.test(t) ? 'income' : 'spending';
      return { items: [], question: { kind, category: cat?.name ?? null, period } };
    }
    const name =
      /\b(?:a|de)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/.exec(text)?.[1] ??
      /([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)\s+me\s+(?:pago|pagó|devolvio|devolvió|abono|abonó|presto|prestó)/.exec(
        text,
      )?.[1] ??
      null;
    let kind: WalletKind | null = null;
    if (/le preste|preste/.test(t)) kind = 'loan_given';
    else if (/me presto|me prestaron/.test(t)) kind = 'loan_received';
    else if (/me (pago|devolvio|abono)\b/.test(t) && name) kind = 'repayment_in';
    else if (/le pague a .* (lo que le debia|la deuda)/.test(t)) kind = 'repayment_out';
    else if (/pase .* de .* a /.test(t)) kind = 'transfer';
    else if (/me pagaron|recibi|me consignaron|gane|vendi|me llego/.test(t)) kind = 'income';
    else if (/gaste|pague|compre|me costo/.test(t)) kind = 'expense';
    if (!kind) return { items: [], question: null };
    const account =
      ctx.accounts.find((a) => t.includes(a.toLowerCase())) ?? (/\bnequi\b/.test(t) ? 'Nequi' : null);
    const cats: [RegExp, string][] = [
      [/helado|almuerzo|comida|cena|desayuno|tinto|empanada|domicilio/, 'Comida'],
      [/mercado|supermercado/, 'Mercado'],
      [/taxi|bus|gasolina|transporte|uber|pasaje/, 'Transporte'],
      [/arriendo|alquiler/, 'Vivienda'],
      [/luz|agua|internet|celular|gas\b/, 'Servicios'],
      [/trabajo|salario|sueldo|nomina/, 'Salario'],
      [/honorarios|cuenta de cobro/, 'Honorarios'],
    ];
    const category = cats.find(([re]) => re.test(t))?.[1] ?? null;
    const desc = /\ben (?:un |una |el |la )?([a-záéíóúñ ]{3,40})$/i.exec(text.trim())?.[1]?.trim() ?? '';
    const transfer = kind === 'transfer' ? /de (\w+) a (\w+)/i.exec(text) : null;
    return {
      items: [
        {
          kind,
          amount: parseCopAmount(text),
          account: transfer ? transfer[1]! : account,
          toAccount: transfer ? transfer[2]! : null,
          category,
          counterparty: ['loan_given', 'loan_received', 'repayment_in', 'repayment_out'].includes(kind)
            ? name
            : null,
          description: desc || (kind === 'income' && /trabajo/.test(t) ? 'pago del trabajo' : ''),
          date: /\bayer\b/.test(t) ? addDays(ctx.today, -1) : null,
        },
      ],
      question: null,
    };
  }

  /** Keyword router for tests and the simulator; the worker uses Claude (ADR-075). */
  async routeMessage(
    text: string,
    ctx?: { contractor: boolean; recent?: string[]; agenda?: string[] },
  ): Promise<RouteResult> {
    const t = text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const skills: HeySkill[] = [];
    if (/^(resumen de mis gastos|como me fue|mandame mis movimientos)/.test(t))
      return { skills: ['wallet'], confidence: 0.9 };
    if (/^(ya (compre|hice|llame)|mejor a las|cancela)/.test(t) && ctx?.agenda?.length)
      return { skills: ['daily'], confidence: 0.9 };
    if (/^cambia el nombre/.test(t)) return { skills: ['wallet'], confidence: 0.9 };
    if (/^elimina los [\d.]+ de/.test(t)) return { skills: ['wallet'], confidence: 0.9 };
    if (ctx?.recent?.length && /efectivo|bancolombia|nequi|borralo|\beran\b|eso es/.test(t))
      return { skills: ['wallet'], confidence: 0.9 };
    if (
      /\b(gaste|pague|compre|me pagaron|me pago|me devolvio|me abono|me presto|preste|me debe|debo|mis deudas|tengo un credito|ahorr|apartar|aparte|saque|presupuesto|tope|que pagos|cada mes|saldo|nequi|daviplata|cuanto tengo|cuanto gaste|cuanto recibi)/.test(
        t,
      )
    )
      skills.push('wallet');
    if (/\b(reunion|agenda|recuerdame(?! apartar)|recordatorio|tarea|cita|acta|encargale|a la lista)/.test(t))
      skills.push('daily');
    if (/\b(pdf|firmar|firma este|convierte|word a|une estos|comprime)/.test(t)) skills.push('documents');
    if (/\b(suscripcion|mi plan|prueba gratis)/.test(t)) skills.push('account');
    if (/\b(poema|chiste|futbol|partido|clima|receta)/.test(t)) skills.push('out_of_scope');
    if (/\b(informe|cuenta de cobro|contrato|planilla|obligacion|supervisor)/.test(t) || !skills.length)
      skills.push('cuentafacil');
    return { skills, confidence: 0.9 };
  }

  /** What the next agenda messages mean, in order; the worker uses Claude. */
  agenda: Partial<AgendaExtraction>[] = [];
  /** What Pascal sent along with each one. */
  agendaAsked: { text: string; items: string[]; asked: boolean }[] = [];
  async extractAgenda(text: string, ctx: { items: string[]; asked: boolean }): Promise<AgendaExtraction> {
    this.agendaAsked.push({ text, items: ctx.items, asked: ctx.asked });
    return { items: [], update: null, question: null, later: null, ...this.agenda.shift() };
  }

  async interpretMessage(text: string, today: IsoDate): Promise<MessageIntent> {
    const t = text.toLowerCase();
    const months = [
      'enero',
      'febrero',
      'marzo',
      'abril',
      'mayo',
      'junio',
      'julio',
      'agosto',
      'septiembre',
      'octubre',
      'noviembre',
      'diciembre',
    ];
    const m = months.findIndex((x) => t.includes(x));
    const month = m >= 0 ? m + 1 : null;
    const r = (intent: MessageIntent['intent'], m = month): MessageIntent => ({
      intent,
      month: m,
      guess: null,
      question: null,
      date: null,
    });
    // Relative dates the regex does not read.
    if (/semana pasada/.test(t)) return { ...r('activity'), date: addDays(today, -7) };
    if (/rehac|rehag|rehiz/.test(t)) return r('redo');
    if (/\b(pasa|mueve|cambia)\b.*\b(actividad|nota)\b/.test(t)) return r('move_note');
    if (/\b(vamos|iniciar|empezar|empecemos|comenzar)\b.*\b(informe|cuenta)\b/.test(t))
      return r('open_report');
    if (/\b(certificados|antecedentes)\b.*\b(ayuda|ayúdame|descargar)\b/.test(t)) return r('guide');
    if (/^(ok|listo|gracias|dale)\b/.test(t)) return r('unclear', null);
    if (/\?$/.test(t.trim()) && t.includes('informe'))
      return {
        intent: 'unclear',
        month,
        guess: 'open_report',
        question: '¿Quieres que trabajemos en ese informe?',
        date: null,
      };
    return r('activity');
  }

  async classifyNote(text: string, obligations: Obligation[]): Promise<ClassifyResult> {
    const note = words(text);
    let best: { key: string; score: number } | null = null;
    for (const o of obligations) {
      const ow = words(o.text);
      let score = 0;
      for (const w of note) if (ow.has(w)) score++;
      if (score > 0 && (!best || score > best.score)) best = { key: o.key, score };
    }
    if (!best) return { obligationKey: null, confidence: 0 };
    return { obligationKey: best.key, confidence: Math.min(1, best.score / 3) };
  }

  /** Style passed to the last draft, for tests. */
  lastStyle: WritingStyle | null = null;

  /** «Informe…» in the file name or text reads as an activity report. */
  async readPreviousReport(doc: DocumentInput): Promise<PreviousReportReading> {
    const isActivityReport = /informe/i.test(`${doc.label} ${doc.data.toString('utf8')}`);
    return {
      isActivityReport,
      summary: isActivityReport
        ? 'Informe de actividades de agosto de 2026, CPS-0001-2026'
        : 'Una factura de servicios públicos',
      guide: 'Frases cortas en pasado impersonal.',
      examples: ['Se realizó la visita de seguimiento a la IPS.'],
    };
  }

  /** «todas» = every goal met; otherwise the numbers in order. */
  async readGoalCounts(goals: { label: string; target: number }[], text: string): Promise<(number | null)[]> {
    if (/\btodas\b/i.test(text)) return goals.map((g) => g.target);
    const n = (text.match(/\d+/g) ?? []).map(Number);
    return goals.map((_, i) => n[i] ?? null);
  }

  /** «Certificación…» in the file name or text reads as a Bancolombia savings account of the fake user. */
  async readBankCertificate(doc: DocumentInput): Promise<BankReading> {
    const isBankCertificate = /certificaci/i.test(`${doc.label} ${doc.data.toString('utf8')}`);
    return isBankCertificate
      ? {
          isBankCertificate,
          summary: 'Certificación bancaria de Bancolombia',
          bankName: 'BANCOLOMBIA',
          accountType: 'ahorros',
          accountNumber: '12345678901',
          holderName: 'MARÍA FERNANDA PRUEBA FICTICIA',
          holderDoc: '1000000001',
        }
      : {
          isBankCertificate,
          summary: 'Una factura de servicios públicos',
          bankName: null,
          accountType: null,
          accountNumber: null,
          holderName: null,
          holderDoc: null,
        };
  }

  async draftObligation(_o: Obligation, notes: Note[], style?: WritingStyle | null): Promise<DraftResult> {
    this.lastStyle = style ?? null;
    const useful = notes.filter((n) => n.text.trim().length > 0);
    if (!useful.length) return { status: 'needs_input', reason: 'Sin notas para esta obligación.' };
    const sorted = [...useful].sort((a, b) => (a.date < b.date ? -1 : 1));
    return { status: 'ok', paragraphs: sorted.map((n) => impersonal(n.text)) };
  }

  async rewrite(paragraphs: string[], instruction: string): Promise<string[]> {
    const m = /^\s*(agrega|añade|anade|incluye)\s+(que\s+)?(.+)$/i.exec(instruction);
    if (m) return [...paragraphs, impersonal(m[3]!)];
    return [impersonal(instruction)];
  }
}

/** Treats the audio bytes as UTF-8 text (the simulator sends "/audio <texto>"). */
export class FakeSTT implements STT {
  async transcribe(audio: Buffer): Promise<string> {
    return audio.toString('utf8');
  }
}

export class FixedClock implements Clock {
  constructor(private date: IsoDate) {}
  set(date: IsoDate): void {
    this.date = date;
  }
  today(): IsoDate {
    return this.date;
  }
  now(): Date {
    return new Date(`${this.date}T15:00:00Z`);
  }
}

/** Real clock in America/Bogota (UTC−5, no DST). */
export class BogotaClock implements Clock {
  today(): IsoDate {
    return new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
  }
  now(): Date {
    return new Date();
  }
}
