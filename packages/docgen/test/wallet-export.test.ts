import type { WalletExport } from '@cuentasbot/shared';
import ExcelJS from 'exceljs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { pdfToText } from '../src/convert.js';
import { walletFile } from '../src/wallet-export.js';

const row = (x: Partial<WalletExport['rows'][number]>): WalletExport['rows'][number] => ({
  date: '2026-12-03',
  kind: 'expense',
  description: 'Gasolina ⛽',
  category: 'Transporte',
  person: null,
  account: 'Bancolombia',
  toAccount: null,
  amount: 100_000,
  ...x,
});
const data: WalletExport = {
  owner: 'Persona de Prueba',
  from: '2026-12-01',
  to: '2026-12-31',
  rows: [
    row({}),
    row({ kind: 'income', description: 'Nómina', category: 'Salario', amount: 2_000_000 }),
    row({ kind: 'transfer', description: '', category: null, toAccount: 'Efectivo', amount: 50_000 }),
    row({ kind: 'loan_given', description: '=1+1', category: null, person: 'Ñato Pérez', amount: 70_000 }),
  ],
};

describe('Wallet export (ADR-091)', () => {
  it('Excel: real dates and numbers, each in its column, and text is never a formula', async () => {
    const f = await walletFile(data, 'xlsx');
    expect(f.filename).toBe('Movimientos_2026-12-01_a_2026-12-31.xlsx');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(f.data as unknown as ArrayBuffer);
    const ws = wb.getWorksheet('Movimientos')!;
    expect(ws.rowCount).toBe(5);
    expect((ws.getCell('A2').value as Date).toISOString().slice(0, 10)).toBe('2026-12-03');
    expect([ws.getCell('I2').value, ws.getCell('H3').value, ws.getCell('J4').value]).toEqual([
      100_000, 2_000_000, 50_000,
    ]);
    expect(ws.getCell('C5').value).toBe('=1+1');
    const s = wb.getWorksheet('Resumen')!;
    expect([s.getCell('B2').value, s.getCell('B3').value, s.getCell('B4').value]).toEqual([
      2_000_000, 100_000, 1_900_000,
    ]);
  });

  it('PDF: accents, no emoji, and as many pages as needed', async () => {
    const text = await pdfToText((await walletFile(data, 'pdf')).data);
    for (const t of ['Nómina', 'Ñato Pérez', 'Bancolombia a Efectivo', '- $ 100.000', '+ $ 2.000.000'])
      expect(text.replace(/\u00a0/g, ' ')).toContain(t);
    const many = await walletFile({ ...data, rows: Array.from({ length: 300 }, () => data.rows[0]!) }, 'pdf');
    expect((await PDFDocument.load(many.data)).getPageCount()).toBeGreaterThan(8);
    expect((await pdfToText(many.data)).match(/Gasolina/g)).toHaveLength(300);
    expect(await pdfToText((await walletFile({ ...data, rows: [] }, 'pdf')).data)).toContain(
      'No hay movimientos',
    );
  });
});
