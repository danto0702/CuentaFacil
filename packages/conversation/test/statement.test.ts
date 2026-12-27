import { describe, expect, it } from 'vitest';
import type { StatementReading, StatementRow } from '../src/domain.js';
import { FakeAI } from '../src/fakes.js';
import type { Outgoing } from '../src/ports.js';
import { harness, show } from './harness.js';

const row = (
  date: string,
  description: string,
  amount: number,
  x: Partial<StatementRow> = {},
): StatementRow => ({
  date,
  description,
  amount,
  in: false,
  type: 'normal',
  category: null,
  ...x,
});
const reading = (rows: StatementRow[], x: Partial<StatementReading> = {}): StatementReading => ({
  bank: 'Bancolombia',
  card: false,
  last4: '1234',
  from: '2026-11-01',
  to: '2026-11-30',
  account: null,
  name: 'Bancolombia',
  difference: null,
  rows,
  foreign: 0,
  unread: 0,
  ...x,
});
const NOV = [
  row('2026-11-03', 'Terpel', 100_000, { category: 'Transporte' }),
  row('2026-11-15', 'Nómina', 2_000_000, { in: true, category: 'Salario' }),
  row('2026-11-16', 'Bus', 3_000, { category: 'Transporte' }),
  row('2026-11-16', 'Bus', 3_000, { category: 'Transporte' }),
];

async function start(phone = '+573009998855') {
  const ai = new FakeAI();
  const h = harness({ phone, today: '2026-12-01', ai });
  h.store.data.hey = { enabled: true };
  if (phone === '+573009998855') await h.press('consent:yes');
  await h.press('hey:trial');
  const user = (await h.store.getUserByPhone(phone))!;
  let n = 0;
  const send = (r: FakeAI['statement'], content = `f${n++}`) => {
    ai.statement = r;
    return h.file('extracto.pdf', 'application/pdf', content);
  };
  const txs = () => (h.store.data.wallet?.txs ?? []).filter((t) => t.userId === user.id && !t.deletedAt);
  const account = async (name: string) =>
    (await h.store.listWalletAccounts(user.id)).find((a) => a.name === name)!;
  return { h, ai, user, send, txs, account };
}
const button = (out: Outgoing[], start: string) => {
  const ids = out.flatMap((o) =>
    o.type === 'buttons' ? o.buttons.map((b) => b.id) : o.type === 'list' ? o.rows.map((r) => r.id) : [],
  );
  return ids.find((id) => id.startsWith(start))!;
};

