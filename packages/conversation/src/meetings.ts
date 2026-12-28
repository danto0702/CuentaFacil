import type { IsoDate } from '@cuentasbot/shared';
import { clockText, dayText } from './daily.js';
import type { AgendaItem, Meeting, MeetingMinutes } from './domain.js';
import type { Deps, Outgoing, WalletMemory } from './ports.js';
import { normalize } from './text.js';

/** Minutes of recorded meetings (ADR-099): consent first, then transcription apart from the chat, and a draft. */
const txt = (t: string): Outgoing => ({ type: 'text', text: t });
const btns = (t: string, buttons: { id: string; title: string }[]): Outgoing => ({
  type: 'buttons',
  text: t,
  buttons,
});

/** A voice note this long may be a meeting; shorter ones are what the person tells Pascal. */
const LONG_MINUTES = 5;
/** Longer recordings do not fit in a month of the plan. */
const MAX_MINUTES = 180;
/** The file store takes up to 50 MB. */
const MAX_BYTES = 50 * 1024 * 1024;
/** Hours between «voy a grabar una reunión» and the recording. */
const ASK_HOURS = 5;

const AUDIO_FILE = /\.(m4a|mp3|wav|ogg|opus|oga|aac|amr|flac|wma|3gp)$/i;
export const isRecording = (mime: string, filename: string | null): boolean =>
  mime.toLowerCase().startsWith('audio/') || AUDIO_FILE.test(filename ?? '');

const plain = (t: string) =>
  normalize(t)
    .replace(/[¿?¡!.,]/g, '')
    .trim();
const MINE = /^(ver |muestrame |dame )?(mis|las) (actas|reuniones grabadas|grabaciones)$/;
/** Only a request: «elaboré el acta de la reunión» is a contractor's activity. */
const WANT =
  /^(hola |pascal |por favor )*((voy|vamos) a grabar (una|la|esta|mi) (reunion|junta)|(te )?(voy a )?(enviar|mandar|envio|mando) (una|la) grabacion( de (una|la) reunion)?|(quiero|necesito|puedes|me ayudas a|ayudame a|hazme|haz|haceme|como)( hacer| hago| sacar| saco| generar)? (un|el|una|la) (acta|minuta)( de (una|la|esta|mi) (reunion|junta|grabacion))?)( por favor)?$/;
export const asksMinutes = (text: string): 'list' | 'new' | null => {
  const t = plain(text);
  return MINE.test(t) ? 'list' : WANT.test(t) ? 'new' : null;
};

const CONSENT =
  '¿Informaste a los asistentes que la reunión se iba a grabar, y estuvieron de acuerdo? Sin eso no la escucho.';
const HOW =
  '🎙️ *Actas de reuniones*\n\n1. Al empezar, léeles esto: «Vamos a grabar esta reunión para hacer el acta. ¿Están todos de acuerdo?».\n2. Graba con una nota de voz de WhatsApp o con la grabadora del celular, y envíame el audio por aquí (hasta 50 MB).\n3. Te devuelvo un borrador con decisiones y compromisos. Cuando lo apruebes, te lo envío en Word y PDF.\n\nTu plan incluye 180 minutos de grabación al mes.';

const cut = (lines: string[], max: number) => [
  ...lines.slice(0, max),
  ...(lines.length > max ? [`… y ${lines.length - max} más`] : []),
];

/** The draft as a chat message. */
export function draftMessage(m: Meeting, today: IsoDate): Outgoing[] {
  const x = m.minutes!;
  const parts = [
    `📝 *Borrador del acta: ${x.title}*\n${[dayText(x.date ?? m.recordedOn, today), x.place, `${m.minutesLong} min`].filter(Boolean).join(' · ')}`,
  ];
  if (x.attendees.length) parts.push(`👥 ${x.attendees.join(', ')}`);
  parts.push(x.summary);
  if (x.decisions.length)
    parts.push(
      `✅ *Decisiones*\n${cut(
        x.decisions.map((d) => `• ${d}`),
        10,
      ).join('\n')}`,
    );
  if (x.commitments.length)
    parts.push(
      `📌 *Compromisos*\n${cut(
        x.commitments.map(
          (c) =>
            `• ${c.what} — ${c.who ?? '_sin responsable_'}${c.date ? `, ${dayText(c.date, today)}` : ''}${c.date && c.time ? `, ${clockText(c.time)}` : ''}`,
        ),
        15,
      ).join('\n')}`,
    );
  if (x.doubts.length)
    parts.push(
      `⚠️ *No me quedó claro*\n${cut(
        x.doubts.map((d) => `• ${d}`),
        5,
      ).join('\n')}`,
    );
  const nobody = x.commitments.some((c) => !c.who)
    ? ' Hay compromisos sin responsable: toca *Corregir* y dime quién los asumió.'
    : '';
  return [
    txt(parts.join('\n\n').slice(0, 4000)),
    btns(`Revísala: pude entender mal algún nombre, cifra o fecha.${nobody}`, [
      { id: `dai:mok:${m.id}`, title: 'Aprobar acta' },
      { id: `dai:mfix:${m.id}`, title: 'Corregir' },
      { id: `dai:mdel:${m.id}`, title: 'Descartar' },
    ]),
  ];
}

