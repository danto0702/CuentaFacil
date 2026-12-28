import { describe, expect, it } from 'vitest';
import { DEMO_PHONES } from '../src/demo.js';
import type { Meeting, MeetingMinutes } from '../src/domain.js';
import { FakeAI, FakeSTT } from '../src/fakes.js';
import { asksMinutes, commitmentItems, processMeeting } from '../src/meetings.js';
import type { Outgoing } from '../src/ports.js';
import { harness, show } from './harness.js';

const PHONE = '+573009998877';
const MINUTES: MeetingMinutes = {
  title: 'Jornada de vacunación',
  date: null,
  place: 'Sala 2',
  attendees: ['Ana', 'Luis'],
  summary: 'Se organizó la jornada de enero.',
  topics: [{ title: 'Jornada', points: ['Se revisó el plan.'] }],
  decisions: ['Hacerla el 15 de enero.'],
  commitments: [
    { what: 'Pedir el transporte', who: null, date: null, time: null },
    { what: 'Enviar el informe', who: 'Marta', date: '2026-12-29', time: '15:00' },
  ],
  doubts: ['No se oyó cuántas neveras hay.'],
};

async function start(phone = PHONE) {
  const ai = new FakeAI();
  ai.minutes = MINUTES;
  const h = harness({ phone, today: '2026-12-28', ai });
  h.store.data.hey = { enabled: true };
  if (phone === PHONE) await h.press('consent:yes');
  await h.press('hey:trial');
  const user = (await h.store.getUserByPhone(phone))!;
  const only = (): Meeting => h.store.data.meetings![0]!.m;
  /** What the worker does apart from the chat. */
  const work = (attempts = 1, stt = new FakeSTT()) =>
    processMeeting({ store: h.store, stt, ai, clock: h.clock }, { ...only(), attempts });
  const used = () => h.store.data.minutesRecorded?.[user.id] ?? 0;
  return { h, ai, user, only, work, used };
}
const press = (out: Outgoing[], title: string): string => {
  for (const o of out) {
    const b = (o.type === 'buttons' ? o.buttons : o.type === 'list' ? o.rows : []).find((x) =>
      x.title.includes(title),
    );
    if (b) return b.id;
  }
  throw new Error(`no ${title} in ${JSON.stringify(show(out))}`);
};

