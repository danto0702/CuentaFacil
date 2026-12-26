import { listLoans, money, walletSession } from '@/lib/wallet';
import { Empty, Flash, type Search, shortDay } from '../../parts';

export const metadata = { title: 'Préstamos' };

/** The person sends the reminder themselves, from their own WhatsApp: Pascal never writes to the other person. */
const reminder = (name: string, amount: string) =>
  `https://wa.me/?text=${encodeURIComponent(`Hola ${name} 👋 Te escribo por los ${amount} que te presté. ¿Cuándo me los puedes devolver? Muchas gracias 🙏`)}`;

export default async function LoansPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const loans = await listLoans(w);
  const owed = loans.filter((l) => l.owedToMe > 0).sort((a, b) => b.owedToMe - a.owedToMe);
  const owing = loans.filter((l) => l.iOwe > 0).sort((a, b) => b.iOwe - a.iOwe);
  const settled = loans.filter((l) => l.owedToMe <= 0 && l.iOwe <= 0);
  const add = (kind: string, name: string) =>
    `/movimientos/nuevo?tipo=${kind}&quien=${encodeURIComponent(name)}`;
  return (
    <div className="wl-column">
      <h1>Préstamos</h1>
      <Flash search={searchParams} />
      {!loans.length && (
        <Empty title="Todavía no has anotado préstamos">
          Dile a Pascal «le presté 50 mil a Pedro» o anótalo aquí. Cuando te pague, resta el abono.
        </Empty>
      )}
      {owed.length > 0 && (
        <section className="wl-block">
          <header>
            <h2>Te deben {money(owed.reduce((n, l) => n + l.owedToMe, 0))}</h2>
          </header>
          <ul className="wl-loans">
            {owed.map((l) => (
              <li key={l.id}>
                <div>
                  <strong>{l.name}</strong>
                  <b>{money(l.owedToMe)}</b>
                </div>
                <small>Último movimiento: {shortDay(l.lastOn)}</small>
                <p>
                  <a href={reminder(l.name, money(l.owedToMe))} target="_blank" rel="noopener">
                    Recordarle por WhatsApp
                  </a>
                  {w.canWrite && <a href={add('repayment_in', l.name)}>Anotar un pago</a>}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {owing.length > 0 && (
        <section className="wl-block">
          <header>
            <h2>Debes {money(owing.reduce((n, l) => n + l.iOwe, 0))}</h2>
          </header>
          <ul className="wl-loans">
            {owing.map((l) => (
              <li key={l.id}>
                <div>
                  <strong>{l.name}</strong>
                  <b>{money(l.iOwe)}</b>
                </div>
                <small>Último movimiento: {shortDay(l.lastOn)}</small>
                {w.canWrite && (
                  <p>
                    <a href={add('repayment_out', l.name)}>Anotar un pago</a>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {settled.length > 0 && (
        <p className="wl-mute">A paz y salvo: {settled.map((l) => l.name).join(', ')}.</p>
      )}
      {w.canWrite && (
        <a className="wl-btn" href="/movimientos/nuevo?tipo=loan_given">
          Anotar un préstamo
        </a>
      )}
    </div>
  );
}
