import type { IsoDate } from '@cuentasbot/shared';
import jsqr from 'jsqr';
import sharp from 'sharp';

/** What the QR code of a DIAN electronic invoice says: exact, so it wins over what the AI reads. */
export interface DianQr {
  cufe: string | null;
  number: string | null;
  nit: string | null;
  date: IsoDate | null;
  /** Total in whole COP. */
  total: number | null;
}

/** Reads the text of the code: «NumFac: … ValTolFac: … CUFE: …» or the link to the DIAN catalogue. */
export function parseDianQr(text: string): DianQr | null {
  const field = (names: string) =>
    new RegExp(`(?:^|[\\s;,|&?])(?:${names})\\s*[:=]\\s*([^\\s;|&]+)`, 'i').exec(text)?.[1] ?? null;
  const key =
    /(?:documentkey|cufe|cude|uuid)\s*[:=]\s*([0-9a-f]{40,96})/i.exec(text)?.[1]?.toLowerCase() ?? null;
  const rawTotal = field('ValTolFac|ValTotFac|ValTol|ValTot');
  if (!key && !rawTotal) return null;
  // «119000.00» or «119.000,00»: the last separator with one or two digits after it is the decimal one.
  const digits = rawTotal?.replace(/[.,]\d{1,2}$/, '').replace(/\D/g, '');
  const date = /\d{4}-\d{2}-\d{2}/.exec(field('FecFac') ?? '')?.[0] ?? null;
  return {
    cufe: key,
    number: field('NumFac'),
    nit: field('NitFac|NitOFE')?.replace(/[^\d-]/g, '') || null,
    date,
    total: digits && Number(digits) > 0 && digits.length <= 12 ? Number(digits) : null,
  };
}

/** Looks for the code in a photo, whole and by halves (long receipts leave it small). Null without one. */
export async function readDianQr(photo: Buffer): Promise<DianQr | null> {
  const base = await sharp(photo)
    .rotate()
    .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .toBuffer();
  const { width = 0, height = 0 } = await sharp(base).metadata();
  const half = Math.floor(height / 2);
  const areas = [
    { left: 0, top: 0, width, height },
    ...(half > 200
      ? [
          { left: 0, top: half, width, height: height - half },
          { left: 0, top: 0, width, height: half },
        ]
      : []),
  ];
  for (const area of areas) {
    const { data, info } = await sharp(base)
      .extract(area)
      .resize({ width: 1200, withoutEnlargement: false })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const find = jsqr as unknown as typeof import('jsqr').default;
    const code = find(new Uint8ClampedArray(data), info.width, info.height);
    const dian = code ? parseDianQr(code.data) : null;
    if (dian) return dian;
  }
  return null;
}
