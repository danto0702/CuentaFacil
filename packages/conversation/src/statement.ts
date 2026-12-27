import { createHash } from 'node:crypto';
import { addDays, type IsoDate } from '@cuentasbot/shared';
import type { StatementReading, StatementRow, WalletAccount, WalletKind, WalletTx } from './domain.js';

/** What to do with each row of a statement (ADR-089). */
export type RowPlan =
  /** Not recorded yet. */
  | { row: number; action: 'new'; kind: 'expense' | 'income' | 'transfer'; from: string; to: string | null }
  /** Already recorded in this account. */
  | { row: number; action: 'known'; txId: string }
  /** Something equal is recorded in another account: only the person knows. */
  | { row: number; action: 'doubt'; txId: string }
  /** Money moved between own accounts, without knowing the other one. */
  | { row: number; action: 'pending' }
  /** Bought before this statement (still paid in installments). */
  | { row: number; action: 'old' };

export interface Reconciliation {
  plans: RowPlan[];
  /** Recorded in this account in those days, but not in the statement. */
  missing: WalletTx[];
}

/** Days between what a person says and what the bank writes. */
export const NEAR_DAYS = 3;
/** Card purchases can be charged some days after the cut. */
const LATE_DAYS = 5;

const IN: WalletKind[] = ['income', 'loan_received', 'repayment_in'];

const daysApart = (a: IsoDate, b: IsoDate) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/** Does the movement enter this account (true), leave it (false) or not touch it (null)? */
function entersInto(tx: WalletTx, accountId: string): boolean | null {
  if (tx.kind === 'transfer' && tx.toAccountId === accountId) return true;
  if (tx.accountId !== accountId) return null;
  return IN.includes(tx.kind);
}

/** The id is always the same for the same row, so a retried turn does not record it twice. */
export function rowTxId(statementId: string, row: number): string {
  const h = createHash('sha256').update(`${statementId}:${row}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** The dates a statement covers, from its own period or from its rows. */
export function statementDates(r: StatementReading): [IsoDate, IsoDate] {
  const dates = r.rows.map((x) => x.date).sort();
  return [r.from ?? dates[0]!, r.to ?? dates[dates.length - 1]!];
}

/** Joins rows and movements one to one, the closest in time first. */
function pair(
  rows: [number, StatementRow][],
  txs: WalletTx[],
  fits: (row: StatementRow, tx: WalletTx) => boolean,
): Map<number, WalletTx> {
  const options = rows.flatMap(([i, row]) =>
    txs
      .filter((tx) => tx.amount === row.amount && fits(row, tx))
      .map((tx) => ({ i, tx, days: daysApart(row.date, tx.occurredOn) })),
  );
  options.sort((a, b) => a.days - b.days);
  const out = new Map<number, WalletTx>();
  const used = new Set<string>();
  for (const { i, tx } of options) {
    if (out.has(i) || used.has(tx.id)) continue;
    out.set(i, tx);
    used.add(tx.id);
  }
  return out;
}

/**
 * Compares a statement with what is already recorded. `accountId` is null when the account does not exist yet.
 * `txs` must cover the dates of the statement with some days around.
 */
export function reconcile(
  reading: StatementReading,
  accountId: string | null,
  accounts: WalletAccount[],
  txs: WalletTx[],
): Reconciliation {
  const [from, to] = statementDates(reading);
  const account = accountId ?? 'new';
  const inside = (d: IsoDate) => d >= addDays(from, -LATE_DAYS) && d <= addDays(to, LATE_DAYS);
  const rows = reading.rows.map((r, i): [number, StatementRow] => [i, r]).filter(([, r]) => inside(r.date));

  const known = pair(rows, txs, (row, tx) => {
    if (entersInto(tx, account) !== row.in) return false;
    // The bank's own date does not change between two statements of the same account.
    const exact = tx.source === 'statement' && tx.kind !== 'transfer';
    return daysApart(row.date, tx.occurredOn) <= (exact ? 0 : NEAR_DAYS);
  });
  const joined = new Set([...known.values()].map((t) => t.id));
  const doubts = pair(
    rows.filter(([i, r]) => !known.has(i) && r.type === 'normal'),
    txs.filter((t) => !joined.has(t.id)),
    (row, tx) =>
      tx.source !== 'statement' &&
      (tx.kind === 'expense' || tx.kind === 'income') &&
      tx.accountId !== account &&
      IN.includes(tx.kind) === row.in &&
      daysApart(row.date, tx.occurredOn) <= NEAR_DAYS,
  );

  const only = (kind: WalletAccount['kind']) => {
    const list = accounts.filter((a) => a.kind === kind && a.id !== account);
    return list.length === 1 ? list[0]!.id : null;
  };
  const plans = reading.rows.map((row, i): RowPlan => {
    if (!inside(row.date)) return { row: i, action: 'old' };
    const tx = known.get(i);
    if (tx) return { row: i, action: 'known', txId: tx.id };
    const doubt = doubts.get(i);
    if (doubt) return { row: i, action: 'doubt', txId: doubt.id };
    // Neither spending nor income: the money is still the person's.
    if (row.type !== 'normal') {
      const other =
        row.type === 'cash_withdrawal'
          ? only('cash')
          : row.type === 'card_payment'
            ? only(reading.card ? 'bank' : 'credit_card')
            : null;
      if (!other) return { row: i, action: 'pending' };
      return row.in
        ? { row: i, action: 'new', kind: 'transfer', from: other, to: account }
        : { row: i, action: 'new', kind: 'transfer', from: account, to: other };
    }
    return { row: i, action: 'new', kind: row.in ? 'income' : 'expense', from: account, to: null };
  });

  // The last days may still be on their way to the bank.
  const missing = txs.filter(
    (t) =>
      !joined.has(t.id) &&
      t.source !== 'statement' &&
      t.occurredOn >= from &&
      t.occurredOn <= addDays(to, -NEAR_DAYS) &&
      entersInto(t, account) !== null,
  );
  return { plans, missing };
}
