'use server';
import { randomUUID } from 'node:crypto';
import { addDays, firstMonth } from '@cuentasbot/shared';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { todayBogota } from '@/lib/portal';
import {
  balances,
  getTx,
  type Kind,
  listBills,
  listGoals,
  listLoans,
  type WalletSession,
  walletSession,
} from '@/lib/wallet';
import { BLOCKS, type BlockId, parsePrefs, WALLET_PREFS_COOKIE, type WalletPrefs } from '@/lib/wallet-prefs';

/** Wallet dashboard actions (ADR-080). Paths are those of wallet.pascalia.lat (proxy.ts adds /wallet). */
const s = (form: FormData, k: string) => String(form.get(k) ?? '').trim();

function go(path: string, msg?: string, kind: 'ok' | 'error' = 'ok', extra = ''): never {
  if (!msg) redirect(path);
  redirect(`${path}${path.includes('?') ? '&' : '?'}${kind}=${encodeURIComponent(msg)}${extra}`);
}

async function writer(): Promise<WalletSession> {
  const w = await walletSession();
  if (!w.canWrite)
    go('/', 'Tu tiempo de Hey Pascal terminó: puedes ver tus datos, pero no cambiarlos.', 'error');
  return w;
}

/** «$ 1.250.000» → 1250000. Null when there is no amount or it is out of reach. */
function pesos(raw: string, signed = false): number | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits.length > 12) return null;
  return signed && /^\s*[-−]/.test(raw) ? -Number(digits) : Number(digits);
}

async function mine(
  w: WalletSession,
  table: string,
  id: string,
): Promise<{ id: string; kind?: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await w.sb.from(table).select('*').eq('user_id', w.me).eq('id', id).maybeSingle();
  return data;
}

async function personId(w: WalletSession, name: string): Promise<string> {
  const { data, error } = await w.sb.from('wallet_counterparties').select('id, name').eq('user_id', w.me);
  if (error) throw error;
  const found = data.find((p) => p.name.localeCompare(name, 'es', { sensitivity: 'base' }) === 0);
  if (found) return found.id;
  const created = await w.sb
    .from('wallet_counterparties')
    .insert({ user_id: w.me, name })
    .select('id')
    .single();
  if (created.error) throw created.error;
  return created.data.id;
}

const KINDS: Kind[] = [
  'expense',
  'income',
  'transfer',
  'loan_given',
  'loan_received',
  'repayment_in',
  'repayment_out',
];

