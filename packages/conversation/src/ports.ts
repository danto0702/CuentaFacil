import type { ExportFormat, IsoDate, WalletExport } from '@cuentasbot/shared';
import type {
  AgendaExtraction,
  AgendaItem,
  AllyStatus,
  BankReading,
  BillingSettings,
  CashCodeResult,
  Charge,
  ChargeMethod,
  Contract,
  ContractExtraction,
  ConversationState,
  DailyItem,
  Delegation,
  DocumentInput,
  DocumentProblem,
  DocumentReading,
  Draft,
  Entity,
  Evidence,
  HeyPayment,
  HeySettings,
  HeyState,
  InvoiceReading,
  Meeting,
  MeetingMinutes,
  MinutesMap,
  MinutesModel,
  MinutesPart,
  NewContract,
  Note,
  Obligation,
  Period,
  PreviousReportReading,
  PriorPaymentRecord,
  ProfileFlags,
  ReceiptReading,
  ReferralResult,
  RegistryEntry,
  SocialSecurity,
  StatementProblem,
  StatementReading,
  SupportFile,
  SupportSegment,
  SupportType,
  User,
  WalletAccount,
  WalletBalance,
  WalletBudget,
  WalletCategory,
  WalletDebt,
  WalletGoal,
  WalletKind,
  WalletLoan,
  WalletReceipt,
  WalletRecurring,
  WalletStatement,
  WalletTotals,
  WalletTx,
  WritingStyle,
} from './domain.js';

// ---------------------------------------------------------------------------
// Messages (shaped after WhatsApp Cloud API limits)
// ---------------------------------------------------------------------------
export interface Button {
  id: string;
  /** ≤ 20 characters. */
  title: string;
}
export interface ListRow {
  id: string;
  /** ≤ 24 characters. */
  title: string;
  /** ≤ 72 characters. */
  description?: string;
}

export type Outgoing =
  | { type: 'text'; text: string }
  | { type: 'buttons'; text: string; buttons: Button[] }
  | { type: 'list'; text: string; button: string; rows: ListRow[] }
  /** Interactive call-to-action button that opens a URL (WhatsApp "cta_url"); button ≤ 20 characters. */
  | { type: 'cta_url'; text: string; button: string; url: string }
  | { type: 'document'; filename: string; mime: string; data: Buffer; caption?: string };

export interface Inbound {
  id: string;
  from: string;
  at: Date;
  kind: 'text' | 'reply' | 'image' | 'document' | 'audio';
  text?: string;
  /** id of the pressed button or list row. */
  replyId?: string;
  media?: { data: Buffer; mime: string; filename?: string };
  /** The text came from a voice note Pascal transcribed. */
  fromVoice?: boolean;
  /** «Es una nota de voz»: a long audio that is not a meeting (ADR-099). */
  voiceNote?: boolean;
}

// ---------------------------------------------------------------------------
// Ports
// ---------------------------------------------------------------------------
export interface Clock {
  /** Today in America/Bogota. */
  today(): IsoDate;
  now(): Date;
}

export interface ClassifyResult {
  obligationKey: string | null;
  confidence: number;
}

export type DraftResult = { status: 'ok'; paragraphs: string[] } | { status: 'needs_input'; reason: string };

/** What a short free-text message asks for (checked before saving it as an activity). */
export type MessageIntentKind =
  | 'activity'
  | 'redo'
  | 'reset'
  | 'open_report'
  | 'draft'
  | 'generate'
  | 'status'
  | 'guide'
  | 'contracts'
  | 'add_contract'
  | 'my_data'
  | 'signature'
  | 'undo_note'
  | 'move_note'
  | 'note_request'
  | 'payments'
  | 'support'
  | 'help'
  | 'menu'
  | 'unclear';

/** What a free-text message means: a work activity to record, or a request to Pascal (ADR-037). */
export interface MessageIntent {
  intent: MessageIntentKind;
  /** 1..12 when the message names a month. */
  month: number | null;
  /** When unclear: the most likely meaning, offered as a button. */
  guess: MessageIntentKind | null;
  /** When unclear: a short question back to the contractor, in Colombian Spanish (tuteo). */
  question: string | null;
  /** For an activity: the day it happened when the message says or implies it ("el lunes pasado"). */
  date: IsoDate | null;
}

/** One money movement read from a message (Pascal Wallet, ADR-077). Names are as the person said them. */
export interface MoneyItem {
  kind: WalletKind;
  /** Whole COP; null when the message gives no amount. */
  amount: number | null;
  account: string | null;
  toAccount: string | null;
  category: string | null;
  counterparty: string | null;
  /** Short description in the person's words («helado», «pago del trabajo»). */
  description: string;
  date: IsoDate | null;
}

