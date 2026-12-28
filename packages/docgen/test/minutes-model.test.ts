import { writeFileSync } from 'node:fs';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { buildDocx } from '../src/container.js';
import { docxToPdf, pdfToText } from '../src/convert.js';
import type { MeetingDoc } from '../src/meeting-files.js';
import { checkModel, fillModel, type ModelMap, missingParts, readModel } from '../src/minutes-model.js';
import { cell, OFICIO, p, row, table } from '../src/ooxml.js';

/** A synthetic model of an entity, already used for another meeting. */
const model = () =>
  buildDocx({
    page: OFICIO,
    header: p('HOSPITAL DE EJEMPLO — FORMATO GD-01', { bold: true }),
    body: [
      p('ACTA No. 007', { bold: true, align: 'center' }), // 0
      p([
        { text: 'Fecha: ', opts: { bold: true } },
        '3 de marzo de 2025',
        { text: ' (Colombia)', opts: { italic: true } },
      ]), // 1
      p([{ text: 'Lugar: ', opts: { bold: true } }]), // 2
      table(
        [3000, 3000, 2800],
        [
          row(['Nombre', 'Cargo', 'Firma'].map((t) => cell(p(t, { bold: true }), { width: 3000 }))), // 3-5
          row(['Pedro Viejo', 'Gerente', ''].map((t) => cell(p(t), { width: 3000 }))), // 6-8
          row(['Rosa Vieja', 'Médica', ''].map((t) => cell(p(t), { width: 3000 }))), // 9-11
        ],
      ),
      p('DESARROLLO', { bold: true }), // 12
      p('1. Tema viejo', { bold: true }), // 13
      p('Texto viejo del tema.'), // 14
      p('COMPROMISOS', { bold: true }), // 15
      p('• Compromiso viejo'), // 16
      p('• Otro viejo'), // 17
      p('Elaboró: Danilo'), // 18
    ].join(''),
  });
const map: ModelMap = {
  fields: [{ key: 'number', label: 'Acta No.' }],
  edits: [
    { block: 0, text: 'ACTA No. [[field.number]]' },
    { block: 1, text: 'Fecha: [[date_long]] (Colombia)' },
    { block: 2, text: 'Lugar: [[place]]' },
    { block: 6, text: '[[item.name]]' },
    { block: 7, text: '[[item.role]]' },
    { block: 9, text: null },
    { block: 10, text: null },
    { block: 11, text: null },
    { block: 13, text: '[[item.n]]. [[item.title]]' },
    { block: 14, text: '[[item.points]]' },
    { block: 16, text: '• [[item.what]] ([[item.who]], [[item.date]])' },
    { block: 17, text: null },
  ],
  repeats: [
    { from: 6, to: 8, rows: true, each: 'attendees' },
    { from: 13, to: 14, rows: false, each: 'topics' },
    { from: 16, to: 16, rows: false, each: 'commitments' },
  ],
};
const meeting: MeetingDoc = {
  minutesLong: 42,
  recordedOn: '2026-12-28',
  transcript: null,
  minutes: {
    title: 'Comité',
    date: null,
    place: 'Sala {{2}} & <3>',
    attendees: ['Ana Pérez, coordinadora', 'Luis Gómez', 'Marta Ruiz, médica'],
    summary: 'Resumen.',
    topics: [
      { title: 'Vacunas', points: ['Primer punto.', 'Segundo punto.'] },
      { title: 'Transporte', points: ['Se habló del carro.'] },
    ],
    decisions: ['Hacerla.'],
    commitments: [{ what: 'Pedir el carro', who: 'Luis Gómez', date: '2027-01-05', time: null }],
    doubts: [],
    extra: [{ key: 'number', label: 'Acta No.', value: '008' }],
  },
};
const xmlOf = async (d: Buffer) => (await JSZip.loadAsync(d)).file('word/document.xml')!.async('string');

