import {
  addMonthsClamped,
  type IsoDate,
  type PeriodMode,
  type Repeat,
  type ReportNumberFormat,
  type ScheduledPayment,
} from '@cuentasbot/shared';

export interface Entity {
  id: string;
  name: string;
  shortName: string;
  nit: string;
  city: string;
  settings: EntitySettings;
}

export interface EntitySettings {
  defaultActivityText: string;
  certificateMaxAgeDays: number;
  backgroundCheckDate: 'report_date' | 'issue_date';
  meeting: { place: string; start: string; end: string };
  pilaContributionMonth: 'current' | 'previous';
  ibcBlocking: boolean;
  generateWithMissing: boolean;
  package: { periodFolder: string; uploadFolder: string; zipName: string };
  /**
   * Obligations without activities in the period: 'omit' leaves them out of the activity report (and
   * the review shows them as a single line); 'text' writes `emptyObligationText`.
   */
  emptyObligations: 'omit' | 'text';
  emptyObligationText: string;
  /** Values that are the same for every contractor of the entity; they win over what the AI reads. */
  contractDefaults: { supervisor: { name: string; title: string } | null };
  /**
   * Budget execution of the supervision report: 'by_count' = 100 % ÷ number of reports × current report
   * (HRNO, owner 2026-10-19); 'by_value' = paid and accrued ÷ contract value.
   */
  budgetExecution: 'by_count' | 'by_value';
  /** Fixed general obligations rated in the supervision report; empty = those of each contract. */
  supervisionDuties: string[];
  /** EBS coordinator who attends the supervision meeting of EBS contractors, by municipality. */
  ebsCoordinators: EbsCoordinator[];
}

export interface EbsCoordinator {
  /** Municipalities as written in the contract object («ABREGO», «EL CARMEN»). */
  municipalities: string[];
  name: string;
  docNumber: string;
  docIssuedIn: string;
}

export interface User {
  id: string;
  phone: string;
  fullName: string;
  docNumber: string;
  docIssuedIn: string;
  regime: 'simplificado' | 'comun';
  bankName: string;
  accountType: 'ahorros' | 'corriente';
  accountNumber: string;
  hasArl: boolean;
  remindersOptOut: boolean;
}

export interface Obligation {
  /** Stable key within the contract, e.g. "specific-3". */
  key: string;
  number: number;
  kind: 'specific' | 'general';
  text: string;
}

export interface Contract {
  id: string;
  userId: string;
  entityId: string;
  number: string;
  fullNumber: string;
  year: string;
  secopId: string;
  object: string;
  /** Short label for buttons ("0001 Salud Pública"). */
  shortLabel: string;
  processName: string;
  profile?: string;
  startDate: IsoDate;
  endDate: IsoDate;
  termText: string;
  totalValue: number;
  monthlyValue: number;
  paymentsCount: number;
  reportNumberFormat: ReportNumberFormat;
  /**
   * Whether this contract's accounts need the certificado de cumplimiento issued by a dependency or
   * coordinator (it states how much to pay). Not the supervisor's own approval, which is never asked.
   */
  requiresCertification?: boolean;
  periodMode: PeriodMode;
  supervisor: { name: string; title: string };
  obligations: Obligation[];
  contractorDuties: string[];
  schedule?: ScheduledPayment[];
  goals?: ContractGoal[];
  /** Supports only this contract asks for (labels), besides the entity checklist. */
  extraSupports?: string[];
}

export type PeriodStatus =
  | 'scheduled'
  | 'collecting'
  | 'ready_to_draft'
  | 'draft_review'
  | 'approved'
  | 'generating'
  | 'delivered'
  | 'blocked_payment';

export interface Period {
  contractId: string;
  number: number;
  from: IsoDate;
  to: IsoDate;
  amount: number;
  amountSource: 'schedule' | 'certificate' | 'contractor' | 'computed';
  executionPct: number;
  status: PeriodStatus;
  reportDate?: IsoDate;
}

