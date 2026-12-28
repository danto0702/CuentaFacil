import { describe, expect, it, vi } from 'vitest';
import { cleanDocument, readDocument } from '../src/ai/document.js';

const raw = {
  readable: true,
  title: ' Oficio  1 ',
  from: null,
  summary: ['a'],
  answer: null,
  save: true,
  requests: [
    {
      kind: 'event' as const,
      title: 'Ir',
      date: '2027-02-30',
      time: '09:00',
      place: null,
      termDays: 0,
      termBusiness: false,
      termFrom: null,
    },
    {
      kind: 'task' as const,
      title: 'Responder',
      date: null,
      time: null,
      place: null,
      termDays: 5,
      termBusiness: true,
      termFrom: 'ayer',
    },
  ],
};

/** A small PDF with text on every page. */
function pdf(pages: number): Buffer {
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  const kids: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const t = `BT /F1 12 Tf 20 700 Td (Pagina ${i} del oficio de prueba con una solicitud y su fecha limite de entrega) Tj ET`;
    objs.push(`<</Length ${t.length}>>stream\n${t}\nendstream`);
    kids.push(`${objs.length + 1} 0 R`);
    objs.push(
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents ${objs.length} 0 R/Resources<</Font<</F1 3 0 R>>>>>>`,
    );
  }
  objs[1] = `<</Type/Pages/Count ${pages}/Kids[${kids.join(' ')}]>>`;
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => {
    const pos = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${out}trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
}

describe('document reading', () => {
  it('drops impossible dates and keeps terms', () => {
    const r = cleanDocument(raw);
    if (typeof r === 'string') throw new Error(r);
    expect(r.title).toBe('Oficio 1');
    expect(r.requests[0]).toMatchObject({ kind: 'task', date: null, time: null, term: null });
    expect(r.requests[1]!.term).toEqual({ days: 5, business: true, from: null });
    expect(cleanDocument({ ...raw, readable: false })).toBe('unreadable');
  });
  it('reads up to 10 pages, and longer ones cost nothing', async () => {
    const structured = vi.fn().mockResolvedValue(raw);
    const ctx = { today: '2026-12-28', request: null, docNumber: '1', take: async () => true };
    const read = (n: number) =>
      readDocument(
        { structured } as never,
        'fast',
        undefined,
        { data: pdf(n), mime: 'application/pdf', filename: null },
        ctx,
      );
    expect(await read(10)).toMatchObject({ title: 'Oficio 1' });
    expect(structured.mock.calls[0]![0].content[0].text).toContain('Pagina 10');
    ctx.take = vi.fn().mockResolvedValue(false);
    expect(await read(11)).toBe('too_long');
    expect(ctx.take).not.toHaveBeenCalled();
    expect(await read(1)).toBe('quota');
    expect(structured).toHaveBeenCalledTimes(1);
  });
  it('a photo goes as an image to the fast model; other files are refused without cost', async () => {
    const structured = vi.fn().mockResolvedValue(raw);
    const llm = { structured } as never;
    const ctx = { today: '2026-12-28', request: null, docNumber: '1', take: async () => true };
    await readDocument(
      llm,
      'fast',
      undefined,
      { data: Buffer.from('x'), mime: 'image/jpeg', filename: null },
      ctx,
    );
    expect(structured.mock.calls[0]![0]).toMatchObject({ model: 'fast', purpose: 'read_document' });
    expect(
      await readDocument(
        llm,
        'fast',
        undefined,
        { data: Buffer.from('x'), mime: 'application/zip', filename: null },
        ctx,
      ),
    ).toBe('unsupported');
    expect(structured).toHaveBeenCalledTimes(1);
  });
});