describe('bank statements in the chat (ADR-089)', () => {
  it('shows a summary first, records on «sí», and undoes everything', async () => {
    const { h, send, txs, account } = await start();
    const out = await send(reading(NOV), 'same');
    expect(show(out)[0]).toContain(
      'Extracto de *Bancolombia* (termina en 1234), del 1 nov al 30 nov: 4 movimientos.',
    );
    expect(show(out)[0]).toContain('• 3 gastos: $ 106.000\n• 1 ingreso: $ 2.000.000');
    expect(show(out)[1]).toContain('¿Creo *Bancolombia* y lo anoto ahí?');
    expect(txs()).toHaveLength(0);
    const done = await h.say('sí');
    expect(show(done)[0]).toMatch(/^✅ Anoté 4 movimientos en \*Bancolombia\*/);
    expect(txs()).toHaveLength(4);
    expect(txs().every((t) => t.source === 'statement')).toBe(true);
    expect((await account('Bancolombia')).kind).toBe('bank');
    expect(show(await h.press(button(out, 'wal:stok:')))[0]).toBe('Ese extracto ya quedó anotado.');
    // The same file, and the same statement downloaded again: nothing twice, also with two equal rows.
    expect(show(await send(reading(NOV), 'same'))[0]).toContain('ya lo tenía anotado');
    expect(show(await send(reading(NOV)))[0]).toContain('No hay nada nuevo por anotar.');
    await h.press(button(done, 'wal:stundo:'));
    expect(txs()).toHaveLength(0);
  });

  it('does not repeat what was told, and asks about what is equal in another account', async () => {
    const { h, send, txs, account } = await start();
    await h.say('gasté 3000 en un helado');
    await h.say('con Bancolombia');
    await h.say('gasté 100 mil en gasolina');
    const [bus, gas] = txs();
    await h.store.saveWalletTx({ ...bus!, occurredOn: '2026-11-17' });
    await h.store.saveWalletTx({ ...gas!, occurredOn: '2026-11-02' });
    const out = show(await send(reading(NOV)))[0]!;
    expect(out).toContain('✔️ 1 ya lo tenías anotado.');
    expect(out).toContain('❓ 1 se parece a algo que anotaste en otra cuenta.');
    const done = await h.say('dale');
    expect(txs()).toHaveLength(4);
    expect(show(done)[1]).toMatch(
      /^❓ En el extracto sale \*\$ 100\.000 Terpel \(3 nov\)\*, y tú anotaste Gasto \$ 100\.000 \(gasolina\) del 2 nov, en Efectivo/,
    );
    const same = button(done, 'wal:stsame:');
    await h.press(same);
    expect(txs()).toHaveLength(4);
    expect((await h.store.getWalletTx(gas!.id))!.accountId).toBe((await account('Bancolombia')).id);
    expect(show(await h.press(same))[0]).toBe('Eso ya quedó resuelto.');
    // Undoing keeps what the person told.
    await h.press(button(done, 'wal:stundo:'));
    expect(txs().map((t) => t.source)).toEqual(['text', 'text']);
  });

  it('«son distintos» records it apart', async () => {
    const { h, send, txs } = await start();
    await h.say('gasté 100 mil en gasolina');
    await h.store.saveWalletTx({ ...txs()[0]!, occurredOn: '2026-11-02' });
    await send(reading(NOV));
    const done = await h.say('si');
    await h.press(button(done, 'wal:stother:'));
    expect(txs().filter((t) => t.amount === 100_000)).toHaveLength(2);
    await h.press(button(done, 'wal:stundo:'));
    expect(txs()).toHaveLength(1);
  });

  it('paying the card and taking out cash are not expenses, and count once from both statements', async () => {
    const { h, send, txs, user, account } = await start();
    await h.store.walletBootstrap(user.id);
    await h.store.createWalletAccount(user.id, 'Bancolombia', 'bank');
    await h.store.createWalletAccount(user.id, 'Tarjeta de crédito Bancolombia', 'credit_card');
    await send(
      reading([
        row('2026-11-10', 'Pago tarjeta', 500_000, { type: 'card_payment' }),
        row('2026-11-11', 'Retiro cajero', 200_000, { type: 'cash_withdrawal' }),
      ]),
    );
    await h.say('si');
    expect(txs().map((t) => t.kind)).toEqual(['transfer', 'transfer']);
    expect(txs()[1]!.toAccountId).toBe((await account('Efectivo')).id);
    const card = await send(
      reading(
        [
          row('2026-11-12', 'Gracias por su pago', 500_000, { in: true, type: 'card_payment' }),
          row('2026-11-05', 'Éxito', 80_000),
          row('2026-08-05', 'Televisor', 900_000),
        ],
        { card: true, name: 'Tarjeta de crédito Bancolombia' },
      ),
    );
    expect(show(card)[0]).toContain('✔️ 1 ya lo tenías anotado.');
    expect(show(card)[0]).toContain('1 compra es de otro mes (cuotas)');
    await h.say('si');
    expect(txs()).toHaveLength(3);
  });

  it('without the other account, it leaves the card payment out and says so', async () => {
    const { h, send, txs } = await start();
    const out = await send(
      reading([...NOV, row('2026-11-10', 'Pago tarjeta', 500_000, { type: 'card_payment' })]),
    );
    expect(show(out)[0]).toContain('$ 500.000 Pago tarjeta (10 nov)');
    await h.say('si');
    expect(txs()).toHaveLength(4);
  });

  it('can go to another account, or not be recorded', async () => {
    const { h, send, txs, user, account } = await start();
    await h.store.walletBootstrap(user.id);
    const nomina = await h.store.createWalletAccount(user.id, 'Nómina', 'bank');
    const out = await send(reading(NOV));
    const list = await h.press(button(out, 'wal:stacc:'));
    expect(show(list)[0]).not.toContain('Efectivo');
    const next = await h.press(button(list, `wal:stset:`));
    expect(show(next)[1]).toContain('¿Lo anoto en *Nómina*?');
    await h.press(button(next, 'wal:stok:'));
    expect(txs().every((t) => t.accountId === nomina.id)).toBe(true);
    expect(await account('Bancolombia')).toBeUndefined();
    const other = await send(reading([row('2026-11-20', 'Cine', 40_000)]));
    expect(show(await h.say('no'))[0]).toBe('👌 Listo, no anoté nada de ese extracto.');
    expect(show(await h.press(button(other, 'wal:stok:')))[0]).toContain('quedó sin anotar');
    expect(txs()).toHaveLength(4);
  });

  it('uses the learned categories, and warns when something does not add up', async () => {
    const { h, send, txs, user } = await start();
    await h.store.walletBootstrap(user.id);
    const mercado = (await h.store.listWalletCategories(user.id)).find((c) => c.name === 'Mercado')!;
    await h.store.saveCategoryRule(user.id, 'terpel', mercado.id);
    const out = show(await send(reading(NOV, { difference: -5000, unread: 1 })))[0]!;
    expect(out).toContain('no cuadra con los saldos del extracto por $ 5.000');
    expect(out).toContain('1 fila no la leí');
    await h.say('si');
    expect(txs().find((t) => t.description === 'Terpel')!.categoryId).toBe(mercado.id);
  });

  it('a contractor: supports stay in CuentaFacil, and another person cannot touch it', async () => {
    const { DEMO_PHONES } = await import('../src/demo.js');
    const { h, ai, send, txs } = await start(DEMO_PHONES.maria);
    ai.statement = 'locked';
    expect(show(await h.file('planilla.pdf', 'application/pdf', '%PDF'))[0]).not.toContain('tiene clave');
    await h.say('menú');
    expect(show(await send('locked'))[0]).toContain('tiene clave');
    const out = await send(reading(NOV));
    const other = h.as('+573009990000');
    await other.press('consent:yes');
    await other.press('hey:trial');
    expect(show(await other.press(button(out, 'wal:stok:')))[0]).toBe(
      'Ese extracto ya no lo tengo. Envíamelo de nuevo.',
    );
    expect(txs()).toHaveLength(0);
  });
});