export interface Note {
  id: string;
  userId: string;
  contractId: string;
  date: IsoDate;
  text: string;
  obligationKey?: string;
  /** Other obligations the same activity also supports (the contractor can mark several). */
  alsoKeys?: string[];
  confidence?: number;
  evidenceIds: string[];
  createdAt: string;
}

/** True when the note counts for the obligation (main or additional). */
/** Month of contributions (first day) whose PILA backs a report ending on `periodTo`. */
export function pilaMonthFor(
  settings: Pick<EntitySettings, 'pilaContributionMonth'>,
  periodTo: IsoDate,
): IsoDate {
  const monthStart = `${periodTo.slice(0, 8)}01`;
  return settings.pilaContributionMonth === 'previous' ? addMonthsClamped(monthStart, -1) : monthStart;
}

/**
 * Every PILA a report needs: one per calendar month the period touches (a period from 12 Jul to 11 Aug needs
 * July and August), shifted like pilaMonthFor. Oldest first.
 */
export function pilaMonthsFor(
  settings: Pick<EntitySettings, 'pilaContributionMonth'>,
  periodFrom: IsoDate,
  periodTo: IsoDate,
): IsoDate[] {
  const first = pilaMonthFor(settings, periodFrom);
  const last = pilaMonthFor(settings, periodTo);
  return first === last ? [last] : [first, last];
}

export function noteSupports(note: Note, key: string): boolean {
  return note.obligationKey === key || (note.alsoKeys ?? []).includes(key);
}

export interface Evidence {
  id: string;
  userId: string;
  data: Buffer;
  mime: string;
}

export interface Draft {
  contractId: string;
  periodNumber: number;
  obligationKey: string;
  paragraphs: string[];
  status: 'proposed' | 'approved' | 'needs_input' | 'not_applicable' | 'default';
  sourceNoteIds: string[];
}

export interface SupportFile {
  id: string;
  userId: string;
  code: string;
  issuedOn?: IsoDate;
  data: Buffer;
  mime: string;
  filename: string;
  receivedAt: string;
  /** Expired (older than allowed) but the contractor chose to generate with it anyway. */
  acceptedExpired?: boolean;
}

/** One document found inside an uploaded PDF (a PDF can bundle several certificates). */
export interface SupportSegment {
  /** Support type code from the entity checklist; null when the pages are not a known support. */
  code: string | null;
  fromPage: number;
  toPage: number;
  /** Issue / query date printed on the document. */
  issuedOn: IsoDate | null;
  /** Short note for the contractor (e.g. "sin antecedentes", "periodo septiembre 2026"). */
  note: string | null;
  /** Compliance certificate only: the value it certifies for payment, in pesos. */
  amount?: number | null;
}

export interface SocialSecurity {
  userId: string;
  /** First day of the contribution month. */
  contributionMonth: IsoDate;
  platform: string;
  sheetNumber: string;
  pin: string;
  bank: string;
  paymentDate: IsoDate;
  ibc: number;
  eps: string;
  epsValue: number;
  afp: string;
  afpValue: number;
  fspValue: number;
  afcValue: number;
  arl?: string;
  arlValue: number;
  total: number;
  /** The PILA file it was read from (it goes into the package, ADR-069). */
  supportId?: string;
  /** Every PILA file summed into this month (an adjustment sheet adds to the original, ADR-071). */
  supportIds?: string[];
}

/**
 * The PILA of one month from every sheet sent for it, oldest first (ADR-071): an adjustment sheet adds its
 * values to the original one. The same sheet number sent twice counts once (the latest copy).
 */
