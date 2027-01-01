import { createHash, randomBytes } from 'node:crypto';
import type {
  AllyStatus,
  BillingSettings,
  CashCodeResult,
  Charge,
  ChargeMethod,
  Contract,
  ContractGoal,
  ConversationState,
  DailyItem,
  Delegation,
  Draft,
  Entity,
  EntitySettings,
  Evidence,
  HeyPayment,
  HeySettings,
  HeyState,
  InstitutionDocuments,
  Meeting,
  MinutesModel,
  NewContract,
  Note,
  Obligation,
  Period,
  PortalLinkStatus,
  PriorPaymentRecord,
  ProfileFlags,
  ReceiptReading,
  ReferralResult,
  RegistryEntry,
  SocialSecurity,
  Store,
  SupportFile,
  SupportType,
  TransferAccount,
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
} from '@cuentasbot/conversation';
import { combineSocialSecurity, HEY_PRICES, institutionKey, sameInvoice } from '@cuentasbot/conversation';
import { addDays, type IsoDate, type ScheduledPayment } from '@cuentasbot/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { type FieldCipher, last4 } from '../crypto.js';

type Row = Record<string, unknown>;
type ChargeRaw = { requested_by?: string; transfer?: { support_id: string; sent_at: string } };

function must<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

const str = (v: unknown, fallback = '') => (v === null || v === undefined ? fallback : String(v));
const num = (v: unknown) => Number(v ?? 0);
const obligationKey = (kind: string, number: number) => `${kind}-${number}`;
const extOf = (mime: string) =>
  ({
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf',
    'application/xml': 'xml',
  })[mime.split(';')[0] ?? ''] ?? 'bin';

/** Maps the JSONB `entities.settings` (snake_case, see seed.sql) to the domain's EntitySettings. */
export function entitySettingsFromDb(s: Row): EntitySettings {
  const pila = (s.pila ?? {}) as Row;
  const ibc = (s.ibc ?? {}) as Row;
  const meeting = (s.meeting ?? {}) as Row;
  const pkg = (s.package ?? {}) as Row;
  const supervisor = ((s.contract_defaults ?? {}) as Row).supervisor as Row | undefined;
  return {
    defaultActivityText: str(s.default_activity_text, 'Actividad cumplida.'),
    certificateMaxAgeDays: num(s.certificate_max_age_days ?? 30),
    backgroundCheckDate: s.background_check_date === 'issue_date' ? 'issue_date' : 'report_date',
    meeting: { place: str(meeting.place), start: str(meeting.start), end: str(meeting.end) },
    pilaContributionMonth: pila.contribution_month === 'previous' ? 'previous' : 'current',
    ibcBlocking: ibc.blocking === true,
    generateWithMissing: s.generate_with_missing === true,
    package: {
      periodFolder: str(pkg.period_folder, 'CUENTAS {MES} {AÑO}'),
      uploadFolder: str(pkg.upload_folder, 'DOCUMENTOS A CARGAR'),
      zipName: str(pkg.zip_name, 'cuenta.zip'),
    },
    emptyObligations: s.empty_obligations === 'text' ? 'text' : 'omit',
    emptyObligationText: str(
      s.empty_obligation_text,
      'No se presentaron actividades asociadas a esta obligación en el presente periodo.',
    ),
    contractDefaults: {
      supervisor: supervisor?.name ? { name: str(supervisor.name), title: str(supervisor.title) } : null,
    },
    budgetExecution: s.budget_execution === 'by_value' ? 'by_value' : 'by_count',
    supervisionDuties: Array.isArray(s.supervision_duties)
      ? (s.supervision_duties as unknown[]).map((d) => str(d))
      : [],
    ebsCoordinators: Array.isArray(s.ebs_coordinators)
      ? (s.ebs_coordinators as Row[]).map((c) => ({
          municipalities: Array.isArray(c.municipalities)
            ? (c.municipalities as unknown[]).map((m) => str(m))
            : [],
          name: str(c.name),
          docNumber: str(c.doc_number),
          docIssuedIn: str(c.doc_issued_in),
        }))
      : [],
  };
}

/** Monthly goals kept in the contract's extraction (ADR-051): `contracts.extracted.goals`. */
function goalsOf(extracted: unknown): { goals?: ContractGoal[] } {
  const raw = (extracted as { goals?: unknown } | null)?.goals;
  if (!Array.isArray(raw)) return {};
  const goals = (raw as Row[])
    .filter((g) => typeof g.label === 'string' && Array.isArray(g.monthly))
    .map((g) => ({
      obligation: num(g.obligation),
      label: str(g.label),
      monthly: (g.monthly as unknown[]).map((n) => num(n)),
    }));
  return goals.length ? { goals } : {};
}

/** Documents only this contract asks for (ADR-051): `contracts.extracted.extraDocuments`. */
function extraSupportsOf(extracted: unknown): { extraSupports?: string[] } {
  const raw = (extracted as { extraDocuments?: unknown } | null)?.extraDocuments;
  const list = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && !!x.trim()) : [];
  return list.length ? { extraSupports: list } : {};
}

// No 0/O/1/I to avoid confusion when people type the code.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newAllyCode(): string {
  const bytes = randomBytes(4);
  return `ALI-${[...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')}`;
}

function entityFromRow(r: Row): Entity {
  return {
    id: str(r.id),
    name: str(r.name),
    shortName: str(r.short_name),
    nit: str(r.nit),
    city: str(r.municipality),
    settings: entitySettingsFromDb((r.settings ?? {}) as Row),
  };
}

/** Store port on Supabase (service_role). Files live in private Storage buckets. */
/** ILIKE without wildcards: a name with % or _ matches only itself. */
const likeExact = (v: string) => v.replace(/[\\%_]/g, (c) => `\\${c}`);

const toMinutesModel = (r: Row): MinutesModel => ({
  id: r.id as string,
  userId: r.user_id as string,
  active: r.active === true,
  filename: r.filename as string,
  map: r.map as MinutesModel['map'],
});

const toMeeting = (r: Row): Meeting => ({
  id: r.id as string,
  userId: r.user_id as string,
  status: r.status as Meeting['status'],
  minutesLong: r.minutes_long as number,
  recordedOn: r.recorded_on as string,
  mime: r.mime as string,
  transcript: (r.transcript as string | null) ?? null,
  minutes: (r.minutes as Meeting['minutes']) ?? null,
  tasked: r.tasked === true,
});

export const toDailyItem = (r: Row): DailyItem => ({
  id: r.id as string,
  userId: r.user_id as string,
  kind: r.kind as DailyItem['kind'],
  title: r.title as string,
  list: (r.list as string | null) ?? null,
  onDate: (r.on_date as string | null) ?? null,
  atTime: (r.at_time as string | null)?.slice(0, 5) ?? null,
  place: (r.place as string | null) ?? null,
  repeat: (r.repeat as string | null) ?? null,
  closed: (r.closed as string[] | null) ?? [],
  remindBefore: (r.remind_before as number | null) ?? null,
  remindAt: (r.remind_at as string | null) ?? null,
  status: r.status as DailyItem['status'],
});

export class SupabaseStore implements Store {
  constructor(
    private readonly sb: SupabaseClient,
    private readonly cipher: FieldCipher | null,
  ) {}

  // -------------------------------------------------------------------------
  // Users and entities
  // -------------------------------------------------------------------------
  private decrypt(v: unknown): string {
    if (!v) return '';
    if (!this.cipher) throw new Error('ENCRYPTION_KEY/BLIND_INDEX_KEY are not configured');
    return this.cipher.decrypt(String(v));
  }

  private toUser(r: Row): User {
    return {
      id: str(r.id),
      phone: str(r.phone_e164),
      fullName: str(r.full_name),
      docNumber: this.decrypt(r.doc_number_enc),
      docIssuedIn: str(r.doc_issued_in),
      regime: r.tax_regime === 'comun' ? 'comun' : 'simplificado',
      bankName: str(r.bank_name),
      accountType: r.bank_account_type === 'corriente' ? 'corriente' : 'ahorros',
      accountNumber: this.decrypt(r.bank_account_enc),
      hasArl: r.has_arl !== false,
      remindersOptOut: r.reminders_opt_out === true,
    };
  }

  async getUserByPhone(phone: string): Promise<User | null> {
    const r = must(
      await this.sb.from('users').select('*').eq('phone_e164', phone).is('deleted_at', null).maybeSingle(),
      'getUserByPhone',
    ) as Row | null;
    return r ? this.toUser(r) : null;
  }

  async getUser(id: string): Promise<User> {
    return this.toUser(must(await this.sb.from('users').select('*').eq('id', id).single(), 'getUser') as Row);
  }

  async getEntity(id: string): Promise<Entity> {
    const r = must(await this.sb.from('entities').select('*').eq('id', id).single(), 'getEntity') as Row;
    return entityFromRow(r);
  }

  async listEntities(): Promise<Entity[]> {
    const rows = must(
      await this.sb.from('entities').select('*').eq('status', 'active').order('name'),
      'listEntities',
    ) as Row[];
    return rows.map(entityFromRow);
  }

  async createInstitutionRequest(input: {
    userId: string;
    institutionName: string;
    modelSupportId: string;
    contractSupportId: string;
    documents?: InstitutionDocuments;
  }): Promise<{ firstForInstitution: boolean; requestId: string }> {
    const key = institutionKey(input.institutionName);
    const entities = must(await this.sb.from('entities').select('name'), 'createInstitutionRequest') as Row[];
    const { count } = await this.sb
      .from('institution_requests')
      .select('id', { count: 'exact', head: true })
      .eq('institution_key', key);
    const firstForInstitution = !count && !entities.some((e) => institutionKey(str(e.name)) === key);
    const req = must(
      await this.sb
        .from('institution_requests')
        .insert({
          user_id: input.userId,
          institution_name: input.institutionName,
          institution_key: key,
          model_support_id: input.modelSupportId,
          contract_support_id: input.contractSupportId,
          first_for_institution: firstForInstitution,
          documents: input.documents ?? null,
        })
        .select('id')
        .single(),
      'createInstitutionRequest',
    ) as Row;
    if (firstForInstitution)
      must(
        await this.sb
          .from('free_report_grants')
          .insert({ user_id: input.userId, reason: 'institution_first', source_id: str(req.id) }),
        'createInstitutionRequest',
      );
    return { firstForInstitution, requestId: str(req.id) };
  }

