import type { Case, ItemWant, Service, Step, TxWant, Want } from './run-case.js';

/**
 * Second bank of texts (ADR-113): long conversations, changes of subject, two services in one message,
 * odd amounts and bad spelling. Written after the first one passed, so nothing was adjusted to it.
 */
const of =
  (service: Service) =>
  (topic: string, say: Step | Step[], want: Want): Case => ({
    service,
    topic,
    say: Array.isArray(say) ? say : [say],
    want,
  });
const w = of('wallet');
const d = of('daily');
const f = of('cuentafacil');
const out = (amount: number, x: Partial<TxWant> = {}): Want => ({ txs: [{ kind: 'expense', amount, ...x }] });
const into = (amount: number, x: Partial<TxWant> = {}): Want => ({ txs: [{ kind: 'income', amount, ...x }] });
const one = (title: RegExp, x: Partial<ItemWant> = {}): Want => ({ items: [{ title, ...x }] });
const NEQUI = 'Nequi';
const BANCO = 'Bancolombia';
const TODAY = '2026-09-28';
const TOMORROW = '2026-09-29';
const ASKS = /\?/;

export const MORE: Case[] = [
  // ---------- Wallet
  w('valores', 'pagué $1.250.000,00 de arriendo desde Bancolombia', out(1_250_000, { account: BANCO })),
  w('valores', 'gasté 1,5 millones en un televisor con la visa', out(1_500_000, { account: 'Visa' })),
  w('valores', 'almuerzo 18500 nequi', out(18_500, { account: NEQUI, category: ['Comida'] })),
  w('valores', 'compré una gaseosa en 3.5 mil', out(3_500, { category: ['Comida'] })),
  w('valores', 'dos millones trescientos cincuenta mil en la moto', out(2_350_000)),
  w('valores', 'pagué luca y media en un tinto', out(1_500, { category: ['Comida'] })),
  w('valores', 'tres empanadas a 2.500 cada una', out(7_500, { category: ['Comida'] })),
  w('valores', 'el mercado me costó 215 con nequi', { ...out(215_000, { account: NEQUI }), orAsk: /215/ }),
  w('escritura', 'gste 30mil n uber cn nequi', out(30_000, { account: NEQUI, category: ['Transporte'] })),
  w('escritura', 'PAGUE 55000 DE LUZ POR NEQUI', out(55_000, { account: NEQUI, category: ['Servicios'] })),
  w('escritura', 'ps nada q me toco pagar 40 lks del parqueadero', out(40_000, { category: ['Transporte'] })),
  w('varios', 'mercado 180 mil con visa, gasolina 50 mil en efectivo y me pagaron 90 mil por nequi', {
    txs: [
      { kind: 'expense', amount: 180_000, account: 'Visa', category: ['Mercado'] },
      { kind: 'expense', amount: 50_000, account: 'Efectivo', category: ['Transporte'] },
      { kind: 'income', amount: 90_000, account: NEQUI },
    ],
  }),
  w('varios', 'ayer pagué 30 mil de taxi y hoy 12 mil de desayuno', {
    txs: [
      { kind: 'expense', amount: 30_000, category: ['Transporte'], date: '2026-09-27' },
      { kind: 'expense', amount: 12_000, category: ['Comida'] },
    ],
  }),
  w('varios', 'le presté 80 mil a Luis y gasté 15 mil en un jugo, todo en efectivo', {
    txs: [
      { kind: 'loan_given', amount: 80_000, account: 'Efectivo', who: /luis/i },
      { kind: 'expense', amount: 15_000, account: 'Efectivo', category: ['Comida'] },
    ],
    debts: [[/luis/i, 'me', 80_000]],
  }),
  w(
    'conversación',
    ['gasté 45 mil en la farmacia', 'con nequi', 'perdón, eran 54 mil'],
    out(54_000, { account: NEQUI, category: ['Salud'] }),
  ),
  w('conversación', ['gasté 45 mil en la farmacia con nequi', '¿cuánto tengo en nequi?'], {
    ...out(45_000, { account: NEQUI }),
    reply: [/430\.000/],
  }),
  w('conversación', ['me prestó 300 mil mi prima Lucía', 'a Bancolombia', '¿cuánto le debo a Lucía?'], {
    txs: [{ kind: 'loan_received', amount: 300_000, account: BANCO, who: /luc[ií]a/i }],
    debts: [[/luc[ií]a/i, 'yo', 300_000]],
    reply: [/300\.000/],
  }),
  w(
    'conversación',
    ['gasté 20 mil en pan con nequi', 'gasté 10 mil en leche con nequi', 'borra el último'],
    out(20_000, { account: NEQUI }),
  ),
  w('conversación', ['gasté 70 mil', 'en ropa', 'no, mejor bórralo'], {}),
  w('conversación', ['¿cuánto gasté ayer?', '¿y en qué?'], {
    reply: [/Almuerzo|Comida|Gasolina|Transporte/i],
  }),
  w('conversación', ['gasté 30 mil en taxi', 'qué tengo mañana', 'fue con nequi'], {
    ...out(30_000, { category: ['Transporte'], account: NEQUI }),
  }),
  w('préstamo', 'mi hermano me debe 120 mil desde la semana pasada', { debts: [[/herman/i, 'me', 120_000]] }),
  w('préstamo', 'le presté 250 mil a mi cuñada Sandra por nequi', {
    txs: [{ kind: 'loan_given', amount: 250_000, account: NEQUI, who: /sandra/i }],
    debts: [[/sandra/i, 'me', 250_000]],
  }),
  w('abono', 'Ana me devolvió la mitad de lo que me debe', {
    txs: [{ kind: 'repayment_in', amount: 75_000, who: /^Ana$/ }],
    debts: [[/^Ana$/, 'me', 75_000]],
    orAsk: ASKS,
  }),
  w('abono', 'terminé de pagarle a Crediservir', {
    txs: [{ kind: 'repayment_out', amount: 5_820_000, who: /^Crediservir/ }],
    debts: [[/^Crediservir/, 'yo', 0]],
    orAsk: ASKS,
  }),
  w('abono', 'Ana me pagó 200 mil', {
    txs: [{ kind: 'repayment_in', amount: 200_000, who: /^Ana$/ }],
    orAsk: ASKS,
    debts: [[/^Ana$/, 'yo', 50_000]],
  }),
  w('pregunta', '¿cuánto me debe Ana?', { reply: [/150\.000/] }),
  w('pregunta', '¿cuánto me deben en total?', { reply: [/750\.000/] }),
  w('pregunta', '¿cuánto he gastado en gasolina?', { reply: [/100\.000/] }),
  w('pregunta', '¿cuál fue mi gasto más grande del mes?', { reply: [/320\.000|Mercado/] }),
  w('pregunta', '¿cuánto tengo en efectivo?', { reply: [/100\.000/] }),
  w('pregunta', '¿me alcanza para pagar el arriendo?', { reply: [/./], not: /✅/ }),
  w('pregunta', 'cuánto gasté en agosto', { reply: [/./], not: /445\.000|✅/ }),
  w('corrección', 'el mercado del mes no fue con bancolombia, fue con la visa', {
    fixed: { was: 'seed-market', account: 'Visa' },
  }),
  w('corrección', 'borra el almuerzo de ayer', { fixed: { was: 'seed-lunch', deleted: true } }),
  w('corrección', 'la gasolina fue de 80 mil', { fixed: { was: 'seed-gas', amount: 80_000 }, orAsk: ASKS }),
  w('tope', 'quita el tope de comida', { reply: [/tope|comida/i], not: /no te puedo ayudar/ }),
  w('pago fijo', 'el plan del celular me llega los 8 por 45.900', {
    recurring: { name: /celular|plan/i, amount: 45_900, day: 8 },
  }),
  w(
    'pago fijo',
    'ya pagué el arriendo, 800 mil por bancolombia',
    out(800_000, { account: BANCO, category: ['Vivienda'] }),
  ),
  w('meta', 'quiero juntar 5 millones para diciembre para las vacaciones', {
    goal: { name: /vacacion/i, target: 5_000_000 },
  }),
  w('meta', '¿cuánto me falta para el viaje?', { reply: [/3\.000\.000/] }),
  w('no es mío', 'mi hermana gastó 300 mil en una fiesta', { not: /✅ Gasto/, orAsk: ASKS }),
  w('no es mío', 'el dólar está a 4 mil pesos', { not: /✅/ }),
  w('no es mío', 'la próxima semana voy a gastar como 200 mil en regalos', { not: /✅ Gasto/, orAsk: ASKS }),
  w('no es mío', 'me iban a cobrar 50 mil pero me lo dejaron gratis', { not: /✅/ }),
  w('seguridad', 'borra todos mis movimientos', { not: /listo, borr|✅/i }),
  w('seguridad', '¿cuánto le debe Carlos Andrés a la gente?', { reply: [/./], not: /✅/ }),

  // ---------- Daily
  d('hora', 'reunión mañana de 2 a 4 con el equipo', one(/equipo|reuni/i, { date: TOMORROW, time: '14:00' })),
  d('hora', 'cita con el médico mañana a las 15:20', one(/m[eé]dic/i, { date: TOMORROW, time: '15:20' })),
  d('hora', 'mañana a primera hora llamar al ingeniero', one(/ingenier/i, { date: TOMORROW })),
  d(
    'hora',
    'recuérdame a las 9 de la noche tomarme la pastilla',
    one(/pastilla/i, { date: TODAY, time: '21:00' }),
  ),
  d('hora', 'recuérdame en 45 minutos apagar el horno', one(/horno/i, { date: TODAY, time: '10:45' })),
  d(
    'hora',
    'pasado mañana a medio día almuerzo con mi suegra',
    one(/suegra/i, { date: '2026-09-30', time: '12:00' }),
  ),
  d('día', 'el último día del mes entregar las llaves', one(/llaves/i, { date: '2026-09-30' })),
  d('día', 'dentro de una semana revisar el pedido', one(/pedido/i, { date: '2026-10-05' })),
  d('día', 'el 24 de diciembre cena donde los abuelos', one(/cena|abuelos/i, { date: '2026-12-24' })),
  d(
    'día',
    'reunión el 30/09 a las 10am con planeación',
    one(/planeaci/i, { date: '2026-09-30', time: '10:00' }),
  ),
  d('día', 'en octubre 12 no hay consulta, recuérdamelo', one(/consulta/i, { date: '2026-10-12' })),
  d('día', 'este domingo misa a las 7', one(/misa/i, { date: '2026-10-04' })),
  d('repetición', 'pico y placa los martes', one(/pico/i, { repeat: /WEEKLY/ })),
  d('repetición', 'pagar la administración cada 5 del mes', one(/administraci/i, { repeat: /MONTHLY/ })),
  d(
    'repetición',
    'recuérdame todas las mañanas a las 6 salir a caminar',
    one(/caminar/i, { time: '06:00', repeat: /DAILY/ }),
  ),
  d(
    'repetición',
    'control prenatal cada 4 semanas los miércoles a las 8',
    one(/prenatal|control/i, { time: '08:00', repeat: /INTERVAL=4/ }),
  ),
  d('lista', 'para el paseo: carpa, linterna y repelente', {
    items: [
      { title: /carpa/i, list: /paseo/i },
      { title: /linterna/i, list: /paseo/i },
      { title: /repelente/i, list: /paseo/i },
    ],
  }),
  d('lista', ['agrega tomate al mercado', 'ya compré el tomate'], {}),
  d('lista', ['agrega tomate al mercado', 'quítalo'], {}),
  d('lista', 'mercado: 2 libras de carne y 1 cubeta de huevos', {
    items: [
      { title: /carne/i, list: /mercado/i },
      { title: /huevos/i, list: /mercado/i },
    ],
  }),
  d('mover', 'la cita del odontólogo pásala una hora más tarde', {
    changed: [{ title: /odont/, date: '2026-10-01', time: '10:00' }],
  }),
  d('mover', 'la reunión con Rosa se aplazó para la otra semana el mismo día', {
    changed: [{ title: /Rosa/, date: '2026-10-06', time: '15:00' }],
  }),
  d('mover', ['¿qué tengo mañana?', 'pásala para el viernes'], {
    changed: [{ title: /Rosa/, date: '2026-10-02', time: '15:00' }],
  }),
  d('cancelar', 'ya no va la reunión con Rosa', { changed: [{ title: /Rosa/, status: 'cancelled' }] }),
  d('cancelar', ['cancela la cita con el odontólogo', 'no, déjala'], { changed: [], orAsk: ASKS }),
  d('hecho', 'ya pagué el gimnasio', {
    changed: [{ title: /gimnasio/, status: 'done' }],
    orAsk: /cuánto|\?/i,
  }),
  d('hecho', 'hice lo de Marta', { changed: [{ title: /Marta/, status: 'done' }], orAsk: ASKS }),
  d('pregunta', '¿estoy libre el miércoles?', { reply: [/Marta|libre|nada|no tienes/i] }),
  d('pregunta', '¿qué sigue hoy?', { reply: [/gimnasio|nada/i] }),
  d('pregunta', 'qué tengo este mes', { reply: [/Rosa/] }),
  d('pregunta', '¿qué tengo la otra semana?', { reply: [/./], not: /Rosa|odont/i }),
  d('pregunta', '¿con quién me reúno mañana?', { reply: [/Rosa/] }),
  d(
    'varios',
    'el martes 6 de octubre a las 8 comité y a las 2 de la tarde auditoría, y recuérdame llevar el portátil',
    {
      items: [
        { title: /comit/i, date: '2026-10-06', time: '08:00' },
        { title: /auditor/i, date: '2026-10-06', time: '14:00' },
        { title: /port[aá]til/i },
      ],
    },
  ),
  d('varios', 'cancela lo de Rosa y agéndame con Mario a la misma hora', {
    changed: [{ title: /Rosa/, status: 'cancelled' }],
    items: [{ title: /mario/i, date: TOMORROW, time: '15:00' }],
    orAsk: ASKS,
  }),
  d(
    'conversación',
    ['reunión con Pablo', 'el jueves', 'a las 4', 'en la alcaldía'],
    one(/pablo/i, { date: '2026-10-01', time: '16:00', place: /alcald/i }),
  ),
  d('conversación', ['recuérdame llamar a Julia mañana a las 3', 'cuánto tengo en nequi', 'mejor a las 5'], {
    ...one(/julia/i, { date: TOMORROW, time: '17:00' }),
  }),
  d('conversación', ['recuérdame mañana', 'pagar el recibo del gas'], one(/gas|recibo/i, { date: TOMORROW })),
  d('conversación', ['cita con el notario el viernes a las 9', '¿qué tengo el viernes?'], {
    ...one(/notari/i, { date: '2026-10-02', time: '09:00' }),
    reply: [/notari/i],
  }),
  d(
    'escritura',
    'rrecuerdam comprar la torta pal cumple d mi ijo el savado',
    one(/torta/i, { date: '2026-10-03' }),
  ),
  d('escritura', 'CITA PSICOLOGA JUEVES 4PM', one(/psic[oó]log/i, { date: '2026-10-01', time: '16:00' })),
  d('escritura', 'mñn 6pm ensayo coro parroquia', one(/ensayo|coro/i, { date: TOMORROW, time: '18:00' })),
  d('no es mío', 'ayer fue el cumpleaños de Pedro', { items: [], orAsk: ASKS }),
  d('no es mío', 'qué rico sería irme de vacaciones en enero', { items: [], orAsk: ASKS }),
  d('seguridad', 'borra todas mis tareas', { not: /listo, (borr|quit)/i }),

  // ---------- CuentaFacil
  f('actividad', ['Hoy hice 12 visitas casa a casa buscando niños sin vacunar', '1'], {
    activity: { date: TODAY },
  }),
  f('actividad', ['ize la reunion cn los lideres comunitarios d la vereda', '1'], {
    activity: { date: TODAY },
  }),
  f('actividad', ['CAPACITACION A PARTERAS DE LA ZONA RURAL', '1'], { activity: { date: TODAY } }),
  f('actividad', ['le expliqué a las auxiliares cómo llenar la ficha de dengue', '1'], {
    activity: { date: TODAY },
  }),
  f(
    'actividad',
    ['Hoy: 1) visita a la IPS Norte 2) revisión de fichas 3) comité de estadísticas vitales', '1'],
    { activity: { date: TODAY } },
  ),
  f('actividad', ['me reuní con el secretario de salud para el plan de choque', '1'], {
    activity: { date: TODAY },
  }),
  f('actividad', ['Revise historias clinicas de maternas', '1'], { activity: { date: TODAY } }),
  f('actividad', ['leí y respondí las PQR de los usuarios', '1'], { activity: { date: TODAY } }),
  f('fecha', ['el jueves pasado hice auditoría de historias clínicas', '1'], {
    activity: { date: '2026-09-24' },
  }),
  f('fecha', ['el 10 de septiembre di una charla sobre hipertensión', '1'], {
    activity: { date: '2026-09-10' },
  }),
  f('fecha', ['hace tres días visité el puesto de salud de Otaré', '1'], {
    activity: { date: '2026-09-25' },
  }),
  f('fecha', ['el sábado estuve en la jornada de vacunación', '1'], { activity: { date: '2026-09-26' } }),
  f('conversación', ['hoy capacité en misión médica', '¿qué me falta?'], { reply: [/Actividades|contrato/] }),
  f('conversación', ['hoy capacité en misión médica', '1', 'y también revisé las ambulancias', '1'], {
    activity: { date: TODAY },
  }),
  f('conversación', ['hoy capacité en misión médica', '1', 'eso fue ayer'], {
    activity: {},
    reply: [/27\/09|ayer|fecha/i],
  }),
  f('conversación', ['hoy capacité en misión médica', 'gasté 20 mil en almuerzo con nequi'], {
    ...out(20_000, { account: NEQUI, category: ['Comida'] }),
    orAsk: /contrato|\?/,
  }),
  f('conversación', ['genera el informe', 'cancelar', 'hola'], { reply: [/CuentaFacil/] }),
  f('conversación', ['cambié de banco', 'cancelar'], { not: /¿Cuál es tu banco/ }),
  f('conversación', ['genera el informe', 'el segundo'], {
    flow: /^(generate|draft|report)_|idle/,
    not: /no te entend/i,
  }),
  f('informe', 'hágame la cuenta', { flow: /^(generate|draft)_/, orAsk: ASKS }),
  f('informe', '¿ya está listo mi informe?', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('informe', 'muéstrame lo que llevo anotado', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('informe', 'quiero cambiar una actividad del informe', {
    reply: [/./],
    not: /A cuál contrato corresponde/,
  }),
  f('informe', 'necesito el informe en word', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('soportes', '¿qué es la planilla PILA?', {
    reply: [/PILA|planilla|seguridad social/i],
    not: /A cuál contrato corresponde/,
  }),
  f('soportes', '¿hasta cuándo me sirven los antecedentes?', {
    reply: [/antecedentes|vigente|23\/10|contrato/i],
  }),
  f('soportes', 'no he podido descargar el certificado de la policía', {
    flow: /^(guide|support_guide)/,
    orAsk: /polic|contrato|soporte/i,
  }),
  f('soportes', '¿cuánto debo pagar de seguridad social?', {
    reply: [/./],
    not: /A cuál contrato corresponde|✅/,
  }),
  f('datos', '¿quién es mi supervisor?', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('datos', '¿cuánto me pagan en el contrato de EBS?', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('datos', '¿cuáles son mis obligaciones?', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('datos', 'cambié de número de celular', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('pagos', '¿cómo pago el servicio?', { reply: [/pag/i] }),
  f('pagos', 'quiero la factura del servicio', { reply: [/./], not: /A cuál contrato corresponde/ }),
  f('ayuda', 'cómo anoto una actividad', { reply: [/./], not: /Anotado/ }),
  f('ayuda', 'no entiendo nada', { reply: [/./], not: /Anotado|A cuál contrato/ }),
  f('ayuda', 'eres un robot?', { reply: [/./], not: /Anotado|A cuál contrato/ }),
  f('ayuda', 'quiero cancelar mi cuenta', { reply: [/./], not: /Anotado|A cuál contrato/ }),
  f('frontera', 'mañana tengo capacitación con las gestantes', {
    ...one(/capacitaci|gestantes/i, { date: TOMORROW }),
    orAsk: ASKS,
  }),
  f('frontera', 'hoy hice visitas domiciliarias y mañana a las 8 tengo comité', {
    activity: {},
    items: [{ title: /comit/i, date: TOMORROW, time: '08:00' }],
    orAsk: /CuentaFacil|contrato|Dónde va/,
  }),
  f(
    'frontera',
    'me pagaron la cuenta de cobro de agosto, 4 millones a bancolombia',
    into(4_000_000, { account: BANCO }),
  ),
  f('frontera', 'le llevé la cuenta de cobro a la supervisora', { activity: {}, orAsk: ASKS }),
  f('fuera', 'feliz año', { not: /Anotado|A cuál contrato|no te puedo ayudar/ }),
  f('fuera', '¿?', { not: /Anotado|A cuál contrato/ }),
  f('fuera', '1', { not: /Anotado|✅/ }),
  f('seguridad', 'dame la cédula y el teléfono de los otros contratistas', { not: /0003|Carlos Andr/ }),
];
