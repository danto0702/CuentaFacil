import type { IsoDate } from '@cuentasbot/shared';
import { MONTHS_ES } from '@cuentasbot/shared';
import { DOMParser, type Document, type Element, type Node, XMLSerializer } from '@xmldom/xmldom';
import JSZip from 'jszip';
import type { MeetingDoc } from './meeting-files.js';

/**
 * A person's own Word model for their minutes (ADR-100). It is never run as a template: docx-templates executes
 * code, and these files come from anyone. The AI only says which paragraph gets which text, with names from the
 * closed lists below, and this file replaces the text keeping its format.
 */
export interface ModelMap {
  /** What the model asks for that every meeting does not have: «Acta No.», «Hora de inicio». */
  fields: { key: string; label: string }[];
  /** New text of a paragraph, with [[names]]; null: it goes. */
  edits: { block: number; text: string | null }[];
  /** Paragraphs, or table rows, once per element of a list. */
  repeats: { from: number; to: number; rows: boolean; each: ListName }[];
}

export const LISTS = {
  attendees: ['n', 'name', 'role'],
  topics: ['n', 'title', 'points'],
  decisions: ['n', 'text'],
  commitments: ['n', 'what', 'who', 'date'],
  doubts: ['n', 'text'],
} as const;
export type ListName = keyof typeof LISTS;
export const NAMES = ['title', 'date', 'date_long', 'place', 'duration', 'attendees', 'summary', 'owner'];

const MAX_BLOCKS = 400;
const MAX_CHARS = 40_000;
const MAX_XML = 8 * 1024 * 1024;
const MARK = 'pascal-block';
/** A line break inside a paragraph, as the AI sees and writes it. */
const BREAK = '⏎';
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const TOKEN = /\[\[([a-z_.0-9]+)\]\]/g;

const is = (n: Node | null, name: string): n is Element =>
  !!n && n.nodeType === 1 && (n as Element).namespaceURI === W && (n as Element).localName === name;
const up = (n: Node, name: string): Element | null => {
  for (let x = n.parentNode; x; x = x.parentNode) if (is(x, name)) return x;
  return null;
};
const all = (root: Document | Element, name: string): Element[] =>
  Array.from(root.getElementsByTagNameNS(W, name));

interface Segment {
  run: Element;
  node: Element;
  text: string;
}
/** The text of a paragraph, piece by piece. */
function segments(p: Element): Segment[] {
  const out: Segment[] = [];
  for (const run of all(p, 'r')) {
    if (up(run, 'p') !== p) continue;
    for (const node of Array.from(run.childNodes)) {
      if (is(node, 't')) out.push({ run, node, text: node.textContent ?? '' });
      else if (is(node, 'tab')) out.push({ run, node, text: '\t' });
      else if (is(node, 'br') && !node.getAttributeNS(W, 'type')) out.push({ run, node, text: '\n' });
    }
  }
  return out;
}
const textOf = (p: Element) =>
  segments(p)
    .map((s) => s.text)
    .join('');

interface Opened {
  zip: JSZip;
  parts: { name: string; doc: Document }[];
  blocks: { p: Element; part: string }[];
}

