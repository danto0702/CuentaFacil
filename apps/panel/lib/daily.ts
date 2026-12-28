import 'server-only';
import type { DailyItem } from '@cuentasbot/conversation';
import { addDays, type IsoDate, nextOccurrence, parseRrule } from '@cuentasbot/shared';
import type { HeySession } from './hey';

/**
 * Pascal Daily dashboard (ADR-094). Personal, like Wallet: every query filters by the person's id as well as by
 * RLS, because a web account that is also superadmin must still see only its own agenda.
 */
export const isId = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
export const isDay = (v: string): v is IsoDate => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T12:00:00Z`);
  // «2027-02-30» parses as March: it has to come back the same.
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

type Row = Record<string, unknown>;
const toItem = (r: Row): DailyItem => ({
  id: r.id as string,
  userId: r.user_id as string,
  kind: r.kind as DailyItem['kind'],
  title: r.title as string,
  list: (r.list as string | null) ?? null,
  onDate: (r.on_date as IsoDate | null) ?? null,
  atTime: (r.at_time as string | null)?.slice(0, 5) ?? null,
  place: (r.place as string | null) ?? null,
  repeat: (r.repeat as string | null) ?? null,
  closed: (r.closed as IsoDate[] | null) ?? [],
  remindBefore: (r.remind_before as number | null) ?? null,
  remindAt: (r.remind_at as string | null) ?? null,
  status: r.status as DailyItem['status'],
});

/** Open items: every task and repeated one, and the single events from a day on. */
export async function listOpen(w: HeySession, since: IsoDate): Promise<DailyItem[]> {
  const { data, error } = await w.sb
    .from('daily_items')
    .select('*')
    .eq('user_id', w.me)
    .eq('status', 'open')
    .or(`kind.eq.task,repeat.not.is.null,on_date.gte.${since}`)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data.map(toItem);
}

/** What was finished or removed, the latest first. */
export async function listClosed(w: HeySession): Promise<(DailyItem & { closedOn: IsoDate })[]> {
  const { data, error } = await w.sb
    .from('daily_items')
    .select('*')
    .eq('user_id', w.me)
    .neq('status', 'open')
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data.map((r) => ({
    ...toItem(r),
    closedOn: new Date(Date.parse(r.updated_at) - 5 * 3600_000).toISOString().slice(0, 10) as IsoDate,
  }));
}

export async function getItem(w: HeySession, id: string): Promise<DailyItem | null> {
  if (!isId(id)) return null;
  const { data, error } = await w.sb
    .from('daily_items')
    .select('*')
    .eq('user_id', w.me)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data && toItem(data);
}

export async function morningSummary(w: HeySession): Promise<boolean> {
  const { data, error } = await w.sb
    .from('daily_settings')
    .select('summary')
    .eq('user_id', w.me)
    .maybeSingle();
  if (error) throw error;
  return data?.summary ?? true;
}

/** Next day it happens, from a day on; the day itself when it is a single one. */
export const nextDay = (i: DailyItem, from: IsoDate): IsoDate | null =>
  i.onDate && i.repeat ? nextOccurrence(i.onDate, parseRrule(i.repeat), from, i.closed) : i.onDate;

/** Monday to Sunday weeks that cover a month («2027-01»). */
export function monthGrid(month: string): IsoDate[] {
  const first = `${month}-01` as IsoDate;
  const back = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(first, -back);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const last = days.findLastIndex((d) => d.startsWith(month));
  return days.slice(0, Math.ceil((last + 1) / 7) * 7);
}
