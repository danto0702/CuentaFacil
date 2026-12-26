import { randomUUID } from 'node:crypto';
import { goalReminder, type Outgoing, type WalletGoal, walletReminder } from '@cuentasbot/conversation';
import type { IsoDate } from '@cuentasbot/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Logger } from './pipeline.js';

/** Earliest hour in Bogotá to write to someone. */
const HOUR = 8;

export interface DueBill {
  userId: string;
  id: string;
  name: string;
  amount: number | null;
  nextDue: IsoDate;
}

export type DueGoal = Omit<WalletGoal, 'remindDay'> & { userId: string };

export interface WalletReminderDeps {
  /** Bills to remind today, claimed in the same step (each due date once). */
  claim(today: IsoDate): Promise<{ bills: DueBill[]; goals: DueGoal[] }>;
  /** One message per person, so outside the 24-hour window it is a single notice. */
  send(userId: string, outs: Outgoing[], what: string): Promise<void>;
  today: IsoDate;
  hour: number;
  log: Logger;
}

/** Payments about to be due (ADR-081) and the monthly reminder to save for a goal (ADR-083). */
export async function sendWalletReminders(d: WalletReminderDeps): Promise<number> {
  if (d.hour < HOUR || d.hour >= 21) return 0;
  const { bills, goals } = await d.claim(d.today);
  let sent = 0;
  for (const userId of new Set([...bills, ...goals].map((x) => x.userId))) {
    const b = bills.filter((x) => x.userId === userId);
    const g = goals.filter((x) => x.userId === userId);
    try {
      await d.send(
        userId,
        [
          ...b.map((x) => walletReminder(x, d.today)),
          ...g.map((x) => goalReminder(x, randomUUID(), d.today)),
        ],
        b.length && g.length
          ? 'los recordatorios de tus pagos y tus metas'
          : b.length
            ? b.length === 1
              ? 'el recordatorio de un pago'
              : `el recordatorio de ${b.length} pagos`
            : 'el recordatorio de tu ahorro',
      );
      sent += b.length + g.length;
    } catch (e) {
      d.log.error('wallet.reminder_failed', { userId, error: String(e) });
    }
  }
  if (sent) d.log.info('wallet.reminders_sent', { sent });
  return sent;
}

/** People with Hey Pascal on: everyone subscribed, or only the pilot (ADR-079). */
export async function claimWalletReminders(
  sb: SupabaseClient,
  today: IsoDate,
): ReturnType<WalletReminderDeps['claim']> {
  const set = await sb.from('system_settings').select('value').eq('key', 'hey_pascal').maybeSingle();
  if (set.error) throw new Error(`wallet reminders settings: ${set.error.message}`);
  const v = set.data?.value as { enabled?: unknown; pilot?: unknown } | undefined;
  let users = Array.isArray(v?.pilot) ? (v.pilot as string[]) : [];
  if (v?.enabled === true) {
    const all = await sb.from('hey_subscriptions').select('user_id');
    if (all.error) throw new Error(`wallet reminders users: ${all.error.message}`);
    users = all.data.map((r) => r.user_id as string);
  }
  if (!users.length) return { bills: [], goals: [] };
  const args = { p_today: today, p_users: users };
  const claim = async (fn: string) => {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message}`);
    return data as Record<string, string | number | null>[];
  };
  // One after the other: if the second fails, what the first claimed is still sent below.
  const bills = await claim('wallet_claim_reminders');
  let goals: Awaited<ReturnType<typeof claim>> = [];
  try {
    goals = await claim('wallet_claim_goal_reminders');
  } catch (e) {
    if (!bills.length) throw e;
  }
  return {
    bills: bills.map((r) => ({
      userId: String(r.user_id),
      id: String(r.id),
      name: String(r.name),
      amount: r.amount === null ? null : Number(r.amount),
      nextDue: String(r.next_due),
    })),
    goals: goals.map((r) => ({
      userId: String(r.user_id),
      id: String(r.id),
      name: String(r.name),
      target: Number(r.target),
      targetDate: r.target_date as string | null,
      saved: Number(r.saved),
    })),
  };
}