/** What a message corrects or completes of the last movements (ADR-088); null fields stay as they were. */
export interface MoneyUpdate {
  /** Numbers of the recent lines it is about (from 1); empty: the last one; 0: one that is not there. */
  target: number[];
  remove: boolean;
  kind: WalletKind | null;
  amount: number | null;
  account: string | null;
  toAccount: string | null;
  category: string | null;
  counterparty: string | null;
  description: string | null;
  date: IsoDate | null;
}

/** What Wallet remembers between messages (ADR-088), in the conversation context. */
export interface WalletMemory {
  at: string;
  /** Last movements recorded, newest first. */
  txs: string[];
  /** Those whose account the person has not said: it was supposed. */
  unknown: string[];
  /** Movements waiting for something they cannot be recorded without. */
  drafts: { item: MoneyItem; missing: string; original: string; voice: boolean }[];
  /** The message being recorded, and what it left in Wallet and Daily, to move it (ADR-104). */
  saying?: string;
  made?: { undo: string; text: string }[];
  /** Statement waiting for «sí» or «no» (ADR-089). */
  statement?: string;
  /** A debt waiting for its amount (ADR-093). */
  debt?: DebtItem;
  /** Agenda items just mentioned, newest first; `asked`: Pascal asked when the first one is (ADR-092). */
  daily?: { ids: string[]; asked: boolean };
  /** What the last message left, only for the next one (ADR-113): a question asked, things just removed
   * from the agenda, or a reminder that still has no title («recuérdame mañana»). */
  last?: {
    question?: { place: 'wallet' | 'daily'; text: string };
    removed?: string[];
    untitled?: string;
    agenda?: boolean;
    /** «¿Borro todo esto?» was the last thing said: a plain «sí» answers it. */
    confirm?: 'bulk' | 'clear';
  };
  /** Movements waiting for «sí, borrarlos». */
  bulk?: string[];
  /** Agenda items waiting for «sí, quitarlas». */
  clear?: string[];
  /** A document to read (ADR-095): what they asked before sending it, or what it asked for. */
  doc?: { ask?: string; at: string; items?: AgendaItem[] };
  /** They are about to send a recording, or (`fix`) the correction of its minutes (ADR-099). */
  meeting?: { at: string; fix?: string; model?: 'file' | 'change' };
}

/** What somebody owes, as the person says it (ADR-093). */
export interface DebtItem {
  /** The other person, the bank, or the credit card. */
  name: string;
  /** Null when they do not say it; 0: nothing any more. */
  amount: number | null;
  /** The person owes it; false: they owe it to the person. */
  mine: boolean;
  /** On top of what was there; false: they say it is the total («en total», «ya va en 300 mil»). */
  adds: boolean;
  /** They say «más», «otros»: also for a card, whose debt is told as its balance. */
  more?: boolean;
  payment: number | null;
  /** Day of the month the installment is paid. */
  day: number | null;
}

/** What a Wallet message asks: movements to record, or a question about the money. */
export interface MoneyExtraction {
  debts?: DebtItem[];
  items: MoneyItem[];
  update?: MoneyUpdate | null;
  question: {
    kind:
      | 'balance'
      | 'loans'
      | 'spending'
      | 'income'
      | 'budgets'
      | 'bills'
      | 'goals'
      | 'report'
      | 'export'
      | 'movements';
    category: string | null;
    period: 'today' | 'yesterday' | 'week' | 'last_week' | 'month' | 'last_month' | 'year';
    /** Only for `export`; null when they do not say which. */
    format?: ExportFormat | null;
  } | null;
  /** A spending limit or a recurring payment to set up (ADR-081). */
  plan?: /** Another name for an account; `account` is null when they do not say which. */
    | { kind: 'rename'; name: string; account: string | null }
    | { kind: 'budget'; category: string | null; amount: number | null }
    | {
        kind: 'recurring';
        name: string;
        category: string | null;
        amount: number | null;
        day: number | null;
        everyMonths: number;
      }
    | { kind: 'goal'; name: string; amount: number | null; date: IsoDate | null }
    /** Monthly reminder to save; `day` null when they do not say it. */
    | { kind: 'remind'; name: string | null; day: number | null }
    /** Money set aside for a goal, or taken out of it. `name` is null when they do not say which. */
    | { kind: 'save'; name: string | null; amount: number | null; out: boolean }
    | null;
}

