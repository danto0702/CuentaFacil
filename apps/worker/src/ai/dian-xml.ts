import type { IsoDate } from '@cuentasbot/shared';
import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';

/** A DIAN electronic invoice (UBL 2.1), read without AI (ADR-085). */
export interface DianInvoice {
  type: 'invoice' | 'credit_note';
  cufe: string | null;
  number: string | null;
  date: IsoDate | null;
  /** Payment date of an invoice on credit. */
  dueDate: IsoDate | null;
  currency: string;
  /** What has to be paid, rounded to whole units of the currency. */
  total: number | null;
  /** VAT included in the total. */
  vat: number;
  supplier: string | null;
  supplierNit: string | null;
  items: string[];
}

export interface InvoiceFile {
  invoice: DianInvoice;
  /** What is kept: the PDF that came with it, or the XML. */
  data: Buffer;
  mime: 'application/pdf' | 'application/xml';
}

type Node = Record<string, unknown>;

const MAX_ENTRY = 10 * 1024 * 1024;
const MAX_TOTAL = 40 * 1024 * 1024;
const MAX_ENTRIES = 60;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  htmlEntities: true,
});

const first = (v: unknown): unknown => (Array.isArray(v) ? v[0] : v);
const all = (v: unknown): unknown[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const at = (n: unknown, path: string): unknown =>
  path.split('/').reduce<unknown>((x, k) => (first(x) as Node | undefined)?.[k], n);
const value = (n: unknown, path: string): string | null => {
  const v = first(at(n, path));
  const t = v && typeof v === 'object' ? (v as Node)['#text'] : v;
  return typeof t === 'string' && t.trim() ? t.trim().replace(/\s+/g, ' ') : null;
};
const isoDate = (v: string | null): IsoDate | null =>
  (/^\d{4}-\d{2}-\d{2}/.exec(v ?? '')?.[0] as IsoDate | undefined) ?? null;
const money = (v: string | null): number | null =>
  v && /^\d{1,13}(\.\d+)?$/.test(v) ? Math.round(Number(v)) : null;

function parse(xml: string): Node | null {
  // Invoices never declare a DOCTYPE; refusing it closes the door to entity attacks.
  if (/<!(DOCTYPE|ENTITY)/i.test(xml)) return null;
  try {
    return parser.parse(xml) as Node;
  } catch {
    return null;
  }
}

/** Reads the XML: the invoice itself, or the AttachedDocument that wraps it. Null when it is something else. */
export function parseDianXml(xml: string, depth = 0): DianInvoice | null {
  const doc = parse(xml);
  if (!doc) return null;
  const wrapper = first(doc.AttachedDocument);
  if (wrapper) {
    const inner = value(wrapper, 'Attachment/ExternalReference/Description');
    return inner && depth === 0 ? parseDianXml(inner, 1) : null;
  }
  const credit = first(doc.CreditNote);
  const inv = (first(doc.Invoice) ?? credit) as Node | undefined;
  if (!inv) return null;
  const party = at(inv, 'AccountingSupplierParty/Party');
  const id = first(at(party, 'PartyTaxScheme/CompanyID')) as Node | string | undefined;
  const nit = value(party, 'PartyTaxScheme/CompanyID')?.replace(/[^\d-]/g, '') || null;
  const dv = id && typeof id === 'object' ? id['@schemeID'] : null;
  const uuid = value(inv, 'UUID')?.toLowerCase() ?? null;
  const total = value(inv, 'LegalMonetaryTotal/PayableAmount');
  const date = isoDate(value(inv, 'IssueDate'));
  // Without these it is not a DIAN invoice worth trusting.
  if (!party || !total) return null;
  const vat = all(inv.TaxTotal)
    .flatMap((t) => all((t as Node).TaxSubtotal))
    .filter((s) => value(s, 'TaxCategory/TaxScheme/ID') === '01')
    .reduce<number>((sum, s) => sum + (Number(value(s, 'TaxAmount')) || 0), 0);
  // 2: on credit.
  const onCredit = all(inv.PaymentMeans).find((p) => value(p, 'ID') === '2');
  const due = onCredit ? isoDate(value(onCredit, 'PaymentDueDate') ?? value(inv, 'DueDate')) : null;
  return {
    type: credit ? 'credit_note' : 'invoice',
    cufe: uuid && /^[0-9a-f]{40,96}$/.test(uuid) ? uuid : null,
    number: value(inv, 'ID'),
    date,
    dueDate: due && date && due > date ? due : null,
    currency: value(inv, 'DocumentCurrencyCode') ?? 'COP',
    total: money(total),
    vat: Math.round(vat),
    supplier: value(party, 'PartyName/Name') ?? value(party, 'PartyTaxScheme/RegistrationName'),
    supplierNit: nit
      ? typeof dv === 'string' && /^\d$/.test(dv) && !nit.includes('-')
        ? `${nit}-${dv}`
        : nit
      : null,
    items: [...all(inv.InvoiceLine), ...all(inv.CreditNoteLine)]
      .slice(0, 12)
      .flatMap((l) => value(l, 'Item/Description')?.slice(0, 80) ?? []),
  };
}

function decode(data: Buffer): string {
  const head = data.subarray(0, 120).toString('latin1');
  const latin = /encoding=["'](iso-8859-1|windows-1252)["']/i.test(head);
  return new TextDecoder(latin ? 'windows-1252' : 'utf-8').decode(data);
}

/** Unpacks one entry without trusting the size it declares. Null when it is too big. */
function unpack(file: JSZip.JSZipObject, max: number): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let size = 0;
    const stream = file.nodeStream('nodebuffer');
    stream.on('data', (c: Buffer) => {
      size += c.length;
      if (size > max) {
        stream.pause();
        return resolve(null);
      }
      parts.push(c);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(parts)));
  });
}

