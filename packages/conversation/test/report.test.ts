import { describe, expect, it } from 'vitest';
import { harness, show } from './harness.js';

async function start(today = '2027-01-11') {
  const phone = '+573009998866';
  const h = harness({ phone, today });
  h.store.data.hey = { enabled: true };
  await h.press('consent:yes');
  await h.press('hey:trial');
  const user = (await h.store.getUserByPhone(phone))!;
  /** Records it through the chat and moves it to its day. */
  const add = async (text: string, on: string) => {
    const known = new Set((h.store.data.wallet?.txs ?? []).map((t) => t.id));
    await h.say(text);
    const tx = h.store.data.wallet!.txs.find((t) => !known.has(t.id))!;
    await h.store.saveWalletTx({ ...tx, occurredOn: on });
  };
  return { h, user, add };
}

describe('weekly and monthly summary (ADR-090)', () => {
  it('tells the week that ended, compared with the one before', async () => {
    const { h, user, add } = await start();
    await add('gasté 80000 en almuerzo', '2027-01-01');
    await add('gasté 100000 en almuerzo', '2027-01-05');
    await add('gasté 20000 en taxi', '2027-01-10');
    await add('me pagaron 500000 del trabajo', '2027-01-04');
    await add('le presté 70000 a Pedro', '2027-01-06');
    await add('gasté 999000 en ropa', '2027-01-11');
    const out = await h.orchestrator.walletReport({
      userId: user.id,
      kind: 'week',
      from: '2027-01-04',
      to: '2027-01-10',
    });
    const text = show(out)[0]!;
    expect(text).toContain('📊 *Tu semana (4 ene al 10 ene)*');
    expect(text).toContain('💸 Gastaste *$ 120.000*\n🔺 $ 40.000 más que la semana anterior (50 %)');
    expect(text).toContain('💼 Recibiste *$ 500.000*\n✅ Te quedaron $ 380.000');
    expect(text).toMatch(/\$ 100\.000 · 83 %/);
    expect(text).toMatch(/Tu gasto más grande: .*, \$ 100\.000 \(5 ene\)/);
    expect(text).not.toContain('70.000');
    expect(text).not.toContain('Tus topes');
    expect(show(out)[1]).toContain('[No enviarlo más]');
  });

  it('tells the month of the person, with its limits', async () => {
    const { h, user, add } = await start('2027-02-15');
    await h.store.walletBootstrap(user.id);
    h.store.data.wallet!.startDays = { [user.id]: 15 };
    await h.store.saveWalletBudget(user.id, null, 50_000);
    await add('gasté 60000 en almuerzo', '2027-02-14');
    await add('gasté 60000 en almuerzo', '2027-01-15');
    await add('gasté 60000 en almuerzo', '2027-01-14');
    const text = show(
      await h.orchestrator.walletReport({
        userId: user.id,
        kind: 'month',
        from: '2027-01-15',
        to: '2027-02-14',
      }),
    )[0]!;
    expect(text).toContain('*Tu mes (15 ene al 14 feb)*');
    expect(text).toContain('Gastaste *$ 120.000*\n🔺 $ 60.000 más que el mes anterior (100 %)');
    expect(text).toContain('🔴 Todos tus gastos: $ 120.000 de $ 50.000');
  });

  it('on request, compares the same days, and says when there is nothing', async () => {
    const { h, add } = await start('2027-02-10');
    expect(show(await h.say('cómo me fue la semana pasada'))[0]).toContain(
      '*Tu semana (1 feb al 7 feb)*\n\nNo tengo gastos ni ingresos anotados.',
    );
    await add('gasté 50000 en almuerzo', '2027-01-10');
    await add('gasté 90000 en almuerzo', '2027-01-11');
    await add('gasté 30000 en almuerzo', '2027-02-02');
    const text = show(await h.say('cómo me fue este mes'))[0]!;
    expect(text).toContain('*Este mes hasta hoy (1 feb al 10 feb)*');
    expect(text).toContain('🔻 $ 20.000 menos que los mismos días del mes pasado (40 %)');
    expect(show(await h.say('cómo me fue el mes pasado'))[0]).toContain('*Tu mes: enero de 2027*');
  });

  it('can be turned off and on again', async () => {
    const { h, user } = await start();
    const off = await h.press('wal:rpoff:week');
    expect(show(off)[0]).toContain('No te envío más el resumen de la semana');
    expect(h.store.data.wallet!.reportsOff).toEqual([`${user.id}:week`]);
    await h.press('wal:rpon:week');
    expect(h.store.data.wallet!.reportsOff).toEqual([]);
  });
});
