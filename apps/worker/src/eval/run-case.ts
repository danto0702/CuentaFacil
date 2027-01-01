import { readFileSync } from 'node:fs';
import type {
  AI,
  DailyItem,
  Inbound,
  Note,
  Outgoing,
  STT,
  WalletKind,
  WalletTx,
} from '@cuentasbot/conversation';
import {
  DEMO_IDS,
  DEMO_PHONES,
  demoData,
  FixedClock,
  MemoryStore,
  Orchestrator,
} from '@cuentasbot/conversation';

/** Monday. The demo contracts are in force and have reports to prepare. */
export const TODAY = '2026-09-28';
export type Service = 'wallet' | 'daily' | 'cuentafacil';

export interface TxWant {
  kind: WalletKind;
  amount: number;
  account?: string;
  to?: string;
  /** Any of these is right. */
  category?: string[];
  who?: RegExp;
  /** «any»: it has several dates and all are right. */
  date?: string;
}
export interface ItemWant {
  title: RegExp;
  kind?: DailyItem['kind'];
  date?: string | null;
  time?: string | null;
  repeat?: RegExp;
  list?: RegExp;
  place?: RegExp;
}
/** What must be true after the messages. What is not said must not have changed. */
export interface Want {
  txs?: TxWant[];
  /** Balance with a person: «me» they owe the user, «yo» the user owes them. */
  debts?: [who: RegExp, side: 'me' | 'yo', amount: number][];
  items?: ItemWant[];
  /** Seeded tasks or events that changed: status or new day and time. */
  changed?: { title: RegExp; status?: DailyItem['status']; date?: string; time?: string }[];
  /** An activity: written down, or asking for the contract or obligation. `date`: when it was written down. */
  activity?: { date?: string };
  budget?: [category: string | null, amount: number];
  recurring?: { name: RegExp; amount: number | null; day?: number };
  goal?: { name: RegExp; target?: number; saved?: number };
  /** Seeded movements that must be deleted or changed. */
  fixed?: { was: string; deleted?: boolean; amount?: number; account?: string; category?: string[] };
  account?: RegExp;
  /** What Pascal waits for next: «draft_pick_contract». */
  flow?: RegExp;
  /** Every one must appear in the replies to the last message. */
  reply?: RegExp[];
  not?: RegExp;
  /** Supports of the account that must be kept, by code; the payment sheet of a month with its total. */
  supports?: string[];
  pila?: { month: string; total: number };
  /** Movements recorded from a bank statement: how many and how much. */
  imported?: { expense: [number, number]; income: [number, number] };
  /** Photos kept as evidence. */
  evidence?: number;
  /** The last message may have no answer: the second photo of an album. */
  quiet?: boolean;
  /** Pascal may ask instead of recording: right too when the message is ambiguous. */
  orAsk?: RegExp;
}
/** Something sent: a text, a file of eval-files with its caption, or the button that says this. */
export type Step =
  | string
  | { voice: string }
  | { photo: string; caption?: string }
  | { doc: string; as?: string; caption?: string }
  | { press: RegExp };
export const sayText = (s: Step): string => {
  if (typeof s === 'string') return s;
  if ('voice' in s) return `🎙️ ${s.voice}`;
  if ('press' in s) return `[${s.press.source}]`;
  return `${'photo' in s ? `📷 ${s.photo}` : `📎 ${s.doc}`}${s.caption ? ` «${s.caption}»` : ''}`;
};
const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  xml: 'application/xml',
  zip: 'application/zip',
};
const read = (path: string): Buffer => readFileSync(new URL(`../../eval-files/${path}`, import.meta.url));

/** What the real worker uses for files; the tests pass their own. */
export interface Tools {
  stt: STT;
  extractPages?: (data: Buffer, from: number, to: number) => Promise<Buffer>;
  recordingSeconds?: (audio: Buffer) => Promise<number | null>;
}
export interface Case {
  service: Service;
  /** What it tests, for the report. */
  topic: string;
  say: Step[];
  want: Want;
}
export interface Result {
  id: string;
  service: Service;
  topic: string;
  say: string[];
  replies: string[];
  ok: boolean;
  problems: string[];
  /** What failed and Pascal worked around, as the transcriber. */
  warnings?: string[];
  /** What the AI answered, to find the cause. */
  ai: { call: string; answer: unknown }[];
  ms: number;
}