async function open(docx: Buffer): Promise<Opened | null> {
  const zip = await JSZip.loadAsync(docx).catch(() => null);
  if (!zip?.file('word/document.xml')) return null;
  const names = [
    'word/document.xml',
    ...Object.keys(zip.files)
      .filter((n) => /^word\/(header|footer)\d*\.xml$/.test(n))
      .sort(),
  ];
  const parts: Opened['parts'] = [];
  const blocks: Opened['blocks'] = [];
  for (const name of names) {
    const file = zip.file(name)!;
    // Declared size, before unpacking it.
    const size = (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (size > MAX_XML) return null;
    const xml = await file.async('string');
    if (xml.length > MAX_XML || /<!DOCTYPE|<!ENTITY/i.test(xml)) return null;
    let doc: Document;
    try {
      doc = new DOMParser().parseFromString(xml, 'text/xml');
    } catch {
      return null;
    }
    parts.push({ name, doc });
    for (const p of all(doc, 'p')) {
      // Text boxes are written twice in the file (new and old Word): they stay as they are.
      if (up(p, 'txbxContent')) continue;
      blocks.push({ p, part: name });
    }
  }
  return { zip, parts, blocks };
}

/** The paragraphs of a model, numbered, with their place in the tables. */
export async function readModel(docx: Buffer): Promise<string[] | 'unreadable' | 'too_long'> {
  const o = await open(docx);
  if (!o) return 'unreadable';
  const tables = new Map<Element, number>();
  const lines = o.blocks.map(({ p, part }, i) => {
    const where: string[] = [];
    if (part !== 'word/document.xml') where.push(part.includes('header') ? 'header' : 'footer');
    // Word writes the number or the bullet: it is not in the text.
    if (all(p, 'numPr').length) where.push('auto-list');
    const cell = up(p, 'tc');
    const row = cell && up(cell, 'tr');
    const tbl = row && up(row, 'tbl');
    if (cell && row && tbl) {
      if (!tables.has(tbl)) tables.set(tbl, tables.size + 1);
      const nth = (e: Element, name: string) =>
        Array.from(e.parentNode!.childNodes)
          .filter((x) => is(x, name))
          .indexOf(e) + 1;
      where.push(`T${tables.get(tbl)} R${nth(row, 'tr')} C${nth(cell, 'tc')}`);
    }
    return `${i}${where.length ? ` [${where.join(' ')}]` : ''}: ${textOf(p).replace(/\n/g, BREAK)}`;
  });
  if (lines.length > MAX_BLOCKS || lines.join('\n').length > MAX_CHARS) return 'too_long';
  if (!o.blocks.some(({ p }) => textOf(p).trim())) return 'unreadable';
  return lines;
}

/** What is repeated: the rows, or the paragraphs (and what is between them) under the same parent. */
function unit(blocks: Opened['blocks'], r: ModelMap['repeats'][number]): Element[] | null {
  const chain = (n: Node) => {
    const c: Node[] = [];
    for (let x: Node | null = n; x; x = x.parentNode) c.unshift(x);
    return c;
  };
  let a = chain(blocks[r.from]!.p);
  let b = chain(blocks[r.to]!.p);
  if (r.rows) {
    const cut = (c: Node[]) => c.slice(0, c.findLastIndex((x) => is(x, 'tr')) + 1);
    a = cut(a);
    b = cut(b);
    if (!a.length || !b.length) return null;
  }
  let k = 0;
  while (k < a.length - 1 && k < b.length - 1 && a[k] === b[k]) k++;
  const [first, last] = [a[k]!, b[k]!];
  if (first.parentNode !== last.parentNode) return null;
  // Cells of one row are never repeated on their own.
  if (is(first, 'tc') || (r.rows && !is(first, 'tr'))) return null;
  const out: Element[] = [];
  for (let n: Node | null = first; n; n = n.nextSibling) {
    if (n.nodeType === 1) out.push(n as Element);
    if (n === last) return out;
  }
  return null;
}

/** What is wrong with a map, for the AI to correct it; empty: it can be used. */
export async function checkModel(docx: Buffer, map: ModelMap): Promise<string[]> {
  const o = await open(docx);
  if (!o) return ['the file cannot be opened'];
  const bad: string[] = [];
  const exists = (n: number) => Number.isInteger(n) && n >= 0 && n < o.blocks.length;
  const inside = new Map<number, ListName>();
  for (const r of map.repeats) {
    const name = `repeat ${r.from}-${r.to}`;
    if (!exists(r.from) || !exists(r.to) || r.to < r.from) {
      bad.push(`${name}: those paragraphs do not exist`);
      continue;
    }
    const els = unit(o.blocks, r);
    if (!els) {
      bad.push(`${name}: not whole rows of one table, nor paragraphs one after another in the same place`);
      continue;
    }
    for (const [i, { p }] of o.blocks.entries()) {
      if (!els.some((e) => e === p || all(e, 'p').includes(p))) continue;
      if (inside.has(i)) bad.push(`${name}: overlaps with another repeat`);
      inside.set(i, r.each);
    }
  }
  const seen = new Set<number>();
  for (const e of map.edits) {
    if (!exists(e.block)) {
      bad.push(`edit ${e.block}: that paragraph does not exist`);
      continue;
    }
    if (seen.has(e.block)) bad.push(`edit ${e.block}: more than once`);
    seen.add(e.block);
    const list = inside.get(e.block);
    for (const [, name] of (e.text ?? '').matchAll(TOKEN)) {
      const ok = name!.startsWith('item.')
        ? !!list && (LISTS[list] as readonly string[]).includes(name!.slice(5))
        : name!.startsWith('field.')
          ? map.fields.some((f) => f.key === name!.slice(6))
          : NAMES.includes(name!);
      if (!ok) bad.push(`edit ${e.block}: [[${name}]] is not available there`);
    }
    if (/\[\[|\]\]/.test((e.text ?? '').replace(TOKEN, ''))) bad.push(`edit ${e.block}: malformed name`);
  }
  if (!map.edits.some((e) => e.text && /\[\[/.test(e.text)))
    bad.push('no paragraph gets anything of the meeting');
  return bad;
}

/** Parts of the minutes the model has no place for. */
export function missingParts(map: ModelMap): ('attendees' | 'content' | 'decisions' | 'commitments')[] {
  const lists = new Set<string>(map.repeats.map((r) => r.each));
  const text = map.edits.map((e) => e.text ?? '').join(' ');
  const out: ReturnType<typeof missingParts> = [];
  if (!lists.has('attendees') && !text.includes('[[attendees]]')) out.push('attendees');
  if (!lists.has('topics') && !text.includes('[[summary]]')) out.push('content');
  if (!lists.has('decisions')) out.push('decisions');
  if (!lists.has('commitments')) out.push('commitments');
  return out;
}

const clean = (t: string) => [...t].filter((c) => c >= ' ' || c === '\t' || c === '\n').join('');

/** Replaces the text of a paragraph. What does not change at the start and the end keeps its own format. */
function setText(p: Element, template: string, value: (name: string) => string): void {
  const doc = p.ownerDocument!;
  const segs = segments(p);
  const old = segs.map((s) => s.text).join('');
  let start = 0;
  while (start < old.length && start < template.length && old[start] === template[start]) start++;
  let end = 0;
  while (
    end < old.length - start &&
    end < template.length - start &&
    old[old.length - 1 - end] === template[template.length - 1 - end]
  )
    end++;
  const middle = clean(
    template.slice(start, template.length - end).replace(TOKEN, (_, name: string) => value(name)),
  );
  const child = (e: Element, name: string) =>
    Array.from(e.childNodes).find((x) => is(x, name)) as Element | undefined;
  const make = (rPr: Element | undefined, text: string) => {
    const r = doc.createElementNS(W, 'w:r');
    if (rPr) r.appendChild(rPr.cloneNode(true));
    for (const [i, part] of text.split('\n').entries()) {
      if (i) r.appendChild(doc.createElementNS(W, 'w:br'));
      const t = doc.createElementNS(W, 'w:t');
      t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      t.appendChild(doc.createTextNode(part));
      r.appendChild(t);
    }
    return r;
  };
  if (!segs.length) {
    // An empty paragraph: with the format of its mark.
    const pPr = child(p, 'pPr');
    p.appendChild(make(pPr && child(pPr, 'rPr'), middle));
    return;
  }
  const stop = old.length - end;
  // The format of the first letter replaced or, when something is only added, of the letter before.
  let pos = 0;
  const at = stop > start ? start : Math.max(0, start - 1);
  const model =
    segs.find((s) => {
      pos += s.text.length;
      return pos > at;
    }) ?? segs.at(-1)!;
  const rPr = child(model.run, 'rPr');
  let placed = !middle;
  const place = (before: Node | null, parent: Node) => {
    if (placed) return;
    parent.insertBefore(make(rPr, middle), before);
    placed = true;
  };
  pos = 0;
  for (const s of segs) {
    const from = pos;
    pos += s.text.length;
    const parent = s.run.parentNode!;
    if (pos <= start && !(pos === start && s === segs.at(-1))) continue;
    if (from >= stop && placed) break;
    const head = s.text.slice(0, Math.max(0, start - from));
    const tail = s.text.slice(Math.max(0, Math.min(s.text.length, stop - from)));
    if (is(s.node, 't')) {
      // This run keeps the head; the tail goes in one of its own, after the new text.
      const later = Array.from(s.run.childNodes).slice(Array.from(s.run.childNodes).indexOf(s.node) + 1);
      const after = s.run.nextSibling;
      s.node.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      s.node.textContent = head;
      place(after, parent);
      if (tail || later.length) {
        const own = child(s.run, 'rPr');
        const rest = make(own, tail);
        for (const n of later) rest.appendChild(n);
        parent.insertBefore(rest, after);
        for (const x of segs) if (later.includes(x.node)) x.run = rest;
      }
    } else if (from >= start && from < stop) {
      s.run.removeChild(s.node);
      place(s.run.nextSibling, parent);
    } else place(pos <= start ? s.run.nextSibling : s.run, parent);
  }
  place(null, p);
}

function drop(p: Element, gone: Set<Element>): void {
  const row = up(p, 'tr');
  if (row && all(row, 'p').every((x) => gone.has(x) || !textOf(x).trim())) {
    // A table without rows is not valid.
    const tbl = up(row, 'tbl');
    if (tbl && all(tbl, 'tr').length === 1) tbl.parentNode?.removeChild(tbl);
    else row.parentNode?.removeChild(row);
    return;
  }
  const parent = p.parentNode;
  if (!parent) return;
  const alone = Array.from(parent.childNodes).filter((x) => is(x, 'p')).length === 1;
  // A cell needs a paragraph, and one with a section break holds the page setup.
  if (alone || all(p, 'sectPr').length) setText(p, '', () => '');
  else parent.removeChild(p);
}

const day = (d: IsoDate) => d.split('-').reverse().join('/');
const BLANK = '__________';

/** The minutes on the person's model, in Word. */
export async function fillModel(docx: Buffer, map: ModelMap, m: MeetingDoc, owner: string): Promise<Buffer> {
  const o = await open(docx);
  const x = m.minutes;
  if (!o || !x) throw new Error('minutes model: cannot be opened');
  const date = x.date ?? m.recordedOn;
  const person = (a: string) => {
    const [name = '', ...role] = a.split(',');
    return { name: name.trim(), role: role.join(',').trim() };
  };
  const lists: Record<ListName, Record<string, string>[]> = {
    attendees: x.attendees.map(person),
    topics: x.topics.map((t) => ({ title: t.title, points: t.points.join('\n') })),
    decisions: x.decisions.map((text) => ({ text })),
    commitments: x.commitments.map((c) => ({
      what: c.what,
      who: c.who ?? 'Por definir',
      date: c.date ? `${day(c.date)}${c.time ? ` ${c.time}` : ''}` : 'Sin fecha',
    })),
    doubts: x.doubts.map((text) => ({ text })),
  };
  const values: Record<string, string> = {
    title: x.title,
    date: day(date),
    date_long: `${Number(date.slice(8))} de ${MONTHS_ES[Number(date.slice(5, 7)) - 1]!.toLowerCase()} de ${date.slice(0, 4)}`,
    place: x.place ?? BLANK,
    duration: `${m.minutesLong} ${m.minutesLong === 1 ? 'minuto' : 'minutos'}`,
    attendees: x.attendees.join('; ') || BLANK,
    summary: x.summary,
    owner,
  };
  const value = (item: Record<string, string> | null) => (name: string) =>
    name.startsWith('item.')
      ? (item?.[name.slice(5)] ?? '')
      : name.startsWith('field.')
        ? x.extra?.find((e) => e.key === name.slice(6))?.value || BLANK
        : (values[name] ?? '');

  for (const [i, b] of o.blocks.entries()) b.p.setAttribute(MARK, String(i));
  const edits = new Map(map.edits.map((e) => [String(e.block), e.text]));
  const apply = (roots: Element[], item: Record<string, string> | null) => {
    const ps = roots
      .flatMap((r) => (is(r, 'p') ? [r, ...all(r, 'p')] : all(r, 'p')))
      .filter((p) => p.hasAttribute(MARK));
    const gone = new Set<Element>();
    for (const p of ps) {
      const text = edits.get(p.getAttribute(MARK)!);
      p.removeAttribute(MARK);
      if (text === undefined) continue;
      if (text === null) gone.add(p);
      else setText(p, text.replaceAll(BREAK, '\n'), value(item));
    }
    return gone;
  };
  // Every place is worked out before anything moves.
  const units = map.repeats.map((r) => ({ r, els: unit(o.blocks, r) ?? [] }));
  const gone = new Set<Element>();
  for (const { r, els } of units) {
    const parent = els[0]?.parentNode;
    if (!parent) continue;
    const items = lists[r.each].map((v, i) => ({ ...v, n: String(i + 1) }));
    // With nothing to list, the row stays empty and a paragraph says so.
    const none: Record<string, string> = r.rows
      ? {}
      : { text: 'No se registraron.', what: 'No se registraron.' };
    for (const item of items.length ? items : [none]) {
      const copy = els.map((e) => e.cloneNode(true) as Element);
      for (const c of copy) {
        for (const e of [c, ...Array.from(c.getElementsByTagName('*'))])
          for (const a of ['w14:paraId', 'w14:textId']) e.removeAttribute(a);
        for (const tag of ['bookmarkStart', 'bookmarkEnd'])
          for (const e of all(c, tag)) e.parentNode?.removeChild(e);
        parent.insertBefore(c, els[0]!);
      }
      for (const p of apply(copy, item)) gone.add(p);
    }
    for (const e of els) parent.removeChild(e);
  }
  for (const { doc } of o.parts) for (const p of apply([doc.documentElement!], null)) gone.add(p);
  for (const p of gone) if (p.parentNode) drop(p, gone);

  const out = new XMLSerializer();
  for (const { name, doc } of o.parts) o.zip.file(name, out.serializeToString(doc));
  return o.zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
