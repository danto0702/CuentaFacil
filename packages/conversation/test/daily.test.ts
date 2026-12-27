import { describe, expect, it } from 'vitest';
import { answersDaily, morningMessage, nextReminder, reminderMessage } from '../src/daily.js';
import { DEMO_PHONES } from '../src/demo.js';
import type { AgendaItem, DailyItem } from '../src/domain.js';
import { FakeAI } from '../src/fakes.js';
import type { Outgoing } from '../src/ports.js';
import { harness, show } from './harness.js';

const PHONE = '+573009998866';
/** Sunday; the clock of the tests is always 10:00 a. m. in Bogotá. */
const TODAY = '2026-12-27';

async function start(phone = PHONE) {
  const ai = new FakeAI();
  const h = harness({ phone, today: TODAY, ai });
  h.store.data.hey = { enabled: true };
  if (phone === PHONE) await h.press('consent:yes');
  await h.press('hey:trial');
  const user = (await h.store.getUserByPhone(phone))!;
  const items = () => h.store.data.daily?.items.filter((i) => i.userId === user.id) ?? [];
  return { h, ai, user, items };
}
const item = (x: Partial<AgendaItem>): AgendaItem => ({
  kind: 'task',
  title: 'Llamar al banco',
  list: null,
  date: null,
  time: null,
  place: null,
  repeat: null,
  remind: null,
  wantsReminder: false,
  ...x,
});
const change = {
  target: [],
  action: 'change' as const,
  title: null,
  date: null,
  time: null,
  place: null,
  list: null,
  repeat: null,
  remind: null,
  noReminder: false,
  once: false,
};
const weekly = { every: 'week' as const, interval: 1, weekdays: [1], nth: null };
const button = (out: Outgoing[], prefix: string): string => {
  for (const o of out) {
    const x = (o.type === 'buttons' ? o.buttons : o.type === 'list' ? o.rows : []).find((b) =>
      b.id.startsWith(prefix),
    );
    if (x) return x.id;
  }
  throw new Error(`no ${prefix} in ${JSON.stringify(show(out))}`);
};

