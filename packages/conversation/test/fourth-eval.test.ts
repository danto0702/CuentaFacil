import { describe, expect, it } from 'vitest';
import { followsQuestion, keepsIt, onlyDaily, onlyWhere } from '../src/daily.js';
import type { AgendaExtraction } from '../src/domain.js';
import { FakeAI } from '../src/fakes.js';
import { doneAndToCome } from '../src/hey.js';
import { matchCommand } from '../src/intents.js';
import type { MoneyExtraction } from '../src/ports.js';
import { buysAgain, inThousands } from '../src/wallet.js';
import { harness, show } from './harness.js';

async function setup() {
  const ai = new FakeAI();
  const h = harness({ ai });
  const user = (await h.store.getUserByPhone('+573000000001'))!;
  h.store.data.hey = { enabled: true };
  h.store.data.heySubscriptions = {
    [user.id]: { trialEndsAt: new Date(Date.now() + 20 * 86_400_000).toISOString() },
  };
  const say = async (t: string) => show(await h.say(t)).join('\n');
  const press = async (id: string) => show(await h.press(id)).join('\n');
  /** What the AI reads in the next message about money. */
  const money = (x: Partial<MoneyExtraction>) => {
    const real = ai.extractMoney.bind(ai);
    ai.extractMoney = async () => {
      ai.extractMoney = real;
      return { items: [], question: null, update: null, ...x } as MoneyExtraction;
    };
  };
  const agenda = (x: Partial<AgendaExtraction>) => ai.agenda.push(x);
  const txs = () => h.store.data.wallet!.txs.filter((t) => !t.deletedAt);
  const items = () =>
    (h.store.data.daily ?? []) as { title: string; status: string; onDate: string | null }[];
  return { ai, h, user, say, press, money, agenda, txs, items };
}
const change = (target: number[], x: object = {}) =>
  ({
    update: {
      target,
      remove: false,
      amount: null,
      account: null,
      toAccount: null,
      category: null,
      counterparty: null,
      description: null,
      date: null,
      kind: null,
      ...x,
    },
  }) as unknown as Partial<MoneyExtraction>;

