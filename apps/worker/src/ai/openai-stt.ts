import type { STT } from '@cuentasbot/conversation';
import type OpenAI from 'openai';
import { toFile } from 'openai';

/** Vocabulary hints: what Wallet and Daily hear the most, and the acronyms and places of the contractors. */
const PROMPT =
  'Nota de voz en Colombia. Pagué 50 mil con Nequi, 20 mil con Daviplata y 35 lucas en efectivo; me abonaron en Bancolombia, Davivienda o la Visa. Recuérdame la reunión mañana y el gimnasio el miércoles. Informe de actividades de contratista: ESE, EBS, PIC, PAI, UPGD, SIVIGILA, SAMEN, IDS, COVE, CRUE, Ábrego, Convención, El Carmen, Teorama, San Pablo, Guamalito.';

const EXT: Record<string, string> = {
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/amr': 'amr',
};

/** A meeting can be about anything: only the language and the punctuation. */
const MEETING = 'Transcripción de una reunión en Colombia, con puntuación.';

/** What Whisper makes up when nobody speaks: credits of the videos it learned from. */
const MADE_UP =
  /^[\s.¡!¿?[\](){}♪*-]*((subt[ií]tulos|subtitulado|transcripci[oó]n)\b.*|.*amara\.org.*|(muchas )?gracias por (ver|mirar|su atenci[oó]n|tu atenci[oó]n)\b.*|suscr[ií]bete\b.*|m[uú]sica|aplausos|silencio)?[\s.¡!¿?[\](){}♪*-]*$/i;
export const heard = (text: string): string => (MADE_UP.test(text.trim()) ? '' : text.trim());

/** Transcribes with OpenAI or any OpenAI-compatible API (Groq's Whisper), chosen by the client's baseURL. */
export class OpenAISTT implements STT {
  constructor(
    private readonly client: OpenAI,
    private readonly model: string,
    /** Used when the first one has no room left: each Groq model has its own limits (ADR-112). */
    private readonly spare?: string,
  ) {}

  async transcribe(audio: Buffer, mime: string, about?: 'meeting'): Promise<string> {
    const base = mime.split(';')[0]?.trim() ?? 'audio/ogg';
    const ask = async (model: string, options?: { maxRetries: number }) => {
      const file = await toFile(audio, `nota.${EXT[base] ?? 'ogg'}`, { type: base });
      const res = await this.client.audio.transcriptions.create(
        { file, model, language: 'es', prompt: about === 'meeting' ? MEETING : PROMPT },
        options,
      );
      return heard(res.text);
    };
    if (!this.spare) return ask(this.model);
    try {
      return await ask(this.model, { maxRetries: 1 });
    } catch (e) {
      if ((e as { status?: number }).status !== 429) throw e;
      return ask(this.spare);
    }
  }
}
