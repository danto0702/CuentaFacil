import { describe, expect, it } from 'vitest';
import type { Outgoing } from '../src/ports.js';
import { harness, show } from './harness.js';

const PHONE = '+573009998855';

/** A new person with Hey Pascal on, the data policy accepted and the 7-day trial started. */
async function withTrial() {
  const h = harness({ phone: PHONE, today: '2026-11-28' });
  h.store.data.hey = { enabled: true };
  await h.press('consent:yes');
  await h.press('hey:trial');
  const user = (await h.store.getUserByPhone(PHONE))!;
  return { h, user };
}

/** The id of a button or list row in Pascal's replies. */
const button = (out: Outgoing[], prefix: string): string => {
  for (const o of out) {
    if (o.type === 'buttons') {
      const b = o.buttons.find((x) => x.id.startsWith(prefix));
      if (b) return b.id;
    }
    if (o.type === 'list') {
      const r = o.rows.find((x) => x.id.startsWith(prefix));
      if (r) return r.id;
    }
  }
  throw new Error(`no button ${prefix} in ${JSON.stringify(show(out))}`);
};

describe('Pascal Wallet in the chat (ADR-077)', () => {
  it('records an expense said in a sentence and lets the person undo it', async () => {
    const { h, user } = await withTrial();
    const out = await h.say('Hey Pascal, gasté 2000 pesos en un helado');
    expect(show(out)[0]).toBe('✅ Gasto $ 2.000 · 🍽️ Comida · Efectivo\nhelado · hoy [Cambiar] [Deshacer]');
    expect((await h.store.walletBalances(user.id))[0]).toMatchObject({ name: 'Efectivo', balance: -2_000 });

    const undone = show(await h.press(button(out, 'wal:undo:')));
    expect(undone[0]).toBe('↩️ Listo, deshice: Gasto $ 2.000 (helado).');
    expect((await h.store.walletBalances(user.id))[0]?.balance).toBe(0);
  });

  it('a voice note works the same and is marked as voice', async () => {
    const { h, user } = await withTrial();
    const out = show(await h.audio('Me pagaron de mi trabajo cuatro millones de pesos'));
    expect(out[0]).toMatch(/^🎙️ Te entendí/);
    expect(out[1]).toMatch(/^✅ Ingreso \$ 4\.000\.000 · 💼 Salario · Efectivo/);
    const tx = h.store.data.wallet!.txs.find((t) => t.userId === user.id)!;
    expect(tx).toMatchObject({ kind: 'income', amount: 4_000_000, source: 'voice' });
  });

  it('a loan: says what the person owes, gives a message to forward, and counts what they pay back', async () => {
    const { h } = await withTrial();
    const out = await h.say('Hey Pascal, le presté cincuenta mil pesos a Pedro');
    expect(show(out)[0]).toMatch(
      /^✅ Le prestaste a \*Pedro\* \$ 50\.000 · Efectivo\nPedro te debe \$ 50\.000\./,
    );
    expect(show(out)[0]).toContain('[Mensaje para cobrar]');

    const msg = show(await h.press(button(out, 'wal:ask:')));
    expect(msg[0]).toMatch(/Reenvíale este mensaje/);
    expect(msg[1]).toBe(
      'Hola Pedro 👋 Te escribo por los $ 50.000 que te presté el 28 nov. ¿Cuándo me los puedes devolver? Muchas gracias 🙏',
    );

    expect(show(await h.say('Pedro me pagó 20 mil'))[0]).toMatch(
      /^✅ \*Pedro\* te pagó \$ 20\.000 · Efectivo\nPedro te debe \$ 30\.000\./,
    );
    expect(show(await h.say('¿cuánto me debe Pedro?'))[0]).toBe('🤝 Te deben:\n• Pedro: $ 30.000');
  });

  it('«Cambiar» moves it to another category and learns it for next time', async () => {
    const { h } = await withTrial();
    const out = await h.say('gasté 30 mil en la peluquería');
    expect(show(out)[0]).toMatch(/^✅ Gasto \$ 30\.000 · • Otros gastos · Efectivo/);
    const list = await h.press(button(out, 'wal:chg:'));
    expect(show(list)[0]).toMatch(
      /^¿En qué categoría va «peluqueria»\?|^¿En qué categoría va «peluquería»\?/,
    );
    const salud = list[0]!.type === 'list' ? list[0]!.rows.find((r) => r.title.endsWith('Salud'))!.id : '';
    expect(show(await h.press(salud))[0]).toMatch(
      /^✅ Lo pasé a 🩺 \*Salud\*\. La próxima vez que me digas «peluquer/,
    );
    expect(show(await h.say('gasté 25 mil en la peluquería'))[0]).toMatch(
      /^✅ Gasto \$ 25\.000 · 🩺 Salud · Efectivo/,
    );
  });

  it('creates an account the first time it is named, and answers balances and spending', async () => {
    const { h } = await withTrial();
    const out = show(await h.say('gasté 15 mil en almuerzo con Nequi'));
    expect(out[0]).toMatch(/^✅ Gasto \$ 15\.000 · 🍽️ Comida · Nequi/);
    expect(out[0]).toContain('🆕 Creé la cuenta *Nequi*');
    await h.say('me pagaron 100 mil');
    expect(show(await h.say('¿cuánto tengo?'))[0]).toBe(
      '💰 Tus saldos:\n• Efectivo: $ 100.000\n• Nequi: -$ 15.000\n\n*Total: $ 85.000*',
    );
    expect(show(await h.say('¿cuánto gasté en comida este mes?'))[0]).toBe(
      '🍽️ Gastaste $ 15.000 en Comida este mes.',
    );
  });

  it('without the trial or a subscription, Wallet offers the trial instead of recording', async () => {
    const h = harness({ phone: PHONE, today: '2026-11-28' });
    h.store.data.hey = { enabled: true };
    await h.press('consent:yes');
    const out = show(await h.say('gasté 2000 en un helado'));
    expect(out[0]).toMatch(/^💰 \*Pascal Wallet\*.* hace parte de \*Hey Pascal\*\. Pruébalo gratis 7 días/);
    expect(h.store.data.wallet?.txs ?? []).toHaveLength(0);
  });

  it('nobody else can undo or change a movement', async () => {
    const { h } = await withTrial();
    const out = await h.say('gasté 2000 en un helado');
    const undo = button(out, 'wal:undo:');
    const other = h.as('+573009990000');
    await other.press('consent:yes');
    await other.press('hey:trial');
    expect(show(await other.press(undo))[0]).toBe(
      'Ese movimiento ya no está. Escribe *wallet* para ver qué puedes hacer.',
    );
  });
});

