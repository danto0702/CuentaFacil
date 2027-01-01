import { createHash, randomInt } from 'node:crypto';
import {
  addDays,
  calendarDaysInclusive,
  dueDate,
  type ExportFormat,
  firstMonth,
  formatCOP,
  type IsoDate,
  monthlySaving,
  parseCopAmount,
  payPeriod,
  periodKeyOf,
  shiftPeriod,
} from '@cuentasbot/shared';
import type {
  InvoiceReading,
  ReceiptReading,
  StatementRow,
  WalletAccount,
  WalletCategory,
  WalletGoal,
  WalletKind,
  WalletReceipt,
  WalletRecurring,
  WalletStatement,
  WalletTx,
} from './domain.js';
import { distance } from './duplicates.js';
import type {
  DebtItem,
  Deps,
  MoneyExtraction,
  MoneyItem,
  MoneyUpdate,
  Outgoing,
  WalletMemory,
} from './ports.js';
import { type DueReport, type ReportKind, reportText } from './report.js';
import { NEAR_DAYS, type RowPlan, reconcile, rowTxId, statementDates } from './statement.js';
import { normalize } from './text.js';

/** Same list as wallet_bootstrap in supabase/migrations/20261128000002_wallet.sql. */
export const WALLET_DEFAULT_CATEGORIES: ['expense' | 'income', string, string][] = [
  ['expense', 'Comida', '🍽️'],
  ['expense', 'Mercado', '🛒'],
  ['expense', 'Transporte', '🚌'],
  ['expense', 'Vivienda', '🏠'],
  ['expense', 'Servicios', '💡'],
  ['expense', 'Salud', '🩺'],
  ['expense', 'Educación', '📚'],
  ['expense', 'Entretenimiento', '🎬'],
  ['expense', 'Ropa', '👕'],
  ['expense', 'Deudas y créditos', '💳'],
  ['expense', 'Regalos', '🎁'],
  ['expense', 'Mascotas', '🐾'],
  ['expense', 'Otros gastos', '•'],
  ['income', 'Salario', '💼'],
  ['income', 'Honorarios', '🧾'],
  ['income', 'Ventas', '🏷️'],
  ['income', 'Otros ingresos', '•'],
];

const LABEL: Record<WalletKind, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Pasaste',
  loan_given: 'Le prestaste',
  loan_received: 'Te prestó',
  repayment_in: 'Te pagó',
  repayment_out: 'Le pagaste',
};

/** Pesos with sign: a balance can be negative (spent more than the account had). */
const money = (n: number) => (n < 0 ? `-${formatCOP(-n)}` : formatCOP(n));

/** The dashboard (ADR-080). */
const WALLET_URL = 'https://wallet.pascalia.lat';

const LOANS: WalletKind[] = ['loan_given', 'loan_received', 'repayment_in', 'repayment_out'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const longDate = (d: IsoDate) =>
  `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const shortDate = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

const txt = (t: string): Outgoing => ({ type: 'text', text: t });
/** «▓▓▓░░░░░░░ 30 %». */
const progress = (saved: number, target: number) => {
  const pct = Math.min(100, Math.floor((saved / target) * 100));
  return `${'▓'.repeat(Math.floor(pct / 10))}${'░'.repeat(10 - Math.floor(pct / 10))} ${pct} %`;
};
const btns = (t: string, items: { id: string; title: string }[]): Outgoing =>
  items.length ? { type: 'buttons', text: t, buttons: items.slice(0, 3) } : txt(t);

/** Guess the kind of a new account from the name the person used. */
function accountKind(name: string): WalletAccount['kind'] {
  const n = normalize(name);
  if (/nequi|daviplata|movii|dale|rappipay|nu\b/.test(n)) return 'wallet';
  if (/debito/.test(n)) return 'bank';
  if (/tarjeta|credito|visa|master/.test(n)) return 'credit_card';
  if (/bolsillo|ahorro para/.test(n)) return 'pocket';
  if (/efectivo|billetera|caja/.test(n)) return 'cash';
  return 'bank';
}

/** Longest name the database takes. */
const ACCOUNT_NAME = 60;

/** «mi cuenta débito de Bancolombia» → «Bancolombia»: a debit card or an account is its bank. */
export function accountName(said: string): string {
  let name = said.trim().replace(/\s+/g, ' ');
  if (!/cr[eé]dito/i.test(name)) {
    const before = /^(en|con|mi|la|el|una|cuenta|tarjeta|de|del|d[eé]bito|ahorros?|corriente)\s+/i;
    while (before.test(name)) name = name.replace(before, '');
    name = name.replace(/\s+(d[eé]bito|ahorros?|corriente)$/i, '');
  }
  return (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, ACCOUNT_NAME);
}

/** What was recorded longer ago is no longer «the last one». */
const MEMORY_HOURS = 6;
const MEMORY_TXS = 5;
/** Saved movements a message can also be about, however long ago they were recorded. */
const SAVED_TXS = 30;

/** The memory kept in the conversation, or a new one. */
export function walletMemory(kept: unknown, now: Date): WalletMemory {
  const m = kept as WalletMemory | undefined;
  if (m?.at && now.getTime() - new Date(m.at).getTime() < MEMORY_HOURS * 3_600_000) return structuredClone(m);
  return { at: now.toISOString(), txs: [], unknown: [], drafts: [] };
}

/** A bare answer to Pascal's question («Nequi», «100 mil»): no need to ask the AI what it is for. */
const BARE_ANSWER =
  /^(fue |fueron |eran |en |con |de |por |desde |a |mi )*(efectivo|nequi|daviplata|bancolombia|davivienda|bbva|nu|rappipay|\$? ?[\d.,]+( mil| millon| millones| lucas)?( pesos)?)$/;
export const answersWallet = (mem: WalletMemory, text: string): boolean =>
  (mem.drafts.length > 0 || mem.unknown.length > 0 || !!mem.debt) &&
  BARE_ANSWER.test(
    normalize(text)
      .replace(/[¿?¡!]|\.$/g, '')
      .trim(),
  );

const STATEMENT_ACTIONS = new Set([
  'stok',
  'stno',
  'stacc',
  'stset',
  'stundo',
  'stsame',
  'stother',
  'stnone',
]);

const ENTERS: WalletKind[] = ['income', 'loan_received', 'repayment_in'];

/** Monday of the week of `d` (ISO dates, Bogotá). */
function monday(d: IsoDate): IsoDate {
  const day = new Date(`${d}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(d, day === 0 ? -6 : 1 - day);
}

function range(
  period: NonNullable<MoneyExtraction['question']>['period'],
  today: IsoDate,
  startDay: number,
): [IsoDate, IsoDate, string] {
  if (period === 'today') return [today, today, 'hoy'];
  if (period === 'yesterday') return [addDays(today, -1), addDays(today, -1), 'ayer'];
  if (period === 'week') return [monday(today), today, 'esta semana'];
  if (period === 'year') return [`${today.slice(0, 4)}-01-01`, today, 'este año'];
  if (period === 'last_week')
    return [addDays(monday(today), -7), addDays(monday(today), -1), 'la semana pasada'];
  // The person's own month: from payday to payday if they chose so in the dashboard (ADR-081).
  const now = periodKeyOf(today, startDay);
  const p = payPeriod(period === 'month' ? now : shiftPeriod(now, -1), startDay);
  const name = period === 'month' ? 'este mes' : 'el mes pasado';
  return [p.from, period === 'month' ? today : p.to, startDay === 1 ? name : `${name} (${p.label})`];
}

/** «hoy», «mañana», «en 5 días», «hace 2 días». */
export function dueIn(due: IsoDate, today: IsoDate): string {
  if (due === today) return 'hoy';
  if (due > today) {
    const n = calendarDaysInclusive(today, due) - 1;
    return n === 1 ? 'mañana' : `en ${n} días`;
  }
  const n = calendarDaysInclusive(due, today) - 1;
  return n === 1 ? 'ayer' : `hace ${n} días`;
}

/** How early a payment said in the chat still counts for the next due date. */
const EARLY_DAYS = 15;

/** The recurring payment a new expense is about: its name is in what the person said. */
export function matchRecurring(
  said: string,
  upcoming: WalletRecurring[],
  today: IsoDate,
): WalletRecurring | null {
  const words = ` ${normalize(said).replace(/[^a-z0-9ñ]+/g, ' ')} `;
  return (
    upcoming.find((r) => {
      const name = normalize(r.name)
        .replace(/[^a-z0-9ñ]+/g, ' ')
        .trim();
      return name && r.nextDue <= addDays(today, EARLY_DAYS) && words.includes(` ${name} `);
    }) ?? null
  );
}

/** Monthly reminder to save (worker, ADR-083). `moveId` makes «Ya los aparté» count once. */
export function goalReminder(
  g: { id: string; name: string; target: number; targetDate: IsoDate | null; saved: number },
  moveId: string,
  today: IsoDate,
): Outgoing {
  const pace = monthlySaving(g.target - g.saved, today, g.targetDate);
  return btns(
    `🎯 Hoy toca apartar para *${g.name}*${pace ? `: ${formatCOP(pace)}` : ''}.\n${progress(g.saved, g.target)} · ${formatCOP(g.saved)} de ${formatCOP(g.target)}\n\n${pace ? 'Si es otro valor, cuéntame' : 'Cuando lo hagas, cuéntame'}: «ahorré 100 mil para ${g.name.toLowerCase()}».`,
    [
      ...(pace ? [{ id: `wal:goal:${g.id}:${moveId}:${pace}`, title: 'Ya los aparté' }] : []),
      { id: `wal:gskip:${g.id}`, title: 'Este mes no' },
      { id: `wal:goff:${g.id}`, title: 'No recordarme' },
    ],
  );
}

/** Reminder of a payment that is about to be due (worker, wallet-reminders.ts). */
/** Invoices recorded from one file: more would flood the chat. */
const MAX_INVOICES = 10;

export function walletReminder(
  r: { id: string; name: string; amount: number | null; nextDue: IsoDate },
  today: IsoDate,
): Outgoing {
  const when = dueIn(r.nextDue, today);
  const verb = r.nextDue < today ? 'venció' : 'vence';
  return btns(
    `⏰ *${r.name}*${r.amount ? ` · ${formatCOP(r.amount)}` : ''} ${verb} ${when} (${shortDate(r.nextDue)}).`,
    [
      { id: `wal:paid:${r.id}:${r.nextDue}`, title: 'Ya lo pagué' },
      { id: `wal:skip:${r.id}:${r.nextDue}`, title: 'Este mes no' },
    ],
  );
}

const MORE = /\b(otr[oa]s|mas|adicional(es)?)\b(?! o menos)/;
const TOTAL = /\b(en total|total|va(mos|n)? en|qued(o|a|an|amos) en|el saldo|nada)\b/;
const THEIRS = /\b(me|nos) (deben?|debia|adeudan?|qued(o|a|aron|an) debiendo)\b/;
const OWN = /\b(debo|debemos|adeudo|adeudamos|qued(e|amos) debiendo)\b/;
/** «Pagué 20 millones a la deuda con Gte», «aboné 100 mil al crédito»: only Wallet's (ADR-105). */
export const paysDebt = (text: string): boolean =>
  /^(hoy |ayer |ya |le |les )*(pague|abone|pagamos|abonamos)\b.*\b(deudas?|prestamos?|credito|cuota)\b/.test(
    normalize(text),
  ) && (parseCopAmount(text) ?? 0) >= 1000;

/**
 * The AI once answered «Carlos Bonilla, Gte» for a payment to Gte: two known names as one person (ADR-106).
 * Only the one the message mentions counts; null when it does not say which, so Pascal asks.
 */
export function oneOf(name: string | null, text: string, known: string[]): string | null {
  if (!name?.trim()) return null;
  const words = (s: string) =>
    ` ${normalize(s)
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()} `;
  let rest = words(name);
  if (known.some((k) => words(k) === rest)) return name;
  const inside = [...known]
    .sort((a, b) => b.length - a.length)
    .filter((k) => {
      if (!words(k).trim() || !rest.includes(words(k))) return false;
      rest = rest.replace(words(k), '  ');
      return true;
    });
  // With other words it is somebody else: «Carlos Bonilla Ruiz».
  if (!inside.length || /\S/.test(rest.replace(/ (?=(y|e|la|el|a|con|deuda|prestamo) ) *\S+/g, ' ')))
    return name;
  if (inside.length === 1) return inside[0]!;
  const said = inside.filter((k) => words(text).includes(words(k)));
  return said.length === 1 ? said[0]! : null;
}

/**
 * The transcriber writes names as they sound: «GTF» for the debt with «Gte», «Carlos Onilla» for «Carlos
 * Bonilla». Put back the name they already have; only initials, or a full name with one word well heard (ADR-111).
 */
export function heardNames(text: string, known: string[]): string {
  const have = new Set(known.map(normalize));
  const initials = text.replace(/(?<!\p{L})\p{Lu}{2,5}(?!\p{L})/gu, (said) => {
    const s = normalize(said);
    if (have.has(s)) return said;
    const close = known.filter((k) => {
      const n = normalize(k);
      return /^\p{L}{2,5}$/u.test(n) && !/[aeiou].*[aeiou]/.test(n) && n[0] === s[0] && distance(n, s) === 1;
    });
    return close.length === 1 ? close[0]! : said;
  });
  return known.reduce((t, k) => {
    const name = normalize(k).split(' ');
    if (name.length < 2 || normalize(t).includes(name.join(' '))) return t;
    for (const m of t.matchAll(/\p{L}+/gu)) {
      const said = new RegExp(`^(\\p{L}+ ){${name.length - 1}}\\p{L}+`, 'u').exec(t.slice(m.index))?.[0];
      if (!said) continue;
      const words = normalize(said).split(' ');
      const wrong = words.filter((w, i) => w !== name[i]);
      const i = words.indexOf(wrong[0]!);
      if (
        wrong.length === 1 &&
        name[i]!.length >= 5 &&
        distance(wrong[0]!, name[i]!) === 1 &&
        !have.has(words.join(' '))
      )
        return t.slice(0, m.index) + k + t.slice(m.index + said.length);
    }
    return t;
  }, initials);
}

/**
 * «Crediservir - préstamo díez» is not «Crediservir - Préstamo Casa»: another loan of the same bank (ADR-108).
 */
export function ownLoan(name: string, text: string, known: string[]): string {
  const k = known.find((x) => normalize(x) === normalize(name));
  const base = k && /^(.+?) - ./.exec(k)?.[1];
  if (!base) return name;
  const at = normalize(text).indexOf(`${normalize(base)} - `);
  if (at < 0) return name;
  const rest = text
    .slice(text.toLowerCase().indexOf(base.toLowerCase()) + base.length)
    .replace(/^\s*-\s*/, '')
    .split(/[.,;:\n]|\s(?:desde|con|por|de|en|y)\s/i)[0]!
    .trim();
  const said = `${base} - ${rest}`;
  return !rest || normalize(said) === normalize(k)
    ? name
    : (known.find((x) => normalize(x) === normalize(said)) ?? said);
}