/** Hey Pascal skills a message can be about (ADR-075). */
export type HeySkill = 'cuentafacil' | 'wallet' | 'daily' | 'documents' | 'account' | 'out_of_scope';

/** Which skills a free-text message is about; several when one message mixes them. */
export interface RouteResult {
  skills: HeySkill[];
  confidence: number;
}

export interface InstitutionDocuments {
  /** `code` matches INSTITUTION_DOCS; null for a document the contractor wrote. */
  required: { code: string | null; label: string }[];
  models: Record<string, string>;
}

export interface AI {
  /** Any free-text message: is it a work activity or a request to the assistant (cheapest model)? */
  interpretMessage(text: string, today: IsoDate): Promise<MessageIntent>;
  /** The DIAN invoices inside an XML or ZIP file; empty when there are none (ADR-085). */
  readInvoices(
    data: Buffer,
    categories: { kind: 'expense' | 'income'; name: string }[],
  ): Promise<InvoiceReading[]>;
  /** A bank or card statement in PDF, Excel or CSV; null when the file is something else (ADR-089). */
  readStatement(
    file: { data: Buffer; mime: string; filename: string | null },
    ctx: {
      today: IsoDate;
      accounts: { name: string; card: boolean }[];
      categories: { kind: 'expense' | 'income'; name: string }[];
      /** Banks usually lock the PDF with the person's own document number. */
      docNumber: string;
    },
  ): Promise<StatementReading | StatementProblem | null>;
  /** A photo or PDF of a receipt or invoice; null when it is something else (ADR-084). */
  readReceipt(
    doc: DocumentInput,
    ctx: {
      today: IsoDate;
      accounts: string[];
      categories: { kind: 'expense' | 'income'; name: string }[];
      caption: string | null;
      /** The person also sends photos of their work: check cheaply first what it is. */
      gate: boolean;
    },
  ): Promise<ReceiptReading | null>;
  /** Pascal Wallet (ADR-077): the movements or the question in a message (cheapest model). */
  extractMoney(
    text: string,
    ctx: {
      today: IsoDate;
      accounts: string[];
      categories: { kind: 'expense' | 'income'; name: string }[];
      goals?: string[];
      /** People and banks the person has debts with. */
      debts?: string[];
      /** The last movements and what is still missing, to understand «no, fue con Nequi». */
      recent?: string[];
    },
  ): Promise<MoneyExtraction>;
  /** Hey Pascal (ADR-075): which skills a free-text message is about (cheapest model). */
  routeMessage(
    text: string,
    ctx: { contractor: boolean; recent?: string[]; agenda?: string[] },
  ): Promise<RouteResult>;
  /** Pascal Daily (ADR-092): what to write down, change or answer from the agenda (cheapest model). */
  extractAgenda(
    text: string,
    ctx: {
      today: IsoDate;
      /** «HH:MM» now in Bogotá. */
      time: string;
      lists: string[];
      /** Open items, one line each. */
      items: string[];
      /** Pascal has just asked the day or the time of the first item. */
      asked: boolean;
    },
  ): Promise<AgendaExtraction>;
  /** Reads a document for the agenda: summary, what it asks and until when (cheapest model, ADR-095). */
  readDocument(
    file: { data: Buffer; mime: string; filename: string | null },
    ctx: {
      today: IsoDate;
      request: string | null;
      docNumber: string;
      /** Counts it against the monthly quota, only when it is about to be read; false: none left. */
      take: () => Promise<boolean>;
    },
  ): Promise<DocumentReading | DocumentProblem>;
  /** Minutes of a meeting from its transcript; null when there is no meeting in it (ADR-099). */
  writeMinutes(
    transcript: string,
    ctx: { recordedOn: IsoDate; minutesLong: number; fields?: MinutesMap['fields'] },
  ): Promise<MeetingMinutes | null>;
  /** The same minutes with the change the person asks for. */
  correctMinutes(
    minutes: MeetingMinutes,
    change: string,
    ctx: { recordedOn: IsoDate; fields?: MinutesMap['fields'] },
  ): Promise<MeetingMinutes>;
  /** Where the minutes go in a person's Word model; null when it is not one (ADR-100). */
  mapMinutesModel(
    lines: string[],
    before: { map: MinutesMap; problems?: string[]; change?: string } | null,
  ): Promise<MinutesMap | null>;
  classifyNote(text: string, obligations: Obligation[]): Promise<ClassifyResult>;
  /** Must only use facts present in the notes; returns needs_input when there is nothing to say. */
  draftObligation(obligation: Obligation, notes: Note[], style?: WritingStyle | null): Promise<DraftResult>;
  /** Reads a report the contractor made before (PDF or Word): is it one, and how do they write? */
  readPreviousReport(doc: DocumentInput): Promise<PreviousReportReading>;
  /** Reads the quantities the contractor wrote for each goal («80, 100, 4…», «todas menos VPH que fueron 4»). */
  readGoalCounts(goals: { label: string; target: number }[], text: string): Promise<(number | null)[]>;
  /** Reads a bank certificate (PDF or photo): bank, account type and number, holder. */
  readBankCertificate(doc: DocumentInput): Promise<BankReading>;
  rewrite(paragraphs: string[], instruction: string, obligation: Obligation): Promise<string[]>;
  /** Reads the SECOP contract and the clauses (setup model). Never invents values: unknowns are null. */
  extractContract(docs: DocumentInput[], checklist?: string[]): Promise<ContractExtraction>;
  /** Applies the contractor's correction ("el valor mensual es 4.000.000") to an extraction. */
  correctExtraction(extraction: ContractExtraction, instruction: string): Promise<ContractExtraction>;
  /** Reads a social-security payment sheet (PILA): operator, entities, values, PIN… Null if unreadable. */
  extractSocialSecurity(doc: DocumentInput): Promise<Omit<SocialSecurity, 'userId'> | null>;
  /** Identifies the supports inside a PDF (one or several, with their pages) against the checklist. */
  classifySupports(doc: DocumentInput, types: { code: string; label: string }[]): Promise<SupportSegment[]>;
}

