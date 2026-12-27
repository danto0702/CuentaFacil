import { walletFile } from '@cuentasbot/docgen';
import { listAccounts, listCategories, listPeople, listTx, periodNav, walletSession } from '@/lib/wallet';
import { filterTx, readFilters } from '../filter';

export const runtime = 'nodejs';

/** The person's movements as Excel or PDF (ADR-091): a period (`m`) or a calendar year (`y`), with the filters. */
export async function GET(req: Request) {
  // Redirects to sign in without a session.
  const w = await walletSession();
  if (w.status === 'none') return new Response('No tienes Pascal Wallet', { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { period } = periodNav(sp.m, w.startDay);
  const [from, to] = /^20\d{2}$/.test(sp.y ?? '')
    ? [`${sp.y}-01-01`, `${sp.y}-12-31`]
    : [period.from, period.to];
  const [all, accounts, categories, people] = await Promise.all([
    listTx(w, from, to),
    listAccounts(w),
    listCategories(w),
    listPeople(w),
  ]);
  const name = (list: { id: string; name: string }[], id: string | null) =>
    list.find((x) => x.id === id)?.name ?? null;
  const txs = filterTx(all, readFilters(sp), { accounts, categories, people }).reverse();
  const file = await walletFile(
    {
      owner: w.name,
      from,
      to,
      rows: txs.map((t) => ({
        date: t.date,
        kind: t.kind,
        description: t.description,
        category: name(categories, t.categoryId),
        person: name(people, t.counterpartyId),
        account: name(accounts, t.accountId) ?? '',
        toAccount: name(accounts, t.toAccountId),
        amount: t.amount,
      })),
    },
    sp.f === 'pdf' ? 'pdf' : 'xlsx',
  );
  return new Response(new Uint8Array(file.data), {
    headers: {
      'content-type': file.mime,
      'content-disposition': `attachment; filename="${file.filename}"`,
      'cache-control': 'private, no-store',
    },
  });
}
