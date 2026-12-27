import { describe, expect, it } from 'vitest';
import type { InvoiceReading, ReceiptReading } from '../src/domain.js';
import { FakeAI } from '../src/fakes.js';
import type { Outgoing } from '../src/ports.js';
import { accountName } from '../src/wallet.js';
import { harness, show } from './harness.js';

const PHONE = '+573009998855';
/** The account is asked, not supposed (owner, 2026-12-26, ADR-088): these tests expected « · Efectivo». */
const WHERE =
  '¿De dónde salió la plata? Por ahora quedó en *Efectivo*: escríbeme el banco, la app o la tarjeta, o escoge aquí.';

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
    expect(show(out)[0]).toBe(
      `✅ Gasto $ 2.000 · 🍽️ Comida\nhelado · hoy\n\n${WHERE} [Efectivo] [Cambiar categoría] [Deshacer]`,
    );
    expect((await h.store.walletBalances(user.id))[0]).toMatchObject({ name: 'Efectivo', balance: -2_000 });

    const undone = show(await h.press(button(out, 'wal:undo:')));
    expect(undone[0]).toBe('↩️ Listo, deshice: Gasto $ 2.000 (helado).');
    expect((await h.store.walletBalances(user.id))[0]?.balance).toBe(0);
  });

  it('a voice note works the same and is marked as voice', async () => {
    const { h, user } = await withTrial();
    const out = show(await h.audio('Me pagaron de mi trabajo cuatro millones de pesos'));
    expect(out[0]).toMatch(/^🎙️ Te entendí/);
    expect(out[1]).toMatch(/^✅ Ingreso \$ 4\.000\.000 · 💼 Salario\n[\s\S]*¿A dónde entró la plata\?/);
    const tx = h.store.data.wallet!.txs.find((t) => t.userId === user.id)!;
    expect(tx).toMatchObject({ kind: 'income', amount: 4_000_000, source: 'voice' });
  });

  it('a loan: says what the person owes, gives a message to forward, and counts what they pay back', async () => {
    const { h } = await withTrial();
    const out = await h.say('Hey Pascal, le presté cincuenta mil pesos a Pedro');
    expect(show(out)[0]).toMatch(/^✅ Le prestaste a \*Pedro\* \$ 50\.000\nPedro te debe \$ 50\.000\./);
    expect(show(out)[0]).toContain('[Mensaje para cobrar]');

    const msg = show(await h.press(button(out, 'wal:ask:')));
    expect(msg[0]).toMatch(/Reenvíale este mensaje/);
    expect(msg[1]).toBe(
      'Hola Pedro 👋 Te escribo por los $ 50.000 que te presté el 28 nov. ¿Cuándo me los puedes devolver? Muchas gracias 🙏',
    );

    expect(show(await h.say('Pedro me pagó 20 mil'))[0]).toMatch(
      /^✅ \*Pedro\* te pagó \$ 20\.000\nPedro te debe \$ 30\.000\./,
    );
    expect(show(await h.say('¿cuánto me debe Pedro?'))[0]).toBe('🤝 Te deben:\n• Pedro: $ 30.000');
  });

  it('«Cambiar» moves it to another category and learns it for next time', async () => {
    const { h } = await withTrial();
    const out = await h.say('gasté 30 mil en la peluquería');
    expect(show(out)[0]).toMatch(
      /^✅ Gasto \$ 30\.000 · • Otros gastos\n[\s\S]*¿En qué categoría lo pongo\? ¿De dónde/,
    );
    const list = await h.press(button(out, 'wal:chg:'));
    expect(show(list)[0]).toMatch(
      /^¿En qué categoría va «peluqueria»\?|^¿En qué categoría va «peluquería»\?/,
    );
    const salud = list[0]!.type === 'list' ? list[0]!.rows.find((r) => r.title.endsWith('Salud'))!.id : '';
    expect(show(await h.press(salud))[0]).toMatch(
      /^✅ Lo pasé a 🩺 \*Salud\*\. La próxima vez que me digas «peluquer/,
    );
    expect(show(await h.say('gasté 25 mil en la peluquería'))[0]).toMatch(
      /^✅ Gasto \$ 25\.000 · 🩺 Salud\n/,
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

describe('a natural conversation (ADR-088)', () => {
  const txs = (h: Awaited<ReturnType<typeof withTrial>>['h']) =>
    h.store.data.wallet!.txs.filter((t) => !t.deletedAt);
  const accountOf = (h: Awaited<ReturnType<typeof withTrial>>['h'], id: string) =>
    h.store.data.wallet!.accounts.find((a) => a.id === id);

  it('«no fue en efectivo, lo saqué de mi cuenta débito de Bancolombia» corrects the last one', async () => {
    const { h } = await withTrial();
    await h.say('gasté 100 mil en gasolina');
    const out = show(await h.say('No fue en efectivo, lo saqué de mi cuenta débito de Bancolombia'));
    expect(out).toEqual([
      '✏️ Corregido: Gasto $ 100.000 · 🚌 Transporte · Bancolombia\ngasolina · hoy\n\n🆕 Creé la cuenta *Bancolombia*. [Cambiar] [Deshacer]',
    ]);
    expect(txs(h)).toHaveLength(1);
    expect(accountOf(h, txs(h)[0]!.accountId)).toMatchObject({ name: 'Bancolombia', kind: 'bank' });
    // And again, on the same one: the amount, the day and the category.
    expect(show(await h.say('eran 120 mil'))[0]).toMatch(/^✏️ Corregido: Gasto \$ 120\.000 .* Bancolombia/);
    expect(show(await h.say('eso es salud'))[0]).toMatch(/🩺 Salud · Bancolombia/);
    expect(show(await h.say('bórralo'))[0]).toBe('↩️ Listo, deshice: Gasto $ 120.000 (gasolina).');
    expect(txs(h)).toHaveLength(0);
  });

  it('asks where the money came from; answering by text or button finishes it', async () => {
    const { h } = await withTrial();
    await h.say('gasté 5000 en un helado');
    expect(show(await h.say('con Nequi'))[0]).toMatch(/· Nequi\nhelado/);
    const out = await h.say('gasté 7000 en un almuerzo');
    // With more accounts they come in a list.
    expect(show(out)[0]).toContain('{Efectivo | Nequi | Cambiar categoría | Deshacer}');
    const nequi = out[0]!.type === 'list' ? out[0]!.rows.find((r) => r.title === 'Nequi')!.id : '';
    expect(show(await h.press(nequi))[0]).toBe('✅ Lo pasé a la cuenta *Nequi*.');
    expect(txs(h).map((t) => accountOf(h, t.accountId)!.name)).toEqual(['Nequi', 'Nequi']);
    // Said from the start: nothing to ask.
    expect(show(await h.say('gasté 2000 en un helado con Nequi'))[0]).not.toContain('¿');
  });

  it('asks how much and to whom, and keeps the rest', async () => {
    const { h } = await withTrial();
    expect(show(await h.say('gasté plata en gasolina'))).toEqual(['¿Cuánto fue lo de «gasolina»?']);
    expect(txs(h)).toHaveLength(0);
    expect(show(await h.say('100 mil'))[0]).toMatch(/^✅ Gasto \$ 100\.000 · 🚌 Transporte\ngasolina/);
    expect(show(await h.say('presté 50 mil con Nequi'))).toEqual(['¿A quién?']);
    expect(show(await h.say('gasté 9000 en un helado con Nequi'))[0]).toMatch(/^✅ Gasto \$ 9\.000/);
    expect(txs(h)).toHaveLength(2);
  });

  it('asks what it was when the person does not say', async () => {
    const { h } = await withTrial();
    expect(show(await h.say('gasté 30 mil'))[0]).toContain('¿En qué lo gastaste? ¿De dónde salió la plata?');
  });

  it('does not announce a limit again when only the account changes', async () => {
    const { h } = await withTrial();
    await h.say('ponme un tope de 10 mil en comida');
    expect(show(await h.say('gasté 12000 en un helado'))[0]).toContain('🔴 Te pasaste');
    expect(show(await h.say('con Nequi'))[0]).not.toContain('🔴');
  });

  it('«elimina los 100.000 de gasolina» finds it although the chat no longer remembers it', async () => {
    const { h, user } = await withTrial();
    await h.say('gasté 100 mil en gasolina');
    await h.say('gasté 5000 en un helado');
    // Recorded before the memory existed, days ago or in the portal.
    const state = (await h.store.getConversation(user.id))!;
    await h.store.saveConversation({ ...state, context: { ...state.context, wallet: undefined } });
    // Without a clear one it asks, and touches nothing.
    expect(show(await h.say('elimina los 30.000 de taxi'))[0]).toMatch(/^No tengo claro cuál .*borrar\?/);
    expect(txs(h)).toHaveLength(2);
    expect(show(await h.say('Elimina los 100.000 de gasolina'))).toEqual([
      '↩️ Listo, deshice: Gasto $ 100.000 (gasolina).',
    ]);
    expect(txs(h).map((t) => t.description)).toEqual(['helado']);
  });

  it('«cambia el nombre a la cuenta» renames the one of the last movement, or the one named', async () => {
    const { h, user } = await withTrial();
    await h.store.walletBootstrap(user.id);
    const old = await h.store.createWalletAccount(user.id, 'Tarjeta de crédito Bancolombia', 'credit_card');
    const none = 'Cambia el nombre a la cuenta debe ser Tarjeta de Crédito MasterCard Bancolombia';
    expect(show(await h.say(none))[0]).toMatch(/^¿A cuál cuenta le cambio el nombre\?/);
    const out = await h.say('gasté 15000 en un almuerzo');
    await h.press(button(out, `wal:acc:${txs(h)[0]!.id}:${old.id}`));
    expect(show(await h.say(none))).toEqual([
      '✏️ Listo, la cuenta *Tarjeta de crédito Bancolombia* ahora se llama *Tarjeta de Crédito MasterCard Bancolombia*. Sus movimientos siguen ahí.',
    ]);
    expect(accountOf(h, old.id)!.name).toBe('Tarjeta de Crédito MasterCard Bancolombia');
    expect(
      show(await h.say('Cambia el nombre de Efectivo a tarjeta de crédito mastercard bancolombia'))[0],
    ).toMatch(/^Ya tienes otra cuenta/);
  });

  it('names an account by its bank', () => {
    for (const [said, name] of [
      ['mi cuenta débito de Bancolombia', 'Bancolombia'],
      ['tarjeta débito Davivienda', 'Davivienda'],
      ['cuenta de ahorros del Banco de Bogotá', 'Banco de Bogotá'],
      ['tarjeta de crédito Bancolombia', 'Tarjeta de crédito Bancolombia'],
      ['nequi', 'Nequi'],
    ])
      expect(accountName(said!)).toBe(name);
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
    expect(show(await h.press(paid))[0]).toMatch(/^✅ Gasto \$ 800\.000 · 🏠 Vivienda\nArriendo · hoy/);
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

describe('savings goals in the chat (ADR-082)', () => {
  it('creates a goal, saves, takes out and undoes', async () => {
    const { h, user } = await withTrial();
    expect(show(await h.say('ahorré 100 mil para el viaje'))[0]).toContain('Aún no tienes metas');
    expect(show(await h.say('quiero ahorrar 3 millones para un viaje antes de junio'))[0]).toMatch(
      /^🎯 Meta \*Viaje\*: \$ 3\.000\.000 para el 1 jun 2027\. Te sale a \$ 429\.000 al mes\./,
    );
    const out = await h.say('ahorré 900 mil para el viaje');
    expect(show(out)[0]).toMatch(
      /^✅ Apartaste \$ 900\.000 para \*Viaje\*\.\n▓▓▓░░░░░░░ 30 % · \$ 900\.000 de \$ 3\.000\.000\nTe faltan \$ 2\.100\.000: \$ 300\.000 al mes/,
    );
    // Setting aside is not spending: the balance stays, with what is free apart.
    expect(show(await h.say('¿Cuánto tengo?'))[0]).toContain(
      '*Total: $ 0*\n🎯 Apartado en metas: $ 900.000\nLibre: -$ 900.000',
    );
    expect(h.store.data.wallet!.txs).toHaveLength(0);
    expect(show(await h.say('saqué 2 millones del ahorro del viaje'))[0]).toBe(
      'En *Viaje* solo tienes $ 900.000 apartados.',
    );
    const taken = await h.say('saqué 400 mil del ahorro del viaje');
    expect(show(taken)[0]).toMatch(/^✅ Sacaste \$ 400\.000 de \*Viaje\*/);
    // The first deposit cannot be undone while part of it is out.
    expect(show(await h.press(button(out, 'wal:gundo:')))[0]).toMatch(/^No pude deshacerlo/);
    expect(show(await h.press(button(taken, 'wal:gundo:')))[0]).toBe('↩️ Listo, lo deshice.');
    expect((await h.store.listWalletGoals(user.id))[0]!.saved).toBe(900_000);
    expect(show(await h.say('ahorré 2100000 para el viaje'))[0]).toContain('🎉 ¡Cumpliste la meta!');
  });

  it('asks which goal when it is not clear, and a repeated tap counts once', async () => {
    const { h, user } = await withTrial();
    await h.say('quiero ahorrar 3 millones para un viaje');
    await h.say('quiero ahorrar 5 millones para una moto');
    const ask = await h.say('aparté 50 mil');
    expect(show(ask)[0]).toContain('¿Para qué meta apartaste $ 50.000?');
    const moto = (await h.store.listWalletGoals(user.id)).find((g) => g.name === 'Moto')!;
    const row = button(ask, `wal:goal:${moto.id}`);
    await h.press(row);
    await h.press(row);
    expect((await h.store.listWalletGoals(user.id)).map((g) => [g.name, g.saved])).toEqual([
      ['Viaje', 0],
      ['Moto', 50_000],
    ]);
    expect(show(await h.say('¿cómo voy con mis metas?'))[0]).toContain(
      '*Moto*\n░░░░░░░░░░ 1 % · $ 50.000 de $ 5.000.000',
    );
  });
});

describe('monthly reminder to save (ADR-083)', () => {
  it('turns it on from the new goal or by asking, and off', async () => {
    const { h, user } = await withTrial();
    const made = await h.say('quiero ahorrar 3 millones para un viaje');
    const day = async () => (await h.store.listWalletGoals(user.id))[0]!.remindDay;
    expect(await day()).toBeNull();
    // 28 Nov: day 1 is next month; without a day, the one their month starts.
    expect(show(await h.press(button(made, 'wal:gday:')))[0]).toMatch(
      /^🔔 Te recuerdo apartar para \*Viaje\* el 1 de cada mes\. El próximo es el 1 dic\./,
    );
    const set = await h.say('recuérdame apartar para el viaje los 15');
    expect(show(set)).toHaveLength(1);
    expect(show(set)[0]).toContain('el 15 de cada mes. El próximo es el 15 dic.');
    expect(await day()).toBe(15);
    expect(show(await h.press(button(set, 'wal:goff:')))[0]).toMatch(/^🔕 Listo/);
    expect(await day()).toBeNull();
  });
});

describe('photos of receipts (ADR-084)', () => {
  const reading = (x: Partial<ReceiptReading> = {}): ReceiptReading => ({
    kind: 'expense',
    amount: 45_900,
    description: 'mercado en Éxito',
    merchant: 'Éxito',
    nit: '890900608-9',
    number: 'FE123',
    date: '2026-11-27',
    account: null,
    category: 'Mercado',
    cufe: null,
    ...x,
  });
  async function start(phone = PHONE) {
    const ai = new FakeAI();
    const h = harness({ phone, today: '2026-11-28', ai });
    h.store.data.hey = { enabled: true };
    if (phone === PHONE) await h.press('consent:yes');
    await h.press('hey:trial');
    const user = (await h.store.getUserByPhone(phone))!;
    return { h, ai, user, txs: () => h.store.data.wallet!.txs.filter((t) => !t.deletedAt) };
  }

  it('records the receipt once and undoing deletes the photo', async () => {
    const { h, ai, txs } = await start();
    ai.receipt = reading();
    const out = await h.photo();
    expect(show(out)[0]).toBe(
      `✅ Gasto $ 45.900 · 🛒 Mercado\nmercado en Éxito · 27 nov\n\n${WHERE} [Efectivo] [Cambiar categoría] [Deshacer]`,
    );
    expect(txs()[0]).toMatchObject({ source: 'receipt', amount: 45_900 });
    expect(show(await h.photo())[0]).toContain(
      'Ese recibo ya lo tenía: Gasto $ 45.900 (mercado en Éxito) del 27 nov.',
    );
    expect(txs()).toHaveLength(1);
    await h.press(button(out, 'wal:undo:'));
    expect(h.store.data.wallet!.receipts).toHaveLength(0);
    expect(txs()).toHaveLength(0);
  });

  it('joins it to what was already told, and can split it, also when tapped twice', async () => {
    const { h, ai, txs } = await start();
    await h.say('gasté 45900 en el mercado');
    ai.receipt = reading();
    const out = await h.photo();
    expect(show(out)[0]).toMatch(/^📎 Uní este recibo a lo que ya me habías contado: Gasto \$ 45\.900/);
    expect(txs()).toHaveLength(1);
    const split = button(out, 'wal:rnew:');
    expect(show(await h.press(split))[0]).toMatch(/^✅ Gasto \$ 45\.900/);
    expect(show(await h.press(split))[0]).toMatch(/^Listo, ya quedó aparte/);
    expect(txs()).toHaveLength(2);
    expect(txs().find((t) => t.id === h.store.data.wallet!.receipts![0]!.txId)!.source).toBe('receipt');
    expect(show(await h.press(button(out, 'wal:rdel:')))[0]).toMatch(/^🗑️ Borré la foto/);
    expect(txs()).toHaveLength(2);
  });

  it('asks again when the total cannot be read, and says so when it is not a receipt', async () => {
    const { h, ai, txs } = await start();
    ai.receipt = reading({ amount: null });
    expect(show(await h.photo())[0]).toContain('no alcancé a leer el total');
    ai.receipt = null;
    expect(show(await h.photo())[0]).toMatch(/^No veo un recibo/);
    ai.receipt = reading({ cufe: 'abc' });
    expect(show(await h.document('factura.pdf'))[0]).toContain('Factura electrónica');
    expect(txs()).toHaveLength(1);
  });

  it('a contractor: work photos stay in CuentaFacil, and a receipt can go back to the report', async () => {
    const { DEMO_PHONES } = await import('../src/demo.js');
    const { h, ai, user, txs } = await start(DEMO_PHONES.maria);
    ai.receipt = null;
    expect(show(await h.photo())[0]).toMatch(/^📷 Recibí tu foto/);
    expect(ai.receiptGate).toBe(true);
    await h.say('menú');
    const before = h.store.data.evidences.length;
    ai.receipt = reading();
    const out = await h.photo();
    const back = await h.press(button(out, 'wal:rcf:'));
    expect(show(back)[0]).toBe('↩️ Listo, no es un gasto.');
    expect(show(back)[1]).toMatch(/^📷 Recibí tu foto/);
    expect(h.store.data.evidences).toHaveLength(before + 1);
    expect(txs().filter((t) => t.userId === user.id)).toHaveLength(0);
    expect(h.store.data.wallet!.receipts).toHaveLength(0);
  });

  describe('XML of electronic invoices (ADR-085)', () => {
    const inv = (x: Partial<InvoiceReading> = {}, y: Partial<ReceiptReading> = {}): InvoiceReading => ({
      reading: reading({ cufe: 'c1', xml: true, vat: 7_328, ...y }),
      creditNote: false,
      currency: 'COP',
      dueDate: null,
      data: Buffer.from(`%PDF ${y.cufe ?? 'c1'}`),
      mime: 'application/pdf',
      ...x,
    });
    const xml = (h: Awaited<ReturnType<typeof start>>['h']) => h.file('ad.xml', 'text/xml', '<?xml ?><a/>');

    it('records each invoice once, also for a contractor, without the report button', async () => {
      const { DEMO_PHONES } = await import('../src/demo.js');
      const { h, ai, txs } = await start(DEMO_PHONES.maria);
      ai.invoices = [inv(), inv({ dueDate: '2026-12-15' }, { cufe: 'c2', number: 'FE9', amount: 80_000 })];
      const out = show(await h.file('correo.zip', 'application/zip', 'PK\u0003\u0004'));
      expect(out).toHaveLength(2);
      expect(out[0]).toContain('🧾 Factura electrónica: tomé los datos de su archivo XML.');
      expect(out[0]).toMatch(/\[Cambiar categoría\] \[Deshacer\]$/);
      expect(out[1]).toContain('Es a crédito y vence el 15 dic');
      expect(show(await xml(h))[0]).toContain('Esa factura ya la tenía');
      expect(txs()).toHaveLength(2);
    });

    it('is the same purchase as the photo sent before without a QR', async () => {
      const { h, ai, txs } = await start();
      ai.receipt = reading({ number: 'fe 123' });
      await h.photo();
      ai.invoices = [inv()];
      expect(show(await xml(h))[0]).toContain('Esa factura ya la tenía');
      expect(txs()).toHaveLength(1);
    });

    it('does not record credit notes or other currencies, and knows the own invoice is income', async () => {
      const { DEMO_PHONES } = await import('../src/demo.js');
      const { h, ai, user, txs } = await start(DEMO_PHONES.maria);
      ai.invoices = [inv({ creditNote: true }), inv({ currency: 'USD' }, { amount: null })];
      const out = show(await xml(h));
      expect(out[0]).toContain('*nota crédito* de *Éxito* (FE123)');
      expect(out[1]).toContain('está en USD');
      expect(txs()).toHaveLength(0);
      ai.invoices = [inv({}, { nit: `${user.docNumber}-3` })];
      await xml(h);
      expect(txs()[0]).toMatchObject({ kind: 'income', amount: 45_900 });
    });

    it('a file without invoices: explained, or left to CuentaFacil for a contractor', async () => {
      const { DEMO_PHONES } = await import('../src/demo.js');
      const a = await start();
      expect(show(await xml(a.h))[0]).toMatch(/^En ese archivo no encontré/);
      const b = await start(DEMO_PHONES.maria);
      expect(show(await xml(b.h))[0]).not.toMatch(/^En ese archivo/);
    });
  });

  describe('invoices by mail (ADR-086)', () => {
    it('gives each person a secret address and changes it only after asking', async () => {
      const { h, user } = await start();
      const code = () => h.store.data.wallet!.mailCodes![user.id]!;
      expect(show(await h.say('¿Cuál es mi correo de facturas?'))[0]).toContain('@facturas.example.com');
      const old = code();
      expect(old).toMatch(/^[a-z2-9]{10}$/);
      await h.say('mi correo para facturas');
      expect(code()).toBe(old);
      await h.press('wal:mailask');
      expect(code()).toBe(old);
      await h.press('wal:mailnew');
      expect(code()).not.toBe(old);
    });

    it('records PDF and XML, also for a contractor, and nothing without Wallet', async () => {
      const { DEMO_PHONES } = await import('../src/demo.js');
      const { h, ai, user, txs } = await start(DEMO_PHONES.maria);
      ai.receipt = reading();
      const pdf = { data: Buffer.from('%PDF-1'), mime: 'application/pdf' };
      const r = await h.orchestrator.invoiceMail(user.id, [pdf]);
      expect(r?.found).toBe(true);
      expect(show(r!.out)[0]).not.toContain('Es de mi informe');
      expect(txs()).toHaveLength(1);
      expect(await h.orchestrator.invoiceMail(user.id, [])).toEqual({ out: [], found: false });
      h.store.data.hey = { enabled: false };
      expect(await h.orchestrator.invoiceMail(user.id, [pdf])).toBeNull();
    });
  });
});