const TITLE = /^((el|la|don|dona|senora?|sr|sra|doctora?|dra?|ingeniero|ingeniera|ing)\b\.? *)+/;
/** «Carlos debe 25.000 a Carolina»: who owes and to whom, when neither is the person (ADR-102). */
export function debtOfOthers(text: string): { from: string; to: string; amount: number } | null {
  const said = text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.!]+$/, '');
  // «¿Carlos debe…?» asks; more than one phrase is for the AI.
  if (/[¿?;\n]|\by\b.*\bdeben?\b/i.test(said)) return null;
  const m = /^(.{2,60}?) (?:les? )?deben? (.+)$/i.exec(said);
  if (!m || /\b(no|me|nos|te|se|yo|que|si|cuando)$/.test(normalize(m[1]!))) return null;
  const rest = m[2]!;
  const parts =
    /^((?:\$ ?)?(?:\d|un |una |dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veint|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|quinientos|setecientos|novecientos|mil).*?) a (.+)$/i.exec(
      rest,
    );
  const swapped = parts ? null : /^a (.+?) ((?:\$ ?)?(?:\d|\S+ (?:mil|millon)).*)$/i.exec(rest);
  const money = parts?.[1] ?? swapped?.[2];
  const to = (parts?.[2] ?? swapped?.[1])?.slice(0, 60);
  const thing = normalize(money ?? '')
    .replace(/\bde pesos\b/, 'pesos')
    .split(' ')
    .at(-1)!;
  // «25.000 dosis» is not money: the amount ends in a number, its scale or «pesos».
  const isMoney = /^\$?[\d.,]+(k|m)?$|^(mil|millon(es)?|pesos|lucas?|palos?|barras?)$/.test(thing);
  const amount = money && isMoney ? parseCopAmount(money) : null;
  // Below a thousand it is not money: «debe 3 informes a la Alcaldía».
  if (!to || !amount || amount < 1000 || /^(mi|nosotros)\b/.test(normalize(to))) return null;
  return { from: m[1]!, to, amount };
}
/** «El Dr Carlos» → «Carlos»; its accents and capitals stay. */
const bareName = (name: string) => {
  const cut = TITLE.exec(normalize(name))?.[0].length ?? 0;
  return name.slice(cut).trim() || name;
};

const EVERY_MONTH = /\bcuotas?\b|\bmes(es)?\b|\bmensual|\btodos los\b|\blos \d{1,2}\b/;
/** A correction that names nothing: «no, eran 25 mil», «fue con Nequi». */
export const justThat = (text: string): boolean =>
  /^((no|ay|uy|perdon|mentira|corrijo) )*(son|eran?|fue|fueron|es) (por |de |como )?(\$ ?)?\d[\d ]*( ?(mil|k|lucas|millon(es)?|pesos))*$/.test(
    normalize(text),
  );

/** «El mercado me costó 215 mil»: another purchase, not the correction of an old one (ADR-113). */
const BOUGHT = /\b(me )?(costo|costaron|cobraron|salio (en|por)|salieron (en|por)|gaste|pague|compre)\b/;
const CORRECTS =
  /\b(no|eran?|corrig\w*|correg\w*|cambi\w*|en realidad|equivoc\w*|mentira|perdon|ayer|antier|anteayer|mejor)\b/;
export const buysAgain = (text: string): boolean => {
  const t = normalize(text);
  return BOUGHT.test(t) && !CORRECTS.test(t);
};
/** «Me costó 215»: nothing costs 215 pesos, they are thousands. */
export function inThousands(amount: number | null, text: string): number | null {
  if (!amount || amount >= 1000 || !Number.isInteger(amount)) return amount;
  return new RegExp(`(^|[^\\d.,])${amount}(?![\\d.,]*\\d)(?! *(pesos|mil|k\\b|luca))`, 'i').test(text)
    ? amount * 1000
    : amount;
}
const ALL = /\b(todos?|todas?|todo lo)\b/;
const NO_LIMIT =
  /\b(quit\w*|elimin\w*|borr\w*|sin|cancel\w*|ya no (quiero|necesito))\b.*\b(topes?|limites?|presupuestos?)\b/;

/** The words of the person decide over the AI, which sometimes turns a debt around (ADR-102). */
export function saidDebt(d: DebtItem, text: string, only: boolean): DebtItem {
  const t = normalize(text);
  const more = MORE.test(t);
  // «Tengo que pagarle el 10 de octubre» is one day, not an installment of every month (ADR-108).
  if (!d.payment && d.day && !EVERY_MONTH.test(t)) d = { ...d, day: null };
  // In a message with several debts, each phrase is of a different one.
  if (!only) return { ...d, more: more && d.adds };
  const theirs = THEIRS.test(t);
  const own = OWN.test(t);
  return {
    ...d,
    mine: theirs === own ? d.mine : own,
    adds: more || (d.adds && !TOTAL.test(t)),
    more,
  };
}

/**
 * Pascal Wallet in the chat (ADR-077). Pascal saves what it understood and lets the person change or undo
 * it (owner: «guarda y permite deshacer»), never asks before saving. A loan comes with a friendly message the
 * person forwards themselves: Pascal never writes to the other person (owner).
 */
export class WalletSkill {
  constructor(
    private readonly deps: Pick<
      Deps,
      'store' | 'ai' | 'clock' | 'newId' | 'warn' | 'invoiceMailDomain' | 'walletFile'
    >,
  ) {}

  /** The secret address that receives invoices; `fresh` replaces it (ADR-086). */
  async mailbox(userId: string, fresh = false): Promise<Outgoing[]> {
    const { store, invoiceMailDomain: domain } = this.deps;
    if (!domain)
      return [
        txt(
          '📬 El correo para facturas todavía no está listo. Por ahora envíame el ZIP, el XML o una foto por aquí.',
        ),
      ];
    let code = fresh ? null : await store.walletMailCode(userId);
    if (!code) {
      // No 0/o or 1/l: people copy it by hand.
      const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
      code = Array.from({ length: 10 }, () => letters[randomInt(letters.length)]).join('');
      await store.setWalletMailCode(userId, code);
    }
    return [
      btns(
        `📬 ${fresh ? 'Listo, la dirección anterior ya no funciona. ' : ''}Reenvía tus facturas electrónicas a esta dirección y yo las anoto:\n\n${code}@${domain}\n\nReenvía el correo completo, con su archivo adjunto. También puedes crear en tu correo una regla que las reenvíe solas; si Gmail pide un código, te lo paso por aquí.\n\nEs solo tuya: no la compartas.`,
        [{ id: 'wal:mailask', title: 'Cambiar dirección' }],
      ),
    ];
  }

  intro(): Outgoing {
    return txt(
      `💰 *Pascal Wallet*: cuéntame tus gastos, ingresos y préstamos como me los dirías a mí, por texto o nota de voz.\n\nPor ejemplo: «gasté 2000 en un helado», «me pagaron 4 millones del trabajo», «le presté 50 mil a Pedro», «¿cuánto gasté en comida este mes?». O mándame la foto de un recibo, el ZIP o XML de una factura electrónica, o el extracto de tu banco o tarjeta en PDF o Excel.${this.deps.invoiceMailDomain ? ' Si prefieres reenviarlas por correo, escribe «mi correo de facturas».' : ''}\n\nTambién puedo cuidarte un tope («ponme un tope de 400 mil en comida») y recordarte tus pagos fijos («el arriendo de 800 mil lo pago los 5 de cada mes») y llevar tus metas («quiero ahorrar 3 millones para un viaje»).\n\nCada lunes y al terminar tu mes te envío un resumen, y lo puedes pedir cuando quieras: «¿cómo me fue este mes?». También te los paso a un archivo: «mándame mis movimientos en Excel».`,
    );
  }

