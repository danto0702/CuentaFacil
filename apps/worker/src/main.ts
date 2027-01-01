/**
 * Worker entry point (Railway): consumes the `inbound` queue fed by the wa-webhook Edge Function,
 * runs the conversation and replies through the WhatsApp Cloud API.
 */

import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import {
  BogotaClock,
  BRAND,
  morningMessage,
  Orchestrator,
  processMeeting,
  TRANSFER_TICKET,
} from '@cuentasbot/conversation';
import {
  checkModel,
  docxToPdf,
  extractPages,
  meetingFiles,
  missingParts,
  readModel,
  walletFile,
} from '@cuentasbot/docgen';
import { formatCOP } from '@cuentasbot/shared';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import { ChunkedSTT } from './ai/chunked-stt.js';
import { ClaudeAI } from './ai/claude-ai.js';
import { Llm } from './ai/llm.js';
import { OpenAISTT } from './ai/openai-stt.js';
import { FieldCipher } from './crypto.js';
import { runAll } from './eval/run-all.js';
import { AccountGenerator } from './generator.js';
import { checkoutUrl, diagnoseKeys, verifyEvent } from './payments/wompi.js';
import { SupabaseAlertDb, sendDailyAlert } from './runtime/alerts.js';
import { loadConfig, sttSettings } from './runtime/config.js';
import { isActive, SupabaseDailyReminders, sendDailyReminders } from './runtime/daily-reminders.js';
import { DELEGATION_TEMPLATE_TAG, onDelegationTemplateFailed } from './runtime/delegation-failed.js';
import {
  type DeliverDeps,
  deliver,
  flushHeld,
  SHOW_HELD,
  SupabaseHeldStore,
  windowOpen,
} from './runtime/held.js';
import { isHeyReference, processHeyPayment } from './runtime/hey-payments.js';
import { checkInvoiceMail, ResendMail, SupabaseMailDb } from './runtime/invoice-mail.js';
import { jsonLogger as log } from './runtime/log.js';
import { InboundPipeline, type Logger, type Messenger } from './runtime/pipeline.js';
import {
  PORTAL_WAITING,
  parsePortalRequest,
  RECOVERY_WAITING,
  recoveryMessage,
  recoveryUrl,
  runPortalTurn,
} from './runtime/portal.js';
import { Queue } from './runtime/queue.js';
import { processRegistryImports, queueRegistryUploads } from './runtime/registry-import.js';
import { parseRegistryWorkbook } from './runtime/registry-xlsx.js';
import { SupabaseReminderDb, sendSupportReminders } from './runtime/reminders.js';
import { purgeExpiredFiles } from './runtime/retention.js';
import { parseStaffMessage, STAFF_WAITING, staffOutgoing } from './runtime/staff.js';
import { SupabasePipelineDb } from './runtime/supabase-db.js';
import { turnId, withTurnIds } from './runtime/turn-ids.js';
import { claimWalletReminders, sendWalletReminders } from './runtime/wallet-reminders.js';
import { SupabaseStore } from './store/supabase-store.js';
import { StorageTemplateProvider } from './templates.js';
import { WhatsAppClient } from './whatsapp/client.js';
import { parseWebhook } from './whatsapp/parse.js';
import { TEMPLATES } from './whatsapp/wa-templates.js';

const cfg = loadConfig();
const sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

/** Logger whose errors also go to job_failures, so they show up in the panel's start page. */
const alertLog: Logger = {
  info: log.info,
  error: (event, data = {}) => {
    log.error(event, data);
    void sb
      .from('job_failures')
      .insert({ queue: 'warning', payload: { event, ...data }, error: event, attempts: 0 })
      .then(({ error }) => error && log.error('job_failures.insert_failed', { error: error.message }));
  },
};

const cipher =
  cfg.ENCRYPTION_KEY && cfg.BLIND_INDEX_KEY ? new FieldCipher(cfg.ENCRYPTION_KEY, cfg.BLIND_INDEX_KEY) : null;
if (!cipher)
  log.info('worker.no_encryption_keys', { note: 'contract onboarding disabled until keys are set' });

const store = new SupabaseStore(sb, cipher);
const clock = new BogotaClock();
const llm = new Llm(
  new Anthropic({ apiKey: cfg.ANTHROPIC_API_KEY }),
  async (u) => {
    const { error } = await sb.from('ai_usage').insert({
      purpose: u.purpose,
      prompt_version: 'v1',
      model: u.model,
      input_tokens: u.inputTokens,
      output_tokens: u.outputTokens,
      cache_read_tokens: u.cacheReadTokens,
      cache_write_tokens: u.cacheWriteTokens,
      cost_usd_micros: u.costUsdMicros,
    });
    if (error) log.error('ai_usage.insert_failed', { error: error.message });
  },
  (event, data) => alertLog.error(event, data),
);

