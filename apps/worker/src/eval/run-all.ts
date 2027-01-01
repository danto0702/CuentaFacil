import type { AI, STT } from '@cuentasbot/conversation';
import { CUENTAFACIL } from './cuentafacil-cases.js';
import { DAILY } from './daily-cases.js';
import { DOCUMENTS, PHOTOS, VOICE } from './media-cases.js';
import { MORE } from './more-cases.js';
import { type Case, type Result, runCase, type Service, type Tools } from './run-case.js';
import { WALLET } from './wallet-cases.js';

export const CASES: Record<Service, Case[]> = { wallet: WALLET, daily: DAILY, cuentafacil: CUENTAFACIL };
/** Voice notes, photos and files (ADR-110): apart, because they cost more than all the texts together. */
export const MEDIA = { voz: VOICE, fotos: PHOTOS, documentos: DOCUMENTS };
export const SETS: Record<string, Case[]> = { ...CASES, nuevos: MORE, ...MEDIA };
export type SetName = Service | 'nuevos' | keyof typeof MEDIA;
/** Groq's free plan takes 20 notes a minute, also counting the customers' ones. */
const BETWEEN_NOTES_MS = 6_000;

export interface EvalOptions {
  /** Real AI; its cost is read with `spentUsd` and the run stops at `maxUsd`. */
  ai: AI;
  spentUsd: () => number;
  maxUsd: number;
  confidenceThreshold: number;
  /** Sets to run; the text ones when it says nothing. */
  only?: SetName[] | undefined;
  tools?: Tools;
  betweenNotesMs?: number;
  /** Conversations at the same time: few, so customers keep their share of the API. */
  parallel?: number;
  onResult: (r: Result) => void;
}

/** Runs the cases against made-up data in memory: no customer, database or WhatsApp is touched (ADR-107). */
export async function runAll(o: EvalOptions): Promise<Record<string, { ok: number; total: number }>> {
  const all = Object.entries(SETS)
    .filter(([s]) => (o.only ?? Object.keys(CASES)).includes(s as SetName))
    .flatMap(([set, cases]) => cases.map((c, i) => ({ c, set, id: `${set}-${i + 1}` })));
  const todo = all.filter((x) => x.set !== 'voz');
  const notes = all.filter((x) => x.set === 'voz');
  // No room left at the provider (ADR-112): the other notes would take the places of the customers.
  let full = false;
  const stt = o.tools && spaced(o.tools.stt, o.betweenNotesMs ?? BETWEEN_NOTES_MS, () => (full = true));
  const tools = o.tools && stt ? { ...o.tools, stt } : undefined;
  const score: Record<string, { ok: number; total: number }> = {};
  const lane = async (queue: typeof all) => {
    for (let next = queue.shift(); next && o.spentUsd() < o.maxUsd; next = queue.shift()) {
      const r = await runCase(o.ai, next.c, next.id, o.confidenceThreshold, tools);
      if (next.set === 'voz' && full) {
        queue.length = 0;
        o.onResult({ ...r, ok: false, problems: ['el transcriptor no tiene más cupo: no se cuenta'] });
        break;
      }
      const key = next.set in CASES ? next.set : `${next.set}/${r.service}`;
      score[key] ??= { ok: 0, total: 0 };
      const s = score[key]!;
      s.total++;
      if (r.ok) s.ok++;
      o.onResult(r);
    }
  };
  await Promise.all([
    ...Array.from({ length: o.parallel ?? 4 }, () => lane(todo)),
    ...Array.from({ length: 2 }, () => lane(notes)),
  ]);
  return score;
}

/** One note at a time and with a pause, so the customers keep their place. */
function spaced(stt: STT, ms: number, onFull: () => void): STT {
  let free = Promise.resolve();
  return {
    transcribe: async (...args) => {
      const turn = free;
      free = turn.then(() => new Promise((done) => setTimeout(done, ms)));
      await turn;
      return stt.transcribe(...args).catch((e) => {
        if ((e as { status?: number }).status === 429) onFull();
        throw e;
      });
    },
  };
}
