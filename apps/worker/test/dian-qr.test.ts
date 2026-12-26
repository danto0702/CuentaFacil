import QRCode from 'qrcode';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { parseDianQr, readDianQr } from '../src/ai/dian-qr.js';

const CUFE = 'a1b2c3d4'.repeat(12);
const TEXT = `NumFac: FE123\nFecFac: 2026-12-20\nHorFac: 10:22:00-05:00\nNitFac: 890900608\nDocAdq: 222222222222\nValFac: 100000.00\nValIva: 19000.00\nValOtroIm: 0.00\nValTolFac: 119000.00\nCUFE: ${CUFE}`;

describe('QR of electronic invoices (ADR-084)', () => {
  it('reads the fields, the catalogue link and nothing else', () => {
    expect(parseDianQr(TEXT)).toEqual({
      cufe: CUFE,
      number: 'FE123',
      nit: '890900608',
      date: '2026-12-20',
      total: 119_000,
    });
    expect(parseDianQr(`https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=${CUFE}`)).toEqual({
      cufe: CUFE,
      number: null,
      nit: null,
      date: null,
      total: null,
    });
    expect(parseDianQr('NumFac=1 ValTolFac=1.250.000,50')?.total).toBe(1_250_000);
    expect(parseDianQr('https://menu.example.com')).toBeNull();
  });

  it('finds the code at the bottom of a long receipt', async () => {
    const qr = await QRCode.toBuffer(TEXT, { width: 420, margin: 2 });
    const photo = await sharp({ create: { width: 700, height: 2000, channels: 3, background: '#f4f1ea' } })
      .composite([{ input: qr, left: 140, top: 1500 }])
      .jpeg({ quality: 80 })
      .toBuffer();
    expect(await readDianQr(photo)).toMatchObject({ cufe: CUFE, total: 119_000 });
    const blank = await sharp({ create: { width: 600, height: 600, channels: 3, background: '#fff' } })
      .jpeg()
      .toBuffer();
    expect(await readDianQr(blank)).toBeNull();
  });
});
