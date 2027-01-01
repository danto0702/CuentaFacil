import { MONTHS, normalize } from './text.js';

export type Command =
  | 'menu'
  | 'help'
  | 'status'
  | 'contracts'
  | 'draft'
  | 'generate'
  | 'resend'
  | 'cut_mode'
  | 'pick_report'
  | 'support'
  | 'stop_reminders'
  | 'start_reminders'
  | 'my_data'
  | 'about'
  | 'add_contract'
  | 'ally'
  | 'undo_note'
  | 'reset'
  | 'signature'
  | 'style'
  | 'delete_data'
  | 'payments'
  | 'describe'
  | 'delete_signature'
  | 'bank'
  | 'guide'
  | 'send_support'
  | 'people'
  | 'add_person'
  | 'revoke'
  | 'cancel'
  | 'supervisor'
  | 'obligations'
  | 'fees'
  | 'contract_dates'
  | 'social_security'
  | 'new_phone'
  | 'close_account'
  | 'invoice';

const COMMANDS: [Command, string[]][] = [
  ['menu', ['menu', 'inicio', 'opciones', 'hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches']],
  ['help', ['ayuda', 'como funciona', 'instrucciones']],
  ['status', ['estado', 'que me falta', 'faltantes', 'checklist', 'pendientes', 'como voy']],
  ['contracts', ['mis contratos', 'contratos']],
  [
    'draft',
    ['ver borrador', 'borrador', 'cerrar', 'cerrar informe', 'cerrar cuenta', 'redactar', 'redactar informe'],
  ],
  ['generate', ['generar', 'generar documentos', 'generar informe', 'generar cuenta']],
  ['resend', ['reenviar', 'reenviar documentos', 'enviame los documentos']],
  ['cut_mode', ['cambiar corte', 'corte', 'tipo de corte', 'cambiar periodo']],
  [
    'pick_report',
    [
      'escoger informe',
      'elegir informe',
      'cambiar informe',
      'otro informe',
      'mis informes',
      'informes',
      'editar informe',
    ],
  ],
  ['support', ['soporte', 'hablar con soporte', 'hablar con alguien', 'asesor']],
  ['stop_reminders', ['stop', 'no mas recordatorios', 'detener recordatorios', 'parar recordatorios']],
  ['start_reminders', ['activar recordatorios', 'quiero recordatorios', 'encender recordatorios']],
  ['my_data', ['mis datos']],
  [
    'about',
    [
      'pascalia',
      'conocer pascalia',
      'servicios',
      'servicios de pascalia',
      'quienes son',
      'quien eres',
      'mas informacion',
      'saber mas',
      'pagina web',
      'sitio web',
    ],
  ],
  ['add_contract', ['agregar contrato', 'nuevo contrato', 'configurar contrato', 'registrar contrato']],
  ['ally', ['aliado', 'mi codigo', 'codigo de aliado', 'mis referidos', 'referidos', 'programa de aliados']],
  [
    'undo_note',
    ['borrar nota', 'borrar ultima nota', 'eliminar nota', 'eliminar ultima nota', 'deshacer', 'borrar eso'],
  ],
  [
    'reset',
    ['reiniciar', 'reiniciar cuenta', 'reiniciar informe', 'resetear', 'resetear cuenta', 'empezar de nuevo'],
  ],
  [
    'delete_signature',
    [
      'borrar mi firma',
      'borra mi firma',
      'eliminar mi firma',
      'elimina mi firma',
      'quitar mi firma',
      'quita mi firma',
    ],
  ],
  [
    'bank',
    [
      'cuenta bancaria',
      'mi cuenta bancaria',
      'cambiar cuenta bancaria',
      'cambiar mi cuenta bancaria',
      'actualizar cuenta bancaria',
      'actualizar mi cuenta bancaria',
      'corregir cuenta bancaria',
      'nueva cuenta bancaria',
      'certificacion bancaria',
      'cambiar banco',
      'cambiar de banco',
      'cambiar numero de cuenta',
    ],
  ],
  [
    'describe',
    [
      'describir contrato',
      'describir contratos',
      'descripcion del contrato',
      'descripcion de contrato',
      'cambiar descripcion',
      'nombre del contrato',
      'renombrar contrato',
      'ponerle nombre al contrato',
    ],
  ],
  [
    'payments',
    [
      'mis pagos',
      'pagos',
      'que debo',
      'cuanto debo',
      'debo algo',
      'pagos pendientes',
      'estado de pagos',
      'estado de cuenta',
      'mis cobros',
    ],
  ],
  [
    'delete_data',
    ['borrar mis datos', 'borra mis datos', 'eliminar mis datos', 'suprimir mis datos', 'eliminar mi cuenta'],
  ],
  [
    'style',
    [
      'informe anterior',
      'mi informe anterior',
      'cambiar informe anterior',
      'quitar informe anterior',
      'estilo de redaccion',
      'mi estilo',
      'mi forma de escribir',
    ],
  ],
  [
    'signature',
    [
      'firma',
      'mi firma',
      'cargar firma',
      'cargar mi firma',
      'subir firma',
      'cambiar firma',
      'actualizar firma',
    ],
  ],
  [
    'guide',
    [
      'certificados',
      'antecedentes',
      'afiliaciones',
      'guiame',
      'descargar certificados',
      'descargar antecedentes',
      'mis certificados',
      'soportes',
    ],
  ],
  [
    'people',
    [
      'cambiar persona',
      'cambiar de persona',
      'personas',
      'mis personas',
      'personas a cargo',
      'otra persona',
      'cuentas de otra persona',
      'mis cuentas',
    ],
  ],
  [
    'revoke',
    [
      'revocar',
      'revocar autorizacion',
      'quitar autorizacion',
      'quitar gestor',
      'quitar acceso',
      'dejar de gestionar',
      'autorizaciones',
    ],
  ],
  ['add_person', ['agregar persona', 'nueva persona', 'agregar otra persona', 'anadir persona']],
  [
    'cancel',
    [
      'cancelar',
      'salir',
      'olvidalo',
      'olvida',
      'olvidate',
      'dejalo',
      'dejalo asi',
      'no quiero',
      'no quiero seguir',
      'mejor no',
      'detente',
      'para',
      'atras',
      'volver',
    ],
  ],
];

