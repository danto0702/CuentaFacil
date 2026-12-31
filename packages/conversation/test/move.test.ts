import { describe, expect, it } from 'vitest';
import { DEMO_PHONES } from '../src/demo.js';
import type { AgendaItem } from '../src/domain.js';
import { FakeAI } from '../src/fakes.js';
import { placeSaid } from '../src/move.js';
import type { Outgoing } from '../src/ports.js';
import { harness, show } from './harness.js';

const item = (title: string): AgendaItem => ({
  kind: 'task',
  title,
  date: null,
  time: null,
  place: null,
  list: null,
  repeat: null,
  remind: null,
  wantsReminder: false,
});
async function start(ai = new FakeAI()) {
  const h = harness({ ai });
  const user = (await h.store.getUserByPhone(DEMO_PHONES.maria))!;
  h.store.data.hey = { enabled: true };
  h.store.data.heySubscriptions = {
    [user.id]: { trialEndsAt: new Date(Date.now() + 20 * 86_400_000).toISOString() },
  };
  const spent = async () => (await h.store.walletBalances(user.id)).reduce((n, b) => n + b.balance, 0);
  const tasks = async () =>
    (await h.store.listDailyItems(user.id, '2000-01-01'))
      .filter((i) => i.status === 'open')
      .map((i) => i.title);
  const [contract] = await h.store.listContracts(user.id);
  const notes = async () =>
    (await h.store.listNotes(contract!.id, contract!.startDate, contract!.endDate)).map((n) => n.text);
  return { h, ai, user, spent, tasks, notes };
}

