import { describe, expect, it } from 'vitest';
import { FakeAI } from '../src/fakes.js';
import { matchCommand } from '../src/intents.js';
import { harness, show } from './harness.js';

describe('what the third test conversations found (ADR-110)', () => {
  it('a report asked in PDF or Excel is a file', async () => {
    const ai = new FakeAI();
    const h = harness({ ai });
    const user = (await h.store.getUserByPhone('+573000000001'))!;
    h.store.data.hey = { enabled: true };
    h.store.data.heySubscriptions = {
      [user.id]: { trialEndsAt: new Date(Date.now() + 20 * 86_400_000).toISOString() },
    };
    await h.say('gasté 10 mil en gasolina con Nequi');
    ai.extractMoney = async () => ({
      items: [],
      update: null,
      question: { kind: 'report', period: 'month', category: null, format: null },
    });
    const files = async (text: string) => show(await h.say(text)).join('\n');
    expect(await files('quiero el reporte de mis gastos de este mes en pdf')).toMatch(/pdf/i);
    expect(await files('quiero el reporte de mis gastos de este mes')).not.toMatch(/\.pdf|\.xlsx/i);
  });

  it('«te voy a mandar la planilla» waits for the file', () => {
    expect(matchCommand('te voy a mandar la planilla')).toBe('send_support');
    expect(matchCommand('¿te puedo enviar los antecedentes?')).toBe('send_support');
    expect(matchCommand('le voy a mandar la planilla a Rosa')).toBeNull();
    expect(matchCommand('mandé la planilla de asistencia')).toBeNull();
  });

  it('a PDF that cannot be opened is explained, not left without an answer', async () => {
    const ai = new FakeAI();
    const h = harness({ ai });
    ai.classifySupports = async () => {
      throw Object.assign(new Error('The PDF specified was not valid'), { status: 400 });
    };
    const reply = async (body: string) =>
      show(await h.file('planilla.pdf', 'application/pdf', body)).join('\n');
    expect(await reply('%PDF-1.7 /Encrypt 5 0 R')).toContain('sin clave');
    expect(await reply('%PDF-1.7 roto')).toContain('parece dañado');
    ai.classifySupports = async () => {
      throw Object.assign(new Error('Your credit balance is too low'), { status: 400 });
    };
    await expect(reply('%PDF-1.7')).rejects.toThrow(/credit/);
    expect(h.store.data.supports.filter((s) => s.filename === 'planilla.pdf')).toHaveLength(0);
  });
});
