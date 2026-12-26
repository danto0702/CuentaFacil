import { createHash, randomInt } from 'node:crypto';
import {
  addDays,
  calendarDaysInclusive,
  dueDate,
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
  WalletAccount,
  WalletCategory,
  WalletGoal,
  WalletKind,
  WalletReceipt,
  WalletRecurring,
  WalletTx,
} from './domain.js';
import type { Deps, MoneyExtraction, MoneyItem, Outgoing } from './ports.js';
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
const btns = (t: string, items: { id: string; title: string }[]): Outgoing => ({
  type: 'buttons',
  text: t,
  buttons: items.slice(0, 3),
});

/** Guess the kind of a new account from the name the person used. */
function accountKind(name: string): WalletAccount['kind'] {
  const n = normalize(name);
  if (/nequi|daviplata|movii|dale|rappipay|nu\b/.test(n)) return 'wallet';
  if (/tarjeta|credito|visa|master/.test(n)) return 'credit_card';
  if (/bolsillo|ahorro para/.test(n)) return 'pocket';
  if (/efectivo|billetera|caja/.test(n)) return 'cash';
  return 'bank';
}

/** Monday of the week of `d` (ISO dates, Bogotá). */
function monday(d: IsoDate): IsoDate {
  const day = new Date(`${d}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(d, day === 0 ? -6 : 1 - day);
}

function range(
  period: 'today' | 'week' | 'month' | 'last_month',
  today: IsoDate,
  startDay: number,
): [IsoDate, IsoDate, string] {
  if (period === 'today') return [today, today, 'hoy'];
  if (period === 'week') return [monday(today), today, 'esta semana'];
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

/**
 * Pascal Wallet in the chat (ADR-077). Pascal saves what it understood and lets the person change or undo
 * it (owner: «guarda y permite deshacer»), never asks before saving. A loan comes with a friendly message the
 * person forwards themselves: Pascal never writes to the other person (owner).
 */
export class WalletSkill {
  constructor(
    private readonly deps: Pick<Deps, 'store' | 'ai' | 'clock' | 'newId' | 'warn' | 'invoiceMailDomain'>,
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
      `💰 *Pascal Wallet*: cuéntame tus gastos, ingresos y préstamos como me los dirías a mí, por texto o nota de voz.\n\nPor ejemplo: «gasté 2000 en un helado», «me pagaron 4 millones del trabajo», «le presté 50 mil a Pedro», «¿cuánto gasté en comida este mes?». O mándame la foto de un recibo, o el ZIP o XML de una factura electrónica.${this.deps.invoiceMailDomain ? ' Si prefieres reenviarlas por correo, escribe «mi correo de facturas».' : ''}\n\nTambién puedo cuidarte un tope («ponme un tope de 400 mil en comida») y recordarte tus pagos fijos («el arriendo de 800 mil lo pago los 5 de cada mes») y llevar tus metas («quiero ahorrar 3 millones para un viaje»).`,
    );
  }

  async handle(userId: string, text: string, fromVoice: boolean): Promise<Outgoing[]> {
    const { store, ai, clock } = this.deps;
    await store.walletBootstrap(userId);
    const [accounts, categories, goals] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
      store.listWalletGoals(userId),
    ]);
    let read: MoneyExtraction;
    try {
      read = await ai.extractMoney(text, {
        today: clock.today(),
        accounts: accounts.map((a) => a.name),
        categories: categories.map((c) => ({ kind: c.kind, name: c.name })),
        goals: goals.map((g) => g.name),
      });
    } catch (e) {
      this.deps.warn?.('wallet.extract_failed', { userId, error: String(e) });
      return [
        txt(
          '😕 No pude leer ese movimiento. ¿Me lo escribes de nuevo? Por ejemplo: «gasté 2000 en un helado».',
        ),
      ];
    }
    if (read.plan) return [await this.plan(userId, read.plan, categories)];
    if (read.question) return [await this.answer(userId, read.question)];
    if (!read.items.length) return [this.intro()];
    const out: Outgoing[] = [];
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
        )),
      );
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
    return this.saveReceipt(userId, reading, file, accounts, categories, [], contractor);
  }

  /** The XML or ZIP of electronic invoices (ADR-085). Null when it holds none. */
  async invoices(userId: string, data: Buffer): Promise<Outgoing[] | null> {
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
      out.push(...(await this.invoice(userId, f, user.docNumber, accounts, categories)));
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
    return this.saveReceipt(userId, reading, f, accounts, categories, notes, false);
  }

  private async saveReceipt(
    userId: string,
    reading: ReceiptReading,
    file: { data: Buffer; mime: string },
    accounts: WalletAccount[],
    categories: WalletCategory[],
    notes: string[],
    contractor: boolean,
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
    const out = await this.recordReceipt(userId, reading, txId, accounts, categories, notes, contractor);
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
    );
  }

  /** «Es otro gasto»: the receipt leaves the movement it was joined to and gets its own. */
  private async splitReceipt(userId: string, receipt: WalletReceipt): Promise<Outgoing[]> {
    const { store } = this.deps;
    const joined = await store.getWalletTx(receipt.txId);
    if (joined?.source === 'receipt') return [txt(`Listo, ya quedó aparte: ${this.oneLine(joined)}.`)];
    const [accounts, categories] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
    ]);
    const txId = this.deps.newId();
    const out = await this.recordReceipt(userId, receipt.reading, txId, accounts, categories, [], false);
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
    },
    accounts: WalletAccount[],
    categories: WalletCategory[],
    said: string,
  ): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const amount = item.amount ?? null;
    if (!amount || amount <= 0 || !Number.isInteger(amount))
      return [
        txt(
          `No entendí el valor${item.description ? ` de «${item.description}»` : ''}. Dímelo con el monto, por ejemplo: «gasté 2000 en un helado».`,
        ),
      ];
    const notes: string[] = [...(from.notes ?? [])];
    const account = (await this.account(userId, item.account, accounts, notes))!;
    const toAccount =
      item.kind === 'transfer' ? await this.account(userId, item.toAccount, accounts, notes, false) : null;
    if (item.kind === 'transfer' && (!toAccount || toAccount.id === account.id))
      return [txt('¿A qué cuenta pasaste la plata? Dímelo así: «pasé 100 mil de Efectivo a Nequi».')];

    const today = clock.today();
    const bill =
      item.kind === 'expense' ? matchRecurring(said, await store.walletUpcoming(userId), today) : null;
    let category: WalletCategory | null = null;
    if (item.kind === 'expense' || item.kind === 'income') {
      // Rules are saved normalized (no accents, lower case), so the text is compared the same way.
      const ruled = await store.matchCategoryRule(userId, normalize(original));
      category =
        categories.find((c) => c.id === ruled) ??
        categories.find((c) => bill && c.id === bill.categoryId) ??
        categories.find(
          (c) => c.kind === item.kind && normalize(c.name) === normalize(item.category ?? ''),
        ) ??
        categories.find((c) => c.kind === item.kind && c.name.startsWith('Otros')) ??
        null;
    }
    let counterpartyId: string | null = null;
    const who = item.counterparty?.trim() || null;
    if (LOANS.includes(item.kind)) {
      if (!who) return [txt('¿A quién? Dímelo con el nombre, por ejemplo: «le presté 50 mil a Pedro».')];
      counterpartyId = await store.counterpartyId(userId, who);
    }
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
    };
    await store.saveWalletTx(tx);
    if (bill) {
      const next = (await store.walletUpcoming(userId)).find((r) => r.id === bill.id);
      notes.push(
        `📌 Marqué *${bill.name}* como pagado.${next ? ` El próximo es el ${shortDate(next.nextDue)}.` : ''}`,
      );
    }
    notes.push(...(await this.limits(userId, tx, category)));

    const when = tx.occurredOn === today ? 'hoy' : shortDate(tx.occurredOn);
    const what = tx.description ? `\n${tx.description} · ${when}` : `\n${when}`;
    let line: string;
    if (tx.kind === 'transfer')
      line = `✅ ${LABEL.transfer} ${formatCOP(amount)} de ${account.name} a ${toAccount!.name}`;
    else if (LOANS.includes(tx.kind)) {
      const loan = (await store.walletLoans(userId)).find((l) => l.counterpartyId === counterpartyId);
      const pending = loan
        ? loan.owedToMe > 0
          ? `\n${who} te debe ${formatCOP(loan.owedToMe)}.`
          : loan.iOwe > 0
            ? `\nLe debes ${formatCOP(loan.iOwe)} a ${who}.`
            : `\n${who} y tú quedaron a paz y salvo. 🙌`
        : `\n${who} y tú quedaron a paz y salvo. 🙌`;
      const verb =
        tx.kind === 'loan_given' || tx.kind === 'repayment_out'
          ? `${LABEL[tx.kind]} a *${who}*`
          : `*${who}* ${LABEL[tx.kind].toLowerCase()}`;
      line = `✅ ${verb} ${formatCOP(amount)} · ${account.name}${pending}`;
    } else
      line = `✅ ${LABEL[tx.kind]} ${formatCOP(amount)} · ${category ? `${category.icon} ${category.name}` : 'Sin categoría'} · ${account.name}`;

    const actions = [
      { id: `wal:chg:${tx.id}`, title: 'Cambiar' },
      { id: `wal:undo:${tx.id}`, title: 'Deshacer' },
    ];
    if (from.action) actions.push(from.action);
    if (tx.kind === 'loan_given') actions.unshift({ id: `wal:ask:${tx.id}`, title: 'Mensaje para cobrar' });
    const extra = notes.length ? `\n\n${notes.join('\n')}` : '';
    return [btns(`${line}${what}${extra}`, actions)];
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

  /** «Ponme un tope…» and «el arriendo lo pago los 5 de cada mes» (ADR-081). */
  private async plan(
    userId: string,
    plan: NonNullable<MoneyExtraction['plan']>,
    categories: WalletCategory[],
  ): Promise<Outgoing> {
    const { store, clock } = this.deps;
    const wanted = 'category' in plan ? (plan.category ?? '') : '';
    const category =
      categories.find((c) => c.kind === 'expense' && normalize(c.name) === normalize(wanted)) ?? null;
    if (plan.kind === 'budget') {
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
    if (plan.kind === 'goal') return this.newGoal(userId, plan);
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

  /** «Quiero ahorrar 3 millones para un viaje» (ADR-082). */
  private async newGoal(
    userId: string,
    plan: { name: string; amount: number | null; date: IsoDate | null },
  ): Promise<Outgoing> {
    const { store, clock } = this.deps;
    if (!plan.name || !plan.amount)
      return txt(
        '¿Para qué quieres ahorrar y cuánto? Dímelo así: «quiero ahorrar 3 millones para un viaje antes de junio».',
      );
    const today = clock.today();
    const date = plan.date && plan.date > today ? plan.date : null;
    const name = plan.name.slice(0, 60);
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
  private async onBill(userId: string, action: string, id: string, due: string): Promise<Outgoing[]> {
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
    const wanted = name?.trim();
    if (!wanted) return fallback ? (accounts.find((a) => a.isDefault) ?? accounts[0] ?? null) : null;
    const found = accounts.find((a) => normalize(a.name) === normalize(wanted));
    if (found) return found;
    const created = await this.deps.store.createWalletAccount(
      userId,
      wanted.slice(0, 40),
      accountKind(wanted),
    );
    accounts.push(created);
    notes.push(`🆕 Creé la cuenta *${created.name}*.`);
    return created;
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
      if (!owed.length && !mine.length) return txt('🤝 No tienes préstamos pendientes.');
      const parts: string[] = [];
      if (owed.length)
        parts.push(`🤝 Te deben:\n${owed.map((l) => `• ${l.name}: ${formatCOP(l.owedToMe)}`).join('\n')}`);
      if (mine.length)
        parts.push(`💸 Debes:\n${mine.map((l) => `• ${l.name}: ${formatCOP(l.iOwe)}`).join('\n')}`);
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
            return `*${g.name}*\n${progress(g.saved, g.target)} · ${formatCOP(g.saved)} de ${formatCOP(g.target)}${g.saved >= g.target ? ' 🎉' : pace ? `\n${formatCOP(pace)} al mes hasta el ${longDate(g.targetDate!)}` : ''}`;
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
    const [from, to, label] = range(q.period, clock.today(), await store.walletStartDay(userId));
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

  /** Buttons and list rows of Wallet messages (`wal:*`). */
  async onReply(userId: string, replyId: string): Promise<Outgoing[]> {
    const { store } = this.deps;
    const [, action, txId, other, value] = replyId.split(':');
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
      return this.splitReceipt(userId, receipt);
    }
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
      return this.onBill(userId, action, txId ?? '', other ?? '');
    const tx = txId ? await store.getWalletTx(txId) : null;
    if (!tx || tx.userId !== userId || tx.deletedAt)
      return [txt('Ese movimiento ya no está. Escribe *wallet* para ver qué puedes hacer.')];
    if (action === 'undo') {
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
        text: '¿De qué cuenta salió o a cuál entró?',
        button: 'Ver cuentas',
        rows: accs.slice(0, 10).map((a) => ({ id: `wal:acc:${tx.id}:${a.id}`, title: a.name })),
      },
    ];
  }
}

/** For the fake AI and checks: the amount written in a message, read without AI. */
export const amountInText = (text: string) => parseCopAmount(text);