export interface STT {
  /** `about`: what is heard, for the vocabulary hints; a voice note when absent. */
  transcribe(audio: Buffer, mime: string, about?: 'meeting'): Promise<string>;
}

export type PortalLinkStatus = 'ok' | 'invalid' | 'expired' | 'taken';

export interface Store {
  getUserByPhone(phone: string): Promise<User | null>;
  getUser(id: string): Promise<User>;
  getEntity(id: string): Promise<Entity>;
  /** Entities configured and open to contractors, for the choice at registration. */
  listEntities(): Promise<Entity[]>;
  /**
   * Request to configure an institution that is not in the system yet ("Otra"). The first request for
   * an institution grants the contractor one free report.
   */
  createInstitutionRequest(input: {
    userId: string;
    institutionName: string;
    modelSupportId: string;
    contractSupportId: string;
    /** What the institution asks for in each cuenta de cobro, and the model of each generated document. */
    documents?: InstitutionDocuments;
  }): Promise<{ firstForInstitution: boolean; requestId: string }>;
  /** Makes the contractor an Aliado with a fresh referral code (idempotent per user). */
  createAlly(userId: string, institutionRequestId: string | null): Promise<{ code: string }>;
  allyStatus(userId: string): Promise<AllyStatus | null>;
  markAllyLevelsNotified(userId: string): Promise<void>;
  /** Links a contractor to the Aliado who referred them (only once, within 30 days of registering). */
  applyReferral(userId: string, code: string): Promise<ReferralResult>;
  /** Name of the institution the contractor asked us to configure and is still pending, if any. */
  pendingInstitutionRequest(userId: string): Promise<string | null>;
  listSupportTypes(entityId: string): Promise<SupportType[]>;
  listContracts(userId: string): Promise<Contract[]>;
  getContract(id: string): Promise<Contract>;
  updateContract(contract: Contract): Promise<void>;
  /** The label shown in buttons («0385 Coordinación EBS»): number plus the contractor's description. */
  setContractLabel(contractId: string, label: string): Promise<void>;

  listPeriods(contractId: string): Promise<Period[]>;
  savePeriods(contractId: string, periods: Period[]): Promise<void>;
  listPriorPayments(contractId: string): Promise<PriorPaymentRecord[]>;

  addNote(note: Note): Promise<void>;
  updateNote(note: Note): Promise<void>;
  getNote(id: string): Promise<Note>;
  listNotes(contractId: string, from: IsoDate, to: IsoDate): Promise<Note[]>;
  /** The contractor's most recent note, to undo it. */
  lastNote(userId: string): Promise<Note | null>;
  /** Deletes a note; its photos stay stored but unlinked. */
  deleteNote(id: string): Promise<void>;
  /** Starts a report over: deletes its notes (photos are kept, unlinked) and its draft. */
  resetPeriod(contractId: string, periodNumber: number, from: IsoDate, to: IsoDate): Promise<number>;

  addEvidence(e: Evidence): Promise<void>;
  getEvidence(id: string): Promise<Evidence>;

  listDrafts(contractId: string, periodNumber: number): Promise<Draft[]>;
  saveDraft(d: Draft): Promise<void>;

