import type { Tx } from '@/lib/wallet';
import { describe, type Names, one } from './parts';

const plain = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Kinds of movement a person can filter by. */
export const TYPES: Record<string, [string, (k: string) => boolean]> = {
  gastos: ['Gastos', (k) => k === 'expense'],
  ingresos: ['Ingresos', (k) => k === 'income'],
  cuentas: ['Entre mis cuentas', (k) => k === 'transfer'],
  prestamos: ['Préstamos', (k) => k.startsWith('loan') || k.startsWith('repayment')],
};

type Params = Record<string, string | string[] | undefined>;

/** Filters of the movements page, also used by the download (ADR-091). */
export function readFilters(sp: Params) {
  return {
    q: (one(sp.q) ?? '').slice(0, 60),
    tipo: one(sp.tipo) ?? '',
    cat: one(sp.cat) ?? '',
    cuenta: one(sp.cuenta) ?? '',
  };
}

export function filterTx(all: Tx[], f: ReturnType<typeof readFilters>, names: Names): Tx[] {
  const type = Object.hasOwn(TYPES, f.tipo) ? TYPES[f.tipo] : undefined;
  return all.filter((t) => {
    if (type && !type[1](t.kind)) return false;
    if (f.cuenta && t.accountId !== f.cuenta && t.toAccountId !== f.cuenta) return false;
    if (f.cat === 'ninguna' ? t.kind !== 'expense' || t.categoryId : f.cat && t.categoryId !== f.cat)
      return false;
    if (!f.q) return true;
    const x = describe(t, names);
    return plain(`${x.title} ${x.detail}`).includes(plain(f.q));
  });
}