export async function saveTx(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const back = id
    ? `/movimientos/${encodeURIComponent(id)}`
    : `/movimientos/nuevo?tipo=${encodeURIComponent(s(form, 'kind'))}`;
  if (id && !(await getTx(w, id))) go('/movimientos', 'Ese movimiento ya no está.', 'error');
  const kind = KINDS.find((k) => k === s(form, 'kind'));
  if (!kind) go(back, 'Elige qué quieres anotar.', 'error');
  const amount = pesos(s(form, 'amount'));
  if (!amount) go(back, 'Escribe el valor en pesos, por ejemplo 25.000.', 'error');
  const date = s(form, 'date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || date > todayBogota())
    go(back, 'Elige una fecha de hoy o anterior.', 'error');
  const account = await mine(w, 'wallet_accounts', s(form, 'account'));
  if (!account) go(back, 'Elige la cuenta.', 'error');
  let to: string | null = null;
  let category: string | null = null;
  let who: string | null = null;
  if (kind === 'transfer') {
    to = (await mine(w, 'wallet_accounts', s(form, 'toAccount')))?.id ?? null;
    if (!to || to === account.id) go(back, 'Elige una cuenta distinta a la que recibe la plata.', 'error');
  } else if (kind === 'expense' || kind === 'income') {
    const c = await mine(w, 'wallet_categories', s(form, `category_${kind}`));
    category = c?.kind === kind ? c.id : null;
  } else {
    const name = s(form, 'person').slice(0, 60);
    if (!name) go(back, 'Escribe el nombre de la persona.', 'error');
    who = await personId(w, name);
  }
  const row = {
    kind,
    amount,
    account_id: account.id,
    to_account_id: to,
    category_id: category,
    counterparty_id: who,
    description: s(form, 'description').slice(0, 200),
    occurred_on: date,
    // Only an expense, or the payment of a debt, pays a recurring payment.
    ...(kind === 'expense' || kind === 'repayment_out' ? {} : { recurring_id: null, recurring_due: null }),
  };
  const { error } = id
    ? await w.sb
        .from('wallet_transactions')
        .update({ ...row, updated_at: new Date().toISOString() })
        .eq('user_id', w.me)
        .eq('id', id)
    : await w.sb
        .from('wallet_transactions')
        .insert({ ...row, id: randomUUID(), user_id: w.me, source: 'portal' });
  if (error) go(back, 'No pude guardar el movimiento. Intenta de nuevo.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/movimientos', id ? 'Guardé los cambios.' : 'Movimiento anotado.');
}

export async function deleteTx(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  if (!(await getTx(w, id))) go('/movimientos', 'Ese movimiento ya no está.', 'error');
  const { error } = await w.sb
    .from('wallet_transactions')
    .update({ deleted_at: new Date().toISOString() })
    .eq('user_id', w.me)
    .eq('id', id);
  if (error) go('/movimientos', 'No pude borrar el movimiento. Intenta de nuevo.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/movimientos', 'Movimiento borrado.', 'ok', `&deshacer=${id}`);
}

export async function restoreTx(form: FormData): Promise<void> {
  const w = await writer();
  const { error } = await w.sb
    .from('wallet_transactions')
    .update({ deleted_at: null })
    .eq('user_id', w.me)
    .eq('id', s(form, 'id'));
  if (error) go('/movimientos', 'No pude recuperar el movimiento.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/movimientos', 'El movimiento está de vuelta.');
}

const ACCOUNT_KINDS = ['cash', 'bank', 'wallet', 'credit_card', 'pocket'];
const duplicate = (e: { code?: string }) => e.code === '23505';

export async function saveAccount(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const name = s(form, 'name').slice(0, 60);
  const kind = ACCOUNT_KINDS.find((k) => k === s(form, 'kind'));
  if (!name || !kind) go('/cuentas', 'Escribe el nombre de la cuenta y elige el tipo.', 'error');
  const real = s(form, 'balance');
  const wanted = real ? pesos(real, true) : null;
  if (real && wanted === null) go('/cuentas', 'Escribe el saldo en pesos, por ejemplo 350.000.', 'error');
  let error: { code?: string } | null;
  if (id) {
    const current = (await mine(w, 'wallet_accounts', id)) as { id: string; opening_balance?: number } | null;
    if (!current) go('/cuentas', 'No encontré esa cuenta.', 'error');
    const patch: Record<string, unknown> = { name, kind };
    // «Saldo real»: the opening balance absorbs the difference, without inventing a movement.
    const now = (await balances(w)).get(id);
    if (wanted !== null && now !== undefined)
      patch.opening_balance = Number(current.opening_balance ?? 0) + wanted - now;
    ({ error } = await w.sb.from('wallet_accounts').update(patch).eq('user_id', w.me).eq('id', id));
  } else
    ({ error } = await w.sb
      .from('wallet_accounts')
      .insert({ user_id: w.me, name, kind, opening_balance: wanted ?? 0 }));
  if (error)
    go(
      '/cuentas',
      duplicate(error) ? `Ya tienes una cuenta «${name}».` : 'No pude guardar la cuenta.',
      'error',
    );
  revalidatePath('/wallet', 'layout');
  go('/cuentas', id ? `Guardé la cuenta ${name}.` : `Creé la cuenta ${name}.`);
}

export async function accountState(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const account = (await mine(w, 'wallet_accounts', id)) as { is_default?: boolean; name?: string } | null;
  if (!account) go('/cuentas', 'No encontré esa cuenta.', 'error');
  const own = () => w.sb.from('wallet_accounts');
  let failed = false;
  if (s(form, 'to') === 'default') {
    // One default at a time (unique index): release the old one first, and put it back if the change fails.
    const old = await own()
      .update({ is_default: false })
      .eq('user_id', w.me)
      .eq('is_default', true)
      .select('id');
    const r = await own().update({ is_default: true, archived: false }).eq('user_id', w.me).eq('id', id);
    failed = Boolean(old.error || r.error);
    if (r.error && old.data?.[0])
      await own().update({ is_default: true }).eq('user_id', w.me).eq('id', old.data[0].id);
  } else {
    const archived = s(form, 'to') === 'archive';
    if (archived && account.is_default) go('/cuentas', 'Elige primero otra cuenta principal.', 'error');
    failed = Boolean((await own().update({ archived }).eq('user_id', w.me).eq('id', id)).error);
  }
  if (failed) go('/cuentas', 'No pude cambiar la cuenta. Intenta de nuevo.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/cuentas', 'Listo, guardé el cambio.');
}

export async function saveCategory(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const path = '/ajustes';
  const name = s(form, 'name').slice(0, 40);
  // One emoji or symbol (an emoji can be several code points).
  const icon =
    [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(s(form, 'icon'))][0]?.segment || '•';
  const archive = s(form, 'archive');
  if (!archive && !name) go(path, 'Escribe el nombre de la categoría.', 'error');
  const table = w.sb.from('wallet_categories');
  const { error } = id
    ? await table
        .update(archive ? { archived: archive === '1' } : { name, icon })
        .eq('user_id', w.me)
        .eq('id', id)
    : await table.insert({
        user_id: w.me,
        name,
        icon,
        kind: s(form, 'kind') === 'income' ? 'income' : 'expense',
      });
  if (error)
    go(
      path,
      duplicate(error) ? `Ya tienes la categoría «${name}».` : 'No pude guardar la categoría.',
      'error',
    );
  revalidatePath('/wallet', 'layout');
  redirect(`/ajustes?ok=${encodeURIComponent('Guardé tus categorías.')}#categorias`);
}

export async function deleteRule(form: FormData): Promise<void> {
  const w = await writer();
  const { error } = await w.sb
    .from('wallet_category_rules')
    .delete()
    .eq('user_id', w.me)
    .eq('id', s(form, 'id'));
  if (error) go('/ajustes', 'No pude borrar la regla.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/ajustes', 'Olvidé esa regla.');
}

async function storePrefs(change: (p: WalletPrefs) => unknown): Promise<void> {
  const store = await cookies();
  const next = parsePrefs(JSON.stringify(change(parsePrefs(store.get(WALLET_PREFS_COOKIE)?.value))));
  store.set(WALLET_PREFS_COOKIE, JSON.stringify(next), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath('/wallet', 'layout');
}

/** The day the month starts counts for Pascal in the chat too, so it is kept with the person's data. */
export async function saveStartDay(form: FormData): Promise<void> {
  const w = await writer();
  const day = Number(s(form, 'startDay'));
  if (!Number.isInteger(day) || day < 1 || day > 28) go('/ajustes', 'Elige un día del 1 al 28.', 'error');
  const { error } = await w.sb.from('wallet_settings').upsert({ user_id: w.me, start_day: day });
  if (error) go('/ajustes', 'No pude guardar el día. Intenta de nuevo.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/ajustes', day === 1 ? 'Tu mes es el del calendario.' : `Tu mes empieza el día ${day}.`);
}

/** Summaries by WhatsApp (ADR-090). */
export async function saveReports(form: FormData): Promise<void> {
  const w = await writer();
  const { error } = await w.sb.from('wallet_settings').upsert({
    user_id: w.me,
    weekly_report: form.get('week') === 'on',
    monthly_report: form.get('month') === 'on',
  });
  if (error) go('/ajustes', 'No pude guardar tus resúmenes. Intenta de nuevo.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/ajustes', 'Guardé qué resúmenes te envía Pascal.');
}

export async function saveLook(form: FormData): Promise<void> {
  await storePrefs((p) => ({
    ...p,
    theme: s(form, 'theme'),
    accent: s(form, 'accent'),
    compact: form.get('compact') === 'on',
  }));
  go('/ajustes', 'Guardé cómo quieres ver tu Wallet.');
}

export async function changeBlock(form: FormData): Promise<void> {
  const id = s(form, 'block') as BlockId;
  const to = s(form, 'to');
  if (Object.hasOwn(BLOCKS, id))
    await storePrefs((p) => {
      if (to === 'toggle')
        return { ...p, hidden: p.hidden.includes(id) ? p.hidden.filter((x) => x !== id) : [...p.hidden, id] };
      const order = [...p.order];
      const i = order.indexOf(id);
      const j = to === 'up' ? i - 1 : i + 1;
      if (j >= 0 && j < order.length) [order[i], order[j]] = [order[j]!, order[i]!];
      return { ...p, order };
    });
  redirect('/ajustes#resumen');
}

export async function saveBudget(form: FormData): Promise<void> {
  const w = await writer();
  const amount = pesos(s(form, 'amount'));
  if (!amount) go('/plan', 'Escribe el tope en pesos, por ejemplo 400.000.', 'error');
  const wanted = s(form, 'category');
  let category: string | null = null;
  if (wanted !== 'todo') {
    const c = await mine(w, 'wallet_categories', wanted);
    if (c?.kind !== 'expense') go('/plan', 'Elige para qué es el tope.', 'error');
    category = c.id;
  }
  const { error } = await w.sb
    .from('wallet_budgets')
    .upsert({ user_id: w.me, category_id: category, amount }, { onConflict: 'user_id,category_id' });
  if (error) go('/plan', 'No pude guardar el tope. Intenta de nuevo.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/plan', 'Guardé el tope. Pascal te avisa en el 80 %.');
}

export async function deleteBudget(form: FormData): Promise<void> {
  const w = await writer();
  const { error } = await w.sb.from('wallet_budgets').delete().eq('user_id', w.me).eq('id', s(form, 'id'));
  if (error) go('/plan', 'No pude quitar el tope.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/plan', 'Quité el tope.');
}

export async function saveBill(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const name = s(form, 'name').slice(0, 60);
  const next = s(form, 'next');
  if (!name) go('/plan', 'Escribe el nombre del pago.', 'error');
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(next) || Number.isNaN(Date.parse(next)))
    go('/plan', 'Elige la fecha del próximo pago.', 'error');
  const raw = s(form, 'amount');
  const amount = raw ? pesos(raw) : null;
  if (raw && !amount) go('/plan', 'Escribe el valor en pesos, o déjalo vacío si cambia.', 'error');
  const every = Number(s(form, 'every'));
  const remind = s(form, 'remind');
  const category = await mine(w, 'wallet_categories', s(form, 'category'));
  const account = await mine(w, 'wallet_accounts', s(form, 'account'));
  const row: Record<string, unknown> = {
    name,
    amount,
    category_id: category?.kind === 'expense' ? category.id : null,
    account_id: account?.id ?? null,
    every_months: [1, 2, 3, 6, 12].includes(every) ? every : 1,
    remind_days: ['0', '1', '3', '7'].includes(remind) ? Number(remind) : null,
  };
  const current = id ? (await listBills(w)).find((b) => b.id === id) : undefined;
  if (id && !current) go('/plan', 'Ese pago fijo ya no está.', 'error');
  // Only a new date moves the calendar: «el 31» must not turn into 28 after saving in February.
  if (current?.nextDue !== next)
    Object.assign(row, {
      starts_on: `${next.slice(0, 8)}01`,
      due_day: Number(next.slice(8, 10)),
      reminded_due: null,
    });
  const { error } = id
    ? await w.sb.from('wallet_recurring').update(row).eq('user_id', w.me).eq('id', id)
    : await w.sb.from('wallet_recurring').insert({ ...row, user_id: w.me });
  if (error)
    go(
      '/plan',
      duplicate(error) ? `Ya tienes un pago fijo «${name}».` : 'No pude guardar el pago fijo.',
      'error',
    );
  revalidatePath('/wallet', 'layout');
  go('/plan', `Guardé el pago fijo ${name}.`);
}

/** «Ya lo pagué», «Este no» and «Quitar», always for the due date the person saw. */
export async function billState(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const due = s(form, 'due');
  const bill = (await listBills(w)).find((b) => b.id === id);
  if (!bill) go('/plan', 'Ese pago fijo ya no está.', 'error');
  const to = s(form, 'to');
  if (to === 'stop') {
    const { error } = await w.sb
      .from('wallet_recurring')
      .update({ active: false })
      .eq('user_id', w.me)
      .eq('id', id);
    if (error) go('/plan', 'No pude quitar el pago fijo.', 'error');
    revalidatePath('/wallet', 'layout');
    go('/plan', `Quité ${bill.name}. Lo que ya pagaste sigue anotado.`);
  }
  if (bill.nextDue !== due) go('/plan', `${bill.name} ya estaba al día.`);
  if (to === 'skip') {
    const { data, error } = await w.sb.rpc('wallet_skip', { p_user: w.me, p_id: id, p_due: due });
    if (error || !data) go('/plan', 'No pude saltarlo. Intenta de nuevo.', 'error');
    revalidatePath('/wallet', 'layout');
    go('/plan', `Listo, este pago de ${bill.name} no cuenta.`);
  }
  const amount = pesos(s(form, 'amount'));
  if (!amount) go('/plan', `Escribe cuánto pagaste de ${bill.name}.`, 'error');
  const account = await mine(w, 'wallet_accounts', s(form, 'account'));
  if (!account) go('/plan', 'Elige de qué cuenta salió.', 'error');
  const { error } = await w.sb.from('wallet_transactions').insert({
    id: randomUUID(),
    user_id: w.me,
    kind: bill.counterpartyId ? 'repayment_out' : 'expense',
    amount,
    account_id: account.id,
    category_id: bill.counterpartyId ? null : bill.categoryId,
    counterparty_id: bill.counterpartyId,
    description: bill.name,
    occurred_on: todayBogota(),
    source: 'portal',
    recurring_id: id,
    recurring_due: due,
  });
  if (error)
    go(
      '/plan',
      duplicate(error) ? `${bill.name} ya estaba pagado.` : 'No pude anotar el pago.',
      duplicate(error) ? 'ok' : 'error',
    );
  revalidatePath('/wallet', 'layout');
  go('/plan', `Anoté el pago de ${bill.name}.`);
}

/** A debt as it is today, without moving money (ADR-093). The difference with what was there is what is saved. */
export async function saveDebt(form: FormData): Promise<void> {
  const w = await writer();
  const mineToPay = s(form, 'side') !== 'owed_to_me';
  const name = s(form, 'person').replace(/\s+/g, ' ').slice(0, 60);
  const amount = pesos(s(form, 'amount'));
  if (!name) go('/prestamos', 'Escribe a quién le debes o quién te debe.', 'error');
  if (amount === null) go('/prestamos', 'Escribe cuánto se debe hoy, por ejemplo 500.000.', 'error');
  const payment = pesos(s(form, 'payment')) || null;
  const day = Number(s(form, 'day'));
  const dueDay = mineToPay && Number.isInteger(day) && day >= 1 && day <= 31 ? day : null;
  if (mineToPay && payment && !dueDay) go('/prestamos', 'Escribe qué día del mes pagas la cuota.', 'error');
  const who = await personId(w, name);
  const loan = (await listLoans(w)).find((l) => l.id === who);
  const change = amount - ((mineToPay ? loan?.iOwe : loan?.owedToMe) ?? 0);
  if (change) {
    const { error } = await w.sb.from('wallet_debts').insert({
      id: randomUUID(),
      user_id: w.me,
      counterparty_id: who,
      side: mineToPay ? 'i_owe' : 'owed_to_me',
      amount: change,
      on_date: todayBogota(),
    });
    if (error) go('/prestamos', 'No pude guardar la deuda. Intenta de nuevo.', 'error');
  }
  if (dueDay && amount > 0) {
    const old = await w.sb
      .from('wallet_recurring')
      .select('id, due_day')
      .eq('user_id', w.me)
      .eq('active', true)
      .eq('counterparty_id', who)
      .limit(1)
      .maybeSingle();
    const row = {
      amount: payment,
      // The same day keeps the calendar and what is already paid.
      ...(old.data?.due_day === dueDay
        ? {}
        : { starts_on: firstMonth(todayBogota(), dueDay), due_day: dueDay, reminded_due: null }),
    };
    const { error } = old.data
      ? await w.sb.from('wallet_recurring').update(row).eq('user_id', w.me).eq('id', old.data.id)
      : await w.sb
          .from('wallet_recurring')
          .insert({ ...row, name: `Cuota ${name}`.slice(0, 60), user_id: w.me, counterparty_id: who });
    if (old.error || error) {
      revalidatePath('/wallet', 'layout');
      go('/prestamos', 'Guardé la deuda, pero no la cuota. Intenta de nuevo.', 'error');
    }
  }
  revalidatePath('/wallet', 'layout');
  go('/prestamos', amount ? `Guardé la deuda con ${name}.` : `Quedaste a paz y salvo con ${name}.`);
}

export async function saveGoal(form: FormData): Promise<void> {
  const w = await writer();
  const id = s(form, 'id');
  const name = s(form, 'name').slice(0, 60);
  const target = pesos(s(form, 'amount'));
  const date = s(form, 'date');
  if (!name) go('/plan', 'Escribe para qué es la meta.', 'error');
  if (!target) go('/plan', 'Escribe cuánto quieres reunir.', 'error');
  if (date && (!/^20\d{2}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))))
    go('/plan', 'Revisa la fecha de la meta.', 'error');
  const day = Number(s(form, 'remind'));
  const remind = Number.isInteger(day) && day >= 1 && day <= 31 ? day : null;
  const row: Record<string, unknown> = { name, target, target_date: date || null, remind_day: remind };
  // A day already past this month waits for the next one (wallet_claim_goal_reminders).
  if (!id || (await listGoals(w)).find((g) => g.id === id)?.remindDay !== remind)
    row.reminded_on = addDays(todayBogota(), -1);
  const { error } = id
    ? await w.sb.from('wallet_goals').update(row).eq('user_id', w.me).eq('id', id)
    : await w.sb.from('wallet_goals').insert({ ...row, user_id: w.me });
  if (error)
    go('/plan', duplicate(error) ? `Ya tienes una meta «${name}».` : 'No pude guardar la meta.', 'error');
  revalidatePath('/wallet', 'layout');
  go('/plan', `Guardé la meta ${name}.`);
}

