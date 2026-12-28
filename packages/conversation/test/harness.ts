import { DEMO_PHONES, demoData } from '../src/demo.js';
import { FakeAI, FakeSTT, FixedClock } from '../src/fakes.js';
import { MemoryStore } from '../src/memory-store.js';
import { Orchestrator } from '../src/orchestrator.js';
import type { Generator, Inbound, Outgoing } from '../src/ports.js';

export const fakeGenerator: Generator = {
  async generate() {
    return [
      { filename: 'INFORME.docx', mime: 'docx', data: Buffer.from('d'), group: 'docx' },
      { filename: 'paquete.zip', mime: 'zip', data: Buffer.from('z'), group: 'zip' },
      { filename: 'INFORME.pdf', mime: 'pdf', data: Buffer.from('p'), group: 'pdf' },
    ];
  },
};

/** Drives the orchestrator like a WhatsApp user would, recording every reply. */
export function harness(opts: { today?: string; generator?: Generator; phone?: string; ai?: FakeAI } = {}) {
  const store = new MemoryStore(demoData());
  const clock = new FixedClock(opts.today ?? '2026-09-28');
  let seq = 0;
  /** What Pascal sent outside the turn (deps.notify): to another WhatsApp. */
  const notified: { to: string; out: Outgoing[] }[] = [];
  const orchestrator = new Orchestrator({
    notify: async (to, out) => {
      notified.push({ to, out });
    },
    store,
    ai: opts.ai ?? new FakeAI(),
    stt: new FakeSTT(),
    clock,
    generator: opts.generator ?? fakeGenerator,
    newId: () => `id-${++seq}`,
    confidenceThreshold: 0.6,
    invoiceMailDomain: 'facturas.example.com',
    // The simulated audio says its length: «[42 min] …».
    recordingSeconds: async (audio) => {
      const m = /^\[(\d+) min\]/.exec(audio.toString('utf8'));
      return m ? Number(m[1]) * 60 : 20;
    },
    minutesModel: {
      read: async (d) =>
        d.toString('utf8').startsWith('roto') ? 'unreadable' : d.toString('utf8').split('|'),
      check: async (_d, map) => (map.edits.length ? [] : ['no edits']),
      missing: (map) => (map.repeats.some((r) => r.each === 'commitments') ? [] : ['commitments']),
    },
    meetingFiles: async (_m, kind, _owner, model) =>
      (kind === 'minutes'
        ? model
          ? [`${model.data.toString('utf8').slice(0, 9)}.docx`]
          : ['Acta.docx', 'Acta.pdf']
        : ['Transcripcion.docx']
      ).map((filename) => ({
        filename,
        mime: 'x',
        data: Buffer.from('x'),
      })),
    walletFile: async (x, format) => ({
      filename: `Movimientos.${format}`,
      mime: format,
      data: Buffer.from(JSON.stringify(x)),
    }),
  });
  const from = opts.phone ?? DEMO_PHONES.maria;
  const send = (m: Omit<Inbound, 'id' | 'from' | 'at'>) =>
    orchestrator.handle({ id: `wamid-${++seq}`, from, at: clock.now(), ...m });
  /** Another WhatsApp number writing to the same Pascal (e.g. the person a gestor works for). */
  const as = (phone: string) => {
    const sendAs = (m: Omit<Inbound, 'id' | 'from' | 'at'>) =>
      orchestrator.handle({ id: `wamid-${++seq}`, from: phone, at: clock.now(), ...m });
    return {
      say: (text: string) => sendAs({ kind: 'text', text }),
      press: (replyId: string) => sendAs({ kind: 'reply', replyId }),
    };
  };
  return {
    store,
    clock,
    notified,
    orchestrator,
    as,
    say: (text: string) => send({ kind: 'text', text }),
    press: (replyId: string) => send({ kind: 'reply', replyId }),
    photo: (caption?: string) =>
      send({
        kind: 'image',
        media: { data: Buffer.from('jpeg'), mime: 'image/jpeg' },
        ...(caption ? { text: caption } : {}),
      }),
    audio: (spoken: string) =>
      send({ kind: 'audio', media: { data: Buffer.from(spoken), mime: 'audio/ogg' } }),
    file: (filename: string, mime: string, data: string) =>
      send({ kind: 'document', media: { data: Buffer.from(data), mime, filename } }),
    document: (filename: string, caption?: string) =>
      send({
        kind: 'document',
        media: { data: Buffer.from('%PDF-1.4'), mime: 'application/pdf', filename },
        ...(caption ? { text: caption } : {}),
      }),
  };
}

/** Compact, readable transcript of the replies, for assertions. */
export function show(out: Outgoing[]): string[] {
  return out.map((o) => {
    if (o.type === 'text') return o.text;
    if (o.type === 'buttons') return `${o.text} [${o.buttons.map((b) => b.title).join('] [')}]`;
    if (o.type === 'list') return `${o.text} {${o.rows.map((r) => r.title).join(' | ')}}`;
    if (o.type === 'cta_url') return `${o.text} <${o.button} → ${o.url}>`;
    return `📎 ${o.filename}`;
  });
}
