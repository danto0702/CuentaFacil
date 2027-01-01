import { describe, expect, it } from 'vitest';
import { asksReading, DailySkill } from '../src/daily.js';
import { FakeAI } from '../src/fakes.js';
import { placeSaid } from '../src/move.js';
import { heardNames } from '../src/wallet.js';
import { harness, show } from './harness.js';

describe('what the voice, photo and document tests found (ADR-111)', () => {
  const wants = (caption: string) =>
    DailySkill.prototype.wantsReading.call({} as DailySkill, {} as never, caption) !== null;

  it.each([
    'Revisé la cadena de frío del puesto de salud',
    'Revise la cadena de frio del puesto de salud',
    'Leí el plan de trabajo con el equipo',
    'revisando las fichas con enfermería',
    'revision de la nevera de vacunas',
  ])('«%s» with a photo is an activity', (caption) => expect(wants(caption)).toBe(false));

  it.each([
    'revisa esto',
    'Revísame este oficio',
    'revise este documento por favor',
    'quiero que lo analices',
    'léelo',
    'resúmeme esta carta',
    '¿qué dice?',
    'ponlo en mis pendientes',
  ])('«%s» with a file is to read it', (caption) => expect(wants(caption)).toBe(true));

  it('«revisé los oficios» is not a request either', () => {
    expect(asksReading('Revisé los oficios de la secretaría')).toBe(false);
    expect(asksReading('Revisé las fichas de notificación del SIVIGILA semana 38.')).toBe(false);
    expect(asksReading('Revise las fichas de notificación del SIVIGILA')).toBe(false);
    expect(asksReading('revisa este oficio')).toBe(true);
  });

  it('a name that sounds like the debt they have is that one', () => {
    const known = ['Gte', 'Carlos Bonilla', 'Ana', 'Crediservir'];
    expect(heardNames('Pagué 20 millones a la deuda con GTF.', known)).toBe(
      'Pagué 20 millones a la deuda con Gte.',
    );
    expect(heardNames('La deuda con GT ya va en 30 millones', known)).toContain('con Gte ya');
    expect(heardNames('El doctor Carlos Onilla me debe 25 mil', known)).toBe(
      'El doctor Carlos Bonilla me debe 25 mil',
    );
    for (const other of [
      'le pagué a Ada 20 mil',
      'le debo 50 mil a Carlos Padilla',
      'pagué la EPS',
      'pagué el GAS',
      'le pagué a Carlos 20 mil',
      'le pagué a GTE 20 mil',
    ])
      expect(heardNames(other, known)).toBe(other);
  });

  it('the name of the service can be followed by a pause', () => {
    expect(placeSaid('Cuenta fácil, compré materiales para el taller')).toEqual({
      place: 'cuentafacil',
      text: 'compré materiales para el taller',
    });
    expect(placeSaid('Ayer, compré materiales')).toBeNull();
    expect(placeSaid('Mi agenda, por favor')).toBeNull();
  });

  it('asked only for a summary, it offers the tasks and does not save them', async () => {
    const ai = new FakeAI();
    const h = harness({ phone: '+573009998867', ai });
    h.store.data.hey = { enabled: true };
    await h.press('consent:yes');
    await h.press('hey:trial');
    ai.document = {
      title: 'Citación 31',
      from: null,
      summary: ['Una reunión.'],
      answer: null,
      requests: [{ kind: 'task', title: 'Asistir', date: '2027-10-08', time: null, place: null, term: null }],
      save: true,
    };
    const items = () => h.store.data.daily?.items.length ?? 0;
    const out = show(await h.document('citacion.pdf', 'resúmeme este documento')).join('\n');
    expect(out).toContain('[Anotar pendientes]');
    expect(items()).toBe(0);
    await h.document('citacion.pdf', 'resume este documento y agéndalo');
    expect(items()).toBe(1);
  });
});
