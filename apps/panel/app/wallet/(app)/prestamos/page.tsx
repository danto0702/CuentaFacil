import { balances, listAccounts, listBills, listLoans, money, walletSession } from '@/lib/wallet';
import { saveDebt } from '../../actions';
import { Empty, Flash, type Search, shortDay } from '../../parts';
import { Pesos, Submit } from '../../ui';

export const metadata = { title: 'Deudas y préstamos' };

/** The person sends the reminder themselves, from their own WhatsApp: Pascal never writes to the other person. */
const reminder = (name: string, amount: string) =>
  `https://wa.me/?text=${encodeURIComponent(`Hola ${name} 👋 Te escribo por los ${amount} que te presté. ¿Cuándo me los puedes devolver? Muchas gracias 🙏`)}`;

/** What is owed today; nothing enters or leaves an account. */
function DebtForm({
  side,
  person,
  amount,
  payment,
  day,
}: {
  side: 'i_owe' | 'owed_to_me';
  person?: string;
  amount?: number;
  payment?: number | null;
  day?: number;
}) {
  const mine = side === 'i_owe';
  return (
    <form action={saveDebt} className="wl-form">
      <input type="hidden" name="side" value={side} />
      {person ? (
        <input type="hidden" name="person" value={person} />
      ) : (
        <label>
          {mine ? '¿A quién le debes?' : '¿Quién te debe?'}
          <input
            name="person"
            maxLength={60}
            required
            placeholder={mine ? 'Banco de Bogotá' : 'Pedro'}
            autoComplete="off"
          />
        </label>
      )}
      <Pesos
        label={mine ? '¿Cuánto debes hoy?' : '¿Cuánto te debe hoy?'}
        hint="No mueve plata de tus cuentas."
        name="amount"
        value={amount}
        required
      />
      {mine && (
        <>
          <Pesos label="Cuota mensual (opcional)" name="payment" value={payment ?? undefined} />
          <label>
            Día de pago (opcional)
            <input name="day" type="number" min={1} max={31} inputMode="numeric" defaultValue={day} />
            <small>Pascal te avisa por WhatsApp el día antes.</small>
          </label>
        </>
      )}
      <Submit>Guardar</Submit>
    </form>
  );
}

export default async function LoansPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const [loans, bills, accounts, bal] = await Promise.all([
    listLoans(w),
    listBills(w),
    listAccounts(w),
    balances(w),
  ]);
  // What is owed on a card is the balance of its account.
  const cards = accounts
    .filter((a) => a.kind === 'credit_card' && !a.archived && (bal.get(a.id) ?? 0) < 0)
    .map((a) => ({ id: a.id, name: a.name, owed: -(bal.get(a.id) ?? 0) }));
  const owed = loans.filter((l) => l.owedToMe > 0).sort((a, b) => b.owedToMe - a.owedToMe);
  const owing = loans.filter((l) => l.iOwe > 0).sort((a, b) => b.iOwe - a.iOwe);
  const settled = loans.filter((l) => l.owedToMe <= 0 && l.iOwe <= 0);
  const add = (kind: string, name: string) =>
    `/movimientos/nuevo?tipo=${kind}&quien=${encodeURIComponent(name)}`;
  return (
    <div className="wl-column">
      <h1>Deudas y préstamos</h1>
      <Flash search={searchParams} />
      {!loans.length && !cards.length && (
        <Empty title="Todavía no has anotado deudas">
          Dile a Pascal «le debo 500 mil a Juan» o «le presté 50 mil a Pedro», o anótalo aquí. Con cada pago,
          el saldo baja solo.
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
                {w.canWrite && (
                  <details key={l.owedToMe}>
                    <summary>Corregir el saldo</summary>
                    <DebtForm side="owed_to_me" person={l.name} amount={l.owedToMe} />
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(owing.length > 0 || cards.length > 0) && (
        <section className="wl-block">
          <header>
            <h2>
              Debes {money(owing.reduce((n, l) => n + l.iOwe, 0) + cards.reduce((n, c) => n + c.owed, 0))}
            </h2>
          </header>
          <ul className="wl-loans">
            {owing.map((l) => {
              const bill = bills.find((x) => x.counterpartyId === l.id);
              return (
                <li key={l.id}>
                  <div>
                    <strong>{l.name}</strong>
                    <b>{money(l.iOwe)}</b>
                  </div>
                  <small>
                    {bill
                      ? `Cuota${bill.amount ? ` de ${money(bill.amount)}` : ''}: ${shortDay(bill.nextDue)}`
                      : `Último movimiento: ${shortDay(l.lastOn)}`}
                  </small>
                  {w.canWrite && (
                    <>
                      <p>
                        {bill ? (
                          <a href="/plan#pagos">Pagar la cuota</a>
                        ) : (
                          <a href={add('repayment_out', l.name)}>Anotar un pago</a>
                        )}
                      </p>
                      <details key={`${l.iOwe}${bill?.amount}${bill?.nextDue}`}>
                        <summary>Corregir el saldo o la cuota</summary>
                        <DebtForm
                          side="i_owe"
                          person={l.name}
                          amount={l.iOwe}
                          payment={bill?.amount}
                          day={bill?.dueDay}
                        />
                      </details>
                    </>
                  )}
                </li>
              );
            })}
            {cards.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.name}</strong>
                  <b>{money(c.owed)}</b>
                </div>
                <small>Tarjeta de crédito</small>
                <p>
                  <a href="/cuentas">Ver la cuenta</a>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {settled.length > 0 && (
        <p className="wl-mute">A paz y salvo: {settled.map((l) => l.name).join(', ')}.</p>
      )}
      {w.canWrite && (
        <section className="wl-block">
          <details key={`a${owing.length}`}>
            <summary>Anotar una deuda mía</summary>
            <DebtForm side="i_owe" />
          </details>
          <details key={`b${owed.length}`}>
            <summary>Anotar lo que me deben</summary>
            <DebtForm side="owed_to_me" />
          </details>
          <p className="wl-mute">
            ¿La plata entró o salió ahora? <a href="/movimientos/nuevo?tipo=loan_given">Anota el préstamo</a>{' '}
            y también se ajusta el saldo de tu cuenta.
          </p>
        </section>
      )}
    </div>
  );
}