export function combineSocialSecurity(list: SocialSecurity[]): SocialSecurity | null {
  if (!list.length) return null;
  const bySheet = new Map<string, SocialSecurity>();
  list.forEach((x, i) => {
    bySheet.set(x.sheetNumber.trim() || `#${i}`, x);
  });
  const sheets = [...bySheet.values()];
  const last = sheets.at(-1)!;
  if (sheets.length === 1) return { ...last, supportIds: last.supportId ? [last.supportId] : [] };
  const sum = (k: 'ibc' | 'epsValue' | 'afpValue' | 'fspValue' | 'afcValue' | 'arlValue' | 'total') =>
    sheets.reduce((a, x) => a + (x[k] || 0), 0);
  const join = (k: 'sheetNumber' | 'pin') =>
    [...new Set(sheets.map((x) => x[k]).filter(Boolean))].join(' / ');
  return {
    ...last,
    // The IBC is the base of the month, not an amount paid: the highest one, not the sum.
    ibc: Math.max(...sheets.map((x) => x.ibc || 0)),
    epsValue: sum('epsValue'),
    afpValue: sum('afpValue'),
    fspValue: sum('fspValue'),
    afcValue: sum('afcValue'),
    arlValue: sum('arlValue'),
    total: sum('total'),
    sheetNumber: join('sheetNumber'),
    pin: join('pin'),
    platform: sheets.find((x) => x.platform)?.platform ?? last.platform,
    eps: sheets.find((x) => x.eps)?.eps ?? last.eps,
    afp: sheets.find((x) => x.afp)?.afp ?? last.afp,
    ...(sheets.find((x) => x.arl)?.arl ? { arl: sheets.find((x) => x.arl)!.arl } : {}),
    supportIds: sheets.flatMap((x) => (x.supportId ? [x.supportId] : [])),
  };
}

export interface PriorPaymentRecord {
  contractId: string;
  voucher: string;
  amount: number;
  periodNumber: number;
}

export interface ConversationState {
  userId: string;
  flow: string;
  step: string;
  context: Record<string, unknown>;
  updatedAt: string;
}

export interface SupportType {
  code: string;
  label: string;
  required: boolean;
  frequency: 'every_period' | 'once' | 'at_start';
  maxAgeDays?: number;
  bundle?: 'ANTECEDENTES' | 'AFILIACIONES';
  bundleOrder?: number;
  officialUrl?: string;
  instructions?: string;
  /** Contract profiles this applies to; undefined = all. */
  profiles?: string[];
  /** Documents the entity issues after the supervisor signs (e.g. DSE) don't block generation. */
  stage?: 'before_generation' | 'after_signature';
}

/** What the AI reads from the SECOP contract + clauses PDFs during setup (plan v5 §2.1). */
export interface ContractExtraction {
  secopId: string | null;
  /** Short number as used in the formats ("0330"). */
  number: string;
  /** As written in SECOP ("CPS-0330-2026"). */
  fullNumber: string;
  object: string;
  entity: { name: string; nit: string | null };
  contractor: {
    fullName: string;
    docNumber: string;
    docIssuedIn: string | null;
    bankName: string | null;
    accountType: 'ahorros' | 'corriente' | null;
    accountNumber: string | null;
  };
  totalValue: number;
  monthlyValue: number | null;
  paymentsCount: number | null;
  termText: string;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  processArea: string | null;
  supervisor: { name: string; title: string } | null;
  /** Literal text, in the clauses' order. */
  obligations: { kind: 'specific' | 'general'; number: number; text: string }[];
  schedule: ScheduledPayment[];
  /** Monthly quantitative goals of the clauses' tables (ADR-051); missing in older extractions. */
  goals?: ContractGoal[];
  /**
   * Documents the payment clause asks for that the entity checklist does not have (ADR-051), e.g.
   * «Certificado de ejecución por el Supervisor del Municipio». Asked for like the entity's supports.
   */
  extraDocuments?: string[];
  /** Anything the AI could not confirm, in Colombian Spanish, for the summary. */
  warnings: string[];
}

/**
 * A monthly goal of a specific obligation, from the clauses' tables («Seguimiento: 80 por mes», «Polio
 * inyectable 1ra dosis: meta 9»). The contractor confirms them at setup and says how many they did at the
 * close of each account; the counts go into both reports as they are (ADR-051).
 */