/** What the commitments become in the person's tasks. */
export function commitmentItems(x: MeetingMinutes, owner: string): AgendaItem[] {
  const me = normalize(owner);
  return x.commitments.slice(0, 20).map((c) => {
    const who = c.who?.trim() ?? '';
    const w = normalize(who);
    // «Natalia» is Natalia Cardozo; a name that is only part of a word is not.
    const mine = !who || me === w || me.startsWith(`${w} `);
    return {
      kind: 'task' as const,
      title: (mine ? c.what : `${who}: ${c.what}`).slice(0, 200),
      list: null,
      date: c.date,
      time: c.date ? c.time : null,
      place: null,
      repeat: null,
      remind: null,
      wantsReminder: false,
    };
  });
}

type MeetingDeps = Pick<
  Deps,
  'store' | 'ai' | 'clock' | 'newId' | 'warn' | 'recordingSeconds' | 'meetingFiles'
>;

export class MeetingSkill {
  constructor(
    private readonly deps: MeetingDeps,
    /** Writes tasks down, as Daily does. */
    private readonly add: (userId: string, items: AgendaItem[], mem: WalletMemory) => Promise<Outgoing[]>,
  ) {}

  how(mem: WalletMemory): Outgoing[] {
    mem.at = this.deps.clock.now().toISOString();
    mem.meeting = { at: mem.at };
    return [txt(HOW)];
  }

  /** A recording that can be a meeting; null: a normal voice note. */
  async receive(
    userId: string,
    file: { data: Buffer; mime: string; voice: boolean },
    mem: WalletMemory,
  ): Promise<Outgoing[] | null> {
    const { store, clock, newId, recordingSeconds } = this.deps;
    if (!recordingSeconds) return null;
    const seconds = await recordingSeconds(file.data);
    const said =
      !!mem.meeting &&
      !mem.meeting.fix &&
      clock.now().getTime() - Date.parse(mem.meeting.at) < ASK_HOURS * 3_600_000;
    if (seconds === null || seconds < 1)
      return file.voice
        ? null
        : [txt('🎙️ No pude abrir ese audio. Envíamelo en M4A, MP3 u OGG, o como nota de voz.')];
    if (file.voice && !said && seconds < LONG_MINUTES * 60) return null;
    const long = Math.max(1, Math.ceil(seconds / 60));
    if (long > MAX_MINUTES || file.data.length > MAX_BYTES)
      return [
        txt(
          `🎙️ Esa grabación es muy larga o pesada para mí: recibo hasta *3 horas* y *50 MB*. Divídela en partes y envíamelas; hago un acta de cada una.`,
        ),
      ];
    delete mem.meeting;
    const m: Meeting = {
      id: newId(),
      userId,
      status: 'waiting',
      minutesLong: long,
      recordedOn: clock.today(),
      mime: file.mime,
      transcript: null,
      minutes: null,
    };
    await store.addMeeting(m, file.data);
    return [
      btns(
        `🎙️ Recibí una grabación de *${long} ${long === 1 ? 'minuto' : 'minutos'}*. Si es una reunión, te hago el acta.\n\n${CONSENT}`,
        [
          { id: `dai:myes:${m.id}`, title: 'Sí, de acuerdo' },
          { id: `dai:mno:${m.id}`, title: 'No les informé' },
          { id: `dai:mnote:${m.id}`, title: 'Es una nota de voz' },
        ],
      ),
    ];
  }

  /** «Es una nota de voz»: the audio goes back to the conversation. */
  async takeBack(userId: string, id: string): Promise<{ data: Buffer; mime: string } | null> {
    const { store } = this.deps;
    const m = await store.getMeeting(userId, id);
    if (m?.status !== 'waiting') return null;
    const data = await store.meetingAudio(userId, id);
    await store.deleteMeeting(userId, id);
    return data && { data, mime: m.mime };
  }

