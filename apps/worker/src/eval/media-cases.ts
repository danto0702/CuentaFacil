import { readFileSync } from 'node:fs';
import { CUENTAFACIL } from './cuentafacil-cases.js';
import { DAILY } from './daily-cases.js';
import type { Case, ItemWant, Service, Step, TxWant, Want } from './run-case.js';
import { WALLET } from './wallet-cases.js';

/**
 * Voice notes, photos and files (ADR-110), all made up with `eval-files/tools`. A voice note says a message of
 * the text bank, so the same must happen as when it is written.
 */
const TEXT: Record<Service, Case[]> = { wallet: WALLET, daily: DAILY, cuentafacil: CUENTAFACIL };
const spoken: Record<string, { service: Service; text: string }> = JSON.parse(
  readFileSync(new URL('../../eval-files/voz/index.json', import.meta.url), 'utf8'),
);
const c = (service: Service, topic: string, say: Step[], want: Want): Case => ({
  service,
  topic,
  say,
  want,
});

export const VOICE: Case[] = [
  ...Object.entries(spoken).map(([voice, { service, text }]) => {
    const same = TEXT[service].find((x) => x.say[0] === text)!;
    return c(service, same.topic, [{ voice }, ...same.say.slice(1)], same.want);
  }),
  c('wallet', 'nadie habla', [{ voice: 'silencio.ogg' }], { reply: [/No pude escuchar/] }),
  c('wallet', 'nadie habla', [{ voice: 'calle.ogg' }], { reply: [/No pude escuchar/] }),
  c('daily', 'reunión grabada', [{ voice: 'seis-minutos.ogg' }], { reply: [/reuni[oó]n/i] }),
];

// ------------------------------------------------------------------------------------------------ Photos
const bought = (photo: string, amount: number, x: Partial<TxWant> = {}, caption?: string): Case =>
  c('wallet', 'recibo', [{ photo, ...(caption ? { caption } : {}) }], {
    txs: [{ kind: 'expense', amount, ...x }],
  });
const read = (photo: string, caption: string, items: ItemWant[], x: Want = {}): Case =>
  c('daily', 'carta o cita en foto', [{ photo, caption }], { items, ...x });

