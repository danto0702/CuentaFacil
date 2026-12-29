import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pdfToText } from '../src/convert.js';
import { type MeetingDoc, meetingFiles } from '../src/meeting-files.js';

const meeting: MeetingDoc = {
  minutesLong: 42,
  recordedOn: '2026-12-28',
  transcript: 'Buenos días. Empezamos con el presupuesto. '.repeat(60),
  minutes: {
    title: 'Comité de vacunación <enero> & febrero',
    date: null,
    place: 'Sala 2',
    attendees: ['Ana Pérez', 'Luis Gómez', 'Marta Ruiz'],
    summary: 'Se revisó el avance de las jornadas de vacunación y se repartieron las tareas de enero.',
    topics: [
      { title: 'Avance de diciembre', points: ['Se aplicaron 85 dosis.\u0007 Faltan dos veredas.'] },
      { title: 'Jornada de enero', points: ['Se propuso hacerla el 15 de enero.'] },
    ],
    decisions: ['Hacer la jornada el 15 de enero.'],
    commitments: [
      { what: 'Enviar el informe de cobertura', who: 'Luis Gómez', date: '2027-01-05', time: '15:00' },
      { what: 'Pedir el transporte', who: null, date: null, time: null },
    ],
    doubts: ['No se oyó bien cuántas neveras hay.'],
  },
};

it('makes the minutes in Word and PDF, and the transcript in Word (ADR-099)', {
  timeout: 60_000,
}, async () => {
  const [word, pdf] = await meetingFiles(meeting, 'minutes', 'Ana Pérez');
  expect(word!.filename).toBe('Acta_Comite_de_vacunacion_enero_febrero_2026-12-28.docx');
  const text = await pdfToText(pdf!.data);
  for (const t of [
    'ACTA DE REUNIÓN',
    '<enero> & febrero',
    '28/12/2026',
    'Luis Gómez',
    '05/01/2027 15:00',
    'Por definir',
    'Por aclarar',
    'Firmas',
  ])
    expect(text).toContain(t);
  if (process.env.KEEP) writeFileSync(process.env.KEEP, pdf!.data);
  const only = await meetingFiles(meeting, 'minutes', 'Ana Pérez', undefined, 'word');
  expect(only.map((f) => f.filename.split('.').pop())).toEqual(['docx']);
  const [transcript] = await meetingFiles(meeting, 'transcript', 'Ana Pérez');
  expect(transcript!.filename).toMatch(/^Transcripcion_.*\.docx$/);
});
