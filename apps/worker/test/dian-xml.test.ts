import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseDianXml, readInvoiceFiles } from '../src/ai/dian-xml.js';

const CUFE = 'a1b2c3d4'.repeat(12);
const NS =
  'xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"';
/** Synthetic invoice with the structure of the DIAN technical annex (UBL 2.1). */
const invoice = (x: { cufe?: string; tag?: string; cur?: string; due?: string; total?: string } = {}) => {
  const tag = x.tag ?? 'Invoice';
  const cur = x.cur ?? 'COP';
  return `<?xml version="1.0" encoding="UTF-8"?>
<${tag} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${tag}-2" ${NS}>
<cbc:ID>FE-0123</cbc:ID><cbc:UUID schemeID="1" schemeName="CUFE-SHA384">${x.cufe ?? CUFE}</cbc:UUID>
<cbc:IssueDate>2026-12-20</cbc:IssueDate><cbc:DocumentCurrencyCode>${cur}</cbc:DocumentCurrencyCode>
<cac:AccountingSupplierParty><cac:Party><cac:PartyName><cbc:Name>Panadería &amp; Café Ñ</cbc:Name></cac:PartyName>
<cac:PartyTaxScheme><cbc:RegistrationName>PANADERIA SAS</cbc:RegistrationName><cbc:CompanyID schemeID="9" schemeName="31">890900608</cbc:CompanyID></cac:PartyTaxScheme></cac:Party></cac:AccountingSupplierParty>
<cac:AccountingCustomerParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>222222222222</cbc:CompanyID></cac:PartyTaxScheme></cac:Party></cac:AccountingCustomerParty>
<cac:PaymentMeans><cbc:ID>${x.due ? 2 : 1}</cbc:ID><cbc:PaymentDueDate>${x.due ?? '2026-12-20'}</cbc:PaymentDueDate></cac:PaymentMeans>
<cac:TaxTotal><cbc:TaxAmount currencyID="${cur}">19000.00</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxAmount>19000.00</cbc:TaxAmount><cac:TaxCategory><cac:TaxScheme><cbc:ID>01</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
<cac:TaxTotal><cbc:TaxAmount>500.00</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxAmount>500.00</cbc:TaxAmount><cac:TaxCategory><cac:TaxScheme><cbc:ID>04</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
<cac:LegalMonetaryTotal><cbc:LineExtensionAmount>100000.00</cbc:LineExtensionAmount><cbc:PayableAmount currencyID="${cur}">${x.total ?? '119500.40'}</cbc:PayableAmount></cac:LegalMonetaryTotal>
<cac:InvoiceLine><cac:Item><cbc:Description>Torta</cbc:Description></cac:Item></cac:InvoiceLine>
<cac:InvoiceLine><cac:Item><cbc:Description>Café</cbc:Description></cac:Item></cac:InvoiceLine>
</${tag}>`;
};
const attached = (inner: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><AttachedDocument ${NS}><cbc:ID>1</cbc:ID><cac:Attachment><cac:ExternalReference><cbc:MimeCode>text/xml</cbc:MimeCode><cbc:Description><![CDATA[${inner}]]></cbc:Description></cac:ExternalReference></cac:Attachment></AttachedDocument>`;
const zip = async (files: Record<string, string | Buffer>) => {
  const z = new JSZip();
  for (const [n, d] of Object.entries(files)) z.file(n, d);
  return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
};

describe('DIAN invoices in XML (ADR-085)', () => {
  it('reads the figures, alone and wrapped', () => {
    const want = {
      type: 'invoice',
      cufe: CUFE,
      number: 'FE-0123',
      date: '2026-12-20',
      dueDate: null,
      currency: 'COP',
      total: 119_500,
      vat: 19_000,
      supplier: 'Panadería & Café Ñ',
      supplierNit: '890900608-9',
      items: ['Torta', 'Café'],
    };
    expect(parseDianXml(invoice())).toEqual(want);
    expect(parseDianXml(attached(invoice()))).toEqual(want);
  });

  it('knows credit notes, credit sales and other currencies', () => {
    expect(parseDianXml(invoice({ tag: 'CreditNote' }))?.type).toBe('credit_note');
    expect(parseDianXml(invoice({ due: '2027-01-20' }))?.dueDate).toBe('2027-01-20');
    expect(parseDianXml(invoice({ cur: 'USD' }))?.currency).toBe('USD');
  });

  it('refuses anything else', () => {
    expect(parseDianXml('<html><body>hola</body></html>')).toBeNull();
    expect(parseDianXml('<Invoice><cbc:ID>1</cbc:ID></Invoice>')).toBeNull();
    expect(parseDianXml(`<!DOCTYPE x [<!ENTITY a "b">]>${invoice().replace(/^<\?.*\?>/, '')}`)).toBeNull();
    expect(parseDianXml(attached(attached(invoice())))).toBeNull();
  });

  it('opens the ZIP of the mail, also inside another, with its PDF', async () => {
    const pdf = Buffer.from('%PDF-1.4 x');
    const one = await zip({ 'ad0123.xml': attached(invoice()), 'fv0123.pdf': pdf, 'leeme.txt': 'x' });
    const [f, ...rest] = await readInvoiceFiles(await zip({ 'correo.zip': one }));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ mime: 'application/pdf', data: pdf, invoice: { total: 119_500 } });
  });

  it('several invoices: each once, with its own PDF or its XML', async () => {
    const other = 'ffff0000'.repeat(12);
    const files = await readInvoiceFiles(
      await zip({
        'a.xml': invoice(),
        'copia.xml': attached(invoice()),
        'b.xml': invoice({ cufe: other }),
        'b.pdf': '%PDF-1.4 b',
      }),
    );
    expect(files.map((f) => [f.invoice.cufe, f.mime])).toEqual([
      [CUFE, 'application/xml'],
      [other, 'application/pdf'],
    ]);
  });

  it('survives broken files, bombs and old encodings', async () => {
    expect(await readInvoiceFiles(Buffer.from([0x50, 0x4b, 3, 4, 1, 2]))).toEqual([]);
    const bomb = await zip({ 'x.xml': Buffer.alloc(12 * 1024 * 1024, 32), 'y.xml': invoice() });
    expect(await readInvoiceFiles(bomb)).toHaveLength(1);
    const latin = Buffer.from(invoice().replace('UTF-8', 'ISO-8859-1'), 'latin1');
    expect((await readInvoiceFiles(latin))[0]?.invoice.supplier).toBe('Panadería & Café Ñ');
  });
});
