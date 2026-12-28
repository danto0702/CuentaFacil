import 'server-only';
import {
  formatCOP,
  type IsoDate,
  type PayPeriod,
  payPeriod,
  periodKeyOf,
  shiftPeriod,
} from '@cuentasbot/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { todayBogota } from './portal';
import { supabaseServer } from './supabase';
import { adminAuthConfigured, supabaseAdmin } from './supabase-admin';
import { parsePrefs, WALLET_PREFS_COOKIE, type WalletPrefs } from './wallet-prefs';

/**
 * Pascal Wallet dashboard (ADR-080). Wallet is personal: everything is read and written for the person behind the
 * web account, never for someone a gestor works for. RLS allows only their rows, and every query filters by
 * their id as well, because a web account that is also superadmin can see all rows (ADR-067).
 */
export type Sb = Awaited<ReturnType<typeof supabaseServer>>;

export interface WalletSession {
  sb: Sb;
  me: string;
  name: string;
  /** trial or active: can write. expired: can still see their data. */
  status: 'trial' | 'active' | 'expired' | 'none';
  endsAt: string | null;
  canWrite: boolean;
  prefs: WalletPrefs;
  /** Day the person's month starts, also used by Pascal in the chat (ADR-081). */
  startDay: number;
  reports: { week: boolean; month: boolean };
}

/** The signed-in person, or a redirect to sign in (or to link their WhatsApp in the CuentaFacil portal). */
export const walletSession = cache(async (): Promise<WalletSession> => {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect('/ingresar');
  const { data: people, error } = await sb.rpc('portal_people');
  if (error) throw error;
  const self = ((people ?? []) as { id: string; full_name: string; is_self: boolean }[]).find(
    (p) => p.is_self,
  );
  if (!self) redirect('/ingresar?vincular=1');
  if (!adminAuthConfigured()) throw new Error('SUPABASE_SERVICE_ROLE_KEY is empty on the panel service');
  // hey_state is service_role only; the id comes from the verified session above.
  const st = await supabaseAdmin().rpc('hey_state', { p_user: self.id });
  if (st.error) throw st.error;
  const row = (st.data as { status: WalletSession['status']; ends_at: string | null }[])[0];
  const status = row?.status ?? 'none';
  const canWrite = status === 'trial' || status === 'active';
  if (canWrite) {
    const { error: e } = await sb.rpc('wallet_bootstrap', { p_user: self.id });
    if (e) throw e;
  }
  const set = await sb
    .from('wallet_settings')
    .select('start_day, weekly_report, monthly_report')
    .eq('user_id', self.id)
    .maybeSingle();
  if (set.error) throw set.error;
  return {
    sb,
    me: self.id,
    name: self.full_name,
    status,
    endsAt: row?.ends_at ?? null,
    canWrite,
    prefs: parsePrefs((await cookies()).get(WALLET_PREFS_COOKIE)?.value),
    startDay: set.data?.start_day ?? 1,
    /** Summaries Pascal sends by WhatsApp (ADR-090). */
    reports: { week: set.data?.weekly_report ?? true, month: set.data?.monthly_report ?? true },
  };
});

/** Pesos that never break across lines. */
export const money = (n: number) => (n < 0 ? `−${formatCOP(-n)}` : formatCOP(n)).replace(' ', '\u00a0');

export type Kind =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'loan_given'
  | 'loan_received'
  | 'repayment_in'
  | 'repayment_out';

export interface Tx {
  id: string;
  kind: Kind;
  amount: number;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  counterpartyId: string | null;
  description: string;
  date: IsoDate;
  receipt: boolean;
  source: string;
}
export interface Account {
  id: string;
  name: string;
  kind: 'cash' | 'bank' | 'wallet' | 'credit_card' | 'pocket';
  isDefault: boolean;
  archived: boolean;
  opening: number;
}
export interface Category {
  id: string;
  kind: 'expense' | 'income';
  name: string;
  icon: string;
  archived: boolean;
}
export interface Person {
  id: string;
  name: string;
}
export interface Loan extends Person {
  owedToMe: number;
  iOwe: number;
  lastOn: IsoDate;
}

const TX =
  'id, kind, amount, account_id, to_account_id, category_id, counterparty_id, description, occurred_on, source, wallet_receipts(id)';
type TxRow = {
  id: string;
  kind: Kind;
  amount: number;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  counterparty_id: string | null;
  description: string;
  occurred_on: IsoDate;
  source: string;
  /** One per movement: the API answers with an object or null (a list in older versions). */
  wallet_receipts?: unknown;
};
const toTx = (r: TxRow): Tx => ({
  id: r.id,
  kind: r.kind,
  amount: Number(r.amount),
  accountId: r.account_id,
  toAccountId: r.to_account_id,
  categoryId: r.category_id,
  counterpartyId: r.counterparty_id,
  description: r.description,
  date: r.occurred_on,
  source: r.source,
  receipt: [r.wallet_receipts].flat().some(Boolean),
});