export interface ContractGoal {
  /** Number of the specific obligation the goal belongs to. */
  obligation: number;
  label: string;
  /** Goal for month 1, 2… of the contract (report 1 = month 1); one value = the same every month. */
  monthly: number[];
}

/** Facts asked once and kept (no column of their own): undefined = not asked yet. */
export interface ProfileFlags {
  /** Pensioners do not contribute to pension: their PILA has no pension and no AFP certificate is asked. */
  pensioner?: boolean;
}

/** Goal of one account, with what the contractor did (null until asked). */
export interface PeriodGoal extends ContractGoal {
  index: number;
  target: number;
  done: number | null;
}

/** Programa de Aliados (ADR-032): the first contractor of a new institution and their referrals. */
export interface AllyStatus {
  code: string;
  level: number;
  premium: boolean;
  referrals: number;
  freeReports: number;
  /** Levels reached that the Aliado has not been told about yet. */
  newLevels: number[];
}

export type ReferralResult = 'ok' | 'invalid' | 'own' | 'already' | 'late';

/** A row of the entity contract registry (public SECOP II data, plan v5 §7). */
export interface RegistryEntry {
  startDate: IsoDate | null;
  termDays: number | null;
  initialValue: number | null;
}

/**
 * How the contractor writes, read from a report they made before (ADR-046). Pascal imitates it when
 * drafting; the facts always come from the period's notes.
 */
export interface WritingStyle {
  /** The support file it was read from. */
  supportId: string;
  /** What the document is, as read: «Informe de actividades de septiembre de 2026, CPS-0330-2026». */
  summary: string;
  /** Tone, person, tense, length and structure of the activity paragraphs (Spanish). */
  guide: string;
  /** Up to 3 activity paragraphs copied from the report, as samples of style only. */
  examples: string[];
}

/** What the AI read in a document sent as «informe anterior». */
export interface PreviousReportReading {
  isActivityReport: boolean;
  summary: string;
  guide: string;
  examples: string[];
}

/** What a bank certificate says (or what the contractor wrote). Unknowns are null. */
export interface BankReading {
  isBankCertificate: boolean;
  /** What the document is, in a few words («Certificación bancaria de Bancolombia»). */
  summary: string;
  bankName: string | null;
  accountType: 'ahorros' | 'corriente' | null;
  /** Digits only. */
  accountNumber: string | null;
  holderName: string | null;
  /** Holder's ID number, digits only. */
  holderDoc: string | null;
}

export interface DocumentInput {
  label: string;
  data: Buffer;
  mime: string;
}

export interface NewContract {
  userId: string;
  entityId: string;
  extraction: ContractExtraction;
  startDate: IsoDate;
  endDate: IsoDate;
  periodMode: PeriodMode;
  requiresCertification: boolean;
  shortLabel: string;
}

// ---------------------------------------------------------------------------
// Billing (ADR-034)
// ---------------------------------------------------------------------------
export interface BillingSettings {
  /** 'pilot': nothing is charged. 'live': configuration and reports are paid before delivery. */
  mode: 'pilot' | 'live';
  prices: { setup: number; report: number };
  /** Account that receives bank transfers (ADR-055); without it Pascal does not offer them. */
  transfer?: TransferAccount | null;
}

export interface TransferAccount {
  bank: string;
  accountType: 'ahorros' | 'corriente';
  accountNumber: string;
  holder: string;
  holderDoc: string;
}

export type ChargeStatus = 'pending' | 'paid' | 'free' | 'pilot' | 'cancelled';
export type ChargeMethod = 'wompi' | 'cash_code' | 'free_grant' | 'pilot' | 'transfer' | 'hey_pascal';

// ---------------------------------------------------------------------------
// Hey Pascal (ADR-075): one subscription for the Wallet and Daily skills
// ---------------------------------------------------------------------------
export interface HeySettings {
  /** Off: Pascal behaves exactly as CuentaFacil did before Hey Pascal. */
  enabled: boolean;
}

