import {
  listAccounts,
  listCategories,
  listPeople,
  listTx,
  money,
  periodNav,
  summarize,
  walletSession,
} from '@/lib/wallet';
import { filterTx, readFilters, TYPES } from '../../filter';
import { Empty, Flash, one, PeriodPicker, type Search, TxList } from '../../parts';

export const metadata = { title: 'Movimientos' };

export default async function MovementsPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const sp = await searchParams;
  const nav = periodNav(one(sp.m), w.startDay);
  const [all, accounts, categories, people] = await Promise.all([
    listTx(w, nav.period.from, nav.period.to),
    listAccounts(w),
    listCategories(w),
    listPeople(w),
  ]);
  const names = { accounts, categories, people };
  const f = readFilters(sp);
  const txs = filterTx(all, f, names);
  const year = nav.period.from.slice(0, 4);
  const active = Object.values(f).some(Boolean);
  const sum = summarize(txs, categories);
  const extra = Object.entries(f)
    .filter(([, v]) => v)
    .map(([k, v]) => `&${k}=${encodeURIComponent(v)}`)
    .join('');
  return (
    <>
      <h1>Movimientos</h1>
      <Flash search={searchParams} />
      <PeriodPicker nav={nav} base="/movimientos" extra={extra} />
      <form className="wl-filters" method="get" action="/movimientos">
        <input type="hidden" name="m" value={nav.period.key} />
        <input
          type="search"
          name="q"
          defaultValue={f.q}
          placeholder="Buscar"
          aria-label="Buscar"
          maxLength={60}
        />
        <details open={Boolean(f.tipo || f.cat || f.cuenta)}>
          <summary>Filtros</summary>
          <div>
            <label>
              Tipo
              <select name="tipo" defaultValue={f.tipo}>
                <option value="">Todos</option>
                {Object.entries(TYPES).map(([k, [label]]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Categoría
              <select name="cat" defaultValue={f.cat}>
                <option value="">Todas</option>
                <option value="ninguna">Sin categoría</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cuenta
              <select name="cuenta" defaultValue={f.cuenta}>
                <option value="">Todas</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
        <button type="submit" className="wl-btn quiet">
          Buscar
        </button>
      </form>
      <p className="wl-mute">
        {txs.length === 1 ? '1 movimiento' : `${txs.length} movimientos`} · entró {money(sum.income)} · salió{' '}
        {money(sum.expense)}
        {active && (
          <>
            {' '}
            · <a href={`/movimientos?m=${nav.period.key}`}>Quitar filtros</a>
          </>
        )}
      </p>
      {txs.length > 0 && (
        <details className="wl-export">
          <summary>Descargar</summary>
          <p className="wl-mute">
            {active ? 'Solo lo que ves con los filtros.' : 'Todo lo de este periodo.'}
          </p>
          <div>
            {/* Plain links: they answer with a file, not a page. */}
            <a className="wl-btn quiet" href={`/exportar?f=xlsx&m=${nav.period.key}${extra}`} download>
              Excel
            </a>
            <a className="wl-btn quiet" href={`/exportar?f=pdf&m=${nav.period.key}${extra}`} download>
              PDF
            </a>
            <a className="wl-btn quiet" href={`/exportar?f=xlsx&y=${year}${extra}`} download>
              Excel de todo {year}
            </a>
          </div>
        </details>
      )}
      {txs.length ? (
        <TxList txs={txs} names={names} today={nav.today} />
      ) : active ? (
        <Empty title="Nada con esos filtros">Prueba con otra palabra o quita los filtros.</Empty>
      ) : (
        <Empty title="Sin movimientos en este periodo">
          Anótalos aquí o cuéntaselos a Pascal por WhatsApp, por texto o nota de voz.
        </Empty>
      )}
    </>
  );
}
