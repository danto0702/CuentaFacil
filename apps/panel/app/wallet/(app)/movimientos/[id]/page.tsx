import { todayBogota } from '@/lib/portal';
import { getTx, listAccounts, listCategories, listPeople, walletSession } from '@/lib/wallet';
import { deleteTx, saveTx } from '../../../actions';
import { Empty, Flash, type Search } from '../../../parts';
import { Submit, TxForm } from '../../../ui';

export const metadata = { title: 'Movimiento' };

const SOURCE: Record<string, string> = {
  voice: 'Se lo contaste a Pascal en una nota de voz.',
  text: 'Se lo escribiste a Pascal en WhatsApp.',
  portal: 'Lo anotaste aquí.',
};

export default async function TxPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Search;
}) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const tx = await getTx(w, (await params).id);
  if (!tx)
    return (
      <>
        <Empty title="Ese movimiento ya no está">
          Puede que lo hayas borrado aquí o con «Deshacer» en WhatsApp.
        </Empty>
        <a href="/movimientos">Ver mis movimientos</a>
      </>
    );
  const [accounts, categories, people] = await Promise.all([
    listAccounts(w),
    listCategories(w),
    listPeople(w),
  ]);
  return (
    <div className="wl-column">
      <h1>Editar movimiento</h1>
      <Flash search={searchParams} />
      <p className="wl-mute">{SOURCE[tx.source]}</p>
      {w.canWrite && (
        <>
          <TxForm
            action={saveTx}
            values={{ ...tx, person: people.find((p) => p.id === tx.counterpartyId)?.name }}
            accounts={accounts.filter((a) => !a.archived || a.id === tx.accountId || a.id === tx.toAccountId)}
            categories={categories.filter((c) => !c.archived || c.id === tx.categoryId)}
            people={people.map((p) => p.name)}
            today={todayBogota()}
          />
          <form action={deleteTx} className="wl-danger">
            <input type="hidden" name="id" value={tx.id} />
            <Submit className="wl-btn bad" pending="Borrando…">
              Borrar movimiento
            </Submit>
          </form>
        </>
      )}
    </div>
  );
}