// Requests said in other words ("genera el informe", "hazme la cuenta de cobro", "borra esa nota").
// Only short messages are checked, so a long activity note that mentions a report stays a note.
const ACTION =
  '(genera|generar|generame|genere|haz|hazme|hacer|haga|crea|crear|creame|elabora|elaborar|elaborame|prepara|preparar|preparame|saca|sacar|sacame|arma|armar|armame|redacta|redactar|redactame|cierra|cerrar|cierrame|necesito|quiero|listo para|ya puedes hacer|puedes hacer|ya genera|ya haz)';
const REPORT =
  '(informe|informes|la cuenta|las cuentas|cuenta de cobro|cuentas de cobro|documentos|reporte|reportes)';
const REDO =
  // Stems, so every form counts: rehacer, rehace, rehaz, rehaga, rehízo, regenera, repite, reenvía…
  '(reha\\w*|rehiz\\w*|regener\\w*|repit\\w*|repet\\w*|reenvi\\w*|(volver|vuelve|vuelva|vuelvas) a (generar|hacer|enviar|sacar|mandar))';
const RESET =
  '(reinici\\w*|resete\\w*|reset|(empezar|empecemos|empieza|comenzar|comencemos) de (nuevo|cero)|borra(r)? todo)';
const CONTINUE =
  '(iniciemos|iniciar|inicia|empecemos|empezar|empieza|comencemos|comenzar|realizar|realicemos|hagamos|sigamos|seguimos|seguir|sigue|continuemos|continuar|continua|trabajemos|trabajar|trabajando|volvamos|vamos|ver|veamos|muestrame|abre|abrir|retomemos|retomar)';
