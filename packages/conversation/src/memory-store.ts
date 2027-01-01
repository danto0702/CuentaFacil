import { randomUUID } from 'node:crypto';
import { compareIso, dueDate, type IsoDate } from '@cuentasbot/shared';
import type {
  BillingSettings,
  CashCodeResult,
  Charge,
  ChargeMethod,
  Contract,
  ConversationState,
  DailyItem,
  Delegation,
  Draft,
  Entity,
  Evidence,
  HeyPayment,
  HeySettings,
  HeyState,
  Meeting,
  MinutesModel,
  NewContract,
  Note,
  Period,
  PriorPaymentRecord,
  ProfileFlags,
  ReceiptReading,
  RegistryEntry,
  SocialSecurity,
  SupportFile,
  SupportType,
  User,
  WalletAccount,
  WalletBalance,
  WalletBudget,
  WalletCategory,
  WalletDebt,
  WalletGoal,
  WalletLoan,
  WalletReceipt,
  WalletRecurring,
  WalletStatement,
  WalletTotals,
  WalletTx,
  WritingStyle,
} from './domain.js';
import { combineSocialSecurity, HEY_PRICES } from './domain.js';
import type { InstitutionDocuments, Store } from './ports.js';
import { contractFromSetup, institutionKey } from './setup.js';
import { sameInvoice } from './text.js';
import { WALLET_DEFAULT_CATEGORIES } from './wallet.js';

export interface MemoryData {
  users: User[];
  entities: Entity[];
  supportTypes: Record<string, SupportType[]>;
  contracts: Contract[];
  periods: Period[];
  priorPayments: PriorPaymentRecord[];
  notes: Note[];
  evidences: Evidence[];
  drafts: Draft[];
  supports: SupportFile[];
  writingStyles?: Record<string, WritingStyle>;
  socialSecurity: SocialSecurity[];
  conversations: ConversationState[];
  consents?: {
    userId: string;
    phone: string;
    kind?: 'privacy_policy' | 'terms';
    policyVersion: string;
    accepted: boolean;
    wamid: string;
  }[];
  /** Entity contract registry, keyed by entity, contract code (no leading zeros) and document digits. */
  institutionRequests?: {
    userId: string;
    institutionName: string;
    institutionKey: string;
    modelSupportId: string;
    contractSupportId: string;
    firstForInstitution: boolean;
    documents?: InstitutionDocuments;
  }[];
  freeReports?: Record<string, number>;
  delegations?: Delegation[];
  billing?: BillingSettings;
  hey?: HeySettings & { pilot?: string[] };
  /** Documents read this month, by person. */
  documentsRead?: Record<string, number>;
  minutesRecorded?: Record<string, number>;
  minutesModels?: { model: MinutesModel; data: Buffer }[];
  meetings?: { m: Meeting; audio: Buffer | null }[];
  wallet?: {
    accounts: (WalletAccount & { userId: string; opening?: number })[];
    debts?: (WalletDebt & { userId: string })[];
    categories: (WalletCategory & { userId: string })[];
    rules: { userId: string; pattern: string; categoryId: string }[];
    counterparties: { id: string; userId: string; name: string }[];
    txs: WalletTx[];
    receipts?: (WalletReceipt & { data: Buffer })[];
    statements?: WalletStatement[];
    startDays?: Record<string, number>;
    /** Summaries turned off, as «user:week». */
    reportsOff?: string[];
    mailCodes?: Record<string, string>;
    goals?: (Omit<WalletGoal, 'saved'> & { userId: string })[];
    goalMoves?: { id: string; goalId: string; userId: string; amount: number }[];
    budgets?: (WalletBudget & { userId: string })[];
    recurring?: (Omit<WalletRecurring, 'nextDue'> & {
      userId: string;
      startsOn: IsoDate;
      dueDay: number;
      active: boolean;
    })[];
  };
  daily?: { items: DailyItem[]; summaryOff?: string[] };
  heySubscriptions?: Record<string, { trialEndsAt?: string; paidUntil?: string }>;
  heyPayments?: HeyPayment[];
  charges?: (Charge & { providerTx?: string })[];
  cashCodes?: {
    code: string;
    userId: string;
    product: 'setup' | 'report';
    amount: number;
    expiresAt: string;
    usedAt?: string;
  }[];
  periodCharges?: Record<string, 'paid' | 'free' | 'pilot'>;
  tickets?: { userId: string; subject: string }[];
  allies?: { userId: string; code: string; level: number; newLevels: number[] }[];
  referredBy?: Record<string, string>;
  registry?: (RegistryEntry & { entityId: string; contractCode: string; docNumber: string })[];
}

export function emptyData(): MemoryData {
  return {
    users: [],
    entities: [],
    supportTypes: {},
    contracts: [],
    periods: [],
    priorPayments: [],
    notes: [],
    evidences: [],
    drafts: [],
    supports: [],
    socialSecurity: [],
    conversations: [],
    consents: [],
  };
}

const clone = <T>(x: T): T => structuredClone(x);

/** How a movement changes an account's balance (same as wallet_balances in SQL). */
function walletEffect(t: WalletTx, accountId: string): number {
  if (t.kind === 'transfer' && t.toAccountId === accountId) return t.amount;
  if (t.accountId !== accountId) return 0;
  return ['income', 'loan_received', 'repayment_in'].includes(t.kind) ? t.amount : -t.amount;
}

/** In-memory Store for tests and the local simulator. The Supabase-backed Store arrives in Phase 1. */
export class MemoryStore implements Store {
  constructor(public data: MemoryData = emptyData()) {}

  private find<T>(items: T[], pred: (x: T) => boolean, what: string): T {
    const x = items.find(pred);
    if (!x) throw new Error(`${what} not found`);
    return clone(x);
  }

