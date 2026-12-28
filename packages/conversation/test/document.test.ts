import { describe, expect, it } from 'vitest';
import { asksReading } from '../src/daily.js';
import { DEMO_PHONES } from '../src/demo.js';
import type { DocumentReading } from '../src/domain.js';
import { FakeAI } from '../src/fakes.js';
import { harness, show } from './harness.js';

const PHONE = '+573009998867';
const ASK = 'Revisa este documento, hazme un resumen y coloca en pendientes la solicitud y la fecha límite';
const reading = (x: Partial<DocumentReading> = {}): DocumentReading => ({
  title: 'Oficio 123',
  from: 'Secretaría de Salud',
  summary: ['Piden el informe de vacunación.'],
  answer: null,
  requests: [
    { kind: 'task', title: 'Enviar el informe', date: '2027-01-08', time: null, place: null, term: null },
  ],
  save: true,
  ...x,
});

async function start(phone = PHONE) {
  const ai = new FakeAI();
  const h = harness({ phone, today: '2026-12-28', ai });
  h.store.data.hey = { enabled: true };
  if (phone === PHONE) await h.press('consent:yes');
  await h.press('hey:trial');
  const user = (await h.store.getUserByPhone(phone))!;
  const items = () => h.store.data.daily?.items.filter((i) => i.userId === user.id) ?? [];
  const send = (caption?: string) => h.document('oficio.pdf', caption);
  return { h, ai, items, send };
}

describe('Daily reads documents (ADR-095)', () => {
  it('summary and pending task from the caption', async () => {
    const { ai, items, send } = await start();
    ai.document = reading();
    const out = JSON.stringify(show(await send(ASK)));
    expect(ai.documentAsk).toBe(ASK);
    expect(out).toContain('Oficio 123');
    expect(out).toContain('Lo que piden');
    expect(items()).toMatchObject([{ title: 'Enviar el informe', onDate: '2027-01-08' }]);
  });

  it('the request first and the document after, also for a contractor', async () => {
    const { h, ai, items, send } = await start(DEMO_PHONES.maria);
    ai.document = reading();
    expect(JSON.stringify(show(await h.say(ASK)))).toContain('Envíame el documento');
    await send();
    expect(ai.documentAsk).toBe(ASK);
    expect(items()).toHaveLength(1);
  });

  it("a contractor's PDF without words is still a support", async () => {
    const { ai, send } = await start(DEMO_PHONES.maria);
    ai.document = reading();
    await send();
    expect(ai.documentAsk).toBeUndefined();
  });

  it('only a summary: asks before writing anything down', async () => {
    const { h, ai, items, send } = await start();
    ai.document = reading({ save: false });
    const out = JSON.stringify(show(await send('hazme un resumen')));
    expect(items()).toHaveLength(0);
    expect(out).toContain('Anotar pendientes');
    await h.press('dai:doc');
    expect(items()).toHaveLength(1);
  });

  it('works out business days and says from when', async () => {
    const { ai, items, send } = await start();
    ai.document = reading({
      requests: [
        {
          kind: 'task',
          title: 'Responder',
          date: null,
          time: null,
          place: null,
          term: { days: 10, business: true, from: null },
        },
      ],
    });
    const out = JSON.stringify(show(await send(ASK)));
    expect(items()[0]!.onDate).toBe('2027-01-13');
    expect(out).toContain('10 días hábiles contados desde hoy');
  });

  it('never invents a deadline, and explains a locked file', async () => {
    const { ai, items, send } = await start();
    ai.document = reading({ requests: [{ ...reading().requests[0]!, date: null }] });
    expect(JSON.stringify(show(await send(ASK)))).toContain('sin fecha límite');
    expect(items()[0]!.onDate).toBeNull();
    ai.document = 'locked';
    expect(JSON.stringify(show(await send(ASK)))).toContain('tiene clave');
  });

  it('50 a month: warns near the end, then stops; a locked file does not count', async () => {
    const { h, ai, items, send } = await start();
    const user = (await h.store.getUserByPhone(PHONE))!;
    const read = () => h.store.data.documentsRead![user.id];
    h.store.data.documentsRead = { [user.id]: 48 };
    ai.document = 'locked';
    await send(ASK);
    expect(read()).toBe(48);
    ai.document = reading();
    expect(JSON.stringify(show(await send(ASK)))).toContain('Te queda 1 documento');
    expect(JSON.stringify(show(await send(ASK)))).toContain('último documento');
    const n = items().length;
    const out = JSON.stringify(show(await send(ASK)));
    expect(out).toContain('50 documentos');
    expect(out).toContain('viernes 1 de enero');
    expect(items()).toHaveLength(n);
    expect(read()).toBe(50);
  });

  it('does not take what is about the account or money', () => {
    expect(asksReading(ASK)).toBe(true);
    expect(asksReading('Léeme este oficio')).toBe(true);
    expect(asksReading('Resume este informe')).toBe(true);
    for (const t of [
      'Revisa los documentos que faltan',
      'revisa esta factura',
      'revisa mi informe',
      'compré unas cartas',
    ])
      expect(asksReading(t)).toBe(false);
  });
});