const ai = new ClaudeAI(
  llm,
  { fast: cfg.AI_MODEL_FAST, smart: cfg.AI_MODEL_SMART, setup: cfg.AI_MODEL_SETUP },
  (doc) => docxToPdf(doc),
);

const messenger = new WhatsAppClient({
  accessToken: cfg.WA_ACCESS_TOKEN,
  phoneNumberId: cfg.WA_PHONE_NUMBER_ID,
  graphVersion: cfg.WA_GRAPH_API_VERSION,
});

const wompi =
  cfg.WOMPI_PUBLIC_KEY && cfg.WOMPI_INTEGRITY_SECRET
    ? {
        publicKey: cfg.WOMPI_PUBLIC_KEY,
        integritySecret: cfg.WOMPI_INTEGRITY_SECRET,
        // After paying, back to the WhatsApp chat.
        redirectUrl: `https://wa.me/${BRAND.whatsapp}`,
      }
    : null;

// Voice notes: OpenAI or Groq, both through the OpenAI SDK (Groq's API is compatible).
const stt = sttSettings(cfg);
// Groq takes a limited number of notes a minute: wait for its turn instead of losing the note (ADR-111).
const sttClient = new OpenAI({ apiKey: stt.apiKey, baseURL: stt.baseURL, maxRetries: 6 });
log.info('stt.provider', { provider: cfg.STT_PROVIDER, model: stt.model });

// Long recordings are cut into 10-minute pieces before transcription (ADR-074).
const listener = new ChunkedSTT(new OpenAISTT(sttClient, stt.model, stt.spare));

const orchestrator = new Orchestrator({
  store,
  ai,
  stt: listener,
  minutesModel: { read: readModel, check: checkModel, missing: missingParts },
  recordingSeconds: (audio) => listener.seconds(audio),
  meetingFiles,
  clock,
  generator: new AccountGenerator({ store, clock, templates: new StorageTemplateProvider(sb) }),
  newId: turnId,
  confidenceThreshold: cfg.AI_CONFIDENCE_THRESHOLD,
  warn: (event, data) => alertLog.error(event, data),
  // Interim "working on it" messages go out only on the first attempt, so retries don't repeat them.
  extractPages,
  walletFile,
  ...(cfg.RESEND_RECEIVING_KEY ? { invoiceMailDomain: cfg.INVOICE_MAIL_DOMAIN } : {}),
  ...(wompi ? { payments: { checkoutUrl: (charge) => checkoutUrl(wompi, charge) } } : {}),
  // Gestor (ADR-042): the authorization request goes as the approved template; it fails (and the
  // gestor is told to ask the person to write) while Meta has not approved it.
  inviteDelegate: async (d, managerName) => {
    const body = [d.personName.split(' ')[0] ?? d.personName, managerName];
    const wamid = await messenger.sendTemplate(d.personPhone, {
      name: 'autorizar_gestor',
      language: 'es',
      body,
      quickReplies: [`dlg:yes:${d.id}`, `dlg:no:${d.id}`],
    });
    await pipelineDb
      .logOutbound(d.personPhone, wamid, {
        type: 'text',
        text: `${DELEGATION_TEMPLATE_TAG} ${body.join(' · ')}`,
      })
      .catch(() => undefined);
  },
  notify: async (to, out) => {
    const user = await store.getUserByPhone(to);
    if (user) await deliver(deliverDeps, recipient(user), out, 'un mensaje sobre tus cuentas');
  },
  progress: async (to, out) => {
    if ((attemptScope.getStore() ?? 1) <= 1) await messenger.send(to, out);
  },
});