  async getUserByPhone(phone: string) {
    const u = this.data.users.find((x) => x.phone === phone);
    return u ? clone(u) : null;
  }
  async getUser(id: string) {
    return this.find(this.data.users, (u) => u.id === id, `user ${id}`);
  }
  async getEntity(id: string) {
    return this.find(this.data.entities, (e) => e.id === id, `entity ${id}`);
  }
  async listSupportTypes(entityId: string) {
    return clone(this.data.supportTypes[entityId] ?? []);
  }
  async listContracts(userId: string) {
    return clone(this.data.contracts.filter((c) => c.userId === userId));
  }
  async getContract(id: string) {
    return this.find(this.data.contracts, (c) => c.id === id, `contract ${id}`);
  }
  async updateContract(contract: Contract) {
    this.data.contracts = this.data.contracts.map((c) => (c.id === contract.id ? clone(contract) : c));
  }
  async setContractLabel(contractId: string, label: string) {
    this.data.contracts = this.data.contracts.map((c) =>
      c.id === contractId ? { ...c, shortLabel: label } : c,
    );
  }
  async listPeriods(contractId: string) {
    return clone(
      this.data.periods.filter((p) => p.contractId === contractId).sort((a, b) => a.number - b.number),
    );
  }
  async savePeriods(contractId: string, periods: Period[]) {
    this.data.periods = [...this.data.periods.filter((p) => p.contractId !== contractId), ...clone(periods)];
  }
  async listPriorPayments(contractId: string) {
    return clone(this.data.priorPayments.filter((p) => p.contractId === contractId));
  }
  async addNote(note: Note) {
    this.data.notes.push(clone(note));
  }
  async updateNote(note: Note) {
    this.data.notes = this.data.notes.map((n) => (n.id === note.id ? clone(note) : n));
  }
  async lastNote(userId: string) {
    const mine = this.data.notes.filter((n) => n.userId === userId);
    return mine.length ? clone(mine[mine.length - 1]!) : null;
  }
  async deleteNote(id: string) {
    this.data.notes = this.data.notes.filter((n) => n.id !== id);
  }
  async resetPeriod(contractId: string, periodNumber: number, from: IsoDate, to: IsoDate) {
    const inPeriod = (n: Note) => n.contractId === contractId && n.date >= from && n.date <= to;
    const count = this.data.notes.filter(inPeriod).length;
    this.data.notes = this.data.notes.filter((n) => !inPeriod(n));
    this.data.drafts = this.data.drafts.filter(
      (d) => !(d.contractId === contractId && d.periodNumber === periodNumber),
    );
    return count;
  }
  async getNote(id: string) {
    return this.find(this.data.notes, (n) => n.id === id, `note ${id}`);
  }
  async listNotes(contractId: string, from: IsoDate, to: IsoDate) {
    return clone(
      this.data.notes.filter(
        (n) => n.contractId === contractId && compareIso(from, n.date) <= 0 && compareIso(n.date, to) <= 0,
      ),
    );
  }
  async addEvidence(e: Evidence) {
    this.data.evidences.push(e);
  }
  async getEvidence(id: string) {
    return this.find(this.data.evidences, (e) => e.id === id, `evidence ${id}`);
  }
  async listDrafts(contractId: string, periodNumber: number) {
    return clone(
      this.data.drafts.filter((d) => d.contractId === contractId && d.periodNumber === periodNumber),
    );
  }
  async saveDraft(d: Draft) {
    this.data.drafts = [
      ...this.data.drafts.filter(
        (x) =>
          !(
            x.contractId === d.contractId &&
            x.periodNumber === d.periodNumber &&
            x.obligationKey === d.obligationKey
          ),
      ),
      clone(d),
    ];
  }
  async addSupport(s: SupportFile) {
    this.data.supports = [...this.data.supports.filter((x) => x.id !== s.id), s];
  }
  async openSupportTicket(userId: string, subject: string) {
    this.data.tickets = [...(this.data.tickets ?? []), { userId, subject }];
  }
  async acceptExpiredSupports(ids: string[]) {
    this.data.supports = this.data.supports.map((x) =>
      ids.includes(x.id) ? { ...x, acceptedExpired: true } : x,
    );
  }
  async listSupports(userId: string) {
    return this.data.supports.filter((s) => s.userId === userId);
  }
  async deleteSupports(userId: string, code: string) {
    const before = this.data.supports.length;
    this.data.supports = this.data.supports.filter((s) => !(s.userId === userId && s.code === code));
    return before - this.data.supports.length;
  }
  async saveWritingStyle(userId: string, style: WritingStyle | null) {
    const all = { ...(this.data.writingStyles ?? {}) };
    if (style) all[userId] = style;
    else delete all[userId];
    this.data.writingStyles = all;
  }
  async getWritingStyle(userId: string) {
    return this.data.writingStyles?.[userId] ?? null;
  }
  private profileFlags = new Map<string, ProfileFlags>();

  async getProfileFlags(userId: string): Promise<ProfileFlags> {
    return { ...(this.profileFlags.get(userId) ?? {}) };
  }

  async saveProfileFlags(userId: string, flags: ProfileFlags) {
    this.profileFlags.set(userId, { ...flags });
  }

  private goalCounts = new Map<string, number[]>();

  async saveGoalCounts(_userId: string, contractId: string, periodNumber: number, counts: number[] | null) {
    const k = `${contractId}:${periodNumber}`;
    if (counts) this.goalCounts.set(k, [...counts]);
    else this.goalCounts.delete(k);
  }

  async getGoalCounts(_userId: string, contractId: string, periodNumber: number) {
    return this.goalCounts.get(`${contractId}:${periodNumber}`) ?? null;
  }

