import { dayItems, dayText } from '@cuentasbot/conversation';
import { MONTHS_ES } from '@cuentasbot/shared';
import { isDay, listOpen, monthGrid } from '@/lib/daily';
import { heySession } from '@/lib/hey';
import { todayBogota } from '@/lib/portal';
import { Icon } from '../../../wallet/icons';
import { one, type Search } from '../../../wallet/parts';
import { Flash, Item, upper } from '../../parts';

export const metadata = { title: 'Agenda' };
const WEEK = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const shift = (month: string, by: number) => {
  const n = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + by;
  return `${String(Math.floor(n / 12)).padStart(4, '0')}-${String((n % 12) + 1).padStart(2, '0')}`;
};

export default async function AgendaPage({ searchParams }: { searchParams: Search }) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const sp = await searchParams;
  const today = todayBogota();
  const asked = one(sp.d) ?? '';
  const valid = isDay(asked) && asked >= '2020-01-01' && asked <= '2099-12-31';
  const day = valid ? asked : today;
  const month = day.slice(0, 7);
  const grid = monthGrid(month);
  const items = await listOpen(w, grid[0]!);
  const list = dayItems(items, day).today;
  const name = upper(dayText(day, today));
  const step = (by: number) => {
    const m = shift(month, by);
    return `/daily/agenda?d=${m === today.slice(0, 7) ? today : `${m}-01`}`;
  };
  const back = `/daily/agenda?d=${day}`;
  return (
    <>
      <h1 className="wl-sr">Agenda</h1>
      <Flash search={searchParams} back={back} />
      <div className="dl-split">
        <section>
          <nav className="wl-period" aria-label="Mes">
            <a href={step(-1)} aria-label="Mes anterior">
              <Icon name="left" />
            </a>
            <span>
              {MONTHS_ES[Number(month.slice(5, 7)) - 1]} {month.slice(0, 4)}
            </span>
            <a href={step(1)} aria-label="Mes siguiente">
              <Icon name="right" />
            </a>
          </nav>
          <table className="dl-month">
            <thead>
              <tr>
                {WEEK.map((d) => (
                  <th key={d} scope="col" abbr={d}>
                    {d.slice(0, 2)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: grid.length / 7 }, (_, r) => grid.slice(r * 7, r * 7 + 7)).map((row) => (
                <tr key={row[0]}>
                  {row.map((d) => {
                    const n = dayItems(items, d).today.length;
                    return (
                      <td key={d}>
                        <a
                          href={`/daily/agenda?d=${d}`}
                          className={`${d.startsWith(month) ? '' : 'out'} ${d === today ? 'today' : ''}`}
                          aria-current={d === day ? 'date' : undefined}
                          aria-label={`${dayText(d, today)}${n ? `, ${n === 1 ? '1 cosa anotada' : `${n} cosas anotadas`}` : ''}`}
                        >
                          {Number(d.slice(8, 10))}
                          <span className="dl-dots">
                            {Array.from({ length: Math.min(3, n) }, (_, k) => (
                              // biome-ignore lint/suspicious/noArrayIndexKey: identical dots
                              <i key={k} />
                            ))}
                          </span>
                        </a>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="dl-day">
          <h2>{name}</h2>
          {list.length ? (
            <ul className="dl-list">
              {list.map((i) => (
                <Item key={i.id} i={i} day={day} back={back} canWrite={w.canWrite} />
              ))}
            </ul>
          ) : (
            <p className="wl-mute">No tienes nada anotado para este día.</p>
          )}
          {w.canWrite && (
            <p>
              <a href={`/daily/nuevo?d=${day}`}>Anotar algo para este día</a>
            </p>
          )}
        </section>
      </div>
    </>
  );
}
