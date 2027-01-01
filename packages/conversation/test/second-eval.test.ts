import { describe, expect, it } from 'vitest';
import { FakeAI } from '../src/fakes.js';
import { matchCommand } from '../src/intents.js';
import type { HeySkill } from '../src/ports.js';
import { justThat } from '../src/wallet.js';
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

describe('what the second test conversations found (ADR-109)', () => {
  it('corrects the movement just recorded, never an older one', async () => {
    const { h, ai } = await start();
    await h.say('gasté 10 mil en gasolina con Nequi');
    const old = h.store.data.wallet!.txs.at(-1)!.id;
    // Long after: the first one is only among the saved ones.
    h.store.data.conversations.at(-1)!.context = {};
    await h.say('gasté 20 mil en gasolina con Nequi');
    ai.extractMoney = async () => ({
      items: [],
      question: null,
      update: {
        target: [2],
        remove: false,
        kind: null,
        amount: 25_000,
        account: null,
        toAccount: null,
        category: null,
        counterparty: null,
        description: null,
        date: null,
      },
    });
    await h.say('no, eran 25 mil');
    const txs = h.store.data.wallet!.txs;
    expect(txs.find((t) => t.id === old)!.amount).toBe(10_000);
    expect(txs.at(-1)!.amount).toBe(25_000);
  });

  it('knows when a correction names nothing', () => {
    for (const t of ['no, eran 25 mil', 'Eran 120.000', 'no, son 25 mil pesos', 'fue $30.000'])
      expect(justThat(t), t).toBe(true);
    for (const t of ['el almuerzo de ayer eran 25 mil', 'no, eran 25 mil del taxi', 'fue ayer'])
      expect(justThat(t), t).toBe(false);
  });

  it('writes down what is still to come in Daily when the AI doubts', async () => {
    const { h, ai } = await start();
    const route = (skills: HeySkill[]) => {
      ai.routeMessage = async () => ({ skills, confidence: 0.5 });
    };
    route(['cuentafacil', 'daily']);
    const before = h.store.data.notes.length;
    await h.say('reunión con la supervisora mañana a las 10');
    expect(ai.agendaAsked.map((x) => x.text)).toEqual(['reunión con la supervisora mañana a las 10']);
    expect(show(await h.say('hice la visita a la IPS en la mañana'))[0]).toContain('¿Dónde va');
    expect(ai.agendaAsked).toHaveLength(1);
    expect(h.store.data.notes.length).toBe(before);
  });

  it('starts the report over when asked in other words', () => {
    expect(matchCommand('borra todo y empecemos de nuevo el informe')).toBe('reset');
    expect(matchCommand('borra todo lo del mercado')).toBeNull();
  });
});