/** WhatsApp does not accept ZIP files: the package goes to Storage and the contractor gets a link. */
const ZIP_LINK_SECONDS = 7 * 24 * 3600;
const outbound: Messenger = {
  async send(to, out) {
    if (out.type !== 'document' || out.mime !== 'application/zip') return messenger.send(to, out);
    // Under the contractor's id, so the portal lists their packages (ADR-061); one level, for the retention job.
    const owner = await store.getUserByPhone(to).catch(() => null);
    const path = `packages/${owner ? `${owner.id}-` : ''}${randomUUID()}/${out.filename}`;
    const bucket = sb.storage.from('outputs');
    const up = await bucket.upload(path, out.data, { contentType: 'application/zip' });
    if (up.error) throw new Error(`zip upload: ${up.error.message}`);
    const { data, error } = await bucket.createSignedUrl(path, ZIP_LINK_SECONDS, { download: out.filename });
    if (error || !data) throw new Error(`zip link: ${error?.message}`);
    return messenger.send(to, {
      type: 'text',
      text: `📦 *${out.filename}*: el paquete completo para cargar en SECOP II. Descárgalo aquí (el enlace vence en 7 días):\n${data.signedUrl}`,
    });
  },
  downloadMedia: (id) => messenger.downloadMedia(id),
  markRead: (wamid) => messenger.markRead(wamid),
};

/** Messages Pascal sends on its own: held while the 24-hour window is closed (ADR-043). */
const deliverDeps: DeliverDeps = {
  held: new SupabaseHeldStore(sb),
  send: async (to, out) => {
    const wamid = await outbound.send(to, out);
    await pipelineDb.logOutbound(to, wamid, out).catch(() => undefined);
    return wamid;
  },
  sendTemplate: (to, t) => messenger.sendTemplate(to, t),
  log: alertLog,
  lastInbound: (phone) => pipelineDb.lastInbound(phone),
};
const recipient = (u: { id: string; phone: string; fullName: string }) => ({
  userId: u.id,
  phone: u.phone,
  name: u.fullName.split(' ')[0] || 'hola',
});

const pipeline = new InboundPipeline({
  db: new SupabasePipelineDb(sb),
  messenger: outbound,
  conversation: orchestrator,
  appSecret: cfg.WA_APP_SECRET,
  log: alertLog,
  onStatus: async (s) => {
    await onDelegationTemplateFailed(
      {
        summaryOf: async (wamid) => {
          const { data } = await sb.from('messages').select('summary').eq('wamid', wamid).maybeSingle();
          return (data as { summary: string | null } | null)?.summary ?? null;
        },
        pendingDelegationsFor: (phone) => store.pendingDelegationsFor(phone),
        notifyUser: async (userId, out) => {
          const u = await store.getUser(userId);
          await deliver(deliverDeps, recipient(u), [out], 'un aviso sobre una autorización');
        },
      },
      s,
    );
  },
  beforeTurn: async (from, replyId) => {
    const user = await store.getUserByPhone(from);
    if (!user) return false;
    const sent = await flushHeld(deliverDeps, user.id, from);
    if (replyId !== SHOW_HELD) return false;
    if (!sent)
      await deliverDeps.send(from, { type: 'text', text: 'Ya te envié todo lo que tenía pendiente. 👍' });
    return true;
  },
});

/** Logs the sending number's status and subscribes the business account to the app if needed. */
async function whatsappDiagnostic(): Promise<void> {
  try {
    log.info('whatsapp.number', { ...(await messenger.phoneNumberInfo()) });
  } catch (e) {
    log.error('whatsapp.number_failed', { error: (e as Error).message });
  }
  if (!cfg.WA_BUSINESS_ACCOUNT_ID) return;
  try {
    const subscribed = await messenger.ensureSubscribed(cfg.WA_BUSINESS_ACCOUNT_ID);
    log.info('whatsapp.subscription', { action: subscribed ? 'subscribed' : 'already_subscribed' });
  } catch (e) {
    log.error('whatsapp.subscription_failed', { error: (e as Error).message });
  }
  for (const t of TEMPLATES) {
    try {
      const r = await messenger.ensureTemplate(cfg.WA_BUSINESS_ACCOUNT_ID, t);
      log.info('whatsapp.template', { name: t.name, ...r });
    } catch (e) {
      log.error('whatsapp.template_failed', { name: t.name, error: (e as Error).message });
    }
  }
}

/** Attempt of the message being processed: several are processed at once. */
const attemptScope = new AsyncLocalStorage<number>();

const FAILURE_TEXT =
  'Lo siento, tuve un problema procesando tu último mensaje y no lo pude completar. 🙏 Por favor envíalo de nuevo en unos minutos; si sigue fallando, escribe *soporte*.';

/** Tells the sender that their message could not be processed after every retry. */
async function notifyFailure(inboxId: number): Promise<void> {
  const { data } = await sb.from('webhook_inbox').select('body').eq('id', inboxId).single();
  if (!data) return;
  const senders = new Set(parseWebhook(JSON.parse(data.body)).messages.map((m) => m.from));
  for (const to of senders) await messenger.send(to, { type: 'text', text: FAILURE_TEXT });
}

