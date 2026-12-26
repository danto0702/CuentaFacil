import { dueIn } from '@cuentasbot/conversation';
import { addDays, type IsoDate, MONTHS_ES, monthlySaving } from '@cuentasbot/shared';
import type { ReactNode } from 'react';
import {
  type Account,
  type BudgetLine,
  type Category,
  type Goal,
  money,
  type PeriodNav,
  type Person,
  type Tx,
} from '@/lib/wallet';
import { restoreTx } from './actions';
import { Icon } from './icons';

export type Search = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export const WHATSAPP = '573123885012';
export const waLink = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

export function Brand() {
  return (
    <a className="wl-brand" href="/">
      <Icon name="wallet" size={24} />
      <span>
        Pascal <b>Wallet</b>
      </span>
    </a>
  );
}

/** Result of the last action (?ok= / ?error=); after deleting, the way back. */
export async function Flash({ search }: { search: Search }) {
  const sp = await search;
  const error = one(sp.error);
  const ok = one(sp.ok);
  const undo = one(sp.deshacer);
  if (error)
    return (
      <p className="wl-flash bad" role="alert">
        {error}
      </p>
    );
  if (!ok) return null;
  return (
    <div className="wl-flash" role="status">
      <span>{ok}</span>
      {undo && (
        <form action={restoreTx}>
          <input type="hidden" name="id" value={undo} />
          <button type="submit" className="wl-link">
            Deshacer
          </button>
        </form>
      )}
    </div>
  );
}

export function PeriodPicker({ nav, base, extra = '' }: { nav: PeriodNav; base: string; extra?: string }) {
  return (
    <nav className="wl-period" aria-label="Periodo">
      <a href={`${base}?m=${nav.prev}${extra}`} aria-label="Periodo anterior">
        <Icon name="left" />
      </a>
      <span>{nav.period.label}</span>
      {nav.next ? (
        <a href={`${base}?m=${nav.next}${extra}`} aria-label="Periodo siguiente">
          <Icon name="right" />
        </a>
      ) : (
        <span className="off" aria-hidden="true">
          <Icon name="right" />
        </span>
      )}
    </nav>
  );
}

const WEEK = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export function dayLabel(d: IsoDate, today: IsoDate): string {
  if (d === today) return 'Hoy';
  if (d === addDays(today, -1)) return 'Ayer';
  const w = WEEK[new Date(`${d}T12:00:00Z`).getUTCDay()];
  return `${w} ${Number(d.slice(8, 10))} de ${MONTHS_ES[Number(d.slice(5, 7)) - 1]!.toLowerCase()}`;
}
export const shortDay = (d: IsoDate) =>
  `${Number(d.slice(8, 10))} ${MONTHS_ES[Number(d.slice(5, 7)) - 1]!.toLowerCase().slice(0, 3)}`;

export interface Names {
  accounts: Account[];
  categories: Category[];
  people: Person[];
}

/** What a movement says in a list: title, detail and the signed amount. */
export function describe(t: Tx, n: Names) {
  const acc = (id: string | null) => n.accounts.find((a) => a.id === id)?.name ?? '';
  const who = n.people.find((p) => p.id === t.counterpartyId)?.name ?? '';
  const cat = n.categories.find((c) => c.id === t.categoryId);
  const plus = t.kind === 'income' || t.kind === 'loan_received' || t.kind === 'repayment_in';
  const what: Record<Tx['kind'], string> = {
    expense: cat?.name ?? 'Gasto',
    income: cat?.name ?? 'Ingreso',
    transfer: 'Entre tus cuentas',
    loan_given: `Le prestaste a ${who}`,
    loan_received: `Te prestó ${who}`,
    repayment_in: `Te pagó ${who}`,
    repayment_out: `Le pagaste a ${who}`,
  };
  const place = t.kind === 'transfer' ? `${acc(t.accountId)} a ${acc(t.toAccountId)}` : acc(t.accountId);
  return {
    icon: cat?.icon ?? null,
    title: t.description || what[t.kind],
    detail: `${t.description ? `${what[t.kind]} · ` : ''}${place}${t.receipt ? ' · con recibo' : ''}`,
    amount: t.kind === 'transfer' ? money(t.amount) : `${plus ? '+' : '−'}\u00a0${money(t.amount)}`,
    tone: t.kind === 'transfer' ? 'flat' : plus ? 'in' : 'out',
  };
}