  async saveSocialSecurity(ss: SocialSecurity, supportId: string) {
    if (this.data.socialSecurity.some((x) => x.supportId === supportId)) return;
    this.data.socialSecurity = [...this.data.socialSecurity, clone({ ...ss, supportId })];
  }
  async replaceSocialSecurity(userId: string, contributionMonth: IsoDate, keepSupportId: string) {
    this.data.socialSecurity = this.data.socialSecurity.filter(
      (x) =>
        !(x.userId === userId && x.contributionMonth === contributionMonth && x.supportId !== keepSupportId),
    );
  }
  async getSocialSecurity(userId: string, contributionMonth: IsoDate) {
    const all = this.data.socialSecurity.filter(
      (x) => x.userId === userId && x.contributionMonth === contributionMonth,
    );
    return combineSocialSecurity(all.map(clone));
  }
  async createUser(phone: string) {
    const user: User = {
      id: randomUUID(),
      phone,
      fullName: '',
      docNumber: '',
      docIssuedIn: '',
      regime: 'simplificado',
      bankName: '',
      accountType: 'ahorros',
      accountNumber: '',
      hasArl: true,
      remindersOptOut: false,
    };
    this.data.users.push(user);
    return clone(user);
  }
  async recordConsent(c: {
    userId: string;
    phone: string;
    kind?: 'privacy_policy' | 'terms';
    policyVersion: string;
    accepted: boolean;
    wamid: string;
  }) {
    this.data.consents = [...(this.data.consents ?? []), clone(c)];
  }
  async acceptedVersion(userId: string, kind: 'privacy_policy' | 'terms') {
    const mine = (this.data.consents ?? []).filter(
      (c) => c.userId === userId && c.accepted && (c.kind ?? 'privacy_policy') === kind,
    );
    return mine.at(-1)?.policyVersion ?? null;
  }
  async saveUserProfile(user: User) {
    this.data.users = this.data.users.map((u) => (u.id === user.id ? clone(user) : u));
  }
  async createDelegation(input: { managerId: string; personName: string; personPhone: string }) {
    const live = (this.data.delegations ?? []).find(
      (d) =>
        d.managerId === input.managerId &&
        d.personPhone === input.personPhone &&
        (d.status === 'pending' || d.status === 'active'),
    );
    if (live) return clone(live);
    const person = this.data.users.find((u) => u.phone === input.personPhone);
    const d: Delegation = {
      id: `dlg-${(this.data.delegations ?? []).length + 1}`,
      managerId: input.managerId,
      personId: null,
      personName: person?.fullName || input.personName,
      personPhone: input.personPhone,
      status: 'pending',
    };
    this.data.delegations = [...(this.data.delegations ?? []), d];
    return clone(d);
  }
  async getDelegation(id: string) {
    const d = (this.data.delegations ?? []).find((x) => x.id === id);
    return d ? clone(d) : null;
  }
  async listDelegations(managerId: string) {
    return clone((this.data.delegations ?? []).filter((d) => d.managerId === managerId));
  }
  async pendingDelegationsFor(phone: string) {
    return clone(
      (this.data.delegations ?? []).filter((d) => d.personPhone === phone && d.status === 'pending'),
    );
  }
  async answerDelegation(id: string, answer: { accepted: true; personId: string } | { accepted: false }) {
    this.data.delegations = (this.data.delegations ?? []).map((d) =>
      d.id !== id
        ? d
        : answer.accepted
          ? { ...d, status: 'active' as const, personId: answer.personId }
          : { ...d, status: 'declined' as const },
    );
  }
  async delegationsOf(personId: string) {
    return clone(
      (this.data.delegations ?? []).filter((d) => d.personId === personId && d.status === 'active'),
    );
  }
  async revokeDelegation(id: string) {
    this.data.delegations = (this.data.delegations ?? []).map((d) =>
      d.id === id && d.status === 'active' ? { ...d, status: 'revoked' as const } : d,
    );
  }
  async managersOf(personId: string) {
    const ids = (this.data.delegations ?? [])
      .filter((d) => d.personId === personId && d.status === 'active')
      .map((d) => d.managerId);
    return clone(this.data.users.filter((u) => ids.includes(u.id)));
  }
  async setRemindersOptOut(userId: string, optOut: boolean) {
    this.data.users = this.data.users.map((u) => (u.id === userId ? { ...u, remindersOptOut: optOut } : u));
  }
  async findEntity(nit: string | null, name: string) {
    const digits = (v: string) => v.replace(/\D/g, '').slice(0, 9);
    const n = name.toLocaleUpperCase('es-CO');
    const e = this.data.entities.find(
      (x) => (nit && digits(x.nit) === digits(nit)) || n.includes(x.name.toLocaleUpperCase('es-CO')),
    );
    return e ? clone(e) : null;
  }
  async listEntities() {
    return clone(this.data.entities);
  }
  async createInstitutionRequest(input: {
    userId: string;
    institutionName: string;
    modelSupportId: string;
    contractSupportId: string;
    documents?: InstitutionDocuments;
  }) {
    const key = institutionKey(input.institutionName);
    const known =
      this.data.entities.some((e) => institutionKey(e.name) === key) ||
      (this.data.institutionRequests ?? []).some((r) => r.institutionKey === key);
    const firstForInstitution = !known;
    this.data.institutionRequests = [
      ...(this.data.institutionRequests ?? []),
      { ...input, institutionKey: key, firstForInstitution },
    ];
    if (firstForInstitution) {
      this.data.freeReports = {
        ...this.data.freeReports,
        [input.userId]: (this.data.freeReports?.[input.userId] ?? 0) + 1,
      };
    }
    return { firstForInstitution, requestId: `req-${this.data.institutionRequests.length}` };
  }
  async createAlly(userId: string, _institutionRequestId: string | null) {
    const existing = (this.data.allies ?? []).find((a) => a.userId === userId);
    if (existing) return { code: existing.code };
    const code = `ALI-${String((this.data.allies ?? []).length + 1).padStart(4, '0')}`;
    this.data.allies = [...(this.data.allies ?? []), { userId, code, level: 0, newLevels: [] }];
    return { code };
  }
  async allyStatus(userId: string) {
    const a = (this.data.allies ?? []).find((x) => x.userId === userId);
    if (!a) return null;
    return {
      code: a.code,
      level: a.level,
      premium: a.level >= 10,
      referrals: Object.values(this.data.referredBy ?? {}).filter((c) => c === a.code).length,
      freeReports: this.data.freeReports?.[userId] ?? 0,
      newLevels: [...a.newLevels],
    };
  }
  // Pascal Wallet (ADR-077): same rules as supabase/migrations/20261128000002_wallet.sql.
  private w() {
    this.data.wallet ??= { accounts: [], categories: [], rules: [], counterparties: [], txs: [] };
    return this.data.wallet;
  }
  async walletBootstrap(userId: string): Promise<void> {
    const w = this.w();
    if (!w.accounts.some((a) => a.userId === userId))
      w.accounts.push({ id: randomUUID(), userId, name: 'Efectivo', kind: 'cash', isDefault: true });
    if (!w.categories.some((c) => c.userId === userId))
      for (const [kind, name, icon] of WALLET_DEFAULT_CATEGORIES)
        w.categories.push({ id: randomUUID(), userId, kind, name, icon });
  }
  async listWalletAccounts(userId: string): Promise<WalletAccount[]> {
    return this.w()
      .accounts.filter((a) => a.userId === userId)
      .map(({ userId: _, ...a }) => clone(a));
  }
  async walletNames(userId: string): Promise<Map<string, string>> {
    const w = this.w();
    return new Map(
      [...w.accounts, ...w.categories, ...w.counterparties]
        .filter((x) => x.userId === userId)
        .map((x) => [x.id, x.name]),
    );
  }
  async renameWalletAccount(userId: string, id: string, name: string): Promise<boolean> {
    const mine = this.w().accounts.filter((a) => a.userId === userId);
    if (mine.some((a) => a.id !== id && a.name.toLowerCase() === name.toLowerCase())) return false;
    const a = mine.find((x) => x.id === id);
    if (a) a.name = name;
    return !!a;
  }
  async createWalletAccount(
    userId: string,
    name: string,
    kind: WalletAccount['kind'],
  ): Promise<WalletAccount> {
    const a = { id: randomUUID(), name, kind, isDefault: false };
    this.w().accounts.push({ ...a, userId });
    return a;
  }
  async listWalletCategories(userId: string): Promise<WalletCategory[]> {
    return this.w()
      .categories.filter((c) => c.userId === userId)
      .map(({ userId: _, ...c }) => clone(c));
  }
  async matchCategoryRule(userId: string, text: string): Promise<string | null> {
    const t = text.toLowerCase();
    return (
      this.w().rules.find((r) => r.userId === userId && t.includes(r.pattern.toLowerCase()))?.categoryId ??
      null
    );
  }
  async saveCategoryRule(userId: string, pattern: string, categoryId: string): Promise<void> {
    const w = this.w();
    w.rules = w.rules.filter(
      (r) => !(r.userId === userId && r.pattern.toLowerCase() === pattern.toLowerCase()),
    );
    w.rules.push({ userId, pattern, categoryId });
  }
  async counterpartyId(userId: string, name: string): Promise<string> {
    const w = this.w();
    const found = w.counterparties.find(
      (c) => c.userId === userId && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (found) return found.id;
    const id = randomUUID();
    w.counterparties.push({ id, userId, name });
    return id;
  }
  async saveWalletTx(tx: WalletTx): Promise<void> {
    const w = this.w();
    w.txs = [...w.txs.filter((t) => t.id !== tx.id), clone(tx)];
  }
  async getWalletTx(id: string): Promise<WalletTx | null> {
    const t = this.w().txs.find((x) => x.id === id);
    return t ? clone(t) : null;
  }
  async deleteWalletTx(id: string): Promise<void> {
    const t = this.w().txs.find((x) => x.id === id);
    if (t) t.deletedAt = new Date().toISOString();
  }
  async walletBalances(userId: string): Promise<WalletBalance[]> {
    const w = this.w();
    const live = w.txs.filter((t) => t.userId === userId && !t.deletedAt);
    return w.accounts
      .filter((a) => a.userId === userId)
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
      .map((a) => ({
        accountId: a.id,
        name: a.name,
        kind: a.kind,
        balance: live.reduce((sum, t) => sum + walletEffect(t, a.id), a.opening ?? 0),
      }));
  }
  async walletLoans(userId: string): Promise<WalletLoan[]> {
    const w = this.w();
    return w.counterparties
      .filter((c) => c.userId === userId)
      .map((c) => {
        const ts = w.txs.filter((t) => t.counterpartyId === c.id && !t.deletedAt);
        const told = (side: WalletDebt['side']) =>
          (w.debts ?? [])
            .filter((d) => d.counterpartyId === c.id && d.side === side)
            .reduce((n, d) => n + d.amount, 0);
        const sum = (k: string) => ts.filter((t) => t.kind === k).reduce((n, t) => n + t.amount, 0);
        return {
          counterpartyId: c.id,
          name: c.name,
          owedToMe: told('owed_to_me') + sum('loan_given') - sum('repayment_in'),
          iOwe: told('i_owe') + sum('loan_received') - sum('repayment_out'),
        };
      })
      .filter((l) => l.owedToMe !== 0 || l.iOwe !== 0);
  }
  async saveWalletDebt(userId: string, debt: WalletDebt): Promise<void> {
    const w = this.w();
    w.debts = [...(w.debts ?? []).filter((d) => d.id !== debt.id), { ...debt, userId }];
  }
  async deleteWalletDebt(userId: string, id: string): Promise<void> {
    const w = this.w();
    w.debts = (w.debts ?? []).filter((d) => d.id !== id || d.userId !== userId);
  }
  async setWalletBalance(userId: string, accountId: string, balance: number): Promise<void> {
    const a = this.w().accounts.find((x) => x.id === accountId && x.userId === userId);
    const now = (await this.walletBalances(userId)).find((b) => b.accountId === accountId)?.balance ?? 0;
    if (a) a.opening = (a.opening ?? 0) + balance - now;
  }
  async walletTotals(userId: string, from: IsoDate, to: IsoDate): Promise<WalletTotals> {
    const w = this.w();
    const ts = w.txs.filter(
      (t) =>
        t.userId === userId &&
        !t.deletedAt &&
        t.occurredOn >= from &&
        t.occurredOn <= to &&
        (t.kind === 'expense' || t.kind === 'income'),
    );
    const byCategory: WalletTotals['byCategory'] = [];
    for (const t of ts) {
      const c = w.categories.find((x) => x.id === t.categoryId);
      const kind = t.kind as 'expense' | 'income';
      const row = byCategory.find((r) => r.categoryId === (c?.id ?? null) && r.kind === kind);
      if (row) row.amount += t.amount;
      else
        byCategory.push({
          categoryId: c?.id ?? null,
          name: c?.name ?? 'Sin categoría',
          icon: c?.icon ?? '•',
          kind,
          amount: t.amount,
        });
    }
    byCategory.sort((a, b) => b.amount - a.amount);
    const total = (k: string) => ts.filter((t) => t.kind === k).reduce((n, t) => n + t.amount, 0);
    return { income: total('income'), expense: total('expense'), byCategory };
  }

  // Limits and recurring payments (ADR-081): same rules as 20261226000001_wallet_plans.sql.
  async walletStartDay(userId: string): Promise<number> {
    return this.w().startDays?.[userId] ?? 1;
  }
  async setWalletReport(userId: string, kind: 'week' | 'month', on: boolean): Promise<void> {
    const w = this.w();
    const key = `${userId}:${kind}`;
    w.reportsOff = [...(w.reportsOff ?? []).filter((k) => k !== key), ...(on ? [] : [key])];
  }
  async listWalletBudgets(userId: string): Promise<WalletBudget[]> {
    return (this.w().budgets ?? [])
      .filter((b) => b.userId === userId)
      .map(({ categoryId, amount }) => ({ categoryId, amount }));
  }
  async saveWalletBudget(userId: string, categoryId: string | null, amount: number): Promise<void> {
    const w = this.w();
    w.budgets = [
      ...(w.budgets ?? []).filter((b) => !(b.userId === userId && b.categoryId === categoryId)),
      { userId, categoryId, amount },
    ];
  }
  async deleteWalletBudget(userId: string, categoryId: string | null): Promise<boolean> {
    const w = this.w();
    const before = w.budgets ?? [];
    w.budgets = before.filter((b) => !(b.userId === userId && b.categoryId === categoryId));
    return w.budgets.length < before.length;
  }
  async walletUpcoming(userId: string): Promise<WalletRecurring[]> {
    const w = this.w();
    const loans = await this.walletLoans(userId);
    return (w.recurring ?? [])
      .filter((r) => r.userId === userId && r.active)
      .filter(
        (r) => !r.counterpartyId || loans.some((l) => l.counterpartyId === r.counterpartyId && l.iOwe > 0),
      )
      .map((r) => {
        const paid = new Set(
          w.txs.filter((t) => t.recurringId === r.id && !t.deletedAt).map((t) => t.recurringDue),
        );
        let k = 0;
        while (paid.has(dueDate(r.startsOn, r.dueDay, r.everyMonths, k))) k++;
        const { id, name, amount, categoryId, accountId, everyMonths } = r;
        const nextDue = dueDate(r.startsOn, r.dueDay, r.everyMonths, k);
        return {
          id,
          name,
          amount,
          categoryId,
          accountId,
          everyMonths,
          nextDue,
          counterpartyId: r.counterpartyId ?? null,
        };
      })
      .sort((a, b) => a.nextDue.localeCompare(b.nextDue) || a.name.localeCompare(b.name));
  }
  async saveWalletRecurring(userId: string, r: Parameters<Store['saveWalletRecurring']>[1]): Promise<void> {
    const w = this.w();
    w.recurring ??= [];
    const found = w.recurring.find(
      (x) => x.userId === userId && x.active && x.name.toLowerCase() === r.name.toLowerCase(),
    );
    if (found) Object.assign(found, r);
    else w.recurring.push({ ...r, id: randomUUID(), userId, accountId: null, active: true });
  }
  async skipWalletRecurring(userId: string, id: string, due: IsoDate): Promise<boolean> {
    const r = this.w().recurring?.find((x) => x.id === id && x.userId === userId && x.active);
    if (!r || !(await this.walletUpcoming(userId)).some((u) => u.id === id && u.nextDue === due))
      return false;
    r.startsOn = dueDate(`${due.slice(0, 8)}01`, 1, r.everyMonths, 1);
    return true;
  }
  async stopWalletRecurring(userId: string, id: string): Promise<void> {
    const r = this.w().recurring?.find((x) => x.id === id && x.userId === userId);
    if (r) r.active = false;
  }

  // Mail address for invoices (ADR-086)
  async walletMailCode(userId: string): Promise<string | null> {
    return this.w().mailCodes?.[userId] ?? null;
  }
  async setWalletMailCode(userId: string, code: string): Promise<void> {
    this.w().mailCodes = { ...this.w().mailCodes, [userId]: code };
  }

  // Receipts (ADR-084)
  private receipts() {
    const w = this.w();
    w.receipts ??= [];
    return w.receipts;
  }
  private bare(r: (WalletReceipt & { data: Buffer }) | undefined): WalletReceipt | null {
    if (!r) return null;
    const { data: _, ...rest } = r;
    return clone(rest);
  }
  async saveWalletReceipt(r: WalletReceipt, data: Buffer): Promise<void> {
    const w = this.w();
    w.receipts = [...this.receipts().filter((x) => x.id !== r.id), { ...r, data }];
  }
  async moveWalletReceipt(userId: string, id: string, txId: string): Promise<void> {
    const r = this.receipts().find((x) => x.id === id && x.userId === userId);
    if (r) r.txId = txId;
  }
  async getWalletReceipt(userId: string, id: string): Promise<WalletReceipt | null> {
    return this.bare(this.receipts().find((x) => x.id === id && x.userId === userId));
  }
  async walletReceiptOf(userId: string, txId: string): Promise<WalletReceipt | null> {
    return this.bare(this.receipts().find((x) => x.txId === txId && x.userId === userId));
  }
  async walletReceiptFile(userId: string, id: string): Promise<Buffer | null> {
    return this.receipts().find((x) => x.id === id && x.userId === userId)?.data ?? null;
  }
  async findWalletReceipt(
    userId: string,
    sha256: string,
    reading: ReceiptReading,
  ): Promise<WalletReceipt | null> {
    const live = (id: string) => this.w().txs.some((t) => t.id === id && !t.deletedAt);
    return this.bare(
      this.receipts().find(
        (x) =>
          x.userId === userId && (x.sha256 === sha256 || sameInvoice(x.reading, reading)) && live(x.txId),
      ),
    );
  }
  async txsWithoutReceipt(
    userId: string,
    kind: WalletTx['kind'],
    amount: number,
    from: IsoDate,
    to: IsoDate,
  ): Promise<WalletTx[]> {
    return this.w()
      .txs.filter(
        (t) =>
          t.userId === userId &&
          !t.deletedAt &&
          t.kind === kind &&
          t.amount === amount &&
          t.occurredOn >= from &&
          t.occurredOn <= to &&
          !this.receipts().some((r) => r.txId === t.id),
      )
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn))
      .map(clone);
  }
  async latestWalletTxs(userId: string, limit: number, statements: boolean): Promise<WalletTx[]> {
    return this.w()
      .txs.filter((t) => t.userId === userId && !t.deletedAt && (t.source === 'statement') === statements)
      .slice(-limit)
      .reverse()
      .map(clone);
  }
  async saveWalletStatement(s: WalletStatement): Promise<void> {
    const w = this.w();
    w.statements = [...(w.statements ?? []).filter((x) => x.id !== s.id), clone(s)];
  }
  async getWalletStatement(userId: string, id: string): Promise<WalletStatement | null> {
    const s = this.w().statements?.find((x) => x.id === id && x.userId === userId);
    return s ? clone(s) : null;
  }
  async findWalletStatement(userId: string, sha256: string): Promise<WalletStatement | null> {
    const s = this.w().statements?.find(
      (x) => x.userId === userId && x.sha256 === sha256 && x.status === 'done',
    );
    return s ? clone(s) : null;
  }
  async walletTxsBetween(userId: string, from: IsoDate, to: IsoDate): Promise<WalletTx[]> {
    return this.w()
      .txs.filter((t) => t.userId === userId && !t.deletedAt && t.occurredOn >= from && t.occurredOn <= to)
      .map(clone);
  }
  async saveWalletTxs(txs: WalletTx[]): Promise<void> {
    for (const t of txs) await this.saveWalletTx(t);
  }
  async deleteWalletTxs(userId: string, ids: string[]): Promise<void> {
    for (const t of this.w().txs)
      if (t.userId === userId && ids.includes(t.id)) t.deletedAt = new Date().toISOString();
  }
  async listCategoryRules(userId: string): Promise<{ pattern: string; categoryId: string }[]> {
    return this.w()
      .rules.filter((r) => r.userId === userId)
      .map(({ pattern, categoryId }) => ({ pattern, categoryId }));
  }
  async deleteWalletReceipt(userId: string, id: string): Promise<void> {
    this.w().receipts = this.receipts().filter((x) => !(x.id === id && x.userId === userId));
  }

  // Savings goals (ADR-082): same rules as 20261226000002_wallet_goals.sql.
  private savedIn(goalId: string): number {
    return (this.w().goalMoves ?? []).filter((m) => m.goalId === goalId).reduce((n, m) => n + m.amount, 0);
  }
  async listWalletGoals(userId: string): Promise<WalletGoal[]> {
    return (this.w().goals ?? [])
      .filter((g) => g.userId === userId)
      .map(({ userId: _, ...g }) => ({ ...g, saved: this.savedIn(g.id) }));
  }
  async saveWalletGoal(
    userId: string,
    g: { name: string; target: number; targetDate: IsoDate | null },
  ): Promise<void> {
    const w = this.w();
    w.goals ??= [];
    const found = w.goals.find((x) => x.userId === userId && x.name.toLowerCase() === g.name.toLowerCase());
    if (found) Object.assign(found, g);
    else w.goals.push({ ...g, id: randomUUID(), userId, remindDay: null });
  }
  async moveWalletGoal(
    userId: string,
    goalId: string,
    moveId: string,
    amount: number,
  ): Promise<number | null> {
    const w = this.w();
    w.goalMoves ??= [];
    if (!w.goals?.some((g) => g.id === goalId && g.userId === userId)) return null;
    const saved = this.savedIn(goalId);
    if (w.goalMoves.some((m) => m.id === moveId)) return saved;
    if (saved + amount < 0) return null;
    w.goalMoves.push({ id: moveId, goalId, userId, amount });
    return saved + amount;
  }
  async setWalletGoalReminder(userId: string, goalId: string, day: number | null): Promise<void> {
    const g = this.w().goals?.find((x) => x.id === goalId && x.userId === userId);
    if (g) g.remindDay = day;
  }
  async undoWalletGoalMove(userId: string, moveId: string): Promise<boolean> {
    const w = this.w();
    const m = w.goalMoves?.find((x) => x.id === moveId && x.userId === userId);
    if (!m || this.savedIn(m.goalId) - m.amount < 0) return false;
    w.goalMoves = w.goalMoves!.filter((x) => x.id !== moveId);
    return true;
  }

  async listDailyItems(userId: string, since: IsoDate): Promise<DailyItem[]> {
    return structuredClone(
      (this.data.daily?.items ?? []).filter(
        (i) =>
          i.userId === userId &&
          i.status === 'open' &&
          (i.kind === 'task' || i.repeat !== null || (i.onDate ?? '') >= since),
      ),
    );
  }
  async getDailyItem(userId: string, id: string): Promise<DailyItem | null> {
    return structuredClone(this.data.daily?.items.find((i) => i.id === id && i.userId === userId) ?? null);
  }
  async saveDailyItem(item: DailyItem): Promise<void> {
    this.data.daily ??= { items: [] };
    const at = this.data.daily.items.findIndex((i) => i.id === item.id);
    if (at < 0) this.data.daily.items.push(structuredClone(item));
    else this.data.daily.items[at] = structuredClone(item);
  }
  async setDailySummary(userId: string, on: boolean): Promise<void> {
    this.data.daily ??= { items: [] };
    const rest = (this.data.daily.summaryOff ?? []).filter((u) => u !== userId);
    this.data.daily.summaryOff = on ? rest : [...rest, userId];
  }

  async getHeySettings(userId: string | null): Promise<HeySettings> {
    const hey = this.data.hey;
    return { enabled: hey?.enabled === true || (userId !== null && (hey?.pilot ?? []).includes(userId)) };
  }
  async getHeyState(userId: string): Promise<HeyState> {
    const s = this.data.heySubscriptions?.[userId];
    const now = Date.now();
    const paid = !!s?.paidUntil && Date.parse(s.paidUntil) > now;
    const trial = !!s?.trialEndsAt && Date.parse(s.trialEndsAt) > now;
    return {
      status: !s ? 'none' : paid ? 'active' : trial ? 'trial' : 'expired',
      paid,
      endsAt: paid ? s!.paidUntil! : trial ? s!.trialEndsAt! : null,
      trialUsed: !!s?.trialEndsAt,
    };
  }
  async startHeyTrial(userId: string): Promise<boolean> {
    if (this.data.heySubscriptions?.[userId]) return false;
    this.data.heySubscriptions = {
      ...this.data.heySubscriptions,
      [userId]: { trialEndsAt: new Date(Date.now() + 7 * 86_400_000).toISOString() },
    };
    return true;
  }
  async useDocumentQuota(userId: string): Promise<{ ok: boolean; quota: number; remaining: number }> {
    const used = this.data.documentsRead?.[userId] ?? 0;
    if (used >= 50) return { ok: false, quota: 50, remaining: 0 };
    this.data.documentsRead = { ...this.data.documentsRead, [userId]: used + 1 };
    return { ok: true, quota: 50, remaining: 49 - used };
  }
  // The person's own model for the minutes (ADR-100)
  async getMinutesModel(userId: string, active: boolean) {
    const x = this.data.minutesModels?.find((y) => y.model.userId === userId && y.model.active === active);
    return x ? { model: structuredClone(x.model), data: x.data } : null;
  }
  async minutesMap(userId: string): Promise<MinutesModel | null> {
    return (await this.getMinutesModel(userId, true))?.model ?? null;
  }
  async saveMinutesModel(m: MinutesModel, data?: Buffer): Promise<void> {
    const old = await this.getMinutesModel(m.userId, m.active);
    await this.deleteMinutesModel(m.userId, m.active);
    this.data.minutesModels!.push({ model: structuredClone(m), data: (data ?? old?.data)! });
  }
  async useMinutesModel(userId: string, id: string): Promise<void> {
    const x = this.data.minutesModels?.find((y) => y.model.id === id && y.model.userId === userId);
    if (!x || x.model.active) return;
    await this.deleteMinutesModel(userId, true);
    x.model.active = true;
  }
  async deleteMinutesModel(userId: string, active: boolean): Promise<void> {
    this.data.minutesModels = (this.data.minutesModels ?? []).filter(
      (y) => !(y.model.userId === userId && y.model.active === active),
    );
  }

  // Recorded meetings (ADR-099)
  private meeting(userId: string, id: string) {
    return this.data.meetings?.find((x) => x.m.id === id && x.m.userId === userId);
  }
  async addMeeting(m: Meeting, audio: Buffer): Promise<void> {
    this.data.meetings = [{ m: structuredClone(m), audio }, ...(this.data.meetings ?? [])];
  }
  async getMeeting(userId: string, id: string): Promise<Meeting | null> {
    return structuredClone(this.meeting(userId, id)?.m ?? null);
  }
  async listMeetings(userId: string): Promise<Meeting[]> {
    return structuredClone(
      (this.data.meetings ?? [])
        .map((x) => x.m)
        .filter((m) => m.userId === userId && (m.status === 'draft' || m.status === 'approved')),
    );
  }
  async saveMeeting(m: Meeting): Promise<void> {
    const x = this.meeting(m.userId, m.id);
    if (x) x.m = structuredClone(m);
  }
  async queueMeeting(m: Meeting): Promise<void> {
    await this.saveMeeting({ ...m, status: 'queued' });
  }
  async meetingAudio(userId: string, id: string): Promise<Buffer | null> {
    return this.meeting(userId, id)?.audio ?? null;
  }
  async deleteMeeting(userId: string, id: string): Promise<void> {
    this.data.meetings = this.data.meetings?.filter((x) => !(x.m.id === id && x.m.userId === userId));
  }
  async useRecordingQuota(
    userId: string,
    minutes: number,
  ): Promise<{ ok: boolean; quota: number; remaining: number }> {
    const used = this.data.minutesRecorded?.[userId] ?? 0;
    if (used + minutes > 180) return { ok: false, quota: 180, remaining: 180 - used };
    this.data.minutesRecorded = { ...this.data.minutesRecorded, [userId]: used + minutes };
    return { ok: true, quota: 180, remaining: 180 - used - minutes };
  }
  async returnRecordingQuota(userId: string, minutes: number): Promise<void> {
    const used = this.data.minutesRecorded?.[userId] ?? 0;
    this.data.minutesRecorded = { ...this.data.minutesRecorded, [userId]: Math.max(0, used - minutes) };
  }
  async openHeyPayment(userId: string, product: HeyPayment['product']): Promise<HeyPayment> {
    const p: HeyPayment = {
      id: randomUUID(),
      userId,
      product,
      amount: HEY_PRICES[product],
      status: 'pending',
      reference: `HP-${randomUUID().slice(0, 8).toUpperCase()}`,
    };
    this.data.heyPayments = [...(this.data.heyPayments ?? []), p];
    return clone(p);
  }
  async heyPaymentByReference(reference: string): Promise<HeyPayment | null> {
    const p = (this.data.heyPayments ?? []).find((x) => x.reference === reference);
    return p ? clone(p) : null;
  }
  async settleHeyPayment(
    reference: string,
    _method?: 'wompi' | 'cash_code' | 'transfer',
    _providerTx?: string,
  ): Promise<boolean> {
    const p = (this.data.heyPayments ?? []).find((x) => x.reference === reference && x.status === 'pending');
    if (!p) return false;
    p.status = 'paid';
    if (p.product === 'recording_pack') return true;
    const s = { ...this.data.heySubscriptions?.[p.userId] };
    const from = Math.max(Date.now(), s.paidUntil ? Date.parse(s.paidUntil) : 0);
    const until = new Date(from);
    if (p.product === 'year') until.setUTCFullYear(until.getUTCFullYear() + 1);
    else until.setUTCMonth(until.getUTCMonth() + 1);
    this.data.heySubscriptions = {
      ...this.data.heySubscriptions,
      [p.userId]: { ...s, paidUntil: until.toISOString() },
    };
    // Same as hey_settle_payment: pending CuentaFacil configurations become free.
    this.data.charges = (this.data.charges ?? []).map((c) =>
      c.userId === p.userId && c.product === 'setup' && c.status === 'pending'
        ? { ...c, status: 'free' as const, method: 'hey_pascal' as const }
        : c,
    );
    return true;
  }
  async getBillingSettings(): Promise<BillingSettings> {
    return clone(this.data.billing ?? { mode: 'pilot', prices: { setup: 15_000, report: 50_000 } });
  }
  async findCharge(contractId: string, product: 'setup' | 'report', periodNumber: number | null) {
    const c = (this.data.charges ?? []).find(
      (x) =>
        x.contractId === contractId &&
        x.product === product &&
        x.periodNumber === periodNumber &&
        x.status !== 'cancelled',
    );
    return c ? clone(c) : null;
  }
  async getCharge(id: string) {
    return clone(this.find(this.data.charges ?? [], (c) => c.id === id, `charge ${id}`));
  }
  async openCharge(input: Omit<Charge, 'id' | 'status' | 'method' | 'reference'>) {
    const existing = await this.findCharge(input.contractId, input.product, input.periodNumber);
    if (existing && existing.status !== 'pending') return existing;
    const charge: Charge = existing
      ? {
          ...existing,
          amount: input.amount,
          coversSetup: input.coversSetup,
          requestedBy: input.requestedBy ?? null,
        }
      : {
          ...input,
          id: randomUUID(),
          status: 'pending',
          method: null,
          reference: `CF-${randomUUID().slice(0, 8)}`,
        };
    this.data.charges = [...(this.data.charges ?? []).filter((c) => c.id !== charge.id), charge];
    return clone(charge);
  }
  /** Codes shown by the portal (code → web e-mail), for tests and the simulator. */
  portalCodes = new Map<string, { email: string; expired?: boolean; used?: boolean }>();
  /** Linked web accounts: user id → e-mail. */
  portalLinks = new Map<string, string>();
  async linkPortal(userId: string, code: string) {
    const c = this.portalCodes.get(code.trim().toUpperCase());
    if (!c || c.used) return { status: 'invalid' as const };
    if (c.expired) return { status: 'expired' as const };
    c.used = true;
    this.portalLinks.set(userId, c.email);
    return { status: 'ok' as const, email: c.email };
  }
  async markTransfer(chargeId: string, transfer: { supportId: string; sentAt: string } | null) {
    this.data.charges = (this.data.charges ?? []).map((x) =>
      x.id === chargeId && x.status === 'pending' ? { ...x, transfer } : x,
    );
  }
  async settleCharge(
    id: string,
    status: 'paid' | 'free' | 'pilot',
    method: ChargeMethod,
    providerTx?: string,
  ) {
    const c = await this.getCharge(id);
    this.data.charges = (this.data.charges ?? []).map((x) =>
      x.id === id ? { ...x, status, method, ...(providerTx ? { providerTx } : {}) } : x,
    );
    if (c.coversSetup) {
      const setup = await this.openCharge({
        userId: c.userId,
        product: 'setup',
        contractId: c.contractId,
        periodNumber: null,
        coversSetup: false,
        amount: 0,
      });
      if (setup.status === 'pending') await this.settleCharge(setup.id, status, method);
    }
  }
  async useFreeGrant(userId: string, _chargeId: string) {
    const n = this.data.freeReports?.[userId] ?? 0;
    if (n <= 0) return false;
    this.data.freeReports = { ...this.data.freeReports, [userId]: n - 1 };
    return true;
  }
  async redeemCashCode(userId: string, code: string, chargeId: string): Promise<CashCodeResult> {
    const wanted = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const c = (this.data.cashCodes ?? []).find((x) => x.code.replace(/[^A-Z0-9]/g, '') === wanted);
    if (!c) return { ok: false, reason: 'not_found' };
    if (c.userId !== userId) return { ok: false, reason: 'other_user' };
    if (c.usedAt) return { ok: false, reason: 'used' };
    if (c.expiresAt < new Date().toISOString()) return { ok: false, reason: 'expired' };
    const charge = await this.getCharge(chargeId);
    if (charge.amount !== c.amount || charge.product !== c.product)
      return { ok: false, reason: 'wrong_amount' };
    c.usedAt = new Date().toISOString();
    return { ok: true };
  }
  async markPeriodCharge(contractId: string, periodNumber: number, charge: 'paid' | 'free' | 'pilot') {
    this.data.periodCharges = { ...this.data.periodCharges, [`${contractId}:${periodNumber}`]: charge };
  }

  async markAllyLevelsNotified(userId: string) {
    const a = (this.data.allies ?? []).find((x) => x.userId === userId);
    if (a) a.newLevels = [];
  }
  async applyReferral(userId: string, code: string) {
    const a = (this.data.allies ?? []).find((x) => x.code === code.toUpperCase());
    if (!a) return 'invalid' as const;
    if (a.userId === userId) return 'own' as const;
    if (this.data.referredBy?.[userId]) return 'already' as const;
    this.data.referredBy = { ...this.data.referredBy, [userId]: a.code };
    return 'ok' as const;
  }
  async pendingInstitutionRequest(userId: string) {
    return (
      (this.data.institutionRequests ?? []).findLast((r) => r.userId === userId)?.institutionName ?? null
    );
  }
  async findRegistryEntry(entityId: string, contractCode: string, docNumber: string) {
    const doc = docNumber.replace(/\D/g, '');
    const hit = (this.data.registry ?? []).find(
      (r) => r.entityId === entityId && r.contractCode === contractCode && r.docNumber === doc,
    );
    return hit ? { startDate: hit.startDate, termDays: hit.termDays, initialValue: hit.initialValue } : null;
  }
  async createContract(input: NewContract) {
    const c = contractFromSetup(randomUUID(), input);
    this.data.contracts.push(c);
    return clone(c);
  }
  async getConversation(userId: string) {
    const c = this.data.conversations.find((x) => x.userId === userId);
    return c ? clone(c) : null;
  }
  async saveConversation(state: ConversationState) {
    this.data.conversations = [
      ...this.data.conversations.filter((c) => c.userId !== state.userId),
      clone(state),
    ];
  }
}

// JSON persistence for the simulator (Buffers as base64).
export function serialize(data: MemoryData): string {
  return JSON.stringify(data, (_k, v) =>
    v && v.type === 'Buffer' && Array.isArray(v.data) ? { $b64: Buffer.from(v.data).toString('base64') } : v,
  );
}

export function deserialize(json: string): MemoryData {
  return JSON.parse(json, (_k, v) =>
    v && typeof v === 'object' && '$b64' in v ? Buffer.from(v.$b64, 'base64') : v,
  );
}
