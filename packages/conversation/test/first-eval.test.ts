import { describe, expect, it } from 'vitest';
import { FakeAI } from '../src/fakes.js';
import { matchCommand } from '../src/intents.js';
import { ownLoan, saidDebt } from '../src/wallet.js';
import { harness, show } from './harness.js';

async function start(ai = new FakeAI()) {
  const h = harness({ ai });
  const user = (await h.store.getUserByPhone('+573000000001'))!;
  h.store.data.hey = { enabled: true };
  h.store.data.heySubscriptions = {
    [user.id]: { trialEndsAt: new Date(Date.now() + 20 * 86_400_000).toISOString() },
  };
  return { h, ai, user };
}

describe('what the first test conversations found (ADR-108)', () => {
  it('takes the contract said in words', async () => {
    for (const [answer, count] of [
      ['el segundo', 1],
      ['en el de EBS', 1],
      ['Salud Pública', 1],
      ['ambos', 2],
      ['en los dos', 2],
      ['2', 1],
    ] as const) {
      const { h } = await start();
      const before = h.store.data.notes.length;
      await h.say('Hoy capacité al personal en misión médica');
      await h.say(answer);
      const made = h.store.data.notes.slice(before);
      const asks = h.store.data.conversations.at(-1)!.flow === 'note_obligation';
      expect(made.length === count || asks, answer).toBe(true);
    }
  });

  it('knows who asks for help, the signature or a certificate, and who does not', () => {
    expect(matchCommand('necesito hablar con una persona')).toBe('support');
    expect(matchCommand('esto no me funciona, ayúdenme')).toBe('help');
    expect(matchCommand('quiero poner mi firma')).toBe('signature');
    expect(matchCommand('¿Dónde saco el certificado de la procuraduría?')).toBe('guide');
    for (const t of [
      'recuérdame hablar con una persona del banco',
      'hablé con una persona de la alcaldía',
      'quiero firmar un documento',
      'mañana toca sacar los antecedentes',
      'el equipo de frío no funciona en la IPS',
    ])
      expect(matchCommand(t), t).toBeNull();
  });

  it('is kind to thanks, laughs and emojis', async () => {
    const { h } = await start();
    for (const t of ['gracias, muy amable', 'muchas gracias por la ayuda', 'jajaja', '👍', '🙏🏽'])
      expect(show(await h.say(t))[0], t).toMatch(/^😊/);
  });

  it('turns the morning summary off and on, and explains each service', async () => {
    const { h, user } = await start();
    expect(show(await h.say('No me envíes más el resumen de la mañana'))[0]).toContain('No te envío más');
    expect(h.store.data.daily!.summaryOff).toEqual([user.id]);
    await h.say('vuelve a enviarme el resumen de la mañana');
    expect(h.store.data.daily!.summaryOff).toEqual([]);
    expect(show(await h.say('¿Qué puedes hacer en Daily?'))[0]).toContain('*Pascal Daily*');
    expect(show(await h.say('¿cómo funciona Wallet?'))[0]).toContain('*Pascal Wallet*');
  });

  it('lists the last movements, and what was spent yesterday', async () => {
    const { h, ai } = await start();
    await h.say('gasté 10 mil en gasolina con Nequi');
    const ask = (kind: 'movements' | 'spending', period: 'month' | 'yesterday') => {
      ai.extractMoney = async () => ({ items: [], question: { kind, category: null, period } });
    };
    ask('movements', 'month');
    expect(show(await h.say('mis deudas'))[0]).toMatch(/últimos movimientos:\n🔴 − \$ 10\.000 · .*Nequi/);
    ask('spending', 'yesterday');
    expect(show(await h.say('mis deudas'))[0]).toContain('$ 0* ayer');
  });

  it('keeps two loans of the same bank apart, and one day is not an installment', () => {
    const known = ['Crediservir - Préstamo Casa', 'Gte'];
    const loan = (t: string) => ownLoan('Crediservir - Préstamo Casa', t, known);
    expect(loan('Debo 5.820.000 a crediservir - préstamo díez')).toBe('Crediservir - préstamo díez');
    expect(loan('debo 2 millones a Crediservir - préstamo casa.')).toBe('Crediservir - Préstamo Casa');
    expect(loan('le pagué 100 mil a crediservir')).toBe('Crediservir - Préstamo Casa');
    expect(loan('pagué 420 mil a crediservir - préstamo casa desde Nequi')).toBe(
      'Crediservir - Préstamo Casa',
    );
    const d = { name: 'Gte', amount: null, mine: true, adds: true, payment: null, day: 10 };
    expect(saidDebt(d, 'tengo que pagarle a Gte el 10 de octubre', true).day).toBeNull();
    expect(saidDebt(d, 'la cuota de Gte es los 10', true).day).toBe(10);
  });
});
