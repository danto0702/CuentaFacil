import { expect, it, vi } from 'vitest';
import { FakeSTT } from '../src/fakes.js';
import { harness, show } from './harness.js';

it('does not ask to send the voice note again when the provider refuses the key', async () => {
  const h = harness();
  const stt = vi.spyOn(FakeSTT.prototype, 'transcribe');
  stt.mockRejectedValueOnce(Object.assign(new Error('401 Invalid API Key'), { status: 401 }));
  expect(show(await h.audio('hola'))[0]).toContain('Por ahora no puedo escuchar notas de voz');
  stt.mockRejectedValueOnce(new Error('timeout'));
  expect(show(await h.audio('hola'))[0]).toContain('de nuevo en unos minutos');
  stt.mockRestore();
});
