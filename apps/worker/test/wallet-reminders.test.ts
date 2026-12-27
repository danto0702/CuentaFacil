import type { DueReport, Outgoing } from '@cuentasbot/conversation';
import { describe, expect, it } from 'vitest';
import { type DueBill, type DueGoal, sendWalletReminders } from '../src/runtime/wallet-reminders.js';

const bill = (userId: string, name: string, nextDue: string, amount: number | null = 800_000): DueBill => ({
  userId,
  id: `id-${name}`,
  name,
  amount,
  nextDue,
});

describe('recurring payment reminders (ADR-081)', () => {
  const run = async (
    bills: DueBill[],
    hour = 9,
    fail = '',
    goals: DueGoal[] = [],
    reports: DueReport[] = [],
    days: string[] = [],
  ) => {
    const sent: { userId: string; outs: Outgoing[]; what: string }[] = [];
    const errors: string[] = [];
    const n = await sendWalletReminders({
      claim: async () => ({ bills, goals, reports, days }),
      day: async (u) => (u === 'free' ? null : { type: 'text', text: 'tu día' }),
      report: async (r) => {
        if (r.from === 'bad') throw new Error('boom');
        return [{ type: 'text', text: `resumen ${r.kind}` }];
      },
      send: async (userId, outs, what) => {
        if (userId === fail) throw new Error('boom');
        sent.push({ userId, outs, what });
      },
      today: '2027-01-04',
      hour,
      log: { info: () => undefined, error: (e) => errors.push(e) },
    });
    return { n, sent, errors };
  };

  it('puts the day first, in the same delivery (ADR-092)', async () => {
    const { n, sent } = await run([bill('u1', 'Luz', '2027-01-04')], 9, '', [], [], ['u1', 'u2', 'free']);
    expect(n).toBe(3);
    expect(sent.map((s) => s.what)).toEqual(['tu día y lo de tu Wallet', 'el resumen de tu día']);
    expect(sent[0]!.outs[0]).toEqual({ type: 'text', text: 'tu día' });
  });

  it('sends one delivery per person, with buttons to answer', async () => {
    const { n, sent } = await run([
      bill('u1', 'Arriendo', '2027-01-05'),
      bill('u1', 'Luz', '2027-01-03', null),
      bill('u2', 'Netflix', '2027-01-04', 27_000),
    ]);
    expect(n).toBe(3);
    expect(sent).toHaveLength(2);
    expect(sent[0]!.what).toBe('el recordatorio de 2 pagos');
    expect(sent[0]!.outs[0]).toEqual({
      type: 'buttons',
      text: '⏰ *Arriendo* · $ 800.000 vence mañana (5 ene).',
      buttons: [
        { id: 'wal:paid:id-Arriendo:2027-01-05', title: 'Ya lo pagué' },
        { id: 'wal:skip:id-Arriendo:2027-01-05', title: 'Este mes no' },
      ],
    });
    expect(sent[0]!.outs[1]).toMatchObject({ text: '⏰ *Luz* venció ayer (3 ene).' });
  });

  it('adds the goals to the same delivery, with the amount when there is a date', async () => {
    const goal: DueGoal = {
      userId: 'u1',
      id: 'g1',
      name: 'Viaje',
      target: 3_000_000,
      targetDate: '2027-07-01',
      saved: 0,
    };
    const { n, sent } = await run([bill('u1', 'Arriendo', '2027-01-05')], 9, '', [
      goal,
      { ...goal, userId: 'u2', id: 'g2', targetDate: null },
    ]);
    expect(n).toBe(3);
    expect(sent.map((s) => [s.userId, s.outs.length, s.what])).toEqual([
      ['u1', 2, 'los recordatorios de tus pagos y tus metas'],
      ['u2', 1, 'el recordatorio de tu ahorro'],
    ]);
    const [withDate, without] = [sent[0]!.outs[1]!, sent[1]!.outs[0]!] as {
      text: string;
      buttons: { id: string }[];
    }[];
    expect(withDate!.text).toMatch(/^🎯 Hoy toca apartar para \*Viaje\*: \$ 500\.000\./);
    expect(withDate!.buttons[0]!.id).toMatch(/^wal:goal:g1:[0-9a-f-]{36}:500000$/);
    expect(without!.buttons.map((b) => b.id)).toEqual(['wal:gskip:g2', 'wal:goff:g2']);
  });

  it('sends the summaries first, in the same delivery, and a broken one does not stop the rest', async () => {
    const week: DueReport = { userId: 'u1', kind: 'week', from: '2026-12-28', to: '2027-01-03' };
    const { n, sent, errors } = await run(
      [bill('u1', 'Arriendo', '2027-01-05')],
      9,
      '',
      [],
      [
        week,
        { ...week, userId: 'u2' },
        { ...week, userId: 'u2', kind: 'month' },
        { ...week, userId: 'u3', from: 'bad' },
      ],
    );
    expect(n).toBe(4);
    expect(sent.map((s) => [s.userId, s.what])).toEqual([
      ['u1', 'tu resumen y los recordatorios de tu Wallet'],
      ['u2', 'los resúmenes de tu semana y tu mes'],
    ]);
    expect(sent[0]!.outs[0]).toEqual({ type: 'text', text: 'resumen week' });
    expect(errors).toEqual(['wallet.report_failed']);
  });

  it('never at night, and one failure does not stop the others', async () => {
    expect((await run([bill('u1', 'Arriendo', '2027-01-05')], 7)).sent).toHaveLength(0);
    const { n, errors } = await run([bill('u1', 'A', '2027-01-05'), bill('u2', 'B', '2027-01-05')], 9, 'u1');
    expect(n).toBe(1);
    expect(errors).toEqual(['wallet.reminder_failed']);
  });
});
