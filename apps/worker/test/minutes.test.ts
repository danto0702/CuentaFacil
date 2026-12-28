import { describe, expect, it } from 'vitest';
import { flatten, jsonSchema, restore } from '../src/ai/flat-schema.js';
import { cleanMinutes, minutesSchema } from '../src/ai/minutes.js';
import { mapSchema } from '../src/ai/minutes-model.js';

const raw = {
  isMeeting: true,
  title: ' Comité ',
  date: '2026-13-40',
  place: null,
  attendees: ['Ana', 'Ana', ''],
  summary: 'Se revisó.',
  topics: [],
  decisions: [],
  commitments: [{ what: 'Enviar', who: null, date: null, time: '15:00' }],
  extra: [
    { key: 'number', value: '12' },
    { key: 'other', value: 'x' },
  ],
  doubts: [],
};

describe('minutes from the AI (ADR-099, ADR-100)', () => {
  it('keeps only what is valid and what the model asks for', () => {
    const fields = [
      { key: 'number', label: 'Acta No.' },
      { key: 'start', label: 'Hora de inicio' },
    ];
    expect(cleanMinutes(raw, fields)).toMatchObject({
      title: 'Comité',
      date: null,
      attendees: ['Ana'],
      commitments: [{ what: 'Enviar', time: null }],
      extra: [
        { key: 'number', label: 'Acta No.', value: '12' },
        { key: 'start', label: 'Hora de inicio', value: null },
      ],
    });
    expect(cleanMinutes(raw)).not.toHaveProperty('extra');
    expect(cleanMinutes({ ...raw, isMeeting: false })).toBeNull();
  });

  it('sends both formats without nullable fields', () => {
    for (const s of [minutesSchema, mapSchema]) {
      const flat = JSON.stringify(flatten(jsonSchema(s)));
      expect(flat).not.toMatch(/anyOf|"null"/);
    }
    const back = restore(
      { isMinutes: true, fields: [], repeats: [], edits: [{ block: 1, text: '' }] },
      jsonSchema(mapSchema),
    );
    expect(mapSchema.parse(back).edits[0]!.text).toBeNull();
  });
});
