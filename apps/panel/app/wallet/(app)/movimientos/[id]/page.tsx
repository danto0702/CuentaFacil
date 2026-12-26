import { todayBogota } from '@/lib/portal';
import {
  getReceipt,
  getTx,
  listAccounts,
  listCategories,
  listPeople,
  money,
  walletSession,
} from '@/lib/wallet';
import { deleteReceipt, deleteTx, saveTx } from '../../../actions';
import { Empty, Flash, type Search } from '../../../parts';
import { Submit, TxForm } from '../../../ui';

export const metadata = { title: 'Movimiento' };

const SOURCE: Record<string, string> = {
  voice: 'Se lo contaste a Pascal en una nota de voz.',
  text: 'Se lo escribiste a Pascal en WhatsApp.',
  receipt: 'Pascal lo leyó de un recibo. Revisa que el valor esté bien.',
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
  const [accounts, categories, people, receipt] = await Promise.all([
    listAccounts(w),
    listCategories(w),
    listPeople(w),
    getReceipt(w, tx.id),
  ]);
  return (
    <div className="wl-column">
      <h1>Editar movimiento</h1>
      <Flash search={searchParams} />
      <p className="wl-mute">{SOURCE[tx.source]}</p>
      {receipt && (
        <section className="wl-receipt">
          <h2>Recibo</h2>
          {receipt.url &&
            (receipt.image ? (
              <a href={receipt.url} target="_blank" rel="noopener">
                {/* biome-ignore lint/performance/noImgElement: private link that expires */}
                <img src={receipt.url} alt={`Recibo${receipt.merchant ? ` de ${receipt.merchant}` : ''}`} />
              </a>
            ) : (
              <a href={receipt.url} target="_blank" rel="noopener">
                Abrir la factura
              </a>
            ))}
          <p>
            {[
              receipt.merchant,
              receipt.nit && `NIT ${receipt.nit}`,
              receipt.number && `N.º ${receipt.number}`,
              receipt.vat && `IVA ${money(receipt.vat)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {receipt.cufe && (
            <a
              href={`https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=${encodeURIComponent(receipt.cufe)}`}
              target="_blank"
              rel="noopener"
            >
              Ver la factura en la DIAN
            </a>
          )}
          {w.canWrite && (
            <form action={deleteReceipt}>
              <input type="hidden" name="tx" value={tx.id} />
              <Submit className="wl-link" pending="Quitando…">
                Quitar el recibo
              </Submit>
            </form>
          )}
        </section>
      )}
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
