import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ClaudeAI } from '../src/ai/claude-ai.js';
import { flatten, jsonSchema, NO_NUMBER, restore } from '../src/ai/flat-schema.js';
import { Llm } from '../src/ai/llm.js';

const answer = (text: string) => ({
  model: 'claude-haiku-5-5',
  usage: { input_tokens: 1, output_tokens: 1 },
  stop_reason: 'end_turn',
  content: [{ type: 'text', text }],
});
const tooBig = Object.assign(new Error('400 The compiled grammar is too large, which would cause…'), {
  status: 400,
});
const setup = (...replies: unknown[]) => {
  const create = vi.fn();
  for (const r of replies)
    r instanceof Error ? create.mockRejectedValueOnce(r) : create.mockResolvedValueOnce(r);
  const warn = vi.fn();
  const llm = new Llm({ beta: { messages: { create } } } as never, undefined, warn);
  return { create, warn, llm, ai: new ClaudeAI(llm, { fast: 'claude-haiku-5-5', smart: 's', setup: 'o' }) };
};
const MONEY = { today: '2026-12-28', accounts: ['Bancolombia'], categories: [] };
const AGENDA = { today: '2026-12-28', time: '08:00', lists: [], items: [], asked: false };

describe('schemas the API can compile (ADR-097)', () => {
  it('money and agenda go without nullable fields', async () => {
    const { ai, create } = setup(new Error('stop'), new Error('stop'));
    await ai.extractMoney('x', MONEY).catch(() => null);
    await ai.extractAgenda('x', AGENDA).catch(() => null);
    expect(create).toHaveBeenCalledTimes(2);
    for (const [req] of create.mock.calls) {
      const sent = JSON.stringify(req.output_config.format.schema);
      expect(sent).not.toContain('anyOf');
      expect(sent).not.toContain('"null"');
      expect(sent).not.toContain('$ref');
      expect(sent).toMatch(/"enum":\[[^\]]*"none"\]/);
      expect(sent.length).toBeLessThan(6500);
      expect(req.system[0].text).toContain('write ""');
    }
  });

  it('the answer gets its nulls back', () => {
    const inner = z.object({ nth: z.number().int().nullable() }).nullable();
    const schema = z.object({
      a: z.string().nullable(),
      n: z.number().int().nullable(),
      e: z.enum(['x', 'y']).nullable(),
      o: inner,
      again: inner,
      list: z.array(z.object({ d: z.string().nullable(), text: z.string() })),
    });
    const full = jsonSchema(schema);
    expect(JSON.stringify(flatten(full))).not.toContain('anyOf');
    const empty = { a: '', n: NO_NUMBER, e: 'none', o: [], again: [], list: [{ d: '', text: '' }] };
    expect(schema.parse(restore(empty, full))).toEqual({
      a: null,
      n: null,
      e: null,
      o: null,
      again: null,
      list: [{ d: null, text: '' }],
    });
    const some = { a: 'z', n: 0, e: 'y', o: [{ nth: -1 }], again: [{ nth: NO_NUMBER }], list: [] };
    expect(schema.parse(restore(some, full))).toEqual({
      a: 'z',
      n: 0,
      e: 'y',
      o: { nth: -1 },
      again: { nth: null },
      list: [],
    });
  });

  it('reads the message that failed in production', async () => {
    const { ai } = setup(
      answer(
        JSON.stringify({
          items: [
            {
              kind: 'expense',
              amount: 90000,
              account: 'Bancolombia',
              toAccount: '',
              category: 'Salud',
              counterparty: '',
              description: 'radiografía de la mano',
              date: '',
            },
          ],
          update: [],
          debts: [],
          question: [],
          plan: [],
        }),
      ),
    );
    const r = await ai.extractMoney('Gasté 90.000 en una radiografía…', MONEY);
    expect(r.items).toMatchObject([{ amount: 90000, account: 'Bancolombia', toAccount: null, date: null }]);
    expect([r.update, r.question, r.plan]).toEqual([null, null, null]);
  });

  it('if the API still rejects the schema, asks for plain JSON, warns once and remembers it', async () => {
    const req = {
      purpose: 'p',
      model: 'claude-haiku-5-5',
      effort: 'low' as const,
      system: 's',
      content: [],
      schema: z.object({ a: z.string().nullable() }),
    };
    const { llm, create, warn } = setup(
      tooBig,
      answer('```json\n{"a":null}\n```'),
      answer('no'),
      answer('{"a":"b"}'),
    );
    expect(await llm.structured(req)).toEqual({ a: null });
    expect(await llm.structured(req)).toEqual({ a: 'b' });
    expect(create).toHaveBeenCalledTimes(4);
    expect(create.mock.calls[1]![0].output_config.format).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('an answer that was cut is asked once more with room (ADR-103)', async () => {
    const cut = { ...answer(''), stop_reason: 'max_tokens' };
    const { ai, create } = setup(cut, answer('{"skills":["wallet"],"confidence":0.9}'), cut, cut);
    const ctx = { contractor: true };
    expect(await ai.routeMessage('El Dr Carlos debe 25.000', ctx)).toEqual({
      skills: ['wallet'],
      confidence: 0.9,
    });
    expect(create.mock.calls.map((c) => c[0].max_tokens)).toEqual([1500, 6000]);
    await expect(ai.routeMessage('x', ctx)).rejects.toThrow('truncated');
    expect(create).toHaveBeenCalledTimes(4);
  });

  it('other errors are not hidden', async () => {
    const { ai, create } = setup(Object.assign(new Error('401 invalid key'), { status: 401 }));
    await expect(ai.extractMoney('x', MONEY)).rejects.toThrow('401');
    expect(create).toHaveBeenCalledTimes(1);
  });
});
