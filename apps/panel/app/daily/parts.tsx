import { clockText, type DailyItem, dayText, repeatText } from '@cuentasbot/conversation';
import { type IsoDate, parseRrule } from '@cuentasbot/shared';
import type { ReactNode } from 'react';
import { Icon } from '../wallet/icons';
import { one, type Search } from '../wallet/parts';
import { Submit } from '../wallet/ui';
import { closeItem, reopenItem } from './actions';

export function Brand() {
  return (
    <a className="wl-brand" href="/daily">
      <Icon name="calendar" size={24} />
      <span>
        Pascal <b>Daily</b>
      </span>
    </a>
  );
}

export function Legal() {
  return (
    <footer className="wl-foot">
      Pascal Daily de PascalIA ·{' '}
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

/** Result of the last action; after finishing or removing something, the way back. */
export async function Flash({ search, back = '/daily' }: { search: Search; back?: string }) {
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
        <form action={reopenItem}>
          <input type="hidden" name="id" value={undo} />
          <input type="hidden" name="day" value={one(sp.dia) ?? ''} />
          <input type="hidden" name="back" value={back} />
          <button type="submit" className="wl-link">
            Deshacer
          </button>
        </form>
      )}
    </div>
  );
}

export const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Day of a meeting: unlike the agenda, it can be from another year. */
export const meetingDay = (d: IsoDate, today: IsoDate): string => {
  const text = dayText(d, today);
  return upper(
    d < today && d.slice(0, 4) !== today.slice(0, 4) && text !== 'ayer'
      ? `${text} de ${d.slice(0, 4)}`
      : text,
  );
};
export const repeats = (i: DailyItem): string | null => {
  const r = i.repeat ? parseRrule(i.repeat) : null;
  return r && i.onDate ? repeatText(r, i.onDate) : null;
};

/** `day`: the day this line is on (for something repeated, the one that «done» closes). */
export function Item({
  i,
  day,
  back,
  when,
  canWrite,
  hideList,
  children,
}: {
  i: DailyItem;
  day: IsoDate | null;
  back: string;
  when?: string | null;
  canWrite: boolean;
  hideList?: boolean;
  children?: ReactNode;
}) {
  const detail = [
    when,
    i.atTime && clockText(i.atTime),
    i.place,
    !hideList && i.list && `lista ${i.list}`,
    repeats(i),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <li className="dl-item">
      {i.kind === 'task' && canWrite ? (
        <form action={closeItem}>
          <input type="hidden" name="id" value={i.id} />
          <input type="hidden" name="to" value="done" />
          <input type="hidden" name="day" value={day ?? ''} />
          <input type="hidden" name="back" value={back} />
          <Submit className="dl-check" pending={<Icon name="check" size={18} />} label={`Ya hice ${i.title}`}>
            <Icon name="check" size={18} />
          </Submit>
        </form>
      ) : (
        <span className="ico" aria-hidden="true">
          <Icon name={i.kind === 'task' ? 'tasks' : i.atTime ? 'clock' : 'calendar'} size={20} />
        </span>
      )}
      <a href={`/daily/anotado/${i.id}${i.repeat && day ? `?dia=${day}` : ''}`}>
        <strong>{i.title}</strong>
        {detail && <small>{upper(detail)}</small>}
      </a>
      {children}
    </li>
  );
}