describe("the person's own model for the minutes (ADR-100)", () => {
  it('numbers the paragraphs with their place', async () => {
    const lines = await readModel(await model());
    expect(lines).toContain('6 [T1 R2 C1]: Pedro Viejo');
    expect(lines.at(-1)).toMatch(/^\d+ \[header\]: HOSPITAL/);
    expect(await readModel(Buffer.from('no es un Word'))).toBe('unreadable');
  });

  it('fills it: lists grow, the old meeting is gone and the format stays', { timeout: 60_000 }, async () => {
    const base = await model();
    expect(await checkModel(base, map)).toEqual([]);
    const docx = await fillModel(base, map, meeting, 'Ana');
    const xml = await xmlOf(docx);
    expect(xml).not.toMatch(/viej[oa]|Viej[oa]|2025|pascal-block|\[\[/);
    // «Fecha: » stays bold, the new date is not, and what follows keeps its italics.
    expect(xml).toMatch(/<w:b\/>(?:(?!<\/w:r>).)*Fecha: <\/w:t><\/w:r>/);
    expect(xml).toMatch(/<w:r>(?:(?!<w:b\/>|<\/w:r>).)*28 de diciembre de 2026<\/w:t><\/w:r>/);
    expect(xml).toMatch(/<w:i\/>(?:(?!<\/w:r>).)* \(Colombia\)/);
    const pdf = await docxToPdf(docx);
    if (process.env.KEEP) writeFileSync(process.env.KEEP, pdf);
    const text = (await pdfToText(pdf)).replace(/\s+/g, ' ');
    for (const t of [
      'FORMATO GD-01',
      'ACTA No. 008',
      'Lugar: Sala {{2}} & <3>',
      'Ana Pérez coordinadora',
      'Marta Ruiz médica',
      '1. Vacunas Primer punto. Segundo punto. 2. Transporte',
      '• Pedir el carro (Luis Gómez, 05/01/2027)',
      'Elaboró: Danilo',
    ])
      expect(text).toContain(t);
  });

  it('leaves blank what nobody said, and says when a list is empty', async () => {
    const empty = {
      ...meeting,
      minutes: { ...meeting.minutes!, extra: [], place: null, attendees: [], commitments: [] },
    };
    const xml = await xmlOf(await fillModel(await model(), map, empty, 'Ana'));
    expect(xml).toContain('No se registraron.');
    expect(xml).toContain('__________');
    expect(xml).not.toContain('Pedro');
  });

  it('rejects a map that does not fit the file', async () => {
    const base = await model();
    const bad = await checkModel(base, {
      ...map,
      edits: [
        { block: 99, text: 'x' },
        { block: 0, text: '[[process.env]] [[field.other]] [[item.name]]' },
      ],
      repeats: [
        { from: 6, to: 8, rows: true, each: 'attendees' },
        { from: 7, to: 7, rows: true, each: 'topics' },
        { from: 2, to: 6, rows: true, each: 'topics' },
      ],
    });
    expect(bad.join('\n')).toMatch(/99[\s\S]*process\.env[\s\S]*field\.other[\s\S]*item\.name/);
    expect(bad.join('\n')).toMatch(/overlaps[\s\S]*not whole rows/);
  });

  it('fills what Word cuts into pieces, with line breaks, links and automatic lists', async () => {
    const r = (t: string) => `<w:r><w:t xml:space="preserve">${t}</w:t></w:r>`;
    const base = await buildDocx({
      page: OFICIO,
      body: [
        `<w:p>${r('Fe')}${r('cha:')}<w:r><w:tab/></w:r>${r('3 de ')}${r('marzo')}<w:r><w:br/></w:r>${r('Hora: 8')}</w:p>`,
        `<w:p><w:hyperlink w:anchor="x">${r('Lugar viejo')}</w:hyperlink>${r(' fin')}</w:p>`,
        '<w:p/>',
        `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${r('viejo')}</w:p>`,
      ].join(''),
    });
    expect(await readModel(base)).toEqual([
      '0: Fecha:\t3 de marzo⏎Hora: 8',
      '1: Lugar viejo fin',
      '2: ',
      '3 [auto-list]: viejo',
    ]);
    const m: ModelMap = {
      fields: [],
      repeats: [{ from: 3, to: 3, rows: false, each: 'decisions' }],
      edits: [
        { block: 0, text: 'Fecha:\t[[date]]⏎Hora: 8' },
        { block: 1, text: '[[place]] fin' },
        { block: 2, text: '[[summary]]' },
        { block: 3, text: '[[item.text]]' },
      ],
    };
    const two = { ...meeting, minutes: { ...meeting.minutes!, place: 'Sala', decisions: ['Una', 'Dos'] } };
    expect(await readModel(await fillModel(base, m, two, 'Ana'))).toEqual([
      '0: Fecha:\t28/12/2026⏎Hora: 8',
      '1: Sala fin',
      '2: Resumen.',
      '3 [auto-list]: Una',
      '4 [auto-list]: Dos',
    ]);
  });

  it('knows what the model has no place for', () => {
    expect(missingParts(map)).toEqual(['decisions']);
  });
});
