import { dayItems, dayText } from '@cuentasbot/conversation';
import { addDays } from '@cuentasbot/shared';
import { listOpen } from '@/lib/daily';
import { heySession } from '@/lib/hey';
import { todayBogota } from '@/lib/portal';
import { Empty, type Search } from '../../wallet/parts';
import { Submit } from '../../wallet/ui';
import { moveToToday, quickAdd } from '../actions';
import { Flash, Item, upper } from '../parts';

export const metadata = { title: 'Hoy' };

export default async function TodayPage({ searchParams }: { searchParams: Search }) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const today = todayBogota();
  const items = await listOpen(w, today);
  const { today: now, late } = dayItems(items, today);
  const week = Array.from({ length: 6 }, (_, k) => addDays(today, k + 1))
    .map((d) => ({ d, list: dayItems(items, d).today }))
    .filter((x) => x.list.length);
  const undated = items.filter((i) => !i.onDate).length;
  return (
    <div className="wl-column">
      <h1>{upper(dayText(today, addDays(today, -7)))}</h1>
      <Flash search={searchParams} />
      {w.canWrite && (
        <form action={quickAdd} className="dl-quick">
          <input type="hidden" name="date" value={today} />
          <input
            name="title"
            maxLength={200}
            required
            placeholder="Algo para hoy"
            aria-label="Tarea para hoy"
            autoComplete="off"
          />
          <Submit>Agregar</Submit>
        </form>
      )}
      {late.length > 0 && (
        <section className="dl-day">
          <h2>Pendiente de antes</h2>
          <ul className="dl-list">
            {late.map((i) => (
              <Item
                key={i.id}
                i={i}
                day={i.onDate}
                back="/daily"
                when={dayText(i.onDate!, today)}
                canWrite={w.canWrite}
              >
                {w.canWrite && (
                  <form action={moveToToday}>
                    <input type="hidden" name="id" value={i.id} />
                    <Submit className="wl-link" pending="Pasando…" label={`Pasar ${i.title} a hoy`}>
                      Para hoy
                    </Submit>
                  </form>
                )}
              </Item>
            ))}
          </ul>
        </section>
      )}
      <section className="dl-day">
        <h2>Hoy</h2>
        {now.length ? (
          <ul className="dl-list">
            {now.map((i) => (
              <Item key={i.id} i={i} day={today} back="/daily" canWrite={w.canWrite} />
            ))}
          </ul>
        ) : (
          <Empty title="No tienes nada para hoy">
            Cuéntale a Pascal «recuérdame llamar al banco a las 3» o anótalo aquí.
          </Empty>
        )}
      </section>
      {week.map(({ d, list }) => (
        <section className="dl-day" key={d}>
          <h2>{upper(dayText(d, today))}</h2>
          <ul className="dl-list">
            {list.map((i) => (
              <Item key={i.id} i={i} day={d} back="/daily" canWrite={w.canWrite} />
            ))}
          </ul>
        </section>
      ))}
      {undated > 0 && (
        <p>
          <a href="/daily/tareas">
            {undated === 1 ? 'Ver 1 tarea sin fecha' : `Ver ${undated} tareas sin fecha`}
          </a>
        </p>
      )}
    </div>
  );
}
