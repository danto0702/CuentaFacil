import { randomUUID } from 'node:crypto';
import {
  type DueReport,
  goalReminder,
  type Outgoing,
  type WalletGoal,
  walletReminder,
} from '@cuentasbot/conversation';
import type { IsoDate } from '@cuentasbot/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Logger } from './pipeline.js';

/** Earliest hour in Bogotá to write to someone. */
const HOUR = 8;
/** The summary of the day is only for the morning, also when the service was down. */
const NOON = 12;

export interface DueBill {
  userId: string;
  id: string;
  name: string;
  amount: number | null;
  nextDue: IsoDate;
}

export type DueGoal = Omit<WalletGoal, 'remindDay'> & { userId: string };

export interface WalletReminderDeps {
  /** What to send today, claimed in the same step (each due date and each period once). */
  claim(
    today: IsoDate,
    morning: boolean,
  ): Promise<{ bills: DueBill[]; goals: DueGoal[]; reports: DueReport[]; days: string[] }>;
  /** Pascal Daily's morning summary (ADR-092); null when the day is free. */
  day(userId: string): Promise<Outgoing | null>;
  report(r: DueReport): Promise<Outgoing[]>;
  /** One message per person, so outside the 24-hour window it is a single notice. */
  send(userId: string, outs: Outgoing[], what: string): Promise<void>;
  today: IsoDate;
  hour: number;
  log: Logger;
}

/** What is waiting, for the notice outside the 24-hour window. */
function what(bills: number, goals: number, reports: DueReport[], day: boolean): string {
  if (day) return bills + goals + reports.length ? 'tu día y lo de tu Wallet' : 'el resumen de tu día';
  if (reports.length && bills + goals) return 'tu resumen y los recordatorios de tu Wallet';
  if (reports.length > 1) return 'los resúmenes de tu semana y tu mes';
  if (reports.length) return `el resumen de tu ${reports[0]!.kind === 'week' ? 'semana' : 'mes'}`;
  if (bills && goals) return 'los recordatorios de tus pagos y tus metas';
  if (goals) return 'el recordatorio de tu ahorro';
  return bills === 1 ? 'el recordatorio de un pago' : `el recordatorio de ${bills} pagos`;
}

/**
 * Payments about to be due (ADR-081), the monthly reminder to save for a goal (ADR-083) and the summaries of the
 * week and the month (ADR-090).
 */
export async function sendWalletReminders(d: WalletReminderDeps): Promise<number> {
  if (d.hour < HOUR || d.hour >= 21) return 0;
  const { bills, goals, reports, days } = await d.claim(d.today, d.hour < NOON);
  let sent = 0;
  for (const userId of new Set([...days, ...[...bills, ...goals, ...reports].map((x) => x.userId)])) {
    const b = bills.filter((x) => x.userId === userId);
    const g = goals.filter((x) => x.userId === userId);
    const done: DueReport[] = [];
    const outs: Outgoing[] = [];
    let day = false;
    if (days.includes(userId)) {
      try {
        const out = await d.day(userId);
        if (out) outs.push(out);
        day = out !== null;
      } catch (e) {
        d.log.error('daily.summary_failed', { userId, error: String(e) });
      }
    }
    for (const r of reports.filter((x) => x.userId === userId)) {
      // A summary that fails must not take the reminders with it.
      try {
        outs.push(...(await d.report(r)));
        done.push(r);
      } catch (e) {
        d.log.error('wallet.report_failed', { userId, kind: r.kind, error: String(e) });
      }
    }
    outs.push(
      ...b.map((x) => walletReminder(x, d.today)),
      ...g.map((x) => goalReminder(x, randomUUID(), d.today)),
    );
    if (!outs.length) continue;
    try {
      await d.send(userId, outs, what(b.length, g.length, done, day));
      sent += b.length + g.length + done.length + (day ? 1 : 0);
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
  log: Logger,
  morning = false,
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
  if (!users.length) return { bills: [], goals: [], reports: [], days: [] };
  const args = { p_today: today, p_users: users };
  const claim = async (fn: string) => {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message}`);
    return data as Record<string, string | number | null>[];
  };
  // One after the other: if one fails, what the others claimed is still sent below.
  const errors: unknown[] = [];
  const tryClaim = (fn: string) =>
    claim(fn).catch((e) => {
      errors.push(e);
      return [];
    });
  const bills = await tryClaim('wallet_claim_reminders');
  const goals = await tryClaim('wallet_claim_goal_reminders');
  const reports = await tryClaim('wallet_claim_reports');
  const days: string[] = [];
  if (morning) {
    const { data, error } = await sb.rpc('daily_claim_summaries', args);
    if (error) errors.push(new Error(`daily_claim_summaries: ${error.message}`));
    else days.push(...(data as string[]));
  }
  if (errors.length) {
    if (!bills.length && !goals.length && !reports.length && !days.length) throw errors[0];
    log.error('wallet.claim_failed', { error: errors.map(String).join('; ') });
  }
  return {
    days,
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
    reports: reports.map((r) => ({
      userId: String(r.user_id),
      kind: r.kind === 'month' ? ('month' as const) : ('week' as const),
      from: String(r.from_on),
      to: String(r.to_on),
    })),
  };
}