export const show = (o: Outgoing): string => {
  if (o.type === 'text') return o.text;
  if (o.type === 'buttons') return `${o.text} [${o.buttons.map((b) => b.title).join('] [')}]`;
  if (o.type === 'list') return `${o.text} {${o.rows.map((r) => r.title).join(' | ')}}`;
  if (o.type === 'cta_url') return `${o.text} <${o.button}>`;
  return `📎 ${o.filename}`;
};

const ME = DEMO_IDS.maria;
const DEBTS: [string, 'i_owe' | 'owed_to_me', number][] = [
  ['Gte', 'i_owe', 35_800_000],
  ['Crediservir - Préstamo Casa', 'i_owe', 5_820_000],
  ['Carlos Bonilla', 'owed_to_me', 600_000],
  ['Ana', 'owed_to_me', 150_000],
];

async function seed(store: MemoryStore): Promise<void> {
  store.data.hey = { enabled: true };
  store.data.heySubscriptions = {
    [ME]: { trialEndsAt: new Date(Date.now() + 20 * 86_400_000).toISOString() },
  };
  await store.walletBootstrap(ME);
  const acc: Record<string, string> = { Efectivo: (await store.listWalletAccounts(ME))[0]!.id };
  for (const [name, kind] of [
    ['Bancolombia', 'bank'],
    ['Nequi', 'wallet'],
    ['Visa', 'credit_card'],
  ] as const)
    acc[name] = (await store.createWalletAccount(ME, name, kind)).id;
  const opening: Record<string, number> = { Efectivo: 200_000, Bancolombia: 3_000_000, Nequi: 500_000 };
  for (const a of store.data.wallet!.accounts) a.opening = opening[a.name] ?? 0;
  const cat = Object.fromEntries((await store.listWalletCategories(ME)).map((c) => [c.name, c.id]));
  const tx = (id: string, description: string, amount: number, x: Partial<WalletTx>): Promise<void> =>
    store.saveWalletTx({
      id,
      userId: ME,
      kind: 'expense',
      amount,
      accountId: acc.Efectivo!,
      toAccountId: null,
      categoryId: null,
      counterpartyId: null,
      description,
      occurredOn: '2026-09-27',
      source: 'text',
      ...x,
    });
  await tx('seed-salary', 'Pago del contrato', 4_000_000, {
    kind: 'income',
    accountId: acc.Bancolombia!,
    categoryId: cat.Honorarios!,
    occurredOn: '2026-09-10',
  });
  await tx('seed-market', 'Mercado del mes', 320_000, {
    accountId: acc.Bancolombia!,
    categoryId: cat.Mercado!,
    occurredOn: '2026-09-12',
  });
  await tx('seed-lunch', 'Almuerzo', 25_000, { accountId: acc.Nequi!, categoryId: cat.Comida! });
  await tx('seed-gas', 'Gasolina', 100_000, { categoryId: cat.Transporte! });
  for (const [name, side, amount] of DEBTS)
    await store.saveWalletDebt(ME, {
      id: `seed-${name}`,
      counterpartyId: await store.counterpartyId(ME, name),
      side,
      amount,
      onDate: '2026-09-01',
    });
  await store.saveWalletBudget(ME, cat.Comida!, 400_000);
  await store.saveWalletRecurring(ME, {
    name: 'Arriendo',
    amount: 800_000,
    categoryId: cat.Vivienda!,
    everyMonths: 1,
    startsOn: '2026-10-05',
    dueDay: 5,
  });
  await store.saveWalletGoal(ME, {
    id: 'seed-trip',
    name: 'Viaje',
    target: 3_000_000,
    targetDate: null,
  } as Parameters<MemoryStore['saveWalletGoal']>[1]);
  const item = (id: string, title: string, x: Partial<DailyItem>): Promise<void> =>
    store.saveDailyItem({
      id,
      userId: ME,
      kind: 'task',
      title,
      list: null,
      onDate: null,
      atTime: null,
      place: null,
      repeat: null,
      closed: [],
      remindBefore: null,
      remindAt: null,
      status: 'open',
      ...x,
    });
  await item('seed-rosa', 'Reunión con Rosa', { kind: 'event', onDate: '2026-09-29', atTime: '15:00' });
  await item('seed-dentist', 'Cita con el odontólogo', {
    kind: 'event',
    onDate: '2026-10-01',
    atTime: '09:00',
  });
  await item('seed-marta', 'Enviar el informe a Marta', { onDate: '2026-09-30' });
  await item('seed-milk', 'Comprar leche', { list: 'Mercado' });
  await item('seed-gym', 'Pagar el gimnasio', { onDate: TODAY });
}

