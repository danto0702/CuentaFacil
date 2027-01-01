import { describe, expect, it } from 'vitest';
import { heard } from '../src/ai/openai-stt.js';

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
