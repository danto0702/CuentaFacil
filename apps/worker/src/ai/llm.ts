import type Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';
import { flatten, jsonSchema, NO_NULLS, restore } from './flat-schema.js';

export type Effort = 'low' | 'medium' | 'high';

export interface UsageRecord {
  purpose: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsdMicros: number;
}

/** USD per million tokens (input, output) — Claude API list prices, 2026-10-06. */
const PRICES: Record<string, [number, number]> = {
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-sonnet-5-5': [2, 10],
  'claude-opus-5-5': [4, 20],
};

export function costUsdMicros(model: string, input: number, output: number, cacheRead: number): number {
  const [pin, pout] = PRICES[model] ?? [0, 0];
  // Cache reads bill at 10% of the input price.
  return Math.round(input * pin + output * pout + cacheRead * pin * 0.1);
}

export class RefusalError extends Error {}
/** The answer does not follow the schema. */
class BadAnswerError extends Error {}
/** The model thought or wrote more than `maxTokens` allows. */
class TruncatedError extends Error {}
const MOST_TOKENS = 16_000;

export interface StructuredRequest<S extends z.ZodType> {
  purpose: string;
  model: string;
  effort: Effort;
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: S;
  maxTokens?: number;
  /** Large schemas: sent without nullable fields, which the API limits (ADR-097). */
  flat?: boolean;
}

/** The schema is too big for the API to enforce it. */
const tooBig = (e: unknown): boolean =>
  (e as { status?: number })?.status === 400 &&
  /compiled grammar|too complex|union types|optional parameters/i.test(String((e as Error).message));

/** Calls Claude for a schema-validated JSON answer. Logs usage through `onUsage`. */
export class Llm {
  /** Purposes whose schema the API rejected: asked for as plain JSON from then on. */
  private readonly plain = new Set<string>();

  constructor(
    private readonly client: Anthropic,
    private readonly onUsage: (u: UsageRecord) => Promise<void> = async () => undefined,
    private readonly warn: (event: string, data: Record<string, unknown>) => void = () => undefined,
  ) {}

  async structured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
    try {
      return await this.answer(req);
    } catch (e) {
      const max = req.maxTokens ?? 8000;
      if (!(e instanceof TruncatedError) || max >= MOST_TOKENS) throw e;
      // Its thinking counts too, and now and then it is long: once more, with room (ADR-103).
      return this.answer({ ...req, maxTokens: Math.min(MOST_TOKENS, Math.max(2000, max * 4)) });
    }
  }

  private async answer<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
    if (!this.plain.has(req.purpose)) {
      try {
        return await this.ask(req, true);
      } catch (e) {
        if (!tooBig(e)) throw e;
        // The person still gets an answer; the schema has to be made smaller.
        this.plain.add(req.purpose);
        this.warn('ai.schema_too_big', { purpose: req.purpose, error: String(e) });
      }
    }
    try {
      return await this.ask(req, false);
    } catch (e) {
      if (!(e instanceof BadAnswerError)) throw e;
      return this.ask(req, false);
    }
  }

  private async ask<S extends z.ZodType>(req: StructuredRequest<S>, enforced: boolean): Promise<z.infer<S>> {
    // Server-side fallback on safety declines; not offered for Haiku.
    const fallback = req.model.startsWith('claude-haiku')
      ? {}
      : {
          betas: ['server-side-fallback-2026-07-01'] as Anthropic.Beta.AnthropicBeta[],
          fallbacks: 'default' as const,
        };
    const full = jsonSchema(req.schema);
    const flat = enforced && req.flat === true;
    const system = !enforced
      ? `${req.system}\nAnswer only with a JSON object that follows this JSON Schema, with no other text:\n${JSON.stringify(full)}`
      : flat
        ? `${req.system}\n${NO_NULLS}`
        : req.system;
    const res = await this.client.beta.messages.create({
      model: req.model,
      max_tokens: req.maxTokens ?? 8000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: req.content }],
      output_config: enforced
        ? {
            effort: req.effort,
            format: {
              type: 'json_schema',
              schema: flat ? flatten(full) : { ...betaZodOutputFormat(req.schema).schema },
            },
          }
        : { effort: req.effort },
      ...fallback,
    });
    const u = res.usage;
    await this.onUsage({
      purpose: req.purpose,
      model: res.model,
      inputTokens: u.input_tokens,
      outputTokens: u.output_tokens,
      cacheReadTokens: u.cache_read_input_tokens ?? 0,
      cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
      costUsdMicros: costUsdMicros(
        res.model,
        u.input_tokens,
        u.output_tokens,
        u.cache_read_input_tokens ?? 0,
      ),
    }).catch(() => undefined);
    if (res.stop_reason === 'refusal') throw new RefusalError(`${req.purpose}: declined`);
    if (res.stop_reason === 'max_tokens')
      throw new TruncatedError(`${req.purpose}: output truncated (max_tokens)`);
    const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    if (!text.trim()) throw new BadAnswerError(`${req.purpose}: no structured output`);
    let value: unknown;
    try {
      value = JSON.parse(enforced ? text : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    } catch {
      throw new BadAnswerError(`${req.purpose}: the answer is not JSON`);
    }
    const parsed = req.schema.safeParse(flat ? restore(value, full) : value);
    if (!parsed.success) throw new BadAnswerError(`${req.purpose}: ${parsed.error.message}`);
    return parsed.data;
  }
}