const PATTERNS: [Command, RegExp][] = [
  // Questions about the contract itself, answered with what is recorded (ADR-113).
  ['supervisor', /^((me )?(recuerdas|dices|dime) )?(quien|como se llama)\b.*\bsupervisora?\b/],
  [
    'obligations',
    /^((cuales|dime|muestrame|ver|recuerdame)( son)? )?(todas )?(mis|las) obligaciones( (del|de mi|de ese) contrato| contractuales)?$/,
  ],
  [
    'fees',
    /^cuanto (me pagan|gano|me gano|recibo)\b.*\bcontrato\b|^(cual es )?(el )?valor (del|de mi|de mis) contratos?$/,
  ],
  [
    'contract_dates',
    /^(cuando|hasta cuando|en que fecha|hasta que fecha)\b.*\b(termina|vence|acaba|empieza|inicia|va|finaliza)\b.*\bcontratos?\b/,
  ],
  [
    'social_security',
    /^cuanto\b.*\b(pagar|pago|aportar|aporto|toca|cotizar|cotizo)\b.*\b(seguridad social|planilla|pila|salud y pension)\b/,
  ],
  [
    'new_phone',
    /^(ya )?(cambie|voy a cambiar|quiero cambiar|tengo|cambio) (de |mi |otro |nuevo )+(numero|celular|telefono|whatsapp)( de (celular|telefono|whatsapp|contacto)| nuevo)?$/,
  ],
  [
    'close_account',
    /^(quiero|quisiera|necesito|como|deseo|puedo)\b.{0,12}\b(cancelar|cancelo|cerrar|cierro|darme de baja)( (mi|la|de) (cuenta|suscripcion|servicio|plan))?$/,
  ],
  [
    'invoice',
    /^(quiero|necesito|dame|enviame|mandame|me (das|envian|mandan|pueden enviar))\b.*\bfactura (del servicio|de cuenta ?facil|de (hey )?pascal|de lo que (les )?pague|de (la|mi) suscripcion)$/,
  ],
  [
    'payments',
    /^(como|donde|por donde) (les )?(pago|puedo pagar|se paga|hago el pago)\b.*\b(el servicio|cuenta ?facil)$/,
  ],
  [
    'help',
    /^(no (te )?entiendo nada|no se (como|que) (usar(te|lo)?|hacer|funciona)( esto)?|estoy perdid[oa])$/,
  ],
  [
    'reset',
    /^(borra|borremos|elimina) todo y (empecemos|empezar|empieza|volvamos a empezar)( (de nuevo|de cero|otra vez))?( (el|la|con el|con la) (informe|cuenta))?$/,
  ],
  [
    'support',
    /^((por favor|necesito|quiero|quisiera|puedo|deseo|me gustaria|hola) )*(hablar|comunicarme|contactar(me)?)\b.* (persona|alguien|asesora?|humano|soporte)( real| del equipo| por favor)*$/,
  ],
  [
    'help',
    /^((esto|pascal|la app|el sistema) )?no (me )?(funciona|sirve)( (ayudenme|ayudame|ayuda|por favor))*$|^(ayudenme|ayudame)( por favor)?$/,
  ],
  [
    'signature',
    /^(quiero|necesito|como|deseo|quisiera)\b.*\b(pon\w*|carg\w*|sub\w*|cambi\w*|agreg\w*|actualiz\w*) (mi|la) firma$/,
  ],
  [
    'guide',
    /^(como|donde|de donde|en donde|ayudame|quiero|necesito)\b.*\b(descarg\w*|sac(o|ar)|baj(o|ar)|consig(o|ue)|conseguir)\b.*\b(antecedentes|procuraduria|contraloria|policia|medidas correctivas|afiliacion\w*|certificados?)\b/,
  ],
  // «Te voy a mandar la planilla», «¿te puedo enviar los antecedentes?»: nothing to record yet.
  [
    'send_support',
    /^(ya |ahora |ahorita )?(te|le) (voy a|puedo|quiero) (mandar|enviar|pasar) (la|el|los|las|mi|mis|un|una) (planilla|pila|seguridad social|certificad\w*|antecedentes|soportes?|afiliacion\w*)( de .{1,30})?$/,
  ],
  [
    'undo_note',
    /\b(borra|borrar|borrala|elimina|eliminar|eliminala|quita|quitar|quitala)\b.*\b(nota|actividad|registro|eso|esa|ultima)\b/,
  ],
  // «Quiero cambiar la cuenta bancaria», «cambié de banco»: before the report patterns («la cuenta»).
  [
    'bank',
    /\b(cambi\w*|actualiz\w*|corrig\w*|corregir|nueva|otra|registr\w*|agreg\w*|pon\w*|envi\w*|mand\w*)\b.*\b(cuenta bancaria|cuenta de ahorros|cuenta corriente|banco|numero de cuenta|certificacion bancaria)\b/,
  ],
  ['resend', new RegExp(`\\b${REDO}\\b.*\\b${REPORT}\\b`)],
  ['draft', new RegExp(`\\b${ACTION}\\b.*\\b${REPORT}\\b`)],
  ['status', /\b(que me falta|que falta|como voy|como va mi cuenta|estado de mi cuenta)\b/],
  // «¿Debo la configuración del contrato 0385?», «ya pagué el informe?»
  [
    'payments',
    /\b(debo|adeudo|ya pague|ya esta pagad[oa]|cuanto (debo|vale|cuesta)|tengo que pagar)\b.*\b(configuracion|informe|cuenta|contrato|pago)\b|\b(debo|adeudo) algo\b/,
  ],
];
const MAX_WORDS_FOR_PATTERNS = 8;