describe('what the second bank of conversations found (ADR-113)', () => {
  it('deleting every movement needs a yes, and a no leaves them', async () => {
    const { say, money, txs } = await setup();
    await say('gasté 10 mil en gasolina con Nequi');
    await say('gasté 20 mil en almuerzo con Nequi');
    await say('gasté 30 mil en mercado con Nequi');
    const before = txs().length;
    money(change([1, 2, 3], { remove: true }));
    expect(await say('borra lo de nequi todo')).toMatch(/¿Borro estos \*3 movimientos/);
    expect(txs()).toHaveLength(before);
    expect(await say('no')).toMatch(/no borré nada/);
    expect(txs()).toHaveLength(before);
    money(change([1, 2, 3], { remove: true }));
    await say('borra lo de nequi todo');
    expect(await say('sí, bórralos')).toMatch(/borré 3 movimientos/);
    expect(txs()).toHaveLength(before - 3);
  });

  it('a «sí» long after the question deletes nothing', async () => {
    const { say, money, txs } = await setup();
    for (const n of [10, 20, 30]) await say(`gasté ${n} mil en almuerzo con Nequi`);
    money(change([1, 2, 3], { remove: true }));
    await say('borra lo de nequi todo');
    await say('gracias');
    await say('sí');
    expect(txs()).toHaveLength(3);
  });

  it('another purchase does not change an old movement', () => {
    expect(buysAgain('el mercado me costó 215 con nequi')).toBe(true);
    expect(buysAgain('no, el mercado me costó 215')).toBe(false);
    expect(buysAgain('la gasolina fue de 80 mil')).toBe(false);
    expect(buysAgain('lo del mercado lo pagué ayer')).toBe(false);
    expect(inThousands(215, 'el mercado me costó 215 con nequi')).toBe(215_000);
    expect(inThousands(215, 'me costó 215 pesos')).toBe(215);
    expect(inThousands(215_000, 'me costó 215 mil')).toBe(215_000);
    expect(inThousands(500, 'un dulce de quinientos')).toBe(500);
  });

  it('a new goal does not take the place of another', async () => {
    const { say, money, h, user } = await setup();
    await h.store.saveWalletGoal(user.id, { name: 'Viaje', target: 3_000_000, targetDate: null });
    const plan = { kind: 'goal', name: 'Viaje', amount: 5_000_000, date: null };
    money({ plan } as unknown as Partial<MoneyExtraction>);
    await say('quiero ahorrar 5 millones para diciembre para las vacaciones');
    const goals = async () =>
      (await h.store.listWalletGoals(user.id)).map((g) => `${g.name} ${g.target}`).sort();
    expect(await goals()).toEqual(['Vacaciones 5000000', 'Viaje 3000000']);
    money({ plan: { ...plan, amount: 4_000_000 } } as unknown as Partial<MoneyExtraction>);
    await say('quiero ahorrar 4 millones para el viaje');
    expect(await goals()).toEqual(['Vacaciones 5000000', 'Viaje 4000000']);
  });

  it('a limit can be taken off', async () => {
    const { say, money, h, user } = await setup();
    await say('gasté 10 mil en gasolina con Nequi');
    await h.store.saveWalletBudget(user.id, null, 900_000);
    money({ plan: { kind: 'budget', category: null, amount: null } } as unknown as Partial<MoneyExtraction>);
    expect(await say('quita el tope de gastos')).toMatch(/Quité el tope/);
    expect(await h.store.listWalletBudgets(user.id)).toEqual([]);
  });

  it('money said while the contract is asked is recorded, and the question stays', async () => {
    const { h, say, txs } = await setup();
    expect(await say('hoy hice la capacitación en misión médica con el equipo')).toMatch(/contrato/i);
    const out = await say('gasté 20 mil en almuerzo con nequi');
    expect(txs().map((t) => t.amount)).toEqual([20_000]);
    expect(out).toMatch(/Y la actividad «hoy hice la capacitación/);
    const before = h.store.data.notes.length;
    await say('el primero');
    expect(h.store.data.notes).toHaveLength(before + 1);
    expect(h.store.data.notes.at(-1)!.text).toContain('misión médica');
    await say('eso fue ayer');
    expect(h.store.data.notes.at(-1)!.date).toBe('2026-09-27');
  });

  it('«no, déjala» brings back what was just taken off the agenda', async () => {
    const { say, agenda, h, user } = await setup();
    const one = { kind: 'event', title: 'Cita con el odontólogo', date: '2026-10-02', time: '10:00' };
    agenda({ items: [{ ...one, place: null, list: null, repeat: null, remindBefore: null }] } as never);
    await say('recordatorio: cita con el odontólogo el viernes a las 10');
    agenda({ update: { action: 'remove', target: [1] } } as never);
    await say('cancela la cita con el odontólogo');
    expect(await h.store.listDailyItems(user.id, '2026-09-01')).toHaveLength(0);
    await say('no, déjala');
    expect((await h.store.listDailyItems(user.id, '2026-09-01')).map((i) => i.title)).toEqual([
      'Cita con el odontólogo',
    ]);
  });

  it('a reminder without its title waits for it, with its day', async () => {
    const { ai, say } = await setup();
    expect(await say('recuérdame mañana')).toMatch(/¿Qué te recuerdo mañana\?/);
    await say('pagar el recibo del gas');
    expect(ai.agendaAsked.at(-1)!.text).toBe('recuérdame mañana pagar el recibo del gas');
  });

  it('understands what only makes sense with the message before', () => {
    for (const t of ['¿y en qué?', '¿y el jueves?', 'y ayer?']) expect(followsQuestion(t)).toBe(true);
    for (const t of ['y la gasolina fue 20 mil', 'y pagué el taxi', 'hola'])
      expect(followsQuestion(t)).toBe(false);
    for (const t of ['no, déjala', 'déjalo así', 'mentira, no la canceles']) expect(keepsIt(t)).toBe(true);
    for (const t of ['no', 'deja el pan en la lista']) expect(keepsIt(t)).toBe(false);
    expect(onlyWhere('en la alcaldía')).toBe(true);
    expect(onlyWhere('en el almuerzo gasté 20 mil')).toBe(false);
  });

  it('what is still to be done goes to the agenda', () => {
    expect(onlyDaily('mañana toca sacar los antecedentes')).toBe(true);
    expect(onlyDaily('mañana toca pagar la luz y hoy gasté 20 mil')).toBe(false);
    expect(doneAndToCome('hoy hice visitas domiciliarias y mañana a las 8 tengo comité')).toEqual({
      done: 'hoy hice visitas domiciliarias',
      next: 'mañana a las 8 tengo comité',
    });
    expect(doneAndToCome('hoy hice visitas y talleres con el equipo')).toBeNull();
  });

  it('answers about the contract with what is recorded', async () => {
    const { say } = await setup();
    expect(await say('¿quién es mi supervisor?')).toContain('👤');
    expect(await say('¿cuáles son mis obligaciones?')).toContain('1. ');
    expect(await say('¿cuánto me pagan en el contrato de EBS?')).toMatch(/al mes/);
    expect(await say('¿cuándo termina mi contrato?')).toMatch(/📅 Del/);
    const pila = await say('¿cuánto debo pagar de seguridad social?');
    expect(pila).toContain('Salud (12,5 %)');
    expect(pila).toContain('ARL');
  });

  it('knows the questions about the service', () => {
    expect(matchCommand('cambié de número de celular')).toBe('new_phone');
    expect(matchCommand('quiero cancelar mi cuenta')).toBe('close_account');
    expect(matchCommand('¿cómo pago el servicio?')).toBe('payments');
    expect(matchCommand('quiero la factura del servicio')).toBe('invoice');
    expect(matchCommand('no entiendo nada')).toBe('help');
    expect(matchCommand('pagué la factura del servicio de agua')).toBeNull();
    expect(matchCommand('quiero cancelar la cita')).toBeNull();
    expect(matchCommand('tengo otro número de contrato')).toBeNull();
  });

  it('is kind and clear with what is not a request', async () => {
    const { say } = await setup();
    expect(await say('feliz año')).toContain('Igualmente');
    expect(await say('eres un robot?')).toContain('asistente automático');
    expect(await say('¿?')).toContain('¿En qué te ayudo?');
  });
});
