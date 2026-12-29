import { dayText } from '@cuentasbot/conversation';
import { listClosed } from '@/lib/daily';
import { heySession } from '@/lib/hey';
import { todayBogota } from '@/lib/portal';
import { Icon } from '../../../wallet/icons';
import { Empty, type Search } from '../../../wallet/parts';
import { Submit } from '../../../wallet/ui';
import { reopenItem } from '../../actions';
import { Flash } from '../../parts';

export const metadata = { title: 'Hechas' };

export default async function DonePage({ searchParams }: { searchParams: Search }) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const today = todayBogota();
  const all = await listClosed(w);
  const groups = [
    ['Hechas', all.filter((i) => i.status === 'done')],
    ['Quitadas', all.filter((i) => i.status === 'cancelled')],
  ] as const;
  return (
    <div className="wl-column">
      <a className="dl-back" href="/daily/tareas">
        <Icon name="left" size={18} /> Tareas
      </a>
      <h1>Lo que ya hiciste</h1>
      <Flash search={searchParams} back="/daily/hechas" />
      {!all.length && (
        <Empty title="Todavía no hay nada aquí">
          Cuando marques una tarea como hecha, queda guardada en esta página.
        </Empty>
      )}
      {groups.map(
        ([name, list]) =>
          list.length > 0 && (
            <section className="dl-day" key={name}>
              <h2>{name}</h2>
              <ul className="dl-list">
                {list.map((i) => (
                  <li className="dl-item" key={i.id}>
                    <span className="ico" aria-hidden="true">
                      <Icon
                        name={i.kind === 'event' ? 'calendar' : i.status === 'done' ? 'check' : 'tasks'}
                        size={20}
                      />
                    </span>
                    <span>
                      <strong>{i.title}</strong>
                      <br />
                      <small>
                        {name === 'Hechas' ? 'Hecha' : 'Quitada'}{' '}
                        {i.closedOn === today || dayText(i.closedOn, today) === 'ayer' ? '' : 'el '}
                        {dayText(i.closedOn, today)}
                        {i.list && ` · lista ${i.list}`}
                      </small>
                    </span>
                    {w.canWrite && (
                      <form action={reopenItem}>
                        <input type="hidden" name="id" value={i.id} />
                        <input type="hidden" name="back" value="/daily/hechas" />
                        <Submit className="wl-link" pending="Guardando…" label={`Dejar pendiente ${i.title}`}>
                          Dejar pendiente
                        </Submit>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {all.length > 0 && <p className="wl-mute">Se ven las últimas 100. Las borramos a los 24 meses.</p>}
    </div>
  );
}
