import type { Outgoing } from '@cuentasbot/conversation';
import { describe, expect, it } from 'vitest';
import {
  checkInvoiceMail,
  gmailConfirmation,
  type InvoiceMailDeps,
  type MailItem,
  type MailStatus,
  mailCode,
  ResendMail,
} from '../src/runtime/invoice-mail.js';

const DOMAIN = 'facturas.example.com';
const mail = (id: string, x: Partial<MailItem> = {}): MailItem => ({
  id,
  from: 'Tienda <facturas@tienda.example>',
  to: [`abcdefghjk@${DOMAIN}`],
  subject: 'Tu factura',
  created_at: '2026-12-26T10:00:00Z',
  attachments: [{ id: 'z', filename: 'ad01.zip', size: 10, content_type: 'application/zip' }],
  ...x,
});

function setup(
  mails: MailItem[],
  x: { fail?: number; access?: boolean; found?: boolean; body?: string } = {},
) {
  const saved = new Map<string, { userId: string | null; status: MailStatus }>();
  const sent: string[] = [];
  const recorded: { mailId: string; files: number; mimes: string[] }[] = [];
  let fail = x.fail ?? 0;
  const deps: InvoiceMailDeps = {
    source: {
      list: async () => ({ data: mails, has_more: false }),
      text: async () => x.body ?? '',
      file: async () => {
        if (fail-- > 0) throw new Error('down');
        return Buffer.from('x');
      },
    },
    db: {
      known: async (ids) => new Set(ids.filter((i) => saved.has(i))),
      userByCode: async (c) => (c === 'abcdefghjk' ? 'u1' : null),
      today: async () => {
        const v = [...saved.values()].filter((s) => s.userId);
        return { all: v.length, empty: v.filter((s) => s.status === 'empty').length };
      },
      save: async (m) => void saved.set(m.id, { userId: m.userId, status: m.status }),
    },
    domain: DOMAIN,
    record: async (mailId, _u, files) => {
      recorded.push({ mailId, files: files.length, mimes: files.map((f) => f.mime) });
      if (x.access === false) return null;
      const found = files.length > 0 && x.found !== false;
      return { out: found ? [{ type: 'text', text: 'anotada' } as Outgoing] : [], found };
    },
    send: async (_u, out) => void sent.push(...out.map((o) => (o.type === 'text' ? o.text : o.type))),
    log: { info: () => undefined, error: () => undefined, warn: () => undefined } as InvoiceMailDeps['log'],
    now: new Date('2026-12-26T12:00:00Z'),
    attempts: new Map(),
  };
  return { deps, saved, sent, recorded, status: (id: string) => saved.get(id)?.status };
}

describe('invoices by mail (ADR-086)', () => {
  it('finds the address, also when a rule forwarded it', () => {
    expect(mailCode({ to: ['Yo <ABCdefghjk@Facturas.example.com>'] }, DOMAIN)).toBe('abcdefghjk');
    expect(mailCode({ to: ['yo@gmail.com'], received_for: [`abcdefghjk@${DOMAIN}`] }, DOMAIN)).toBe(
      'abcdefghjk',
    );
    expect(mailCode({ to: [`abc@x${DOMAIN}`] }, DOMAIN)).toBeNull();
  });

  it('records each mail once, prefers the ZIP to the PDF, and ignores mail of other projects', async () => {
    const t = setup([
      mail('m2', { to: ['hola@otro.example'] }),
      mail('m1', {
        attachments: [
          { id: 'p', filename: 'f.pdf', size: 5, content_type: 'application/pdf' },
          { id: 'z', filename: 'f.zip', size: 5, content_type: 'application/octet-stream' },
          { id: 'l', filename: 'logo.png', size: 5, content_type: 'image/png' },
        ],
      }),
    ]);
    expect(await checkInvoiceMail(t.deps)).toBe(1);
    expect(await checkInvoiceMail(t.deps)).toBe(0);
    expect(t.recorded).toEqual([{ mailId: 'm1', files: 1, mimes: ['application/octet-stream'] }]);
    expect(t.sent).toEqual(['anotada']);
    expect(t.saved.has('m2')).toBe(false);
  });

  it('says once a day that a mail has no invoice; unknown addresses and no Wallet stay silent', async () => {
    const t = setup([
      mail('a', { attachments: [] }),
      mail('b', { attachments: [] }),
      mail('c', { to: [`nadie@${DOMAIN}`] }),
    ]);
    await checkInvoiceMail(t.deps);
    expect(t.sent).toHaveLength(1);
    expect([t.status('a'), t.status('b'), t.status('c')]).toEqual(['empty', 'empty', 'unknown']);
    const n = setup([mail('a')], { access: false });
    await checkInvoiceMail(n.deps);
    expect([n.status('a'), n.sent.length]).toEqual(['no_access', 0]);
  });

  it('passes on the Gmail confirmation code', async () => {
    const t = setup([mail('g', { from: 'Gmail <forwarding-noreply@google.com>', attachments: [] })], {
      body: 'Código de confirmación: 123456789',
    });
    await checkInvoiceMail(t.deps);
    expect(t.sent[0]).toContain('*123456789*');
    expect(t.status('g')).toBe('forwarding');
    expect(gmailConfirmation('(#987654321) Gmail', '').code).toBe('987654321');
    expect(gmailConfirmation('x', 'https://mail-settings.google.com/mail/vf-abc fin').link).toMatch(
      /vf-abc$/,
    );
  });

  it('retries a failure and gives up telling the person; limits the mail per day', async () => {
    const t = setup([mail('a')], { fail: 2 });
    await checkInvoiceMail(t.deps);
    await checkInvoiceMail(t.deps);
    expect(t.saved.size).toBe(0);
    await checkInvoiceMail(t.deps);
    expect(t.status('a')).toBe('recorded');
    const f = setup([mail('a')], { fail: 99 });
    for (let i = 0; i < 6; i++) await checkInvoiceMail(f.deps);
    expect([f.status('a'), f.sent.length]).toEqual(['failed', 1]);
    const many = setup(Array.from({ length: 32 }, (_, i) => mail(`m${i}`)));
    expect(await checkInvoiceMail(many.deps)).toBe(30);
  });

  it('asks Resend with the key, and never sends the key to the file link', async () => {
    const calls: { url: string; auth: boolean }[] = [];
    const src = new ResendMail('re_secret', (async (url: string, init?: RequestInit) => {
      calls.push({ url, auth: 'Authorization' in ((init?.headers ?? {}) as object) });
      return url.includes('/attachments/')
        ? Response.json({ download_url: 'https://files.example/x' })
        : url.startsWith('https://files')
          ? new Response('abc')
          : new Response('private text', { status: 403 });
    }) as unknown as typeof fetch);
    expect((await src.file('m', 'a')).toString()).toBe('abc');
    expect(calls.map((c) => c.auth)).toEqual([true, false]);
    await expect(src.list(new Date())).rejects.toThrow(/^resend \/emails\/receiving: HTTP 403$/);
  });
});
