import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { STT } from '@cuentasbot/conversation';
import { describe, expect, it } from 'vitest';
import { ChunkedSTT, joinTranscripts } from '../src/ai/chunked-stt.js';

const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    execFileSync('ffprobe', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

/** Synthetic voice-note-like audio: a tone of the given length, mono Opus in OGG. */
function tone(seconds: number): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'tone-'));
  const out = join(dir, 'a.ogg');
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    `sine=frequency=440:duration=${seconds}`,
    '-ac',
    '1',
    '-c:a',
    'libopus',
    '-b:a',
    '16k',
    out,
  ]);
  return readFileSync(out);
}

class RecordingSTT implements STT {
  calls: { bytes: number; mime: string }[] = [];
  async transcribe(audio: Buffer, mime: string) {
    this.calls.push({ bytes: audio.length, mime });
    return `parte ${this.calls.length}`;
  }
}

describe('joinTranscripts', () => {
  it('removes the words the overlap repeated', () => {
    expect(
      joinTranscripts('quedamos en enviar la propuesta el lunes', 'la propuesta el lunes y revisar el acta'),
    ).toBe('quedamos en enviar la propuesta el lunes y revisar el acta');
  });
  it('ignores accents, case and punctuation when matching', () => {
    expect(joinTranscripts('Revisión del presupuesto.', 'revision del presupuesto, aprobado')).toBe(
      'Revisión del presupuesto. aprobado',
    );
  });
  it('joins with a space when nothing repeats', () => {
    expect(joinTranscripts('primera parte', 'segunda parte')).toBe('primera parte segunda parte');
    expect(joinTranscripts('', 'solo')).toBe('solo');
  });
});

describe.skipIf(!hasFfmpeg)('ChunkedSTT', () => {
  it('sends a short note to the provider untouched', async () => {
    const inner = new RecordingSTT();
    const audio = tone(3);
    const text = await new ChunkedSTT(inner, { chunkSeconds: 10 }).transcribe(
      audio,
      'audio/ogg; codecs=opus',
    );
    expect(text).toBe('parte 1');
    expect(inner.calls).toEqual([{ bytes: audio.length, mime: 'audio/ogg; codecs=opus' }]);
  });

  it('cuts a long recording into pieces and joins the transcripts in order', async () => {
    const inner = new RecordingSTT();
    const text = await new ChunkedSTT(inner, { chunkSeconds: 10, overlapSeconds: 2 }).transcribe(
      tone(25),
      'audio/mp4',
    );
    expect(inner.calls).toHaveLength(3);
    expect(inner.calls.every((c) => c.mime === 'audio/ogg')).toBe(true);
    expect(text).toBe('parte 1 parte 2 parte 3');
  });

  it('cuts audio that is short but too heavy for one call', async () => {
    const inner = new RecordingSTT();
    await new ChunkedSTT(inner, { chunkSeconds: 10, passThroughBytes: 100 }).transcribe(tone(4), 'audio/ogg');
    expect(inner.calls).toHaveLength(1);
    expect(inner.calls[0]?.mime).toBe('audio/ogg');
  });

  it('leaves no temporary files behind', async () => {
    const before = readdirSync(tmpdir()).filter((f) => f.startsWith('stt-')).length;
    await new ChunkedSTT(new RecordingSTT(), { chunkSeconds: 10 }).transcribe(tone(12), 'audio/ogg');
    expect(readdirSync(tmpdir()).filter((f) => f.startsWith('stt-')).length).toBe(before);
  });
});

describe.skipIf(!hasFfmpeg)('length of a recording (ADR-099)', () => {
  it('is known without transcribing it, and null when it is not an audio', async () => {
    const inner = new RecordingSTT();
    const stt = new ChunkedSTT(inner);
    expect(await stt.seconds(tone(3))).toBeCloseTo(3, 0);
    expect(await stt.seconds(Buffer.from('no es un audio'))).toBeNull();
    expect(inner.calls).toHaveLength(0);
  });
});