// ---------------------------------------------------------------------------
// Pascal Daily (ADR-092)
// ---------------------------------------------------------------------------
export interface DailyItem {
  id: string;
  userId: string;
  kind: 'event' | 'task';
  title: string;
  list: string | null;
  /** First (or only) day; null: a task without a date. */
  onDate: IsoDate | null;
  /** «HH:MM» in Bogotá. */
  atTime: string | null;
  place: string | null;
  /** RRULE (packages/shared/src/rrule.ts). */
  repeat: string | null;
  /** Days of a repeated item already done or cancelled. */
  closed: IsoDate[];
  /** Minutes before the time; null: no exact reminder. */
  remindBefore: number | null;
  /** Next exact reminder (instant). */
  remindAt: string | null;
  status: 'open' | 'done' | 'cancelled';
}

/** Something to write down, as the person said it. */
export interface AgendaItem {
  kind: 'event' | 'task';
  title: string;
  list: string | null;
  date: IsoDate | null;
  time: string | null;
  place: string | null;
  repeat: Repeat | null;
  /** Minutes before; null when they do not say. */
  remind: number | null;
  /** They asked to be reminded («recuérdame…»). */
  wantsReminder: boolean;
}

/** What a document says and asks for, read for the agenda (ADR-095). */
export interface DocumentReading {
  /** «Oficio», «Citación»…, with its number. */
  title: string;
  from: string | null;
  summary: string[];
  /** Answer to something specific the person asked about it. */
  answer: string | null;
  requests: {
    kind: 'event' | 'task';
    title: string;
    date: IsoDate | null;
    time: string | null;
    place: string | null;
    /** A term instead of a date: «10 días hábiles». */
    term: { days: number; business: boolean; from: IsoDate | null } | null;
  }[];
  /** The person asked to write the requests down. */
  save: boolean;
}
export type DocumentProblem = 'locked' | 'too_long' | 'unsupported' | 'unreadable' | 'quota';

/** A recorded meeting (ADR-099). */
export interface Meeting {
  id: string;
  userId: string;
  /** waiting: for the consent; queued: being transcribed; draft: for the person to approve. */
  status: 'waiting' | 'queued' | 'draft' | 'approved' | 'failed';
  /** Length in minutes, rounded up: what it uses of the monthly quota. */
  minutesLong: number;
  recordedOn: IsoDate;
  mime: string;
  transcript: string | null;
  minutes: MeetingMinutes | null;
  /** Its commitments are already in the tasks. */
  tasked?: boolean;
}

export interface MeetingMinutes {
  title: string;
  /** Null: the day it was recorded. */
  date: IsoDate | null;
  place: string | null;
  attendees: string[];
  /** Two or three sentences. */
  summary: string;
  topics: { title: string; points: string[] }[];
  decisions: string[];
  commitments: { what: string; who: string | null; date: IsoDate | null; time: string | null }[];
  /** What could not be heard or understood. */
  doubts: string[];
  /** What the person's own model asks for besides; null: nobody said it (ADR-100). */
  extra?: { key: string; label: string; value: string | null }[];
}

/** Where each part of the minutes goes in a person's Word model (ADR-100; packages/docgen fills it). */
export interface MinutesMap {
  fields: { key: string; label: string }[];
  edits: { block: number; text: string | null }[];
  repeats: {
    from: number;
    to: number;
    rows: boolean;
    each: 'attendees' | 'topics' | 'decisions' | 'commitments' | 'doubts';
  }[];
}
export interface MinutesModel {
  id: string;
  userId: string;
  /** False: the person is still trying it. */
  active: boolean;
  filename: string;
  map: MinutesMap;
}
export type MinutesPart = 'attendees' | 'content' | 'decisions' | 'commitments';

