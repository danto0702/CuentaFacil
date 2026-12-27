import {
  type ExportFormat,
  formatCOP,
  type IsoDate,
  type MovementKind,
  type WalletExport,
} from '@cuentasbot/shared';
import { PDFDocument, type PDFFont, rgb, StandardFonts } from 'pdf-lib';

const TYPE: Record<MovementKind, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Entre mis cuentas',
  loan_given: 'Presté',
  loan_received: 'Me prestaron',
  repayment_in: 'Me pagaron',
  repayment_out: 'Pagué una deuda',
};
const ENTERS: MovementKind[] = ['income', 'loan_received', 'repayment_in'];
const day = (d: IsoDate) => d.split('-').reverse().join('/');

const total = (x: WalletExport, kind: MovementKind) =>
  x.rows.reduce((n, r) => (r.kind === kind ? n + r.amount : n), 0);

function byCategory(x: WalletExport, kind: 'expense' | 'income'): [string, number][] {
  const sums = new Map<string, number>();
  for (const r of x.rows)
    if (r.kind === kind) {
      const name = r.category ?? 'Sin categoría';
      sums.set(name, (sums.get(name) ?? 0) + r.amount);
    }
  return [...sums].sort((a, b) => b[1] - a[1]);
}

/** Movements of a period as an Excel or PDF file (ADR-091). */
export async function walletFile(
  x: WalletExport,
  format: ExportFormat,
): Promise<{ filename: string; mime: string; data: Buffer }> {
  const filename = `Movimientos_${x.from}_a_${x.to}.${format}`;
  return format === 'xlsx'
    ? {
        filename,
        mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        data: await excel(x),
      }
    : { filename, mime: 'application/pdf', data: await pdf(x) };
}