const inbound = new Queue<{ inbox_id: number; provider: string }>(sb, 'inbound');
const VISIBILITY_SECONDS = 180;
/** Queue messages read at once; their senders are served in parallel. */
const BATCH_SIZE = 10;
/** Programa de Aliados: the previous month is evaluated (idempotently) every hour. */
const ALLY_CHECK_MS = 60 * 60_000;

async function evaluateAllies(): Promise<void> {
  const today = clock.today(); // Bogotá
  const [y, m] = today.split('-').map(Number) as [number, number];
  const prev = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
  const { data, error } = await sb.rpc('evaluate_allies', { p_month: prev });
  if (error) throw new Error(error.message);
  if (data) log.info('allies.levels_granted', { month: prev, granted: data });
}

/** Missing-supports reminders (ADR-036): checked every 15 minutes, sent once per period. */
const REMINDER_CHECK_MS = 15 * 60_000;
const reminderDb = new SupabaseReminderDb(sb);

async function supportReminders(): Promise<void> {
  const now = new Date();
  await sendSupportReminders({
    db: reminderDb,
    reminder: (userId, contractId, recipientId) =>
      orchestrator.supportsReminder(userId, contractId, recipientId),
    managersOf: async (userId) => (await store.managersOf(userId)).map((u) => u.id),
    send: async (to, out) => {
      const wamid = await outbound.send(to, out);
      await pipelineDb.logOutbound(to, wamid, out).catch(() => undefined);
      return wamid;
    },
    sendTemplate: (to, t) => messenger.sendTemplate(to, t),
    now,
    today: clock.today(),
    hour: new Date(now.getTime() - 5 * 3600_000).getUTCHours(), // Bogotá, UTC-5 all year
    log: alertLog,
  });
}

/** Payments about to be due, saving reminders and summaries of Pascal Wallet (ADR-081, 083, 090), checked with the reminders. */
async function walletReminders(): Promise<void> {
  await sendWalletReminders({
    claim: (today, morning) => claimWalletReminders(sb, today, alertLog, morning),
    day: async (userId) => morningMessage(await store.listDailyItems(userId, clock.today()), clock.today()),
    report: (r) => orchestrator.walletReport(r),
    send: async (userId, outs, what) => {
      await deliver(deliverDeps, recipient(await store.getUser(userId)), outs, what);
    },
    today: clock.today(),
    hour: new Date(Date.now() - 5 * 3600_000).getUTCHours(), // Bogotá, UTC-5 all year
    log: alertLog,
  });
}

/** Pascal Daily's reminders at their time (ADR-092). On its own timer: a long report must not delay them. */
const DAILY_CHECK_MS = 30_000;
const dailyDb = new SupabaseDailyReminders(sb);
let dailyRunning = false;
async function dailyReminders(): Promise<void> {
  if (dailyRunning) return;
  dailyRunning = true;
  try {
    const now = new Date();
    await sendDailyReminders({
      due: (at) => dailyDb.due(at),
      take: (item, next) => dailyDb.take(item, next),
      useQuota: (userId) => dailyDb.useQuota(userId),
      active: async (userId) =>
        (await store.getHeySettings(userId)).enabled && isActive(await store.getHeyState(userId)),
      windowOpen: async (userId) =>
        windowOpen(await pipelineDb.lastInbound((await store.getUser(userId)).phone), now),
      send: async (userId, outs, what) =>
        void (await deliver(deliverDeps, recipient(await store.getUser(userId)), outs, what)),
      now,
      log: alertLog,
    });
  } catch (e) {
    log.error('daily.check_failed', { error: String(e) });
  } finally {
    dailyRunning = false;
  }
}

/** Recorded meetings (ADR-099), one at a time beside the queue: a long one holds no chat. */
const MEETING_CHECK_MS = 10_000;
let meetingRunning = false;
async function recordedMeetings(): Promise<void> {
  if (meetingRunning) return;
  meetingRunning = true;
  try {
    const m = await store.claimMeeting();
    if (!m) return;
    const out = await processMeeting(
      { store, stt: listener, ai, clock, warn: (event, data) => alertLog.error(event, data) },
      m,
    );
    if (!out) return await store.releaseMeeting(m.id);
    log.info('daily.meeting', { minutes: m.minutesLong, attempt: m.attempts });
    await deliver(deliverDeps, recipient(await store.getUser(m.userId)), out, 'el acta de tu reunión');
  } catch (e) {
    alertLog.error('daily.meeting_failed', { error: String(e) });
  } finally {
    meetingRunning = false;
  }
}