/** What a Daily message asks. `target` holds numbers (from 1) of the known items. */
export interface AgendaExtraction {
  items: AgendaItem[];
  update: {
    target: number[];
    action: 'done' | 'remove' | 'change';
    title: string | null;
    date: IsoDate | null;
    time: string | null;
    place: string | null;
    list: string | null;
    repeat: Repeat | null;
    remind: number | null;
    noReminder: boolean;
    /** Of a repeated item, only one day. */
    once: boolean;
  } | null;
  question:
    | { kind: 'agenda'; from: IsoDate | null; to: IsoDate | null }
    | { kind: 'tasks'; list: string | null }
    | { kind: 'find'; target: number[] }
    | null;
  /** Minutes of a meeting (ADR-099), or giving a task to someone else, which does not exist yet. */
  later: 'minutes' | 'delegate' | null;
}

// ---------------------------------------------------------------------------
// Pascal Wallet (ADR-077)
// ---------------------------------------------------------------------------
export type WalletKind =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'loan_given'
  | 'loan_received'
  | 'repayment_in'
  | 'repayment_out';

export interface WalletAccount {
  id: string;
  name: string;
  kind: 'cash' | 'bank' | 'wallet' | 'credit_card' | 'pocket';
  isDefault: boolean;
}

export interface WalletCategory {
  id: string;
  kind: 'expense' | 'income';
  name: string;
  icon: string;
}

export interface WalletTx {
  id: string;
  userId: string;
  kind: WalletKind;
  amount: number;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  counterpartyId: string | null;
  description: string;
  occurredOn: IsoDate;
  source: 'voice' | 'text' | 'receipt' | 'statement' | 'portal';
  deletedAt?: string | null;
  /** The recurring payment this movement pays, and which of its due dates (ADR-081). */
  recurringId?: string | null;
  recurringDue?: IsoDate | null;
}

/** Spending limit of a category, or of everything when `categoryId` is null (ADR-081). */
export interface WalletBudget {
  categoryId: string | null;
  amount: number;
}

/** What a photo of a receipt or invoice says (ADR-084). */
export interface ReceiptReading {
  kind: 'expense' | 'income';
  /** Total paid, whole COP; null when it cannot be read. */
  amount: number | null;
  /** 2-5 words: «mercado en Éxito». */
  description: string;
  merchant: string | null;
  nit: string | null;
  number: string | null;
  date: IsoDate | null;
  account: string | null;
  category: string | null;
  /** Code of the electronic invoice, only from its QR or its XML. */
  cufe: string | null;
  /** Read from the XML of the invoice (ADR-085), not from a photo. */
  xml?: boolean;
  /** VAT included in the amount, only from the XML. */
  vat?: number;
}

/** An electronic invoice read from its XML or ZIP (ADR-085). */
export interface InvoiceReading {
  reading: ReceiptReading;
  /** A credit note gives money back: it is not an expense. */
  creditNote: boolean;
  /** Not COP: the amount is null. */
  currency: string;
  /** Sold on credit: when it has to be paid. */
  dueDate: IsoDate | null;
  data: Buffer;
  mime: string;
}

/** One line of a bank or card statement (ADR-089). */
export interface StatementRow {
  date: IsoDate;
  /** Clean and short: «Terpel», «cuota de manejo». */
  description: string;
  /** Whole COP; for a purchase in installments, its full value. */
  amount: number;
  /** The money enters the account (or lowers what is owed on the card). */
  in: boolean;
  /** Only `normal` is spending or income; the others move the person's own money. */
  type: 'normal' | 'card_payment' | 'cash_withdrawal' | 'own_transfer';
  category: string | null;
}

export interface StatementReading {
  bank: string | null;
  card: boolean;
  last4: string | null;
  from: IsoDate | null;
  to: IsoDate | null;
  /** The person's account it belongs to, if it is one of theirs. */
  account: string | null;
  /** Name for the account when it is new. */
  name: string;
  /** What is missing for the rows to add up to the balances it prints; null when it cannot be checked. */
  difference: number | null;
  rows: StatementRow[];
  /** Rows in another currency, and rows whose value could not be confirmed: not recorded. */
  foreign: number;
  unread: number;
}

/** Why a file cannot be read as a statement: a password Pascal does not know, or an old Excel. */
export type StatementProblem = 'locked' | 'old_excel' | 'too_long';

