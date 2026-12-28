import { addDays, payPeriod, shiftPeriod } from '@cuentasbot/shared';
import type { ReactNode } from 'react';
import {
  balances,
  budgetLines,
  listAccounts,
  listBills,
  listBudgets,
  listCategories,
  listGoals,
  listLoans,
  listPeople,
  listTx,
  money,
  periodNav,
  summarize,
  walletSession,
} from '@/lib/wallet';
import type { BlockId } from '@/lib/wallet-prefs';
import { Icon } from '../icons';
import {
  BudgetList,
  dueLabel,
  Empty,
  Flash,
  GoalList,
  one,
  PeriodPicker,
  type Search,
  TxList,
  waLink,
} from '../parts';

export default async function SummaryPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const nav = periodNav(one((await searchParams).m), w.startDay);
  const { key, from, to } = nav.period;
  const months = [-5, -4, -3, -2, -1, 0].map((n) => payPeriod(shiftPeriod(key, n), w.startDay));
  const [all, accounts, categories, people, bal, loans, budgets, bills, goals] = await Promise.all([
    listTx(w, months[0]!.from, to),
    listAccounts(w),
    listCategories(w),
    listPeople(w),
    balances(w),
    listLoans(w),
    listBudgets(w),
    listBills(w),
    listGoals(w),
  ]);
  const aside = goals.reduce((n, g) => n + g.saved, 0);
  const txs = all.filter((t) => t.date >= from);
  const sum = summarize(txs, categories);
  const left = sum.income - sum.expense;
  const max = Math.max(sum.income, sum.expense, 1);
  const pct = (n: number, of: number) => `${Math.max(n > 0 ? 2 : 0, Math.round((n / of) * 100))}%`;
  const total = [...bal.values()].reduce((a, b) => a + b, 0);
  const names = { accounts, categories, people };

  const trend = months.map((p) => ({
    ...summarize(
      all.filter((t) => t.date >= p.from && t.date <= p.to),
      categories,
    ),
    p,
  }));
  const top = Math.max(1, ...trend.flatMap((t) => [t.income, t.expense]));
  const owed = loans.filter((l) => l.owedToMe > 0);
  const owing = loans.filter((l) => l.iOwe > 0);

  const soon = bills.filter((b) => b.nextDue <= addDays(nav.today, 31));
  const blocks: Record<BlockId, ReactNode> = {
    topes: (
      <Block title="Topes del mes" more={['/plan', 'Ver plan']}>
        {budgets.length ? (
          <BudgetList lines={budgetLines(budgets, sum, categories)} />
        ) : (
          <p className="wl-mute">
            Ponte un tope y Pascal te avisa cuando te acerques. <a href="/plan">Poner un tope</a>
          </p>
        )}
      </Block>
    ),
    metas: (
      <Block title="Metas de ahorro" more={['/plan#metas', 'Ver metas']}>
        {goals.length ? (
          <GoalList goals={goals} today={nav.today} />
        ) : (
          <p className="wl-mute">
            Ponle nombre y valor a lo que quieres lograr. <a href="/plan#metas">Crear una meta</a>
          </p>
        )}
      </Block>
    ),
    pagos: (
      <Block title="Próximos pagos" more={['/plan#pagos', 'Ver pagos']}>
        {soon.length ? (
          <ul className="wl-rows">
            {soon.slice(0, 5).map((b) => (
              <li key={b.id}>
                <span>
                  {b.name}{' '}
                  <small className={b.nextDue < nav.today ? 'neg' : 'dim'}>
                    {dueLabel(b.nextDue, nav.today)}
                  </small>
                </span>
                {b.amount && <b>{money(b.amount)}</b>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="wl-mute">
            Anota el arriendo o los servicios y Pascal te los recuerda.{' '}
            <a href="/plan#pagos">Agregar un pago fijo</a>
          </p>
        )}
      </Block>
    ),
    cuentas: (
      <Block title="Saldos por cuenta" more={['/cuentas', 'Ver cuentas']}>
        <ul className="wl-rows">
          {accounts
            .filter((a) => !a.archived)
            .map((a) => (
              <li key={a.id}>
                <span>{a.name}</span>
                <b className={(bal.get(a.id) ?? 0) < 0 ? 'neg' : ''}>{money(bal.get(a.id) ?? 0)}</b>
              </li>
            ))}
          <li className="total">
            <span>Total</span>
            <b className={total < 0 ? 'neg' : ''}>{money(total)}</b>
          </li>
          {aside > 0 && (
            <>
              <li>
                <span>Apartado en metas</span>
                <b>{money(aside)}</b>
              </li>
              <li>
                <span>Libre</span>
                <b className={total < aside ? 'neg' : ''}>{money(total - aside)}</b>
              </li>
            </>
          )}
        </ul>
      </Block>
    ),
    categorias: (
      <Block title="En qué se te fue">
        {sum.byCategory.length ? (
          <ul className="wl-cats">
            {sum.byCategory.map((c) => (
              <li key={c.id ?? 'none'}>
                <a href={`/movimientos?m=${key}&cat=${c.id ?? 'ninguna'}`}>
                  <span className="n">
                    <span aria-hidden="true">{c.icon}</span> {c.name}
                  </span>
                  <span className="v">
                    {money(c.amount)} <small>{share(c.amount / sum.expense)}</small>
                  </span>
                  <span className="bar" aria-hidden="true">
                    <i style={{ width: pct(c.amount, sum.byCategory[0]!.amount) }} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="wl-mute">No anotaste gastos en este periodo.</p>
        )}
      </Block>
    ),
    tendencia: (
      <Block title="Últimos seis periodos">
        <p className="wl-legend" aria-hidden="true">
          <span className="in">Entró</span>
          <span className="out">Salió</span>
        </p>
        <ol className="wl-trend">
          {trend.map((t) => (
            <li key={t.p.key}>
              <a
                href={`/?m=${t.p.key}`}
                aria-label={`${t.p.label}: entró ${money(t.income)}, salió ${money(t.expense)}`}
                aria-current={t.p.key === key ? 'true' : undefined}
              >
                <span className="pair">
                  <i className="in" style={{ height: pct(t.income, top) }} />
                  <i className="out" style={{ height: pct(t.expense, top) }} />
                </span>
                <small>{t.p.label.replace(/^\d+ /, '').slice(0, 3)}</small>
              </a>
            </li>
          ))}
        </ol>
      </Block>
    ),
    prestamos: (
      <Block title="Deudas y préstamos" more={['/prestamos', 'Ver deudas']}>
        {owed.length || owing.length ? (
          <ul className="wl-rows">
            {owed.map((l) => (
              <li key={`a${l.id}`}>
                <span>{l.name} te debe</span>
                <b>{money(l.owedToMe)}</b>
              </li>
            ))}
            {owing.map((l) => (
              <li key={`b${l.id}`}>
                <span>Le debes a {l.name}</span>
                <b className="neg">{money(l.iOwe)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="wl-mute">Nadie te debe y no le debes a nadie.</p>
        )}
      </Block>
    ),
    movimientos: (
      <Block title="Últimos movimientos" more={[`/movimientos?m=${key}`, 'Ver todos']}>
        {txs.length ? (
          <TxList txs={txs.slice(0, 6)} names={names} today={nav.today} />
        ) : (
          <p className="wl-mute">Aún no hay movimientos en este periodo.</p>
        )}
      </Block>
    ),
  };

  return (
    <>
      <h1 className="wl-sr">Resumen</h1>
      <Flash search={searchParams} />
      <PeriodPicker nav={nav} base="/" />
      <section className="wl-flow" aria-label="Lo que entró y salió">
        <p className="wl-left">
          {left >= 0 ? 'Te quedan' : 'Gastaste de más'}{' '}
          <strong className={left < 0 ? 'neg' : ''}>{money(Math.abs(left))}</strong>
        </p>
        <dl>
          <div>
            <dt>Entró</dt>
            <dd>{money(sum.income)}</dd>
            <span className="track in" aria-hidden="true">
              <i style={{ width: pct(sum.income, max) }} />
            </span>
          </div>
          <div>
            <dt>Salió</dt>
            <dd>{money(sum.expense)}</dd>
            <span className="track out" aria-hidden="true">
              <i style={{ width: pct(sum.expense, max) }} />
            </span>
          </div>
        </dl>
      </section>
      {all.length === 0 ? (
        <>
          <Empty title="Cuéntale tu primer gasto a Pascal">
            Escríbele o mándale una nota de voz, por ejemplo «gasté 12 mil en el almuerzo». Aquí lo verás al
            instante.
          </Empty>
          <a className="wl-btn" href={waLink('gasté 12 mil en el almuerzo')} target="_blank" rel="noopener">
            <Icon name="chat" /> Escribirle a Pascal
          </a>
          {blocks.cuentas}
        </>
      ) : (
        <div className="wl-blocks">
          {w.prefs.order
            .filter((b) => !w.prefs.hidden.includes(b))
            .map((b) => (
              <div key={b}>{blocks[b]}</div>
            ))}
        </div>
      )}
    </>
  );
}

const share = (r: number) => (r < 0.01 ? '<1 %' : `${Math.round(r * 100)} %`);

function Block({ title, more, children }: { title: string; more?: [string, string]; children: ReactNode }) {
  return (
    <section className="wl-block">
      <header>
        <h2>{title}</h2>
        {more && <a href={more[0]}>{more[1]}</a>}
      </header>
      {children}
    </section>
  );
}
