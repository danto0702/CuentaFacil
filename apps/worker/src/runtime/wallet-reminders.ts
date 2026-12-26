import { type Outgoing, walletReminder } from '@cuentasbot/conversation';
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

export interface WalletReminderDeps {
  /** Bills to remind today, claimed in the same step (each due date once). */
  claim(today: IsoDate): Promise<DueBill[]>;
  /** One message per person, so outside the 24-hour window it is a single notice. */
  send(userId: string, outs: Outgoing[], what: string): Promise<void>;
  today: IsoDate;
  hour: number;
  log: Logger;
}

/** «⏰ Arriendo vence mañana» the days before that the person chose (ADR-081). */
export async function sendWalletReminders(d: WalletReminderDeps): Promise<number> {
  if (d.hour < HOUR || d.hour >= 21) return 0;
  const byUser = new Map<string, DueBill[]>();
  for (const b of await d.claim(d.today)) byUser.set(b.userId, [...(byUser.get(b.userId) ?? []), b]);
  let sent = 0;
  for (const [userId, bills] of byUser) {
    try {
      await d.send(
        userId,
        bills.map((b) => walletReminder(b, d.today)),
        bills.length === 1 ? 'el recordatorio de un pago' : `el recordatorio de ${bills.length} pagos`,
      );
      sent += bills.length;
    } catch (e) {
      d.log.error('wallet.reminder_failed', { userId, error: String(e) });
    }
  }
  if (sent) d.log.info('wallet.reminders_sent', { sent });
  return sent;
}

/** People with Hey Pascal on: everyone subscribed, or only the pilot (ADR-079). */
export async function claimWalletReminders(sb: SupabaseClient, today: IsoDate): Promise<DueBill[]> {
  const set = await sb.from('system_settings').select('value').eq('key', 'hey_pascal').maybeSingle();
  if (set.error) throw new Error(`wallet reminders settings: ${set.error.message}`);
  const v = set.data?.value as { enabled?: unknown; pilot?: unknown } | undefined;
  let users = Array.isArray(v?.pilot) ? (v.pilot as string[]) : [];
  if (v?.enabled === true) {
    const all = await sb.from('hey_subscriptions').select('user_id');
    if (all.error) throw new Error(`wallet reminders users: ${all.error.message}`);
    users = all.data.map((r) => r.user_id as string);
  }
  if (!users.length) return [];
  const { data, error } = await sb.rpc('wallet_claim_reminders', { p_today: today, p_users: users });
  if (error) throw new Error(`wallet_claim_reminders: ${error.message}`);
  return (
    data as { user_id: string; id: string; name: string; amount: number | null; next_due: string }[]
  ).map((r) => ({
    userId: r.user_id,
    id: r.id,
    name: r.name,
    amount: r.amount === null ? null : Number(r.amount),
    nextDue: r.next_due,
  }));
}
