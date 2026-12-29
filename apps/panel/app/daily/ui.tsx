'use client';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../wallet/icons';
import { Submit } from '../wallet/ui';
import { saveItem } from './actions';

const TABS = [
  ['/daily', 'Hoy', 'sun'],
  ['/daily/agenda', 'Agenda', 'calendar'],
  ['/daily/nuevo', 'Anotar', 'plus'],
  ['/daily/tareas', 'Tareas', 'tasks'],
  ['/daily/actas', 'Actas', 'doc'],
] as const;

export function Tabs() {
  const path = `/daily${(usePathname() ?? '').replace(/^\/daily(?=\/|$)/, '')}`.replace(/\/$/, '');
  return (
    <nav className="wl-tabs" aria-label="Secciones">
      {TABS.map(([href, label, icon]) => (
        <a
          key={href}
          href={href}
          className={icon === 'plus' ? 'add' : undefined}
          aria-current={
            href === path || (href !== '/daily' && path.startsWith(`${href}/`)) ? 'page' : undefined
          }
        >
          <Icon name={icon} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const NTH = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto'];
const UNIT: Record<string, [string, string]> = {
  day: ['día', 'días'],
  week: ['semana', 'semanas'],
  month: ['mes', 'meses'],
  nth: ['mes', 'meses'],
  last: ['mes', 'meses'],
  year: ['año', 'años'],
};
const NOTICE: [string, string][] = [
  ['', 'No avisarme'],
  ['0', 'A la hora exacta'],
  ['10', '10 minutos antes'],
  ['30', '30 minutos antes'],
  ['60', '1 hora antes'],
  ['120', '2 horas antes'],
  ['1440', '1 día antes'],
];

export interface FormValues {
  id?: string;
  kind: 'event' | 'task';
  title: string;
  date: string;
  time: string;
  place: string;
  list: string;
  repeat: string;
  every: number;
  weekdays: number[];
  /** Minutes before, «» for none, null when it was never chosen. */
  remind: string | null;
}

export function ItemForm({ v, lists }: { v: FormValues; lists: string[] }) {
  const [kind, setKind] = useState(v.kind);
  const [date, setDate] = useState(v.date);
  const [time, setTime] = useState(v.time);
  const [repeat, setRepeat] = useState(v.repeat);
  const [every, setEvery] = useState(String(v.every));
  const [chosen, setChosen] = useState(v.remind);
  // Until the person chooses: a meeting half an hour before, a task at its time. Same as in the chat.
  const remind = chosen ?? (kind === 'event' ? '30' : '0');
  const at = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00Z`) : null;
  const wd = at ? at.getUTCDay() || 7 : null;
  const nth = at ? Math.ceil(at.getUTCDate() / 7) : null;
  const notices = NOTICE.some(([n]) => n === remind)
    ? NOTICE
    : [...NOTICE, [remind, `${remind} minutos antes`] as [string, string]];
  return (
    <form action={saveItem} className="wl-form">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <fieldset className="wl-kinds">
        <legend className="wl-sr">Qué es</legend>
        {(
          [
            ['task', 'Tarea'],
            ['event', 'Cita o reunión'],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <label>
        {kind === 'task' ? '¿Qué tienes que hacer?' : '¿Qué es?'}
        <input
          name="title"
          defaultValue={v.title}
          maxLength={200}
          required
          autoComplete="off"
          placeholder={kind === 'task' ? 'Llamar al banco' : 'Reunión con Ana'}
        />
      </label>
      <div className="dl-two">
        <label>
          {kind === 'task' ? 'Día (opcional)' : 'Día'}
          <input
            type="date"
            name="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required={kind === 'event' || !!time || !!repeat}
          />
        </label>
        <label>
          Hora (opcional)
          <input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      {time && (
        <label>
          Aviso por WhatsApp
          <select name="remind" value={remind} onChange={(e) => setChosen(e.target.value)}>
            {notices.map(([n, label]) => (
              <option key={n} value={n}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Se repite
        <select name="repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
          <option value="">No se repite</option>
          <option value="day">Por días</option>
          <option value="week">Por semanas</option>
          <option value="month">Cada mes, el mismo día{at ? ` (el ${at.getUTCDate()})` : ''}</option>
          <option value="nth">
            {wd && nth
              ? `Cada mes, el ${NTH[nth - 1]} ${DAYS[wd - 1]}`
              : 'Cada mes, el mismo día de la semana'}
          </option>
          <option value="last">
            {wd ? `Cada mes, el último ${DAYS[wd - 1]}` : 'Cada mes, el último de esa semana'}
          </option>
          <option value="year">Cada año</option>
        </select>
      </label>
      {repeat && (
        <label>
          Cada cuánto
          <span className="dl-every">
            <input
              type="number"
              name="every"
              min={1}
              max={99}
              value={every}
              onChange={(e) => setEvery(e.target.value)}
              inputMode="numeric"
              required
            />
            {UNIT[repeat]![every === '1' ? 0 : 1]}
          </span>
        </label>
      )}
      {repeat === 'week' && (
        <fieldset className="wl-kinds dl-week">
          <legend>Qué días</legend>
          {DAYS.map((d, i) => (
            <label key={`${d}${v.weekdays.length ? '' : wd}`}>
              <input
                type="checkbox"
                name="wd"
                value={i + 1}
                defaultChecked={v.weekdays.length ? v.weekdays.includes(i + 1) : wd === i + 1}
                aria-label={d}
              />
              <span aria-hidden="true">{d.slice(0, 2)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <label>
        Lugar (opcional)
        <input name="place" defaultValue={v.place} maxLength={120} autoComplete="off" />
      </label>
      {kind === 'task' && (
        <label>
          Lista (opcional)
          <input
            name="list"
            defaultValue={v.list}
            maxLength={40}
            list="listas"
            placeholder="mercado"
            autoComplete="off"
          />
          <datalist id="listas">
            {lists.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </label>
      )}
      <Submit>{v.id ? 'Guardar cambios' : 'Anotar'}</Submit>
    </form>
  );
}
