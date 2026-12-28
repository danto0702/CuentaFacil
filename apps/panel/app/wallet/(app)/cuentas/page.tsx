import { type Account, balances, listAccounts, money, walletSession } from '@/lib/wallet';
import { accountState, saveAccount } from '../../actions';
import { Flash, type Search } from '../../parts';
import { Pesos, Submit } from '../../ui';

export const metadata = { title: 'Cuentas' };

const KIND: Record<Account['kind'], string> = {
  cash: 'Efectivo',
  bank: 'Banco',
  wallet: 'Billetera digital',
  credit_card: 'Tarjeta de crédito',
  pocket: 'Bolsillo',
};

function Fields({ a, balance }: { a?: Account; balance?: number }) {
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <label>
        Nombre
        <input name="name" defaultValue={a?.name} maxLength={60} required placeholder="Nequi" />
      </label>
      <label>
        Tipo
        <select name="kind" defaultValue={a?.kind ?? 'bank'}>
          {Object.entries(KIND).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Pesos
        label={a ? 'Saldo real hoy' : '¿Cuánto tienes ahí hoy?'}
        hint={
          a
            ? 'Si no cuadra con tu banco, corrígelo aquí.'
            : 'Si es una deuda, escribe el signo menos: -200.000.'
        }
        name="balance"
        value={balance}
        signed
      />
    </>
  );
}

function State({ id, to, children }: { id: string; to: string; children: string }) {
  return (
    <form action={accountState}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      <Submit className="wl-link">{children}</Submit>
    </form>
  );
}

export default async function AccountsPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const [accounts, bal] = await Promise.all([listAccounts(w), balances(w)]);
  const open = accounts.filter((a) => !a.archived);
  const away = accounts.filter((a) => a.archived);
  return (
    <div className="wl-column">
      <h1>Cuentas</h1>
      <Flash search={searchParams} />
      <p className="wl-narrowonly">
        <a href="/prestamos">Ver mis deudas y préstamos</a>
      </p>
      <ul className="wl-accounts">
        {open.map((a) => {
          const b = bal.get(a.id) ?? 0;
          return (
            <li key={`${a.id}${b}${a.name}`}>
              <div className="head">
                <span>
                  <strong>{a.name}</strong>
                  <small>
                    {KIND[a.kind]}
                    {a.isDefault && ' · Principal'}
                  </small>
                </span>
                <b className={b < 0 ? 'neg' : ''}>{money(b)}</b>
              </div>
              {w.canWrite && (
                <details>
                  <summary>Editar</summary>
                  <form action={saveAccount} className="wl-form">
                    <Fields a={a} balance={b} />
                    <Submit>Guardar cuenta</Submit>
                  </form>
                  {!a.isDefault && (
                    <div className="wl-inline">
                      <State id={a.id} to="default">
                        Usar como principal
                      </State>
                      <State id={a.id} to="archive">
                        Archivar
                      </State>
                    </div>
                  )}
                </details>
              )}
            </li>
          );
        })}
      </ul>
      <p className="wl-mute">Lo que no digas de qué cuenta salió, Pascal lo pone en la principal.</p>
      {w.canWrite && (
        <section className="wl-block">
          <h2>Agregar una cuenta</h2>
          <form action={saveAccount} className="wl-form" key={accounts.length}>
            <Fields />
            <Submit>Crear cuenta</Submit>
          </form>
        </section>
      )}
      {away.length > 0 && (
        <section className="wl-block">
          <h2>Archivadas</h2>
          <ul className="wl-rows">
            {away.map((a) => (
              <li key={a.id}>
                <span>{a.name}</span>
                {w.canWrite && (
                  <State id={a.id} to="restore">
                    Volver a usar
                  </State>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
