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

describe('Pascal Wallet in the chat (ADR-074)', () => {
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
