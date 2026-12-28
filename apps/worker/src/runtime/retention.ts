import type { SupabaseClient } from '@supabase/supabase-js';
import type { Logger } from './pipeline.js';

/**
 * Data policy, section 7 (ADR-048): supports and evidences are kept 24 months from upload and then
 * deleted; delivery copies (ZIP packages, held messages) after 30 days. The signature stays while the
 * contractor uses the service; consents and payment records are not files and are kept for the legal
 * term.
 */
export const RETENTION_MONTHS = 24;
/** Rows handled per run, so one run never holds the worker for long. */
const BATCH = 200;
/** Delivery copies in the outputs bucket (packages, held messages). */
export const OUTPUTS_DAYS = 30;
/** What Pascal read from bank statements; the file itself is never kept. */
export const STATEMENT_DAYS = 30;
/** Recordings of meetings (owner's decision); without the consent, only while it can still be given. */
export const RECORDING_DAYS = 30;
export const UNCONFIRMED_DAYS = 3;
/** Gestor requests not answered (data policy 4-D). */
export const DELEGATION_DAYS = 30;

export interface RetentionResult {
  supports: number;
  evidences: number;
  receipts: number;
  documents: number;
  /** Gestor requests (delegations) declined or never answered. */
  requests: number;
}

export function retentionCutoff(now: Date, months = RETENTION_MONTHS): Date {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}