/** Every movement between two dates, newest first (read in pages: the API returns at most 1000 rows). */
export async function listTx({ sb, me }: WalletSession, from: IsoDate, to: IsoDate): Promise<Tx[]> {
  const out: Tx[] = [];
  for (let at = 0; ; at += 1000) {
    const { data, error } = await sb
      .from('wallet_transactions')
      .select(TX)
      .eq('user_id', me)
      .is('deleted_at', null)
      .gte('occurred_on', from)
      .lte('occurred_on', to)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(at, at + 999);
    if (error) throw error;
    out.push(...(data as TxRow[]).map(toTx));
    if (data.length < 1000) return out;
  }
}

export async function getTx({ sb, me }: WalletSession, id: string): Promise<Tx | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await sb
    .from('wallet_transactions')
    .select(TX)
    .eq('user_id', me)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw error;
  return data ? toTx(data as TxRow) : null;
}

export interface Receipt {
  id: string;
  /** Link to the photo for one hour; null when the file is gone. */
  url: string | null;
  image: boolean;
  merchant: string | null;
  nit: string | null;
  number: string | null;
  cufe: string | null;
  /** VAT included, only from the XML of the invoice. */
  vat: number | null;
}

export async function getReceipt({ sb, me }: WalletSession, txId: string): Promise<Receipt | null> {
  const { data, error } = await sb
    .from('wallet_receipts')
    .select('id, file_path, mime, merchant, nit, number, cufe, reading')
    .eq('user_id', me)
    .eq('tx_id', txId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: signed } = await sb.storage
    .from('receipts')
    .createSignedUrl(
      data.file_path,
      3600,
      data.mime === 'application/xml' ? { download: 'factura.xml' } : undefined,
    );
  return {
    id: data.id,
    url: signed?.signedUrl ?? null,
    image: data.mime.startsWith('image/'),
    merchant: data.merchant,
    nit: data.nit,
    number: data.number,
    cufe: data.cufe,
    vat: Number((data.reading as { vat?: number } | null)?.vat) || null,
  };
}

export async function listAccounts({ sb, me }: WalletSession): Promise<Account[]> {
  const { data, error } = await sb
    .from('wallet_accounts')
    .select('id, name, kind, is_default, archived, opening_balance')
    .eq('user_id', me)
    .order('is_default', { ascending: false })
    .order('created_at');
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    isDefault: r.is_default,
    archived: r.archived,
    opening: Number(r.opening_balance),
  }));
}

export async function listCategories({ sb, me }: WalletSession): Promise<Category[]> {
  const { data, error } = await sb
    .from('wallet_categories')
    .select('id, kind, name, icon, archived')
    .eq('user_id', me)
    .order('name');
  if (error) throw error;
  return data as Category[];
}

export async function listPeople({ sb, me }: WalletSession): Promise<Person[]> {
  const { data, error } = await sb
    .from('wallet_counterparties')
    .select('id, name')
    .eq('user_id', me)
    .order('name');
  if (error) throw error;
  return data as Person[];
}

/** The address that receives forwarded invoices, once the person asked Pascal for it (ADR-086). */
export async function invoiceAddress({ sb, me }: WalletSession): Promise<string | null> {
  const { data, error } = await sb.from('wallet_mailboxes').select('code').eq('user_id', me).maybeSingle();
  if (error) throw error;
  return data ? `${data.code}@${process.env.INVOICE_MAIL_DOMAIN || 'facturas.pascalia.lat'}` : null;
}

export async function listRules({ sb, me }: WalletSession) {
  const { data, error } = await sb
    .from('wallet_category_rules')
    .select('id, pattern, category_id')
    .eq('user_id', me)
    .order('pattern');
  if (error) throw error;
  return data as { id: string; pattern: string; category_id: string }[];
}

/** Balance by account id (accounts put away do not count). */
export async function balances({ sb, me }: WalletSession): Promise<Map<string, number>> {
  const { data, error } = await sb.rpc('wallet_balances', { p_user: me });
  if (error) throw error;
  return new Map(
    (data as { account_id: string; balance: number }[]).map((r) => [r.account_id, Number(r.balance)]),
  );
}

export async function listLoans({ sb, me }: WalletSession): Promise<Loan[]> {
  const { data, error } = await sb.rpc('wallet_loans', { p_user: me });
  if (error) throw error;
  return (
    data as { counterparty_id: string; name: string; owed_to_me: number; i_owe: number; last_on: IsoDate }[]
  ).map((r) => ({
    id: r.counterparty_id,
    name: r.name,
    owedToMe: Number(r.owed_to_me),
    iOwe: Number(r.i_owe),
    lastOn: r.last_on,
  }));
}