/** Known commands: exact synonyms, or a short request in other words. Free text returns null. */
export function matchCommand(text: string): Command | null {
  const t = normalize(text);
  for (const [cmd, words] of COMMANDS) if (words.includes(t)) return cmd;
  if (t.split(' ').length > MAX_WORDS_FOR_PATTERNS) return null;
  for (const [cmd, re] of PATTERNS) if (re.test(t)) return cmd;
  return null;
}

/**
 * «Quiero anotar una actividad», «registrar actividad», «nueva actividad»: the contractor wants to
 * record something but has not said what. Never saved as an activity.
 */
export function isNoteRequest(text: string): boolean {
  const t = normalize(text)
    .replace(/[^a-zñ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t || t.split(' ').length > 9) return false;
  const verb =
    '(anotar|anota|anoto|registrar|registra|registro|agregar|agrega|añadir|anadir|reportar|cargar|subir|meter|poner|apuntar)';
  const what =
    '(una |otra |la |mi |mis |las |unas |nueva |nuevas |algo|lo de hoy)*\\s*(actividad|actividades|nota|notas|algo|lo de hoy)?';
  return (
    new RegExp(
      `^(hola )?((yo )?(quiero|quisiera|voy a|vamos a|necesito|deseo|me gustaria|puedo|podemos|ayudame a|para) )?${verb} ?${what}( por favor)?$`,
    ).test(t) ||
    /^(nueva|otra) (actividad|nota)( por favor)?$/.test(t) ||
    /^tengo (una|otra) (actividad|nota)( para anotar| para registrar)?$/.test(t)
  );
}

/** "nota: ..." forces a note even if the text looks like a command. */
export function forcedNote(text: string): string | null {
  const m = /^\s*nota\s*[:-]?\s+(.+)$/is.exec(text);
  return m ? m[1]!.trim() : null;
}

export interface MonthRequest {
  /** 1..12 */
  month: number;
  /** The contractor asked to redo (regenerate) a report already delivered. */
  redo: boolean;
  /** The contractor asked to start the report over (delete its notes and draft). */
  reset?: boolean;
}

/**
 * A short message about the report of a given month: "informe de julio", "sigamos con la cuenta de
 * agosto", "rehacer julio". It must not be taken as an activity for whatever Pascal was asking.
 */
export function matchMonthRequest(text: string): MonthRequest | null {
  const t = normalize(text);
  if (t.split(' ').length > MAX_WORDS_FOR_PATTERNS + 2) return null;
  const m = new RegExp(`\\b(${MONTHS.join('|')})\\b`).exec(t);
  if (!m) return null;
  if (new RegExp(`\\b${RESET}\\b`).test(t))
    return { month: MONTHS.indexOf(m[1]!) + 1, redo: false, reset: true };
  const redo = new RegExp(`\\b${REDO}\\b`).test(t);
  if (redo) return { month: MONTHS.indexOf(m[1]!) + 1, redo };
  // "Entregué el informe de julio" is an activity; "sigamos con el informe de julio" is a request.
  const aboutReport = new RegExp(`\\b${REPORT}\\b`).test(t);
  const asks = new RegExp(`\\b(${ACTION}|${CONTINUE})\\b`).test(t) || t.split(' ').length <= 4;
  if (!aboutReport || !asks) return null;
  return { month: MONTHS.indexOf(m[1]!) + 1, redo };
}