describe('Pascal Daily in the chat (ADR-092)', () => {
  it('writes down a meeting, reminds 30 minutes before and can be undone', async () => {
    const { h, ai, items } = await start();
    ai.agenda = [
      {
        items: [
          item({
            kind: 'event',
            title: 'Reunión con Ana',
            date: '2026-12-28',
            time: '15:00',
            place: 'el café',
          }),
        ],
      },
    ];
    const out = await h.say('Reunión con Ana mañana a las 3 en el café');
    expect(show(out)[0]).toBe(
      '✅ Anotado\n📅 *Reunión con Ana*\nMañana, 3:00 p. m. · 📍 el café\n⏰ Te aviso 30 minutos antes. [Deshacer]',
    );
    expect(items()[0]).toMatchObject({ remindAt: '2026-12-28T19:30:00.000Z', atTime: '15:00' });
    expect(show(await h.say('¿qué tengo mañana?'))[0]).toBe(
      '📅 *Tu agenda*\n\n*Mañana*\n• 3:00 p. m. · Reunión con Ana · el café',
    );
    expect(show(await h.press(button(out, 'dai:undo:')))[0]).toBe('↩️ Listo, no anoté *Reunión con Ana*.');
    expect(show(await h.say('mi agenda'))[0]).toMatch(
      /^📅 No tienes nada anotado de hoy al sábado 2 de enero\./,
    );
  });

  it('asks the time of a meeting and takes a bare answer', async () => {
    const { h, ai, items } = await start();
    ai.agenda = [
      { items: [item({ kind: 'event', title: 'Cita médica', date: '2026-12-31' })] },
      { update: { ...change, time: '16:00' } },
    ];
    expect(show(await h.say('cita médica el jueves'))[0]).toContain('¿A qué hora es?');
    const out = show(await h.say('a las 4'))[0];
    expect(out).toBe(
      '✏️ Así quedó\n📅 *Cita médica*\nJueves 31 de diciembre, 4:00 p. m.\n⏰ Te aviso 30 minutos antes.',
    );
    expect(ai.agendaAsked[1]!.asked).toBe(true);
    expect(items()).toHaveLength(1);
  });

  it('takes a bare time only after asking, never work or money', () => {
    const mem = { at: '', txs: [], unknown: [], drafts: [], daily: { ids: ['x'], asked: true } };
    for (const t of [
      'a las 4',
      'a las 3 y media de la tarde',
      'el lunes a las 8',
      'mañana',
      'el 15 de enero',
    ])
      expect(answersDaily(mem, t), t).toBe(true);
    for (const t of ['lunes taller con 20 personas', '20 mil', 'gasolina 10', 'hoy hice visitas'])
      expect(answersDaily(mem, t), t).toBe(false);
    expect(answersDaily({ ...mem, daily: { ids: ['x'], asked: false } }, 'a las 4')).toBe(false);
  });

  it('keeps lists and marks things as done by saying it or tapping', async () => {
    const { h, ai, items } = await start();
    ai.agenda = [
      { items: ['Huevos', 'Pan'].map((title) => item({ title, list: 'mercado' })) },
      { update: { ...change, action: 'done', target: [1] } },
    ];
    expect(show(await h.say('agrega huevos y pan a la lista de mercado'))[0]).toBe(
      '✅ Agregué a la lista *mercado*:\n☐ Huevos\n☐ Pan [Deshacer]',
    );
    expect(show(await h.say('ya compré los huevos'))[0]).toBe('✅ ¡Listo! *Huevos* [Deshacer]');
    const list = await h.say('mis tareas');
    expect(show(list)[0]).toBe('📝 *Lista mercado*\n☐ Pan');
    const done = await h.press(button(list, 'dai:done:'));
    expect(items().every((i) => i.status === 'done')).toBe(true);
    await h.press(button(done, 'dai:open:'));
    expect(
      items()
        .filter((i) => i.status === 'open')
        .map((i) => i.title),
    ).toEqual(['Pan']);
  });

  it('repeats, and moving or finishing one day leaves the others', async () => {
    const { h, ai, items } = await start();
    ai.agenda = [
      {
        items: [item({ kind: 'event', title: 'Comité', date: '2026-12-27', time: '08:00', repeat: weekly })],
      },
      { update: { ...change, target: [1], once: true, date: '2026-12-29' } },
    ];
    expect(show(await h.say('reunión de comité cada lunes a las 8'))[0]).toBe(
      '✅ Anotado\n📅 *Comité*\nCada lunes, 8:00 a. m.\nEmpieza mañana.\n⏰ Te aviso 30 minutos antes. [Deshacer]',
    );
    await h.say('la reunión de esta semana pásala al martes');
    const [series, moved] = items();
    expect(series).toMatchObject({ closed: ['2026-12-28'], remindAt: '2027-01-04T12:30:00.000Z' });
    expect(moved).toMatchObject({ onDate: '2026-12-29', repeat: null, atTime: '08:00' });
  });

  it('does not touch anything when it is not clear what', async () => {
    const { h, ai, items } = await start();
    ai.agenda = [{ items: [item({ date: '2026-12-28', time: '09:00' })] }];
    await h.say('recuérdame llamar al banco mañana a las 9');
    // Hours later, nothing was just mentioned.
    h.clock.set('2026-12-28');
    ai.agenda = [{ update: { ...change, action: 'remove' } }];
    expect(show(await h.say('cancela eso'))[0]).toMatch(/^🔎 No encontré eso/);
    expect(items()[0]!.status).toBe('open');
  });

  it('one message can have an expense and a reminder', async () => {
    const { h, ai } = await start();
    ai.agenda = [{ items: [item({ title: 'Enviar la propuesta', date: '2026-12-28' })] }];
    const out = show(await h.say('gasté 80 mil en almuerzo y recuérdame enviar la propuesta mañana'));
    expect(out.join('\n')).toMatch(/Gasto \$ 80\.000[\s\S]*Enviar la propuesta/);
  });

  it('says what is not ready yet, and still writes it down', async () => {
    const { h, ai } = await start();
    ai.agenda = [{ later: 'delegate', items: [item({ title: 'Luis: informe', date: '2027-01-01' })] }];
    const out = show(await h.say('encárgale a Luis el informe para el viernes')).join('\n');
    expect(out).toMatch(/Luis: informe[\s\S]*Todavía no le puedo escribir a otra persona/);
  });

  it('buttons of a reminder: done, one hour later, tomorrow', async () => {
    const { h, ai, items } = await start();
    ai.agenda = [{ items: [item({ date: TODAY, time: '11:00' })] }];
    await h.say('recuérdame llamar al banco hoy a las 11');
    const i = items()[0]!;
    const out = [reminderMessage(i, new Date(i.remindAt!))];
    expect(show(out)[0]).toBe('⏰ *Llamar al banco* · 11:00 a. m. [✅ Listo] [En 1 hora] [Mañana]');
    expect(show(await h.press(button(out, 'dai:snz:')))[0]).toBe(
      '⏰ Te aviso de *Llamar al banco* a las 11:00 a. m.',
    );
    expect(show(await h.press(button(out, 'dai:tom:')))[0]).toBe(
      '📅 *Llamar al banco* quedó para mañana, 11:00 a. m.',
    );
    expect(items()[0]).toMatchObject({ onDate: '2026-12-28', remindAt: '2026-12-28T16:00:00.000Z' });
    await h.press(button(out, 'dai:done:'));
    expect(items()[0]).toMatchObject({ status: 'done', remindAt: null });
  });

  it('needs Hey Pascal, and the work of a contractor stays in CuentaFacil', async () => {
    const h = harness({ phone: PHONE, today: TODAY });
    h.store.data.hey = { enabled: true };
    await h.press('consent:yes');
    expect(show(await h.say('recuérdame llamar al banco'))[0]).toMatch(/Daily.*hace parte de \*Hey Pascal\*/);
    const c = await start(DEMO_PHONES.maria);
    await c.h.say('Hoy hice un taller de lavado de manos con 20 personas del contrato');
    expect(c.items()).toHaveLength(0);
    expect(c.ai.agendaAsked).toHaveLength(0);
  });
});