export interface Budget {
  id: string;
  categoryId: string | null;
  amount: number;
}

export async function listBudgets({ sb, me }: WalletSession): Promise<Budget[]> {
  const { data, error } = await sb.from('wallet_budgets').select('id, category_id, amount').eq('user_id', me);
  if (error) throw error;
  return data.map((r) => ({ id: r.id, categoryId: r.category_id, amount: Number(r.amount) }));
}

export interface BudgetLine extends Budget {
  name: string;
  icon: string;
  spent: number;
}

/** Each limit with what was spent in the period: all expenses first, then the tightest. */
export function budgetLines(budgets: Budget[], sum: Summary, categories: Category[]): BudgetLine[] {
  return budgets
    .map((b) => {
      const c = categories.find((x) => x.id === b.categoryId);
      return {
        ...b,
        name: b.categoryId ? (c?.name ?? 'Sin categoría') : 'Todos tus gastos',
        icon: c?.icon ?? '',
        spent: b.categoryId ? (sum.byCategory.find((x) => x.id === b.categoryId)?.amount ?? 0) : sum.expense,
      };
    })
    .sort(
      (a, b) => Number(!!a.categoryId) - Number(!!b.categoryId) || b.spent / b.amount - a.spent / a.amount,
    );
}

export interface Bill {
  id: string;
  name: string;
  amount: number | null;
  categoryId: string | null;
  accountId: string | null;
  everyMonths: number;
  remindDays: number | null;
  nextDue: IsoDate;
  /** Installment of a debt (ADR-093): paying it lowers the debt. */
  counterpartyId: string | null;
  dueDay: number;
}

/** Recurring payments, the next to pay first. */
export async function listBills({ sb, me }: WalletSession): Promise<Bill[]> {
  const [{ data, error }, own] = await Promise.all([
    sb.rpc('wallet_upcoming', { p_user: me }),
    sb
      .from('wallet_recurring')
      .select('id, counterparty_id')
      .eq('user_id', me)
      .not('counterparty_id', 'is', null),
  ]);
  if (error) throw error;
  if (own.error) throw own.error;
  const debt = new Map(own.data.map((r) => [r.id as string, r.counterparty_id as string]));
  return (data as Record<string, string | number | null>[]).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    amount: r.amount === null ? null : Number(r.amount),
    categoryId: r.category_id as string | null,
    accountId: r.account_id as string | null,
    everyMonths: Number(r.every_months),
    remindDays: r.remind_days === null ? null : Number(r.remind_days),
    nextDue: String(r.next_due),
    counterpartyId: debt.get(String(r.id)) ?? null,
    dueDay: Number(r.due_day),
  }));
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  targetDate: IsoDate | null;
  saved: number;
  remindDay: number | null;
}

export async function listGoals({ sb, me }: WalletSession): Promise<Goal[]> {
  const { data, error } = await sb.rpc('wallet_goal_list', { p_user: me });
  if (error) throw error;
  return (data as Record<string, string | number | null>[]).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    target: Number(r.target),
    targetDate: r.target_date as string | null,
    saved: Number(r.saved),
    remindDay: r.remind_day == null ? null : Number(r.remind_day),
  }));
}

export interface PeriodNav {
  period: PayPeriod;
  prev: string;
  /** Null in the current period: there is nothing ahead. */
  next: string | null;
  today: IsoDate;
}

export function periodNav(wanted: string | undefined, startDay: number): PeriodNav {
  const today = todayBogota();
  const now = periodKeyOf(today, startDay);
  const key = wanted && /^20\d{2}-(0[1-9]|1[0-2])$/.test(wanted) && wanted <= now ? wanted : now;
  return {
    period: payPeriod(key, startDay),
    prev: shiftPeriod(key, -1),
    next: key < now ? shiftPeriod(key, 1) : null,
    today,
  };
}

export interface Summary {
  income: number;
  expense: number;
  byCategory: { id: string | null; name: string; icon: string; amount: number }[];
}

export function summarize(txs: Tx[], categories: Category[]): Summary {
  const sum = (k: Kind) => txs.reduce((n, t) => (t.kind === k ? n + t.amount : n), 0);
  const by = new Map<string | null, number>();
  for (const t of txs) if (t.kind === 'expense') by.set(t.categoryId, (by.get(t.categoryId) ?? 0) + t.amount);
  return {
    income: sum('income'),
    expense: sum('expense'),
    byCategory: [...by]
      .map(([id, amount]) => {
        const c = categories.find((x) => x.id === id);
        return { id, amount, name: c?.name ?? 'Sin categoría', icon: c?.icon ?? '•' };
      })
      .sort((a, b) => b.amount - a.amount),
  };
}