  // -------------------------------------------------------------------------
  // Programa de Aliados (ADR-032)
  // -------------------------------------------------------------------------
  // -------------------------------------------------------------------------
  // Billing (ADR-034)
  // -------------------------------------------------------------------------
  // -------------------------------------------------------------------------
  // Pascal Wallet (ADR-077)
  // -------------------------------------------------------------------------
  async walletBootstrap(userId: string): Promise<void> {
    must(await this.sb.rpc('wallet_bootstrap', { p_user: userId }), 'walletBootstrap');
  }
  async listWalletAccounts(userId: string): Promise<WalletAccount[]> {
    const rows = must(
      await this.sb
        .from('wallet_accounts')
        .select('id, name, kind, is_default')
        .eq('user_id', userId)
        .eq('archived', false)
        .order('is_default', { ascending: false })
        .order('created_at'),
      'listWalletAccounts',
    ) as { id: string; name: string; kind: WalletAccount['kind']; is_default: boolean }[];
    return rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, isDefault: r.is_default }));
  }
  async walletNames(userId: string): Promise<Map<string, string>> {
    const lists = await Promise.all(
      ['wallet_accounts', 'wallet_categories', 'wallet_counterparties'].map((t) =>
        this.sb.from(t).select('id, name').eq('user_id', userId),
      ),
    );
    return new Map(
      lists.flatMap((l) =>
        (must(l, 'walletNames') as { id: string; name: string }[]).map((r) => [r.id, r.name]),
      ),
    );
  }
  async renameWalletAccount(userId: string, id: string, name: string): Promise<boolean> {
    const r = await this.sb.from('wallet_accounts').update({ name }).eq('user_id', userId).eq('id', id);
    // Names are unique per person, also among the accounts put away.
    if (r.error?.code === '23505') return false;
    must(r, 'renameWalletAccount');
    return true;
  }
  async createWalletAccount(
    userId: string,
    name: string,
    kind: WalletAccount['kind'],
  ): Promise<WalletAccount> {
    // Put away in the dashboard and named again in the chat: back in use (names are unique per person).
    const away = must(
      await this.sb
        .from('wallet_accounts')
        .select('id, name, kind')
        .eq('user_id', userId)
        .eq('archived', true),
      'createWalletAccount.archived',
    ) as { id: string; name: string; kind: WalletAccount['kind'] }[];
    const same = away.find((a) => a.name.localeCompare(name, 'es', { sensitivity: 'base' }) === 0);
    if (same) {
      must(
        await this.sb.from('wallet_accounts').update({ archived: false }).eq('id', same.id),
        'createWalletAccount.restore',
      );
      return { id: same.id, name: same.name, kind: same.kind, isDefault: false };
    }
    const r = must(
      await this.sb.from('wallet_accounts').insert({ user_id: userId, name, kind }).select('id').single(),
      'createWalletAccount',
    ) as { id: string };
    return { id: r.id, name, kind, isDefault: false };
  }
  async listWalletCategories(userId: string): Promise<WalletCategory[]> {
    const rows = must(
      await this.sb
        .from('wallet_categories')
        .select('id, kind, name, icon')
        .eq('user_id', userId)
        .eq('archived', false),
      'listWalletCategories',
    ) as WalletCategory[];
    return rows;
  }
  async matchCategoryRule(userId: string, text: string): Promise<string | null> {
    const rows = must(
      await this.sb.from('wallet_category_rules').select('pattern, category_id').eq('user_id', userId),
      'matchCategoryRule',
    ) as { pattern: string; category_id: string }[];
    const t = text.toLowerCase();
    // The longest pattern wins («domicilio rappi» over «rappi»).
    const hit = rows
      .filter((r) => t.includes(r.pattern.toLowerCase()))
      .sort((a, b) => b.pattern.length - a.pattern.length)[0];
    return hit?.category_id ?? null;
  }
  async saveCategoryRule(userId: string, pattern: string, categoryId: string): Promise<void> {
    must(
      await this.sb
        .from('wallet_category_rules')
        .delete()
        .eq('user_id', userId)
        .ilike('pattern', likeExact(pattern)),
      'saveCategoryRule.delete',
    );
    must(
      await this.sb
        .from('wallet_category_rules')
        .insert({ user_id: userId, pattern, category_id: categoryId }),
      'saveCategoryRule',
    );
  }
  async counterpartyId(userId: string, name: string): Promise<string> {
    const found = must(
      await this.sb
        .from('wallet_counterparties')
        .select('id')
        .eq('user_id', userId)
        .ilike('name', likeExact(name))
        .maybeSingle(),
      'counterpartyId',
    ) as { id: string } | null;
    if (found) return found.id;
    const r = must(
      await this.sb.from('wallet_counterparties').insert({ user_id: userId, name }).select('id').single(),
      'counterpartyId.insert',
    ) as { id: string };
    return r.id;
  }
  async saveWalletTx(tx: WalletTx): Promise<void> {
    await this.saveWalletTxs([tx]);
  }
  async saveWalletTxs(txs: WalletTx[]): Promise<void> {
    must(
      await this.sb.from('wallet_transactions').upsert(
        txs.map((tx) => ({
          id: tx.id,
          user_id: tx.userId,
          kind: tx.kind,
          amount: tx.amount,
          account_id: tx.accountId,
          to_account_id: tx.toAccountId,
          category_id: tx.categoryId,
          counterparty_id: tx.counterpartyId,
          description: tx.description,
          occurred_on: tx.occurredOn,
          source: tx.source,
          recurring_id: tx.recurringId ?? null,
          recurring_due: tx.recurringDue ?? null,
          updated_at: new Date().toISOString(),
        })),
      ),
      'saveWalletTxs',
    );
  }
  async getWalletTx(id: string): Promise<WalletTx | null> {
    const r = must(
      await this.sb.from('wallet_transactions').select('*').eq('id', id).maybeSingle(),
      'getWalletTx',
    ) as Row | null;
    return r ? this.toWalletTx(r) : null;
  }
  private toWalletTx(r: Row): WalletTx {
    return {
      id: r.id as string,
      userId: r.user_id as string,
      kind: r.kind as WalletTx['kind'],
      amount: Number(r.amount),
      accountId: r.account_id as string,
      toAccountId: (r.to_account_id as string | null) ?? null,
      categoryId: (r.category_id as string | null) ?? null,
      counterpartyId: (r.counterparty_id as string | null) ?? null,
      description: (r.description as string) ?? '',
      occurredOn: r.occurred_on as string,
      source: r.source as WalletTx['source'],
      deletedAt: (r.deleted_at as string | null) ?? null,
      recurringId: (r.recurring_id as string | null) ?? null,
      recurringDue: (r.recurring_due as string | null) ?? null,
    };
  }
  async deleteWalletTx(id: string): Promise<void> {
    must(
      await this.sb.from('wallet_transactions').update({ deleted_at: new Date().toISOString() }).eq('id', id),
      'deleteWalletTx',
    );
  }
  async deleteWalletTxs(userId: string, ids: string[]): Promise<void> {
    // In parts: the ids travel in the address of the request.
    for (let i = 0; i < ids.length; i += 100)
      must(
        await this.sb
          .from('wallet_transactions')
          .update({ deleted_at: new Date().toISOString() })
          .eq('user_id', userId)
          .in('id', ids.slice(i, i + 100)),
        'deleteWalletTxs',
      );
  }
  async walletTxsBetween(userId: string, from: IsoDate, to: IsoDate): Promise<WalletTx[]> {
    const out: WalletTx[] = [];
    // The API gives at most 1,000 rows at a time.
    for (let at = 0; ; at += 1000) {
      const rows = must(
        await this.sb
          .from('wallet_transactions')
          .select('*')
          .eq('user_id', userId)
          .is('deleted_at', null)
          .gte('occurred_on', from)
          .lte('occurred_on', to)
          .order('occurred_on')
          .order('id')
          .range(at, at + 999),
        'walletTxsBetween',
      ) as Row[];
      out.push(...rows.map((r) => this.toWalletTx(r)));
      if (rows.length < 1000) return out;
    }
  }
  async listCategoryRules(userId: string): Promise<{ pattern: string; categoryId: string }[]> {
    const rows = must(
      await this.sb.from('wallet_category_rules').select('pattern, category_id').eq('user_id', userId),
      'listCategoryRules',
    ) as { pattern: string; category_id: string }[];
    return rows.map((r) => ({ pattern: r.pattern, categoryId: r.category_id }));
  }

  // Statements (ADR-089)
  async saveWalletStatement(s: WalletStatement): Promise<void> {
    must(
      await this.sb.from('wallet_statements').upsert({
        id: s.id,
        user_id: s.userId,
        sha256: s.sha256,
        account_id: s.accountId,
        status: s.status,
        reading: s.reading,
        result: s.result,
      }),
      'saveWalletStatement',
    );
  }
  private toStatement(r: Row | null): WalletStatement | null {
    return (
      r && {
        id: r.id as string,
        userId: r.user_id as string,
        sha256: r.sha256 as string,
        accountId: (r.account_id as string | null) ?? null,
        status: r.status as WalletStatement['status'],
        reading: r.reading as WalletStatement['reading'],
        result: r.result as WalletStatement['result'],
      }
    );
  }
  async getWalletStatement(userId: string, id: string): Promise<WalletStatement | null> {
    return this.toStatement(
      must(
        await this.sb.from('wallet_statements').select('*').eq('user_id', userId).eq('id', id).maybeSingle(),
        'getWalletStatement',
      ) as Row | null,
    );
  }
  async findWalletStatement(userId: string, sha256: string): Promise<WalletStatement | null> {
    const rows = must(
      await this.sb
        .from('wallet_statements')
        .select('*')
        .eq('user_id', userId)
        .eq('sha256', sha256)
        .eq('status', 'done')
        .limit(1),
      'findWalletStatement',
    ) as Row[];
    return this.toStatement(rows[0] ?? null);
  }
  async walletBalances(userId: string): Promise<WalletBalance[]> {
    const rows = must(await this.sb.rpc('wallet_balances', { p_user: userId }), 'walletBalances') as {
      account_id: string;
      name: string;
      kind: WalletAccount['kind'];
      balance: number | string;
    }[];
    return rows.map((r) => ({
      accountId: r.account_id,
      name: r.name,
      kind: r.kind,
      balance: Number(r.balance),
    }));
  }
  async walletLoans(userId: string): Promise<WalletLoan[]> {
    const rows = must(await this.sb.rpc('wallet_loans', { p_user: userId }), 'walletLoans') as {
      counterparty_id: string;
      name: string;
      owed_to_me: number | string;
      i_owe: number | string;
    }[];
    return rows
      .map((r) => ({
        counterpartyId: r.counterparty_id,
        name: r.name,
        owedToMe: Number(r.owed_to_me),
        iOwe: Number(r.i_owe),
      }))
      .filter((l) => l.owedToMe !== 0 || l.iOwe !== 0);
  }
  async saveWalletDebt(userId: string, d: WalletDebt): Promise<void> {
    must(
      await this.sb.from('wallet_debts').upsert({
        id: d.id,
        user_id: userId,
        counterparty_id: d.counterpartyId,
        side: d.side,
        amount: d.amount,
        on_date: d.onDate,
      }),
      'saveWalletDebt',
    );
  }
  async deleteWalletDebt(userId: string, id: string): Promise<void> {
    must(await this.sb.from('wallet_debts').delete().eq('user_id', userId).eq('id', id), 'deleteWalletDebt');
  }
  async setWalletBalance(userId: string, accountId: string, balance: number): Promise<void> {
    // The opening balance absorbs the difference, without inventing a movement (same as the dashboard).
    const now = (await this.walletBalances(userId)).find((b) => b.accountId === accountId);
    const a = must(
      await this.sb
        .from('wallet_accounts')
        .select('opening_balance')
        .eq('user_id', userId)
        .eq('id', accountId)
        .single(),
      'setWalletBalance.read',
    ) as { opening_balance: number };
    must(
      await this.sb
        .from('wallet_accounts')
        .update({ opening_balance: Number(a.opening_balance) + balance - (now?.balance ?? 0) })
        .eq('user_id', userId)
        .eq('id', accountId),
      'setWalletBalance',
    );
  }
  // Mail address for invoices (ADR-086)
  async walletMailCode(userId: string): Promise<string | null> {
    const r = must(
      await this.sb.from('wallet_mailboxes').select('code').eq('user_id', userId).maybeSingle(),
      'walletMailCode',
    ) as { code: string } | null;
    return r?.code ?? null;
  }
  async setWalletMailCode(userId: string, code: string): Promise<void> {
    must(
      await this.sb
        .from('wallet_mailboxes')
        .upsert({ user_id: userId, code, created_at: new Date().toISOString() }),
      'setWalletMailCode',
    );
  }

  // Receipts (ADR-084)
  async saveWalletReceipt(r: WalletReceipt, data: Buffer): Promise<void> {
    const path = `${r.userId}/${r.id}.${extOf(r.mime)}`;
    await this.upload('receipts', path, data, r.mime);
    const saved = await this.sb.from('wallet_receipts').upsert({
      id: r.id,
      user_id: r.userId,
      tx_id: r.txId,
      file_path: path,
      mime: r.mime,
      sha256: r.sha256,
      cufe: r.reading.cufe,
      merchant: r.reading.merchant,
      nit: r.reading.nit,
      number: r.reading.number,
      issued_on: r.reading.date,
      amount: r.reading.amount,
      reading: r.reading,
    });
    // Without its row nobody could find or delete the file.
    if (saved.error) await this.sb.storage.from('receipts').remove([path]);
    must(saved, 'saveWalletReceipt');
  }
  async moveWalletReceipt(userId: string, id: string, txId: string): Promise<void> {
    must(
      await this.sb.from('wallet_receipts').update({ tx_id: txId }).eq('user_id', userId).eq('id', id),
      'moveWalletReceipt',
    );
  }
  private toReceipt(r: Row | null): WalletReceipt | null {
    if (!r) return null;
    return {
      id: r.id as string,
      userId: r.user_id as string,
      txId: r.tx_id as string,
      sha256: r.sha256 as string,
      mime: r.mime as string,
      reading: r.reading as WalletReceipt['reading'],
    };
  }
  private async receiptBy(userId: string, column: 'id' | 'tx_id', value: string): Promise<Row | null> {
    return must(
      await this.sb.from('wallet_receipts').select('*').eq('user_id', userId).eq(column, value).maybeSingle(),
      'walletReceipt',
    ) as Row | null;
  }
  async getWalletReceipt(userId: string, id: string): Promise<WalletReceipt | null> {
    return this.toReceipt(await this.receiptBy(userId, 'id', id));
  }
  async walletReceiptOf(userId: string, txId: string): Promise<WalletReceipt | null> {
    return this.toReceipt(await this.receiptBy(userId, 'tx_id', txId));
  }
  async walletReceiptFile(userId: string, id: string): Promise<Buffer | null> {
    const r = await this.receiptBy(userId, 'id', id);
    return r ? (await this.download('receipts', r.file_path as string)).data : null;
  }
  async findWalletReceipt(
    userId: string,
    sha256: string,
    reading: ReceiptReading,
  ): Promise<WalletReceipt | null> {
    const find = async (column: 'sha256' | 'cufe' | 'amount', value: string | number) =>
      must(
        await this.sb
          .from('wallet_receipts')
          .select('*, wallet_transactions!inner(deleted_at)')
          .eq('user_id', userId)
          .eq(column, value)
          .is('wallet_transactions.deleted_at', null)
          .order('created_at', { ascending: false })
          .limit(50),
        'findWalletReceipt',
      ) as Row[];
    const exact =
      (await find('sha256', sha256))[0] ?? (reading.cufe ? (await find('cufe', reading.cufe))[0] : undefined);
    if (exact || !reading.number || !reading.amount) return this.toReceipt(exact ?? null);
    const same = (await find('amount', reading.amount)).find((r) =>
      sameInvoice(r.reading as ReceiptReading, reading),
    );
    return this.toReceipt(same ?? null);
  }
  async txsWithoutReceipt(
    userId: string,
    kind: WalletTx['kind'],
    amount: number,
    from: IsoDate,
    to: IsoDate,
  ): Promise<WalletTx[]> {
    const rows = must(
      await this.sb
        .from('wallet_transactions')
        .select('*, wallet_receipts(id)')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .eq('kind', kind)
        .eq('amount', amount)
        .gte('occurred_on', from)
        .lte('occurred_on', to)
        .order('occurred_on', { ascending: false })
        .limit(10),
      'txsWithoutReceipt',
    ) as Row[];
    // One receipt per movement: the API answers with an object or null (a list in older versions).
    return rows.filter((r) => ![r.wallet_receipts].flat().some(Boolean)).map((r) => this.toWalletTx(r));
  }
  async latestWalletTxs(userId: string, limit: number, statements: boolean): Promise<WalletTx[]> {
    const q = this.sb.from('wallet_transactions').select('*').eq('user_id', userId).is('deleted_at', null);
    const rows = must(
      await (statements ? q.eq('source', 'statement') : q.neq('source', 'statement'))
        .order('created_at', { ascending: false })
        .order('occurred_on', { ascending: false })
        .limit(limit),
      'latestWalletTxs',
    ) as Row[];
    return rows.map((r) => this.toWalletTx(r));
  }
  async deleteWalletReceipt(userId: string, id: string): Promise<void> {
    const r = await this.receiptBy(userId, 'id', id);
    if (!r) return;
    must(await this.sb.storage.from('receipts').remove([r.file_path as string]), 'deleteWalletReceipt.file');
    must(
      await this.sb.from('wallet_receipts').delete().eq('user_id', userId).eq('id', id),
      'deleteWalletReceipt',
    );
  }

  // Savings goals (ADR-082)
  async listWalletGoals(userId: string): Promise<WalletGoal[]> {
    const rows = must(await this.sb.rpc('wallet_goal_list', { p_user: userId }), 'listWalletGoals') as Row[];
    return rows.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      target: Number(r.target),
      targetDate: (r.target_date as string | null) ?? null,
      saved: Number(r.saved),
      remindDay: r.remind_day == null ? null : Number(r.remind_day),
    }));
  }
  async saveWalletGoal(
    userId: string,
    g: { name: string; target: number; targetDate: IsoDate | null },
  ): Promise<void> {
    const row = { name: g.name, target: g.target, target_date: g.targetDate };
    const found = must(
      await this.sb
        .from('wallet_goals')
        .select('id')
        .eq('user_id', userId)
        .eq('active', true)
        .ilike('name', likeExact(g.name))
        .maybeSingle(),
      'saveWalletGoal.find',
    ) as { id: string } | null;
    must(
      found
        ? await this.sb.from('wallet_goals').update(row).eq('id', found.id)
        : await this.sb.from('wallet_goals').insert({ ...row, user_id: userId }),
      'saveWalletGoal',
    );
  }
  async moveWalletGoal(
    userId: string,
    goalId: string,
    moveId: string,
    amount: number,
  ): Promise<number | null> {
    const saved = must(
      await this.sb.rpc('wallet_goal_move', {
        p_user: userId,
        p_goal: goalId,
        p_id: moveId,
        p_amount: amount,
      }),
      'moveWalletGoal',
    ) as number | string | null;
    return saved === null ? null : Number(saved);
  }
  async setWalletGoalReminder(
    userId: string,
    goalId: string,
    day: number | null,
    today: IsoDate,
  ): Promise<void> {
    must(
      await this.sb
        .from('wallet_goals')
        .update({ remind_day: day, reminded_on: addDays(today, -1) })
        .eq('user_id', userId)
        .eq('id', goalId),
      'setWalletGoalReminder',
    );
  }
  async undoWalletGoalMove(userId: string, moveId: string): Promise<boolean> {
    return (
      must(await this.sb.rpc('wallet_goal_undo', { p_user: userId, p_id: moveId }), 'undoWalletGoalMove') ===
      true
    );
  }
  // Limits and recurring payments (ADR-081)
  async walletStartDay(userId: string): Promise<number> {
    const r = must(
      await this.sb.from('wallet_settings').select('start_day').eq('user_id', userId).maybeSingle(),
      'walletStartDay',
    ) as { start_day: number } | null;
    return r?.start_day ?? 1;
  }
  async setWalletReport(userId: string, kind: 'week' | 'month', on: boolean): Promise<void> {
    must(
      await this.sb
        .from('wallet_settings')
        .upsert({ user_id: userId, [kind === 'week' ? 'weekly_report' : 'monthly_report']: on }),
      'setWalletReport',
    );
  }
  async listWalletBudgets(userId: string): Promise<WalletBudget[]> {
    const rows = must(
      await this.sb.from('wallet_budgets').select('category_id, amount').eq('user_id', userId),
      'listWalletBudgets',
    ) as { category_id: string | null; amount: number | string }[];
    return rows.map((r) => ({ categoryId: r.category_id, amount: Number(r.amount) }));
  }
  async saveWalletBudget(userId: string, categoryId: string | null, amount: number): Promise<void> {
    must(
      await this.sb
        .from('wallet_budgets')
        .upsert({ user_id: userId, category_id: categoryId, amount }, { onConflict: 'user_id,category_id' }),
      'saveWalletBudget',
    );
  }
  async deleteWalletBudget(userId: string, categoryId: string | null): Promise<boolean> {
    const q = this.sb.from('wallet_budgets').delete().eq('user_id', userId);
    const rows = must(
      await (categoryId ? q.eq('category_id', categoryId) : q.is('category_id', null)).select('id'),
      'deleteWalletBudget',
    ) as { id: string }[];
    return rows.length > 0;
  }
  async walletUpcoming(userId: string): Promise<WalletRecurring[]> {
    const [up, own] = await Promise.all([
      this.sb.rpc('wallet_upcoming', { p_user: userId }),
      this.sb
        .from('wallet_recurring')
        .select('id, counterparty_id')
        .eq('user_id', userId)
        .not('counterparty_id', 'is', null),
    ]);
    const rows = must(up, 'walletUpcoming') as Row[];
    const debt = new Map((must(own, 'walletUpcoming.debts') as Row[]).map((r) => [r.id, r.counterparty_id]));
    return rows.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      amount: r.amount === null ? null : Number(r.amount),
      categoryId: (r.category_id as string | null) ?? null,
      accountId: (r.account_id as string | null) ?? null,
      everyMonths: Number(r.every_months),
      nextDue: r.next_due as string,
      counterpartyId: (debt.get(r.id) as string | undefined) ?? null,
    }));
  }
  async saveWalletRecurring(userId: string, r: Parameters<Store['saveWalletRecurring']>[1]): Promise<void> {
    const row = {
      name: r.name,
      amount: r.amount,
      category_id: r.categoryId,
      every_months: r.everyMonths,
      starts_on: r.startsOn,
      due_day: r.dueDay,
      reminded_due: null,
      ...(r.counterpartyId ? { counterparty_id: r.counterpartyId } : {}),
    };
    const found = must(
      await this.sb
        .from('wallet_recurring')
        .select('id')
        .eq('user_id', userId)
        .eq('active', true)
        .ilike('name', likeExact(r.name))
        .maybeSingle(),
      'saveWalletRecurring.find',
    ) as { id: string } | null;
    must(
      found
        ? await this.sb.from('wallet_recurring').update(row).eq('id', found.id)
        : await this.sb.from('wallet_recurring').insert({ ...row, user_id: userId }),
      'saveWalletRecurring',
    );
  }
  async skipWalletRecurring(userId: string, id: string, due: IsoDate): Promise<boolean> {
    return (
      must(
        await this.sb.rpc('wallet_skip', { p_user: userId, p_id: id, p_due: due }),
        'skipWalletRecurring',
      ) === true
    );
  }
  async stopWalletRecurring(userId: string, id: string): Promise<void> {
    must(
      await this.sb.from('wallet_recurring').update({ active: false }).eq('user_id', userId).eq('id', id),
      'stopWalletRecurring',
    );
  }
  async walletTotals(userId: string, from: IsoDate, to: IsoDate): Promise<WalletTotals> {
    const [rows, cats] = await Promise.all([
      this.sb
        .from('wallet_transactions')
        .select('kind, amount, category_id')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .in('kind', ['expense', 'income'])
        .gte('occurred_on', from)
        .lte('occurred_on', to),
      this.listWalletCategories(userId),
    ]);
    const txs = must(rows, 'walletTotals') as {
      kind: 'expense' | 'income';
      amount: number | string;
      category_id: string | null;
    }[];
    const byCategory: WalletTotals['byCategory'] = [];
    for (const t of txs) {
      const c = cats.find((x) => x.id === t.category_id);
      const row = byCategory.find((r) => r.categoryId === (c?.id ?? null) && r.kind === t.kind);
      if (row) row.amount += Number(t.amount);
      else
        byCategory.push({
          categoryId: c?.id ?? null,
          name: c?.name ?? 'Sin categoría',
          icon: c?.icon ?? '•',
          kind: t.kind,
          amount: Number(t.amount),
        });
    }
    byCategory.sort((a, b) => b.amount - a.amount);
    const sum = (k: string) => txs.filter((t) => t.kind === k).reduce((n, t) => n + Number(t.amount), 0);
    return { income: sum('income'), expense: sum('expense'), byCategory };
  }

  // -------------------------------------------------------------------------
  // Hey Pascal (ADR-075)
  // -------------------------------------------------------------------------
  async listDailyItems(userId: string, since: IsoDate): Promise<DailyItem[]> {
    const rows = must(
      await this.sb
        .from('daily_items')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'open')
        .or(`kind.eq.task,repeat.not.is.null,on_date.gte.${since}`)
        .order('created_at', { ascending: false })
        .limit(500),
      'listDailyItems',
    ) as Row[];
    return rows.map(toDailyItem);
  }
  async getDailyItem(userId: string, id: string): Promise<DailyItem | null> {
    const r = must(
      await this.sb.from('daily_items').select('*').eq('user_id', userId).eq('id', id).maybeSingle(),
      'getDailyItem',
    ) as Row | null;
    return r && toDailyItem(r);
  }
  async saveDailyItem(i: DailyItem): Promise<void> {
    must(
      await this.sb.from('daily_items').upsert({
        id: i.id,
        user_id: i.userId,
        kind: i.kind,
        title: i.title,
        list: i.list,
        on_date: i.onDate,
        at_time: i.atTime,
        place: i.place,
        repeat: i.repeat,
        closed: i.closed,
        remind_before: i.remindBefore,
        remind_at: i.remindAt,
        status: i.status,
        updated_at: new Date().toISOString(),
      }),
      'saveDailyItem',
    );
  }
  async setDailySummary(userId: string, on: boolean): Promise<void> {
    must(await this.sb.from('daily_settings').upsert({ user_id: userId, summary: on }), 'setDailySummary');
  }

  // The person's own model for the minutes (ADR-100)
  private async modelRow(userId: string, active: boolean): Promise<Row | null> {
    return must(
      await this.sb
        .from('daily_minutes_models')
        .select('*')
        .eq('user_id', userId)
        .eq('active', active)
        .maybeSingle(),
      'minutesModel',
    ) as Row | null;
  }
  async getMinutesModel(
    userId: string,
    active: boolean,
  ): Promise<{ model: MinutesModel; data: Buffer } | null> {
    const r = await this.modelRow(userId, active);
    if (!r) return null;
    return {
      model: toMinutesModel(r),
      data: (await this.download('minutes-models', r.file_path as string)).data,
    };
  }
  async minutesMap(userId: string): Promise<MinutesModel | null> {
    const r = await this.modelRow(userId, true);
    return r && toMinutesModel(r);
  }
  async saveMinutesModel(m: MinutesModel, data?: Buffer): Promise<void> {
    const old = await this.modelRow(m.userId, m.active);
    if (old && old.id !== m.id) await this.deleteMinutesModel(m.userId, m.active);
    const path = `${m.userId}/${m.id}.docx`;
    if (data)
      await this.upload(
        'minutes-models',
        path,
        data,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      );
    const saved = await this.sb.from('daily_minutes_models').upsert({
      id: m.id,
      user_id: m.userId,
      active: m.active,
      filename: m.filename,
      file_path: path,
      map: m.map,
      updated_at: new Date().toISOString(),
    });
    // Without its row nobody could find or delete the file.
    if (saved.error && data) await this.sb.storage.from('minutes-models').remove([path]);
    must(saved, 'saveMinutesModel');
  }
  async useMinutesModel(userId: string, id: string): Promise<void> {
    const trying = await this.modelRow(userId, false);
    if (trying?.id !== id) return;
    await this.deleteMinutesModel(userId, true);
    must(
      await this.sb
        .from('daily_minutes_models')
        .update({ active: true, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('id', id),
      'useMinutesModel',
    );
  }
  async deleteMinutesModel(userId: string, active: boolean): Promise<void> {
    const r = await this.modelRow(userId, active);
    if (!r) return;
    must(
      await this.sb.storage.from('minutes-models').remove([r.file_path as string]),
      'deleteMinutesModel.file',
    );
    must(
      await this.sb
        .from('daily_minutes_models')
        .delete()
        .eq('user_id', userId)
        .eq('id', r.id as string),
      'deleteMinutesModel',
    );
  }

  // Recorded meetings (ADR-099)
  async addMeeting(m: Meeting, audio: Buffer): Promise<void> {
    const path = `${m.userId}/${m.id}`;
    await this.upload('recordings', path, audio, m.mime);
    const saved = await this.sb.from('daily_meetings').upsert({
      id: m.id,
      user_id: m.userId,
      status: m.status,
      minutes_long: m.minutesLong,
      recorded_on: m.recordedOn,
      mime: m.mime,
      audio_path: path,
    });
    // Without its row nobody could find or delete the recording.
    if (saved.error) await this.sb.storage.from('recordings').remove([path]);
    must(saved, 'addMeeting');
  }
  private async meetingRow(userId: string, id: string): Promise<Row | null> {
    return must(
      await this.sb.from('daily_meetings').select('*').eq('user_id', userId).eq('id', id).maybeSingle(),
      'getMeeting',
    ) as Row | null;
  }
  async getMeeting(userId: string, id: string): Promise<Meeting | null> {
    const r = await this.meetingRow(userId, id);
    return r && toMeeting(r);
  }
  async listMeetings(userId: string): Promise<Meeting[]> {
    const rows = must(
      await this.sb
        .from('daily_meetings')
        .select('*')
        .eq('user_id', userId)
        .in('status', ['draft', 'approved'])
        .order('created_at', { ascending: false })
        .limit(10),
      'listMeetings',
    ) as Row[];
    return rows.map(toMeeting);
  }
  async saveMeeting(m: Meeting): Promise<void> {
    must(
      await this.sb
        .from('daily_meetings')
        .update({
          status: m.status,
          transcript: m.transcript,
          minutes: m.minutes,
          tasked: m.tasked === true,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', m.userId)
        .eq('id', m.id),
      'saveMeeting',
    );
  }
  /** The person said yes, or asked to try again: from the first attempt. */
  async queueMeeting(m: Meeting): Promise<void> {
    must(
      await this.sb
        .from('daily_meetings')
        .update({
          status: 'queued',
          attempts: 0,
          claimed_at: null,
          // Another failure still finds the recording while it is kept.
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', m.userId)
        .eq('id', m.id),
      'queueMeeting',
    );
  }
  async claimMeeting(): Promise<(Meeting & { attempts: number }) | null> {
    const rows = must(await this.sb.rpc('daily_claim_meeting'), 'claimMeeting') as Row[];
    const r = rows[0];
    return r ? { ...toMeeting(r), attempts: r.attempts as number } : null;
  }
  /** Leaves it for another attempt, without waiting for the claim to expire. */
  async releaseMeeting(id: string): Promise<void> {
    must(
      await this.sb.from('daily_meetings').update({ claimed_at: null }).eq('id', id).eq('status', 'queued'),
      'releaseMeeting',
    );
  }
  async meetingAudio(userId: string, id: string): Promise<Buffer | null> {
    const r = await this.meetingRow(userId, id);
    return r?.audio_path ? (await this.download('recordings', r.audio_path as string)).data : null;
  }
  async deleteMeeting(userId: string, id: string): Promise<void> {
    const r = await this.meetingRow(userId, id);
    if (!r) return;
    if (r.audio_path)
      must(await this.sb.storage.from('recordings').remove([r.audio_path as string]), 'deleteMeeting.file');
    must(await this.sb.from('daily_meetings').delete().eq('user_id', userId).eq('id', id), 'deleteMeeting');
  }
  async useRecordingQuota(
    userId: string,
    minutes: number,
  ): Promise<{ ok: boolean; quota: number; remaining: number }> {
    const rows = must(
      await this.sb.rpc('hey_use_quota', { p_user: userId, p_metric: 'recording_minutes', p_n: minutes }),
      'useRecordingQuota',
    ) as { ok: boolean; quota: number; remaining: number }[];
    const r = rows[0];
    return { ok: r?.ok === true, quota: r?.quota ?? 0, remaining: r?.remaining ?? 0 };
  }
  async returnRecordingQuota(userId: string, minutes: number): Promise<void> {
    must(
      await this.sb.rpc('hey_return_quota', {
        p_user: userId,
        p_metric: 'recording_minutes',
        p_n: minutes,
      }),
      'returnRecordingQuota',
    );
  }

  async getHeySettings(userId: string | null): Promise<HeySettings> {
    const row = must(
      await this.sb.from('system_settings').select('value').eq('key', 'hey_pascal').maybeSingle(),
      'getHeySettings',
    ) as Row | null;
    const v = row?.value as { enabled?: unknown; pilot?: unknown } | undefined;
    return {
      enabled:
        v?.enabled === true || (userId !== null && Array.isArray(v?.pilot) && v.pilot.includes(userId)),
    };
  }
  async getHeyState(userId: string): Promise<HeyState> {
    const rows = must(await this.sb.rpc('hey_state', { p_user: userId }), 'getHeyState') as {
      status: HeyState['status'];
      paid: boolean;
      ends_at: string | null;
      trial_used: boolean | null;
    }[];
    const r = rows[0];
    return {
      status: r?.status ?? 'none',
      paid: r?.paid === true,
      endsAt: r?.ends_at ?? null,
      trialUsed: r?.trial_used === true,
    };
  }
  async startHeyTrial(userId: string): Promise<boolean> {
    return must(await this.sb.rpc('hey_start_trial', { p_user: userId }), 'startHeyTrial') === true;
  }
  async useDocumentQuota(userId: string): Promise<{ ok: boolean; quota: number; remaining: number }> {
    const rows = must(
      await this.sb.rpc('hey_use_quota', { p_user: userId, p_metric: 'read_documents', p_n: 1 }),
      'useDocumentQuota',
    ) as { ok: boolean; quota: number; remaining: number }[];
    const r = rows[0];
    return { ok: r?.ok === true, quota: r?.quota ?? 0, remaining: r?.remaining ?? 0 };
  }
  async openHeyPayment(userId: string, product: HeyPayment['product']): Promise<HeyPayment> {
    const reference = `HP-${randomBytes(4).toString('hex').toUpperCase()}`;
    const r = must(
      await this.sb
        .from('hey_payments')
        .insert({ user_id: userId, product, amount: HEY_PRICES[product], reference })
        .select('id')
        .single(),
      'openHeyPayment',
    ) as { id: string };
    return { id: r.id, userId, product, amount: HEY_PRICES[product], status: 'pending', reference };
  }
  async heyPaymentByReference(reference: string): Promise<HeyPayment | null> {
    const r = must(
      await this.sb.from('hey_payments').select('*').eq('reference', reference).maybeSingle(),
      'heyPaymentByReference',
    ) as Row | null;
    if (!r) return null;
    return {
      id: r.id as string,
      userId: r.user_id as string,
      product: r.product as HeyPayment['product'],
      amount: Number(r.amount),
      status: r.status as HeyPayment['status'],
      reference: r.reference as string,
    };
  }
  async settleHeyPayment(reference: string, method: 'wompi' | 'cash_code' | 'transfer', providerTx?: string) {
    return (
      must(
        await this.sb.rpc('hey_settle_payment', {
          p_reference: reference,
          p_method: method,
          p_provider_tx: providerTx ?? null,
        }),
        'settleHeyPayment',
      ) === true
    );
  }
  async getBillingSettings(): Promise<BillingSettings> {
    const row = must(
      await this.sb.from('system_settings').select('value').eq('key', 'billing').maybeSingle(),
      'getBillingSettings',
    ) as Row | null;
    const v = (row?.value ?? {}) as {
      mode?: string;
      prices?: { setup?: number; report?: number };
      transfer?: Partial<TransferAccount> | null;
    };
    const t = v.transfer;
    return {
      mode: v.mode === 'live' ? 'live' : 'pilot',
      prices: { setup: num(v.prices?.setup ?? 15_000), report: num(v.prices?.report ?? 50_000) },
      transfer:
        t?.bank && t.accountNumber && t.holder
          ? {
              bank: t.bank,
              accountType: t.accountType === 'corriente' ? 'corriente' : 'ahorros',
              accountNumber: t.accountNumber,
              holder: t.holder,
              holderDoc: t.holderDoc ?? '',
            }
          : null,
    };
  }

  private toCharge(r: Row): Charge {
    const period = r.periods as Row | null;
    const raw = (r.raw ?? {}) as ChargeRaw;
    return {
      id: str(r.id),
      userId: str(r.user_id),
      product: r.product === 'setup' ? 'setup' : 'report',
      contractId: str(r.contract_id),
      periodNumber: period ? num(period.report_number) : null,
      coversSetup: Boolean(r.covers_setup),
      amount: num(r.amount),
      status: r.status as Charge['status'],
      method: (r.method ?? null) as ChargeMethod | null,
      reference: str(r.reference),
      requestedBy: raw.requested_by ?? null,
      transfer: raw.transfer ? { supportId: raw.transfer.support_id, sentAt: raw.transfer.sent_at } : null,
    };
  }

  /** charges.raw: who asked for the charge and the transfer receipt waiting for confirmation. */
  private static chargeRaw(c: Pick<Charge, 'requestedBy' | 'transfer'>): ChargeRaw | null {
    const raw: ChargeRaw = {
      ...(c.requestedBy ? { requested_by: c.requestedBy } : {}),
      ...(c.transfer ? { transfer: { support_id: c.transfer.supportId, sent_at: c.transfer.sentAt } } : {}),
    };
    return Object.keys(raw).length ? raw : null;
  }

  async linkPortal(userId: string, code: string) {
    const rows = must(await this.sb.rpc('portal_link', { p_user: userId, p_code: code }), 'linkPortal') as {
      status: PortalLinkStatus;
      email: string | null;
    }[];
    const r = rows[0] ?? { status: 'invalid' as const, email: null };
    return { status: r.status, ...(r.email ? { email: r.email } : {}) };
  }

  async markTransfer(chargeId: string, transfer: { supportId: string; sentAt: string } | null) {
    const c = await this.getCharge(chargeId);
    must(
      await this.sb
        .from('charges')
        .update({ raw: SupabaseStore.chargeRaw({ ...c, transfer }) })
        .eq('id', chargeId)
        .eq('status', 'pending'),
      'markTransfer',
    );
  }

  private static readonly CHARGE_COLS = '*, periods(report_number)';

  async findCharge(contractId: string, product: 'setup' | 'report', periodNumber: number | null) {
    let q = this.sb
      .from('charges')
      .select(SupabaseStore.CHARGE_COLS)
      .eq('contract_id', contractId)
      .eq('product', product)
      .neq('status', 'cancelled');
    q =
      periodNumber === null
        ? q.is('period_id', null)
        : q.eq('period_id', await this.periodId(contractId, periodNumber));
    const r = must(await q.maybeSingle(), 'findCharge') as Row | null;
    return r ? this.toCharge(r) : null;
  }

  async getCharge(id: string): Promise<Charge> {
    return this.toCharge(
      must(
        await this.sb.from('charges').select(SupabaseStore.CHARGE_COLS).eq('id', id).single(),
        'getCharge',
      ) as Row,
    );
  }

  /** Charge looked up by the reference sent to Wompi. */
  async chargeByReference(reference: string): Promise<Charge | null> {
    const r = must(
      await this.sb
        .from('charges')
        .select(SupabaseStore.CHARGE_COLS)
        .eq('reference', reference)
        .maybeSingle(),
      'chargeByReference',
    ) as Row | null;
    return r ? this.toCharge(r) : null;
  }

  async openCharge(input: Omit<Charge, 'id' | 'status' | 'method' | 'reference'>): Promise<Charge> {
    const existing = await this.findCharge(input.contractId, input.product, input.periodNumber);
    if (existing && existing.status !== 'pending') return existing;
    if (existing) {
      must(
        await this.sb
          .from('charges')
          .update({
            amount: input.amount,
            covers_setup: input.coversSetup,
            raw: SupabaseStore.chargeRaw({ requestedBy: input.requestedBy, transfer: existing.transfer }),
          })
          .eq('id', existing.id),
        'openCharge.update',
      );
      return {
        ...existing,
        amount: input.amount,
        coversSetup: input.coversSetup,
        requestedBy: input.requestedBy ?? null,
      };
    }
    const row = must(
      await this.sb
        .from('charges')
        .insert({
          user_id: input.userId,
          product: input.product,
          contract_id: input.contractId,
          period_id:
            input.periodNumber === null ? null : await this.periodId(input.contractId, input.periodNumber),
          covers_setup: input.coversSetup,
          amount: input.amount,
          reference: `CF-${randomBytes(6).toString('hex').toUpperCase()}`,
          // A gestor asked for it (ADR-042): they get the documents once paid.
          raw: input.requestedBy ? { requested_by: input.requestedBy } : null,
        })
        .select(SupabaseStore.CHARGE_COLS)
        .single(),
      'openCharge.insert',
    ) as Row;
    return this.toCharge(row);
  }

  async settleCharge(
    id: string,
    status: 'paid' | 'free' | 'pilot',
    method: ChargeMethod,
    providerTx?: string,
  ): Promise<void> {
    const c = await this.getCharge(id);
    must(
      await this.sb
        .from('charges')
        .update({
          status,
          method,
          settled_at: new Date().toISOString(),
          ...(providerTx ? { provider_tx: providerTx } : {}),
        })
        .eq('id', id)
        .eq('status', 'pending'),
      'settleCharge',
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

  async useFreeGrant(userId: string, chargeId: string): Promise<boolean> {
    const grant = must(
      await this.sb
        .from('free_report_grants')
        .select('id')
        .eq('user_id', userId)
        .is('used_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('expires_at')
        .limit(1)
        .maybeSingle(),
      'useFreeGrant',
    ) as Row | null;
    if (!grant) return false;
    const charge = await this.getCharge(chargeId);
    const periodId =
      charge.periodNumber === null ? null : await this.periodId(charge.contractId, charge.periodNumber);
    const used = must(
      await this.sb
        .from('free_report_grants')
        .update({ used_at: new Date().toISOString(), used_charge_id: chargeId, used_period_id: periodId })
        .eq('id', str(grant.id))
        .is('used_at', null)
        .select('id'),
      'useFreeGrant.update',
    ) as Row[];
    return used.length === 1;
  }

  async redeemCashCode(userId: string, code: string, chargeId: string): Promise<CashCodeResult> {
    const wanted = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const c = must(
      await this.sb.from('cash_codes').select('*').eq('code', wanted).maybeSingle(),
      'redeemCashCode',
    ) as Row | null;
    if (!c) return { ok: false, reason: 'not_found' };
    if (str(c.user_id) !== userId) return { ok: false, reason: 'other_user' };
    if (c.used_at) return { ok: false, reason: 'used' };
    if (str(c.expires_at) < new Date().toISOString()) return { ok: false, reason: 'expired' };
    const charge = await this.getCharge(chargeId);
    if (num(c.amount) !== charge.amount || c.product !== charge.product)
      return { ok: false, reason: 'wrong_amount' };
    const used = must(
      await this.sb
        .from('cash_codes')
        .update({ used_at: new Date().toISOString(), used_charge_id: chargeId })
        .eq('id', str(c.id))
        .is('used_at', null)
        .select('id'),
      'redeemCashCode.use',
    ) as Row[];
    return used.length === 1 ? { ok: true } : { ok: false, reason: 'used' };
  }

  async markPeriodCharge(contractId: string, periodNumber: number, charge: 'paid' | 'free' | 'pilot') {
    must(
      await this.sb
        .from('periods')
        .update({ charge })
        .eq('contract_id', contractId)
        .eq('report_number', periodNumber),
      'markPeriodCharge',
    );
  }

  async createAlly(userId: string, institutionRequestId: string | null): Promise<{ code: string }> {
    const existing = must(
      await this.sb.from('allies').select('code').eq('user_id', userId).maybeSingle(),
      'createAlly',
    ) as Row | null;
    if (existing) return { code: str(existing.code) };
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = newAllyCode();
      const { error } = await this.sb
        .from('allies')
        .insert({ user_id: userId, institution_request_id: institutionRequestId, code });
      if (!error) return { code };
      if (error.code !== '23505') throw new Error(`createAlly: ${error.message}`);
    }
    throw new Error('createAlly: could not generate a unique code');
  }

  async allyStatus(userId: string): Promise<AllyStatus | null> {
    const a = must(
      await this.sb
        .from('allies')
        .select('id, code, level, premium_at, ally_levels(level, notified_at)')
        .eq('user_id', userId)
        .maybeSingle(),
      'allyStatus',
    ) as Row | null;
    if (!a) return null;
    const { count } = await this.sb
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('referred_by_ally', str(a.id));
    const { count: free } = await this.sb
      .from('free_report_grants')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString());
    const levels = (a.ally_levels ?? []) as Row[];
    return {
      code: str(a.code),
      level: num(a.level),
      premium: Boolean(a.premium_at),
      referrals: count ?? 0,
      freeReports: free ?? 0,
      newLevels: levels
        .filter((l) => !l.notified_at)
        .map((l) => num(l.level))
        .sort((x, y) => x - y),
    };
  }

  async markAllyLevelsNotified(userId: string): Promise<void> {
    const a = must(
      await this.sb.from('allies').select('id').eq('user_id', userId).maybeSingle(),
      'markAllyLevelsNotified',
    ) as Row | null;
    if (!a) return;
    must(
      await this.sb
        .from('ally_levels')
        .update({ notified_at: new Date().toISOString() })
        .eq('ally_id', str(a.id))
        .is('notified_at', null),
      'markAllyLevelsNotified',
    );
  }

  async applyReferral(userId: string, code: string): Promise<ReferralResult> {
    const ally = must(
      await this.sb.from('allies').select('id, user_id').eq('code', code.toUpperCase()).maybeSingle(),
      'applyReferral',
    ) as Row | null;
    if (!ally) return 'invalid';
    if (str(ally.user_id) === userId) return 'own';
    const u = must(
      await this.sb.from('users').select('referred_by_ally, created_at').eq('id', userId).single(),
      'applyReferral',
    ) as Row;
    if (u.referred_by_ally) return 'already';
    if (Date.now() - new Date(str(u.created_at)).getTime() > 30 * 86_400_000) return 'late';
    must(
      await this.sb
        .from('users')
        .update({ referred_by_ally: str(ally.id), referred_at: new Date().toISOString() })
        .eq('id', userId)
        .is('referred_by_ally', null),
      'applyReferral',
    );
    return 'ok';
  }

  async pendingInstitutionRequest(userId: string): Promise<string | null> {
    const rows = must(
      await this.sb
        .from('institution_requests')
        .select('institution_name')
        .eq('user_id', userId)
        .in('status', ['pending', 'in_progress'])
        .order('created_at', { ascending: false })
        .limit(1),
      'pendingInstitutionRequest',
    ) as Row[];
    return rows[0] ? str(rows[0].institution_name) : null;
  }

  async listSupportTypes(entityId: string): Promise<SupportType[]> {
    const rows = must(
      await this.sb.from('support_types').select('*').eq('entity_id', entityId).order('bundle_order'),
      'listSupportTypes',
    ) as Row[];
    return rows.map((r) => ({
      code: str(r.code),
      label: str(r.label),
      required: r.required !== false,
      frequency: r.frequency as SupportType['frequency'],
      ...(r.max_age_days != null ? { maxAgeDays: num(r.max_age_days) } : {}),
      ...(r.bundle ? { bundle: r.bundle as 'ANTECEDENTES' | 'AFILIACIONES' } : {}),
      ...(r.bundle_order != null ? { bundleOrder: num(r.bundle_order) } : {}),
      ...(r.official_url ? { officialUrl: str(r.official_url) } : {}),
      ...(r.instructions ? { instructions: str(r.instructions) } : {}),
      ...(r.profiles ? { profiles: r.profiles as string[] } : {}),
      stage: r.stage === 'after_signature' ? 'after_signature' : 'before_generation',
    }));
  }

  async createUser(phone: string): Promise<User> {
    const r = must(
      await this.sb
        .from('users')
        .upsert({ phone_e164: phone, status: 'onboarding', deleted_at: null }, { onConflict: 'phone_e164' })
        .select('*')
        .single(),
      'createUser',
    ) as Row;
    return this.toUser(r);
  }

  async acceptedVersion(userId: string, kind: 'privacy_policy' | 'terms'): Promise<string | null> {
    const rows = must(
      await this.sb
        .from('consents')
        .select('created_at, policy_versions!inner(kind, version)')
        .eq('user_id', userId)
        .eq('accepted', true)
        .eq('policy_versions.kind', kind)
        .order('created_at', { ascending: false })
        .limit(1),
      'acceptedVersion',
    ) as Row[];
    return rows[0] ? str((rows[0].policy_versions as Row).version) : null;
  }

  async recordConsent(c: {
    userId: string;
    phone: string;
    kind?: 'privacy_policy' | 'terms';
    policyVersion: string;
    accepted: boolean;
    wamid: string;
  }): Promise<void> {
    const policy = must(
      await this.sb
        .from('policy_versions')
        .select('id')
        .eq('kind', c.kind ?? 'privacy_policy')
        .eq('version', c.policyVersion)
        .single(),
      'recordConsent.policy',
    ) as Row;
    must(
      await this.sb.from('consents').insert({
        user_id: c.userId,
        phone_e164: c.phone,
        policy_version_id: policy.id,
        accepted: c.accepted,
        evidence_wamid: c.wamid,
      }),
      'recordConsent',
    );
  }

  // -------------------------------------------------------------------------
  // Gestor (ADR-042)
  // -------------------------------------------------------------------------
  private toDelegation(r: Row): Delegation {
    return {
      id: str(r.id),
      managerId: str(r.manager_id),
      personId: r.person_id ? str(r.person_id) : null,
      personName: str(r.person_name),
      personPhone: str(r.person_phone),
      status: r.status as Delegation['status'],
    };
  }

  async createDelegation(input: {
    managerId: string;
    personName: string;
    personPhone: string;
  }): Promise<Delegation> {
    const live = must(
      await this.sb
        .from('delegations')
        .select('*')
        .eq('manager_id', input.managerId)
        .eq('person_phone', input.personPhone)
        .in('status', ['pending', 'active'])
        .maybeSingle(),
      'createDelegation.find',
    ) as Row | null;
    if (live) return this.toDelegation(live);
    const known = must(
      await this.sb.from('users').select('full_name').eq('phone_e164', input.personPhone).maybeSingle(),
      'createDelegation.user',
    ) as Row | null;
    const row = must(
      await this.sb
        .from('delegations')
        .insert({
          manager_id: input.managerId,
          person_name: (known?.full_name as string | null) || input.personName,
          person_phone: input.personPhone,
        })
        .select('*')
        .single(),
      'createDelegation.insert',
    ) as Row;
    return this.toDelegation(row);
  }

  async getDelegation(id: string): Promise<Delegation | null> {
    const r = must(
      await this.sb.from('delegations').select('*').eq('id', id).maybeSingle(),
      'getDelegation',
    ) as Row | null;
    return r ? this.toDelegation(r) : null;
  }

  async listDelegations(managerId: string): Promise<Delegation[]> {
    const rows = must(
      await this.sb.from('delegations').select('*').eq('manager_id', managerId).order('created_at'),
      'listDelegations',
    ) as Row[];
    return rows.map((r) => this.toDelegation(r));
  }

  async pendingDelegationsFor(phone: string): Promise<Delegation[]> {
    const rows = must(
      await this.sb
        .from('delegations')
        .select('*')
        .eq('person_phone', phone)
        .eq('status', 'pending')
        .order('created_at'),
      'pendingDelegationsFor',
    ) as Row[];
    return rows.map((r) => this.toDelegation(r));
  }

  async answerDelegation(
    id: string,
    answer: { accepted: true; personId: string } | { accepted: false },
  ): Promise<void> {
    must(
      await this.sb
        .from('delegations')
        .update(
          answer.accepted
            ? { status: 'active', person_id: answer.personId, answered_at: new Date().toISOString() }
            : { status: 'declined', answered_at: new Date().toISOString() },
        )
        .eq('id', id)
        .eq('status', 'pending'),
      'answerDelegation',
    );
  }

  async delegationsOf(personId: string): Promise<Delegation[]> {
    const rows = must(
      await this.sb
        .from('delegations')
        .select('*')
        .eq('person_id', personId)
        .eq('status', 'active')
        .order('created_at'),
      'delegationsOf',
    ) as Row[];
    return rows.map((r) => this.toDelegation(r));
  }

  async revokeDelegation(id: string): Promise<void> {
    must(
      await this.sb
        .from('delegations')
        .update({ status: 'revoked', answered_at: new Date().toISOString() })
        .eq('id', id)
        .eq('status', 'active'),
      'revokeDelegation',
    );
  }

  async managersOf(personId: string): Promise<User[]> {
    const rows = must(
      await this.sb.from('delegations').select('manager_id').eq('person_id', personId).eq('status', 'active'),
      'managersOf',
    ) as Row[];
    return Promise.all(rows.map((r) => this.getUser(str(r.manager_id))));
  }

  async setRemindersOptOut(userId: string, optOut: boolean): Promise<void> {
    must(
      await this.sb.from('users').update({ reminders_opt_out: optOut }).eq('id', userId),
      'setRemindersOptOut',
    );
  }

  async saveUserProfile(u: User): Promise<void> {
    if (!this.cipher) throw new Error('ENCRYPTION_KEY/BLIND_INDEX_KEY are not configured');
    const doc = u.docNumber.replace(/\D/g, '');
    must(
      await this.sb
        .from('users')
        .update({
          full_name: u.fullName,
          doc_type: 'CC',
          doc_number_enc: doc ? this.cipher.encrypt(doc) : null,
          doc_number_bidx: doc ? this.cipher.blindIndex(doc) : null,
          doc_number_last4: doc ? last4(doc) : null,
          doc_issued_in: u.docIssuedIn || null,
          tax_regime: u.regime,
          bank_name: u.bankName || null,
          bank_account_type: u.accountType,
          bank_account_enc: u.accountNumber ? this.cipher.encrypt(u.accountNumber) : null,
          bank_account_last4: u.accountNumber ? last4(u.accountNumber) : null,
          has_arl: u.hasArl,
          status: 'active',
        })
        .eq('id', u.id),
      'saveUserProfile',
    );
  }

  async findEntity(nit: string | null, name: string): Promise<Entity | null> {
    const rows = must(
      await this.sb.from('entities').select('id, name, nit').eq('status', 'active'),
      'findEntity',
    ) as Row[];
    const digits = (v: unknown) => str(v).replace(/\D/g, '').slice(0, 9);
    const upper = name.toLocaleUpperCase('es-CO');
    const hit =
      (nit ? rows.find((r) => digits(r.nit) && digits(r.nit) === digits(nit)) : undefined) ??
      rows.find((r) => upper.includes(str(r.name).toLocaleUpperCase('es-CO')));
    return hit ? this.getEntity(str(hit.id)) : null;
  }

  async findRegistryEntry(
    entityId: string,
    contractCode: string,
    docNumber: string,
  ): Promise<RegistryEntry | null> {
    if (!this.cipher) return null;
    const rows = must(
      await this.sb
        .from('entity_contract_registry')
        .select('start_date, term_days, initial_value')
        .eq('entity_id', entityId)
        .eq('contract_code', contractCode)
        .eq('contractor_doc_bidx', this.cipher.blindIndex(docNumber))
        .order('registered_on', { ascending: false })
        .limit(1),
      'findRegistryEntry',
    ) as Row[];
    const r = rows[0];
    if (!r) return null;
    return {
      startDate: r.start_date ? (str(r.start_date) as IsoDate) : null,
      termDays: r.term_days === null ? null : num(r.term_days),
      initialValue: r.initial_value === null ? null : num(r.initial_value),
    };
  }

  /** Creates (or, for the same contractor, reconfigures) a contract with its obligations and schedule. */
  async createContract(input: NewContract): Promise<Contract> {
    const e = input.extraction;
    const paymentsCount = e.paymentsCount ?? (e.schedule.length || 1);
    const row = {
      user_id: input.userId,
      entity_id: input.entityId,
      number: e.number,
      number_full: e.fullNumber,
      secop_code: e.secopId,
      object_text: e.object,
      process_area: e.processArea,
      start_date: input.startDate,
      end_date: input.endDate,
      term_text: e.termText,
      total_value: e.totalValue,
      monthly_value: e.monthlyValue ?? Math.round(e.totalValue / paymentsCount),
      payments_count: paymentsCount,
      period_mode: input.periodMode,
      period_mode_set_at: new Date().toISOString(),
      supervisor_name: e.supervisor?.name ?? null,
      supervisor_title: e.supervisor?.title ?? null,
      status: 'active',
      extracted: e,
      confirmed_at: new Date().toISOString(),
      short_label: input.shortLabel,
      requires_certification: input.requiresCertification,
    };
    const existing = must(
      await this.sb
        .from('contracts')
        .select('id, user_id')
        .eq('entity_id', input.entityId)
        .eq('number_full', e.fullNumber)
        .maybeSingle(),
      'createContract.lookup',
    ) as Row | null;
    if (existing && str(existing.user_id) !== input.userId) {
      throw new Error('createContract: contract already registered by another contractor');
    }
    let id: string;
    if (existing) {
      id = str(existing.id);
      must(await this.sb.from('contracts').update(row).eq('id', id), 'createContract.update');
      must(
        await this.sb.from('payment_schedule').delete().eq('contract_id', id),
        'createContract.clearSchedule',
      );
      must(
        await this.sb.from('obligations').delete().eq('contract_id', id),
        'createContract.clearObligations',
      );
      must(
        await this.sb.from('contractor_duties').delete().eq('contract_id', id),
        'createContract.clearDuties',
      );
    } else {
      id = str(
        (
          must(
            await this.sb.from('contracts').insert(row).select('id').single(),
            'createContract.insert',
          ) as Row
        ).id,
      );
    }
    // Specific obligations get activities; general ones are the duties rated in the supervision report.
    const specific = e.obligations.filter((o) => o.kind === 'specific');
    const general = e.obligations.filter((o) => o.kind === 'general');
    if (general.length)
      must(
        await this.sb
          .from('contractor_duties')
          .insert(general.map((o, i) => ({ contract_id: id, number: i + 1, text: o.text }))),
        'createContract.duties',
      );
    if (specific.length) {
      must(
        await this.sb.from('obligations').insert(
          specific.map((o) => ({
            contract_id: id,
            kind: o.kind,
            number: o.number,
            literal_text: o.text,
          })),
        ),
        'createContract.obligations',
      );
    }
    for (const p of e.schedule) {
      const sched = must(
        await this.sb
          .from('payment_schedule')
          .insert({
            contract_id: id,
            payment_number: p.paymentNumber,
            days: p.days ?? null,
            months: p.months ?? null,
            amount: p.amount,
          })
          .select('id')
          .single(),
        'createContract.schedule',
      ) as Row;
      if (p.items.length) {
        must(
          await this.sb.from('payment_schedule_items').insert(
            p.items.map((i) => ({
              schedule_id: sched.id,
              concept: i.concept,
              amount: i.amount,
              counts_for_ibc: i.countsForIbc,
            })),
          ),
          'createContract.scheduleItems',
        );
      }
    }
    return this.getContract(id);
  }

  // -------------------------------------------------------------------------
  // Contracts
  // -------------------------------------------------------------------------
  private async obligationIds(
    contractId: string,
  ): Promise<{ byKey: Map<string, string>; byId: Map<string, string> }> {
    const rows = must(
      await this.sb.from('obligations').select('id, kind, number').eq('contract_id', contractId),
      'obligationIds',
    ) as Row[];
    const byKey = new Map<string, string>();
    const byId = new Map<string, string>();
    for (const r of rows) {
      const key = obligationKey(str(r.kind), num(r.number));
      byKey.set(key, str(r.id));
      byId.set(str(r.id), key);
    }
    return { byKey, byId };
  }

  private async toContract(r: Row): Promise<Contract> {
    const id = str(r.id);
    const [obligations, duties, schedule] = await Promise.all([
      this.sb
        .from('obligations')
        .select('kind, number, literal_text')
        .eq('contract_id', id)
        .order('kind', { ascending: false })
        .order('number'),
      this.sb.from('contractor_duties').select('number, text').eq('contract_id', id).order('number'),
      this.sb
        .from('payment_schedule')
        .select(
          'payment_number, days, months, amount, payment_schedule_items(concept, amount, counts_for_ibc)',
        )
        .eq('contract_id', id)
        .order('payment_number'),
    ]);
    const obls = (must(obligations, 'obligations') as Row[]).map(
      (o): Obligation => ({
        key: obligationKey(str(o.kind), num(o.number)),
        number: num(o.number),
        kind: o.kind === 'general' ? 'general' : 'specific',
        text: str(o.literal_text),
      }),
    );
    const sched = (must(schedule, 'payment_schedule') as Row[]).map(
      (p): ScheduledPayment => ({
        paymentNumber: num(p.payment_number),
        amount: num(p.amount),
        ...(p.days != null ? { days: num(p.days) } : {}),
        ...(p.months != null ? { months: num(p.months) } : {}),
        items: ((p.payment_schedule_items ?? []) as Row[]).map((i) => ({
          concept: str(i.concept),
          amount: num(i.amount),
          countsForIbc: i.counts_for_ibc !== false,
        })),
      }),
    );
    const number = str(r.number);
    const fullNumber = str(r.number_full, number);
    return {
      id,
      userId: str(r.user_id),
      entityId: str(r.entity_id),
      number,
      fullNumber,
      year: fullNumber.match(/(20\d{2})/)?.[1] ?? str(r.start_date).slice(0, 4),
      secopId: str(r.secop_code),
      object: str(r.object_text),
      shortLabel: str(r.short_label, `${number} ${str(r.process_area)}`.trim()),
      processName: str(r.process_area),
      ...(r.contract_profile ? { profile: str(r.contract_profile) } : {}),
      startDate: str(r.start_date),
      endDate: str(r.end_date),
      termText: str(r.term_text),
      totalValue: num(r.total_value),
      monthlyValue: num(r.monthly_value),
      paymentsCount: num(r.payments_count),
      reportNumberFormat: r.report_number_fmt === 'NN-NN' ? 'NN-NN' : 'NN DE NN',
      periodMode: r.period_mode === 'date_to_date' ? 'date_to_date' : 'month_end',
      requiresCertification: r.requires_certification === true,
      supervisor: { name: str(r.supervisor_name), title: str(r.supervisor_title) },
      obligations: obls,
      contractorDuties: (must(duties, 'contractor_duties') as Row[]).map((d) => str(d.text)),
      ...(sched.length ? { schedule: sched } : {}),
      ...goalsOf(r.extracted),
      ...extraSupportsOf(r.extracted),
    };
  }

  async listContracts(userId: string): Promise<Contract[]> {
    const rows = must(
      await this.sb
        .from('contracts')
        .select('*')
        .eq('user_id', userId)
        .in('status', ['active'])
        .order('start_date'),
      'listContracts',
    ) as Row[];
    return Promise.all(rows.map((r) => this.toContract(r)));
  }

  async getContract(id: string): Promise<Contract> {
    return this.toContract(
      must(await this.sb.from('contracts').select('*').eq('id', id).single(), 'getContract') as Row,
    );
  }

  /** Persists the fields the conversation can change (period mode, supervisor, end date). */
  async setContractLabel(contractId: string, label: string): Promise<void> {
    must(
      await this.sb.from('contracts').update({ short_label: label }).eq('id', contractId),
      'setContractLabel',
    );
  }

  async updateContract(c: Contract): Promise<void> {
    must(
      await this.sb
        .from('contracts')
        .update({
          period_mode: c.periodMode,
          period_mode_set_at: new Date().toISOString(),
          supervisor_name: c.supervisor.name,
          supervisor_title: c.supervisor.title,
          end_date: c.endDate,
          short_label: c.shortLabel,
        })
        .eq('id', c.id),
      'updateContract',
    );
  }

  // -------------------------------------------------------------------------
  // Periods and prior payments
  // -------------------------------------------------------------------------
  async listPeriods(contractId: string): Promise<Period[]> {
    const rows = must(
      await this.sb.from('periods').select('*').eq('contract_id', contractId).order('report_number'),
      'listPeriods',
    ) as Row[];
    return rows.map((r) => ({
      contractId,
      number: num(r.report_number),
      from: str(r.date_from),
      to: str(r.date_to),
      amount: num(r.amount),
      amountSource: r.amount_source as Period['amountSource'],
      executionPct: num(r.execution_pct),
      status: r.status as Period['status'],
      ...(r.report_date ? { reportDate: str(r.report_date) } : {}),
    }));
  }

  async savePeriods(contractId: string, periods: Period[]): Promise<void> {
    const rows = periods.map((p) => ({
      contract_id: contractId,
      report_number: p.number,
      payment_number: p.number,
      date_from: p.from,
      date_to: p.to,
      amount: p.amount,
      amount_source: p.amountSource,
      execution_pct: p.executionPct,
      status: p.status,
      report_date: p.reportDate ?? null,
    }));
    if (rows.length) {
      must(
        await this.sb.from('periods').upsert(rows, { onConflict: 'contract_id,report_number' }),
        'savePeriods.upsert',
      );
      // First delivery date, kept on later redeliveries: notes added after it are worth a look.
      must(
        await this.sb
          .from('periods')
          .update({ delivered_at: new Date().toISOString() })
          .eq('contract_id', contractId)
          .eq('status', 'delivered')
          .is('delivered_at', null),
        'savePeriods.deliveredAt',
      );
    }
    const keep = periods.map((p) => p.number);
    let del = this.sb.from('periods').delete().eq('contract_id', contractId);
    if (keep.length) del = del.not('report_number', 'in', `(${keep.join(',')})`);
    must(await del, 'savePeriods.delete');
  }

  async listPriorPayments(contractId: string): Promise<PriorPaymentRecord[]> {
    const rows = must(
      await this.sb
        .from('period_payments')
        .select('voucher, amount, periods!inner(contract_id, report_number)')
        .eq('periods.contract_id', contractId),
      'listPriorPayments',
    ) as Row[];
    return rows.map((r) => ({
      contractId,
      voucher: str(r.voucher),
      amount: num(r.amount),
      periodNumber: num((r.periods as Row).report_number),
    }));
  }

  // -------------------------------------------------------------------------
  // Notes and evidences
  // -------------------------------------------------------------------------
  private async noteRow(note: Note) {
    const { byKey } = await this.obligationIds(note.contractId);
    const obligationId = note.obligationKey ? (byKey.get(note.obligationKey) ?? null) : null;
    return {
      id: note.id,
      user_id: note.userId,
      contract_id: note.contractId,
      activity_date: note.date,
      text: note.text,
      confirmed_obligation_id: obligationId,
      extra_obligation_ids: (note.alsoKeys ?? []).flatMap((k) => byKey.get(k) ?? []),
      confidence: note.confidence ?? null,
      created_at: note.createdAt,
    };
  }

  private async linkEvidence(note: Note): Promise<void> {
    if (!note.evidenceIds.length) return;
    const { byKey } = await this.obligationIds(note.contractId);
    must(
      await this.sb
        .from('evidences')
        .update({
          note_id: note.id,
          obligation_id: note.obligationKey ? (byKey.get(note.obligationKey) ?? null) : null,
          taken_on: note.date,
        })
        .in('id', note.evidenceIds),
      'linkEvidence',
    );
  }

  async addNote(note: Note): Promise<void> {
    // Upsert: a retried message saves its note again with the same id (turn-ids.ts).
    must(await this.sb.from('activity_notes').upsert(await this.noteRow(note)), 'addNote');
    await this.linkEvidence(note);
  }

  async updateNote(note: Note): Promise<void> {
    must(await this.sb.from('activity_notes').upsert(await this.noteRow(note)), 'updateNote');
    await this.linkEvidence(note);
  }

  private async toNote(r: Row): Promise<Note> {
    const contractId = str(r.contract_id);
    const [{ byId }, ev] = await Promise.all([
      this.obligationIds(contractId),
      this.sb.from('evidences').select('id').eq('note_id', str(r.id)).order('sort_order'),
    ]);
    const key = r.confirmed_obligation_id ? byId.get(str(r.confirmed_obligation_id)) : undefined;
    const also = ((r.extra_obligation_ids ?? []) as string[]).flatMap((id) => byId.get(id) ?? []);
    return {
      id: str(r.id),
      userId: str(r.user_id),
      contractId,
      date: str(r.activity_date),
      text: str(r.text ?? r.transcript),
      ...(key ? { obligationKey: key } : {}),
      ...(also.length ? { alsoKeys: also } : {}),
      ...(r.confidence != null ? { confidence: num(r.confidence) } : {}),
      evidenceIds: (must(ev, 'note evidences') as Row[]).map((e) => str(e.id)),
      createdAt: str(r.created_at),
    };
  }

  async lastNote(userId: string): Promise<Note | null> {
    const rows = must(
      await this.sb
        .from('activity_notes')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1),
      'lastNote',
    ) as Row[];
    return rows[0] ? this.toNote(rows[0]) : null;
  }

  async deleteNote(id: string): Promise<void> {
    must(
      await this.sb.from('evidences').update({ note_id: null, obligation_id: null }).eq('note_id', id),
      'deleteNote',
    );
    must(await this.sb.from('activity_notes').delete().eq('id', id), 'deleteNote');
  }

  async resetPeriod(contractId: string, periodNumber: number, from: IsoDate, to: IsoDate): Promise<number> {
    const notes = must(
      await this.sb
        .from('activity_notes')
        .select('id')
        .eq('contract_id', contractId)
        .gte('activity_date', from)
        .lte('activity_date', to),
      'resetPeriod.notes',
    ) as Row[];
    const ids = notes.map((r) => str(r.id));
    if (ids.length) {
      must(
        await this.sb.from('evidences').update({ note_id: null, obligation_id: null }).in('note_id', ids),
        'resetPeriod.evidences',
      );
      must(await this.sb.from('activity_notes').delete().in('id', ids), 'resetPeriod.delete');
    }
    const period = must(
      await this.sb
        .from('periods')
        .select('id')
        .eq('contract_id', contractId)
        .eq('report_number', periodNumber)
        .single(),
      'resetPeriod.period',
    ) as Row;
    must(await this.sb.from('drafts').delete().eq('period_id', str(period.id)), 'resetPeriod.drafts');
    return ids.length;
  }

  async getNote(id: string): Promise<Note> {
    return this.toNote(
      must(await this.sb.from('activity_notes').select('*').eq('id', id).single(), 'getNote') as Row,
    );
  }

  async listNotes(contractId: string, from: IsoDate, to: IsoDate): Promise<Note[]> {
    const rows = must(
      await this.sb
        .from('activity_notes')
        .select('*')
        .eq('contract_id', contractId)
        .gte('activity_date', from)
        .lte('activity_date', to)
        .order('activity_date')
        .order('created_at'),
      'listNotes',
    ) as Row[];
    return Promise.all(rows.map((r) => this.toNote(r)));
  }

  private async upload(bucket: string, path: string, data: Buffer, mime: string): Promise<void> {
    must(
      await this.sb.storage.from(bucket).upload(path, data, { contentType: mime, upsert: true }),
      `upload ${bucket}`,
    );
  }

  private async download(bucket: string, path: string): Promise<{ data: Buffer; mime: string }> {
    const blob = must(await this.sb.storage.from(bucket).download(path), `download ${bucket}`);
    if (!blob) throw new Error(`download ${bucket}: empty file ${path}`);
    return { data: Buffer.from(await blob.arrayBuffer()), mime: blob.type || 'application/octet-stream' };
  }

  async addEvidence(e: Evidence): Promise<void> {
    const path = `${e.userId}/${e.id}.${extOf(e.mime)}`;
    await this.upload('evidences', path, e.data, e.mime);
    must(
      await this.sb.from('evidences').upsert({ id: e.id, user_id: e.userId, file_path: path }),
      'addEvidence',
    );
  }

  async getEvidence(id: string): Promise<Evidence> {
    const r = must(
      await this.sb.from('evidences').select('id, user_id, file_path').eq('id', id).single(),
      'getEvidence',
    ) as Row;
    const file = await this.download('evidences', str(r.file_path));
    return { id, userId: str(r.user_id), data: file.data, mime: file.mime };
  }

  // -------------------------------------------------------------------------
  // Drafts
  // -------------------------------------------------------------------------
  private async periodId(contractId: string, periodNumber: number): Promise<string> {
    const r = must(
      await this.sb
        .from('periods')
        .select('id')
        .eq('contract_id', contractId)
        .eq('report_number', periodNumber)
        .single(),
      'periodId',
    ) as Row;
    return str(r.id);
  }

  async listDrafts(contractId: string, periodNumber: number): Promise<Draft[]> {
    const [periodId, { byId }] = await Promise.all([
      this.periodId(contractId, periodNumber),
      this.obligationIds(contractId),
    ]);
    const rows = must(
      await this.sb.from('drafts').select('*').eq('period_id', periodId),
      'listDrafts',
    ) as Row[];
    return rows.map((r) => ({
      contractId,
      periodNumber,
      obligationKey: byId.get(str(r.obligation_id)) ?? '',
      paragraphs: str(r.final_text).split('\n\n').filter(Boolean),
      status: r.status as Draft['status'],
      sourceNoteIds: (r.source_note_ids ?? []) as string[],
    }));
  }

  async saveDraft(d: Draft): Promise<void> {
    const [periodId, { byKey }] = await Promise.all([
      this.periodId(d.contractId, d.periodNumber),
      this.obligationIds(d.contractId),
    ]);
    const obligationId = byKey.get(d.obligationKey);
    if (!obligationId) throw new Error(`saveDraft: unknown obligation ${d.obligationKey}`);
    must(
      await this.sb.from('drafts').upsert(
        {
          period_id: periodId,
          obligation_id: obligationId,
          version: 1,
          final_text: d.paragraphs.join('\n\n'),
          status: d.status === 'proposed' ? 'proposed' : d.status,
          source_note_ids: d.sourceNoteIds,
          approved_at: d.status === 'approved' ? new Date().toISOString() : null,
        },
        { onConflict: 'period_id,obligation_id,version' },
      ),
      'saveDraft',
    );
  }

  // -------------------------------------------------------------------------
  // Supports and social security
  // -------------------------------------------------------------------------
  async addSupport(s: SupportFile): Promise<void> {
    const existing = must(
      await this.sb.from('supports').select('original_path').eq('id', s.id).maybeSingle(),
      'addSupport.lookup',
    ) as Row | null;
    let path = existing ? str(existing.original_path) : '';
    if (!existing) {
      path = `${s.userId}/${s.id}.${extOf(s.mime)}`;
      await this.upload('supports', path, s.data, s.mime);
    }
    must(
      await this.sb.from('supports').upsert({
        id: s.id,
        user_id: s.userId,
        code: s.code,
        filename: s.filename,
        original_path: path,
        mime_type: s.mime,
        sha256: createHash('sha256').update(s.data).digest('hex'),
        issued_on: s.issuedOn ?? null,
        created_at: s.receivedAt,
      }),
      'addSupport',
    );
  }

  async openSupportTicket(userId: string, subject: string): Promise<void> {
    // One open request per subject is enough.
    const open = must(
      await this.sb
        .from('support_tickets')
        .select('id')
        .eq('user_id', userId)
        .eq('subject', subject)
        .eq('status', 'open')
        .limit(1),
      'openSupportTicket.lookup',
    ) as Row[];
    if (open.length) return;
    must(await this.sb.from('support_tickets').insert({ user_id: userId, subject }), 'openSupportTicket');
  }

  async acceptExpiredSupports(ids: string[]): Promise<void> {
    if (!ids.length) return;
    // 'confirmed': the contractor confirmed using it although it is older than allowed.
    must(
      await this.sb.from('supports').update({ status: 'confirmed' }).in('id', ids),
      'acceptExpiredSupports',
    );
  }

  async deleteSupports(userId: string, code: string): Promise<number> {
    const rows = must(
      await this.sb
        .from('supports')
        .select('id, original_path, normalized_path')
        .eq('user_id', userId)
        .eq('code', code),
      'deleteSupports.lookup',
    ) as Row[];
    if (!rows.length) return 0;
    const paths = rows.flatMap((r) => [r.original_path, r.normalized_path].filter(Boolean) as string[]);
    if (paths.length) await this.sb.storage.from('supports').remove(paths);
    must(
      await this.sb
        .from('supports')
        .delete()
        .in(
          'id',
          rows.map((r) => str(r.id)),
        ),
      'deleteSupports',
    );
    return rows.length;
  }

  // Writing style (ADR-046): a small JSON next to the contractor's supports; no table needed.
  private stylePath(userId: string): string {
    return `${userId}/estilo-redaccion.json`;
  }

  async saveWritingStyle(userId: string, style: WritingStyle | null): Promise<void> {
    if (!style) {
      await this.sb.storage.from('supports').remove([this.stylePath(userId)]);
      return;
    }
    await this.upload(
      'supports',
      this.stylePath(userId),
      Buffer.from(JSON.stringify(style)),
      'application/json',
    );
  }

  async getWritingStyle(userId: string): Promise<WritingStyle | null> {
    const { data, error } = await this.sb.storage.from('supports').download(this.stylePath(userId));
    if (error || !data) return null;
    try {
      return JSON.parse(await data.text()) as WritingStyle;
    } catch {
      return null;
    }
  }

  async getProfileFlags(userId: string): Promise<ProfileFlags> {
    const { data, error } = await this.sb.storage.from('supports').download(`${userId}/perfil.json`);
    if (error || !data) return {};
    try {
      const v = JSON.parse(await data.text()) as ProfileFlags;
      return typeof v.pensioner === 'boolean' ? { pensioner: v.pensioner } : {};
    } catch {
      return {};
    }
  }

  async saveProfileFlags(userId: string, flags: ProfileFlags): Promise<void> {
    await this.upload(
      'supports',
      `${userId}/perfil.json`,
      Buffer.from(JSON.stringify(flags)),
      'application/json',
    );
  }

  private goalsPath(userId: string, contractId: string, periodNumber: number): string {
    return `${userId}/metas/${contractId}-${periodNumber}.json`;
  }

  async saveGoalCounts(userId: string, contractId: string, periodNumber: number, counts: number[] | null) {
    const path = this.goalsPath(userId, contractId, periodNumber);
    if (!counts) {
      await this.sb.storage.from('supports').remove([path]);
      return;
    }
    await this.upload('supports', path, Buffer.from(JSON.stringify(counts)), 'application/json');
  }

  async getGoalCounts(userId: string, contractId: string, periodNumber: number): Promise<number[] | null> {
    const { data, error } = await this.sb.storage
      .from('supports')
      .download(this.goalsPath(userId, contractId, periodNumber));
    if (error || !data) return null;
    try {
      const v = JSON.parse(await data.text()) as unknown;
      return Array.isArray(v) ? v.map((n) => Number(n) || 0) : null;
    } catch {
      return null;
    }
  }

  async listSupports(userId: string): Promise<SupportFile[]> {
    const rows = must(
      await this.sb
        .from('supports')
        .select('*')
        .eq('user_id', userId)
        .neq('status', 'rejected')
        .order('created_at'),
      'listSupports',
    ) as Row[];
    return Promise.all(
      rows.map(async (r) => {
        const file = await this.download('supports', str(r.original_path));
        return {
          id: str(r.id),
          userId,
          code: str(r.code),
          ...(r.issued_on ? { issuedOn: str(r.issued_on) } : {}),
          data: file.data,
          mime: str(r.mime_type, file.mime),
          filename: str(r.filename, `${str(r.code)}.${extOf(str(r.mime_type))}`),
          receivedAt: str(r.created_at),
          ...(r.status === 'confirmed' ? { acceptedExpired: true } : {}),
        };
      }),
    );
  }

  async saveSocialSecurity(ss: SocialSecurity, supportId: string): Promise<void> {
    // Already saved for this file (a retried message): keep the first one.
    const saved = must(
      await this.sb.from('social_security_payments').select('id').eq('support_id', supportId).limit(1),
      'saveSocialSecurity.lookup',
    ) as Row[];
    if (saved.length) return;
    must(
      await this.sb.from('social_security_payments').insert({
        user_id: ss.userId,
        operator: ss.platform || null,
        sheet_number: ss.sheetNumber || null,
        auth_code: ss.pin || null,
        paid_on: ss.paymentDate,
        contribution_month: ss.contributionMonth,
        ibc: ss.ibc || null,
        health_entity: ss.eps || null,
        health_value: ss.epsValue,
        pension_entity: ss.afp || null,
        pension_value: ss.afpValue,
        fsp_value: ss.fspValue,
        arl_entity: ss.arl ?? null,
        arl_value: ss.arlValue,
        afc_value: ss.afcValue,
        total_value: ss.total,
        bank: ss.bank || null,
        support_id: supportId,
        confirmed_at: new Date().toISOString(),
      }),
      'saveSocialSecurity',
    );
  }

  async replaceSocialSecurity(
    userId: string,
    contributionMonth: IsoDate,
    keepSupportId: string,
  ): Promise<void> {
    must(
      await this.sb
        .from('social_security_payments')
        .update({ confirmed_at: null })
        .eq('user_id', userId)
        .eq('contribution_month', contributionMonth)
        .neq('support_id', keepSupportId),
      'replaceSocialSecurity',
    );
  }

  async getSocialSecurity(userId: string, contributionMonth: IsoDate): Promise<SocialSecurity | null> {
    // Every confirmed sheet of the month, oldest first: an adjustment adds to the original (ADR-071).
    const rows = must(
      await this.sb
        .from('social_security_payments')
        .select('*')
        .eq('user_id', userId)
        .eq('contribution_month', contributionMonth)
        .not('confirmed_at', 'is', null)
        .order('created_at', { ascending: true }),
      'getSocialSecurity',
    ) as Row[];
    return combineSocialSecurity(
      rows.map((r) => ({
        userId,
        contributionMonth,
        platform: str(r.operator),
        sheetNumber: str(r.sheet_number),
        pin: str(r.auth_code),
        bank: str(r.bank),
        paymentDate: str(r.paid_on),
        ibc: num(r.ibc),
        eps: str(r.health_entity),
        epsValue: num(r.health_value),
        afp: str(r.pension_entity),
        afpValue: num(r.pension_value),
        fspValue: num(r.fsp_value),
        afcValue: num(r.afc_value),
        ...(r.arl_entity ? { arl: str(r.arl_entity) } : {}),
        arlValue: num(r.arl_value),
        total: num(r.total_value),
        ...(r.support_id ? { supportId: str(r.support_id) } : {}),
      })),
    );
  }

  // -------------------------------------------------------------------------
  // Conversation state
  // -------------------------------------------------------------------------
  async getConversation(userId: string): Promise<ConversationState | null> {
    const r = must(
      await this.sb.from('conversations').select('*').eq('user_id', userId).maybeSingle(),
      'getConversation',
    ) as Row | null;
    return r
      ? {
          userId,
          flow: str(r.flow),
          step: str(r.step),
          context: (r.context ?? {}) as Record<string, unknown>,
          updatedAt: str(r.updated_at),
        }
      : null;
  }

  async saveConversation(state: ConversationState): Promise<void> {
    must(
      await this.sb.from('conversations').upsert({
        user_id: state.userId,
        flow: state.flow,
        step: state.step,
        context: state.context,
        updated_at: state.updatedAt,
      }),
      'saveConversation',
    );
  }
}