  /** The text is the correction Pascal asked for, or asks for minutes. Null: it is something else. */
  async text(userId: string, text: string, mem: WalletMemory): Promise<Outgoing[] | null> {
    const { store, ai, clock } = this.deps;
    const ask = asksMinutes(text);
    if (ask === 'list') return this.list(userId);
    if (ask === 'new') return this.how(mem);
    const fix = mem.meeting?.fix;
    if (!fix) return null;
    delete mem.meeting;
    const m = await store.getMeeting(userId, fix);
    if (!m?.minutes || m.status !== 'draft') return null;
    if (/^(no|nada|cancela(r)?|asi esta bien|ninguno)$/.test(plain(text)))
      return draftMessage(m, clock.today());
    try {
      m.minutes = await ai.correctMinutes(m.minutes, text, { recordedOn: m.recordedOn });
    } catch (e) {
      this.deps.warn?.('daily.minutes_failed', { userId, error: String(e) });
      mem.meeting = { at: clock.now().toISOString(), fix };
      return [txt('😕 No pude hacer ese cambio. ¿Me lo escribes de nuevo en un momento?')];
    }
    await store.saveMeeting(m);
    return draftMessage(m, clock.today());
  }

  private async list(userId: string): Promise<Outgoing[]> {
    const today = this.deps.clock.today();
    const all = (await this.deps.store.listMeetings(userId)).slice(0, 10);
    if (!all.length) return [txt(`Todavía no tienes actas.\n\n${HOW}`)];
    return [
      {
        type: 'list',
        text: '📝 Estas son tus actas más recientes. Escoge una para volver a verla.',
        button: 'Ver actas',
        rows: all.map((m) => ({
          id: `dai:mget:${m.id}`,
          title: short(m.minutes!.title, 24),
          description: `${dayText(m.minutes!.date ?? m.recordedOn, today)} · ${m.status === 'draft' ? 'borrador' : 'aprobada'}`,
        })),
      },
    ];
  }

  private async files(m: Meeting, kind: 'minutes' | 'transcript'): Promise<Outgoing[]> {
    const { store, meetingFiles } = this.deps;
    if (!meetingFiles) return [txt('Por ahora no puedo generar el archivo.')];
    const owner = (await store.getUser(m.userId)).fullName;
    return (await meetingFiles(m, kind, owner)).map((f) => ({ type: 'document' as const, ...f }));
  }

