import { z } from 'zod';

/**
 * The API compiles the answer's schema into a grammar, and rejects the request when it gets too big. Fields that
 * may be null cost the most (Haiku 5.5 and earlier: 16 at most). Here each one becomes a required field with a
 * value that means «none», and the answer is turned back into nulls (ADR-097).
 */
type Json = Record<string, unknown>;

/** No amount, day or position is ever this number (-1 is «the last Friday»). */
export const NO_NUMBER = -999;
const NO_OPTION = 'none';

export const NO_NULLS = `In your answer, wherever these instructions or the fields say null, write "" for a text, ${NO_NUMBER} for a number, "${NO_OPTION}" for an option of a list, and [] for an object; an object that is not null goes alone inside the list.`;

/** Plain JSON Schema, with every type written in place. */
export const jsonSchema = (schema: z.ZodType): Json => z.toJSONSchema(schema, { reused: 'inline' }) as Json;

/** The other side of «X or null»; null when the schema is something else. */
function nullable(s: Json): Json | null {
  if (Array.isArray(s.type) && s.type.length === 2 && s.type.includes('null')) {
    const options = (s.enum as unknown[] | undefined)?.filter((x) => x !== null);
    return { ...s, type: s.type.find((t) => t !== 'null'), ...(options ? { enum: options } : {}) };
  }
  const any = s.anyOf as Json[] | undefined;
  if (any?.length !== 2 || !any.some((x) => x.type === 'null')) return null;
  return any.find((x) => x.type !== 'null') ?? null;
}

export function flatten(s: Json): Json {
  const inner = nullable(s);
  if (inner) {
    const flat = flatten({ ...inner, ...(s.description ? { description: s.description } : {}) });
    if (inner.type === 'object') {
      const { description, ...items } = flat;
      return { type: 'array', items, ...(description ? { description } : {}) };
    }
    return inner.enum ? { ...flat, enum: [...(inner.enum as string[]), NO_OPTION] } : flat;
  }
  if (typeof s.type !== 'string')
    throw new Error(`flat schema: unsupported ${JSON.stringify(s).slice(0, 200)}`);
  // Limits such as maxLength are not accepted by the API: they go as words, and zod checks them.
  const limits = [
    s.maxLength ? `at most ${s.maxLength} characters` : '',
    s.maxItems ? `at most ${s.maxItems}` : '',
  ].filter(Boolean);
  const description = [s.description, ...limits].filter(Boolean).join('; ');
  const out: Json = { type: s.type };
  if (description) out.description = description;
  if (s.enum) out.enum = s.enum;
  if (s.items) out.items = flatten(s.items as Json);
  if (s.properties) {
    const props = Object.entries(s.properties as Record<string, Json>);
    out.properties = Object.fromEntries(props.map(([k, v]) => [k, flatten(v)]));
    out.required = props.map(([k]) => k);
    out.additionalProperties = false;
  }
  return out;
}

/** An answer to flatten(s), with its nulls back. */
export function restore(value: unknown, s: Json): unknown {
  const inner = nullable(s);
  if (inner) {
    if (value === null) return null;
    if (inner.type === 'object') {
      const one = Array.isArray(value) ? value[0] : value;
      return one === undefined ? null : restore(one, inner);
    }
    if (inner.enum) return value === NO_OPTION || value === '' ? null : value;
    if (inner.type === 'string')
      return typeof value === 'string' && /^(null)?$/i.test(value.trim()) ? null : value;
    if (inner.type === 'integer' || inner.type === 'number') return value === NO_NUMBER ? null : value;
    return restore(value, inner);
  }
  if (Array.isArray(value) && s.items) return value.map((v) => restore(v, s.items as Json));
  if (value && typeof value === 'object' && s.properties) {
    const props = s.properties as Record<string, Json>;
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, props[k] ? restore(v, props[k]) : v]),
    );
  }
  return value;
}