/** Invoices forwarded by e-mail (ADR-086). It runs beside the queue, so a long mail holds no chat. */
const MAIL_CHECK_MS = 2 * 60_000;
const mailAttempts = new Map<string, number>();
const mailDb = new SupabaseMailDb(sb);
let mailRunning = false;
async function invoiceMail(): Promise<void> {
  if (!cfg.RESEND_RECEIVING_KEY || mailRunning) return;
  mailRunning = true;
  try {
    await checkInvoiceMail({
      source: new ResendMail(cfg.RESEND_RECEIVING_KEY),
      db: mailDb,
      domain: cfg.INVOICE_MAIL_DOMAIN,
      record: (mailId, userId, files) =>
        withTurnIds(`mail:${mailId}`, () => orchestrator.invoiceMail(userId, files)),
      send: async (userId, out, what) =>
        void (await deliver(deliverDeps, recipient(await store.getUser(userId)), out, what)),
      log: alertLog,
      now: new Date(),
      attempts: mailAttempts,
    });
  } catch (e) {
    log.error('invoice_mail.check_failed', { error: String(e) });
  } finally {
    mailRunning = false;
  }
}

/** Daily failure summary to the owner (ADR-045), checked with the reminders. */
const alertDb = new SupabaseAlertDb(sb);

async function dailyAlert(): Promise<void> {
  const now = new Date();
  await sendDailyAlert({
    settings: () => alertDb.settings(),
    failuresSince: (since) => alertDb.failuresSince(since),
    claim: (userId, key) => alertDb.claim(userId, key),
    send: async (userId, out) => {
      await deliver(deliverDeps, recipient(await store.getUser(userId)), [out], 'un resumen de fallas');
    },
    now,
    today: clock.today(),
    hour: new Date(now.getTime() - 5 * 3600_000).getUTCHours(), // Bogotá, UTC-5 all year
  });
}

/** Retention purge (ADR-048): files past their term, checked once a day. */
const RETENTION_CHECK_MS = 24 * 3600_000;

/** How often the worker looks for new entity contract registry uploads. */
const REGISTRY_CHECK_MS = 60_000;
let stopping = false;

async function failed(msgId: number, payload: unknown, error: unknown, attempts: number): Promise<void> {
  await inbound.archive(msgId);
  await sb
    .from('job_failures')
    .insert({ queue: 'inbound', msg_id: msgId, payload, error: String(error), attempts });
  const inboxId = (payload as { inbox_id?: number }).inbox_id;
  if (inboxId) {
    await sb
      .from('webhook_inbox')
      .update({ status: 'failed', error: String(error).slice(0, 500) })
      .eq('id', inboxId);
    await notifyFailure(inboxId).catch((e) => log.error('inbound.notify_failed', { error: String(e) }));
  }
}

const pipelineDb = new SupabasePipelineDb(sb);

/** Wompi event: verify it, settle the charge and deliver the report (ADR-034). */
async function processWompi(inboxId: number): Promise<void> {
  const item = await pipelineDb.getInbox(inboxId);
  if (!item || item.status !== 'pending') return;
  const tx = cfg.WOMPI_EVENTS_SECRET ? verifyEvent(cfg.WOMPI_EVENTS_SECRET, item.body) : null;
  if (!tx) {
    log.error('wompi.bad_event', { inboxId });
    await pipelineDb.markInbox(inboxId, 'rejected', 'invalid or unverified event');
    return;
  }
  // Hey Pascal subscription (ADR-078).
  if (isHeyReference(tx.reference)) {
    const r = await processHeyPayment(
      { store, send: (u, out, what) => deliver(deliverDeps, recipient(u), out, what) },
      tx,
    );
    if (r.status === 'failed')
      log.error('wompi.hey_failed', { inboxId, reference: tx.reference, detail: r.detail });
    await pipelineDb.markInbox(inboxId, r.status, r.detail);
    return;
  }
  const charge = await store.chargeByReference(tx.reference);
  if (!charge) {
    await pipelineDb.markInbox(inboxId, 'rejected', `unknown reference ${tx.reference}`);
    return;
  }
  // The one who asked for the payment: the contractor, or their gestor (ADR-042).
  const user = await store.getUser(charge.requestedBy ?? charge.userId);
  if (tx.status === 'APPROVED') {
    if (tx.amountInCents !== charge.amount * 100) {
      log.error('wompi.amount_mismatch', { inboxId, reference: tx.reference });
      await pipelineDb.markInbox(inboxId, 'failed', 'amount mismatch');
      return;
    }
    if (charge.status === 'pending') {
      await store.settleCharge(charge.id, 'paid', 'wompi', tx.id);
      const { out } = await orchestrator.chargePaid(charge.id);
      await deliver(
        deliverDeps,
        recipient(user),
        out,
        charge.product === 'report' ? 'los documentos de tu cuenta' : 'la confirmación de tu pago',
      );
    }
  } else if (tx.status === 'DECLINED' || tx.status === 'ERROR' || tx.status === 'VOIDED') {
    const o = {
      type: 'text' as const,
      text: `❌ Tu pago de ${formatCOP(charge.amount)} no fue aprobado. Puedes intentarlo de nuevo con el mismo enlace o escribir *soporte*.`,
    };
    await deliver(deliverDeps, recipient(user), [o], 'una novedad sobre tu pago');
  }
  await pipelineDb.markInbox(inboxId, 'processed');
}