describe('limits and recurring payments in the chat (ADR-081)', () => {
  it('sets a limit and speaks only when crossing 80 % and 100 %', async () => {
    const { h } = await withTrial();
    expect(show(await h.say('ponme un tope de 100 mil en comida'))[0]).toMatch(
      /^✅ Tope de \*\$ 100\.000\* al mes en 🍽️ Comida\. Llevas \$ 0\./,
    );
    expect(show(await h.say('gasté 50000 en un almuerzo'))[0]).not.toMatch(/tope/);
    expect(show(await h.say('gasté 35000 en una cena'))[0]).toContain(
      '🟡 Vas en el 85 % de tu tope de *Comida*: te quedan $ 15.000.',
    );
    expect(show(await h.say('gasté 5000 en un helado'))[0]).not.toMatch(/tope/);
    expect(show(await h.say('gasté 30000 en una cena'))[0]).toContain(
      '🔴 Te pasaste de tu tope de *Comida*: llevas $ 120.000 de $ 100.000.',
    );
    expect(show(await h.say('¿cómo voy con mis topes?'))[0]).toContain(
      '🔴 Comida: $ 120.000 de $ 100.000 · te pasaste por $ 20.000',
    );
  });

  it('a recurring payment is marked as paid when the person says so, and undoing brings it back', async () => {
    const { h, user } = await withTrial();
    const out = await h.say('El arriendo de 800 mil lo pago los 5 de cada mes');
    expect(show(out)[0]).toMatch(
      /^✅ Pago fijo \*Arriendo\* de \$ 800\.000, cada mes\. El próximo es el 5 dic/,
    );
    expect(show(await h.say('¿Qué pagos vienen?'))[0]).toContain('• Arriendo: $ 800.000 · 5 dic (en 7 días)');
    const paid = await h.say('pagué el arriendo, 820 mil');
    expect(show(paid)[0]).toContain('📌 Marqué *Arriendo* como pagado. El próximo es el 5 ene.');
    // Another payment with that name this month is just an expense: the next due date is far.
    expect(show(await h.say('pagué el arriendo 100 mil'))[0]).not.toContain('📌');
    await h.press(button(paid, 'wal:undo:'));
    expect((await h.store.walletUpcoming(user.id))[0]).toMatchObject({ nextDue: '2026-12-05' });
  });

  it('answers the reminder buttons, also when tapped twice', async () => {
    const { h, user } = await withTrial();
    await h.say('El arriendo de 800 mil lo pago los 5 de cada mes');
    const [r] = await h.store.walletUpcoming(user.id);
    const paid = `wal:paid:${r!.id}:2026-12-05`;
    expect(show(await h.press(paid))[0]).toMatch(
      /^✅ Gasto \$ 800\.000 · 🏠 Vivienda · Efectivo\nArriendo · hoy/,
    );
    expect(show(await h.press(paid))[0]).toBe('*Arriendo* ya estaba al día. El próximo es el 5 ene.');
    expect(h.store.data.wallet!.txs).toHaveLength(1);
    expect(show(await h.press(`wal:skip:${r!.id}:2027-01-05`))[0]).toBe(
      '👌 Este no cuenta. El próximo *Arriendo* es el 5 feb.',
    );
    expect(show(await h.press(`wal:stop:${r!.id}`))[0]).toMatch(/^Listo, quité el pago fijo/);
    expect(show(await h.press(paid))[0]).toBe('Ese pago fijo ya no está en tu lista.');
  });

  it('«este mes» follows the day the person gets paid', async () => {
    const { h, user } = await withTrial();
    await h.say('gasté 9000 en una cena');
    h.store.data.wallet!.startDays = { [user.id]: 15 };
    expect(show(await h.say('¿Cuánto gasté este mes?'))[0]).toContain('$ 9.000* este mes (15 nov – 14 dic)');
  });
});