  addSupport(s: SupportFile): Promise<void>;
  listSupports(userId: string): Promise<SupportFile[]>;
  /** Deletes the user's files of a type (rows and storage), e.g. the signature on request. */
  deleteSupports(userId: string, code: string): Promise<number>;
  /** The contractor's writing style (ADR-046); null removes it. */
  saveWritingStyle(userId: string, style: WritingStyle | null): Promise<void>;
  getWritingStyle(userId: string): Promise<WritingStyle | null>;
  /** Answers about the person kept once (e.g. pensioner: their PILA has no pension contribution). */
  getProfileFlags(userId: string): Promise<ProfileFlags>;
  saveProfileFlags(userId: string, flags: ProfileFlags): Promise<void>;
  /** How many of each monthly goal the contractor did in an account (ADR-051), in the contract's goal order. */
  saveGoalCounts(
    userId: string,
    contractId: string,
    periodNumber: number,
    counts: number[] | null,
  ): Promise<void>;
  getGoalCounts(userId: string, contractId: string, periodNumber: number): Promise<number[] | null>;
  /** The contractor generates with these expired supports anyway (their responsibility). */
  acceptExpiredSupports(ids: string[]): Promise<void>;
  /** Asks a person of the team to write to the contractor (shown in the panel). */
  openSupportTicket(userId: string, subject: string): Promise<void>;
  getSocialSecurity(userId: string, contributionMonth: IsoDate): Promise<SocialSecurity | null>;
  /** Stores the data read from a PILA (confirmed), linked to its support file. */
  saveSocialSecurity(ss: SocialSecurity, supportId: string): Promise<void>;
  /** A sheet replaces the month's earlier ones (they stop counting; the files stay, ADR-071). */
  replaceSocialSecurity(userId: string, contributionMonth: IsoDate, keepSupportId: string): Promise<void>;