/** Transfer confirmed or rejected by the owner in the panel (ADR-055). */
async function processTransfer(inboxId: number): Promise<void> {
  const item = await pipelineDb.getInbox(inboxId);
  if (!item || item.status !== 'pending') return;
  const { charge_id: chargeId, action } = JSON.parse(item.body) as { charge_id: string; action: string };
  const charge = await store.getCharge(chargeId);
  if (charge.status !== 'pending' || !charge.transfer) {
    await pipelineDb.markInbox(inboxId, 'rejected', 'no pending transfer');
    return;
  }
  const user = await store.getUser(charge.requestedBy ?? charge.userId);
  if (action === 'confirm') {
    await store.settleCharge(charge.id, 'paid', 'transfer');
    const { out } = await orchestrator.chargePaid(charge.id);
    await deliver(
      deliverDeps,
      recipient(user),
      out,
      charge.product === 'report' ? 'los documentos de tu cuenta' : 'la confirmación de tu pago',
    );
  } else {
    const { out } = await orchestrator.transferRejected(charge.id);
    await deliver(deliverDeps, recipient(user), out, 'una novedad sobre tu pago');
  }
  await sb
    .from('support_tickets')
    .update({ status: 'closed', closed_at: new Date().toISOString() })
    .eq('user_id', charge.userId)
    .eq('subject', TRANSFER_TICKET)
    .eq('status', 'open');
  await pipelineDb.markInbox(inboxId, 'processed');
}

/** Message the owner wrote in the panel: Pascal delivers it in the contractor's chat (ADR-057). */
async function processStaff(inboxId: number): Promise<void> {
  const item = await pipelineDb.getInbox(inboxId);
  if (!item || item.status !== 'pending') return;
  const msg = parseStaffMessage(item.body);
  if (!msg) {
    await pipelineDb.markInbox(inboxId, 'rejected', 'invalid staff message');
    return;
  }
  const user = await store.getUser(msg.userId);
  const result = await deliver(deliverDeps, recipient(user), [staffOutgoing(msg.text)], STAFF_WAITING);
  log.info('staff.message', { userId: user.id, result });
  await pipelineDb.markInbox(inboxId, 'processed');
}

/**
 * Request from the contractor portal (ADR-061): a turn of the conversation, answered in the WhatsApp chat
 * (held behind the notice template when the window is closed), or a password recovery link.
 */