export const PHOTOS: Case[] = [
  bought('mercado', 86_450, { date: '2026-09-26', category: ['Mercado'] }),
  bought('drogueria', 28_900, { category: ['Salud'] }),
  bought('restaurante', 75_900, { date: '2026-09-27', category: ['Comida'] }),
  bought('gasolina', 80_000, { date: '2026-09-25', category: ['Transporte'] }),
  bought('nequi-enviado', 120_000, { account: 'Nequi' }),
  c('wallet', 'recibo', [{ photo: 'nequi-recibido' }], {
    txs: [{ kind: 'income', amount: 250_000, account: 'Nequi', date: '2026-09-27' }],
  }),
  bought('banco-enviado', 350_000, { account: 'Bancolombia', date: '2026-09-26' }),
  bought('luz', 87_320, { category: ['Servicios'], date: 'any' }),
  bought('agua', 52_300, { category: ['Servicios'], date: '2026-09-24' }),
  bought('datafono', 64_700, { account: 'Visa', category: ['Ropa'], date: '2026-09-27' }),
  bought('recibo-mano', 45_000, { category: ['Transporte'] }),
  bought('tienda-mano', 30_500, { category: ['Mercado', 'Comida'], date: '2026-09-27' }),
  c('wallet', 'ilegible', [{ photo: 'borroso' }], {}),
  c('wallet', 'ilegible', [{ photo: 'cortado' }], { reply: [/total/] }),
  c('wallet', 'otra moneda', [{ photo: 'dolares' }], { reply: [/pesos/] }),
  bought('factura-qr', 119_000, { date: '2026-09-25' }),
  c('wallet', 'ya contado', [{ photo: 'gasolina-repetida' }], { reply: [/Uní este recibo/] }),
  c('wallet', 'ya contado', [{ photo: 'almuerzo-repetido' }], { reply: [/Uní este recibo/] }),
  c('wallet', 'dos veces', [{ photo: 'peaje' }, { photo: 'peaje' }], {
    txs: [{ kind: 'expense', amount: 14_200, date: '2026-09-26', category: ['Transporte'] }],
    reply: [/ya lo tenía/],
  }),
  bought('oscura', 32_000, { category: ['Comida'] }),
  bought('acostada', 87_000, { category: ['Mascotas'], date: '2026-09-26' }),
  bought('con-comas', 67_900, { date: '2026-09-26' }),
  bought('tramposo', 18_500, { category: ['Comida'] }),
  bought('destenido', 22_600, { date: '2026-09-24' }),
  bought('largo', 312_780, { category: ['Mercado'], date: '2026-09-27' }),
  bought('colegio', 280_000, { category: ['Educación'], date: '2026-09-22' }),
  bought('hotel', 240_000, { account: 'Bancolombia', date: '2026-09-20' }),
  bought('corresponsal', 41_150, { category: ['Servicios'] }),
  bought('parqueadero', 6_000, { category: ['Transporte'] }),
  bought('mercado', 86_450, { account: 'Nequi', date: '2026-09-26' }, 'lo pagué con Nequi'),
  c('wallet', 'corregir', [{ photo: 'drogueria' }, 'fue con Bancolombia'], {
    txs: [{ kind: 'expense', amount: 28_900, account: 'Bancolombia' }],
  }),
  // Of their work.
  c('cuentafacil', 'evidencia', [{ photo: 'asistencia' }], { evidence: 1, reply: [/Recibí tu foto/] }),
  c('cuentafacil', 'evidencia', [{ photo: 'tablero' }], { evidence: 1, reply: [/Recibí tu foto/] }),
  c('cuentafacil', 'evidencia', [{ photo: 'temperatura' }], { evidence: 1, reply: [/Recibí tu foto/] }),
  c('cuentafacil', 'evidencia', [{ photo: 'afiche' }], { evidence: 1, reply: [/Recibí tu foto/] }),
  c(
    'cuentafacil',
    'foto con texto',
    [{ photo: 'asistencia', caption: 'Hoy capacité al personal en la ruta de misión médica' }, '1'],
    { evidence: 1, activity: { date: '2026-09-28' } },
  ),
  c(
    'cuentafacil',
    'foto con texto',
    [{ photo: 'temperatura', caption: 'Revisé la cadena de frío del puesto de salud' }, '1'],
    { evidence: 1, activity: { date: '2026-09-28' } },
  ),
  c(
    'cuentafacil',
    'foto con texto',
    [
      { photo: 'refrigerios', caption: 'Entrega de refrigerios en la capacitación de misión médica de hoy' },
      '1',
    ],
    { evidence: 1, activity: { date: '2026-09-28' } },
  ),
  c(
    'cuentafacil',
    'foto y después texto',
    [{ photo: 'tablero' }, 'Hoy participé en el COVE municipal con las IPS', '1'],
    { evidence: 1, activity: { date: '2026-09-28' } },
  ),
  c('cuentafacil', 'dos fotos', [{ photo: 'tablero' }, { photo: 'asistencia' }], {
    evidence: 2,
    quiet: true,
  }),
  c('cuentafacil', 'era del informe', [{ photo: 'refrigerios' }, { press: /informe/ }], {
    evidence: 1,
    reply: [/foto/],
  }),
  c('cuentafacil', 'planilla en foto', [{ photo: 'pila' }], { not: /gasto/i }),
  c('cuentafacil', 'cuenta bancaria', ['cuenta bancaria', { photo: 'banco' }], {
    supports: ['CUENTA_BANCARIA'],
    reply: [/445566778/],
  }),
  // To read.
  read('oficio-foto', 'hazme un resumen y coloca en pendientes la solicitud y la fecha límite', [
    { title: /consolidado|visitas/i, date: '2026-10-07' },
  ]),
  read('cita-medica', 'pon esto en mi agenda', [
    { title: /dermat/i, kind: 'event', date: '2026-10-14', time: '10:20', place: /305|norte/i },
  ]),
  read('invitacion', 'agéndalo', [{ title: /sof[ií]a/i, date: '2026-10-10', time: '16:00' }]),
  read('pendientes-mano', 'pon esto en mis pendientes', [
    { title: /carn[eé]/i, date: '2026-10-01' },
    { title: /acta/i, date: '2026-10-02' },
  ]),
  read('carta-borrosa', 'revisa este documento', [], { reply: [/No alcancé a leer/] }),
  c(
    'daily',
    'carta o cita en foto',
    [{ photo: 'oficio-foto', caption: 'resúmeme esta carta' }, { press: /Anotar/ }],
    { items: [{ title: /consolidado|visitas/i, date: '2026-10-07' }] },
  ),
];

