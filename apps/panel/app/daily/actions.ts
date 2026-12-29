'use server';
import { randomUUID } from 'node:crypto';
import { commitmentItems, type DailyItem, nextReminder } from '@cuentasbot/conversation';
import { type IsoDate, nextOccurrence, parseRrule, type Repeat, toRrule, weekday } from '@cuentasbot/shared';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getItem, isDay } from '@/lib/daily';
import { type HeySession, heySession } from '@/lib/hey';
import { getMeeting, updateMeeting } from '@/lib/meetings';
import { todayBogota } from '@/lib/portal';
import { parsePrefs, WALLET_PREFS_COOKIE } from '@/lib/wallet-prefs';

/** Daily dashboard actions (ADR-094). Paths carry /daily, so the site works under any host (proxy.ts). */
const s = (form: FormData, k: string) => String(form.get(k) ?? '').trim();

function go(path: string, msg?: string, kind: 'ok' | 'error' = 'ok', extra = ''): never {
  if (!msg) redirect(path);
  redirect(`${path}${path.includes('?') ? '&' : '?'}${kind}=${encodeURIComponent(msg)}${extra}`);
}
/** Page the button was on: only paths of this site. */
const back = (form: FormData) => {
  const p = s(form, 'back');
  return /^\/(?!\/)[\w/?=&%.-]*$/.test(p) ? p : '/daily';
};

async function writer(): Promise<HeySession> {
  const w = await heySession('/daily');
  if (!w.canWrite)
    go('/daily', 'Tu tiempo de Hey Pascal terminó: puedes ver tu agenda, pero no cambiarla.', 'error');
  return w;
}

const toRow = (i: DailyItem) => ({
  id: i.id,
  user_id: i.userId,
  kind: i.kind,
  title: i.title,
  list: i.list,
  on_date: i.onDate,
  at_time: i.atTime,
  place: i.place,
  repeat: i.repeat,
  closed: i.closed,
  remind_before: i.remindBefore,
  remind_at: i.remindAt,
  status: i.status,
  updated_at: new Date().toISOString(),
});

async function store(w: HeySession, i: DailyItem, path: string): Promise<void> {
  const { error } = await w.sb.from('daily_items').upsert(toRow({ ...i, userId: w.me }));
  if (error) go(path, 'No pude guardar el cambio. Intenta de nuevo.', 'error');
  revalidatePath('/daily', 'layout');
}

const clean = (v: string, max: number) => v.replace(/\s+/g, ' ').slice(0, max).trim();

/** The repetition chosen in the form. «nth» and «last» take the weekday from the date. */
function repetition(form: FormData, date: IsoDate, old: DailyItem | null): string | null {
  const kind = s(form, 'repeat');
  const interval = Math.min(99, Math.max(1, Math.trunc(Number(s(form, 'every'))) || 1));
  const base: Repeat = { every: 'day', interval, weekdays: [], nth: null };
  if (kind === 'day') return toRrule(base);
  if (kind === 'week') {
    const days = [...new Set(form.getAll('wd').map(Number))].filter((d) => d >= 1 && d <= 7);
    return toRrule({
      ...base,
      every: 'week',
      weekdays: (days.length ? days : [weekday(date)]).sort((a, b) => a - b),
    });
  }
  if (kind === 'month') return toRrule({ ...base, every: 'month' });
  if (kind === 'year') return toRrule({ ...base, every: 'year' });
  if (kind === 'nth' || kind === 'last') {
    // Said in the chat with several days («el primer lunes y martes»): kept while the date stays.
    const was = old?.repeat && old.onDate === date ? parseRrule(old.repeat) : null;
    if (was?.nth && was.nth < 0 === (kind === 'last')) return toRrule({ ...was, interval });
    const nth = kind === 'last' ? -1 : Math.ceil(Number(date.slice(8, 10)) / 7);
    return toRrule({ ...base, every: 'month', weekdays: [weekday(date)], nth });
  }
  return null;
}