export function TxList({ txs, names, today }: { txs: Tx[]; names: Names; today: IsoDate }) {
  const days = [...new Set(txs.map((t) => t.date))];
  return (
    <div className="wl-days">
      {days.map((d) => (
        <section key={d}>
          <h3>{dayLabel(d, today)}</h3>
          <ul>
            {txs
              .filter((t) => t.date === d)
              .map((t) => {
                const x = describe(t, names);
                return (
                  <li key={t.id}>
                    <a className="wl-tx" href={`/movimientos/${t.id}`}>
                      <span className="ico" aria-hidden="true">
                        {x.icon ?? <Icon name={t.kind === 'transfer' ? 'swap' : 'people'} size={18} />}
                      </span>
                      <span className="txt">
                        <strong>{x.title}</strong>
                        <small>{x.detail}</small>
                      </span>
                      <span className={`amt ${x.tone}`}>{x.amount}</span>
                    </a>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** «Vence mañana», «Venció hace 2 días». */
export function dueLabel(due: IsoDate, today: IsoDate): string {
  return `${due < today ? 'venció' : 'vence'} ${dueIn(due, today)}`;
}

export function BudgetList({ lines, edit }: { lines: BudgetLine[]; edit?: (b: BudgetLine) => ReactNode }) {
  return (
    <ul className="wl-budgets">
      {lines.map((b) => {
        const left = b.amount - b.spent;
        const state = left < 0 ? 'over' : b.spent >= b.amount * 0.8 ? 'near' : '';
        return (
          <li key={`${b.id}${b.amount}`}>
            <span className="n">
              {b.icon && <span aria-hidden="true">{b.icon} </span>}
              {b.name}
            </span>
            <span className={left < 0 ? 'neg' : ''}>
              {left < 0 ? `Te pasaste por ${money(-left)}` : `Te quedan ${money(left)}`}
            </span>
            <span className={`bar ${state}`} aria-hidden="true">
              <i style={{ width: `${Math.min(100, Math.round((b.spent / b.amount) * 100))}%` }} />
            </span>
            <small>
              {money(b.spent)} de {money(b.amount)}
            </small>
            {edit?.(b)}
          </li>
        );
      })}
    </ul>
  );
}

export function GoalList({
  goals,
  today,
  edit,
}: {
  goals: Goal[];
  today: IsoDate;
  edit?: (g: Goal) => ReactNode;
}) {
  return (
    <ul className="wl-budgets">
      {goals.map((g) => {
        const pct = Math.min(100, Math.floor((g.saved / g.target) * 100));
        const pace = monthlySaving(g.target - g.saved, today, g.targetDate);
        return (
          <li key={`${g.id}${g.saved}${g.target}${g.name}${g.targetDate}${g.remindDay}`}>
            <span className="n">{g.name}</span>
            <span>{g.saved >= g.target ? '¡Cumplida!' : `${pct} %`}</span>
            <span className="bar" aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </span>
            <small>
              {money(g.saved)} de {money(g.target)}
              {g.targetDate && ` · para el ${shortDay(g.targetDate)} de ${g.targetDate.slice(0, 4)}`}
              {pace && ` · ${money(pace)} al mes`}
              {g.remindDay && ` · te aviso el ${g.remindDay}`}
            </small>
            {edit?.(g)}
          </li>
        );
      })}
    </ul>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="wl-empty">
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}

export function Legal() {
  return (
    <footer className="wl-foot">
      Pascal Wallet de PascalIA ·{' '}
      <a href="https://pascalia.lat/terminos/" target="_blank" rel="noopener">
        Términos
      </a>{' '}
      ·{' '}
      <a href="https://pascalia.lat/politica-de-datos/" target="_blank" rel="noopener">
        Política de datos
      </a>
    </footer>
  );
}