/** «Apartar», «Sacar» and «Terminar». */
export async function goalMove(form: FormData): Promise<void> {
  const w = await writer();
  const goal = (await listGoals(w)).find((g) => g.id === s(form, 'id'));
  if (!goal) go('/plan', 'Esa meta ya no está.', 'error');
  const to = s(form, 'to');
  if (to === 'end') {
    const { error } = await w.sb
      .from('wallet_goals')
      .update({ active: false })
      .eq('user_id', w.me)
      .eq('id', goal.id);
    if (error) go('/plan', 'No pude terminar la meta.', 'error');
    revalidatePath('/wallet', 'layout');
    go('/plan', `Terminé la meta ${goal.name}. Lo que tenías apartado vuelve a estar libre.`);
  }
  const amount = pesos(s(form, 'amount'));
  if (!amount) go('/plan', 'Escribe cuánto, en pesos.', 'error');
  const { data, error } = await w.sb.rpc('wallet_goal_move', {
    p_user: w.me,
    p_goal: goal.id,
    p_id: randomUUID(),
    p_amount: to === 'out' ? -amount : amount,
  });
  if (error) go('/plan', 'No pude guardarlo. Intenta de nuevo.', 'error');
  if (data === null) go('/plan', `En ${goal.name} no tienes tanto apartado.`, 'error');
  revalidatePath('/wallet', 'layout');
  go(
    '/plan',
    to === 'out'
      ? `Sacaste plata de ${goal.name}.`
      : Number(data) >= goal.target
        ? `¡Cumpliste la meta ${goal.name}!`
        : `Apartaste plata para ${goal.name}.`,
  );
}

export async function deleteReceipt(form: FormData): Promise<void> {
  const w = await writer();
  const tx = s(form, 'tx');
  if (!(await getTx(w, tx))) go('/movimientos', 'Ese movimiento ya no está.', 'error');
  const back = `/movimientos/${encodeURIComponent(tx)}`;
  const { data } = await w.sb
    .from('wallet_receipts')
    .select('id, file_path')
    .eq('user_id', w.me)
    .eq('tx_id', tx)
    .maybeSingle();
  if (data) {
    // The file first: without its row nobody could find it to delete it.
    const file = await w.sb.storage.from('receipts').remove([data.file_path]);
    if (file.error) go(back, 'No pude quitar el recibo. Intenta de nuevo.', 'error');
    const { error } = await w.sb.from('wallet_receipts').delete().eq('user_id', w.me).eq('id', data.id);
    if (error) go(back, 'No pude quitar el recibo. Intenta de nuevo.', 'error');
  }
  revalidatePath('/wallet', 'layout');
  go(back, 'Quité el recibo. El movimiento sigue anotado.');
}