export async function saveItem(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const old = id ? await getItem(w, id) : null;
  if (id && !old) go('/daily', 'Eso ya no está en tu agenda.', 'error');
  const path = old ? `/daily/anotado/${old.id}` : '/daily/nuevo';
  const kind = s(form, 'kind') === 'event' ? 'event' : 'task';
  const title = clean(s(form, 'title'), 200);
  if (!title) go(path, 'Escribe qué tienes que hacer.', 'error');
  const day = s(form, 'date');
  if (day && !isDay(day)) go(path, 'Elige una fecha válida.', 'error');
  const time = s(form, 'time').slice(0, 5);
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) go(path, 'Elige una hora válida.', 'error');
  if (!day && (kind === 'event' || time || s(form, 'repeat')))
    go(path, 'Elige el día. Solo una tarea sin hora puede quedar sin fecha.', 'error');
  let onDate = (day || null) as IsoDate | null;
  const repeat = onDate ? repetition(form, onDate, old) : null;
  // «Cada lunes» chosen on a Wednesday starts next Monday.
  if (onDate && repeat) onDate = nextOccurrence(onDate, parseRrule(repeat), onDate) ?? onDate;
  const remind = s(form, 'remind');
  const before = Number(remind);
  const item: DailyItem = {
    id: old?.id ?? randomUUID(),
    userId: w.me,
    kind,
    title,
    list: kind === 'task' ? clean(s(form, 'list').toLowerCase(), 40) || null : null,
    onDate,
    atTime: time || null,
    place: clean(s(form, 'place'), 120) || null,
    repeat,
    closed: repeat && old ? old.closed : [],
    remindBefore:
      time && remind !== '' && Number.isInteger(before) && before >= 0 && before <= 20160 ? before : null,
    remindAt: null,
    status: old?.status ?? 'open',
  };
  const now = new Date();
  const same =
    old &&
    old.onDate === item.onDate &&
    old.atTime === item.atTime &&
    old.repeat === item.repeat &&
    old.remindBefore === item.remindBefore;
  // Only the text changed: a notice postponed from WhatsApp stays as it was.
  item.remindAt = same ? old.remindAt : nextReminder(item, now);
  await store(w, item, path);
  const missed = !same && item.atTime && item.remindBefore !== null && !item.remindAt;
  const said = old ? 'Guardé el cambio.' : `Anoté «${title}».`;
  go(
    onDate ? `/daily/agenda?d=${onDate < todayBogota() && repeat ? todayBogota() : onDate}` : '/daily/tareas',
    missed ? `${said} La hora del aviso ya pasó, así que no te aviso.` : said,
  );
}

/** The draft is right as it is (ADR-101). */
export async function approveMeeting(form: FormData): Promise<void> {
  const w = await writer();
  const m = await getMeeting(w, s(form, 'id'));
  if (!m) go('/daily/actas', 'Esa acta ya no está guardada.', 'error');
  const path = `/daily/actas/${m.id}`;
  if (!(await updateMeeting(w, m.id, { status: 'approved' }, { status: 'draft' })))
    go(path, 'Esa acta ya estaba aprobada.');
  revalidatePath('/daily', 'layout');
  go(path, 'Aprobaste el acta. Ya la puedes descargar.');
}

/** The commitments of the minutes, as tasks: once, here or in WhatsApp. */
export async function meetingTasks(form: FormData): Promise<void> {
  const w = await writer();
  const m = await getMeeting(w, s(form, 'id'));
  if (!m) go('/daily/actas', 'Esa acta ya no está guardada.', 'error');
  const path = `/daily/actas/${m.id}`;
  if (m.status !== 'approved' || !m.minutes.commitments.length) go(path);
  // Taken first, so that two clicks do not write them down twice.
  if (!(await updateMeeting(w, m.id, { tasked: true }, { tasked: false })))
    go(path, 'Esos compromisos ya están en tus tareas.');
  const now = new Date();
  const items = commitmentItems(m.minutes, w.name).map((c): DailyItem => {
    const item: DailyItem = {
      id: randomUUID(),
      userId: w.me,
      kind: 'task',
      title: c.title,
      list: null,
      onDate: c.date,
      atTime: c.time,
      place: null,
      repeat: null,
      closed: [],
      remindBefore: c.time ? 0 : null,
      remindAt: null,
      status: 'open',
    };
    return { ...item, remindAt: nextReminder(item, now) };
  });
  const { error } = await w.sb.from('daily_items').insert(items.map(toRow));
  if (error) {
    await updateMeeting(w, m.id, { tasked: false }, { tasked: true });
    go(path, 'No pude anotar los compromisos. Intenta de nuevo.', 'error');
  }
  revalidatePath('/daily', 'layout');
  go(
    path,
    items.length === 1
      ? 'Anoté el compromiso en tus tareas.'
      : `Anoté ${items.length} compromisos en tus tareas.`,
  );
}