export interface WalletStatement {
  id: string;
  userId: string;
  sha256: string;
  accountId: string | null;
  status: 'pending' | 'done' | 'discarded' | 'undone';
  reading: StatementReading;
  result: {
    /** Movements it created. */
    txIds?: string[];
    /** Rows equal to something recorded in another account, still to be answered. */
    doubts?: { row: number; txId: string }[];
  };
}

export interface WalletReceipt {
  id: string;
  userId: string;
  txId: string;
  sha256: string;
  mime: string;
  reading: ReceiptReading;
}

/** A savings goal and what is set aside for it (ADR-082). */
export interface WalletGoal {
  id: string;
  name: string;
  target: number;
  targetDate: IsoDate | null;
  saved: number;
  /** Day of the month to remind them to save (ADR-083); null: do not remind. */
  remindDay: number | null;
}

/** A recurring payment with its next due date not paid yet (ADR-081). */
export interface WalletRecurring {
  id: string;
  name: string;
  /** Null: it changes every time. */
  amount: number | null;
  categoryId: string | null;
  accountId: string | null;
  everyMonths: number;
  nextDue: IsoDate;
  /** Installment of a debt with this person or bank (ADR-093): paying it lowers the debt. */
  counterpartyId?: string | null;
}

export interface WalletBalance {
  accountId: string;
  name: string;
  kind: WalletAccount['kind'];
  balance: number;
}

/** A debt told as it is, without money moving now (ADR-093). `amount` is the change of what is owed. */
export interface WalletDebt {
  id: string;
  counterpartyId: string;
  side: 'i_owe' | 'owed_to_me';
  amount: number;
  onDate: IsoDate;
}

export interface WalletLoan {
  counterpartyId: string;
  name: string;
  owedToMe: number;
  iOwe: number;
}

export interface WalletTotals {
  income: number;
  expense: number;
  byCategory: {
    categoryId: string | null;
    name: string;
    icon: string;
    kind: 'expense' | 'income';
    amount: number;
  }[];
}

/** Prices of the Hey Pascal subscription (COP, VAT included): same as hey_plans and the terms 2.0. */
export const HEY_PRICES = { month: 19_900, year: 199_000, recording_pack: 4_900 } as const;

export interface HeyPayment {
  id: string;
  userId: string;
  product: 'month' | 'year' | 'recording_pack';
  amount: number;
  status: 'pending' | 'paid' | 'cancelled';
  reference: string;
}

export interface HeyState {
  status: 'none' | 'trial' | 'active' | 'expired';
  /** A paid subscription is active now (the trial does not count). */
  paid: boolean;
  /** End of the trial or of the paid time; null when neither is running. */
  endsAt: string | null;
  /** The person already used their one trial. */
  trialUsed: boolean;
}

export interface Charge {
  id: string;
  userId: string;
  product: 'setup' | 'report';
  contractId: string;
  periodNumber: number | null;
  coversSetup: boolean;
  amount: number;
  status: ChargeStatus;
  method: ChargeMethod | null;
  /** Reference sent to the payment provider. */
  reference: string;
  /** Who asked for it when a gestor works for the contractor (ADR-042): receives the documents. */
  requestedBy?: string | null;
  /** Transfer receipt sent by the contractor, waiting for the owner to confirm it in the panel (ADR-055). */
  transfer?: { supportId: string; sentAt: string } | null;
}

/**
 * A gestor (one WhatsApp number) preparing the accounts of another person (ADR-042). The person
 * authorizes it from their own WhatsApp; until then the delegation is pending.
 */
export interface Delegation {
  id: string;
  managerId: string;
  /** Null until the person accepts (they may not be registered yet). */
  personId: string | null;
  personName: string;
  personPhone: string;
  status: 'pending' | 'active' | 'declined' | 'revoked';
}

export type CashCodeResult =
  | { ok: true }
  | { ok: false; reason: 'not_found' | 'other_user' | 'used' | 'expired' | 'wrong_amount' };