  // Pascal Wallet (ADR-077)
  /** Creates the cash account and the usual categories the first time (idempotent). */
  walletBootstrap(userId: string): Promise<void>;
  listWalletAccounts(userId: string): Promise<WalletAccount[]>;
  /** False when the person already has another account with that name. */
  renameWalletAccount(userId: string, id: string, name: string): Promise<boolean>;
  createWalletAccount(userId: string, name: string, kind: WalletAccount['kind']): Promise<WalletAccount>;
  listWalletCategories(userId: string): Promise<WalletCategory[]>;
  /** Name of each account, category and person by id, archived ones too. */
  walletNames(userId: string): Promise<Map<string, string>>;
  /** The person's own rule whose pattern appears in the text («Rappi → Domicilios»), if any. */
  matchCategoryRule(userId: string, text: string): Promise<string | null>;
  saveCategoryRule(userId: string, pattern: string, categoryId: string): Promise<void>;
  counterpartyId(userId: string, name: string): Promise<string>;
  /** Saves (or overwrites, same id) a movement. */
  saveWalletTx(tx: WalletTx): Promise<void>;
  getWalletTx(id: string): Promise<WalletTx | null>;
  // Mail address for invoices (ADR-086)
  walletMailCode(userId: string): Promise<string | null>;
  setWalletMailCode(userId: string, code: string): Promise<void>;
  // Receipts (ADR-084)
  /** Saves the file and joins it to its movement (the movement may change). */
  saveWalletReceipt(r: WalletReceipt, data: Buffer): Promise<void>;
  moveWalletReceipt(userId: string, id: string, txId: string): Promise<void>;
  getWalletReceipt(userId: string, id: string): Promise<WalletReceipt | null>;
  walletReceiptOf(userId: string, txId: string): Promise<WalletReceipt | null>;
  walletReceiptFile(userId: string, id: string): Promise<Buffer | null>;
  /** The same photo or the same electronic invoice, already joined to a movement that is still there. */
  /** … or a photo and a file of the same invoice: equal number and amount when one of them has no CUFE. */
  findWalletReceipt(userId: string, sha256: string, reading: ReceiptReading): Promise<WalletReceipt | null>;
  /** Movements with that kind and amount between two dates and without a receipt, newest first. */
  txsWithoutReceipt(
    userId: string,
    kind: WalletKind,
    amount: number,
    from: IsoDate,
    to: IsoDate,
  ): Promise<WalletTx[]>;
  deleteWalletReceipt(userId: string, id: string): Promise<void>;
  /** The last movements recorded, newest first: those of statements, or all the others. */
  latestWalletTxs(userId: string, limit: number, statements: boolean): Promise<WalletTx[]>;
  // Statements (ADR-089)
  saveWalletStatement(s: WalletStatement): Promise<void>;
  getWalletStatement(userId: string, id: string): Promise<WalletStatement | null>;
  /** The same file, already recorded. */
  findWalletStatement(userId: string, sha256: string): Promise<WalletStatement | null>;
  walletTxsBetween(userId: string, from: IsoDate, to: IsoDate): Promise<WalletTx[]>;
  saveWalletTxs(txs: WalletTx[]): Promise<void>;
  deleteWalletTxs(userId: string, ids: string[]): Promise<void>;
  listCategoryRules(userId: string): Promise<{ pattern: string; categoryId: string }[]>;
  /** «Deshacer»: hides the movement. */
  deleteWalletTx(id: string): Promise<void>;
  walletBalances(userId: string): Promise<WalletBalance[]>;
  walletLoans(userId: string): Promise<WalletLoan[]>;
  saveWalletDebt(userId: string, debt: WalletDebt): Promise<void>;
  deleteWalletDebt(userId: string, id: string): Promise<void>;
  /** The balance the person says the account has today. */
  setWalletBalance(userId: string, accountId: string, balance: number): Promise<void>;
  walletTotals(userId: string, from: IsoDate, to: IsoDate): Promise<WalletTotals>;
  // Limits and recurring payments (ADR-081)
  /** Day the person's month starts (1: calendar month). */
  walletStartDay(userId: string): Promise<number>;
  /** Turns the weekly or the monthly summary on or off (ADR-090). */
  setWalletReport(userId: string, kind: 'week' | 'month', on: boolean): Promise<void>;
  listWalletBudgets(userId: string): Promise<WalletBudget[]>;
  /** Sets the limit of a category (null: all expenses), replacing the one it had. */
  saveWalletBudget(userId: string, categoryId: string | null, amount: number): Promise<void>;
  /** False when there was none. */
  deleteWalletBudget(userId: string, categoryId: string | null): Promise<boolean>;
  /** Active recurring payments, the next to pay first. */
  walletUpcoming(userId: string): Promise<WalletRecurring[]>;
  /** Creates it, or updates the active one with the same name. */
  saveWalletRecurring(
    userId: string,
    r: {
      name: string;
      amount: number | null;
      categoryId: string | null;
      everyMonths: number;
      startsOn: IsoDate;
      dueDay: number;
      counterpartyId?: string | null;
    },
  ): Promise<void>;
  /** «Este mes no»; false when that due date is no longer the pending one. */
  skipWalletRecurring(userId: string, id: string, due: IsoDate): Promise<boolean>;
  stopWalletRecurring(userId: string, id: string): Promise<void>;
  // Savings goals (ADR-082)
  listWalletGoals(userId: string): Promise<WalletGoal[]>;
  /** Creates it, or updates the active one with the same name. */
  saveWalletGoal(
    userId: string,
    g: { name: string; target: number; targetDate: IsoDate | null },
  ): Promise<void>;
  /** Sets aside or takes out; what the goal has now, or null when it cannot be done. */
  moveWalletGoal(userId: string, goalId: string, moveId: string, amount: number): Promise<number | null>;
  /** Monthly reminder (ADR-083); null turns it off. */
  setWalletGoalReminder(userId: string, goalId: string, day: number | null, today: IsoDate): Promise<void>;
  undoWalletGoalMove(userId: string, moveId: string): Promise<boolean>;

  // Pascal Daily (ADR-092)
  /** Open items; single events only from `since` on. */
  listDailyItems(userId: string, since: IsoDate): Promise<DailyItem[]>;
  getDailyItem(userId: string, id: string): Promise<DailyItem | null>;
  /** Creates or replaces it. */
  saveDailyItem(item: DailyItem): Promise<void>;
  setDailySummary(userId: string, on: boolean): Promise<void>;