describe('minutes of recorded meetings (ADR-099)', () => {
  it('asks for the consent before listening, then drafts, corrects, approves and writes the tasks', async () => {
    const { h, only, work, used } = await start();
    const got = await h.audio('[42 min] Buenos días, empecemos.');
    expect(show(got)).toHaveLength(1);
    expect(show(got)[0]).toMatch(/\*42 minutos\*[\s\S]*estuvieron de acuerdo/);
    expect(only()).toMatchObject({ status: 'waiting', transcript: null });
    expect(used()).toBe(0);

    expect(show(await h.press(press(got, 'Sí')))[0]).toContain('Te quedan 138 minutos');
    expect(only().status).toBe('queued');
    expect(show(await h.press(press(got, 'Sí')))[0]).toContain('Ya la estoy escuchando');
    expect(used()).toBe(42);

    const draft = (await work())!;
    expect(show(draft)[0]).toMatch(
      /Borrador del acta: Jornada[\s\S]*Pedir el transporte — _sin responsable_/,
    );
    expect(show(draft)[0]).toContain('Enviar el informe — Marta, mañana, 3:00 p. m.');
    await h.press(press(draft, 'Corregir'));
    const fixed = await h.say('el transporte lo pide Luis');
    expect(show(fixed)[0]).toContain('Pedir el transporte — Luis');

    const approved = await h.press(press(fixed, 'Aprobar'));
    expect(show(approved).slice(0, 2)).toEqual(['📎 Acta.docx', '📎 Acta.pdf']);
    await h.press(press(approved, 'Anotar compromisos'));
    expect(h.store.data.daily!.items.map((i) => i.title).sort()).toEqual([
      'Luis: Pedir el transporte',
      'Marta: Enviar el informe',
    ]);
    expect(show(await h.press(press(approved, 'Anotar compromisos')))[0]).toContain('ya están en tus tareas');
    expect(show(await h.press(press(approved, 'transcripción')))).toEqual(['📎 Transcripcion.docx']);
    expect(show(await h.press(press(await h.say('mis actas'), 'Jornada')))[0]).toBe('📎 Acta.docx');
  });

  it('without the consent the recording is deleted unheard', async () => {
    const { h, used } = await start();
    const got = await h.audio('[42 min] hola');
    expect(show(await h.press(press(got, 'No les')))[0]).toContain('borré la grabación sin escucharla');
    expect(h.store.data.meetings).toHaveLength(0);
    expect(used()).toBe(0);
  });

  it('a long voice note that is not a meeting goes on as always, and a short one is not asked about', async () => {
    const { h } = await start();
    const got = await h.audio('[6 min] recuérdame llamar al banco mañana');
    const out = await h.press(press(got, 'nota de voz'));
    expect(show(out)[0]).toContain('Te entendí');
    expect(h.store.data.meetings).toHaveLength(0);
    expect(show(await h.audio('recuérdame pagar la luz'))[0]).toContain('Te entendí');
  });

  it('takes a short recording when they said so, and an audio sent as a file', async () => {
    const { h } = await start();
    expect(show(await h.say('Voy a grabar una reunión'))[0]).toContain('Vamos a grabar esta reunión');
    expect(show(await h.audio('hola'))[0]).toContain('*1 minuto*');
    expect(show(await h.file('Reunion.m4a', 'application/octet-stream', '[90 min] hola'))[0]).toContain(
      '*90 minutos*',
    );
    expect(show(await h.file('Reunion.m4a', 'audio/mp4', '[200 min] hola'))[0]).toContain('3 horas');
  });

  it('says what is left when it does not fit in the month, and sells more minutes', async () => {
    const { h, only } = await start();
    await h.press(press(await h.audio('[100 min] a'), 'Sí'));
    const out = await h.press(press(await h.audio('[90 min] b'), 'Sí'));
    expect(show(out)[0]).toContain('quedan *80* de 180');
    expect(only().status).toBe('waiting');
    expect(show(await h.press(press(out, 'Sumar')))[0]).toMatch(/120 minutos[\s\S]*4\.900/);
  });

  it('gives the minutes back when there is no meeting or it keeps failing', async () => {
    const { h, ai, only, work, used } = await start();
    await h.press(press(await h.audio('[10 min] a'), 'Sí'));
    ai.minutes = null;
    expect(show((await work())!)[0]).toContain('No te descontué');
    expect(used()).toBe(0);
    expect(h.store.data.meetings).toHaveLength(0);

    await h.press(press(await h.audio('[10 min] a'), 'Sí'));
    const down = { transcribe: async () => Promise.reject(new Error('down')) };
    expect(await work(1, down)).toBeNull();
    expect(used()).toBe(10);
    const failed = (await work(3, down))!;
    expect(used()).toBe(0);
    ai.minutes = MINUTES;
    await h.press(press(failed, 'Intentar'));
    expect(only().status).toBe('queued');
    expect(used()).toBe(10);
  });

  it('nobody else can open it, and a gestor working for another person is not asked', async () => {
    const { h, only } = await start();
    const got = await h.audio('[10 min] a');
    const maria = h.as(DEMO_PHONES.maria);
    await maria.press('hey:trial');
    expect(show(await maria.press(press(got, 'Sí')))[0]).toContain('ya no está guardada');
    expect(only().status).toBe('waiting');
  });

  it('what a contractor did at work is not a request for minutes', async () => {
    for (const t of ['Elaboré el acta de la reunión', 'Hice el acta del comité', 'Asistí a una reunión'])
      expect(asksMinutes(t)).toBeNull();
    for (const t of ['Quiero hacer un acta', 'hazme el acta de esta reunión', 'Voy a grabar una reunión.'])
      expect(asksMinutes(t)).toBe('new');
    expect(asksMinutes('Mis actas')).toBe('list');
  });

  it('knows which commitments are of the person', () => {
    const x = { ...MINUTES, commitments: MINUTES.commitments.map((c) => ({ ...c, who: 'Marta' })) };
    expect(commitmentItems(x, 'Marta Ruiz')[0]!.title).toBe('Pedir el transporte');
    expect(commitmentItems(x, 'Martaluz Ruiz')[0]!.title).toBe('Marta: Pedir el transporte');
  });
});
