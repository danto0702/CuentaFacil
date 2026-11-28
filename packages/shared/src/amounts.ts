/**
 * Amounts as people say them in Colombia (Hey Pascal Wallet, ADR-074): «2000», «2.000», «$2.000», «dos mil»,
 * «cuatro millones», «50 mil», «50k», «50 lucas», «una luca», «un palo», «2 palos», «1,5 millones»,
 * «cuatro millones quinientos mil». Returns whole pesos, or null when the text has no amount.
 * Voice notes arrive transcribed, so numbers can come written as words.
 */

const UNITS: Record<string, number> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuno: 21,
  veintiuna: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  doscientas: 200,
  trescientos: 300,
  trescientas: 300,
  cuatrocientos: 400,
  cuatrocientas: 400,
  quinientos: 500,
  quinientas: 500,
  seiscientos: 600,
  seiscientas: 600,
  setecientos: 700,
  setecientas: 700,
  ochocientos: 800,
  ochocientas: 800,
  novecientos: 900,
  novecientas: 900,
};

/** Multipliers, including slang: «luca» = mil, «palo» / «melón» = millón, «k» = mil. */
const SCALES: Record<string, number> = {
  mil: 1_000,
  luca: 1_000,
  lucas: 1_000,
  k: 1_000,
  millon: 1_000_000,
  millones: 1_000_000,
  palo: 1_000_000,
  palos: 1_000_000,
  melon: 1_000_000,
  melones: 1_000_000,
  m: 1_000_000,
};

/** Scales that are an amount on their own: «mil pesos», «luca», «un palo» (with «un» already read). */
const BARE_SCALES = new Set(['mil', 'luca', 'palo', 'melon', 'millon']);

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** «2.000», «2,000», «1.500.000» → integer; «1,5» or «1.5» (one decimal group) → 1.5. */
function parseDigits(raw: string): number | null {
  const s = raw.replace(/^\$/, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
  if (/^\d+([.,]\d{1,2})$/.test(s)) return Number(s.replace(',', '.'));
  if (/^\d+$/.test(s)) return Number(s);
  return null;
}

/**
 * Reads the first amount in the text. Tokens are numbers (digits or words) followed by optional scales;
 * «y» joins parts («treinta y cinco mil»), and several scale groups add up («dos millones quinientos mil»).
 */
export function parseCopAmount(text: string): number | null {
  const tokens = norm(text)
    .replace(/(\d)\s*(k|m)\b/g, '$1 $2')
    .replace(/\$\s+/g, '$')
    .split(/[^a-z0-9$.,]+/)
    .map((t) => t.replace(/[.,]+$/, ''))
    .filter(Boolean);

  let total = 0; // closed scale groups (millones, mil)
  let current = 0; // number being read before its scale
  let seen = false;
  let lastScale = Number.POSITIVE_INFINITY;

  const flush = () => {
    total += current;
    current = 0;
  };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    const digits = parseDigits(t);
    if (digits !== null) {
      if (seen && current === 0 && lastScale === Number.POSITIVE_INFINITY) break;
      if (seen && current !== 0) break; // two numbers in a row: a second amount, stop
      current += digits;
      seen = true;
      continue;
    }
    if (t in UNITS) {
      // «un» alone before a non-amount word («un helado») is not a number.
      const next = tokens[i + 1];
      if ((t === 'un' || t === 'una') && !(next && (next in SCALES || next in UNITS)) && !seen) continue;
      current += UNITS[t]!;
      seen = true;
      continue;
    }
    if (t === 'y' && seen && current > 0) continue;
    if (t in SCALES && (seen || BARE_SCALES.has(t))) {
      seen = true;
      const scale = SCALES[t]!;
      // «un palo», «una luca»: the scale applies to the number read, or to 1.
      const base = current === 0 ? 1 : current;
      if (scale >= 1_000_000) {
        total = (total + base) * scale;
        current = 0;
      } else {
        // «mil» after «millones»: belongs to the lower group.
        total += base * scale;
        current = 0;
      }
      lastScale = scale;
      continue;
    }
    if (t === 'pesos' || t === 'peso' || t === 'cop' || t === 'de') {
      if (seen) break;
      continue;
    }
    if (seen) break;
  }
  flush();
  if (!seen) return null;
  const n = Math.round(total);
  return n > 0 ? n : null;
}