  // The person's own model for the minutes (ADR-100): one in use and one being tried
  getMinutesModel(userId: string, active: boolean): Promise<{ model: MinutesModel; data: Buffer } | null>;
  /** Without the file. */
  minutesMap(userId: string): Promise<MinutesModel | null>;
  /** Replaces the one with the same `active`. Without data, only its map changes. */
  saveMinutesModel(m: MinutesModel, data?: Buffer): Promise<void>;
  /** The one being tried takes the place of the one in use. */
  useMinutesModel(userId: string, id: string): Promise<void>;
  deleteMinutesModel(userId: string, active: boolean): Promise<void>;
  // Recorded meetings (ADR-099)
  addMeeting(m: Meeting, audio: Buffer): Promise<void>;
  getMeeting(userId: string, id: string): Promise<Meeting | null>;
  /** Drafts and approved minutes, newest first. */
  listMeetings(userId: string): Promise<Meeting[]>;
  saveMeeting(m: Meeting): Promise<void>;
  /** To transcribe it apart from the chat, from the first attempt. */
  queueMeeting(m: Meeting): Promise<void>;
  meetingAudio(userId: string, id: string): Promise<Buffer | null>;
  /** With its recording. */
  deleteMeeting(userId: string, id: string): Promise<void>;
  /** Uses minutes of this month's quota. */
  useRecordingQuota(
    userId: string,
    minutes: number,
  ): Promise<{ ok: boolean; quota: number; remaining: number }>;
  /** Gives back the minutes of a recording that could not be used. */
  returnRecordingQuota(userId: string, minutes: number): Promise<void>;

  // Hey Pascal (ADR-075)
  /** Whether Hey Pascal is on for this person: for everyone, or because they are in the pilot (ADR-079); null, someone not registered yet. */
  getHeySettings(userId: string | null): Promise<HeySettings>;
  getHeyState(userId: string): Promise<HeyState>;
  /** Starts the one 7-day trial; false when the person already had it. */
  startHeyTrial(userId: string): Promise<boolean>;
  /** Uses one document of this month's quota (ADR-096). */
  useDocumentQuota(userId: string): Promise<{ ok: boolean; quota: number; remaining: number }>;
  /** A pending subscription payment with a unique reference (HP-…) for the payment link. */
  openHeyPayment(userId: string, product: HeyPayment['product']): Promise<HeyPayment>;
  heyPaymentByReference(reference: string): Promise<HeyPayment | null>;
  /** Marks it paid and adds the time (or the minutes); false if it was not pending. */
  settleHeyPayment(
    reference: string,
    method: 'wompi' | 'cash_code' | 'transfer',
    providerTx?: string,
  ): Promise<boolean>;

  // Billing (ADR-034)
  getBillingSettings(): Promise<BillingSettings>;
  /** The live (not cancelled) charge for a product, contract and period; null if none. */
  findCharge(
    contractId: string,
    product: 'setup' | 'report',
    periodNumber: number | null,
  ): Promise<Charge | null>;
  getCharge(id: string): Promise<Charge>;
  /** Creates a pending charge (unique reference) or updates the amount of the pending one. */
  openCharge(input: Omit<Charge, 'id' | 'status' | 'method' | 'reference'>): Promise<Charge>;
  /** Marks a charge settled (paid, free or pilot); also settles the setup charge it covers. */
  settleCharge(
    id: string,
    status: 'paid' | 'free' | 'pilot',
    method: ChargeMethod,
    providerTx?: string,
  ): Promise<void>;
  /** Records the transfer receipt (a support) of a pending charge, or clears it (null) when rejected. */
  markTransfer(chargeId: string, transfer: { supportId: string; sentAt: string } | null): Promise<void>;
  /**
   * Links the web account that showed this code to the user (portal, ADR-061). `email` is the web
   * account's e-mail when linked.
   */
  linkPortal(userId: string, code: string): Promise<{ status: PortalLinkStatus; email?: string }>;
  /** Uses one unexpired free report of the user for this charge; false if none. */
  useFreeGrant(userId: string, chargeId: string): Promise<boolean>;
  /** Validates and uses a cash code for this charge (same user, same amount, unused, unexpired). */
  redeemCashCode(userId: string, code: string, chargeId: string): Promise<CashCodeResult>;
  /** How the delivered report was charged (counts for the Programa de Aliados only when 'paid'). */
  markPeriodCharge(
    contractId: string,
    periodNumber: number,
    charge: 'paid' | 'free' | 'pilot',
  ): Promise<void>;

