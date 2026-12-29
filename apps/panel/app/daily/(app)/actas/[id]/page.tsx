import { clockText, dayText } from '@cuentasbot/conversation';
import { heySession } from '@/lib/hey';
import { getMeeting } from '@/lib/meetings';
import { todayBogota } from '@/lib/portal';
import { Icon } from '../../../../wallet/icons';
import { Empty, type Search, waLink } from '../../../../wallet/parts';
import { Submit } from '../../../../wallet/ui';
import { approveMeeting, meetingTasks } from '../../../actions';
import { Flash } from '../../../parts';

const longDate = (d: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', dateStyle: 'long' }).format(new Date(`${d}T12:00:00Z`));

export const metadata = { title: 'Acta' };

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Search;
}) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const m = await getMeeting(w, (await params).id);
  if (!m)
    return (
      <Empty title="Esa acta no está guardada">
        <a href="/daily/actas">Ver mis actas</a>
      </Empty>
    );
  const today = todayBogota();
  const x = m.minutes;
  const draft = m.status === 'draft';
  const file = (f: string) => `/daily/actas/${m.id}/archivo?f=${f}`;
  const facts: [string, string][] = [
    ['Fecha', longDate(x.date ?? m.recordedOn)],
    ...(x.place ? [['Lugar', x.place] as [string, string]] : []),
    ['Duración', `${m.minutesLong} min`],
    ['Asistentes', x.attendees.join('; ') || 'Por completar'],
    ...(x.extra ?? []).map((e): [string, string] => [e.label, e.value ?? 'En blanco']),
  ];
  return (
    <div className="wl-column">
      <a className="dl-back" href="/daily/actas">
        <Icon name="left" size={18} /> Actas
      </a>
      <h1>{x.title}</h1>
      <Flash search={searchParams} />
      {draft ? (
        <section className="dl-day">
          <p>
            Es un borrador. Revísalo: Pascal pudo entender mal un nombre, una cifra o una fecha. Para
            corregirlo, escríbele «mis actas» en WhatsApp, abre esta acta y toca <b>Corregir</b>.
          </p>
          <div className="dl-actions">
            {w.canWrite && (
              <form action={approveMeeting}>
                <input type="hidden" name="id" value={m.id} />
                <Submit>Aprobar acta</Submit>
              </form>
            )}
            <a className="wl-btn quiet" href={waLink('mis actas')} target="_blank" rel="noopener">
              Corregir en WhatsApp
            </a>
          </div>
        </section>
      ) : (
        <div className="dl-actions">
          <a className="wl-btn" href={file('pdf')} download>
            Descargar PDF
          </a>
          <a className="wl-btn quiet" href={file('word')} download>
            Descargar Word
          </a>
        </div>
      )}
      <article className="dl-doc">
        <dl className="dl-facts">
          {facts.map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <section>
          <h2>Resumen</h2>
          <p>{x.summary}</p>
        </section>
        {x.topics.length > 0 && (
          <section>
            <h2>Desarrollo</h2>
            {x.topics.map((t, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list; titles can repeat
              <section key={i}>
                <h3>
                  {i + 1}. {t.title}
                </h3>
                {t.points.map((pt, j) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
                  <p key={j}>{pt}</p>
                ))}
              </section>
            ))}
          </section>
        )}
        <List title="Decisiones" none="No se registraron decisiones." items={x.decisions} />
        <section>
          <h2>Compromisos</h2>
          {x.commitments.length ? (
            <ul>
              {x.commitments.map((c, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
                <li key={i}>
                  {c.what}
                  <span className="dl-who">
                    {[
                      c.who ?? 'Sin responsable',
                      c.date ? dayText(c.date, today) : 'sin fecha',
                      c.date && c.time && clockText(c.time),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No se registraron compromisos.</p>
          )}
          {!draft &&
            x.commitments.length > 0 &&
            (m.tasked ? (
              <p className="wl-mute">
                Ya están en <a href="/daily/tareas">tus tareas</a>.
              </p>
            ) : (
              w.canWrite && (
                <form action={meetingTasks}>
                  <input type="hidden" name="id" value={m.id} />
                  <Submit className="wl-btn quiet">Pasar a mis tareas</Submit>
                </form>
              )
            ))}
        </section>
        {x.doubts.length > 0 && <List title="Por aclarar" items={x.doubts} />}
        {m.transcript && (
          <section>
            <h2>Transcripción</h2>
            <p className="wl-mute">Es automática: no separa quién habla y puede tener errores.</p>
            <p>
              <a href={file('transcripcion')} download>
                Descargar la transcripción en Word
              </a>
            </p>
          </section>
        )}
      </article>
    </div>
  );
}

function List({ title, items, none }: { title: string; items: string[]; none?: string }) {
  return (
    <section>
      <h2>{title}</h2>
      {items.length ? (
        <ul>
          {items.map((t, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
            <li key={i}>{t}</li>
          ))}
        </ul>
      ) : (
        <p>{none}</p>
      )}
    </section>
  );
}
