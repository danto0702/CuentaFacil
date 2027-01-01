import type OpenAI from 'openai';
import { describe, expect, it } from 'vitest';
import { heard, OpenAISTT } from '../src/ai/openai-stt.js';

describe('a voice note where nobody speaks', () => {
  it.each([
    'Subtítulos realizados por la comunidad de Amara.org',
    '¡Gracias por ver el video!',
    '¡Suscríbete al canal!',
    '[Música]',
    '...',
  ])('«%s» is nothing', (text) => expect(heard(text)).toBe(''));

  it.each([
    'Gracias.',
    'Pagué los subtítulos del video, 50 mil',
    'Música para la fiesta, 200 mil',
    'Gracias por todo, anota 20 mil en taxi',
  ])('«%s» is kept', (text) => expect(heard(text)).toBe(text));
});

describe('when the model has no room left', () => {
  const client = (status: number, used: string[]) =>
    ({
      audio: {
        transcriptions: {
          create: async ({ model }: { model: string }) => {
            used.push(model);
            if (model === 'first') throw Object.assign(new Error('no'), { status });
            return { text: 'Gasté 20 mil' };
          },
        },
      },
    }) as unknown as OpenAI;

  it('the spare one listens', async () => {
    const used: string[] = [];
    const stt = new OpenAISTT(client(429, used), 'first', 'second');
    expect(await stt.transcribe(Buffer.from('x'), 'audio/ogg')).toBe('Gasté 20 mil');
    expect(used).toEqual(['first', 'second']);
  });

  it('another error, or no spare, is told', async () => {
    const used: string[] = [];
    await expect(
      new OpenAISTT(client(401, used), 'first', 'second').transcribe(Buffer.from('x'), 'audio/ogg'),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      new OpenAISTT(client(429, used), 'first').transcribe(Buffer.from('x'), 'audio/ogg'),
    ).rejects.toMatchObject({ status: 429 });
    expect(used).toEqual(['first', 'first']);
  });
});
