import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { Llm } from '../src/ai/llm.js';
import { chunks, looksStatement, printedValues, readStatement, statementText } from '../src/ai/statement.js';

const LINES = [
  'BANCO DE PRUEBA   EXTRACTO CUENTA DE AHORROS',
  'Periodo 2026/11/01 a 2026/11/30   Cuenta ****1234',
  'Saldo anterior   $1.000.000,00',
  'FECHA   DESCRIPCION   VALOR   SALDO',
  '03/11   COMPRA EN TERPEL   -100.000,00   900.000,00',
  '15/11   PAGO NOMINA   2.000.000,00   2.900.000,00',
  '16/11   IMPTO GOBIERNO 4X1000   -400,00   2.899.600,00',
  'Saldo final   $2.899.600,00',
];

/** A tiny one-page PDF with those lines. */
function pdf(lines: string[]): Buffer {
  const text = `BT /F1 9 Tf 40 780 Td 14 TL ${lines.map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) Tj T*`).join(' ')} ET`;
  const objs = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${text.length}>>stream\n${text}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Courier>>',
  ];
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => {
    const pos = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}
function lock(data: Buffer, password: string): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'st-'));
  try {
    writeFileSync(join(dir, 'a.pdf'), data);
    execFileSync('qpdf', [
      '--encrypt',
      password,
      'owner',
      '256',
      '--',
      join(dir, 'a.pdf'),
      join(dir, 'b.pdf'),
    ]);
    return readFileSync(join(dir, 'b.pdf'));
  } finally {
    rmSync(dir, { recursive: true });
  }
}

const file = (data: Buffer, mime = 'application/pdf', filename: string | null = null) => ({
  data,
  mime,
  filename,
});
const meta = {
  isStatement: true,
  bank: 'Banco de Prueba',
  card: false,
  brand: null,
  last4: '1234',
  from: '2026-11-01',
  to: '2026-11-30',
  opening: 1_000_000,
  closing: 2_899_600,
  account: null,
};
const row = (date: string, description: string, amount: number, x: object = {}) => ({
  date,
  description,
  amount,
  in: false,
  cop: true,
  type: 'normal',
  category: null,
  ...x,
});
const ROWS = [
  row('2026-11-03', 'Terpel', 100_000),
  row('2026-11-15', 'Nómina', 2_000_000, { in: true }),
  row('2026-11-16', '4x1000', 400),
];
const llm = (rows: object[], m: object = meta) =>
  ({
    structured: async (r: { purpose: string }) => (r.purpose === 'statement_meta' ? m : { rows }),
  }) as unknown as Llm;
const ctx = { today: '2026-12-27', accounts: [], categories: [], docNumber: '12.345.678' };

describe('bank statements (ADR-089)', () => {
  it('opens a PDF locked with the document number, and says so when it cannot', async () => {
    const open = await statementText(file(lock(pdf(LINES), '12345678')), '12.345.678');
    expect(open).toMatchObject({ sheet: false, text: expect.stringContaining('TERPEL') });
    expect(await statementText(file(lock(pdf(LINES), 'otra')), '12345678')).toBe('locked');
  });

  it('reads Excel and CSV, and leaves other files alone', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Movimientos');
    ws.addRow(['Fecha', 'Descripción', 'Valor']);
    ws.addRow([new Date('2026-11-03'), 'Terpel', -100000]);
    const xlsx = Buffer.from(await wb.xlsx.writeBuffer());
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const sheet = await statementText(file(xlsx, type), '');
    expect(sheet).toEqual({
      text: 'Fecha | Descripción | Valor\n2026-11-03 | Terpel | -100000',
      sheet: true,
    });
    expect(looksStatement((sheet as { text: string }).text, true)).toBe(true);
    const csv = Buffer.from('fecha;descripción;valor\n03/11/2026;Terpel;100000', 'latin1');
    expect(await statementText(file(csv, 'text/csv'), '')).toMatchObject({
      text: expect.stringContaining('descripción'),
    });
    expect(await statementText(file(Buffer.from('PK\u0003\u0004zip'), 'application/zip'), '')).toBeNull();
    expect(await statementText(file(Buffer.from('<xml/>'), 'text/xml'), '')).toBeNull();
    expect(await statementText(file(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), 'x', 'nov.xls'), '')).toBe(
      'old_excel',
    );
  });

  it('knows a statement from the supports of a contractor', () => {
    expect(looksStatement(LINES.join('\n'), false)).toBe(true);
    expect(
      looksStatement('CERTIFICACIÓN BANCARIA\nCuenta de ahorros 123 activa desde 03/11/2020', false),
    ).toBe(false);
    expect(
      looksStatement(
        'PLANILLA PILA\nPeriodo 11/2026\n03/11/2026 Salud 200.000\n03/11/2026 Pensión 256.000',
        false,
      ),
    ).toBe(false);
  });

  it('returns the rows when they add up to the balances', async () => {
    const r = await readStatement(llm(ROWS), 'm', file(pdf(LINES)), ctx);
    expect(r).toMatchObject({ name: 'Banco de Prueba', difference: null, unread: 0, foreign: 0 });
    expect((r as { rows: object[] }).rows).toHaveLength(3);
  });

  it('drops invented values and foreign money, and tells the difference', async () => {
    const rows = [
      ROWS[0]!,
      ROWS[2]!,
      row('2026-11-20', 'Inventado', 77_777),
      row('2026-11-21', 'Netflix', 15.99, { cop: false }),
    ];
    const r = await readStatement(llm(rows), 'm', file(pdf(LINES)), ctx);
    expect(r).toMatchObject({ unread: 1, foreign: 1, difference: 2_000_000 });
  });

  it('is null when the AI says it is something else', async () => {
    expect(
      await readStatement(llm([], { ...meta, isStatement: false }), 'm', file(pdf(LINES)), ctx),
    ).toBeNull();
  });

  it('leaves a damaged file to the others', async () => {
    expect(await readStatement(llm(ROWS), 'm', file(Buffer.from('%PDF-1.4 roto')), ctx)).toBeNull();
  });

  it('understands both ways of writing thousands and cents', () => {
    const v = printedValues('$1.234.567,89 1,234,567.10 45.900 45900 12,50');
    for (const n of [1_234_567, 1_234_568, 45_900, 12]) expect(v.has(n)).toBe(true);
    expect(v.has(123_456_789)).toBe(false);
  });

  it('splits long texts without losing or cutting lines', () => {
    const lines = Array.from({ length: 250 }, (_, i) =>
      i % 3 ? '   sigue' : `0${(i % 9) + 1}/11   COMPRA ${i}`,
    );
    const parts = chunks(lines);
    expect(parts.flat()).toEqual(lines);
    for (const p of parts) expect(p[0]).toMatch(/COMPRA/);
  });
});