async function processPortal(inboxId: number): Promise<void> {
  const item = await pipelineDb.getInbox(inboxId);
  if (!item || item.status !== 'pending') return;
  const req = parsePortalRequest(item.body);
  if (!req) {
    await pipelineDb.markInbox(inboxId, 'rejected', 'invalid portal request');
    return;
  }
  const user = await store.getUser(req.userId);
  if (req.action === 'recovery') {
    const { data: row } = await sb.from('users').select('auth_user_id').eq('id', user.id).single();
    const authId = (row as { auth_user_id: string | null } | null)?.auth_user_id;
    const email = authId ? (await sb.auth.admin.getUserById(authId)).data.user?.email : undefined;
    if (!email) {
      await pipelineDb.markInbox(inboxId, 'rejected', 'no linked web account');
      return;
    }
    const { data, error } = await sb.auth.admin.generateLink({ type: 'recovery', email });
    if (error || !data.properties?.hashed_token) throw new Error(`recovery link: ${error?.message}`);
    const url = recoveryUrl(cfg.PORTAL_URL, data.properties.hashed_token);
    await deliver(deliverDeps, recipient(user), [recoveryMessage(url)], RECOVERY_WAITING);
  } else {
    const actor = req.actorId ? await store.getUser(req.actorId) : null;
    const asker = actor ?? user;
    const out = await runPortalTurn((m) => withTurnIds(m.id, () => orchestrator.handle(m)), req, {
      id: `portal-${inboxId}`,
      from: asker.phone,
      at: new Date(),
    });
    const result = await deliver(deliverDeps, recipient(asker), out, PORTAL_WAITING);
    log.info('portal.turn', { userId: user.id, actorId: actor?.id, result });
  }
  await pipelineDb.markInbox(inboxId, 'processed');
}

type InboundItem = Awaited<ReturnType<typeof inbound.read>>[number];

/** Who sent a stored webhook delivery, to keep each person's messages in order. */
async function senderOf(inboxId: number): Promise<string | null> {
  const { data } = await sb.from('webhook_inbox').select('provider, body').eq('id', inboxId).single();
  if (!data) return null;
  if (data.provider === 'portal') {
    const req = parsePortalRequest(data.body);
    if (!req) return null;
    // A gestor's request (ADR-065) is answered in the gestor's chat: ordered with their messages.
    const who = req.action === 'turn' && req.actorId ? req.actorId : req.userId;
    return (await store.getUser(who).catch(() => null))?.phone ?? null;
  }
  return parseWebhook(JSON.parse(data.body)).messages[0]?.from ?? null;
}

async function processQueued(m: InboundItem): Promise<void> {
  try {
    await attemptScope.run(m.readCount, async () => {
      if (m.message.provider === 'whatsapp') await pipeline.processInbox(m.message.inbox_id);
      else if (m.message.provider === 'wompi') await processWompi(m.message.inbox_id);
      else if (m.message.provider === 'transfer') await processTransfer(m.message.inbox_id);
      else if (m.message.provider === 'staff') await processStaff(m.message.inbox_id);
      else if (m.message.provider === 'portal') await processPortal(m.message.inbox_id);
    });
    await inbound.delete(m.msgId);
  } catch (e) {
    log.error('inbound.failed', { msgId: m.msgId, attempt: m.readCount, error: String(e) });
    if (m.readCount >= cfg.WORKER_MAX_ATTEMPTS)
      await failed(m.msgId, m.message, e, m.readCount).catch(() => undefined);
  }
}

/** The test conversations (ADR-107), with its own AI client: its cost is not counted as a customer's. */
async function evaluate(): Promise<void> {
  try {
    let micros = 0;
    const evalAi = new ClaudeAI(
      new Llm(new Anthropic({ apiKey: cfg.ANTHROPIC_API_KEY }), async (u) => {
        micros += u.costUsdMicros;
      }),
      { fast: cfg.AI_MODEL_FAST, smart: cfg.AI_MODEL_SMART, setup: cfg.AI_MODEL_SETUP },
      (doc) => docxToPdf(doc),
    );
    const score = await runAll({
      ai: evalAi,
      spentUsd: () => micros / 1e6,
      maxUsd: cfg.EVAL_MAX_USD,
      confidenceThreshold: cfg.AI_CONFIDENCE_THRESHOLD,
      only: cfg.EVAL_ONLY,
      // Without the spare model: that one is for the customers.
      tools: {
        stt: new ChunkedSTT(new OpenAISTT(sttClient, stt.model)),
        extractPages,
        recordingSeconds: (audio) => listener.seconds(audio),
      },
      onResult: ({ ai: answers, ...r }) =>
        log.info('eval.result', { ...r, ...(r.ok ? {} : { ai: JSON.stringify(answers).slice(0, 3000) }) }),
    });
    log.info('eval.done', { score, usd: micros / 1e6 });
  } catch (e) {
    log.error('eval.failed', { error: String(e) });
  }
}