interface Loose {
  name: string;
  data: Buffer;
}

async function unzip(data: Buffer, budget: { left: number; entries: number }, depth = 0): Promise<Loose[]> {
  const zip = await JSZip.loadAsync(data);
  const out: Loose[] = [];
  for (const f of Object.values(zip.files)) {
    if (f.dir || !/\.(xml|pdf|zip)$/i.test(f.name) || f.name.includes('__MACOSX')) continue;
    if (budget.entries-- <= 0 || budget.left <= 0) break;
    const body = await unpack(f, Math.min(MAX_ENTRY, budget.left));
    if (!body) continue;
    budget.left -= body.length;
    if (!/\.zip$/i.test(f.name)) out.push({ name: `${depth}/${f.name}`, data: body });
    // Mail programs pack the attachments, already zipped, in another ZIP.
    else if (depth === 0) out.push(...(await unzip(body, budget, 1).catch(() => [])));
  }
  return out;
}

/** The invoices of a ZIP or XML file, each one once, with their PDF when it came along. */
export async function readInvoiceFiles(data: Buffer): Promise<InvoiceFile[]> {
  const isZip = data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4]));
  if (!isZip && data.length > MAX_ENTRY) return [];
  const files = isZip
    ? await unzip(data, { left: MAX_TOTAL, entries: MAX_ENTRIES }).catch(() => [])
    : [{ name: 'factura.xml', data }];
  const pdfs = files.filter((f) => /\.pdf$/i.test(f.name) && f.data.subarray(0, 5).toString() === '%PDF-');
  const read = files
    .filter((f) => /\.xml$/i.test(f.name))
    .flatMap((f) => {
      const invoice = parseDianXml(decode(f.data));
      return invoice ? [{ ...f, invoice }] : [];
    });
  const unique = read.filter(
    (r, i) => !r.invoice.cufe || read.findIndex((x) => x.invoice.cufe === r.invoice.cufe) === i,
  );
  const base = (n: string) =>
    n
      .replace(/^.*\//, '')
      .replace(/\.\w+$/, '')
      .toLowerCase();
  return unique.map((r) => {
    const pdf =
      unique.length === 1 && pdfs.length === 1 ? pdfs[0] : pdfs.find((p) => base(p.name) === base(r.name));
    return {
      invoice: r.invoice,
      data: pdf?.data ?? r.data,
      mime: pdf ? 'application/pdf' : 'application/xml',
    };
  });
}
