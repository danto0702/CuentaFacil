import type { IsoDate } from '@cuentasbot/shared';
import { heySession } from '@/lib/hey';
import { listMeetings } from '@/lib/meetings';
import { todayBogota } from '@/lib/portal';
import { Icon } from '../../../wallet/icons';
import { Empty, type Search, waLink } from '../../../wallet/parts';
import { Flash, meetingDay } from '../../parts';

export const metadata = { title: 'Actas' };

/** What a recording without minutes is waiting for. */
const STATE = {
  waiting: ['Grabación sin confirmar', 'responde en WhatsApp si los asistentes estuvieron de acuerdo'],
  queued: ['Grabación en proceso', 'Pascal está preparando el borrador'],
  failed: ['Grabación sin acta', 'no se pudo hacer; toca «Intentar de nuevo» en WhatsApp'],
} as const;

export default async function MeetingsPage({ searchParams }: { searchParams: Search }) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const today = todayBogota();
  const all = await listMeetings(w);
  return (
    <div className="wl-column">
      <h1>Actas de reuniones</h1>
      <Flash search={searchParams} back="/daily/actas" />
      {all.length ? (
        <ul className="dl-list">
          {all.map((m) => {
            const when = `${meetingDay(m.date as IsoDate, today)} · ${m.minutesLong} min`;
            const state = m.status in STATE ? STATE[m.status as keyof typeof STATE] : null;
            return (
              <li className="dl-item" key={m.id}>
                <span className="ico" aria-hidden="true">
                  <Icon name={state ? 'clock' : 'doc'} size={20} />
                </span>
                {state ? (
                  <span>
                    <strong>{state[0]}</strong>
                    <br />
                    <small>
                      {when} · {state[1]}
                    </small>
                  </span>
                ) : (
                  <a href={`/daily/actas/${m.id}`}>
                    <strong>{m.title}</strong>
                    <small>
                      {when}
                      {m.status === 'draft' && ' · borrador por aprobar'}
                    </small>
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="Todavía no tienes actas">
          Graba tu reunión, envíale el audio a Pascal y él te prepara el acta.
        </Empty>
      )}
      <div className="dl-actions">
        <a className="wl-btn" href={waLink('quiero hacer un acta')} target="_blank" rel="noopener">
          Hacer un acta
        </a>
        <a className="wl-btn quiet" href={waLink('configurar acta')} target="_blank" rel="noopener">
          Usar mi formato
        </a>
      </div>
      {all.length > 0 && (
        <p className="wl-mute">
          Borramos la grabación a los 30 días, y el acta y la transcripción a los 24 meses.
        </p>
      )}
    </div>
  );
}
