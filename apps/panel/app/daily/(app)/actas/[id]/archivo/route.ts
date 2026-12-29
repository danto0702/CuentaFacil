import { meetingFiles } from '@cuentasbot/docgen';
import { heySession } from '@/lib/hey';
import { getMeeting, minutesModel } from '@/lib/meetings';

export const runtime = 'nodejs';

const FAILED = 'No pude generar el archivo. Vuelve atrás e intenta de nuevo en un momento.';

/** The approved minutes in Word or PDF, on the person's own model when they have one, or the transcript (ADR-101). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Redirects to sign in without a session.
  const w = await heySession('/daily');
  const m = w.status === 'none' ? null : await getMeeting(w, (await params).id);
  if (!m) return new Response('Esa acta no está guardada', { status: 404 });
  const f = new URL(req.url).searchParams.get('f');
  const kind = f === 'transcripcion' ? 'transcript' : 'minutes';
  if (kind === 'transcript' ? !m.transcript : m.status !== 'approved')
    return new Response(
      kind === 'transcript' ? 'Esa acta no tiene transcripción' : 'Primero aprueba el acta',
      {
        status: 409,
      },
    );
  const only = f === 'word' ? 'word' : 'pdf';
  const warn = (e: unknown) =>
    console.error(JSON.stringify({ level: 'error', event: 'daily.minutes_file_failed', error: String(e) }));
  try {
    const make = async (own: boolean) =>
      (await meetingFiles(m, kind, w.name, own ? await minutesModel(w) : undefined, only))[0]!;
    // As in the chat: with a model that fails, Pascal's format.
    const file =
      kind === 'transcript'
        ? await make(false)
        : await make(true).catch((e) => {
            warn(e);
            return make(false);
          });
    return new Response(new Uint8Array(file.data), {
      headers: {
        'content-type': file.mime,
        'content-disposition': `attachment; filename="${file.filename}"`,
        'cache-control': 'private, no-store',
      },
    });
  } catch (e) {
    warn(e);
    return new Response(FAILED, { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
}
