import 'server-only';
import type { Meeting, MeetingMinutes, MinutesMap } from '@cuentasbot/conversation';
import { isId } from './daily';
import type { HeySession } from './hey';
import { supabaseAdmin } from './supabase-admin';

/**
 * Minutes of recorded meetings on the dashboard (ADR-101). Read with the person's session (RLS) and by their id;
 * writes and the Word model are service_role only, always filtered by the id of the verified session.
 */
export type WithMinutes = Meeting & { minutes: MeetingMinutes };
export interface MeetingLine {
  id: string;
  status: Meeting['status'];
  minutesLong: number;
  title: string | null;
  date: string;
}

export async function listMeetings(w: HeySession): Promise<MeetingLine[]> {
  const { data, error } = await w.sb
    .from('daily_meetings')
    // Without the transcript, which is long.
    .select('id, status, minutes_long, recorded_on, title:minutes->>title, said:minutes->>date')
    .eq('user_id', w.me)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data as unknown as Record<string, string | number | null>[]).map((r) => ({
    id: r.id as string,
    status: r.status as Meeting['status'],
    minutesLong: r.minutes_long as number,
    title: r.title as string | null,
    date: (r.said ?? r.recorded_on) as string,
  }));
}

/** One that already has its minutes. */
export async function getMeeting(w: HeySession, id: string): Promise<WithMinutes | null> {
  if (!isId(id)) return null;
  const { data: r, error } = await w.sb
    .from('daily_meetings')
    .select('*')
    .eq('user_id', w.me)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!r?.minutes || !['draft', 'approved'].includes(r.status)) return null;
  return {
    id: r.id,
    userId: r.user_id,
    status: r.status,
    minutesLong: r.minutes_long,
    recordedOn: r.recorded_on,
    mime: r.mime,
    transcript: r.transcript ?? null,
    minutes: r.minutes,
    tasked: r.tasked === true,
  };
}

type Change = Partial<{ status: Meeting['status']; tasked: boolean }>;
/** Changes it only if it is still as expected; false: somebody else did it first. */
export async function updateMeeting(w: HeySession, id: string, to: Change, from: Change): Promise<boolean> {
  const { data, error } = await supabaseAdmin()
    .from('daily_meetings')
    .update({ ...to, updated_at: new Date().toISOString() })
    .eq('user_id', w.me)
    .eq('id', id)
    .match(from)
    .select('id');
  if (error) throw error;
  return data.length > 0;
}

/** The person's own Word model, when they have one (ADR-100). */
export async function minutesModel(w: HeySession): Promise<{ data: Buffer; map: MinutesMap } | undefined> {
  const sb = supabaseAdmin();
  const { data: r, error } = await sb
    .from('daily_minutes_models')
    .select('file_path, map')
    .eq('user_id', w.me)
    .eq('active', true)
    .maybeSingle();
  if (error) throw error;
  if (!r) return undefined;
  const file = await sb.storage.from('minutes-models').download(r.file_path);
  if (file.error) throw file.error;
  return { data: Buffer.from(await file.data.arrayBuffer()), map: r.map };
}
