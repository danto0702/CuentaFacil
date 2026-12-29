import { type DailyItem, dayText } from '@cuentasbot/conversation';
import { listOpen, nextDay } from '@/lib/daily';
import { heySession } from '@/lib/hey';
import { todayBogota } from '@/lib/portal';
import { Empty, type Search } from '../../../wallet/parts';
import { Submit } from '../../../wallet/ui';
import { quickAdd } from '../../actions';
import { Flash, Item, upper } from '../../parts';

export const metadata = { title: 'Tareas y listas' };

function Add({ list }: { list: string | null }) {
  const label = list ? `Agregar a ${list}` : 'Agregar una tarea';
  return (
    <form action={quickAdd} className="dl-quick">
      <input type="hidden" name="back" value="/daily/tareas" />
      {list && <input type="hidden" name="list" value={list} />}
      <input
        name="title"
        maxLength={200}
        required
        placeholder={label}
        aria-label={label}
        autoComplete="off"
      />
      <Submit>Agregar</Submit>
    </form>
  );
}

export default async function TasksPage({ searchParams }: { searchParams: Search }) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const today = todayBogota();
  const tasks = (await listOpen(w, today))
    .filter((i) => i.kind === 'task')
    .map((i) => ({ i, d: nextDay(i, today) }))
    .sort(
      (a, b) =>
        (a.d ?? '9999').localeCompare(b.d ?? '9999') ||
        (a.i.atTime ?? '99').localeCompare(b.i.atTime ?? '99') ||
        a.i.title.localeCompare(b.i.title, 'es'),
    );
  const lists = [...new Set(tasks.flatMap((t) => t.i.list ?? []))].sort((a, b) => a.localeCompare(b, 'es'));
  const rows = (of: { i: DailyItem; d: ReturnType<typeof nextDay> }[]) => (
    <ul className="dl-list">
      {of.map(({ i, d }) => (
        <Item
          key={i.id}
          i={i}
          day={d}
          back="/daily/tareas"
          when={d && dayText(d, today)}
          canWrite={w.canWrite}
          hideList
        />
      ))}
    </ul>
  );
  const loose = tasks.filter((t) => !t.i.list);
  return (
    <div className="wl-column">
      <h1>Tareas y listas</h1>
      <Flash search={searchParams} back="/daily/tareas" />
      <section className="dl-day">
        {lists.length > 0 && <h2>Tareas</h2>}
        {w.canWrite && <Add list={null} />}
        {loose.length > 0 && rows(loose)}
        {!tasks.length && (
          <Empty title="No tienes tareas pendientes">
            Dile a Pascal «agrega huevos y pan a la lista de mercado», o escribe una tarea aquí.
          </Empty>
        )}
      </section>
      {lists.map((l) => (
        <section className="dl-day" key={l}>
          <h2>{upper(l)}</h2>
          {w.canWrite && <Add list={l} />}
          {rows(tasks.filter((t) => t.i.list === l))}
        </section>
      ))}
      <p>
        <a href="/daily/hechas">Ver lo que ya hiciste</a>
      </p>
    </div>
  );
}