describe('the person says where it goes (ADR-104)', () => {
  it('moves the last message from Wallet to Daily, and says when it is already there', async () => {
    const { h, ai, spent, tasks } = await start();
    await h.say('gasté 10 mil en gasolina con Nequi');
    await h.say('pagué 20 mil del recibo de la luz con Nequi');
    expect(await spent()).toBe(-30_000);
    ai.agenda = [{ items: [item('Pagar la luz')] }];
    const out = show(await h.say('No, eso va en Daily'));
    expect(out[0]).toBe('↪️ Lo quité de Wallet y lo pasé a Daily.');
    expect(ai.agendaAsked.at(-1)!.text).toBe('pagué 20 mil del recibo de la luz con Nequi');
    // Only what that message recorded.
    expect(await spent()).toBe(-10_000);
    expect(await tasks()).toEqual(['Pagar la luz']);
    expect(show(await h.say('esto va en daily'))[0]).toBe('👍 Eso ya está en Daily.');
    // And back.
    expect(show(await h.say('pásalo a Wallet'))[0]).toBe('↪️ Lo quité de Daily y lo pasé a Wallet.');
    expect(await tasks()).toEqual([]);
    expect(await spent()).toBe(-30_000);
  });

  it('never takes back an older movement that the message only corrected', async () => {
    const { h, ai, spent } = await start();
    await h.say('gasté 10 mil en gasolina con Nequi');
    ai.agenda = [{ items: [item('x')] }];
    await h.say('eran 12 mil');
    const before = await spent();
    await h.say('esto va en Daily');
    expect(await spent()).toBe(before);
  });

  it('keeps it where it was if the other place did not take it', async () => {
    const { h, spent } = await start();
    await h.say('gasté 10 mil en gasolina con Nequi');
    const out = show(await h.say('esto va en Daily'));
    expect(out.at(-1)).toBe('Lo que ya había anotado en Wallet sigue ahí.');
    expect(await spent()).toBe(-10_000);
  });

  it('moves an activity of the contract to Daily, and the other way', async () => {
    const { h, ai, tasks, notes } = await start();
    const text = 'Hoy hice la visita de seguimiento a la IPS de Ábrego con el equipo';
    const had = await notes();
    // With two contracts it asks first: the message is still that one, whatever button comes after.
    const pick = async (out: Outgoing[]) => {
      const all = out
        .flatMap((o) => (o.type === 'buttons' ? o.buttons : []))
        .find((b) => b.title === 'Ambos');
      await h.press(all!.id);
    };
    await pick(await h.say(text));
    expect((await notes()).length).toBe(had.length + 1);
    ai.agenda = [{ items: [item('Visita')] }];
    expect(show(await h.say('eso va en mi agenda'))[0]).toBe('↪️ Lo quité de CuentaFacil y lo pasé a Daily.');
    expect(await notes()).toEqual(had);
    expect(await tasks()).toEqual(['Visita']);
    const back = await h.say('no, es del contrato');
    expect(show(back)[0]).toBe('↪️ Lo quité de Daily y lo pasé a CuentaFacil.');
    await pick(back);
    expect(await tasks()).toEqual([]);
    expect(await notes()).toContain(text);
  });

  it('takes the place said with the message, without touching the one before', async () => {
    const { h, ai, spent, tasks } = await start();
    await h.say('gasté 10 mil en gasolina con Nequi');
    ai.agenda = [{ items: [item('Llamar a Ana')] }];
    await h.say('Daily: llamar a Ana');
    expect(ai.agendaAsked.at(-1)!.text).toBe('llamar a Ana');
    expect(await tasks()).toEqual(['Llamar a Ana']);
    expect(await spent()).toBe(-10_000);
  });

  it('when the AI fails it asks instead of guessing, and «Daily» answers', async () => {
    class Down extends FakeAI {
      override async routeMessage(): Promise<never> {
        throw new Error('down');
      }
    }
    const ai = new Down();
    const { h, tasks, notes } = await start(ai);
    const had = await notes();
    const out = show(await h.say('El equipo de Ábrego visita la IPS con la supervisora'));
    expect(out[0]).toContain('[💰 Wallet] [📅 Daily] [📄 CuentaFacil]');
    expect(await notes()).toEqual(had);
    ai.agenda = [{ items: [item('Visita')] }, { items: [item('Comité')] }];
    await h.say('en Daily');
    expect(await tasks()).toEqual(['Visita']);
    await h.say('El comité de Ábrego con la supervisora del hospital');
    await h.press('hey:to:daily');
    expect(await tasks()).toEqual(['Visita', 'Comité']);
  });

  it('a question left open days ago does not swallow the next message (ADR-105)', async () => {
    const { h, user, spent, notes } = await start();
    const had = await notes();
    for (const flow of ['short_unclear', 'note_write']) {
      const before = await spent();
      await h.store.saveConversation({
        userId: user.id,
        flow,
        step: 'ask',
        context: { noteText: 'El Dr Carlos Bonilla debe 25.000' },
        updatedAt: '2020-01-01T00:00:00Z',
      });
      await h.say('gasté 10 mil en gasolina con Nequi');
      expect(await spent(), flow).toBe(before - 10_000);
    }
    expect(await notes()).toEqual(had);
  });

  it('paying a debt is always for Wallet, without asking the router', async () => {
    class Wrong extends FakeAI {
      override async routeMessage() {
        return { skills: ['cuentafacil' as const], confidence: 0.9 };
      }
    }
    const { h } = await start(new Wrong());
    const out = show(await h.say('Pagué 20.000.000 a La deuda con Gte')).join();
    expect(out).toContain('20.000.000');
    expect(out).not.toMatch(/actividad|CuentaFacil/);
  });

  it('what CuentaFacil does not understand either is asked with the three places', async () => {
    class Lost extends FakeAI {
      override async routeMessage() {
        return { skills: ['cuentafacil' as const], confidence: 0.9 };
      }
      override async interpretMessage() {
        return {
          intent: 'unclear' as const,
          month: null,
          guess: null,
          question: '¿Qué quieres?',
          date: null,
        };
      }
    }
    const { h, ai, tasks } = await start(new Lost());
    const say = 'El Dr Carlos Bonilla y Carolina de Pascal Sign';
    expect(show(await h.say(say))[0]).toContain('[💰 Wallet] [📅 Daily] [📄 CuentaFacil]');
    ai.agenda = [{ items: [item('Carlos y Carolina')] }];
    await h.press('hey:to:daily');
    expect(await tasks()).toEqual(['Carlos y Carolina']);
    // CuentaFacil, once chosen, asks in its own words instead of asking the place again.
    await h.say(say);
    expect(show(await h.press('hey:to:cf'))[0]).toContain('[Es una actividad]');
  });

  it('asks which one when there is nothing recent', async () => {
    const { h } = await start();
    expect(show(await h.say('esto va en Wallet'))[0]).toMatch(/^¿Qué va en Wallet\?/);
  });

  it('only the whole message is an order', () => {
    expect(placeSaid('Anótalo en CuentaFacil, por favor')?.place).toBe('cuentafacil');
    expect(placeSaid('esto va en deili')?.place).toBe('daily');
    for (const t of [
      'No va en Wallet',
      'Esto no va en Daily',
      'Daily',
      'Es del contrato 0649',
      'Hoy pasé a la agenda la visita',
      'Contrato: hice la visita',
      'Reunión en el contrato: hablamos de la cuenta',
      'La actividad va en el informe de octubre',
    ])
      expect(placeSaid(t), t).toBeNull();
  });
});
