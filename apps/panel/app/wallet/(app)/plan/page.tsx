import {
  type Account,
  type Bill,
  budgetLines,
  type Category,
  type Goal,
  listAccounts,
  listBills,
  listBudgets,
  listCategories,
  listGoals,
  listTx,
  money,
  periodNav,
  summarize,
  walletSession,
} from '@/lib/wallet';
import { billState, deleteBudget, goalMove, saveBill, saveBudget, saveGoal } from '../../actions';
import { BudgetList, dueLabel, Flash, GoalList, type Search, shortDay } from '../../parts';
import { Pesos, Submit } from '../../ui';

export const metadata = { title: 'Plan' };

const EVERY: [number, string][] = [
  [1, 'Cada mes'],
  [2, 'Cada 2 meses'],
  [3, 'Cada 3 meses'],
  [6, 'Cada 6 meses'],
  [12, 'Cada año'],
];

export default async function PlanPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const nav = periodNav(undefined, w.startDay);
  const [txs, accounts, categories, budgets, bills, goals] = await Promise.all([
    listTx(w, nav.period.from, nav.period.to),
    listAccounts(w),
    listCategories(w),
    listBudgets(w),
    listBills(w),
    listGoals(w),
  ]);
  const lines = budgetLines(budgets, summarize(txs, categories), categories);
  const free = categories.filter(
    (c) => c.kind === 'expense' && !c.archived && !budgets.some((b) => b.categoryId === c.id),
  );
  const total = budgets.some((b) => b.categoryId === null);
  const monthly = bills.reduce((n, b) => n + (b.amount ?? 0) / b.everyMonths, 0);
  const open = accounts.filter((a) => !a.archived);
  return (
    <div className="wl-column">
      <h1>Plan</h1>
      <Flash search={searchParams} />
      <section className="wl-block">
        <header>
          <h2>Topes</h2>
          <span className="wl-mute">{nav.period.label}</span>
        </header>
        {lines.length ? (
          <BudgetList
            lines={lines}
            edit={
              w.canWrite
                ? (b) => (
                    <details>
                      <summary>Cambiar</summary>
                      <form action={saveBudget} className="wl-form">
                        <input type="hidden" name="category" value={b.categoryId ?? 'todo'} />
                        <Pesos label="Tope al mes" name="amount" value={b.amount} required />
                        <Submit>Guardar tope</Submit>
                      </form>
                      <form action={deleteBudget}>
                        <input type="hidden" name="id" value={b.id} />
                        <Submit className="wl-link" pending="Quitando…">
                          Quitar tope
                        </Submit>
                      </form>
                    </details>
                  )
                : undefined
            }
          />
        ) : (
          <p className="wl-mute">
            Decide cuánto quieres gastar al mes y Pascal te avisa cuando vayas en el 80 % y si te pasas.
          </p>
        )}
        {w.canWrite && (free.length > 0 || !total) && (
          <details open={!lines.length}>
            <summary>Poner un tope</summary>
            <form action={saveBudget} className="wl-form" key={budgets.length}>
              <label>
                ¿Para qué?
                <select name="category" defaultValue={free[0]?.id ?? 'todo'}>
                  {!total && <option value="todo">Todos mis gastos</option>}
                  {free.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <Pesos label="Tope al mes" name="amount" required />
              <Submit>Guardar tope</Submit>
            </form>
          </details>
        )}
      </section>

      <section className="wl-block" id="pagos">
        <header>
          <h2>Pagos fijos</h2>
          {monthly > 0 && <span className="wl-mute">{money(Math.round(monthly))} al mes</span>}
        </header>
        {bills.length ? (
          <ul className="wl-loans">
            {bills.map((b) => (
              <li key={`${b.id}${b.nextDue}${b.amount}${b.name}`}>
                <div>
                  <strong>{b.name}</strong>
                  <b>{b.amount ? money(b.amount) : 'Cambia'}</b>
                </div>
                <small className={b.nextDue < nav.today ? 'neg' : ''}>
                  {shortDay(b.nextDue)}, {dueLabel(b.nextDue, nav.today)}
                  {b.everyMonths > 1 && ` · ${EVERY.find(([n]) => n === b.everyMonths)?.[1].toLowerCase()}`}
                </small>
                {w.canWrite && <BillTools b={b} accounts={open} categories={categories} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="wl-mute">
            Arriendo, servicios, cuotas, suscripciones. Pascal te los recuerda por WhatsApp y los marca como
            pagados cuando le digas «pagué el arriendo».
          </p>
        )}
        {w.canWrite && (
          <details open={!bills.length}>
            <summary>Agregar un pago fijo</summary>
            <BillForm key={bills.length} accounts={open} categories={categories} today={nav.today} />
          </details>
        )}
      </section>

      <section className="wl-block" id="metas">
        <header>
          <h2>Metas de ahorro</h2>
          {goals.some((g) => g.saved > 0) && (
            <span className="wl-mute">{money(goals.reduce((n, g) => n + g.saved, 0))} apartados</span>
          )}
        </header>
        {goals.length ? (
          <GoalList
            goals={goals}
            today={nav.today}
            edit={w.canWrite ? (g) => <GoalTools g={g} /> : undefined}
          />
        ) : (
          <p className="wl-mute">
            Un viaje, una moto, el fondo de emergencias. Apartar plata no la saca de tus cuentas: te muestra
            cuánto te queda libre.
          </p>
        )}
        {w.canWrite && (
          <details open={!goals.length}>
            <summary>Crear una meta</summary>
            <GoalForm key={goals.length} payday={w.startDay} />
          </details>
        )}
      </section>
    </div>
  );
}

function GoalTools({ g }: { g: Goal }) {
  const id = <input type="hidden" name="id" value={g.id} />;
  return (
    <div className="wl-tools2 goal">
      <details name={`goal-${g.id}`}>
        <summary>Apartar</summary>
        <form action={goalMove} className="wl-form">
          {id}
          <input type="hidden" name="to" value="in" />
          <Pesos label="¿Cuánto apartas?" name="amount" required />
          <Submit>Apartar</Submit>
        </form>
      </details>
      <details name={`goal-${g.id}`}>
        <summary>Editar</summary>
        {g.saved > 0 && (
          <form action={goalMove} className="wl-form">
            {id}
            <input type="hidden" name="to" value="out" />
            <Pesos label="Sacar plata de la meta" name="amount" required />
            <Submit className="wl-btn quiet">Sacar</Submit>
          </form>
        )}
        <GoalForm g={g} />
        <form action={goalMove}>
          {id}
          <input type="hidden" name="to" value="end" />
          <Submit className="wl-link">Terminar meta</Submit>
        </form>
      </details>
    </div>
  );
}

function GoalForm({ g, payday = 1 }: { g?: Goal; payday?: number }) {
  return (
    <form action={saveGoal} className="wl-form">
      {g && <input type="hidden" name="id" value={g.id} />}
      <label>
        ¿Para qué?
        <input name="name" defaultValue={g?.name} maxLength={60} required placeholder="Viaje" />
      </label>
      <Pesos label="¿Cuánto quieres reunir?" name="amount" value={g?.target} required />
      <label>
        ¿Para cuándo?
        <input type="date" name="date" defaultValue={g?.targetDate ?? ''} />
        <small>Opcional. Con fecha te digo cuánto apartar al mes.</small>
      </label>
      <label>
        Recordarme apartar por WhatsApp
        <select name="remind" defaultValue={(g ? g.remindDay : payday) ?? 'no'}>
          <option value="no">No recordarme</option>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {d === 31 ? 'El último día de cada mes' : `El ${d} de cada mes`}
            </option>
          ))}
        </select>
      </label>
      <Submit>Guardar meta</Submit>
    </form>
  );
}

function BillTools({ b, accounts, categories }: { b: Bill; accounts: Account[]; categories: Category[] }) {
  const hidden = (
    <>
      <input type="hidden" name="id" value={b.id} />
      <input type="hidden" name="due" value={b.nextDue} />
    </>
  );
  return (
    <div className="wl-tools2">
      <details name={`bill-${b.id}`}>
        <summary>Ya lo pagué</summary>
        <form action={billState} className="wl-form">
          {hidden}
          <input type="hidden" name="to" value="paid" />
          <Pesos label="¿Cuánto pagaste?" name="amount" value={b.amount ?? undefined} required />
          <AccountSelect
            label="¿De qué cuenta salió?"
            accounts={accounts}
            value={b.accountId ?? accounts.find((a) => a.isDefault)?.id}
          />
          <Submit>Anotar el pago</Submit>
        </form>
      </details>
      <details name={`bill-${b.id}`}>
        <summary>Editar</summary>
        <BillForm b={b} accounts={accounts} categories={categories} today={b.nextDue} />
        <div className="wl-inline">
          <form action={billState}>
            {hidden}
            <input type="hidden" name="to" value="skip" />
            <Submit className="wl-link">Saltar este pago</Submit>
          </form>
          <form action={billState}>
            {hidden}
            <input type="hidden" name="to" value="stop" />
            <Submit className="wl-link">Quitar</Submit>
          </form>
        </div>
      </details>
    </div>
  );
}

function AccountSelect({
  label,
  accounts,
  value,
  empty,
}: {
  label: string;
  accounts: Account[];
  value?: string;
  empty?: string;
}) {
  return (
    <label>
      {label}
      <select name="account" defaultValue={accounts.some((a) => a.id === value) ? value : ''}>
        {empty && <option value="">{empty}</option>}
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function BillForm({
  b,
  accounts,
  categories,
  today,
}: {
  b?: Bill;
  accounts: Account[];
  categories: Category[];
  today: string;
}) {
  return (
    <form action={saveBill} className="wl-form">
      {b && <input type="hidden" name="id" value={b.id} />}
      <label>
        Nombre
        <input name="name" defaultValue={b?.name} maxLength={60} required placeholder="Arriendo" />
      </label>
      <Pesos
        label="Valor"
        name="amount"
        value={b?.amount ?? undefined}
        hint="Déjalo vacío si cambia cada vez."
      />
      <label>
        Próximo pago
        <input type="date" name="next" defaultValue={b?.nextDue ?? today} required />
      </label>
      <label>
        Se repite
        <select name="every" defaultValue={b?.everyMonths ?? 1}>
          {EVERY.map(([n, label]) => (
            <option key={n} value={n}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Categoría
        <select name="category" defaultValue={b?.categoryId ?? ''}>
          <option value="">Sin categoría</option>
          {categories
            .filter((c) => c.kind === 'expense' && (!c.archived || c.id === b?.categoryId))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
        </select>
      </label>
      <AccountSelect label="Sale de" accounts={accounts} value={b?.accountId ?? ''} empty="La principal" />
      <label>
        Recordármelo por WhatsApp
        <select name="remind" defaultValue={b ? (b.remindDays ?? 'no') : 1}>
          <option value="0">El mismo día</option>
          <option value="1">El día antes</option>
          <option value="3">3 días antes</option>
          <option value="7">Una semana antes</option>
          <option value="no">No recordarme</option>
        </select>
      </label>
      <Submit>Guardar pago fijo</Submit>
    </form>
  );
}
