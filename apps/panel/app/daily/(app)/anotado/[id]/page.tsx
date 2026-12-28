import { clockText, dayText } from '@cuentasbot/conversation';
import { parseRrule } from '@cuentasbot/shared';
import { getItem, isDay, listOpen, nextDay } from '@/lib/daily';
import { heySession } from '@/lib/hey';
import { todayBogota } from '@/lib/portal';
import { Empty, one, type Search } from '../../../../wallet/parts';
import { Submit } from '../../../../wallet/ui';
import { closeItem, reopenItem } from '../../../actions';
import { Flash, repeats, upper } from '../../../parts';
import { ItemForm } from '../../../ui';

export const metadata = { title: 'Lo que anotaste' };

export default async function ItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Search;
}) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const today = todayBogota();
  const [i, items] = await Promise.all([getItem(w, (await params).id), listOpen(w, today)]);
  if (!i)
    return (
      <Empty title="Eso ya no está en tu agenda">
        <a href="/daily">Volver a hoy</a>
      </Empty>
    );
  const said = one((await searchParams).dia) ?? '';
  const day = i.repeat ? (isDay(said) && !i.closed.includes(said) ? said : nextDay(i, today)) : i.onDate;
  const r = i.repeat ? parseRrule(i.repeat) : null;
  const when = [day && dayText(day, today), i.atTime && clockText(i.atTime), i.place, repeats(i)]
    .filter(Boolean)
    .join(' · ');
  const button = (to: 'done' | 'remove', label: string, oneDay: boolean, look = 'quiet') => (
    <form action={closeItem}>
      <input type="hidden" name="id" value={i.id} />
      <input type="hidden" name="to" value={to} />
      <input type="hidden" name="day" value={oneDay && day ? day : ''} />
      <input type="hidden" name="back" value={i.onDate ? '/daily' : '/daily/tareas'} />
      <Submit className={`wl-btn ${look}`}>{label}</Submit>
    </form>
  );
  return (
    <div className="wl-column">
      <h1>{i.title}</h1>
      <Flash search={searchParams} />
      {when && <p className="wl-mute">{upper(when)}</p>}
      {i.status !== 'open' ? (
        <section className="dl-day">
          <p>{i.status === 'done' ? 'Ya la marcaste como hecha.' : 'La quitaste de tu agenda.'}</p>
          {w.canWrite && (
            <form action={reopenItem}>
              <input type="hidden" name="id" value={i.id} />
              <Submit>Dejar pendiente</Submit>
            </form>
          )}
        </section>
      ) : (
        w.canWrite && (
          <>
            <div className="dl-actions">
              {i.kind === 'task' &&
                button('done', i.repeat && day ? `Hecha ${on(dayText(day, today))}` : 'Ya la hice', true, '')}
              {i.repeat && day && button('remove', `Quitar solo ${on(dayText(day, today))}`, true)}
            </div>
            <section className="wl-block">
              <h2>{i.repeat ? 'Cambiar todas las veces' : 'Cambiar'}</h2>
              <ItemForm
                key={`${i.onDate}${i.atTime}${i.repeat}${i.remindBefore}${i.title}`}
                v={{
                  id: i.id,
                  kind: i.kind,
                  title: i.title,
                  date: i.onDate ?? '',
                  time: i.atTime ?? '',
                  place: i.place ?? '',
                  list: i.list ?? '',
                  repeat: r ? (r.nth ? (r.nth < 0 ? 'last' : 'nth') : r.every) : '',
                  every: r?.interval ?? 1,
                  weekdays: r?.every === 'week' ? r.weekdays : [],
                  remind: i.atTime ? (i.remindBefore === null ? '' : String(i.remindBefore)) : null,
                }}
                lists={[...new Set(items.flatMap((x) => x.list ?? []))]}
              />
            </section>
            <div className="wl-danger">
              {button('remove', i.repeat ? 'Quitar todas las veces' : 'Quitar de mi agenda', false, 'bad')}
            </div>
          </>
        )
      )}
    </div>
  );
}
/** «hoy», «mañana», «el lunes 4 de enero». */
const on = (t: string) => (/^(hoy|mañana|ayer)$/.test(t) ? t : `el ${t}`);