export async function purgeExpiredFiles(
  sb: SupabaseClient,
  now: Date,
  log: Logger,
): Promise<RetentionResult> {
  const cutoff = retentionCutoff(now).toISOString();
  const result: RetentionResult = { supports: 0, evidences: 0, receipts: 0, documents: 0, requests: 0 };

  // Supports (except the signature): free the rows that point to them, remove the files, delete.
  const { data: supports, error: e1 } = await sb
    .from('supports')
    .select('id, original_path, normalized_path, code')
    .lt('created_at', cutoff)
    .neq('code', 'FIRMA')
    .limit(BATCH);
  if (e1) throw new Error(`retention supports: ${e1.message}`);
  if (supports?.length) {
    const ids = supports.map((s) => s.id as string);
    await must(sb.from('social_security_payments').update({ support_id: null }).in('support_id', ids));
    await must(
      sb.from('institution_requests').update({ model_support_id: null }).in('model_support_id', ids),
    );
    await must(
      sb.from('institution_requests').update({ contract_support_id: null }).in('contract_support_id', ids),
    );
    const paths = supports.flatMap((s) => [s.original_path, s.normalized_path].filter(Boolean) as string[]);
    if (paths.length) await sb.storage.from('supports').remove(paths);
    await must(sb.from('supports').delete().in('id', ids));
    result.supports = ids.length;
  }

  // Evidence photos.
  const { data: evidences, error: e2 } = await sb
    .from('evidences')
    .select('id, file_path')
    .lt('created_at', cutoff)
    .limit(BATCH);
  if (e2) throw new Error(`retention evidences: ${e2.message}`);
  if (evidences?.length) {
    await sb.storage.from('evidences').remove(evidences.map((e) => e.file_path as string));
    await must(
      sb
        .from('evidences')
        .delete()
        .in(
          'id',
          evidences.map((e) => e.id as string),
        ),
    );
    result.evidences = evidences.length;
  }

  // Receipts of Pascal Wallet (ADR-084): the photo goes, the movement stays.
  const { data: receipts, error: e3 } = await sb
    .from('wallet_receipts')
    .select('id, file_path')
    .lt('created_at', cutoff)
    .limit(BATCH);
  if (e3) throw new Error(`retention receipts: ${e3.message}`);
  if (receipts?.length) {
    await must(sb.storage.from('receipts').remove(receipts.map((r) => r.file_path as string)));
    await must(
      sb
        .from('wallet_receipts')
        .delete()
        .in(
          'id',
          receipts.map((r) => r.id as string),
        ),
    );
    result.receipts = receipts.length;
  }

  // Delivery copies (ZIP packages behind a 7-day link, messages held for the 24-hour window): they can
  // be generated again, so they go after a month.
  const outputsCutoff = new Date(now.getTime() - OUTPUTS_DAYS * 86_400_000).toISOString();
  for (const folder of ['packages', 'held']) {
    const { data: dirs } = await sb.storage.from('outputs').list(folder, { limit: 100 });
    for (const dir of dirs ?? []) {
      const prefix = `${folder}/${dir.name}`;
      const { data: files } = await sb.storage.from('outputs').list(prefix, { limit: 100 });
      const old = (files ?? []).filter((f) => f.created_at && f.created_at < outputsCutoff);
      if (!old.length) continue;
      await sb.storage.from('outputs').remove(old.map((f) => `${prefix}/${f.name}`));
      result.documents += old.length;
    }
  }

  // Gestor requests the person never accepted (data policy 4-D): the name and number the gestor gave
  // are only for asking; declined requests, and pending ones after 30 days, are deleted.
  const requestCutoff = new Date(now.getTime() - DELEGATION_DAYS * 86_400_000).toISOString();
  const { data: declined } = await sb.from('delegations').delete().eq('status', 'declined').select('id');
  const { data: expired } = await sb
    .from('delegations')
    .delete()
    .eq('status', 'pending')
    .lt('created_at', requestCutoff)
    .select('id');
  result.requests = (declined?.length ?? 0) + (expired?.length ?? 0);

  // Rows read from statements (ADR-089): the movements stay.
  await must(
    sb
      .from('wallet_statements')
      .delete()
      .lt('created_at', new Date(now.getTime() - STATEMENT_DAYS * 86_400_000).toISOString()),
  );

  // Agenda items done or cancelled long ago (ADR-092).
  await must(sb.from('daily_items').delete().neq('status', 'open').lt('updated_at', cutoff));

  // Recorded meetings (ADR-099): the recording goes first; the transcript and the minutes, with the rest.
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const meetings = async (before: string, waiting: boolean) => {
    const q = sb.from('daily_meetings').select('id, audio_path').lt('created_at', before);
    const { data, error } = await (waiting ? q.eq('status', 'waiting') : q).limit(BATCH);
    if (error) throw new Error(`retention meetings: ${error.message}`);
    const rows = (data ?? []) as { id: string; audio_path: string | null }[];
    const paths = rows.flatMap((r) => r.audio_path ?? []);
    if (paths.length) await must(sb.storage.from('recordings').remove(paths));
    return rows.map((r) => r.id);
  };
  const { data: oldAudio, error: e4 } = await sb
    .from('daily_meetings')
    .select('id, audio_path')
    .lt('created_at', ago(RECORDING_DAYS))
    .not('audio_path', 'is', null)
    .limit(BATCH);
  if (e4) throw new Error(`retention recordings: ${e4.message}`);
  if (oldAudio?.length) {
    await must(sb.storage.from('recordings').remove(oldAudio.map((r) => r.audio_path as string)));
    await must(
      sb
        .from('daily_meetings')
        .update({ audio_path: null })
        .in(
          'id',
          oldAudio.map((r) => r.id as string),
        ),
    );
  }
  for (const ids of [await meetings(ago(UNCONFIRMED_DAYS), true), await meetings(cutoff, false)])
    if (ids.length) await must(sb.from('daily_meetings').delete().in('id', ids));

  // Log of forwarded mail (ADR-086): only needed while Resend still lists it.
  await must(
    sb
      .from('wallet_mails')
      .delete()
      .lt('created_at', new Date(now.getTime() - 60 * 86_400_000).toISOString()),
  );

  if (result.supports || result.evidences || result.receipts || result.documents || result.requests)
    log.info('retention.purged', { ...result, cutoff });
  return result;
}

async function must(q: PromiseLike<{ error: { message: string } | null }>): Promise<void> {
  const { error } = await q;
  if (error) throw new Error(`retention: ${error.message}`);
}
