import {
  type DailyItem,
  type HeyState,
  nextReminder,
  type Outgoing,
  reminderMessage,
  reminderNotice,
} from '@cuentasbot/conversation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { toDailyItem } from '../store/supabase-store.js';
import type { Logger } from './pipeline.js';

export interface DailyReminderDeps {
  /** Open items whose reminder time has come. */
  due(now: Date): Promise<DailyItem[]>;
  /** Moves it to its next reminder; false when another run already took this one. */
  take(item: DailyItem, next: string | null): Promise<boolean>;
  /** Hey Pascal is on for the person, in the trial or paid. */
  active(userId: string): Promise<boolean>;
  /** WhatsApp accepts a normal message now (24-hour window). */
  windowOpen(userId: string): Promise<boolean>;
  /** Uses one of the month's exact reminders outside the window. */
  useQuota(userId: string): Promise<{ ok: boolean; remaining: number }>;
  send(userId: string, outs: Outgoing[], what: string): Promise<void>;
  now: Date;
  log: Logger;
}

/**
 * Reminders at their time (ADR-092). Outside the 24-hour window each one is a paid template, so the plan has a
 * monthly number of them; past it the item is still in the morning summary.
 */
export async function sendDailyReminders(d: DailyReminderDeps): Promise<number> {
  let sent = 0;
  for (const item of await d.due(d.now)) {
    try {
      const next = nextReminder(item, d.now);
      if (!(await d.take(item, next)) || !(await d.active(item.userId))) continue;
      const outs = [reminderMessage(item, new Date(item.remindAt!))];
      if (!(await d.windowOpen(item.userId))) {
        const q = await d.useQuota(item.userId);
        if (!q.ok) {
          d.log.info('daily.quota_used_up', { userId: item.userId });
          continue;
        }
        if (q.remaining === 0)
          outs.push({
            type: 'text',
            text: 'ℹ️ Este fue el último aviso con hora exacta que incluye tu plan este mes cuando llevas más de un día sin escribirme. Lo demás te llega en el resumen de la mañana, y si me escribes, ese día te aviso a la hora exacta.',
          });
      }
      await d.send(item.userId, outs, reminderNotice(item));
      sent++;
    } catch (e) {
      d.log.error('daily.reminder_failed', { userId: item.userId, error: String(e) });
    }
  }
  if (sent) d.log.info('daily.reminders_sent', { sent });
  return sent;
}

export class SupabaseDailyReminders implements Pick<DailyReminderDeps, 'due' | 'take' | 'useQuota'> {
  constructor(private readonly sb: SupabaseClient) {}

  async due(now: Date): Promise<DailyItem[]> {
    const { data, error } = await this.sb
      .from('daily_items')
      .select('*')
      .eq('status', 'open')
      .lte('remind_at', now.toISOString())
      .order('remind_at')
      .limit(100);
    if (error) throw new Error(`daily due: ${error.message}`);
    return data.map(toDailyItem);
  }

  async take(item: DailyItem, next: string | null): Promise<boolean> {
    const { data, error } = await this.sb
      .from('daily_items')
      .update({ remind_at: next })
      .eq('id', item.id)
      .eq('status', 'open')
      .eq('remind_at', item.remindAt!)
      .select('id');
    if (error) throw new Error(`daily take: ${error.message}`);
    return data.length > 0;
  }

  async useQuota(userId: string): Promise<{ ok: boolean; remaining: number }> {
    const { data, error } = await this.sb.rpc('hey_use_quota', {
      p_user: userId,
      p_metric: 'exact_reminders',
      p_n: 1,
    });
    if (error) throw new Error(`daily quota: ${error.message}`);
    const r = (data as { ok: boolean; remaining: number }[])[0];
    return { ok: r?.ok === true, remaining: r?.remaining ?? 0 };
  }
}

export const isActive = (s: HeyState): boolean => s.status === 'trial' || s.status === 'active';