describe('reminders and the morning summary (ADR-092)', () => {
  const base: DailyItem = {
    id: 'a',
    userId: 'u',
    kind: 'task',
    title: 'Pastilla',
    list: null,
    onDate: '2026-12-20',
    atTime: '20:00',
    place: null,
    repeat: 'FREQ=DAILY',
    closed: [],
    remindBefore: 0,
    remindAt: null,
    status: 'open',
  };
  it('goes to the next one that is still ahead', () => {
    const now = new Date('2026-12-28T01:00:00Z'); // 8 p. m. sharp
    expect(nextReminder(base, now)).toBe('2026-12-29T01:00:00.000Z');
    expect(nextReminder({ ...base, repeat: null }, now)).toBeNull();
    expect(nextReminder({ ...base, status: 'done' }, now)).toBeNull();
    expect(nextReminder({ ...base, remindBefore: 1440, repeat: 'FREQ=WEEKLY;BYDAY=SU' }, now)).toBe(
      '2027-01-03T01:00:00.000Z',
    );
  });
  it('tells the day and what was left from before', () => {
    const old = { ...base, id: 'b', title: 'Pagar la luz', repeat: null, atTime: null, onDate: '2026-12-26' };
    expect(show([morningMessage([base, old], TODAY)!])[0]).toBe(
      '☀️ *Tu día*, domingo 27\n\n☐ 8:00 p. m. · Pastilla\n\n⏳ *Pendiente de antes*\n☐ Pagar la luz (ayer) [No enviar más]',
    );
    expect(morningMessage([{ ...base, closed: [TODAY] }], TODAY)).toBeNull();
  });
});