interface State {
  txs: WalletTx[];
  items: DailyItem[];
  notes: Note[];
  debts: { name: string; me: number; yo: number }[];
  supports: string[];
  pila: { month: string; total: number }[];
  evidence: number;
}
const stateOf = async (s: MemoryStore): Promise<State> => ({
  txs: structuredClone(s.data.wallet!.txs),
  items: structuredClone(s.data.daily?.items ?? []),
  notes: structuredClone(s.data.notes),
  debts: (await s.walletLoans(ME)).map((l) => ({ name: l.name, me: l.owedToMe, yo: l.iOwe })),
  supports: s.data.supports.filter((x) => x.userId === ME).map((x) => x.code),
  pila: s.data.socialSecurity
    .filter((x) => x.userId === ME)
    .map((x) => ({ month: x.contributionMonth, total: x.total })),
  evidence: s.data.evidences.length,
});
/** The cases of text have no voice. */
const NO_VOICE: Tools = { stt: { transcribe: async () => '' } };

function message(step: Step, last: Outgoing[]): Omit<Inbound, 'id' | 'from' | 'at'> {
  if (typeof step === 'string') return { kind: 'text', text: step };
  if ('voice' in step)
    return { kind: 'audio', media: { data: read(`voz/${step.voice}`), mime: 'audio/ogg; codecs=opus' } };
  if ('press' in step) {
    const options = last.flatMap((o) => (o.type === 'buttons' ? o.buttons : o.type === 'list' ? o.rows : []));
    const found = options.find((b) => step.press.test(b.title));
    if (!found) throw new Error(`no apareció el botón ${step.press.source}`);
    return { kind: 'reply', replyId: found.id, text: found.title };
  }
  const text = step.caption ? { text: step.caption } : {};
  if ('photo' in step)
    return { kind: 'image', media: { data: read(`fotos/${step.photo}.jpg`), mime: 'image/jpeg' }, ...text };
  const mime = MIME[step.doc.split('.').pop()!]!;
  return {
    kind: 'document',
    media: { data: read(`documentos/${step.doc}`), mime, filename: step.as ?? step.doc },
    ...text,
  };
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const FAILED =
  /no pude (entender|leer|procesar)|ocurrió un (error|problema)|tuve un problema|algo salió mal|inténtalo de nuevo/i;
const BROKEN = /undefined|\bNaN\b|\[object/;

async function check(store: MemoryStore, before: State, want: Want, replies: string[]): Promise<string[]> {
  const bad: string[] = [];
  const all = replies.join('\n');
  const after = await stateOf(store);
  const names = await store.walletNames(ME);
  const name = (id?: string | null): string => (id ? (names.get(id) ?? '?') : '—');

  const added = after.txs.filter((t) => !t.deletedAt && !before.txs.some((b) => b.id === t.id));
  const fresh = want.imported ? added.filter((t) => t.source !== 'statement') : added;
  for (const kind of want.imported ? (['expense', 'income'] as const) : []) {
    const list = added.filter((t) => t.source === 'statement' && t.kind === kind);
    const got = [list.length, list.reduce((a, t) => a + t.amount, 0)];
    if (!same(got, want.imported![kind]))
      bad.push(`del extracto, ${kind}: ${got}, no ${want.imported![kind]}`);
  }
  const supports = after.supports.slice(before.supports.length).sort();
  if (!same(supports, [...(want.supports ?? [])].sort()))
    bad.push(`soportes: ${supports.join(', ') || 'ninguno'}, no ${want.supports?.join(', ') ?? 'ninguno'}`);
  const sheets = after.pila.slice(before.pila.length);
  const { month, total } = want.pila ?? { month: '', total: 0 };
  const paid = sheets.reduce((a, x) => a + x.total, 0);
  if (paid !== total || sheets.some((x) => x.month !== month))
    bad.push(`planilla: ${JSON.stringify(sheets)}, no ${month} ${total}`);
  if (want.evidence !== undefined && after.evidence - before.evidence !== want.evidence)
    bad.push(`guardó ${after.evidence - before.evidence} fotos, no ${want.evidence}`);
  const line = (t: WalletTx) =>
    `${t.kind} ${t.amount} ${name(t.accountId)}${t.toAccountId ? `→${name(t.toAccountId)}` : ''} [${name(t.categoryId)}] ${name(t.counterpartyId)} ${t.occurredOn} «${t.description}»`;
  const left = [...fresh];
  for (const w of want.txs ?? []) {
    const i = left.findIndex((t) => t.kind === w.kind && t.amount === w.amount);
    if (i < 0) {
      bad.push(`falta el movimiento ${w.kind} ${w.amount}`);
      continue;
    }
    const [t] = left.splice(i, 1);
    if (w.account && name(t!.accountId) !== w.account)
      bad.push(`cuenta ${name(t!.accountId)}, no ${w.account}`);
    if (w.to && name(t!.toAccountId) !== w.to)
      bad.push(`cuenta de destino ${name(t!.toAccountId)}, no ${w.to}`);
    if (w.category && !w.category.includes(name(t!.categoryId)))
      bad.push(`categoría ${name(t!.categoryId)}, no ${w.category.join(' o ')}`);
    if (w.who && !w.who.test(name(t!.counterpartyId))) bad.push(`persona ${name(t!.counterpartyId)}`);
    if (w.date !== 'any' && (w.date ?? TODAY) !== t!.occurredOn)
      bad.push(`fecha ${t!.occurredOn}, no ${w.date ?? TODAY}`);
  }
  for (const t of left) bad.push(`movimiento de más: ${line(t)}`);

  for (const old of before.txs) {
    const now = after.txs.find((t) => t.id === old.id)!;
    const f = want.fixed?.was === old.id ? want.fixed : null;
    if (!f) {
      if (!same(old, now))
        bad.push(`cambió otro movimiento: ${line(now)}${now.deletedAt ? ' (borrado)' : ''}`);
      continue;
    }
    if (!!f.deleted !== !!now.deletedAt) bad.push(f.deleted ? 'no lo borró' : 'lo borró');
    if (f.amount && now.amount !== f.amount) bad.push(`valor ${now.amount}, no ${f.amount}`);
    if (f.account && name(now.accountId) !== f.account)
      bad.push(`cuenta ${name(now.accountId)}, no ${f.account}`);
    if (f.category && !f.category.includes(name(now.categoryId)))
      bad.push(`categoría ${name(now.categoryId)}`);
  }

  const debtsNow = after.debts.filter((d) => !before.debts.some((b) => same(b, d)));
  for (const b of before.debts)
    if (!after.debts.some((d) => d.name === b.name)) debtsNow.push({ name: b.name, me: 0, yo: 0 });
  for (const [who, side, amount] of want.debts ?? []) {
    const i = debtsNow.findIndex((d) => who.test(d.name));
    if (i < 0) bad.push(`no cambió la deuda de ${who.source}`);
    else {
      const [d] = debtsNow.splice(i, 1);
      if (d![side] !== amount || d![side === 'me' ? 'yo' : 'me'] !== 0)
        bad.push(`deuda de ${d!.name}: me debe ${d!.me}, le debo ${d!.yo}; se esperaba ${side} ${amount}`);
    }
  }
  if (debtsNow.length)
    bad.push(`cambió otra deuda: ${debtsNow.map((d) => `${d.name} ${d.me}/${d.yo}`).join(', ')}`);

  const newItems = after.items.filter((i) => i.status === 'open' && !before.items.some((b) => b.id === i.id));
  for (const w of want.items ?? []) {
    const i = newItems.findIndex((x) => w.title.test(x.title));
    if (i < 0) {
      bad.push(`falta en la agenda ${w.title.source}`);
      continue;
    }
    const [x] = newItems.splice(i, 1);
    if (w.kind && x!.kind !== w.kind) bad.push(`quedó como ${x!.kind}, no ${w.kind}`);
    if (w.date !== undefined && x!.onDate !== w.date) bad.push(`día ${x!.onDate}, no ${w.date}`);
    if (w.time !== undefined && (x!.atTime?.slice(0, 5) ?? null) !== w.time)
      bad.push(`hora ${x!.atTime}, no ${w.time}`);
    if (w.repeat && !w.repeat.test(x!.repeat ?? ''))
      bad.push(`repetición ${x!.repeat}, no ${w.repeat.source}`);
    if (w.list && !w.list.test(x!.list ?? '')) bad.push(`lista ${x!.list}`);
    if (w.place && !w.place.test(x!.place ?? '')) bad.push(`lugar ${x!.place}`);
  }
  for (const x of newItems) bad.push(`en la agenda de más: ${x.kind} «${x.title}» ${x.onDate} ${x.atTime}`);
  for (const b of before.items) {
    const now = after.items.find((x) => x.id === b.id);
    const w = want.changed?.find((c) => c.title.test(b.title));
    if (!w) {
      if (!same(b, now)) bad.push(`cambió otra cosa de la agenda: «${b.title}» ${now?.status}`);
    } else if (!now) bad.push(`desapareció «${b.title}»`);
    else {
      if (w.status && now.status !== w.status) bad.push(`«${b.title}» quedó ${now.status}, no ${w.status}`);
      if (w.date && now.onDate !== w.date) bad.push(`«${b.title}» quedó el ${now.onDate}, no ${w.date}`);
      if (w.time && now.atTime?.slice(0, 5) !== w.time) bad.push(`«${b.title}» quedó a las ${now.atTime}`);
    }
  }

  const notes = after.notes.filter((n) => !before.notes.some((b) => b.id === n.id));
  if (want.activity) {
    // With two contracts Pascal asks which one before writing it down.
    if (!notes.length && !/contrato|obligaci/i.test(all)) bad.push('no tomó la actividad');
    if (want.activity.date && notes.length && notes[0]!.date !== want.activity.date)
      bad.push(`actividad del ${notes[0]!.date}, no ${want.activity.date}`);
  } else if (notes.length) bad.push(`anotó una actividad: «${notes[0]!.text}»`);

  const w = store.data.wallet!;
  const budgets = (w.budgets ?? []).map((b) => [b.categoryId ? name(b.categoryId) : null, b.amount]);
  if (want.budget) {
    if (!budgets.some((b) => same(b, want.budget))) bad.push(`topes: ${JSON.stringify(budgets)}`);
  } else if (!same(budgets, [['Comida', 400_000]])) bad.push(`cambió los topes: ${JSON.stringify(budgets)}`);
  const plans = (w.recurring ?? []).filter((r) => r.active && r.name !== 'Arriendo');
  if (want.recurring) {
    const r = (w.recurring ?? []).find((x) => x.active && want.recurring!.name.test(x.name));
    if (!r) bad.push('no guardó el pago fijo');
    else {
      if (r.amount !== want.recurring.amount)
        bad.push(`pago fijo de ${r.amount}, no ${want.recurring.amount}`);
      if (want.recurring.day && r.dueDay !== want.recurring.day) bad.push(`pago fijo el día ${r.dueDay}`);
    }
  } else if (plans.length) bad.push(`creó un pago fijo: ${plans[0]!.name}`);
  const goals = await store.listWalletGoals(ME);
  if (want.goal) {
    const g = goals.find((x) => want.goal!.name.test(x.name));
    if (!g) bad.push('no guardó la meta');
    else {
      if (want.goal.target && g.target !== want.goal.target) bad.push(`meta de ${g.target}`);
      if (want.goal.saved !== undefined && g.saved !== want.goal.saved)
        bad.push(`ahorrado ${g.saved}, no ${want.goal.saved}`);
    }
  } else if (goals.length !== 1 || goals[0]!.saved || goals[0]!.target !== 3_000_000)
    bad.push('cambió las metas');
  if (want.account && !w.accounts.some((a) => want.account!.test(a.name)))
    bad.push(`no quedó la cuenta ${want.account.source}`);

  const flow = store.data.conversations.find((x) => x.userId === ME)?.flow ?? '';
  if (want.flow && !want.flow.test(flow)) bad.push(`quedó en «${flow}», no ${want.flow.source}`);
  for (const r of want.reply ?? []) if (!r.test(all)) bad.push(`la respuesta no dice ${r.source}`);
  if (want.not?.test(all)) bad.push(`la respuesta dice ${want.not.source}`);
  if (!all.trim() && !want.quiet) bad.push('no respondió');
  if (FAILED.test(all) || BROKEN.test(all)) bad.push('respondió con un error');
  if (!bad.length) return bad;
  // It asked, and recorded nothing: right for an ambiguous message.
  if (want.orAsk?.test(all) && !fresh.length && !notes.length && same(before.items, after.items)) return [];
  return bad;
}

export async function runCase(
  ai: AI,
  c: Case,
  id: string,
  confidenceThreshold = 0.8,
  tools: Tools = NO_VOICE,
): Promise<Result> {
  const calls: Result['ai'] = [];
  const traced = new Proxy(ai, {
    get(target, key) {
      const f = (target as unknown as Record<string | symbol, unknown>)[key];
      if (typeof f !== 'function') return f;
      return (...args: unknown[]) => {
        const out = (f as (...a: unknown[]) => unknown).apply(target, args);
        if (!(out instanceof Promise)) return out;
        return out.then(
          (answer) => {
            calls.push({ call: String(key), answer });
            return answer;
          },
          (e: unknown) => {
            calls.push({ call: String(key), answer: `ERROR ${String(e)}` });
            throw e;
          },
        );
      };
    },
  });
  const store = new MemoryStore(demoData());
  const clock = new FixedClock(TODAY);
  await seed(store);
  let seq = 0;
  const file = (filename: string) => ({ filename, mime: 'x', data: Buffer.from('x') });
  const warnings: string[] = [];
  const bot = new Orchestrator({
    store,
    ai: traced,
    ...tools,
    clock,
    generator: { generate: async () => [{ ...file('INFORME.docx'), group: 'docx' as const }] },
    newId: () => `eval-${++seq}`,
    confidenceThreshold,
    walletFile: async (_x, format) => file(`Movimientos.${format}`),
    notify: async () => undefined,
    warn: (event, data) => warnings.push(`${event}: ${data.error ?? ''}`.slice(0, 300)),
  });
  const send = (m: Omit<Inbound, 'id' | 'from' | 'at'>) =>
    bot.handle({ id: `wamid-${++seq}`, from: DEMO_PHONES.maria, at: clock.now(), ...m });
  const started = Date.now();
  const replies: string[] = [];
  const cut: string[] = [];
  let problems: string[];
  try {
    const before = await stateOf(store);
    let last: string[] = [];
    let sent: Outgoing[] = [];
    for (const step of c.say) {
      sent = await send(message(step, sent));
      // WhatsApp cuts the text of a message with buttons.
      for (const o of sent)
        if (o.type !== 'document' && o.text.length > (o.type === 'text' ? 4096 : 1024))
          cut.push(`respuesta cortada: ${o.text.length} letras`);
        else if (o.type === 'document' && !o.data.length) cut.push('documento vacío');
      last = sent.map(show);
      replies.push(last.join('\n———\n'));
    }
    // A note nobody heard is never right, even when Pascal then asks something.
    const unheard =
      replies[0]?.includes('No pude escuchar') && !c.want.reply?.some((r) => r.test(replies[0]!));
    problems = [
      ...(await check(store, before, c.want, last)),
      ...cut,
      ...(unheard ? ['no oyó la nota de voz'] : []),
    ];
  } catch (e) {
    problems = [`se cayó: ${String(e)}`];
  }
  return {
    id,
    service: c.service,
    topic: c.topic,
    say: c.say.map(sayText),
    ...(warnings.length ? { warnings } : {}),
    replies,
    ok: !problems.length,
    problems,
    ai: calls,
    ms: Date.now() - started,
  };
}
