import type { STT } from '@cuentasbot/conversation';
import type OpenAI from 'openai';
import { toFile } from 'openai';

/** Vocabulary hints for Colombian public-health contractors (improves acronyms and place names). */
const PROMPT =
  'Informe de actividades de contratista. Términos: ESE, EBS, PIC, PAI, UPGD, SIVIGILA, SAMEN, IDS, COVE, CRUE, Ábrego, Convención, El Carmen, Teorama, San Pablo, Guamalito.';

const EXT: Record<string, string> = {
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/amr': 'amr',
};

/** A meeting can be about anything: only the language and the punctuation. */
const MEETING = 'Transcripción de una reunión en Colombia, con puntuación.';

/** Transcribes with OpenAI or any OpenAI-compatible API (Groq's Whisper), chosen by the client's baseURL. */
export class OpenAISTT implements STT {
  constructor(
    private readonly client: OpenAI,
    private readonly model: string,
  ) {}

  async transcribe(audio: Buffer, mime: string, about?: 'meeting'): Promise<string> {
    const base = mime.split(';')[0]?.trim() ?? 'audio/ogg';
    const file = await toFile(audio, `nota.${EXT[base] ?? 'ogg'}`, { type: base });
    const res = await this.client.audio.transcriptions.create({
      file,
      model: this.model,
      language: 'es',
      prompt: about === 'meeting' ? MEETING : PROMPT,
    });
    return res.text.trim();
  }
}