  /** Buttons `dai:m*`. */
  async onReply(userId: string, action: string, id: string, mem: WalletMemory): Promise<Outgoing[]> {
    const { store, clock } = this.deps;
    const m = await store.getMeeting(userId, id);
    if (!m) return [txt('Esa grabación ya no está guardada. Envíamela de nuevo.')];
    if (action === 'mno' || action === 'myes' || action === 'mtry') {
      if (m.status === 'queued') return [txt('🎧 Ya la estoy escuchando. Te aviso cuando esté el borrador.')];
      if (m.status !== 'waiting' && m.status !== 'failed')
        return [txt('Esa acta ya está hecha. Escribe «mis actas» para verla.')];
      if (action === 'mno') {
        await store.deleteMeeting(userId, id);
        return [
          txt(
            '🗑️ Listo, borré la grabación sin escucharla. Para la próxima, léeles al empezar: «Vamos a grabar esta reunión para hacer el acta. ¿Están todos de acuerdo?».',
          ),
        ];
      }
      const q = await store.useRecordingQuota(userId, m.minutesLong);
      if (!q.ok)
        return [
          btns(
            `🎙️ Esta grabación dura *${m.minutesLong} minutos* y este mes te ${q.remaining === 1 ? 'queda *1*' : `quedan *${q.remaining}*`} de ${q.quota}. Puedes sumar 120 minutos por $4.900.\n\nLa guardo 3 días: cuando pagues, vuelve a tocar *Sí, de acuerdo*.`,
            [{ id: 'hey:pay:recording_pack', title: 'Sumar 120 minutos' }],
          ),
        ];
      await store.queueMeeting(m);
      return [
        txt(
          `🎧 Listo, la estoy escuchando. Te envío el borrador del acta en unos minutos; mientras tanto puedes seguir escribiéndome.\n\nTe quedan ${q.remaining} minutos de grabación este mes.`,
        ),
      ];
    }
    if (!m.minutes) return [txt('Esa acta todavía no está lista.')];
    if (action === 'mfix') {
      if (m.status !== 'draft')
        return [txt('Esa acta ya está aprobada. El Word que te envié lo puedes editar.')];
      mem.at = clock.now().toISOString();
      mem.meeting = { at: mem.at, fix: id };
      return [
        txt(
          '✏️ Dime qué cambio, por texto o nota de voz. Por ejemplo: «el informe lo entrega Luis el viernes» o «faltó Marta en los asistentes».',
        ),
      ];
    }
    if (action === 'mdel') {
      if (m.status !== 'draft') return [txt('Esa acta ya está aprobada.')];
      return [
        btns('¿Borro el borrador, la transcripción y la grabación? No se pueden recuperar.', [
          { id: `dai:mdel2:${id}`, title: 'Sí, borrar todo' },
          { id: `dai:mget:${id}`, title: 'No' },
        ]),
      ];
    }
    if (action === 'mdel2') {
      if (m.status === 'draft') await store.deleteMeeting(userId, id);
      return [txt(m.status === 'draft' ? '🗑️ Listo, lo borré todo.' : 'Esa acta ya está aprobada.')];
    }
    if (action === 'mtr') return this.files(m, 'transcript');
    if (action === 'mtask') {
      if (m.tasked)
        return [txt('Esos compromisos ya están en tus tareas. Escribe «mis tareas» para verlos.')];
      const owner = (await store.getUser(userId)).fullName;
      const out = await this.add(userId, commitmentItems(m.minutes, owner), mem);
      await store.saveMeeting({ ...m, tasked: true });
      return out;
    }
    if (action === 'mget' && m.status === 'draft') return draftMessage(m, clock.today());
    // Approve it, or send an approved one again.
    const files = await this.files(m, 'minutes');
    if (m.status === 'draft') await store.saveMeeting({ ...m, status: 'approved' });
    return [
      ...files,
      btns(action === 'mok' ? '✅ Acta aprobada. ¿Qué más necesitas?' : '¿Qué más necesitas?', [
        ...(m.minutes.commitments.length && !m.tasked
          ? [{ id: `dai:mtask:${id}`, title: 'Anotar compromisos' }]
          : []),
        { id: `dai:mtr:${id}`, title: 'Ver transcripción' },
      ]),
    ];
  }
}

const short = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1)}…` : t);

/** Attempts before telling the person that it could not be done. */
const ATTEMPTS = 3;

/** One recording, apart from the chat: transcribe, write the draft and send it. */
export async function processMeeting(
  deps: Pick<Deps, 'store' | 'stt' | 'ai' | 'clock' | 'warn'>,
  m: Meeting & { attempts: number },
): Promise<Outgoing[] | null> {
  const { store, stt, ai, clock } = deps;
  const giveUp = async (text: string, retry: boolean): Promise<Outgoing[]> => {
    await store.returnRecordingQuota(m.userId, m.minutesLong);
    // Nothing left to do with it: it is not kept.
    if (retry) await store.saveMeeting({ ...m, status: 'failed' });
    else await store.deleteMeeting(m.userId, m.id);
    return [retry ? btns(text, [{ id: `dai:mtry:${m.id}`, title: 'Intentar de nuevo' }]) : txt(text)];
  };
  try {
    if (!m.transcript) {
      const audio = await store.meetingAudio(m.userId, m.id);
      if (!audio) return giveUp('😕 Ya no tengo esa grabación. Envíamela de nuevo.', false);
      m.transcript = (await stt.transcribe(audio, m.mime, 'meeting')).trim();
      // Kept, so another attempt does not transcribe it again.
      await store.saveMeeting(m);
    }
    const minutes = m.transcript
      ? await ai.writeMinutes(m.transcript, { recordedOn: m.recordedOn, minutesLong: m.minutesLong })
      : null;
    if (!minutes) {
      return giveUp(
        '🔎 En esa grabación no alcancé a entender una reunión. No te descontué los minutos. Revisa que se oigan bien las voces y envíamela de nuevo.',
        false,
      );
    }
    const done: Meeting = { ...m, minutes, status: 'draft' };
    await store.saveMeeting(done);
    return draftMessage(done, clock.today());
  } catch (e) {
    deps.warn?.('daily.minutes_failed', { userId: m.userId, attempt: m.attempts, error: String(e) });
    if (m.attempts < ATTEMPTS) return null;
    return giveUp(
      '😕 No pude hacer el acta de tu grabación: fue una falla mía. No te descontué los minutos.',
      true,
    );
  }
}
