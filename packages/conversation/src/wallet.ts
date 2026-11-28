import { addDays, formatCOP, type IsoDate, parseCopAmount } from '@cuentasbot/shared';
import type { WalletAccount, WalletCategory, WalletKind, WalletTx } from './domain.js';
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

const LOANS: WalletKind[] = ['loan_given', 'loan_received', 'repayment_in', 'repayment_out'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const shortDate = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

const txt = (t: string): Outgoing => ({ type: 'text', text: t });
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
): [IsoDate, IsoDate, string] {
  if (period === 'today') return [today, today, 'hoy'];
  if (period === 'week') return [monday(today), today, 'esta semana'];
  const first = `${today.slice(0, 8)}01`;
  if (period === 'month') return [first, today, 'este mes'];
  const lastEnd = addDays(first, -1);
  return [`${lastEnd.slice(0, 8)}01`, lastEnd, 'el mes pasado'];
}

/**
 * Pascal Wallet in the chat (ADR-074). Pascal saves what it understood and lets the person change or undo
 * it (owner: «guarda y permite deshacer»), never asks before saving. A loan comes with a friendly message the
 * person forwards themselves: Pascal never writes to the other person (owner).
 */
export class WalletSkill {
  constructor(private readonly deps: Pick<Deps, 'store' | 'ai' | 'clock' | 'newId' | 'warn'>) {}

  intro(): Outgoing {
    return txt(
      '💰 *Pascal Wallet*: cuéntame tus gastos, ingresos y préstamos como me los dirías a mí, por texto o nota de voz.\n\nPor ejemplo: «gasté 2000 en un helado», «me pagaron 4 millones del trabajo», «le presté 50 mil a Pedro», «¿cuánto gasté en comida este mes?».',
    );
  }

  async handle(userId: string, text: string, fromVoice: boolean): Promise<Outgoing[]> {
    const { store, ai, clock } = this.deps;
    await store.walletBootstrap(userId);
    const [accounts, categories] = await Promise.all([
      store.listWalletAccounts(userId),
      store.listWalletCategories(userId),
    ]);
    let read: MoneyExtraction;
    try {
      read = await ai.extractMoney(text, {
        today: clock.today(),
        accounts: accounts.map((a) => a.name),
        categories: categories.map((c) => ({ kind: c.kind, name: c.name })),
      });
    } catch (e) {
      this.deps.warn?.('wallet.extract_failed', { userId, error: String(e) });
      return [
        txt(
          '😕 No pude leer ese movimiento. ¿Me lo escribes de nuevo? Por ejemplo: «gasté 2000 en un helado».',
        ),
      ];
    }
    if (read.question) return [await this.answer(userId, read.question)];
    if (!read.items.length) return [this.intro()];
    const out: Outgoing[] = [];
    for (const item of read.items)
      out.push(...(await this.record(userId, item, text, fromVoice, accounts, categories)));
    return out;
  }

  private async record(
    userId: string,
    item: MoneyItem,
    original: string,
    fromVoice: boolean,
    accounts: WalletAccount[],
    categories: WalletCategory[],
  ): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const amount = item.amount ?? null;
    if (!amount || amount <= 0 || !Number.isInteger(amount))
      return [
        txt(
          `No entendí el valor${item.description ? ` de «${item.description}»` : ''}. Dímelo con el monto, por ejemplo: «gasté 2000 en un helado».`,
        ),
      ];
    const notes: string[] = [];
    const account = (await this.account(userId, item.account, accounts, notes))!;
    const toAccount =
      item.kind === 'transfer' ? await this.account(userId, item.toAccount, accounts, notes, false) : null;
    if (item.kind === 'transfer' && (!toAccount || toAccount.id === account.id))
      return [txt('¿A qué cuenta pasaste la plata? Dímelo así: «pasé 100 mil de Efectivo a Nequi».')];

    let category: WalletCategory | null = null;
    if (item.kind === 'expense' || item.kind === 'income') {
      // Rules are saved normalized (no accents, lower case), so the text is compared the same way.
      const ruled = await store.matchCategoryRule(userId, normalize(original));
      category =
        categories.find((c) => c.id === ruled) ??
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
    const today = clock.today();
    const tx: WalletTx = {
      id: this.deps.newId(),
      userId,
      kind: item.kind,
      amount,
      accountId: account.id,
      toAccountId: toAccount?.id ?? null,
      categoryId: category?.id ?? null,
      counterpartyId,
      description: (item.description || '').slice(0, 200),
      occurredOn: item.date && item.date <= today ? item.date : today,
      source: fromVoice ? 'voice' : 'text',
    };
    await store.saveWalletTx(tx);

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
    if (tx.kind === 'loan_given') actions.unshift({ id: `wal:ask:${tx.id}`, title: 'Mensaje para cobrar' });
    const extra = notes.length ? `\n\n${notes.join('\n')}` : '';
    return [btns(`${line}${what}${extra}`, actions)];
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
      return txt(
        `💰 Tus saldos:\n${bs.map((b) => `• ${b.name}: ${money(b.balance)}`).join('\n')}\n\n*Total: ${money(total)}*`,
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
    const [from, to, label] = range(q.period, clock.today());
    const totals = await store.walletTotals(userId, from, to);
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
    const [, action, txId, other] = replyId.split(':');
    const tx = txId ? await store.getWalletTx(txId) : null;
    if (!tx || tx.userId !== userId || tx.deletedAt)
      return [txt('Ese movimiento ya no está. Escribe *wallet* para ver qué puedes hacer.')];
    if (action === 'undo') {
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
