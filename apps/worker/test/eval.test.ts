import { FakeAI } from '@cuentasbot/conversation';
import { describe, expect, it } from 'vitest';
import { CASES, MEDIA, runAll, type SetName } from '../src/eval/run-all.js';
import type { Case, Result } from '../src/eval/run-case.js';
import { runCase, sayText } from '../src/eval/run-case.js';

const ai = () => new FakeAI() as never;
const lunch = (want: Case['want']): Case => ({
  service: 'wallet',
  topic: 'x',
  say: ['gasté 20 mil en almuerzo con Nequi'],
  want,
});

describe('test conversations (ADR-107)', () => {
  it('has more than 100 different ones for each service, and none breaks', async () => {
    for (const cases of Object.values(CASES)) {
      expect(cases.length).toBeGreaterThan(100);
      expect(new Set(cases.map((c) => c.say.map(sayText).join('|'))).size).toBe(cases.length);
    }
    const all: Result[] = [];
    await runAll({
      ai: ai(),
      spentUsd: () => 0,
      maxUsd: 1,
      confidenceThreshold: 0.8,
      onResult: (r) => all.push(r),
    });
    expect(all).toHaveLength(Object.values(CASES).flat().length);
    expect(all.filter((r) => r.problems.some((p) => p.startsWith('se cayó')))).toEqual([]);
  });

  it('sees what is wrong, missing or not asked for', async () => {
    const tx = { kind: 'expense' as const, amount: 20_000, account: 'Nequi', category: ['Comida'] };
    expect((await runCase(ai(), lunch({ txs: [tx] }), '1')).problems).toEqual([]);
    expect((await runCase(ai(), lunch({ txs: [{ ...tx, account: 'Visa' }] }), '1')).ok).toBe(false);
    expect((await runCase(ai(), lunch({ txs: [{ ...tx, amount: 2_000 }] }), '1')).problems).toHaveLength(2);
    expect((await runCase(ai(), lunch({}), '1')).ok).toBe(false);
  });

  it('stops at the spending limit', async () => {
    const all: Result[] = [];
    await runAll({
      ai: ai(),
      spentUsd: () => all.length,
      maxUsd: 3,
      confidenceThreshold: 0.8,
      parallel: 1,
      onResult: (r) => all.push(r),
    });
    expect(all).toHaveLength(3);
  });

  it('has voice notes, photos and files, and every one can be sent', async () => {
    for (const cases of Object.values(MEDIA)) expect(cases.length).toBeGreaterThan(45);
    const all: Result[] = [];
    await runAll({
      ai: ai(),
      spentUsd: () => 0,
      maxUsd: 1,
      confidenceThreshold: 0.8,
      only: Object.keys(MEDIA) as SetName[],
      tools: { stt: { transcribe: async () => 'hola' } },
      betweenNotesMs: 0,
      onResult: (r) => all.push(r),
    });
    expect(all).toHaveLength(Object.values(MEDIA).flat().length);
    // The fake AI does not read files, so some buttons never come; anything else is a broken case.
    const broken = all.flatMap((r) => r.problems.filter((p) => p.startsWith('se cayó')));
    expect(broken.filter((p) => !p.includes('no apareció el botón'))).toEqual([]);
  });

  it('stops the voice notes when the transcriber has no more room', async () => {
    const all: Result[] = [];
    const score = await runAll({
      ai: ai(),
      spentUsd: () => 0,
      maxUsd: 1,
      confidenceThreshold: 0.8,
      only: ['voz'],
      tools: {
        stt: { transcribe: async () => Promise.reject(Object.assign(new Error('limit'), { status: 429 })) },
      },
      betweenNotesMs: 0,
      onResult: (r) => all.push(r),
    });
    expect(all.length).toBeLessThanOrEqual(2);
    expect(score).toEqual({});
  });

  it('a voice note nobody heard never passes', async () => {
    const all: Result[] = [];
    await runAll({
      ai: ai(),
      spentUsd: () => 0,
      maxUsd: 1,
      confidenceThreshold: 0.8,
      only: ['voz'],
      tools: { stt: { transcribe: async () => '' } },
      betweenNotesMs: 0,
      onResult: (r) => all.push(r),
    });
    expect(all.filter((r) => r.ok).map((r) => r.topic)).toEqual(['nadie habla', 'nadie habla']);
  });
});
