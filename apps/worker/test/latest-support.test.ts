import type { SupportFile } from '@cuentasbot/conversation';
import { describe, expect, it } from 'vitest';
import { latest } from '../src/generator.js';

const file = (id: string, code: string, receivedAt: string, issuedOn?: string): SupportFile => ({
  id,
  userId: 'u',
  code,
  ...(issuedOn ? { issuedOn } : {}),
  data: Buffer.from(id),
  mime: 'application/pdf',
  filename: `${id}.pdf`,
  receivedAt,
});

describe('latest support of a type (ADR-073)', () => {
  it('takes the last one sent, even with the same or an older issue date', () => {
    const list = [
      file('old', 'POLICIA', '2026-12-01T10:00:00Z', '2026-12-01'),
      file('new-same-day', 'POLICIA', '2026-12-01T18:00:00Z', '2026-12-01'),
      file('other', 'RNMC', '2026-12-05T10:00:00Z', '2026-12-05'),
    ];
    expect(latest(list, 'POLICIA')?.id).toBe('new-same-day');
    expect(
      latest([...list, file('newer-older-date', 'POLICIA', '2026-12-10T09:00:00Z', '2026-11-20')], 'POLICIA')
        ?.id,
    ).toBe('newer-older-date');
    expect(latest(list, 'AFP')).toBeUndefined();
  });
});
