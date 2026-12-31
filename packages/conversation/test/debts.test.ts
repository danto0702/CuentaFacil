import { describe, expect, it } from 'vitest';
import { FakeAI } from '../src/fakes.js';
import type { DebtItem, Outgoing } from '../src/ports.js';
import { debtOfOthers, oneOf } from '../src/wallet.js';
import { harness, show } from './harness.js';

const PHONE = '+573009998877';
async function start() {
  const ai = new FakeAI();
  const h = harness({ phone: PHONE, today: '2026-12-28', ai });
  h.store.data.hey = { enabled: true };
  await h.press('consent:yes');
  await h.press('hey:trial');
  const user = (await h.store.getUserByPhone(PHONE))!;
  const loan = async (name: string) => (await h.store.walletLoans(user.id)).find((l) => l.name === name);
  return { h, ai, user, loan };
}
const debt = (x: Partial<DebtItem>): DebtItem => ({
  name: 'Juan',
  amount: 500_000,
  mine: true,
  adds: false,
  payment: null,
  day: null,
  ...x,
});
const undo = (out: Outgoing[]) =>
  out.flatMap((o) => (o.type === 'buttons' ? o.buttons : [])).find((b) => b.id.startsWith('wal:dundo:'))!.id;

describe('debts that already existed (ADR-093)', () => {
  it('records it without moving money, takes the new total, and can be undone', async () => {
    const { h, ai, user, loan } = await start();
    ai.debts = [[debt({})], [debt({ amount: 300_000 })], [debt({ amount: 50_000, adds: true })]];
    expect(show(await h.say('le debo 500 mil a Juan'))[0]).toBe(
      '💸 Le debes $ 500.000 a *Juan*.\n\nNo moví plata de tus cuentas. Cuando abones, cuéntame: «le pagué 100 mil a Juan». [Deshacer]',
    );
    expect((await h.store.walletBalances(user.id)).every((b) => b.balance === 0)).toBe(true);
    const lower = await h.say('le debo 300 mil a Juan');
    expect(show(lower)[0]).toContain('Le debes $ 300.000 a *Juan*.\nAntes iba en $ 500.000.');
    await h.press(undo(lower));
    expect((await loan('Juan'))!.iOwe).toBe(500_000);
    await h.say('le debo otros 50 mil a Juan');
    expect((await loan('Juan'))!.iOwe).toBe(550_000);
  });

  it('adds a new debt to what there was, and the words decide who owes (ADR-102)', async () => {
    const { h, ai, loan } = await start();
    // As the AI answered on 2026-12-29: the total instead of one more, and then the wrong side.
    const carlos = { name: 'Carlos Bonilla', mine: false, adds: true };
    ai.debts = [
      [debt({ ...carlos, amount: 600_000 })],
      [debt({ ...carlos, amount: 25_000 })],
      [debt({ ...carlos, amount: 25_000, mine: true, adds: false })],
    ];
    await h.say('Carlos Bonilla me debe 600 mil');
    const more = await h.say('El doctor Carlos Bonilla me debe 25 mil pesos.');
    expect(show(more)[0]).toContain(
      '*Carlos Bonilla* te debe $ 625.000.\nSumé $ 25.000 a los $ 600.000 que ya te debía.',
    );
    const other = (out: Outgoing[]) =>
      out.flatMap((o) => (o.type === 'buttons' ? o.buttons : [])).find((b) => b.id.startsWith('wal:dset:'))!;
    expect(other(more).title).toBe('Ese es el total');
    expect(show(await h.press(other(more).id))[0]).toContain('te debe $ 25.000');
    await h.press(other(more).id);
    expect((await loan('Carlos Bonilla'))!.owedToMe).toBe(25_000);
    await h.say('El doctor Carlos Bonilla me debe 25 mil pesos más.');
    expect(await loan('Carlos Bonilla')).toMatchObject({ owedToMe: 50_000, iOwe: 0 });
  });

  it('asks whose money it is when neither is the person', async () => {
    const { h, ai, loan } = await start();
    ai.debts = [[debt({ name: 'Carlos Bonilla', mine: false, amount: 600_000 })]];
    await h.say('Carlos Bonilla me debe 600 mil');
    for (const text of [
      'El Dr Carlos debe 25.000 a Carolina de Pascal Sign',
      'El Dr Carlos Bonilla debe 25.000 a Carolina de Pascal Sign',
    ])
      expect(show(await h.say(text))[0]).toContain(
        '*Carlos Bonilla* le debe $ 25.000 a *Carolina de Pascal Sign*.',
      );
    expect(show(await h.press('wal:dno'))[0]).toContain('no anoté nada');
    expect((await loan('Carlos Bonilla'))!.owedToMe).toBe(600_000);
    await h.press('wal:dyes:25000:Carlos Bonilla');
    expect((await loan('Carlos Bonilla'))!.owedToMe).toBe(625_000);
  });

  it('a payment goes to the one named, also if the AI joins two names (ADR-106)', async () => {
    const { h, ai, loan } = await start();
    ai.debts = [
      [debt({ name: 'Carlos Bonilla', mine: false, amount: 600_000 })],
      [debt({ name: 'Gte', amount: 35_800_000 })],
    ];
    await h.say('Carlos Bonilla me debe 600 mil');
    await h.say('le debo 35.800.000 a Gte');
    ai.extractMoney = async () => ({
      items: [
        {
          kind: 'repayment_out',
          amount: 20_000_000,
          account: 'Efectivo',
          toAccount: null,
          category: null,
          counterparty: 'Carlos Bonilla, Gte',
          description: 'pago a deuda con Gte',
          date: null,
        },
      ],
      question: null,
    });
    await h.say('Pagué 20.000.000 a La deuda con Gte');
    expect((await loan('Gte'))!.iOwe).toBe(15_800_000);
    expect((await loan('Carlos Bonilla'))!.owedToMe).toBe(600_000);
    expect(await loan('Carlos Bonilla, Gte')).toBeUndefined();
  });

  it('keeps every other name as it was said', () => {
    const known = ['Carlos Bonilla', 'Gte', 'Crediservir - Préstamo Casa'];
    expect(oneOf('Gte y Carlos Bonilla', 'les pagué 10 mil', known)).toBeNull();
    expect(oneOf('la deuda con Gte', 'pagué la deuda con Gte', known)).toBe('Gte');
    for (const n of ['Juan', 'gte', 'Carlos', 'Carlos Bonilla Ruiz', 'Crediservir - Préstamo Casa'])
      expect(oneOf(n, 'le pagué a Gte', known)).toBe(n);
  });

  it('knows a debt between others from everything else', () => {
    expect(debtOfOthers('Juan le debe a Ana 50 mil')).toEqual({ from: 'Juan', to: 'Ana', amount: 50_000 });
    expect(debtOfOthers('Juan debe dos millones a Ana')?.amount).toBe(2_000_000);
    for (const t of [
      'Carlos me debe 25 mil',
      'le debo 25 mil a Carlos',
      'Carlos debe 25 mil a mí',
      '¿Juan le debe 50 mil a Ana?',
      'Juan no debe 50 mil a Ana',
      'La EPS debe 3 informes a la Alcaldía',
      'Se debe entregar 25.000 dosis a la Secretaría',
      'El municipio debe enviar 25.000 folletos a la vereda',
      'El hospital debe 25.000 dosis a la Secretaría',
    ])
      expect(debtOfOthers(t), t).toBeNull();
  });

  it('takes a total when they say so, and can add it instead', async () => {
    const { h, ai, loan } = await start();
    ai.debts = [[debt({})], [debt({ amount: 300_000, adds: true })]];
    await h.say('le debo 500 mil a Juan');
    const total = await h.say('le debo 300 mil en total a Juan');
    expect((await loan('Juan'))!.iOwe).toBe(300_000);
    await h.press(
      total
        .flatMap((o) => (o.type === 'buttons' ? o.buttons : []))
        .find((b) => b.title === 'Sumar a lo anterior')!.id,
    );
    expect((await loan('Juan'))!.iOwe).toBe(800_000);
  });

  it('asks how much and takes the bare answer', async () => {
    const { h, ai, loan } = await start();
    ai.debts = [[debt({ amount: null, name: 'Pedro', mine: false })]];
    expect(show(await h.say('Pedro me debe plata'))[0]).toBe('¿Cuánto te debe *Pedro* en total?');
    expect(show(await h.say('200 mil'))[0]).toMatch(/^🤝 \*Pedro\* te debe \$ 200\.000\./);
    expect((await loan('Pedro'))!.owedToMe).toBe(200_000);
  });

  it('the installment is reminded, lowers the debt and ends with it', async () => {
    const { h, ai, user, loan } = await start();
    ai.debts = [[debt({ name: 'Banco Ficticio', amount: 700_000, payment: 350_000, day: 30 })]];
    expect(show(await h.say('le debo 700 mil al Banco Ficticio, cuota de 350 mil los 30'))[0]).toContain(
      '📌 Cuota de $ 350.000 cada mes. La próxima es el 30 dic y te aviso el día antes.',
    );
    const bill = async () => (await h.store.walletUpcoming(user.id))[0];
    const b = (await bill())!;
    const paid = show(await h.press(`wal:paid:${b.id}:${b.nextDue}`)).join('\n');
    expect(paid).toContain('Le debes $ 350.000 a Banco Ficticio.');
    expect((await loan('Banco Ficticio'))!.iOwe).toBe(350_000);
    expect((await bill())!.nextDue).toBe('2027-01-30');
    // It is not one more expense.
    expect((await h.store.walletTotals(user.id, '2026-12-01', '2026-12-31')).expense).toBe(0);
    const list = show(await h.say('mis deudas'))[0];
    expect(list).toBe('💸 Debes:\n• Banco Ficticio: $ 350.000\n   Cuota de $ 350.000: 30 ene');
    ai.debts = [[debt({ name: 'Banco Ficticio', amount: 0 })]];
    expect(show(await h.say('ya no le debo nada al Banco Ficticio'))[0]).toContain('ya no le debes nada');
    expect(await bill()).toBeUndefined();
  });

  it('«¿cuánto debo?» of a contractor: their debts, or CuentaFacil when there are none', async () => {
    const ai = new FakeAI();
    const h = harness({ today: '2026-12-28', ai });
    h.store.data.hey = { enabled: true };
    await h.press('hey:trial');
    expect(show(await h.say('¿cuánto debo?')).join('\n')).not.toContain('💸');
    ai.debts = [[debt({})]];
    await h.say('le debo 500 mil a Juan');
    expect(show(await h.say('¿cuánto debo?')).join('\n')).toMatch(/💸 Debes:\n• Juan[\s\S]*pagos pendientes/);
  });

  it('what is owed on a card is the balance of its account', async () => {
    const { h, ai, user } = await start();
    ai.debts = [
      [debt({ name: 'Tarjeta de crédito Visa', amount: 2_000_000 }), debt({ amount: 100_000 })],
      [debt({ name: 'Crédito Banco Ficticio', amount: 1_000_000 })],
    ];
    expect(show(await h.say('debo 2 millones en la Visa y 100 mil a Juan')).join('\n')).toMatch(
      /💳 \*Tarjeta de crédito Visa\*: debes \$ 2\.000\.000[\s\S]*Le debes \$ 100\.000 a \*Juan\*/,
    );
    const card = (await h.store.walletBalances(user.id)).find((b) => b.kind === 'credit_card');
    expect(card?.balance).toBe(-2_000_000);
    // A bank loan is not a card.
    await h.say('tengo un crédito de un millón con el Banco Ficticio');
    const list = show(await h.say('mis deudas'))[0];
    expect(list).toContain('• Crédito Banco Ficticio: $ 1.000.000');
    expect(list).toContain('*Total: $ 3.100.000*');
  });
});
