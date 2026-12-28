import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { STT } from '@cuentasbot/conversation';

const run = promisify(execFile);

export interface ChunkedSTTOptions {
  /** Length of each piece sent to the provider, in seconds (default 10 minutes). */
  chunkSeconds?: number;
  /** Seconds repeated at the start of each piece so no word is cut in half (default 2). */
  overlapSeconds?: number;
  /** Audio up to this size and length goes to the provider untouched (default 20 MB). */
  passThroughBytes?: number;
  /** Paths to the binaries; the worker image installs both with the ffmpeg package. */
  ffmpeg?: string;
  ffprobe?: string;
}

/**
 * Long recordings (meetings, ADR-074): providers accept about 25 MB per call, so audio longer than one piece
 * is cut with ffmpeg into mono 16 kHz Opus pieces, transcribed one after another and joined, removing the
 * words repeated by the overlap. Short voice notes keep going to the provider untouched.
 */
export class ChunkedSTT implements STT {
  private readonly chunk: number;
  private readonly overlap: number;
  private readonly passBytes: number;
  private readonly ffmpeg: string;
  private readonly ffprobe: string;

  constructor(
    private readonly inner: STT,
    opts: ChunkedSTTOptions = {},
  ) {
    this.chunk = opts.chunkSeconds ?? 600;
    this.overlap = opts.overlapSeconds ?? 2;
    this.passBytes = opts.passThroughBytes ?? 20 * 1024 * 1024;
    this.ffmpeg = opts.ffmpeg ?? 'ffmpeg';
    this.ffprobe = opts.ffprobe ?? 'ffprobe';
  }

  async transcribe(audio: Buffer, mime: string, about?: 'meeting'): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'stt-'));
    try {
      const input = join(dir, 'input');
      await writeFile(input, audio);
      const seconds = await this.duration(input);
      if (seconds !== null && seconds <= this.chunk && audio.length <= this.passBytes) {
        return this.inner.transcribe(audio, mime, about);
      }
      const total = seconds ?? Number.POSITIVE_INFINITY;
      const parts: string[] = [];
      for (let start = 0, i = 0; start < total; start += this.chunk, i++) {
        const from = Math.max(0, start - (i === 0 ? 0 : this.overlap));
        const out = join(dir, `part-${String(i).padStart(4, '0')}.ogg`);
        await run(this.ffmpeg, [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-ss',
          String(from),
          '-t',
          String(this.chunk + (i === 0 ? 0 : this.overlap)),
          '-i',
          input,
          '-vn',
          '-ac',
          '1',
          '-ar',
          '16000',
          '-c:a',
          'libopus',
          '-b:a',
          '24k',
          out,
        ]);
        const piece = await readFile(out).catch(() => null);
        // An unknown duration (rare containers) stops at the first empty piece.
        if (!piece || piece.length < 200) break;
        parts.push(await this.inner.transcribe(piece, 'audio/ogg', about));
      }
      return parts.reduce((acc, next) => joinTranscripts(acc, next), '');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  /** Length of an audio, without listening to it; null when it cannot be opened. */
  async seconds(audio: Buffer): Promise<number | null> {
    const dir = await mkdtemp(join(tmpdir(), 'stt-'));
    try {
      await writeFile(join(dir, 'input'), audio);
      return await this.duration(join(dir, 'input'));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  private async duration(file: string): Promise<number | null> {
    try {
      const { stdout } = await run(this.ffprobe, [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        file,
      ]);
      const s = Number.parseFloat(stdout.trim());
      return Number.isFinite(s) ? s : null;
    } catch {
      return null;
    }
  }
}

const norm = (w: string) =>
  w
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Joins two consecutive transcripts, dropping the longest run of words (up to 15) that ends one and starts the next. */
export function joinTranscripts(a: string, b: string): string {
  const left = a.trim();
  const right = b.trim();
  if (!left) return right;
  if (!right) return left;
  const lw = left.split(/\s+/);
  const rw = right.split(/\s+/);
  const max = Math.min(15, lw.length, rw.length);
  for (let n = max; n >= 2; n--) {
    const tail = lw.slice(-n).map(norm).join(' ');
    const head = rw.slice(0, n).map(norm).join(' ');
    if (tail && tail === head) return `${left} ${rw.slice(n).join(' ')}`.trim();
  }
  return `${left} ${right}`;
}