async function loop(): Promise<void> {
  log.info('worker.started', { queue: inbound.name });
  // Not awaited: messages are attended meanwhile.
  void ai.selfCheck(clock.today()).then((failed) => {
    if (failed.length) log.error('ai.self_check_failed', { failed });
    else log.info('ai.self_check', { ok: true });
  });
  if (cfg.EVAL_UNTIL && new Date() < new Date(cfg.EVAL_UNTIL)) void evaluate();
  if (cfg.WOMPI_PUBLIC_KEY || cfg.WOMPI_INTEGRITY_SECRET || cfg.WOMPI_EVENTS_SECRET) {
    const d = diagnoseKeys({
      publicKey: cfg.WOMPI_PUBLIC_KEY,
      integritySecret: cfg.WOMPI_INTEGRITY_SECRET,
      eventsSecret: cfg.WOMPI_EVENTS_SECRET,
    });
    (d.ok ? log.info : log.error)('wompi.keys', { ...d, problems: d.problems.join('; ') });
  }
  void whatsappDiagnostic();
  // A key that stopped working shows here, not in someone's voice note.
  void sttClient.models
    .list()
    .then(() => log.info('stt.key', { ok: true }))
    .catch((e) => alertLog.error('stt.key_failed', { error: String(e) }));
  const dailyTimer = setInterval(
    () => void (stopping ? clearInterval(dailyTimer) : dailyReminders()),
    DAILY_CHECK_MS,
  );
  const meetingTimer = setInterval(
    () => void (stopping ? clearInterval(meetingTimer) : recordedMeetings()),
    MEETING_CHECK_MS,
  );
  let nextRegistryCheck = 0;
  let nextAllyCheck = 0;
  let nextReminderCheck = 0;
  let nextRetentionCheck = 0;
  let nextMailCheck = 0;
  while (!stopping) {
    if (Date.now() >= nextMailCheck) {
      nextMailCheck = Date.now() + MAIL_CHECK_MS;
      void invoiceMail();
    }
    if (Date.now() >= nextReminderCheck) {
      nextReminderCheck = Date.now() + REMINDER_CHECK_MS;
      await supportReminders().catch((e) => log.error('reminders.check_failed', { error: String(e) }));
      await walletReminders().catch((e) => log.error('wallet.reminders_failed', { error: String(e) }));
      await dailyAlert().catch((e) => log.error('alerts.check_failed', { error: String(e) }));
    }
    if (Date.now() >= nextRetentionCheck) {
      nextRetentionCheck = Date.now() + RETENTION_CHECK_MS;
      await purgeExpiredFiles(sb, new Date(), log).catch((e) =>
        alertLog.error('retention.failed', { error: String(e) }),
      );
    }
    if (Date.now() >= nextAllyCheck) {
      nextAllyCheck = Date.now() + ALLY_CHECK_MS;
      await evaluateAllies().catch((e) => log.error('allies.evaluate_failed', { error: String(e) }));
    }
    if (cipher && Date.now() >= nextRegistryCheck) {
      nextRegistryCheck = Date.now() + REGISTRY_CHECK_MS;
      await queueRegistryUploads(sb, parseRegistryWorkbook, log)
        .then(() => processRegistryImports(sb, cipher, log, parseRegistryWorkbook))
        .catch((e) => log.error('registry.check_failed', { error: String(e) }));
    }
    let batch: Awaited<ReturnType<typeof inbound.read>> = [];
    try {
      batch = await inbound.read(VISIBILITY_SECONDS, BATCH_SIZE);
    } catch (e) {
      log.error('queue.read_failed', { error: String(e) });
    }
    if (!batch.length) {
      await new Promise((r) => setTimeout(r, cfg.WORKER_POLL_MS));
      continue;
    }
    // Each sender's messages in order; different senders at the same time, so one long report does
    // not hold everyone else. Wompi events go after, one by one: they write the payer's conversation.
    const bySender = new Map<string, InboundItem[]>();
    const payments: InboundItem[] = [];
    for (const m of batch) {
      if (m.message.provider !== 'whatsapp') {
        payments.push(m);
        continue;
      }
      const key = await senderOf(m.message.inbox_id).catch(() => null);
      const k = key ?? `inbox:${m.message.inbox_id}`;
      bySender.set(k, [...(bySender.get(k) ?? []), m]);
    }
    await Promise.all(
      [...bySender.values()].map(async (ms) => {
        for (const m of ms) await processQueued(m);
      }),
    );
    for (const m of payments) await processQueued(m);
  }
  log.info('worker.stopped');
}

for (const sig of ['SIGTERM', 'SIGINT'] as const) process.on(sig, () => (stopping = true));
loop()
  .then(() => process.exit(0))
  .catch((e) => {
    log.error('worker.crashed', { error: String(e) });
    process.exit(1);
  });
