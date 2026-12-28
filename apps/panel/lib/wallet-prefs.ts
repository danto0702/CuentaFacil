/** How each person sees their Wallet, kept on the device (ADR-080). */
export const WALLET_PREFS_COOKIE = 'wl_prefs';

export const THEMES = { auto: 'Como el celular', light: 'Claro', dark: 'Oscuro' } as const;
export const ACCENTS = { amarillo: 'Amarillo', verde: 'Verde', azul: 'Azul', coral: 'Coral' } as const;
export const BLOCKS = {
  cuentas: 'Saldos por cuenta',
  topes: 'Topes del mes',
  pagos: 'Próximos pagos',
  metas: 'Metas de ahorro',
  categorias: 'En qué se te fue',
  tendencia: 'Últimos seis periodos',
  prestamos: 'Deudas y préstamos',
  movimientos: 'Últimos movimientos',
} as const;
export type BlockId = keyof typeof BLOCKS;

export interface WalletPrefs {
  theme: keyof typeof THEMES;
  accent: keyof typeof ACCENTS;
  compact: boolean;
  /** Every block in the order chosen; `hidden` ones stay out of the summary. */
  order: BlockId[];
  hidden: BlockId[];
}

const ALL = Object.keys(BLOCKS) as BlockId[];
const oneOf = <T extends object>(o: T, v: unknown, d: keyof T): keyof T =>
  typeof v === 'string' && Object.hasOwn(o, v) ? (v as keyof T) : d;

export function parsePrefs(raw: string | undefined): WalletPrefs {
  let v: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}');
    if (parsed && typeof parsed === 'object') v = parsed as Record<string, unknown>;
  } catch {
    // A cookie edited by hand: the usual look.
  }
  const list = (x: unknown) =>
    Array.isArray(x) ? [...new Set(x)].filter((b): b is BlockId => ALL.includes(b as BlockId)) : [];
  const order = list(v.order);
  return {
    theme: oneOf(THEMES, v.theme, 'auto'),
    accent: oneOf(ACCENTS, v.accent, 'amarillo'),
    compact: v.compact === true,
    order: [...order, ...ALL.filter((b) => !order.includes(b))],
    hidden: list(v.hidden),
  };
}
