import type { Outgoing } from '@cuentasbot/conversation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Logger } from './pipeline.js';

/** Invoices forwarded by e-mail (ADR-086). Resend receives the mail; the worker asks for what is new. */

const API = 'https://api.resend.com';
const DAYS_BACK = 7;
const MAX_PAGES = 5;
const MAX_FILE = 25 * 1024 * 1024;
const MAX_FILES = 5;
/** Per person and day: an address that leaked cannot flood the chat or the AI bill. */
const MAX_PER_DAY = 30;
const MAX_ATTEMPTS = 5;

export interface MailAttachment {
  id: string;
  filename: string | null;
  size: number;
  content_type: string;
}
export interface MailItem {
  id: string;
  from: string;
  to: string[];
  /** Who it was really delivered to: a forwarding rule keeps the first address in `to`. */
  received_for?: string[];
  subject: string;
  created_at: string;
  attachments: MailAttachment[];
}

export interface MailSource {
  list(since: Date, after?: string): Promise<{ data: MailItem[]; has_more: boolean }>;
  text(id: string): Promise<string>;
  file(id: string, attachmentId: string): Promise<Buffer>;
}

export class ResendMail implements MailSource {
  constructor(
    private readonly key: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private async get(path: string): Promise<unknown> {
    const r = await this.fetcher(`${API}${path}`, {
      headers: { Authorization: `Bearer ${this.key}`, 'User-Agent': 'pascal-worker' },
      signal: AbortSignal.timeout(30_000),
    });
    // The body may quote the mail: only the status goes to the logs.
    if (!r.ok)
      throw new Error(`resend ${path.split('?')[0]?.split('/').slice(0, 3).join('/')}: HTTP ${r.status}`);
    return r.json();
  }

  async list(since: Date, after?: string) {
    const q = new URLSearchParams({ limit: '100', start_date: since.toISOString() });
    if (after) q.set('after', after);
    return (await this.get(`/emails/receiving?${q}`)) as { data: MailItem[]; has_more: boolean };
  }

  async text(id: string): Promise<string> {
    const m = (await this.get(`/emails/receiving/${encodeURIComponent(id)}?html_format=cid`)) as {
      text: string | null;
      html: string | null;
    };
    return m.text ?? m.html ?? '';
  }

  async file(id: string, attachmentId: string): Promise<Buffer> {
    const a = (await this.get(
      `/emails/receiving/${encodeURIComponent(id)}/attachments/${encodeURIComponent(attachmentId)}`,
    )) as { download_url: string };
    if (!a.download_url.startsWith('https://')) throw new Error('resend attachment: unexpected link');
    // Signed link of the storage: the API key does not go there.
    const r = await this.fetcher(a.download_url, { signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`resend attachment: HTTP ${r.status}`);
    const data = Buffer.from(await r.arrayBuffer());
    if (data.length > MAX_FILE) throw new Error('resend attachment: too big');
    return data;
  }
}

export type MailStatus = 'recorded' | 'empty' | 'forwarding' | 'unknown' | 'no_access' | 'limit' | 'failed';

export interface MailDb {
  /** Which of these were handled already. */
  known(ids: string[]): Promise<Set<string>>;
  userByCode(code: string): Promise<string | null>;
  /** Mail of this person handled in the last 24 hours, in total and without an invoice. */
  today(userId: string): Promise<{ all: number; empty: number }>;
  save(mail: { id: string; userId: string | null; status: MailStatus; receivedAt: string }): Promise<void>;
}

export class SupabaseMailDb implements MailDb {
  constructor(private readonly sb: SupabaseClient) {}

  async known(ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const { data, error } = await this.sb.from('wallet_mails').select('id').in('id', ids);
    if (error) throw new Error(`wallet_mails: ${error.message}`);
    return new Set(data.map((r) => r.id as string));
  }
  async userByCode(code: string): Promise<string | null> {
    const { data, error } = await this.sb
      .from('wallet_mailboxes')
      .select('user_id')
      .eq('code', code)
      .maybeSingle();
    if (error) throw new Error(`wallet_mailboxes: ${error.message}`);
    return (data?.user_id as string | undefined) ?? null;
  }
  async today(userId: string) {
    const { data, error } = await this.sb
      .from('wallet_mails')
      .select('status')
      .eq('user_id', userId)
      .gte('created_at', new Date(Date.now() - 86_400_000).toISOString());
    if (error) throw new Error(`wallet_mails: ${error.message}`);
    return { all: data.length, empty: data.filter((r) => r.status === 'empty').length };
  }
  async save(m: Parameters<MailDb['save']>[0]): Promise<void> {
    const { error } = await this.sb
      .from('wallet_mails')
      .upsert({ id: m.id, user_id: m.userId, status: m.status, received_at: m.receivedAt });
    if (error) throw new Error(`wallet_mails: ${error.message}`);
  }
}

export interface InvoiceMailDeps {
  source: MailSource;
  db: MailDb;
  domain: string;
  /** Records the invoices of one mail; null when the person has no Wallet. `found` is false without any. */
  record(
    mailId: string,
    userId: string,
    files: { data: Buffer; mime: string }[],
  ): Promise<{ out: Outgoing[]; found: boolean } | null>;
  send(userId: string, out: Outgoing[], what: string): Promise<void>;
  log: Logger;
  now: Date;
  /** Failed attempts by mail, kept between checks. */
  attempts: Map<string, number>;
}

/** The secret code of the address this mail came to; null when it is not for Wallet. */
export function mailCode(mail: Pick<MailItem, 'to' | 'received_for'>, domain: string): string | null {
  for (const a of [...(mail.received_for ?? []), ...mail.to]) {
    const m = /([^\s<>"@]+)@([^\s<>"@]+)/.exec(a.toLowerCase());
    if (m && m[2] === domain) return m[1]!.split('+')[0]!;
  }
  return null;
}

const isGoogleForwarding = (m: MailItem) => /forwarding-noreply@google\.com>?\s*$/i.test(m.from);

/** Gmail asks to confirm the address before forwarding on its own. */
export function gmailConfirmation(
  subject: string,
  body: string,
): { code: string | null; link: string | null } {
  return {
    code:
      /\(#?(\d{6,12})\)/.exec(subject)?.[1] ??
      /(?:confirmation code|c[oó]digo de confirmaci[oó]n)\s*:?\s*(\d{6,12})/i.exec(body)?.[1] ??
      null,
    link: /https:\/\/mail(?:-settings)?\.google\.com\/[^\s"'<>]+/.exec(body)?.[0] ?? null,
  };
}

const kindOf = (a: MailAttachment): 'data' | 'pdf' | null => {
  const name = (a.filename ?? '').toLowerCase();
  if (/\.(zip|xml)$/.test(name) || /\b(zip|x-zip-compressed|xml)\b/.test(a.content_type)) return 'data';
  return name.endsWith('.pdf') || a.content_type.startsWith('application/pdf') ? 'pdf' : null;
};

async function handle(
  d: InvoiceMailDeps,
  m: MailItem,
  code: string,
): Promise<{ userId: string | null; status: MailStatus }> {
  const userId = await d.db.userByCode(code);
  if (!userId) return { userId: null, status: 'unknown' };
  const today = await d.db.today(userId);
  if (today.all >= MAX_PER_DAY) return { userId, status: 'limit' };

  if (isGoogleForwarding(m)) {
    const c = gmailConfirmation(m.subject, await d.source.text(m.id));
    const how = c.code
      ? `escribe este código en la página de Gmail donde agregaste la dirección: *${c.code}*`
      : c.link
        ? `abre este enlace: ${c.link}`
        : 'vuelve a pedir la confirmación desde Gmail';
    await d.send(
      userId,
      [
        {
          type: 'text',
          text: `📬 Gmail pregunta si puede reenviar correos a tu dirección de facturas. Si fuiste tú, ${how}.\n\nSi no fuiste tú, no hagas nada.`,
        },
      ],
      'la confirmación de Gmail para reenviar tus facturas',
    );
    return { userId, status: 'forwarding' };
  }

  const usable = m.attachments.filter((a) => a.size <= MAX_FILE);
  const data = usable.filter((a) => kindOf(a) === 'data');
  // The PDF next to a ZIP or XML is the same invoice.
  const wanted = (data.length ? data : usable.filter((a) => kindOf(a) === 'pdf')).slice(0, MAX_FILES);
  const files: { data: Buffer; mime: string }[] = [];
  for (const a of wanted)
    files.push({
      data: await d.source.file(m.id, a.id),
      mime: kindOf(a) === 'pdf' ? 'application/pdf' : a.content_type,
    });
  const r = await d.record(m.id, userId, files);
  if (!r) return { userId, status: 'no_access' };
  if (r.found) {
    await d.send(userId, r.out, 'la factura que llegó a tu correo');
    return { userId, status: 'recorded' };
  }
  // A forwarding rule can bring many of these: said once a day.
  if (!today.empty)
    await d.send(
      userId,
      [
        {
          type: 'text',
          text: '📬 Llegó un correo a tu dirección de facturas, pero no trae ninguna que pueda leer. Reenvíame el correo original con su archivo adjunto (ZIP, XML o PDF).',
        },
      ],
      'una novedad con tu correo de facturas',
    );
  return { userId, status: 'empty' };
}

/** Handles the mail not seen yet, oldest first. Returns how many invoices mails were recorded. */
export async function checkInvoiceMail(d: InvoiceMailDeps): Promise<number> {
  const since = new Date(d.now.getTime() - DAYS_BACK * 86_400_000);
  const fresh: { mail: MailItem; code: string }[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, has_more } = await d.source.list(since, after);
    // The same Resend account may receive mail of other projects: theirs is neither read nor kept.
    const ours = data.flatMap((mail) => {
      const code = mailCode(mail, d.domain);
      return code ? [{ mail, code }] : [];
    });
    const known = await d.db.known(ours.map((x) => x.mail.id));
    fresh.push(...ours.filter((x) => !known.has(x.mail.id)));
    if (!has_more || !data.length || (ours.length > 0 && known.size === ours.length)) break;
    after = data.at(-1)!.id;
  }
  let recorded = 0;
  for (const { mail, code } of fresh.reverse()) {
    try {
      const r = await handle(d, mail, code);
      await d.db.save({ id: mail.id, ...r, receivedAt: mail.created_at });
      d.attempts.delete(mail.id);
      if (r.status === 'recorded') recorded++;
    } catch (e) {
      const n = (d.attempts.get(mail.id) ?? 0) + 1;
      d.attempts.set(mail.id, n);
      d.log.error('invoice_mail.failed', { mailId: mail.id, attempt: n, error: String(e) });
      if (n < MAX_ATTEMPTS) continue;
      const userId = await d.db.userByCode(code).catch(() => null);
      await d.db.save({ id: mail.id, userId, status: 'failed', receivedAt: mail.created_at });
      d.attempts.delete(mail.id);
      if (userId)
        await d
          .send(
            userId,
            [
              {
                type: 'text',
                text: '😕 Llegó un correo a tu dirección de facturas y no lo pude leer. Envíame la factura por aquí, o reenvíalo de nuevo.',
              },
            ],
            'una novedad con tu correo de facturas',
          )
          .catch(() => undefined);
    }
  }
  if (recorded) d.log.info('invoice_mail.recorded', { recorded });
  return recorded;
}