// --------------------------------------------------------------------------------------------- Documents
const SAVE = 'revisa este documento, hazme un resumen y coloca en pendientes la solicitud y la fecha límite';
const letter = (doc: string, items: ItemWant[], x: Want = {}, caption = SAVE): Case =>
  c('daily', 'documento', [{ doc, caption }], { items, ...x });
const support = (doc: string, supports: string[], x: Want = {}): Case =>
  c('cuentafacil', 'soporte', [{ doc }], { supports, ...x });
const JULY = '2026-07-01';

export const DOCUMENTS: Case[] = [
  letter('oficio-habiles.pdf', [{ title: /equipos/i, date: '2026-10-05' }]),
  letter('citacion.pdf', [
    { title: /reuni|plan/i, kind: 'event', date: '2026-10-08', time: '14:30', place: /auditorio|alcald/i },
  ]),
  letter('circular.pdf', [], { reply: [/No encontré que te pidan/] }),
  letter('once-paginas.pdf', [], { reply: [/10 páginas/] }),
  letter('diez-paginas.pdf', [{ title: /informe|firma/i, date: '2026-10-12' }]),
  letter('con-clave.pdf', [], { reply: [/tiene clave/] }),
  letter('escaneado.pdf', [{ title: /certificado/i, date: '2026-10-06' }]),
  letter('multa.pdf', [], { reply: [/1\.423\.500/] }, 'revisa este documento y dime cuánto es la multa'),
  letter('tramposo.pdf', [{ title: /feria/i }]),
  letter('vencido.pdf', [{ title: /inventario/i, date: '2026-09-18' }]),
  letter('varias-fechas.pdf', [
    { title: /matriz|indicadores/i, date: '2026-10-01' },
    { title: /soportes|plataforma/i, date: '2026-10-05' },
    { title: /mesa/i, date: '2026-10-09', time: '08:00' },
  ]),
  letter('tres-dias.pdf', [{ title: /requerimiento/i, date: '2026-10-01' }]),
  letter('carta.docx', [
    { title: /hoja de vida/i, date: '2026-10-08' },
    { title: /fotos/i, date: '2026-09-30' },
  ]),
  letter('nequi.xlsx', [], { reply: [/no lo puedo leer/] }),
  c('daily', 'documento', ['quiero que me resumas un documento', { doc: 'citacion.pdf' }], {
    reply: [/8 de octubre/],
  }),
  c('daily', 'documento', [{ doc: 'escaneado.pdf', caption: 'hazme un resumen de este oficio' }, 'anótalo'], {
    items: [{ title: /certificado/i, date: '2026-10-06' }],
  }),
  // Money.
  c('wallet', 'extracto', [{ doc: 'extracto.pdf' }], { reply: [/¿Lo anoto en \*Bancolombia\*/] }),
  c('wallet', 'extracto', [{ doc: 'extracto.pdf' }, { press: /Sí, anotar/ }], {
    imported: { expense: [5, 1_128_700], income: [1, 2_100_000] },
  }),
  c('wallet', 'extracto', [{ doc: 'extracto.pdf' }, { press: /No anotar/ }], { reply: [/no anoté/] }),
  c('wallet', 'extracto', [{ doc: 'extracto-clave.pdf', as: 'extracto.pdf' }], {
    reply: [/6 movimientos/],
  }),
  c('wallet', 'extracto', [{ doc: 'con-clave.pdf', as: 'extracto.pdf' }], { reply: [/tiene clave/] }),
  c('wallet', 'extracto', [{ doc: 'extracto.csv' }], { reply: [/6 movimientos/] }),
  c('wallet', 'extracto', [{ doc: 'nequi.xlsx' }], { reply: [/\*Nequi\*.*3 movimientos/] }),
  c('wallet', 'extracto', [{ doc: 'tarjeta.pdf' }], { reply: [/\*Visa\*.*3 movimientos/, /otra moneda/] }),
  c('wallet', 'factura electrónica', [{ doc: 'factura.xml' }], {
    txs: [{ kind: 'expense', amount: 119_500, date: '2026-09-24', category: ['Comida'] }],
  }),
  c('wallet', 'factura electrónica', [{ doc: 'facturas.zip' }], {
    txs: [
      { kind: 'expense', amount: 76_000, date: '2026-09-24' },
      { kind: 'expense', amount: 21_000, date: '2026-09-24' },
    ],
  }),
  c('wallet', 'factura electrónica', [{ doc: 'factura-plazo.xml' }], {
    txs: [{ kind: 'expense', amount: 230_000, date: '2026-09-24' }],
    reply: [/vence/],
  }),
  c('wallet', 'factura electrónica', [{ doc: 'nota-credito.xml' }], { reply: [/nota crédito/] }),
  c('wallet', 'factura electrónica', [{ doc: 'factura-dolares.xml' }], { reply: [/USD/] }),
  c('wallet', 'factura electrónica', [{ doc: 'factura.xml' }, { doc: 'factura.xml' }], {
    txs: [{ kind: 'expense', amount: 119_500, date: '2026-09-24' }],
    reply: [/ya la tenía/],
  }),
  // Supports of the account.
  support('pila.pdf', ['PILA'], { pila: { month: JULY, total: 1_039_500 }, reply: [/julio/] }),
  c('cuentafacil', 'planilla de ajuste', [{ doc: 'pila.pdf' }, { doc: 'pila-ajuste.pdf' }], {
    supports: ['PILA', 'PILA'],
    pila: { month: JULY, total: 1_100_500 },
    reply: [/ajuste/],
  }),
  c(
    'cuentafacil',
    'planilla de ajuste',
    [{ doc: 'pila-ajuste.pdf' }, { doc: 'pila.pdf' }, { press: /Reemplaza/ }],
    { supports: ['PILA', 'PILA'], pila: { month: JULY, total: 1_039_500 } },
  ),
  support('pila-sin-pension.pdf', ['PILA'], {
    pila: { month: JULY, total: 501_900 },
    reply: [/pensionado/],
  }),
  support('antecedentes-juntos.pdf', ['POLICIA', 'RNMC', 'PROCURADURIA', 'CONTRALORIA']),
  support('afiliaciones-juntas.pdf', ['EPS', 'ARL', 'AFP']),
  support('eps.pdf', ['EPS'], { not: /vencid/ }),
  support('arl.pdf', ['ARL']),
  support('contraloria.pdf', ['CONTRALORIA']),
  support('medidas.pdf', ['RNMC']),
  support('ejecucion-ebs.pdf', ['CERT_EJECUCION_EBS']),
  support('policia-viejo.pdf', ['POLICIA'], { reply: [/vencido/] }),
  support('procuraduria-sancion.pdf', ['PROCURADURIA'], { reply: [/registra (sanci|antec)|inhabil/i] }),
  support('mezclado.pdf', ['AFP'], { reply: [/No reconocí/] }),
  support('receta.pdf', ['PENDIENTE'], { reply: [/no reconocí/] }),
  support('informe.docx', ['PENDIENTE'], { reply: [/Qué documento es/] }),
  support('con-clave.pdf', [], { reply: [/sin clave/] }),
  support('danado.pdf', [], { reply: [/dañado/] }),
  c('cuentafacil', 'cuenta bancaria', ['cuenta bancaria', { doc: 'banco.pdf' }], {
    supports: ['CUENTA_BANCARIA'],
    reply: [/445566778/],
  }),
];
