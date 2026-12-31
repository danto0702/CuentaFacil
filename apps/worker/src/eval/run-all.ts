import type { AI } from '@cuentasbot/conversation';
import { CUENTAFACIL } from './cuentafacil-cases.js';
import { DAILY } from './daily-cases.js';
import { type Case, type Result, runCase, type Service } from './run-case.js';
import { WALLET } from './wallet-cases.js';

export const CASES: Record<Service, Case[]> = { wallet: WALLET, daily: DAILY, cuentafacil: CUENTAFACIL };

export interface EvalOptions {
  /** Real AI; its cost is read with `spentUsd` and the run stops at `maxUsd`. */
  ai: AI;
  spentUsd: () => number;
  maxUsd: number;
  confidenceThreshold: number;
  only?: Service | undefined;
  /** Conversations at the same time: few, so customers keep their share of the API. */
  parallel?: number;
  onResult: (r: Result) => void;
}

/** Runs the cases against made-up data in memory: no customer, database or WhatsApp is touched (ADR-107). */
export async function runAll(o: EvalOptions): Promise<Record<string, { ok: number; total: number }>> {
  const todo = Object.entries(CASES)
    .filter(([s]) => !o.only || s === o.only)
    .flatMap(([s, cases]) => cases.map((c, i) => ({ c, id: `${s}-${i + 1}` })));
  const score: Record<string, { ok: number; total: number }> = {};
  const lane = async () => {
    for (let next = todo.shift(); next && o.spentUsd() < o.maxUsd; next = todo.shift()) {
      const r = await runCase(o.ai, next.c, next.id, o.confidenceThreshold);
      score[r.service] ??= { ok: 0, total: 0 };
      const s = score[r.service]!;
      s.total++;
      if (r.ok) s.ok++;
      o.onResult(r);
    }
  };
  await Promise.all(Array.from({ length: o.parallel ?? 4 }, lane));
  return score;
}
