import { todayBogota } from '@/lib/portal';
import { listAccounts, listCategories, listPeople, walletSession } from '@/lib/wallet';
import { saveTx } from '../../../actions';
import { Flash, one, type Search } from '../../../parts';
import { TxForm } from '../../../ui';

export const metadata = { title: 'Anotar' };

export default async function NewTxPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const sp = await searchParams;
  const [accounts, categories, people] = await Promise.all([
    listAccounts(w),
    listCategories(w),
    listPeople(w),
  ]);
  const today = todayBogota();
  return (
    <div className="wl-column">
      <h1>Anotar un movimiento</h1>
      <Flash search={searchParams} />
      {w.canWrite ? (
        <TxForm
          action={saveTx}
          values={{
            kind: one(sp.tipo) ?? 'expense',
            person: one(sp.quien)?.slice(0, 60),
            accountId: accounts.find((a) => a.isDefault)?.id,
            date: today,
          }}
          accounts={accounts.filter((a) => !a.archived)}
          categories={categories.filter((c) => !c.archived)}
          people={people.map((p) => p.name)}
          today={today}
        />
      ) : (
        <p>Renueva Hey Pascal para volver a anotar.</p>
      )}
    </div>
  );
}