  /** New contractor after consent (status onboarding). */
  createUser(phone: string): Promise<User>;
  recordConsent(input: {
    userId: string;
    phone: string;
    /** Default: privacy_policy. */
    kind?: 'privacy_policy' | 'terms';
    policyVersion: string;
    accepted: boolean;
    wamid: string;
  }): Promise<void>;
  /** Latest version of the policy or terms the user accepted; null if never. */
  acceptedVersion(userId: string, kind: 'privacy_policy' | 'terms'): Promise<string | null>;
  /** Saves identity and bank data taken from the contract (encrypted at rest). */
  saveUserProfile(user: User): Promise<void>;
  // Gestor (ADR-042)
  /** Asks a person to authorize a gestor; one live delegation per manager and phone. */
  createDelegation(input: {
    managerId: string;
    personName: string;
    personPhone: string;
  }): Promise<Delegation>;
  getDelegation(id: string): Promise<Delegation | null>;
  /** Delegations of a manager (all statuses), oldest first. */
  listDelegations(managerId: string): Promise<Delegation[]>;
  /** Pending delegations addressed to this phone. */
  pendingDelegationsFor(phone: string): Promise<Delegation[]>;
  /** The person answered: active (linked to their user) or declined. */
  answerDelegation(
    id: string,
    answer: { accepted: true; personId: string } | { accepted: false },
  ): Promise<void>;
  /** Users who manage this person (active delegations). */
  managersOf(personId: string): Promise<User[]>;
  /** Active delegations where this user is the person managed. */
  delegationsOf(personId: string): Promise<Delegation[]>;
  /** Ends an active delegation (by the person or the gestor). */
  revokeDelegation(id: string): Promise<void>;
  /** STOP / «activar recordatorios»: whether Pascal may write first (reminders). */
  setRemindersOptOut(userId: string, optOut: boolean): Promise<void>;
  /** Matches the contracting entity by NIT (digits) or name; null if the entity is not configured. */
  findEntity(nit: string | null, name: string): Promise<Entity | null>;
  /** Looks up the entity contract registry by contract code and contractor document; null if absent. */
  findRegistryEntry(entityId: string, contractCode: string, docNumber: string): Promise<RegistryEntry | null>;
  /** Creates an active contract with its obligations and payment schedule. */
  createContract(input: NewContract): Promise<Contract>;

  getConversation(userId: string): Promise<ConversationState | null>;
  saveConversation(state: ConversationState): Promise<void>;
}

export interface GeneratedFile {
  filename: string;
  mime: string;
  data: Buffer;
  /** Delivery order: main PDFs, editable DOCX, then ZIP parts. */
  group: 'pdf' | 'docx' | 'zip';
}

export interface Generator {
  generate(contractId: string, periodNumber: number): Promise<GeneratedFile[]>;
}

export interface Deps {
  store: Store;
  ai: AI;
  stt: STT;
  clock: Clock;
  generator: Generator;
  newId(): string;
  /** Minimum confidence to accept the AI's obligation suggestion without asking. */
  confidenceThreshold: number;
  /** Sends a message right away, before the turn ends (e.g. "estoy leyendo tus documentos…"). */
  progress?: (to: string, out: Outgoing) => Promise<void>;
  /** Problems Pascal works around (a voice note it could not transcribe): for the logs and alerts. */
  warn?: (event: string, data: Record<string, unknown>) => void;
  /** Domain of the addresses that receive forwarded invoices (ADR-086). Without it the feature is not offered. */
  invoiceMailDomain?: string;
  /** Movements as an Excel or PDF file (ADR-091). Without it the export is not offered. */
  walletFile?: (
    x: WalletExport,
    format: ExportFormat,
  ) => Promise<{ filename: string; mime: string; data: Buffer }>;
  /** Length of an audio; null when it cannot be opened. Without it recordings are voice notes (ADR-099). */
  recordingSeconds?: (audio: Buffer) => Promise<number | null>;
  /** The minutes in Word and PDF, or the transcript in Word. */
  meetingFiles?: (
    m: Meeting,
    kind: 'minutes' | 'transcript',
    owner: string,
    model?: { data: Buffer; map: MinutesMap },
  ) => Promise<{ filename: string; mime: string; data: Buffer }[]>;
  /** Reads a person's Word model for the minutes. Without it, only Pascal's format (ADR-100). */
  minutesModel?: {
    read(docx: Buffer): Promise<string[] | 'unreadable' | 'too_long'>;
    /** What is wrong with a map; empty: it can be used. */
    check(docx: Buffer, map: MinutesMap): Promise<string[]>;
    missing(map: MinutesMap): MinutesPart[];
  };
  /** Online payment links (Wompi). Without it only cash codes and free reports are offered. */
  payments?: { checkoutUrl(charge: Pick<Charge, 'amount' | 'reference'>, phone: string): string };
  /** Splits a PDF (pages from..to, 1-based). Without it, each support keeps the whole file. */
  extractPages?: (data: Buffer, from: number, to: number) => Promise<Buffer>;
  /**
   * Asks a person to authorize a gestor (approved WhatsApp template, ADR-042). Without it the gestor is
   * told to ask the person to write to Pascal and accept from there.
   */
  inviteDelegate?: (d: Delegation, managerName: string) => Promise<void>;
  /** Writes to another number outside the current turn (e.g. tells the gestor the person accepted). */
  notify?: (to: string, out: Outgoing[]) => Promise<void>;
}
