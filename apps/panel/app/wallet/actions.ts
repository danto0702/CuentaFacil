'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { todayBogota } from '@/lib/portal';
import { balances, getTx, type Kind, type WalletSession, walletSession } from '@/lib/wallet';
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
  const name = s(form, 'name').slice(0, 40);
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

export async function saveLook(form: FormData): Promise<void> {
  await storePrefs((p) => ({
    ...p,
    theme: s(form, 'theme'),
    accent: s(form, 'accent'),
    compact: form.get('compact') === 'on',
    startDay: Number(s(form, 'startDay')),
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
