import { normalize } from './text.js';

/** Where a message goes: the three products of the person's own account (ADR-104). */
export type Place = 'wallet' | 'daily' | 'cuentafacil';

export const PLACE_NAMES: Record<Place, string> = {
  wallet: 'Wallet',
  daily: 'Daily',
  cuentafacil: 'CuentaFacil',
};

// Voice notes write the names as they sound.
const NAMES: [Place, string][] = [
  ['wallet', '(?:pascal )?(?:wallet|walet|guolet)'],
  ['daily', '(?:pascal )?(?:daily|dayli|deili|deily)'],
  ['cuentafacil', 'cuenta ?facil'],
];
const OTHER_NAMES: [Place, string][] = [
  ['wallet', '(?:mis )?finanzas(?: personales)?|mi plata'],
  ['daily', '(?:mi|la) agenda|mis tareas'],
  ['cuentafacil', '(?:el|mi|un) (?:contrato|informe)|contrato'],
];
const POINTS = '(?:no,? )?(?:(?:eso|esto|ese|este|lo anterior|lo ultimo|el mensaje anterior) )?';
const GOES =
  '(?:(?:no )?(?:va|iba|es|era) (?:en|a|al|de|del|para|por)|(?:pasa|mueve|pon|anota|manda|guarda|lleva)(?:lo|la)? (?:eso |esto )?(?:en|a|al|para))';

/**
 * «Esto va en Daily» moves the last message; «esto va en Daily: llamar a Ana» or «Daily: llamar a Ana» says it
 * for the message itself. Only the whole message, so work notes that mention a contract do not match.
 */
export function placeSaid(message: string): { place: Place; text: string | null } | null {
  // Spoken, the colon is a pause: «Cuenta fácil, compré materiales».
  const pause = /^\s*([\p{L} ]{5,20})[,.]\s+(\S.*)$/su.exec(message);
  if (pause) {
    const at = NAMES.find(([, name]) => new RegExp(`^(?:${name})$`).test(normalize(pause[1]!)));
    if (at) return { place: at[0], text: pause[2]!.trim() };
  }
  const cut = message.indexOf(':');
  const rest = cut >= 0 ? message.slice(cut + 1).trim() : '';
  const t = normalize(cut >= 0 ? message.slice(0, cut) : message)
    .replace(/[.!¡]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cut >= 0 && !rest) return null;
  for (const [place, name] of NAMES)
    if (rest && new RegExp(`^(?:en |a )?(?:${name})$`).test(t)) return { place, text: rest };
  for (const [place, name] of [...NAMES, ...OTHER_NAMES])
    if (new RegExp(`^${POINTS}${GOES} (?:${name})(?: por favor)?$`).test(t)) {
      // «No va en Wallet» says where it is not.
      if (/^no va|^(?:eso|esto|ese|este) no /.test(t)) return null;
      return { place, text: rest || null };
    }
  return null;
}

/** «Daily», answering where the message goes. */
export function placeNamed(message: string): Place | null {
  const t = normalize(message)
    .replace(/[.!¡]/g, '')
    .replace(/^(?:en|a|para|de|del|al) /, '')
    .trim();
  return [...NAMES, ...OTHER_NAMES].find(([, name]) => new RegExp(`^(?:${name})$`).test(t))?.[0] ?? null;
}

/** Something a message left recorded, and the reply that takes it back. */
export interface Made {
  undo: string;
  text: string;
}
export const placeOf = (m: Made): Place =>
  m.undo.startsWith('wal:') ? 'wallet' : m.undo.startsWith('dai:') ? 'daily' : 'cuentafacil';