  async handle(userId: string, said: string, fromVoice: boolean, mem: WalletMemory): Promise<Outgoing[]> {
    const { store, ai, clock } = this.deps;
    await store.walletBootstrap(userId);
    const text = fromVoice
      ? heardNames(
          said,
          (await store.walletLoans(userId)).map((l) => l.name),
        )
      : said;
    const [accounts, categories, goals] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
      store.listWalletGoals(userId),
    ]);
    // «¿Cuánto le debes a Juan?» → «500 mil» (ADR-093).
    const waiting = mem.debt;
    delete mem.debt;
    if (waiting && answersWallet({ ...mem, debt: waiting }, text)) {
      const amount = parseCopAmount(text);
      // It completes what they said before: that is the message.
      if (amount) return this.debt(userId, { ...waiting, amount, adds: false }, accounts, mem);
    }
    mem.saying = text;
    const loans = await store.walletLoans(userId);
    const current = await this.recent(userId, mem, accounts, categories);
    const saved = (
      await Promise.all([
        store.latestWalletTxs(userId, SAVED_TXS, false),
        store.latestWalletTxs(userId, SAVED_TXS, true),
      ])
    )
      .flat()
      .filter((t) => !mem.txs.includes(t.id));
    const recent = [
      ...current,
      ...saved.map((t) => ({ line: this.line(t, accounts, categories, mem), ref: t })),
    ];
    let read: MoneyExtraction;
    try {
      read = await ai.extractMoney(text, {
        today: clock.today(),
        accounts: accounts.map((a) => a.name),
        categories: categories.map((c) => ({ kind: c.kind, name: c.name })),
        goals: goals.map((g) => g.name),
        debts: loans.map((l) => l.name),
        recent: recent.map((x) => x.line),
      });
    } catch (e) {
      this.deps.warn?.('wallet.extract_failed', { userId, error: String(e) });
      return [
        txt(
          '😕 No pude leer ese movimiento. ¿Me lo escribes de nuevo? Por ejemplo: «gasté 2000 en un helado».',
        ),
      ];
    }
    for (const i of read.items) i.amount = inThousands(i.amount, text);
    if (read.update) read.update.amount = inThousands(read.update.amount, text);
    const known = loans.map((l) => l.name);
    for (const i of read.items) {
      i.counterparty = oneOf(i.counterparty, text, known);
      if (i.counterparty) i.counterparty = ownLoan(i.counterparty, text, known);
    }
    if (read.update) read.update.counterparty = oneOf(read.update.counterparty, text, known);
    for (const d of read.debts ?? []) d.name = ownLoan(oneOf(d.name, text, known) ?? '', text, known);
    const debts: Outgoing[] = [];
    const told = read.debts ?? [];
    for (const d of told)
      debts.push(...(await this.debt(userId, saidDebt(d, text, told.length === 1), accounts, mem)));
    if (debts.length && !read.items.length) return debts;
    if (read.plan && !debts.length) return [await this.plan(userId, read.plan, categories, accounts, mem)];
    if (read.question && !debts.length) {
      mem.last = { question: { place: 'wallet', text } };
      // «El reporte de mis gastos en PDF» is a file, also when the AI takes it for a report in the chat.
      const file = /\b(pdf|excel)\b/i.exec(text)?.[1]?.toLowerCase();
      const q = read.question;
      if (file && ['report', 'movements', 'spending', 'export'].includes(q.kind))
        return [await this.answer(userId, { ...q, kind: 'export', format: file === 'pdf' ? 'pdf' : 'xlsx' })];
      return [await this.answer(userId, q)];
    }
    const out: Outgoing[] = debts;
    if (read.update && recent.length) {
      // «No, eran 25 mil» right after recording one is about that one, never an older one (ADR-109).
      if (current.length && justThat(text) && read.update.target.some((n) => n > current.length))
        read.update.target = [];
      const { target, remove } = read.update;
      const said = [...new Set(target)].flatMap((n) => recent[n - 1] ?? []);
      // Never touch another one: without a clear movement, ask which.
      if (!said.length && (target.length || !current.length)) return [this.which(recent, remove)];
      const old =
        said.length === 1 && !current.includes(said[0]!) && 'id' in said[0]!.ref ? said[0]!.ref : null;
      if (old && read.update.amount && !remove && buysAgain(text)) {
        const category = categories.find((c) => c.id === old.categoryId)?.name ?? null;
        read.items.push({
          kind: old.kind,
          amount: read.update.amount,
          account: read.update.account,
          toAccount: read.update.toAccount,
          category: read.update.category ?? category,
          counterparty: read.update.counterparty,
          description: read.update.description ?? category ?? old.description,
          date: read.update.date,
        });
        said.length = 0;
        read.update.target = [];
      }
      const txs = said.flatMap(({ ref }) => ('id' in ref ? [ref] : []));
      // Many at once cannot be taken back with one tap: they say yes first (ADR-113).
      if (remove && txs.length > 1 && (txs.length > 2 || ALL.test(normalize(text))))
        return [this.askBulk(txs, mem)];
      for (const x of said.length ? said : read.items.length ? [] : current.slice(0, 1))
        out.push(...(await this.amend(userId, x.ref, read.update, text, accounts, categories, mem)));
    } else if (read.items.length) mem.drafts = [];
    if (!out.length && !read.items.length)
      return [
        txt(
          '🤔 No alcancé a entender ese movimiento. Cuéntame qué fue, cuánto y de dónde salió o a dónde entró la plata. Por ejemplo: «gasté 20 mil en almuerzo con Nequi».',
        ),
      ];
    for (const item of read.items)
      out.push(
        ...(await this.record(
          userId,
          item,
          text,
          { source: fromVoice ? 'voice' : 'text' },
          accounts,
          categories,
          // With several movements in one message, each one is matched by its own words.
          read.items.length === 1 ? `${item.description} ${text}` : item.description,
          mem,
        )),
      );
    return out;
  }

  /** The last movements, as the AI reads them, to understand a correction or an answer (ADR-088). */
  async recent(
    userId: string,
    mem: WalletMemory,
    accounts?: WalletAccount[],
    categories?: WalletCategory[],
  ): Promise<{ line: string; ref: WalletTx | WalletMemory['drafts'][number] }[]> {
    const { store } = this.deps;
    if (!mem.drafts.length && !mem.txs.length) return [];
    const accs = accounts ?? (await store.listWalletAccounts(userId));
    const cats = categories ?? (await store.listWalletCategories(userId));
    const found = await Promise.all(mem.txs.map((id) => store.getWalletTx(id)));
    const txs = found.filter((t): t is WalletTx => !!t && t.userId === userId && !t.deletedAt);
    return [
      ...mem.drafts.map((d) => ({
        line: `UNFINISHED ${d.item.kind} ${d.item.amount ?? ''} «${d.item.description}», missing: ${d.missing}`,
        ref: d,
      })),
      ...txs.map((t) => ({ line: this.line(t, accs, cats, mem), ref: t })),
    ];
  }

  private line(t: WalletTx, accounts: WalletAccount[], categories: WalletCategory[], mem: WalletMemory) {
    const name = (id: string | null) => accounts.find((a) => a.id === id)?.name ?? 'other';
    return `${t.kind} ${t.amount} «${t.description}», category ${categories.find((c) => c.id === t.categoryId)?.name ?? 'none'}, account ${
      mem.unknown.includes(t.id) ? 'NOT SAID YET, Pascal asked' : name(t.accountId)
    }${t.toAccountId ? ` to ${name(t.toAccountId)}` : ''}, ${t.occurredOn}`;
  }

  private askBulk(txs: WalletTx[], mem: WalletMemory): Outgoing {
    mem.at = this.deps.clock.now().toISOString();
    mem.bulk = txs.map((t) => t.id);
    mem.last = { confirm: 'bulk' };
    return btns(
      `🗑️ ¿Borro estos *${txs.length} movimientos*? Todavía no he borrado nada.\n${txs.map((t) => `• ${this.oneLine(t)}`).join('\n')}`,
      [
        { id: 'wal:bulk', title: 'Sí, borrarlos' },
        { id: 'wal:bulkno', title: 'No' },
      ],
    );
  }

  /** «¿Cuál?», when the message does not say it or names one that is not there. */
  private which(recent: { ref: WalletTx | WalletMemory['drafts'][number] }[], remove: boolean): Outgoing {
    const txs = recent.flatMap(({ ref }) => ('id' in ref ? [ref] : [])).slice(0, 8);
    if (!txs.length) return txt('No encontré ese movimiento.');
    return {
      type: 'list',
      text: `No tengo claro cuál movimiento es. ¿Cuál quieres ${remove ? 'borrar' : 'cambiar'}?`,
      button: 'Ver movimientos',
      rows: txs.map((t) => ({
        id: `wal:${remove ? 'undo' : 'chg'}:${t.id}`,
        title: `${formatCOP(t.amount)} · ${shortDate(t.occurredOn)}`.slice(0, 24),
        description: (t.description || LABEL[t.kind]).slice(0, 72),
      })),
    };
  }

  /** «No fue en efectivo, lo saqué de Bancolombia», «eran 120 mil», «bórralo». */
  private async amend(
    userId: string,
    ref: WalletTx | WalletMemory['drafts'][number],
    u: MoneyUpdate,
    text: string,
    accounts: WalletAccount[],
    categories: WalletCategory[],
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const said = {
      ...(u.kind ? { kind: u.kind } : {}),
      ...(u.amount ? { amount: u.amount } : {}),
      ...(u.account ? { account: u.account } : {}),
      ...(u.toAccount ? { toAccount: u.toAccount } : {}),
      ...(u.category ? { category: u.category } : {}),
      ...(u.counterparty ? { counterparty: u.counterparty } : {}),
      ...(u.description ? { description: u.description } : {}),
      ...(u.date ? { date: u.date } : {}),
    };
    if (!('id' in ref)) {
      mem.drafts = mem.drafts.filter((d) => d !== ref);
      if (u.remove) return [txt('👌 Listo, no lo anoté.')];
      // «A Nequi»: the only thing missing may come as the account.
      if (ref.missing === 'toAccount' && !u.toAccount && u.account && ref.item.account) {
        said.toAccount = u.account;
        delete said.account;
      }
      const item = { ...ref.item, ...said };
      const from = { source: ref.voice ? ('voice' as const) : ('text' as const) };
      const words = `${item.description} ${ref.original}`;
      return this.record(userId, item, ref.original, from, accounts, categories, words, mem);
    }
    if (u.remove) return this.onReply(userId, `wal:undo:${ref.id}`, mem);
    if (!Object.keys(said).length) return [];
    const item: MoneyItem = {
      kind: ref.kind,
      amount: ref.amount,
      account: null,
      toAccount: accounts.find((a) => a.id === ref.toAccountId)?.name ?? null,
      category: categories.find((c) => c.id === ref.categoryId)?.name ?? null,
      counterparty: null,
      description: ref.description,
      date: ref.occurredOn,
      ...said,
    };
    const out = await this.record(
      userId,
      item,
      text,
      { source: ref.source, id: ref.id, keep: ref },
      accounts,
      categories,
      item.description,
      mem,
    );
    // Learn, as with «Cambiar»: the same words go to the same category next time.
    const category = categories.find((c) => normalize(c.name) === normalize(u.category ?? ''));
    const pattern = normalize(item.description).trim();
    if (category && pattern.length >= 3 && pattern.length <= 60)
      await this.deps.store.saveCategoryRule(userId, pattern, category.id);
    return out;
  }

  /**
   * A photo or PDF of a receipt (ADR-084): joins it to a movement already told, or records it. Null when it is not
   * a receipt. `contractor`: the person also sends photos for their reports.
   */
  async receipt(
    userId: string,
    file: { data: Buffer; mime: string; caption: string | null },
    contractor: boolean,
    mem: WalletMemory,
  ): Promise<Outgoing[] | null> {
    const { store, ai, clock } = this.deps;
    await store.walletBootstrap(userId);
    const [accounts, categories] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
    ]);
    const today = clock.today();
    const reading = await ai.readReceipt(
      { label: 'recibo', data: file.data, mime: file.mime },
      {
        today,
        accounts: accounts.map((a) => a.name),
        categories: categories.map((c) => ({ kind: c.kind, name: c.name })),
        caption: file.caption,
        gate: contractor,
      },
    );
    if (!reading) return null;
    if (!reading.amount)
      return [
        txt(
          `🧾 Vi el recibo${reading.merchant ? ` de *${reading.merchant}*` : ''}, pero no alcancé a leer el total en pesos. Envíame una foto más cerca y con buena luz, o escríbemelo: «gasté 45 mil en ${reading.description || 'mercado'}».`,
        ),
      ];
    return this.saveReceipt(userId, reading, file, accounts, categories, [], contractor, mem);
  }

  /**
   * A bank or card statement (ADR-089): compares it with what is recorded and shows a summary; nothing is
   * recorded until the person says so. Null when it is not a statement. `sure` false: say nothing about a file
   * that cannot be opened, it may be something else.
   */
  async statement(
    userId: string,
    file: { data: Buffer; mime: string; filename: string | null },
    mem: WalletMemory,
    sure = true,
  ): Promise<Outgoing[] | null> {
    const { store, ai, clock } = this.deps;
    await store.walletBootstrap(userId);
    const [accounts, categories, user] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
      store.getUser(userId),
    ]);
    const reading = await ai.readStatement(file, {
      today: clock.today(),
      accounts: accounts.map((a) => ({ name: a.name, card: a.kind === 'credit_card' })),
      categories: categories.map((c) => ({ kind: c.kind, name: c.name })),
      docNumber: user.docNumber,
    });
    if (!reading) return null;
    if (reading === 'locked')
      return sure
        ? [
            txt(
              '🔒 Ese PDF tiene clave y no la pude abrir con tu número de documento. Ábrelo en tu celular, guárdalo sin clave (*Imprimir → Guardar como PDF*) y envíamelo de nuevo. No me escribas la clave por aquí.',
            ),
          ]
        : null;
    if (reading === 'old_excel')
      return sure
        ? [
            txt(
              'Ese archivo es de un Excel antiguo (.xls). Ábrelo, guárdalo como *.xlsx* y envíamelo de nuevo.',
            ),
          ]
        : null;
    if (reading === 'too_long')
      return [txt('📄 Ese extracto es muy largo. Envíamelo por partes, de uno o dos meses cada una.')];
    if (!reading.rows.length)
      return [
        txt('📄 Vi que es un extracto, pero no encontré movimientos en pesos que pueda leer. No anoté nada.'),
      ];
    const id = this.deps.newId();
    const sha256 = createHash('sha256').update(file.data).digest('hex');
    if (await store.findWalletStatement(userId, sha256))
      return [txt('📄 Ese extracto ya lo tenía anotado. No lo anoté otra vez.')];
    const kind = (a: WalletAccount) => (a.kind === 'credit_card') === reading.card;
    const account = accounts.find(
      (a) =>
        kind(a) &&
        [reading.account, reading.name].some(
          (n) => n && normalize(accountName(a.name)) === normalize(accountName(n)),
        ),
    );
    const s: WalletStatement = {
      id,
      userId,
      sha256,
      accountId: account?.id ?? null,
      status: 'pending',
      reading,
      result: {},
    };
    await store.saveWalletStatement(s);
    return this.statementSummary(s, mem);
  }

  private async compare(s: WalletStatement, accounts: WalletAccount[]) {
    const [from, to] = statementDates(s.reading);
    const own = new Set(s.reading.rows.map((_, i) => rowTxId(s.id, i)));
    const around = 5 + NEAR_DAYS;
    const txs = await this.deps.store.walletTxsBetween(s.userId, addDays(from, -around), addDays(to, around));
    return {
      from,
      to,
      // What an interrupted attempt of this same statement recorded does not count.
      ...reconcile(
        s.reading,
        s.accountId,
        accounts,
        txs.filter((t) => !own.has(t.id)),
      ),
    };
  }

  private async statementSummary(s: WalletStatement, mem: WalletMemory): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const accounts = await store.listWalletAccounts(s.userId);
    const { from, to, plans, missing } = await this.compare(s, accounts);
    const r = s.reading;
    const account = accounts.find((a) => a.id === s.accountId);
    const of = (action: RowPlan['action']) =>
      plans.filter((p) => p.action === action).map((p) => r.rows[p.row]!);
    const added = plans.filter((p) => p.action === 'new');
    const sum = (kind: string) => {
      const list = added.filter((p) => p.kind === kind).map((p) => r.rows[p.row]!.amount);
      return { n: list.length, total: list.reduce((a, b) => a + b, 0) };
    };
    const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
    const [out, income, moved] = [sum('expense'), sum('income'), sum('transfer')];
    const lines = [
      `📄 Extracto de *${account?.name ?? r.name}*${r.last4 ? ` (termina en ${r.last4})` : ''}, del ${shortDate(from)} al ${shortDate(to)}: ${n(r.rows.length, 'movimiento', 'movimientos')}.`,
    ];
    const news: string[] = [];
    if (out.n) news.push(`• ${n(out.n, 'gasto', 'gastos')}: ${formatCOP(out.total)}`);
    if (income.n) news.push(`• ${n(income.n, 'ingreso', 'ingresos')}: ${formatCOP(income.total)}`);
    if (moved.n)
      news.push(
        `• ${n(moved.n, 'pasada', 'pasadas')} entre tus cuentas: ${formatCOP(moved.total)} (no es gasto)`,
      );
    if (news.length) lines.push(`*Nuevos*\n${news.join('\n')}`);
    const big = added
      .filter((p) => p.kind !== 'transfer')
      .map((p) => r.rows[p.row]!)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    if (big.length) lines.push(`Los más grandes:\n${big.map((x) => `• ${this.rowLine(x)}`).join('\n')}`);
    const rest: string[] = [];
    if (of('known').length)
      rest.push(`✔️ ${n(of('known').length, 'ya lo tenías anotado', 'ya los tenías anotados')}.`);
    if (of('doubt').length)
      rest.push(
        `❓ ${n(of('doubt').length, 'se parece a algo que anotaste', 'se parecen a algo que anotaste')} en otra cuenta. Te pregunto después.`,
      );
    if (of('pending').length)
      rest.push(
        `↔️ ${n(of('pending').length, 'pasada entre tus cuentas que no anoto, porque no sé', 'pasadas entre tus cuentas que no anoto, porque no sé')} cuál es la otra cuenta: ${of(
          'pending',
        )
          .slice(0, 3)
          .map((x) => this.rowLine(x))
          .join('; ')}. Dímelo así: «pasé 200 mil de ${account?.name ?? r.name} a Nequi».`,
      );
    if (of('old').length)
      rest.push(
        `🗓️ ${n(of('old').length, 'compra es de otro mes', 'compras son de otros meses')} (cuotas): no la${of('old').length === 1 ? '' : 's'} anoto otra vez.`,
      );
    if (r.foreign) rest.push(`💵 ${n(r.foreign, 'está', 'están')} en otra moneda, y solo anoto pesos.`);
    if (missing.length)
      rest.push(
        `🔎 ${n(missing.length, 'movimiento que anotaste no sale', 'movimientos que anotaste no salen')} en el extracto: ${missing
          .slice(0, 3)
          .map((t) => this.oneLine(t))
          .join('; ')}.`,
      );
    if (r.unread)
      rest.push(
        `⚠️ ${n(r.unread, 'fila no la leí', 'filas no las leí')} con seguridad y no la${r.unread === 1 ? '' : 's'} anoto.`,
      );
    if (r.difference)
      rest.push(
        `⚠️ Lo que leí no cuadra con los saldos del extracto por ${formatCOP(Math.abs(r.difference))}. Puede faltar algún movimiento: revísalo antes de anotar.`,
      );
    if (rest.length) lines.push(rest.join('\n'));
    if (!added.length && !of('doubt').length) {
      await store.saveWalletStatement({ ...s, status: 'discarded' });
      if (mem.statement === s.id) delete mem.statement;
      return [txt([...lines, 'No hay nada nuevo por anotar.'].join('\n\n'))];
    }
    mem.at = clock.now().toISOString();
    mem.statement = s.id;
    // Apart: WhatsApp cuts the text of a message with buttons at 1,024 letters.
    return [
      txt(lines.join('\n\n')),
      btns(
        account
          ? `¿Lo anoto en *${account.name}*?`
          : `No tienes esa cuenta en Wallet. ¿Creo *${r.name}* y lo anoto ahí?`,
        [
          { id: `wal:stok:${s.id}`, title: account ? 'Sí, anotar' : 'Crear y anotar' },
          { id: `wal:stacc:${s.id}`, title: 'Es de otra cuenta' },
          { id: `wal:stno:${s.id}`, title: 'No anotar' },
        ],
      ),
    ];
  }

  private rowLine(r: StatementRow): string {
    return `${r.in ? '+' : ''}${formatCOP(r.amount)} ${r.description} (${shortDate(r.date)})`;
  }

  private async onStatement(
    userId: string,
    action: string,
    id: string,
    other: string,
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const { store } = this.deps;
    const s = await store.getWalletStatement(userId, id);
    if (!s) return [txt('Ese extracto ya no lo tengo. Envíamelo de nuevo.')];
    if (action === 'stundo') {
      if (s.status !== 'done') return [txt('Ese extracto ya no está anotado.')];
      await store.deleteWalletTxs(userId, s.result.txIds ?? []);
      await store.saveWalletStatement({ ...s, status: 'undone', result: {} });
      return [txt(`↩️ Listo, quité los ${s.result.txIds?.length ?? 0} movimientos de ese extracto.`)];
    }
    if (action === 'stsame' || action === 'stother' || action === 'stnone')
      return this.settleDoubt(s, action, Number(other));
    if (s.status === 'done') return [txt('Ese extracto ya quedó anotado.')];
    if (s.status !== 'pending')
      return [txt('Ese extracto quedó sin anotar. Si lo quieres, envíamelo de nuevo.')];
    if (action === 'stno') {
      await store.saveWalletStatement({ ...s, status: 'discarded' });
      if (mem.statement === id) delete mem.statement;
      return [txt('👌 Listo, no anoté nada de ese extracto.')];
    }
    const accounts = await store.listWalletAccounts(userId);
    // A card statement goes to a card, and the others to the rest.
    const fits = accounts.filter((a) => (a.kind === 'credit_card') === s.reading.card && a.kind !== 'cash');
    if (action === 'stacc')
      return [
        {
          type: 'list',
          text: '¿De qué cuenta es este extracto?',
          button: 'Ver cuentas',
          rows: [
            ...fits.slice(0, 9).map((a) => ({
              id: `wal:stset:${id}:${a.id}`,
              title: a.name.slice(0, 24),
              ...(a.name.length > 24 ? { description: a.name } : {}),
            })),
            { id: `wal:stset:${id}:new`, title: 'Crear una cuenta', description: s.reading.name },
          ],
        },
      ];
    if (action === 'stset') {
      if (other !== 'new' && !fits.some((a) => a.id === other))
        return [txt('Esa cuenta ya no está en tu lista.')];
      const next = { ...s, accountId: other === 'new' ? null : other };
      await store.saveWalletStatement(next);
      return this.statementSummary(next, mem);
    }
    return this.recordStatement(s, accounts, mem);
  }

  private async recordStatement(
    s: WalletStatement,
    accounts: WalletAccount[],
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const { store } = this.deps;
    const { userId, reading } = s;
    const notes: string[] = [];
    let account = accounts.find((a) => a.id === s.accountId);
    if (!account) {
      // «Es de otra cuenta → Crear» with a name that is taken: «Bancolombia 1234».
      const taken = (n: string) => accounts.some((a) => normalize(a.name) === normalize(n));
      const name = taken(reading.name) ? `${reading.name} ${reading.last4 ?? '2'}` : reading.name;
      account =
        accounts.find((a) => normalize(a.name) === normalize(name)) ??
        (await store.createWalletAccount(
          userId,
          name.slice(0, ACCOUNT_NAME),
          reading.card ? 'credit_card' : accountKind(name) === 'wallet' ? 'wallet' : 'bank',
        ));
      if (!accounts.includes(account)) accounts.push(account);
      notes.push(`🆕 Creé la cuenta *${account.name}*.`);
      s = { ...s, accountId: account.id };
      await store.saveWalletStatement(s);
    }
    const { plans } = await this.compare(s, accounts);
    const make = await this.txMaker(s);
    const txs = plans.flatMap((p) => (p.action === 'new' ? [make(p.row, p.kind, p.from, p.to)] : []));
    const doubts = plans.flatMap((p) => (p.action === 'doubt' ? [{ row: p.row, txId: p.txId }] : []));
    if (txs.length) await store.saveWalletTxs(txs);
    const done: WalletStatement = {
      ...s,
      status: 'done',
      result: { txIds: txs.map((t) => t.id), doubts },
    };
    await store.saveWalletStatement(done);
    delete mem.statement;
    notes.push(
      `Míralos en tu tablero: ${WALLET_URL}. Si alguno quedó en otra categoría, dímelo: «lo de Terpel es transporte».`,
    );
    const out: Outgoing[] = [];
    if (txs.length)
      out.push(
        btns(
          `✅ Anoté ${txs.length} ${txs.length === 1 ? 'movimiento' : 'movimientos'} en *${account.name}*.\n\n${notes.join('\n')}`,
          [{ id: `wal:stundo:${s.id}`, title: 'Deshacer todo' }],
        ),
      );
    const ask = await this.nextDoubt(done);
    if (ask) out.push(ask);
    return out.length ? out : [txt('No había nada nuevo por anotar.')];
  }

  /** Turns rows into movements, with the person's own category rules first. */
  private async txMaker(s: WalletStatement) {
    const { store } = this.deps;
    const [categories, rules] = await Promise.all([
      store.listWalletCategories(s.userId),
      store.listCategoryRules(s.userId),
    ]);
    rules.sort((a, b) => b.pattern.length - a.pattern.length);
    return (
      i: number,
      kind: 'expense' | 'income' | 'transfer',
      from: string,
      to: string | null,
    ): WalletTx => {
      const row = s.reading.rows[i]!;
      const words = normalize(row.description);
      const mine = categories.filter((c) => c.kind === kind);
      const rule = rules.find(
        (r) => words.includes(normalize(r.pattern)) && mine.some((c) => c.id === r.categoryId),
      );
      const category =
        mine.find((c) => c.id === rule?.categoryId) ??
        mine.find((c) => normalize(c.name) === normalize(row.category ?? '')) ??
        mine.find((c) => c.name.startsWith('Otros'));
      return {
        id: rowTxId(s.id, i),
        userId: s.userId,
        kind,
        amount: row.amount,
        accountId: from,
        toAccountId: to,
        categoryId: category?.id ?? null,
        counterpartyId: null,
        description: row.description.slice(0, 200),
        occurredOn: row.date,
        source: 'statement',
      };
    };
  }

  /** «¿Es el mismo?», one at a time; those deleted meanwhile are simply new. */
  private async nextDoubt(s: WalletStatement): Promise<Outgoing | null> {
    const [d, ...more] = s.result.doubts ?? [];
    if (!d) return null;
    const tx = await this.deps.store.getWalletTx(d.txId);
    const account = (await this.deps.store.listWalletAccounts(s.userId)).find((a) => a.id === tx?.accountId);
    const told = tx
      ? `${this.oneLine(tx)}${account ? `, en ${account.name}` : ''}`
      : 'un movimiento que borraste';
    return btns(
      `❓ En el extracto sale *${this.rowLine(s.reading.rows[d.row]!)}*, y tú anotaste ${told}. ¿Es el mismo?${more.length ? `\n\n(Después de este ${more.length === 1 ? 'queda 1' : `quedan ${more.length}`} por revisar)` : ''}`,
      [
        { id: `wal:stsame:${s.id}:${d.row}`, title: 'Es el mismo' },
        { id: `wal:stother:${s.id}:${d.row}`, title: 'Son distintos' },
        ...(more.length ? [{ id: `wal:stnone:${s.id}`, title: 'Todos son distintos' }] : []),
      ],
    );
  }

  private async settleDoubt(s: WalletStatement, action: string, row: number): Promise<Outgoing[]> {
    const { store } = this.deps;
    const doubts = s.result.doubts ?? [];
    const now = action === 'stnone' ? doubts : doubts.filter((d) => d.row === row);
    if (s.status !== 'done' || !now.length || !s.accountId) return [txt('Eso ya quedó resuelto.')];
    const said: string[] = [];
    const txIds = [...(s.result.txIds ?? [])];
    if (action === 'stsame') {
      const tx = await store.getWalletTx(now[0]!.txId);
      if (!tx || tx.userId !== s.userId || tx.deletedAt) return this.settleDoubt(s, 'stother', row);
      await store.saveWalletTx({ ...tx, accountId: s.accountId });
      const name = (await store.listWalletAccounts(s.userId)).find((a) => a.id === s.accountId)?.name;
      said.push(`✅ Es el mismo: lo pasé a *${name}* y no lo anoté otra vez.`);
    } else {
      const make = await this.txMaker(s);
      const txs = now.map((d) =>
        make(d.row, s.reading.rows[d.row]!.in ? 'income' : 'expense', s.accountId!, null),
      );
      await store.saveWalletTxs(txs);
      txIds.push(...txs.map((t) => t.id));
      said.push(`✅ Anoté aparte ${txs.map((t) => `${formatCOP(t.amount)} (${t.description})`).join(', ')}.`);
    }
    const next = { ...s, result: { txIds, doubts: doubts.filter((d) => !now.includes(d)) } };
    await store.saveWalletStatement(next);
    const ask = await this.nextDoubt(next);
    return [txt(said.join('\n')), ...(ask ? [ask] : [])];
  }

  /** The XML or ZIP of electronic invoices (ADR-085). Null when it holds none. */
  async invoices(userId: string, data: Buffer, mem: WalletMemory): Promise<Outgoing[] | null> {
    const { store, ai } = this.deps;
    await store.walletBootstrap(userId);
    const [accounts, categories, user] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
      store.getUser(userId),
    ]);
    const found = await ai.readInvoices(
      data,
      categories.map((c) => ({ kind: c.kind, name: c.name })),
    );
    if (!found.length) return null;
    const out: Outgoing[] = [];
    for (const f of found.slice(0, MAX_INVOICES))
      out.push(...(await this.invoice(userId, f, user.docNumber, accounts, categories, mem)));
    if (found.length > MAX_INVOICES)
      out.push(
        txt(
          `Ese archivo trae ${found.length} facturas y anoté las primeras ${MAX_INVOICES}. Envíame las demás en otro archivo.`,
        ),
      );
    return out;
  }

  private async invoice(
    userId: string,
    f: InvoiceReading,
    docNumber: string,
    accounts: WalletAccount[],
    categories: WalletCategory[],
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const who = `${f.reading.merchant ? ` de *${f.reading.merchant}*` : ''}${f.reading.number ? ` (${f.reading.number})` : ''}`;
    if (f.creditNote)
      return [
        txt(
          `🧾 Esa es una *nota crédito*${who}${f.reading.amount ? ` por ${formatCOP(f.reading.amount)}` : ''}: te devuelven o te descuentan plata, así que no la anoté como gasto. Si ya te la devolvieron, dímelo: «me devolvieron 45 mil de ${f.reading.merchant ?? 'una compra'}».`,
        ),
      ];
    if (f.currency !== 'COP')
      return [
        txt(
          `🧾 La factura${who} está en ${f.currency}, y solo anoto pesos. Dime cuánto te cobraron en pesos: «gasté 45 mil en ${f.reading.merchant ?? 'una compra'}».`,
        ),
      ];
    if (!f.reading.amount)
      return [txt(`🧾 La factura${who} no tiene ningún valor por pagar, así que no anoté nada.`)];
    // The person's own invoice: they are the one who gets paid.
    const own = docNumber.replace(/\D/g, '');
    const mine = own.length >= 5 && f.reading.nit?.split('-')[0] === own;
    const reading: ReceiptReading = mine
      ? {
          ...f.reading,
          kind: 'income',
          category: null,
          description: `factura ${f.reading.number ?? ''}`.trim(),
        }
      : f.reading;
    const today = this.deps.clock.today();
    const notes =
      f.dueDate && f.dueDate >= today
        ? [
            `⏳ Es a crédito y vence el ${shortDate(f.dueDate)}. Si todavía no ${mine ? 'te la pagan' : 'la pagas'}, toca *Deshacer* y envíamela ese día.`,
          ]
        : [];
    return this.saveReceipt(userId, reading, f, accounts, categories, notes, false, mem);
  }

  private async saveReceipt(
    userId: string,
    reading: ReceiptReading,
    file: { data: Buffer; mime: string },
    accounts: WalletAccount[],
    categories: WalletCategory[],
    notes: string[],
    contractor: boolean,
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const today = clock.today();
    const amount = reading.amount!;
    const what = reading.xml ? 'esta factura' : 'este recibo';
    const id = this.deps.newId();
    const sha256 = createHash('sha256').update(file.data).digest('hex');
    const same = await store.findWalletReceipt(userId, sha256, reading);
    // The same id is this very message, retried after a failure: go on.
    if (same && same.id !== id) {
      const tx = (await store.getWalletTx(same.txId))!;
      return [
        txt(
          `🧾 ${reading.xml ? 'Esa factura ya la tenía' : 'Ese recibo ya lo tenía'}: ${this.oneLine(tx)}. No ${reading.xml ? 'la' : 'lo'} anoté otra vez.`,
        ),
      ];
    }
    const receipt = { id, userId, sha256, mime: file.mime, reading };
    const day = reading.date && reading.date <= today ? reading.date : today;
    // Retried after joining it to a movement: join it to the same one.
    const joined = same ? await store.getWalletTx(same.txId) : null;
    const told =
      joined && joined.source !== 'receipt'
        ? joined
        : (await store.txsWithoutReceipt(userId, reading.kind, amount, addDays(day, -3), addDays(day, 3)))[0];
    if (told) {
      await store.saveWalletReceipt({ ...receipt, txId: told.id }, file.data);
      return [
        btns(`📎 Uní ${what} a lo que ya me habías contado: ${this.oneLine(told)}.`, [
          { id: `wal:rnew:${id}`, title: reading.kind === 'income' ? 'Es otro ingreso' : 'Es otro gasto' },
          { id: `wal:rdel:${id}`, title: reading.xml ? 'Quitar la factura' : 'Quitar la foto' },
        ]),
      ];
    }
    const txId = this.deps.newId();
    const out = await this.recordReceipt(userId, reading, txId, accounts, categories, notes, contractor, mem);
    try {
      await store.saveWalletReceipt({ ...receipt, txId }, file.data);
    } catch (e) {
      this.deps.warn?.('wallet.receipt_save_failed', { userId, error: String(e) });
      out.push(txt('El gasto quedó anotado, pero no pude guardar el archivo.'));
    }
    return out;
  }

  private oneLine(tx: WalletTx): string {
    return `${LABEL[tx.kind]} ${formatCOP(tx.amount)}${tx.description ? ` (${tx.description})` : ''} del ${shortDate(tx.occurredOn)}`;
  }

  private recordReceipt(
    userId: string,
    reading: ReceiptReading,
    txId: string,
    accounts: WalletAccount[],
    categories: WalletCategory[],
    notes: string[],
    contractor: boolean,
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const description = reading.description || reading.merchant || '';
    const said = `${description} ${reading.merchant ?? ''}`;
    if (reading.cufe)
      notes.unshift(
        `🧾 Factura electrónica: tomé los datos de su ${reading.xml ? 'archivo XML' : 'código QR'}.`,
      );
    return this.record(
      userId,
      { ...reading, description, toAccount: null, counterparty: null },
      said,
      {
        source: 'receipt',
        id: txId,
        notes,
        ...(contractor ? { action: { id: `wal:rcf:${txId}`, title: 'Es de mi informe' } } : {}),
      },
      accounts,
      categories,
      said,
      mem,
    );
  }

  /** «Es otro gasto»: the receipt leaves the movement it was joined to and gets its own. */
  private async splitReceipt(userId: string, receipt: WalletReceipt, mem: WalletMemory): Promise<Outgoing[]> {
    const { store } = this.deps;
    const joined = await store.getWalletTx(receipt.txId);
    if (joined?.source === 'receipt') return [txt(`Listo, ya quedó aparte: ${this.oneLine(joined)}.`)];
    const [accounts, categories] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
    ]);
    const txId = this.deps.newId();
    const out = await this.recordReceipt(userId, receipt.reading, txId, accounts, categories, [], false, mem);
    await store.moveWalletReceipt(userId, receipt.id, txId);
    return out;
  }

  /** «Es de mi informe»: the photo goes back to CuentaFacil and the movement disappears. */
  async takeBackPhoto(userId: string, txId: string): Promise<{ data: Buffer; mime: string } | null> {
    const { store } = this.deps;
    const receipt = await store.walletReceiptOf(userId, txId);
    const data = receipt && (await store.walletReceiptFile(userId, receipt.id));
    if (!receipt || !data) return null;
    await store.deleteWalletTx(txId);
    await store.deleteWalletReceipt(userId, receipt.id);
    return { data, mime: receipt.mime };
  }

  private async record(
    userId: string,
    item: MoneyItem,
    original: string,
    from: {
      source: WalletTx['source'];
      id?: string;
      notes?: string[];
      action?: { id: string; title: string };
      /** The movement being corrected: what the person did not mention stays. */
      keep?: WalletTx;
    },
    accounts: WalletAccount[],
    categories: WalletCategory[],
    said: string,
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const { keep } = from;
    // Something it cannot be recorded without: ask, and keep the rest for the next message.
    const wait = (missing: string, question: string): Outgoing[] => {
      mem.at = clock.now().toISOString();
      if (!keep)
        mem.drafts = [...mem.drafts, { item, missing, original, voice: from.source === 'voice' }].slice(-3);
      return [txt(question)];
    };
    const today = clock.today();
    const upcoming = keep ? [] : await store.walletUpcoming(userId);
    // The installment of a debt lowers it: it is not one more expense (ADR-093).
    const owed = item.kind === 'expense' ? matchRecurring(said, upcoming, today)?.counterpartyId : null;
    if (owed) {
      const to = (await store.walletLoans(userId)).find((l) => l.counterpartyId === owed);
      if (to) item = { ...item, kind: 'repayment_out', counterparty: to.name };
    }
    const about = item.description ? ` lo de «${item.description}»` : '';
    const enters = ENTERS.includes(item.kind);
    const amount = item.amount ?? null;
    if (!amount || amount <= 0 || !Number.isInteger(amount))
      return wait(
        'amount',
        about ? `¿Cuánto fue${about}?` : enters ? '¿Cuánto te entró?' : '¿Cuánto fue? Dime el valor.',
      );
    const loan = LOANS.includes(item.kind);
    const who = item.counterparty?.trim() || null;
    const sameWho = loan && !who ? (keep?.counterpartyId ?? null) : null;
    if (loan && !who && !sameWho)
      return wait(
        'counterparty',
        item.kind === 'loan_received' || item.kind === 'repayment_in' ? '¿Quién te la dio?' : '¿A quién?',
      );
    if (item.kind === 'transfer') {
      if (!item.toAccount) return wait('toAccount', '¿A qué cuenta pasaste la plata?');
      if (!item.account && !keep) return wait('account', '¿De qué cuenta salió la plata?');
    }
    const notes: string[] = [...(from.notes ?? [])];
    const kept = accounts.find((a) => a.id === keep?.accountId);
    let account = item.account || !kept ? (await this.account(userId, item.account, accounts, notes))! : kept;
    const toAccount =
      item.kind === 'transfer' ? await this.account(userId, item.toAccount, accounts, notes, false) : null;
    if (toAccount && toAccount.id === account.id) {
      item = { ...item, toAccount: null };
      return wait('toAccount', `Esa plata ya estaba en *${account.name}*. ¿A qué otra cuenta la pasaste?`);
    }

    const counterpartyId = loan ? (sameWho ?? (await store.counterpartyId(userId, who!))) : null;
    const bill =
      item.kind === 'expense'
        ? matchRecurring(said, upcoming, today)
        : item.kind === 'repayment_out'
          ? (upcoming.find(
              (r) =>
                r.counterpartyId === counterpartyId &&
                r.nextDue <= addDays(today, EARLY_DAYS) &&
                amount >= (r.amount ?? 0),
            ) ?? null)
          : null;
    const billAccount = item.account ? null : accounts.find((a) => a.id === bill?.accountId);
    if (billAccount) account = billAccount;
    const accountKnown = !!item.account || !!billAccount || (!!keep && !mem.unknown.includes(keep.id));
    let vague = false;
    let category: WalletCategory | null = null;
    if (item.kind === 'expense' || item.kind === 'income') {
      // Rules are saved normalized (no accents, lower case), so the text is compared the same way.
      const ruled = keep ? null : await store.matchCategoryRule(userId, normalize(original));
      category =
        categories.find((c) => c.id === ruled) ??
        categories.find((c) => bill && c.id === bill.categoryId) ??
        categories.find(
          (c) => c.kind === item.kind && normalize(c.name) === normalize(item.category ?? ''),
        ) ??
        null;
      vague = !category;
      category ??= categories.find((c) => c.kind === item.kind && c.name.startsWith('Otros')) ?? null;
    }
    const person = who ?? (await store.walletLoans(userId)).find((l) => l.counterpartyId === sameWho)?.name;
    const tx: WalletTx = {
      id: from.id ?? this.deps.newId(),
      userId,
      kind: item.kind,
      amount,
      accountId: account.id,
      toAccountId: toAccount?.id ?? null,
      categoryId: category?.id ?? null,
      counterpartyId,
      description: (item.description || '').slice(0, 200),
      occurredOn: item.date && item.date <= today ? item.date : today,
      source: from.source,
      ...(bill ? { recurringId: bill.id, recurringDue: bill.nextDue } : {}),
      ...(keep?.recurringId && item.kind === keep.kind
        ? { recurringId: keep.recurringId, recurringDue: keep.recurringDue ?? null }
        : {}),
    };
    await store.saveWalletTx(tx);
    // Only what is new: a corrected movement was there before this message.
    if (!keep && (from.source === 'text' || from.source === 'voice'))
      mem.made = [...(mem.made ?? []), { undo: `wal:undo:${tx.id}`, text: original }];
    mem.at = clock.now().toISOString();
    mem.txs = [tx.id, ...mem.txs.filter((x) => x !== tx.id)].slice(0, MEMORY_TXS);
    mem.unknown = [...mem.unknown.filter((x) => x !== tx.id && mem.txs.includes(x))];
    if (!accountKnown) mem.unknown.push(tx.id);
    if (bill) {
      const next = (await store.walletUpcoming(userId)).find((r) => r.id === bill.id);
      notes.push(
        `📌 Marqué *${bill.name}* como pagado.${next ? ` El próximo es el ${shortDate(next.nextDue)}.` : ''}`,
      );
    }
    // A limit already announced is not announced again when only the account changes.
    if (!keep || keep.amount !== tx.amount || keep.categoryId !== tx.categoryId || keep.kind !== tx.kind)
      notes.push(...(await this.limits(userId, tx, category)));

    const when = tx.occurredOn === today ? 'hoy' : shortDate(tx.occurredOn);
    const what = tx.description ? `\n${tx.description} · ${when}` : `\n${when}`;
    const head = keep ? '✏️ Corregido:' : '✅';
    const place = accountKnown ? ` · ${account.name}` : '';
    let line: string;
    if (tx.kind === 'transfer')
      line = `${head} ${LABEL.transfer} ${formatCOP(amount)} de ${account.name} a ${toAccount!.name}`;
    else if (loan) {
      const debt = (await store.walletLoans(userId)).find((l) => l.counterpartyId === counterpartyId);
      const name = person ?? debt?.name ?? 'Esa persona';
      const pending = debt
        ? debt.owedToMe > 0
          ? `\n${name} te debe ${formatCOP(debt.owedToMe)}.`
          : debt.iOwe > 0
            ? `\nLe debes ${formatCOP(debt.iOwe)} a ${name}.`
            : debt.owedToMe < 0
              ? `\nTe pagó ${formatCOP(-debt.owedToMe)} de más: quedaron a favor de ${name}.`
              : debt.iOwe < 0
                ? `\nLe pagaste ${formatCOP(-debt.iOwe)} de más: quedaron a tu favor.`
                : `\n${name} y tú quedaron a paz y salvo. 🙌`
        : `\n${name} y tú quedaron a paz y salvo. 🙌`;
      const verb =
        tx.kind === 'loan_given' || tx.kind === 'repayment_out'
          ? `${LABEL[tx.kind]} a *${name}*`
          : `*${name}* ${LABEL[tx.kind].toLowerCase()}`;
      line = `${head} ${verb} ${formatCOP(amount)}${place}${pending}`;
    } else
      line = `${head} ${LABEL[tx.kind]} ${formatCOP(amount)} · ${category ? `${category.icon} ${category.name}` : 'Sin categoría'}${place}`;

    // What the person did not say is asked, never supposed in silence (ADR-088).
    const ask: string[] = [];
    if (vague && !tx.description)
      ask.push(tx.kind === 'income' ? '¿De qué fue ese ingreso?' : '¿En qué lo gastaste?');
    else if (vague) ask.push('¿En qué categoría lo pongo?');
    if (!accountKnown)
      ask.push(
        `${enters ? '¿A dónde entró la plata?' : '¿De dónde salió la plata?'} Por ahora quedó en *${account.name}*: escríbeme el banco, la app o la tarjeta, o escoge aquí.`,
      );

    const actions: { id: string; title: string }[] = [];
    if (tx.kind === 'loan_given') actions.push({ id: `wal:ask:${tx.id}`, title: 'Mensaje para cobrar' });
    if (!accountKnown)
      actions.push(...accounts.slice(0, 6).map((a) => ({ id: `wal:acc:${tx.id}:${a.id}`, title: a.name })));
    if (accountKnown || !loan)
      actions.push({
        id: `wal:chg:${tx.id}`,
        title: accountKnown ? 'Cambiar' : 'Cambiar categoría',
      });
    actions.push({ id: `wal:undo:${tx.id}`, title: 'Deshacer' });
    if (from.action) actions.push(from.action);
    const body = [`${line}${what}`, notes.join('\n'), ask.join(' ')].filter(Boolean).join('\n\n');
    if (actions.length <= 3 && actions.every((x) => x.title.length <= 20)) return [btns(body, actions)];
    return [
      {
        type: 'list',
        text: body,
        button: accountKnown ? 'Ver opciones' : 'Escoger',
        rows: actions.map((x) => ({ id: x.id, title: x.title.slice(0, 24) })),
      },
    ];
  }

  /** What to say when this expense takes the person past 80 % or 100 % of a limit (only when crossing it). */
  private async limits(userId: string, tx: WalletTx, category: WalletCategory | null): Promise<string[]> {
    const { store, clock } = this.deps;
    if (tx.kind !== 'expense') return [];
    const budgets = await store.listWalletBudgets(userId);
    if (!budgets.length) return [];
    const [from, to] = range('month', clock.today(), await store.walletStartDay(userId));
    if (tx.occurredOn < from || tx.occurredOn > to) return [];
    const totals = await store.walletTotals(userId, from, to);
    return budgets.flatMap((b) => {
      if (b.categoryId !== null && b.categoryId !== category?.id) return [];
      const spent =
        b.categoryId === null
          ? totals.expense
          : (totals.byCategory.find((c) => c.kind === 'expense' && c.categoryId === b.categoryId)?.amount ??
            0);
      const before = spent - tx.amount;
      const what = b.categoryId === null ? 'tu tope del mes' : `tu tope de *${category!.name}*`;
      if (spent > b.amount && before <= b.amount)
        return [`🔴 Te pasaste de ${what}: llevas ${formatCOP(spent)} de ${formatCOP(b.amount)}.`];
      if (spent >= b.amount * 0.8 && before < b.amount * 0.8)
        return [
          `🟡 Vas en el ${Math.floor((spent / b.amount) * 100)} % de ${what}: te quedan ${formatCOP(b.amount - spent)}.`,
        ];
      return [];
    });
  }

  /** «Muéstrame los últimos movimientos» (ADR-108). */
  private async latest(userId: string): Promise<Outgoing> {
    const { store } = this.deps;
    const [txs, names] = await Promise.all([
      Promise.all([store.latestWalletTxs(userId, 10, false), store.latestWalletTxs(userId, 10, true)]),
      store.walletNames(userId),
    ]);
    const last = txs
      .flat()
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn))
      .slice(0, 10);
    if (!last.length)
      return txt('🧾 Aún no tienes movimientos. Cuéntame uno: «gasté 20 mil en almuerzo con Nequi».');
    const enters = ['income', 'loan_received', 'repayment_in'];
    return txt(
      `🧾 Tus últimos movimientos:\n${last
        .map((t) => {
          const sign = t.kind === 'transfer' ? '↔️' : enters.includes(t.kind) ? '🟢 +' : '🔴 −';
          const to = t.toAccountId ? ` → ${names.get(t.toAccountId) ?? ''}` : '';
          return `${sign} ${formatCOP(t.amount)} · ${t.description} · ${names.get(t.accountId) ?? ''}${to} · ${shortDate(t.occurredOn)}`;
        })
        .join('\n')}\n\nPara verlos todos: «mándame mis movimientos en Excel».`,
    );
  }

  /** «Ponme un tope…» and «el arriendo lo pago los 5 de cada mes» (ADR-081). */
  private async plan(
    userId: string,
    plan: NonNullable<MoneyExtraction['plan']>,
    categories: WalletCategory[],
    accounts: WalletAccount[],
    mem: WalletMemory,
  ): Promise<Outgoing> {
    const { store, clock } = this.deps;
    if (plan.kind === 'rename') return this.rename(userId, plan, accounts, mem);
    const wanted = 'category' in plan ? (plan.category ?? '') : '';
    const category =
      categories.find((c) => c.kind === 'expense' && normalize(c.name) === normalize(wanted)) ?? null;
    if (plan.kind === 'budget') {
      if (!plan.amount && NO_LIMIT.test(normalize(mem.saying ?? ''))) {
        if (plan.category && !category) return txt(`No tienes un tope en «${plan.category}».`);
        const where = category ? `en ${category.icon} ${category.name}` : 'para todos tus gastos';
        return txt(
          (await store.deleteWalletBudget(userId, category?.id ?? null))
            ? `👌 Quité el tope ${where}. Ya no te aviso de eso.`
            : `No tenías un tope ${where}.`,
        );
      }
      if (!plan.amount)
        return txt('¿De cuánto es el tope? Dímelo así: «ponme un tope de 400 mil en comida».');
      if (plan.category && !category)
        return txt(`No tienes la categoría «${plan.category}». Créala en tu tablero: ${WALLET_URL}/ajustes`);
      await store.saveWalletBudget(userId, category?.id ?? null, plan.amount);
      const [from, to] = range('month', clock.today(), await store.walletStartDay(userId));
      const totals = await store.walletTotals(userId, from, to);
      const spent = category
        ? (totals.byCategory.find((c) => c.kind === 'expense' && c.categoryId === category.id)?.amount ?? 0)
        : totals.expense;
      return txt(
        `✅ Tope de *${formatCOP(plan.amount)}* al mes ${category ? `en ${category.icon} ${category.name}` : 'para todos tus gastos'}. Llevas ${formatCOP(spent)}. Te aviso cuando vayas en el 80 %.`,
      );
    }
    if (plan.kind === 'goal') return this.newGoal(userId, plan, mem.saying ?? '');
    if (plan.kind === 'remind') return this.remind(userId, plan);
    if (plan.kind === 'save') return this.save(userId, plan);
    if (!plan.name || !plan.day)
      return txt(
        '¿Qué día del mes lo pagas? Dímelo así: «el arriendo de 800 mil lo pago los 5 de cada mes».',
      );
    const startsOn = firstMonth(clock.today(), plan.day);
    const name = plan.name.slice(0, 60);
    await store.saveWalletRecurring(userId, {
      name,
      amount: plan.amount,
      categoryId: category?.id ?? null,
      everyMonths: plan.everyMonths,
      startsOn,
      dueDay: plan.day,
    });
    const saved = (await store.walletUpcoming(userId)).find((r) => normalize(r.name) === normalize(name));
    const every =
      plan.everyMonths === 1
        ? 'cada mes'
        : plan.everyMonths === 12
          ? 'cada año'
          : `cada ${plan.everyMonths} meses`;
    return btns(
      `✅ Pago fijo *${name}*${plan.amount ? ` de ${formatCOP(plan.amount)}` : ''}, ${every}. El próximo es el ${shortDate(dueDate(startsOn, plan.day, 1, 0))} y te aviso el día antes.\n\nCuando lo pagues, cuéntamelo como siempre: «pagué ${name.toLowerCase()}».`,
      saved ? [{ id: `wal:stop:${saved.id}`, title: 'Quitar pago fijo' }] : [],
    );
  }

  /** Wallet keeps what the person owes or is owed: it asks whether this money is theirs (ADR-102). */
  async othersDebt(userId: string, d: { from: string; to: string; amount: number }): Promise<Outgoing[]> {
    const said = bareName(d.from).replace(/:/g, ' ');
    const words = normalize(said).split(/\s+/);
    const same = (await this.deps.store.walletLoans(userId)).filter((l) => {
      const known = normalize(l.name).split(/\s+/);
      return words.every((w) => known.includes(w));
    });
    const name = same.length === 1 ? same[0]!.name : said;
    const owed = same.length === 1 && same[0]!.owedToMe > 0 ? same[0]!.owedToMe : 0;
    return [
      btns(
        `🤔 Entendí que *${name}* le debe ${formatCOP(d.amount)} a *${d.to}*. En Wallet solo llevo lo que te deben a ti y lo que tú debes.\n\n¿Esa plata es tuya?${owed ? ` La sumo a los ${formatCOP(owed)} que ya te debe.` : ''}`,
        [
          { id: `wal:dyes:${d.amount}:${name.slice(0, 60)}`, title: 'Sí, me la debe' },
          { id: 'wal:dno', title: 'No es mía' },
        ],
      ),
    ];
  }

  /** «Le debo 500 mil a Juan»: a debt that already existed, without money moving now (ADR-093). */
  private async debt(
    userId: string,
    d: DebtItem,
    accounts: WalletAccount[],
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const name = d.name.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!name)
      return [
        txt(
          d.mine
            ? '¿A quién le debes y cuánto? Dímelo así: «le debo 500 mil a Juan».'
            : '¿Quién te debe y cuánto? Dímelo así: «Pedro me debe 200 mil».',
        ),
      ];
    mem.at = clock.now().toISOString();
    const card =
      d.mine &&
      (/\b(tarjeta|visa|mastercard|american express)\b/.test(normalize(name)) ||
        accounts.some((a) => a.kind === 'credit_card' && normalize(a.name) === normalize(name)));
    if (card && d.amount === null) {
      mem.debt = d;
      return [txt(`¿Cuánto debes hoy en *${name}*?`)];
    }
    if (card) {
      // What is owed on a card is the balance of its account: purchases and payments already move it.
      const notes: string[] = [];
      const a = (await this.account(userId, name, accounts, notes))!;
      const now = (await store.walletBalances(userId)).find((b) => b.accountId === a.id)?.balance ?? 0;
      const balance = (d.more ? now : 0) - d.amount!;
      await store.setWalletBalance(userId, a.id, balance);
      const before = now < 0 && now !== balance ? ` Antes iba en ${formatCOP(-now)}.` : '';
      return [
        txt(
          `💳 *${a.name}*: debes ${formatCOP(Math.max(0, -balance))}.${before}\n\nLo que compres con ella sube la deuda. Cuando la pagues, cuéntame: «pasé 300 mil de Nequi a la tarjeta».${d.day ? `\n\nPara que te avise del pago, dime: «recuérdame pagar la tarjeta los ${d.day} de cada mes».` : ''}`,
        ),
      ];
    }
    const side = d.mine ? 'i_owe' : 'owed_to_me';
    const owes = async () =>
      (await store.walletLoans(userId)).find((l) => normalize(l.name) === normalize(name));
    const old = await owes();
    const before = (d.mine ? old?.iOwe : old?.owedToMe) ?? 0;
    if (d.amount === null && (before <= 0 || !d.day)) {
      mem.debt = { ...d, name };
      return [txt(d.mine ? `¿Cuánto le debes en total a *${name}*?` : `¿Cuánto te debe *${name}* en total?`)];
    }
    const counterpartyId = old?.counterpartyId ?? (await store.counterpartyId(userId, name));
    // A debt told is a new one, on top of what there was, unless they say it is the total (ADR-102).
    // With its installment it is the same credit told again.
    const adds = !!d.amount && (d.more || (d.adds && !d.day && !d.payment));
    const change = d.amount === null ? 0 : adds ? d.amount : d.amount - before;
    const id = this.deps.newId();
    if (change) {
      await store.saveWalletDebt(userId, { id, counterpartyId, side, amount: change, onDate: clock.today() });
      mem.made = [...(mem.made ?? []), { undo: `wal:dundo:${id}`, text: mem.saying ?? '' }];
    }
    const total = before + change;
    const who = old?.name ?? name;
    const undo = change ? [{ id: `wal:dundo:${id}`, title: 'Deshacer' }] : [];
    // One tap to have it the other way.
    if (change && before > 0 && d.amount)
      undo.push({
        id: `wal:dset:${id}:${counterpartyId}:${d.mine ? 'i' : 'o'}:${adds ? d.amount - before : d.amount}:${before}`,
        title: adds ? 'Ese es el total' : 'Sumar a lo anterior',
      });
    if (total <= 0)
      return [
        btns(
          d.mine
            ? `🙌 Listo, ya no le debes nada a *${who}*.\n\nNo moví plata de tus cuentas. Si pagaste ahora, toca *Deshacer* y cuéntame cuánto y de dónde salió: «le pagué 100 mil a ${who} desde Nequi».`
            : `🙌 Listo, *${who}* ya no te debe nada.\n\nNo moví plata de tus cuentas. Si te pagó ahora, toca *Deshacer* y cuéntame cuánto y a dónde entró: «${who} me pagó 100 mil a Nequi».`,
          undo,
        ),
      ];
    const lines = [
      d.mine ? `💸 Le debes ${formatCOP(total)} a *${who}*.` : `🤝 *${who}* te debe ${formatCOP(total)}.`,
    ];
    if (before > 0 && change)
      lines.push(
        adds
          ? `Sumé ${formatCOP(change)} a los ${formatCOP(before)} que ya ${d.mine ? 'le debías' : 'te debía'}.`
          : `Antes iba en ${formatCOP(before)}.`,
      );
    if (d.mine && d.day) {
      const startsOn = firstMonth(clock.today(), d.day);
      await store.saveWalletRecurring(userId, {
        name: `Cuota ${who}`.slice(0, 60),
        amount: d.payment,
        categoryId: null,
        everyMonths: 1,
        startsOn,
        dueDay: d.day,
        counterpartyId,
      });
      lines.push(
        `📌 Cuota${d.payment ? ` de ${formatCOP(d.payment)}` : ''} cada mes. La próxima es el ${shortDate(dueDate(startsOn, d.day, 1, 0))} y te aviso el día antes.`,
      );
    } else if (d.mine && d.payment)
      lines.push(
        `¿Qué día pagas la cuota? Dímelo así y te la recuerdo: «la cuota de ${who} es de ${formatCOP(d.payment)} los 5».`,
      );
    lines.push(
      '',
      d.mine
        ? `No moví plata de tus cuentas. Cuando abones, cuéntame: «le pagué 100 mil a ${who}».`
        : `No moví plata de tus cuentas. Cuando te pague, cuéntame: «${who} me pagó 100 mil».`,
    );
    return [btns(lines.join('\n'), undo)];
  }

  /** «Quiero ahorrar 3 millones para un viaje» (ADR-082). */
  private async newGoal(
    userId: string,
    plan: { name: string; amount: number | null; date: IsoDate | null },
    saying: string,
  ): Promise<Outgoing> {
    const { store, clock } = this.deps;
    if (!plan.name || !plan.amount)
      return txt(
        '¿Para qué quieres ahorrar y cuánto? Dímelo así: «quiero ahorrar 3 millones para un viaje antes de junio».',
      );
    const today = clock.today();
    const date = plan.date && plan.date > today ? plan.date : null;
    let name = plan.name.slice(0, 60);
    // Another goal is never changed because the AI took one name for the other (ADR-113).
    const words = normalize(saying);
    if (
      (await store.listWalletGoals(userId)).some((g) => normalize(g.name) === normalize(name)) &&
      !words.includes(normalize(name))
    ) {
      const own =
        /.*\bpara (?:comprar(?:me)? |ir a |pagar )?(?:el |la |los |las |un |una |unos |unas |mi |mis )?([a-zñ]+(?: [a-zñ]+)?)$/.exec(
          words,
        )?.[1];
      if (!own)
        return txt(
          `Ya tienes la meta *${name}*. Si es otra, dime cómo se llama: «quiero ahorrar 3 millones para la moto».`,
        );
      name = own.charAt(0).toUpperCase() + own.slice(1);
    }
    await store.saveWalletGoal(userId, { name, target: plan.amount, targetDate: date });
    const goal = (await store.listWalletGoals(userId)).find((g) => normalize(g.name) === normalize(name));
    const pace = monthlySaving(plan.amount - (goal?.saved ?? 0), today, date);
    return btns(
      `🎯 Meta *${name}*: ${formatCOP(plan.amount)}${date ? ` para el ${longDate(date)}` : ''}.${pace ? ` Te sale a ${formatCOP(pace)} al mes.` : ''}\n\nCuando apartes plata, cuéntame: «ahorré 100 mil para ${name.toLowerCase()}».`,
      goal && !goal.remindDay ? [{ id: `wal:gday:${goal.id}`, title: 'Recordarme cada mes' }] : [],
    );
  }

  /** The goals a name may be about: all of them when they do not say which. */
  private goalsNamed(goals: WalletGoal[], name: string | null): WalletGoal[] {
    const said = normalize(name ?? '');
    if (!said) return goals;
    return goals.filter((g) => {
      const n = normalize(g.name);
      return ` ${n} `.includes(` ${said} `) || ` ${said} `.includes(` ${n} `);
    });
  }

  /** «Recuérdame apartar para el viaje los 15» (ADR-083). */
  private async remind(userId: string, plan: { name: string | null; day: number | null }): Promise<Outgoing> {
    const goals = await this.deps.store.listWalletGoals(userId);
    if (!goals.length)
      return txt('🎯 Primero crea la meta: «quiero ahorrar 3 millones para un viaje antes de junio».');
    const matches = this.goalsNamed(goals, plan.name);
    if (matches.length === 1) return this.setReminder(userId, matches[0]!, plan.day);
    return {
      type: 'list',
      text: '¿Para qué meta te lo recuerdo?',
      button: 'Ver metas',
      rows: (matches.length ? matches : goals)
        .slice(0, 10)
        .map((g) => ({ id: `wal:gday:${g.id}:${plan.day ?? ''}`, title: g.name.slice(0, 24) })),
    };
  }

  /** Without a day, the one their month starts: when they get paid. */
  private async setReminder(userId: string, goal: WalletGoal, wanted: number | null): Promise<Outgoing> {
    const { store, clock } = this.deps;
    const day = wanted ?? (await store.walletStartDay(userId));
    const today = clock.today();
    await store.setWalletGoalReminder(userId, goal.id, day, today);
    return btns(
      `🔔 Te recuerdo apartar para *${goal.name}* el ${day} de cada mes. El próximo es el ${shortDate(dueDate(firstMonth(today, day), day, 1, 0))}.\n\nSi prefieres otro día: «recuérdame apartar para ${goal.name.toLowerCase()} los 15».`,
      [{ id: `wal:goff:${goal.id}`, title: 'No recordarme' }],
    );
  }

  /** «Ahorré 100 mil para el viaje», «saqué 50 mil del ahorro de la moto». */
  private async save(
    userId: string,
    plan: { name: string | null; amount: number | null; out: boolean },
  ): Promise<Outgoing> {
    const goals = await this.deps.store.listWalletGoals(userId);
    if (!goals.length)
      return txt(
        '🎯 Aún no tienes metas de ahorro. Crea una así: «quiero ahorrar 3 millones para un viaje antes de junio».',
      );
    if (!plan.amount)
      return txt(
        `¿Cuánto ${plan.out ? 'sacaste' : 'apartaste'}? Dímelo así: «ahorré 100 mil para ${goals[0]!.name.toLowerCase()}».`,
      );
    const matches = this.goalsNamed(goals, plan.name);
    const amount = plan.out ? -plan.amount : plan.amount;
    if (matches.length === 1) return this.moveGoal(userId, matches[0]!, this.deps.newId(), amount);
    // Each row carries its move id: tapping it twice counts once.
    return {
      type: 'list',
      text: `${plan.out ? '¿De qué meta sacaste' : '¿Para qué meta apartaste'} ${formatCOP(plan.amount)}?`,
      button: 'Ver metas',
      rows: (matches.length ? matches : goals)
        .slice(0, 10)
        .map((g) => ({ id: `wal:goal:${g.id}:${this.deps.newId()}:${amount}`, title: g.name.slice(0, 24) })),
    };
  }

  private async moveGoal(
    userId: string,
    goal: WalletGoal,
    moveId: string,
    amount: number,
  ): Promise<Outgoing> {
    const { store, clock } = this.deps;
    const saved = await store.moveWalletGoal(userId, goal.id, moveId, amount);
    if (saved === null) return txt(`En *${goal.name}* solo tienes ${formatCOP(goal.saved)} apartados.`);
    const missing = goal.target - saved;
    const pace = monthlySaving(missing, clock.today(), goal.targetDate);
    const head =
      amount > 0
        ? `✅ Apartaste ${formatCOP(amount)} para *${goal.name}*.`
        : `✅ Sacaste ${formatCOP(-amount)} de *${goal.name}*.`;
    const tail =
      missing <= 0
        ? '🎉 ¡Cumpliste la meta!'
        : `Te faltan ${formatCOP(missing)}${pace ? `: ${formatCOP(pace)} al mes hasta el ${longDate(goal.targetDate!)}` : ''}.`;
    return btns(
      `${head}\n${progress(saved, goal.target)} · ${formatCOP(saved)} de ${formatCOP(goal.target)}\n${tail}`,
      [{ id: `wal:gundo:${moveId}`, title: 'Deshacer' }],
    );
  }

  /** Buttons of a reminder or of a new recurring payment. */
  private async onBill(
    userId: string,
    action: string,
    id: string,
    due: string,
    mem: WalletMemory,
  ): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const bill = (await store.walletUpcoming(userId)).find((r) => r.id === id);
    if (!bill) return [txt('Ese pago fijo ya no está en tu lista.')];
    if (action === 'stop') {
      await store.stopWalletRecurring(userId, id);
      return [txt(`Listo, quité el pago fijo *${bill.name}*. Lo que ya pagaste sigue anotado.`)];
    }
    if (bill.nextDue !== due)
      return [txt(`*${bill.name}* ya estaba al día. El próximo es el ${shortDate(bill.nextDue)}.`)];
    if (action === 'skip') {
      await store.skipWalletRecurring(userId, id, due);
      const next = (await store.walletUpcoming(userId)).find((r) => r.id === id);
      return [
        txt(
          `👌 Este no cuenta.${next ? ` El próximo *${bill.name}* es el ${shortDate(next.nextDue)}.` : ''}`,
        ),
      ];
    }
    if (!bill.amount)
      return [txt(`¿Cuánto pagaste? Dímelo así: «pagué ${bill.name.toLowerCase()} por 96 mil».`)];
    const [accounts, categories] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
    ]);
    return this.record(
      userId,
      {
        kind: 'expense',
        amount: bill.amount,
        account: accounts.find((a) => a.id === bill.accountId)?.name ?? null,
        toAccount: null,
        category: categories.find((c) => c.id === bill.categoryId)?.name ?? null,
        counterparty: null,
        description: bill.name,
        date: clock.today(),
      },
      bill.name,
      { source: 'text' },
      accounts,
      categories,
      bill.name,
      mem,
    );
  }

  /** The account the person named; created on first mention («Nequi»). Without a name, the default one. */
  private async account(
    userId: string,
    name: string | null,
    accounts: WalletAccount[],
    notes: string[],
    fallback = true,
  ): Promise<WalletAccount | null> {
    const wanted = accountName(name ?? '');
    if (!wanted) return fallback ? (accounts.find((a) => a.isDefault) ?? accounts[0] ?? null) : null;
    const found = accounts.find((a) =>
      [a.name, accountName(a.name)].some((n) => normalize(n) === normalize(wanted)),
    );
    if (found) return found;
    // «Tarjeta de crédito Bancolombia» is the MasterCard of that bank when there is only one.
    if (accountKind(wanted) === 'credit_card') {
      const words = normalize(wanted).split(/\s+/);
      const cards = accounts.filter((a) => {
        const has = normalize(a.name).split(/\s+/);
        return a.kind === 'credit_card' && words.every((w) => w === 'de' || has.includes(w));
      });
      if (cards.length === 1) return cards[0]!;
    }
    const created = await this.deps.store.createWalletAccount(userId, wanted, accountKind(wanted));
    accounts.push(created);
    notes.push(`🆕 Creé la cuenta *${created.name}*.`);
    return created;
  }

  /** «Cambia el nombre a la cuenta, debe ser …»: the one they name, or the one of the last movement. */
  private async rename(
    userId: string,
    plan: { name: string; account: string | null },
    accounts: WalletAccount[],
    mem: WalletMemory,
  ): Promise<Outgoing> {
    const { store } = this.deps;
    const name = plan.name.trim().replace(/\s+/g, ' ').slice(0, ACCOUNT_NAME);
    if (!name) return txt('¿Qué nombre le pongo a la cuenta?');
    const last = !plan.account && mem.txs[0] ? await store.getWalletTx(mem.txs[0]) : null;
    const account = plan.account
      ? accounts.find((a) => normalize(a.name) === normalize(plan.account!))
      : last?.userId === userId && !last.deletedAt && !mem.unknown.includes(last.id)
        ? accounts.find((a) => a.id === last.accountId)
        : undefined;
    if (!account)
      return txt(
        `¿A cuál cuenta le cambio el nombre? Tienes:\n${accounts.map((a) => `• ${a.name}`).join('\n')}\n\nEscríbeme, por ejemplo: «cambia el nombre de ${accounts[0]?.name ?? 'Efectivo'} a ${name}».`,
      );
    if (!(await store.renameWalletAccount(userId, account.id, name)))
      return txt(`Ya tienes otra cuenta que se llama *${name}*. ¿Qué otro nombre le pongo?`);
    return txt(`✏️ Listo, la cuenta *${account.name}* ahora se llama *${name}*. Sus movimientos siguen ahí.`);
  }

  /** What is owed, or null when there is nothing. */
  async debts(userId: string): Promise<Outgoing | null> {
    const { store } = this.deps;
    const some =
      (await store.walletLoans(userId)).some((l) => l.iOwe > 0) ||
      (await store.walletBalances(userId)).some((b) => b.kind === 'credit_card' && b.balance < 0);
    return some ? this.answer(userId, { kind: 'loans', category: null, period: 'month' }) : null;
  }

  private async answer(userId: string, q: NonNullable<MoneyExtraction['question']>): Promise<Outgoing> {
    const { store, clock } = this.deps;
    if (q.kind === 'balance') {
      const bs = await store.walletBalances(userId);
      const total = bs.reduce((n, b) => n + b.balance, 0);
      const aside = (await store.listWalletGoals(userId)).reduce((n, g) => n + g.saved, 0);
      return txt(
        `💰 Tus saldos:\n${bs.map((b) => `• ${b.name}: ${money(b.balance)}`).join('\n')}\n\n*Total: ${money(total)}*${aside ? `\n🎯 Apartado en metas: ${formatCOP(aside)}\nLibre: ${money(total - aside)}` : ''}`,
      );
    }
    if (q.kind === 'loans') {
      const ls = await store.walletLoans(userId);
      const owed = ls.filter((l) => l.owedToMe > 0);
      const mine = ls.filter((l) => l.iOwe > 0);
      const cards = (await store.walletBalances(userId)).filter(
        (b) => b.kind === 'credit_card' && b.balance < 0,
      );
      if (!owed.length && !mine.length && !cards.length)
        return txt(
          '🤝 No tienes deudas ni préstamos pendientes. Para anotar una: «le debo 500 mil a Juan» o «debo 8 millones al Banco de Bogotá, la cuota es de 350 mil los 5».',
        );
      const bills = await store.walletUpcoming(userId);
      const parts: string[] = [];
      const total = (ns: number[]) =>
        ns.length > 1 ? `\n*Total: ${formatCOP(ns.reduce((n, x) => n + x, 0))}*` : '';
      if (mine.length || cards.length)
        parts.push(
          `💸 Debes:\n${[
            ...mine.map((l) => {
              const b = bills.find((r) => r.counterpartyId === l.counterpartyId);
              return `• ${l.name}: ${formatCOP(l.iOwe)}${b ? `\n   Cuota${b.amount ? ` de ${formatCOP(b.amount)}` : ''}: ${shortDate(b.nextDue)}` : ''}`;
            }),
            ...cards.map((c) => `• 💳 ${c.name}: ${formatCOP(-c.balance)}`),
          ].join('\n')}${total([...mine.map((l) => l.iOwe), ...cards.map((c) => -c.balance)])}`,
        );
      if (owed.length)
        parts.push(
          `🤝 Te deben:\n${owed.map((l) => `• ${l.name}: ${formatCOP(l.owedToMe)}`).join('\n')}${total(owed.map((l) => l.owedToMe))}`,
        );
      return txt(parts.join('\n\n'));
    }
    if (q.kind === 'goals') {
      const goals = await store.listWalletGoals(userId);
      if (!goals.length)
        return txt(
          '🎯 Aún no tienes metas de ahorro. Crea una así: «quiero ahorrar 3 millones para un viaje antes de junio».',
        );
      return txt(
        `🎯 Tus metas:\n\n${goals
          .map((g) => {
            const pace = monthlySaving(g.target - g.saved, clock.today(), g.targetDate);
            return `*${g.name}*\n${progress(g.saved, g.target)} · ${formatCOP(g.saved)} de ${formatCOP(g.target)}${g.saved >= g.target ? ' 🎉' : `\nTe faltan ${formatCOP(g.target - g.saved)}`}${g.saved < g.target && pace ? `\n${formatCOP(pace)} al mes hasta el ${longDate(g.targetDate!)}` : ''}`;
          })
          .join('\n\n')}`,
      );
    }
    if (q.kind === 'bills') {
      const today = clock.today();
      const soon = (await store.walletUpcoming(userId)).filter((r) => r.nextDue <= addDays(today, 31));
      if (!soon.length)
        return txt(
          '📌 No tienes pagos fijos para los próximos días. Cuéntame uno así: «el arriendo de 800 mil lo pago los 5 de cada mes».',
        );
      const known = soon.reduce((n, r) => n + (r.amount ?? 0), 0);
      return txt(
        `📌 Lo que viene:\n${soon.map((r) => `• ${r.name}${r.amount ? `: ${formatCOP(r.amount)}` : ''} · ${shortDate(r.nextDue)} (${dueIn(r.nextDue, today)})`).join('\n')}${known ? `\n\n*Total: ${formatCOP(known)}*` : ''}`,
      );
    }
    if (q.kind === 'movements') return this.latest(userId);
    const [from, to, label] = range(q.period, clock.today(), await store.walletStartDay(userId));
    if (q.kind === 'export') return this.exportFile(userId, from, to, q.format ?? null, label);
    if (q.kind === 'report') {
      const week = q.period === 'week' || q.period === 'last_week';
      // A day is too short to compare and a year is not over: only their expenses.
      if (q.period !== 'today' && q.period !== 'yesterday' && q.period !== 'year')
        return txt(
          await this.reportFor(
            userId,
            week ? 'week' : 'month',
            from,
            to,
            q.period === 'week' || q.period === 'month',
          ),
        );
    }
    const totals = await store.walletTotals(userId, from, to);
    if (q.kind === 'budgets') {
      const budgets = await store.listWalletBudgets(userId);
      if (!budgets.length)
        return txt('🎯 Aún no tienes topes. Ponme uno así: «ponme un tope de 400 mil en comida».');
      const cats = await store.listWalletCategories(userId);
      const lines = budgets.flatMap((b) => {
        const c = cats.find((x) => x.id === b.categoryId);
        if (b.categoryId && !c) return [];
        const spent = b.categoryId
          ? (totals.byCategory.find((x) => x.kind === 'expense' && x.categoryId === b.categoryId)?.amount ??
            0)
          : totals.expense;
        const left = b.amount - spent;
        return [
          `${left < 0 ? '🔴' : spent >= b.amount * 0.8 ? '🟡' : '🟢'} ${c?.name ?? 'Todos tus gastos'}: ${formatCOP(spent)} de ${formatCOP(b.amount)} · ${left < 0 ? `te pasaste por ${formatCOP(-left)}` : `te quedan ${formatCOP(left)}`}`,
        ];
      });
      return txt(`🎯 Tus topes ${label}:\n${lines.join('\n')}`);
    }
    const kind = q.kind === 'income' ? 'income' : 'expense';
    if (q.category) {
      const row = totals.byCategory.find(
        (r) => r.kind === kind && normalize(r.name) === normalize(q.category!),
      );
      const amount = row?.amount ?? 0;
      return txt(
        `${row?.icon ?? '•'} ${kind === 'income' ? 'Recibiste' : 'Gastaste'} ${formatCOP(amount)} en ${row?.name ?? q.category} ${label}.`,
      );
    }
    const total = kind === 'income' ? totals.income : totals.expense;
    const top = totals.byCategory
      .filter((r) => r.kind === kind)
      .slice(0, 5)
      .map((r) => `• ${r.icon} ${r.name}: ${formatCOP(r.amount)}`);
    return txt(
      `${kind === 'income' ? '💼 Recibiste' : '🧾 Gastaste'} *${formatCOP(total)}* ${label}.${top.length ? `\n${top.join('\n')}` : ''}`,
    );
  }

  /** Movements between two dates as a file; without a format, it asks which (ADR-091). */
  private async exportFile(
    userId: string,
    from: IsoDate,
    to: IsoDate,
    format: ExportFormat | null,
    label = `del ${shortDate(from)} al ${shortDate(to)}`,
  ): Promise<Outgoing> {
    const { store, walletFile } = this.deps;
    if (!walletFile) return txt(`Descárgalos en ${WALLET_URL}/movimientos`);
    const txs = await store.walletTxsBetween(userId, from, to);
    if (!txs.length) return txt(`No tienes movimientos anotados ${label}.`);
    const count = txs.length === 1 ? '1 movimiento' : `${txs.length} movimientos`;
    if (!format)
      return btns(`📁 Tienes ${count} ${label}. ¿En qué archivo los quieres?`, [
        { id: `wal:exp:xlsx:${from}:${to}`, title: 'Excel' },
        { id: `wal:exp:pdf:${from}:${to}`, title: 'PDF' },
      ]);
    const [names, user] = await Promise.all([store.walletNames(userId), store.getUser(userId)]);
    const name = (id: string | null) => (id ? (names.get(id) ?? null) : null);
    const file = await walletFile(
      {
        owner: user.fullName,
        from,
        to,
        rows: txs
          .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn))
          .map((t) => ({
            date: t.occurredOn,
            kind: t.kind,
            description: t.description,
            category: name(t.categoryId),
            person: name(t.counterpartyId),
            account: name(t.accountId) ?? '',
            toAccount: name(t.toAccountId),
            amount: t.amount,
          })),
      },
      format,
    );
    return { type: 'document', ...file, caption: `📁 ${count} ${label}.` };
  }

  /** The summary Pascal sends on its own when the week or the month ends (ADR-090). */
  async report(r: DueReport): Promise<Outgoing[]> {
    return [
      txt(await this.reportFor(r.userId, r.kind, r.from, r.to, false)),
      // Apart: WhatsApp cuts the text of a message with buttons at 1,024 letters.
      btns(
        r.kind === 'week'
          ? 'Te lo envío cada lunes. ¿Algo no cuadra? Dímelo por aquí y lo corrijo.'
          : 'Te lo envío cuando termina tu mes. ¿Algo no cuadra? Dímelo por aquí y lo corrijo.',
        [{ id: `wal:rpoff:${r.kind}`, title: 'No enviarlo más' }],
      ),
    ];
  }

  /** `running`: the period is not over, so it is compared with the same days of the one before. */
  private async reportFor(
    userId: string,
    kind: ReportKind,
    from: IsoDate,
    to: IsoDate,
    running: boolean,
  ): Promise<string> {
    const { store, clock } = this.deps;
    const startDay = await store.walletStartDay(userId);
    const last =
      kind === 'week'
        ? { from: addDays(from, -7), to: addDays(from, -1) }
        : payPeriod(shiftPeriod(periodKeyOf(from, startDay), -1), startDay);
    const same = addDays(last.from, calendarDaysInclusive(from, to) - 1);
    const lastTo = running && same < last.to ? same : last.to;
    const [totals, before, txs, budgets, categories, bills] = await Promise.all([
      store.walletTotals(userId, from, to),
      store.walletTotals(userId, last.from, lastTo),
      store.walletTxsBetween(userId, from, to),
      // Limits are for the month: in a week they say little.
      kind === 'month' ? store.listWalletBudgets(userId) : [],
      store.listWalletCategories(userId),
      store.walletUpcoming(userId),
    ]);
    const name = kind === 'week' ? 'semana' : 'mes';
    const dates = `${shortDate(from)} al ${shortDate(to)}`;
    const title = running
      ? `${kind === 'week' ? 'Esta semana' : 'Este mes'} hasta hoy (${dates})`
      : kind === 'month' && startDay === 1
        ? `Tu mes: ${payPeriod(periodKeyOf(from, 1), 1).label}`
        : `Tu ${name} (${dates})`;
    if (!totals.income && !totals.expense) return `📊 *${title}*\n\nNo tengo gastos ni ingresos anotados.`;
    const top = txs
      .filter((t) => t.kind === 'expense')
      .reduce<WalletTx | null>((a, t) => (a && a.amount >= t.amount ? a : t), null);
    const today = clock.today();
    return reportText({
      title,
      totals,
      before: {
        expense: before.expense,
        name:
          kind === 'week'
            ? running
              ? 'los mismos días de la semana pasada'
              : 'la semana anterior'
            : running
              ? 'los mismos días del mes pasado'
              : 'el mes anterior',
      },
      // With one expense it is the same as the total.
      biggest:
        top && txs.filter((t) => t.kind === 'expense').length > 1
          ? {
              amount: top.amount,
              name: top.description || categories.find((c) => c.id === top.categoryId)?.name || 'sin nombre',
              on: shortDate(top.occurredOn),
            }
          : null,
      budgets: budgets.flatMap((b) => {
        const c = categories.find((x) => x.id === b.categoryId);
        if (b.categoryId && !c) return [];
        return [
          {
            name: c?.name ?? 'Todos tus gastos',
            amount: b.amount,
            spent: b.categoryId
              ? (totals.byCategory.find((x) => x.kind === 'expense' && x.categoryId === b.categoryId)
                  ?.amount ?? 0)
              : totals.expense,
          },
        ];
      }),
      upcoming: bills
        .filter((b) => b.nextDue >= today && b.nextDue <= addDays(today, 7))
        .map((b) => ({ name: b.name, amount: b.amount, on: shortDate(b.nextDue) })),
    });
  }

  /** Buttons and list rows of Wallet messages (`wal:*`). */
  async onReply(userId: string, replyId: string, mem: WalletMemory): Promise<Outgoing[]> {
    const { store } = this.deps;
    const [, action, txId, other, value] = replyId.split(':');
    if (action === 'exp') {
      const isDate = (d?: string) => /^20\d{2}-\d{2}-\d{2}$/.test(d ?? '');
      if ((txId !== 'xlsx' && txId !== 'pdf') || !isDate(other) || !isDate(value)) return [];
      return [await this.exportFile(userId, other!, value!, txId)];
    }
    if ((action === 'rpoff' || action === 'rpon') && (txId === 'week' || txId === 'month')) {
      const on = action === 'rpon';
      await store.setWalletReport(userId, txId, on);
      const which = txId === 'week' ? 'el resumen de la semana' : 'el resumen del mes';
      return [
        on
          ? txt(`📊 Listo, te vuelvo a enviar ${which}.`)
          : btns(`👌 No te envío más ${which}. Cuando lo quieras ver, pídemelo por aquí.`, [
              { id: `wal:rpon:${txId}`, title: 'Volver a enviarlo' },
            ]),
      ];
    }
    if (action === 'dno') return [txt('👌 Listo, no anoté nada.')];
    if (action === 'dyes') {
      const amount = Number(txId);
      if (!Number.isInteger(amount) || amount <= 0 || !other) return [];
      return this.debt(
        userId,
        { name: other, amount, mine: false, adds: true, payment: null, day: null },
        [],
        mem,
      );
    }
    if (action === 'dundo') {
      await store.deleteWalletDebt(userId, txId ?? '');
      return [txt('↩️ Listo, la deuda quedó como estaba antes.')];
    }
    if (action === 'dset') {
      const [, , id = '', counterpartyId = '', who, change, before] = replyId.split(':');
      const amount = Number(change);
      const total = Number(before) + amount;
      if (!id || !counterpartyId || !Number.isInteger(amount) || !Number.isInteger(total)) return [];
      const side = who === 'i' ? 'i_owe' : 'owed_to_me';
      // Same id: it takes the place of what was recorded, however many times it is tapped.
      if (amount)
        await store.saveWalletDebt(userId, {
          id,
          counterpartyId,
          side,
          amount,
          onDate: this.deps.clock.today(),
        });
      else await store.deleteWalletDebt(userId, id);
      const now = (await store.walletLoans(userId)).find((l) => l.counterpartyId === counterpartyId);
      const owed = (who === 'i' ? now?.iOwe : now?.owedToMe) ?? 0;
      const name = now?.name ?? 'esa persona';
      return [
        btns(
          who === 'i'
            ? `💸 Corregido: le debes ${formatCOP(owed)} a *${name}*.`
            : `🤝 Corregido: *${name}* te debe ${formatCOP(owed)}.`,
          amount ? [{ id: `wal:dundo:${id}`, title: 'Deshacer' }] : [],
        ),
      ];
    }
    if (action === 'bulk' || action === 'bulkno') {
      const ids = mem.bulk ?? [];
      delete mem.bulk;
      if (action === 'bulkno') return [txt('👌 Listo, no borré nada.')];
      if (!ids.length) return [txt('Ya no tengo esa lista a la mano. Dime de nuevo qué movimientos borro.')];
      let gone = 0;
      for (const id of ids) {
        const t = await store.getWalletTx(id);
        if (!t || t.userId !== userId || t.deletedAt) continue;
        await this.onReply(userId, `wal:undo:${id}`, mem);
        gone++;
      }
      return [txt(`🗑️ Listo, borré ${gone === 1 ? '1 movimiento' : `${gone} movimientos`}.`)];
    }
    if (action === 'mail') return this.mailbox(userId);
    if (action === 'mailnew') return this.mailbox(userId, true);
    if (action === 'mailask')
      return [
        btns(
          'Si la cambio, la dirección actual deja de recibir facturas y tendrás que actualizar las reglas de tu correo. ¿La cambio?',
          [
            { id: 'wal:mailnew', title: 'Sí, cambiarla' },
            { id: 'wal:mail', title: 'Dejar la misma' },
          ],
        ),
      ];
    if (action === 'rnew' || action === 'rdel') {
      const receipt = await store.getWalletReceipt(userId, txId ?? '');
      if (!receipt) return [txt('Esa foto ya no está guardada.')];
      if (action === 'rdel') {
        await store.deleteWalletReceipt(userId, receipt.id);
        return [
          txt(`🗑️ Borré ${receipt.reading.xml ? 'la factura' : 'la foto'}. El movimiento sigue anotado.`),
        ];
      }
      return this.splitReceipt(userId, receipt, mem);
    }
    if (action && STATEMENT_ACTIONS.has(action))
      return this.onStatement(userId, action, txId ?? '', other ?? '', mem);
    if (action === 'gundo')
      return [
        txt(
          (await store.undoWalletGoalMove(userId, txId ?? ''))
            ? '↩️ Listo, lo deshice.'
            : 'No pude deshacerlo: ya no está, o ya sacaste esa plata de la meta.',
        ),
      ];
    if (action === 'gday' || action === 'goff') {
      const goal = (await store.listWalletGoals(userId)).find((g) => g.id === txId);
      if (!goal) return [txt('Esa meta ya no está en tu lista.')];
      const day = Number(other);
      if (action === 'gday')
        return [await this.setReminder(userId, goal, day >= 1 && day <= 31 ? day : null)];
      await store.setWalletGoalReminder(userId, goal.id, null, this.deps.clock.today());
      return [txt(`🔕 Listo, no te recuerdo más apartar para *${goal.name}*. La meta sigue igual.`)];
    }
    if (action === 'gskip') return [txt('👌 Este mes no. Te lo recuerdo el próximo.')];
    if (action === 'goal') {
      const goal = (await store.listWalletGoals(userId)).find((g) => g.id === txId);
      const amount = Number(value);
      if (!goal || !other || !Number.isSafeInteger(amount) || !amount)
        return [txt('Esa meta ya no está en tu lista.')];
      return [await this.moveGoal(userId, goal, other, amount)];
    }
    if (action === 'paid' || action === 'skip' || action === 'stop')
      return this.onBill(userId, action, txId ?? '', other ?? '', mem);
    const tx = txId ? await store.getWalletTx(txId) : null;
    if (!tx || tx.userId !== userId || tx.deletedAt)
      return [txt('Ese movimiento ya no está. Escribe *wallet* para ver qué puedes hacer.')];
    // The movement they are touching is the one «no, fue con Nequi» will be about.
    mem.at = this.deps.clock.now().toISOString();
    mem.txs = [tx.id, ...mem.txs.filter((x) => x !== tx.id)].slice(0, MEMORY_TXS);
    if (action === 'undo') {
      mem.txs = mem.txs.filter((x) => x !== tx.id);
      mem.unknown = mem.unknown.filter((x) => x !== tx.id);
      const receipt = await store.walletReceiptOf(userId, tx.id);
      if (receipt) await store.deleteWalletReceipt(userId, receipt.id);
      await store.deleteWalletTx(tx.id);
      return [
        txt(
          `↩️ Listo, deshice: ${LABEL[tx.kind]} ${formatCOP(tx.amount)}${tx.description ? ` (${tx.description})` : ''}.`,
        ),
      ];
    }
    if (action === 'ask') {
      const cp = (await store.walletLoans(userId)).find((l) => l.counterpartyId === tx.counterpartyId);
      const name = cp?.name ?? '';
      const owed = cp && cp.owedToMe > 0 ? cp.owedToMe : tx.amount;
      return [
        txt('📨 Reenvíale este mensaje (mantenlo presionado y toca *Reenviar*):'),
        txt(
          `Hola ${name} 👋 Te escribo por los ${formatCOP(owed)} que te presté el ${shortDate(tx.occurredOn)}. ¿Cuándo me los puedes devolver? Muchas gracias 🙏`,
        ),
      ];
    }
    if (action === 'chg') {
      if (tx.kind !== 'expense' && tx.kind !== 'income') return this.accountChoices(userId, tx);
      const cats = (await store.listWalletCategories(userId)).filter((c) => c.kind === tx.kind);
      return [
        {
          type: 'list',
          text: `¿En qué categoría va «${tx.description || LABEL[tx.kind]}»?`,
          button: 'Ver categorías',
          rows: [
            ...cats
              .slice(0, 9)
              .map((c) => ({ id: `wal:cat:${tx.id}:${c.id}`, title: `${c.icon} ${c.name}` })),
            { id: `wal:accq:${tx.id}`, title: 'Cambiar la cuenta' },
          ],
        },
      ];
    }
    if (action === 'accq') return this.accountChoices(userId, tx);
    if (action === 'cat' && other) {
      const cat = (await store.listWalletCategories(userId)).find((c) => c.id === other);
      if (!cat) return [txt('No encontré esa categoría.')];
      await store.saveWalletTx({ ...tx, categoryId: cat.id });
      // Learn: the same words go to the same category next time.
      const pattern = normalize(tx.description).trim();
      const learnt = pattern.length >= 3 && pattern.length <= 60;
      if (learnt) await store.saveCategoryRule(userId, pattern, cat.id);
      return [
        txt(
          `✅ Lo pasé a ${cat.icon} *${cat.name}*.${learnt ? ` La próxima vez que me digas «${tx.description}», lo pongo ahí.` : ''}`,
        ),
      ];
    }
    if (action === 'acc' && other) {
      const acc = (await store.listWalletAccounts(userId)).find((a) => a.id === other);
      if (!acc) return [txt('No encontré esa cuenta.')];
      mem.unknown = mem.unknown.filter((x) => x !== tx.id);
      if (acc.id === tx.accountId) return [txt(`✅ Listo, queda en *${acc.name}*.`)];
      await store.saveWalletTx({ ...tx, accountId: acc.id });
      return [txt(`✅ Lo pasé a la cuenta *${acc.name}*.`)];
    }
    return [this.intro()];
  }

  private async accountChoices(userId: string, tx: WalletTx): Promise<Outgoing[]> {
    const accs = await this.deps.store.listWalletAccounts(userId);
    return [
      {
        type: 'list',
        text: '¿De qué cuenta salió o a cuál entró? Si no está aquí, escríbeme cuál es.',
        button: 'Ver cuentas',
        rows: accs.slice(0, 10).map((a) => ({ id: `wal:acc:${tx.id}:${a.id}`, title: a.name.slice(0, 24) })),
      },
    ];
  }
}

/** For the fake AI and checks: the amount written in a message, read without AI. */
export const amountInText = (text: string) => parseCopAmount(text);
