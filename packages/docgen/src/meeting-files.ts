import type { IsoDate } from '@cuentasbot/shared';
import { buildDocx } from './container.js';
import { docxToPdf } from './convert.js';
import { fillModel, type ModelMap } from './minutes-model.js';
import { cell, type PageSetup, p, row, table } from './ooxml.js';

/** What the files need of a meeting (packages/conversation has the full type). */
export interface MeetingDoc {
  minutesLong: number;
  recordedOn: IsoDate;
  transcript: string | null;
  minutes: {
    title: string;
    date: IsoDate | null;
    place: string | null;
    attendees: string[];
    summary: string;
    topics: { title: string; points: string[] }[];
    decisions: string[];
    commitments: { what: string; who: string | null; date: IsoDate | null; time: string | null }[];
    doubts: string[];
    /** What the person's model asks for besides (ADR-100). */
    extra?: { key: string; label: string; value: string | null }[];
  } | null;
}

const LETTER: PageSetup = {
  width: 12240,
  height: 15840,
  margins: { top: 1304, right: 1304, bottom: 1304, left: 1304, header: 600, footer: 600 },
};
const WIDTH = 12240 - 2 * 1304;
const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const day = (d: IsoDate) => d.split('-').reverse().join('/');
/** Characters XML does not allow. */
const clean = (t: string) => [...t].filter((c) => c >= ' ' || c === '\t').join('');

const h = (t: string) =>
  p(clean(t), { bold: true, size: 24, spacingBefore: 240, spacingAfter: 80, keepNext: true });
const para = (t: string) => p(clean(t), { align: 'both', spacingAfter: 100 });
const point = (t: string) => p(`•  ${clean(t)}`, { spacingAfter: 60 });

function facts(rows: [string, string][]): string {
  const left = 2200;
  return table(
    [left, WIDTH - left],
    rows.map(([k, v]) =>
      row([
        cell(p(k, { bold: true }), { width: left, fill: 'EFEDE8' }),
        cell(p(clean(v)), { width: WIDTH - left }),
      ]),
    ),
  );
}

function minutesBody(m: MeetingDoc): string {
  const x = m.minutes!;
  const out = [
    p('ACTA DE REUNIÓN', { bold: true, size: 30, align: 'center', spacingAfter: 60 }),
    p(clean(x.title), { size: 24, align: 'center', spacingAfter: 200 }),
    facts([
      ['Fecha', day(x.date ?? m.recordedOn)],
      ...(x.place ? [['Lugar', x.place] as [string, string]] : []),
      ['Duración grabada', `${m.minutesLong} ${m.minutesLong === 1 ? 'minuto' : 'minutos'}`],
      ['Asistentes', x.attendees.join('; ') || 'Por completar'],
    ]),
    h('Resumen'),
    para(x.summary),
  ];
  if (x.topics.length) {
    out.push(h('Orden del día'), ...x.topics.map((t, i) => p(`${i + 1}. ${clean(t.title)}`)));
    out.push(h('Desarrollo'));
    for (const [i, t] of x.topics.entries())
      out.push(
        p(`${i + 1}. ${clean(t.title)}`, { bold: true, spacingBefore: 80, keepNext: true }),
        ...t.points.map(para),
      );
  }
  out.push(
    h('Decisiones'),
    ...(x.decisions.length ? x.decisions.map(point) : [para('No se registraron decisiones.')]),
  );
  out.push(h('Compromisos'));
  if (x.commitments.length) {
    const w = [WIDTH - 4700, 2700, 2000];
    const head = (t: string, width: number) => cell(p(t, { bold: true }), { width, fill: 'EFEDE8' });
    out.push(
      table(w, [
        row([head('Compromiso', w[0]!), head('Responsable', w[1]!), head('Fecha', w[2]!)], { header: true }),
        ...x.commitments.map((c) =>
          row(
            [
              cell(p(clean(c.what)), { width: w[0]! }),
              cell(p(clean(c.who ?? 'Por definir')), { width: w[1]! }),
              cell(p(c.date ? `${day(c.date)}${c.time ? ` ${c.time}` : ''}` : 'Sin fecha'), { width: w[2]! }),
            ],
            { cantSplit: true },
          ),
        ),
      ]),
    );
  } else out.push(para('No se registraron compromisos.'));
  if (x.doubts.length) out.push(h('Por aclarar'), ...x.doubts.map(point));
  if (x.attendees.length) {
    out.push(h('Firmas'));
    const w = [Math.floor(WIDTH / 2), WIDTH - Math.floor(WIDTH / 2)];
    const sign = (name: string | undefined, width: number) =>
      cell(
        name ? [p('', { spacingBefore: 500 }), p('______________________________'), p(clean(name))] : p(''),
        { width, borders: false },
      );
    const rows: string[] = [];
    for (let i = 0; i < x.attendees.length; i += 2)
      rows.push(row([sign(x.attendees[i], w[0]!), sign(x.attendees[i + 1], w[1]!)], { cantSplit: true }));
    out.push(table(w, rows, { borders: false }));
  }
  // Word needs a paragraph after the last table.
  return [...out, p('')].join('');
}

function transcriptBody(m: MeetingDoc): string {
  // Whisper gives one block: a paragraph every few sentences reads better.
  const sentences = (m.transcript ?? '').split(/(?<=[.?!…])\s+/);
  const blocks: string[] = [];
  for (const s of sentences) {
    const last = blocks.at(-1);
    if (last && last.length < 500) blocks[blocks.length - 1] = `${last} ${s}`;
    else blocks.push(s);
  }
  return [
    p('TRANSCRIPCIÓN', { bold: true, size: 30, align: 'center', spacingAfter: 60 }),
    p(clean(m.minutes?.title ?? 'Reunión'), { size: 24, align: 'center' }),
    p(`${day(m.minutes?.date ?? m.recordedOn)} · ${m.minutesLong} min`, {
      align: 'center',
      spacingAfter: 200,
    }),
    para('Transcripción automática, sin separar quién habla. Puede tener errores.'),
    ...blocks.map(para),
  ].join('');
}

/** The minutes in Word and PDF, or the transcript in Word (ADR-099). */
export async function meetingFiles(
  m: MeetingDoc,
  kind: 'minutes' | 'transcript',
  owner: string,
  /** The person's own Word model (ADR-100). */
  model?: { data: Buffer; map: ModelMap },
  /** Only one of the two: the PDF takes a few seconds. */
  only?: 'word' | 'pdf',
): Promise<{ filename: string; mime: string; data: Buffer }[]> {
  const title = m.minutes?.title ?? 'Reunión';
  const slug =
    title
      .normalize('NFD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 50) || 'Reunion';
  const name = `${kind === 'minutes' ? 'Acta' : 'Transcripcion'}_${slug}_${m.minutes?.date ?? m.recordedOn}`;
  const docx =
    model && kind === 'minutes'
      ? await fillModel(model.data, model.map, m, owner)
      : await buildDocx({
          body: kind === 'minutes' ? minutesBody(m) : transcriptBody(m),
          page: LETTER,
          footer: p(`Preparada para ${clean(owner)} con Pascal Daily`, {
            size: 16,
            align: 'center',
            color: '6B665C',
          }),
          defaultSize: 21,
          title: 'Acta de reunión',
        });
  const word = { filename: `${name}.docx`, mime: WORD, data: docx };
  if (kind === 'transcript' || only === 'word') return [word];
  const pdf = { filename: `${name}.pdf`, mime: 'application/pdf', data: await docxToPdf(docx) };
  return only === 'pdf' ? [pdf] : [word, pdf];
}