/** One line in a list: «huevos». */
export async function quickAdd(form: FormData): Promise<void> {
  const w = await writer();
  const path = back(form);
  const title = clean(s(form, 'title'), 200);
  if (!title) go(path, 'Escribe qué quieres anotar.', 'error');
  const day = s(form, 'date');
  await store(
    w,
    {
      id: randomUUID(),
      userId: w.me,
      kind: 'task',
      title,
      list: clean(s(form, 'list').toLowerCase(), 40) || null,
      onDate: isDay(day) ? day : null,
      atTime: null,
      place: null,
      repeat: null,
      closed: [],
      remindBefore: null,
      remindAt: null,
      status: 'open',
    },
    path,
  );
  go(path, `Anoté «${title}».`);
}

/** Done or removed: the whole item, or one day of something repeated. */
export async function closeItem(form: FormData): Promise<void> {
  const w = await writer();
  const path = back(form);
  const i = await getItem(w, s(form, 'id'));
  if (!i) go(path, 'Eso ya no está en tu agenda.', 'error');
  const done = s(form, 'to') === 'done';
  const day = s(form, 'day');
  const one = i.repeat && isDay(day) ? day : null;
  if (i.status !== 'open' || (one && i.closed.includes(one)))
    go(path, `«${i.title}» ya no estaba pendiente.`);
  const next: DailyItem = one
    ? { ...i, closed: [...i.closed, one] }
    : { ...i, status: done ? 'done' : 'cancelled' };
  next.remindAt = nextReminder(next, new Date());
  await store(w, next, path);
  go(
    path,
    done ? `¡Listo! «${i.title}»` : `Quité «${i.title}»${one ? ' solo ese día' : ''}.`,
    'ok',
    `&deshacer=${i.id}${one ? `&dia=${one}` : ''}`,
  );
}

export async function reopenItem(form: FormData): Promise<void> {
  const w = await writer();
  const path = back(form);
  const i = await getItem(w, s(form, 'id'));
  if (!i) go(path, 'Eso ya no está en tu agenda.', 'error');
  const day = s(form, 'day');
  const next: DailyItem = day
    ? { ...i, closed: i.closed.filter((d) => d !== day) }
    : { ...i, status: 'open' };
  next.remindAt = nextReminder(next, new Date());
  await store(w, next, path);
  go(path, `«${i.title}» sigue pendiente.`);
}

/** Something left from before: to today, keeping its time. */
export async function moveToToday(form: FormData): Promise<void> {
  const w = await writer();
  const path = back(form);
  const i = await getItem(w, s(form, 'id'));
  if (!i || i.repeat || i.status !== 'open') go(path, 'Eso ya no está pendiente.', 'error');
  const next: DailyItem = { ...i, onDate: todayBogota() };
  next.remindAt = nextReminder(next, new Date());
  await store(w, next, path);
  go(path, `«${i.title}» quedó para hoy.`);
}

export async function saveSummary(form: FormData): Promise<void> {
  const w = await writer();
  const { error } = await w.sb
    .from('daily_settings')
    .upsert({ user_id: w.me, summary: form.get('summary') === 'on' });
  if (error) go('/daily/ajustes', 'No pude guardar el cambio. Intenta de nuevo.', 'error');
  revalidatePath('/daily', 'layout');
  go('/daily/ajustes', 'Guardé el cambio.');
}

/** Same look options as Wallet, kept on the device. */
export async function saveLook(form: FormData): Promise<void> {
  const jar = await cookies();
  const next = parsePrefs(
    JSON.stringify({
      ...parsePrefs(jar.get(WALLET_PREFS_COOKIE)?.value),
      theme: s(form, 'theme'),
      accent: s(form, 'accent'),
      compact: form.get('compact') === 'on',
    }),
  );
  jar.set(WALLET_PREFS_COOKIE, JSON.stringify(next), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath('/daily', 'layout');
  go('/daily/ajustes', 'Guardé cómo quieres ver tu Daily.');
}
