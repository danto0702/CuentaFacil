import type { DailyItem, Outgoing } from '@cuentasbot/conversation';
import { describe, expect, it } from 'vitest';
import { cleanAgenda } from '../src/ai/claude-ai.js';
import { sendDailyReminders } from '../src/runtime/daily-reminders.js';

const item = (userId: string, repeat: string | null = null): DailyItem => ({
  id: `i-${userId}`,
  userId,
  kind: 'task',
  title: 'Llamar al banco',
  list: null,
  onDate: '2026-12-28',
  atTime: '09:00',
  place: null,
  repeat,
  closed: [],
  remindBefore: 0,
  remindAt: '2026-12-28T14:00:00+00:00',
  status: 'open',
});

describe('exact reminders (ADR-092)', () => {
  const run = async (
    items: DailyItem[],
    o: { open?: boolean; quota?: number; taken?: boolean; off?: boolean } = {},
  ) => {
    const sent: { outs: Outgoing[]; what: string }[] = [];
    const next: (string | null)[] = [];
    let quota = o.quota ?? 40;
    const n = await sendDailyReminders({
      due: async () => items,
      take: async (_, at) => {
        next.push(at);
        return !o.taken;
      },
      active: async () => !o.off,
      windowOpen: async () => o.open ?? true,
      useQuota: async () => (quota > 0 ? { ok: true, remaining: --quota } : { ok: false, remaining: 0 }),
      send: async (u, outs, what) => {
        if (u === 'bad') throw new Error('boom');
        sent.push({ outs, what });
      },
      now: new Date('2026-12-28T14:00:10Z'),
      log: { info: () => undefined, error: () => undefined },
    });
    return { n, sent, next, quota };
  };

  it('sends each once and moves the repeated ones to the next', async () => {
    const { n, sent, next, quota } = await run([item('bad'), item('u1', 'FREQ=DAILY'), item('u2')]);
    expect(n).toBe(2);
    expect(next).toEqual([null, '2026-12-29T14:00:00.000Z', null]);
    expect(sent[0]!.what).toBe('tu recordatorio: Llamar al banco, 9:00 a. m.');
    expect(quota).toBe(40);
  });
  it('another run took it, or there is no subscription: nothing goes out', async () => {
    expect((await run([item('u1')], { taken: true })).sent).toEqual([]);
    expect((await run([item('u1')], { off: true })).sent).toEqual([]);
  });
  it('outside the window it uses the month’s quota, and says when it was the last', async () => {
    const { sent } = await run([item('u1'), item('u1'), item('u1')], { open: false, quota: 2 });
    expect(sent.map((s) => s.outs.length)).toEqual([1, 2]);
  });
});

it('only days, times and repetitions that exist come out of the AI', () => {
  const x = cleanAgenda({
    items: [
      {
        kind: 'event',
        title: ' Cita ',
        list: '',
        date: '2027-02-30',
        time: '25:00',
        place: null,
        repeat: { every: 'month', interval: 0, weekdays: [9, 5, 5], nth: 7 },
        remind: -5,
        wantsReminder: false,
      },
    ],
    update: null,
    question: { kind: 'agenda', from: '2027-01-05', to: 'x', list: null, target: [] },
    later: null,
  });
  expect(x.items[0]).toEqual({
    kind: 'event',
    title: 'Cita',
    list: null,
    date: null,
    time: null,
    place: null,
    repeat: { every: 'month', interval: 1, weekdays: [], nth: null },
    remind: null,
    wantsReminder: false,
  });
  expect(x.question).toEqual({ kind: 'agenda', from: '2027-01-05', to: null });
});
