import { formatCOP, type IsoDate } from '@cuentasbot/shared';
import type { WalletTotals } from './domain.js';

export type ReportKind = 'week' | 'month';

/** Everything the summary says. It is counted here, without AI (ADR-090). */
export interface ReportData {
  title: string;
  totals: WalletTotals;
  /** Expenses of the period before, and how to call it; null when there is nothing to compare with. */
  before: { expense: number; name: string } | null;
  biggest: { amount: number; name: string; on: string } | null;
  budgets: { name: string; amount: number; spent: number }[];
  upcoming: { name: string; amount: number | null; on: string }[];
}

const TOP = 5;
const LINES = 5;
const short = (s: string) => (s.length > 40 ? `${s.slice(0, 39).trimEnd()}…` : s);

export function reportText(r: ReportData): string {
  const { income, expense, byCategory } = r.totals;
  const parts: string[] = [];
  const main = [`💸 Gastaste *${formatCOP(expense)}*`];
  if (r.before && r.before.expense > 0 && expense > 0) {
    const diff = expense - r.before.expense;
    const pct = Math.round((Math.abs(diff) / r.before.expense) * 100);
    main.push(
      pct === 0
        ? `Casi igual que ${r.before.name}`
        : `${diff > 0 ? '🔺' : '🔻'} ${formatCOP(Math.abs(diff))} ${diff > 0 ? 'más' : 'menos'} que ${r.before.name}${pct < 1000 ? ` (${pct} %)` : ''}`,
    );
  }
  main.push(`💼 Recibiste *${formatCOP(income)}*`);
  if (income > 0 && expense > 0)
    main.push(
      income >= expense
        ? `✅ Te quedaron ${formatCOP(income - expense)}`
        : `⚠️ Gastaste ${formatCOP(expense - income)} más de lo que recibiste`,
    );
  parts.push(main.join('\n'));

  const spent = byCategory.filter((c) => c.kind === 'expense').sort((a, b) => b.amount - a.amount);
  if (spent.length) {
    const shown = spent.slice(0, TOP);
    const rest = spent.slice(TOP).reduce((n, c) => n + c.amount, 0);
    const share = (n: number) => `${Math.max(1, Math.round((n / expense) * 100))} %`;
    parts.push(
      `*En qué se fue*\n${[
        ...shown.map((c) => `${c.icon} ${c.name}: ${formatCOP(c.amount)} · ${share(c.amount)}`),
        ...(rest ? [`• Lo demás: ${formatCOP(rest)} · ${share(rest)}`] : []),
      ].join('\n')}`,
    );
  }
  if (r.biggest)
    parts.push(
      `🏷️ Tu gasto más grande: ${short(r.biggest.name)}, ${formatCOP(r.biggest.amount)} (${r.biggest.on})`,
    );
  if (r.budgets.length)
    parts.push(
      `*Tus topes*\n${r.budgets
        .slice(0, LINES)
        .map((b) => {
          const left = b.amount - b.spent;
          return `${left < 0 ? '🔴' : b.spent >= b.amount * 0.8 ? '🟡' : '🟢'} ${b.name}: ${formatCOP(b.spent)} de ${formatCOP(b.amount)}`;
        })
        .join('\n')}`,
    );
  if (r.upcoming.length)
    parts.push(
      `*Pagos de los próximos 7 días*\n${r.upcoming
        .slice(0, LINES)
        .map((p) => `📌 ${short(p.name)}${p.amount ? `: ${formatCOP(p.amount)}` : ''} (${p.on})`)
        .join('\n')}`,
    );
  return `📊 *${r.title}*\n\n${parts.join('\n\n')}`;
}

/** A summary to send, with its period. */
export interface DueReport {
  userId: string;
  kind: ReportKind;
  from: IsoDate;
  to: IsoDate;
}