async function excel(x: WalletExport): Promise<Buffer> {
  // Loaded only when someone asks for it: it is large.
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Pascal Wallet';
  const pesos = '"$" #,##0;[Red]-"$" #,##0';
  const ws = wb.addWorksheet('Movimientos', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [
    { header: 'Fecha', key: 'date', width: 12, style: { numFmt: 'dd/mm/yyyy' } },
    { header: 'Tipo', key: 'type', width: 18 },
    { header: 'Descripción', key: 'description', width: 34 },
    { header: 'Categoría', key: 'category', width: 20 },
    { header: 'Persona', key: 'person', width: 20 },
    { header: 'Cuenta', key: 'account', width: 26 },
    { header: 'Pasó a', key: 'to', width: 26 },
    { header: 'Entró', key: 'in', width: 16, style: { numFmt: pesos } },
    { header: 'Salió', key: 'out', width: 16, style: { numFmt: pesos } },
    { header: 'Entre cuentas', key: 'moved', width: 16, style: { numFmt: pesos } },
  ];
  for (const r of x.rows) {
    const column = r.kind === 'transfer' ? 'moved' : ENTERS.includes(r.kind) ? 'in' : 'out';
    ws.addRow({
      date: new Date(`${r.date}T00:00:00Z`),
      type: TYPE[r.kind],
      // Plain text cells: a description that starts with «=» is never a formula.
      description: r.description,
      category: r.category,
      person: r.person,
      account: r.account,
      to: r.toAccount,
      [column]: r.amount,
    });
  }
  ws.getRow(1).font = { bold: true };
  ws.autoFilter = { from: 'A1', to: 'J1' };

  const s = wb.addWorksheet('Resumen');
  s.columns = [{ width: 34 }, { width: 18, style: { numFmt: pesos } }];
  const title = (t: string) => {
    s.addRow([t]).font = { bold: true };
  };
  title(`Del ${day(x.from)} al ${day(x.to)}`);
  s.addRow(['Ingresos', total(x, 'income')]);
  s.addRow(['Gastos', total(x, 'expense')]);
  s.addRow(['Diferencia', total(x, 'income') - total(x, 'expense')]);
  for (const [kind, name] of [
    ['expense', 'Gastos por categoría'],
    ['income', 'Ingresos por categoría'],
  ] as const) {
    const list = byCategory(x, kind);
    if (!list.length) continue;
    s.addRow([]);
    title(name);
    for (const row of list) s.addRow(row);
  }
  s.addRow([]);
  s.addRow(['Los préstamos y lo que pasas entre tus cuentas no suman aquí.']);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const W = 612;
const H = 792;
const M = 42;
const INK = rgb(0.13, 0.12, 0.1);
const MUTE = rgb(0.42, 0.4, 0.36);
const LINE = rgb(0.86, 0.84, 0.8);

async function pdf(x: WalletExport): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Movimientos del ${day(x.from)} al ${day(x.to)}`);
  doc.setCreator('Pascal Wallet');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  // The standard fonts have the Spanish letters but no emoji.
  const known = new Set(font.getCharacterSet());
  const clean = (t: string) =>
    [...t.replace(/\s+/g, ' ')]
      .filter((c) => known.has(c.codePointAt(0)!))
      .join('')
      .trim();
  const fit = (t: string, f: PDFFont, size: number, width: number) => {
    let s = clean(t);
    if (f.widthOfTextAtSize(s, size) <= width) return s;
    while (s && f.widthOfTextAtSize(`${s}…`, size) > width) s = s.slice(0, -1);
    return `${s.trimEnd()}…`;
  };
  let page = doc.addPage([W, H]);
  let y = H - M;
  const put = (
    t: string,
    left: number,
    o: { f?: PDFFont; size?: number; width?: number; mute?: boolean } = {},
  ) => {
    const f = o.f ?? font;
    const size = o.size ?? 9;
    page.drawText(fit(t, f, size, o.width ?? W - M - left), {
      x: left,
      y,
      size,
      font: f,
      color: o.mute ? MUTE : INK,
    });
  };
  const right = (t: string, edge: number, f = font, size = 9) => {
    const s = clean(t);
    page.drawText(s, { x: edge - f.widthOfTextAtSize(s, size), y, size, font: f, color: INK });
  };
  const rule = () =>
    page.drawLine({ start: { x: M, y: y - 5 }, end: { x: W - M, y: y - 5 }, thickness: 0.5, color: LINE });
  /** Moves down, to a new page when `need` points do not fit. */
  const down = (by: number, need = 0, onNew?: () => void) => {
    y -= by;
    if (y - need >= M + 14) return;
    page = doc.addPage([W, H]);
    y = H - M;
    onNew?.();
  };

  put('Movimientos', M, { f: bold, size: 18 });
  down(16);
  put(`${x.owner} · del ${day(x.from)} al ${day(x.to)}`, M, { size: 10, mute: true });
  const income = total(x, 'income');
  const expense = total(x, 'expense');
  down(26);
  for (const [name, n] of [
    ['Ingresos', income],
    ['Gastos', expense],
    ['Diferencia', income - expense],
  ] as const) {
    put(name, M, { size: 10 });
    right(`${n < 0 ? '-' : ''}${formatCOP(Math.abs(n))}`, M + 230, bold, 10);
    down(15);
  }
  const spent = byCategory(x, 'expense');
  if (spent.length) {
    down(8);
    put('En qué se fue', M, { f: bold, size: 11 });
    down(16);
    for (const [name, n] of spent) {
      put(name, M, { width: 140 });
      right(formatCOP(n), M + 230);
      right(`${Math.max(1, Math.round((n / expense) * 100))} %`, M + 270);
      down(13);
    }
  }

  const head = () => {
    put('Fecha', M, { f: bold });
    put('Movimiento', M + 62, { f: bold });
    put('Cuenta', M + 300, { f: bold });
    right('Valor', W - M, bold);
    rule();
    y -= 18;
  };
  down(14, 50);
  head();
  for (const r of x.rows) {
    const about = [TYPE[r.kind], r.person, r.category].filter(Boolean).join(' · ');
    put(day(r.date), M);
    put(r.description || about, M + 62, { width: 228 });
    put(r.toAccount ? `${r.account} a ${r.toAccount}` : r.account, M + 300, { width: 140 });
    right(
      `${r.kind === 'transfer' ? '' : ENTERS.includes(r.kind) ? '+ ' : '- '}${formatCOP(r.amount)}`,
      W - M,
    );
    if (r.description) {
      y -= 11;
      put(about, M + 62, { size: 8, width: 228, mute: true });
    }
    rule();
    down(18, 14, head);
  }
  if (!x.rows.length) put('No hay movimientos en estas fechas.', M);
  else {
    put('Los préstamos y lo que pasas entre tus cuentas no suman en los gastos ni en los ingresos.', M, {
      size: 8,
      mute: true,
    });
  }
  const pages = doc.getPages();
  for (const [i, p] of pages.entries())
    p.drawText(`Pascal Wallet · página ${i + 1} de ${pages.length}`, {
      x: M,
      y: 24,
      size: 8,
      font,
      color: MUTE,
    });
  return Buffer.from(await doc.save());
}
