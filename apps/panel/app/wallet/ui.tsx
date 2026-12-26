'use client';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Icon } from './icons';

export function Submit({
  children,
  className = 'wl-btn',
  pending = 'Guardando…',
  label,
}: {
  children: ReactNode;
  className?: string;
  pending?: ReactNode;
  label?: string;
}) {
  const { pending: busy } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={busy} aria-label={label}>
      {busy ? pending : children}
    </button>
  );
}

const TABS = [
  ['/', 'Resumen', 'home'],
  ['/movimientos', 'Movimientos', 'list'],
  ['/movimientos/nuevo', 'Anotar', 'plus'],
  ['/plan', 'Plan', 'plan'],
  ['/prestamos', 'Préstamos', 'people'],
  ['/cuentas', 'Cuentas', 'bank'],
] as const;

export function Tabs() {
  const path = (usePathname() ?? '/').replace(/^\/wallet(?=\/|$)/, '') || '/';
  const current = TABS.map(([h]) => h)
    .filter((h) => path === h || (h !== '/' && path.startsWith(`${h}/`)))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <nav className="wl-tabs" aria-label="Secciones">
      {TABS.map(([href, label, icon]) => (
        <a
          key={href}
          href={href}
          className={icon === 'plus' ? 'add' : icon === 'people' ? 'wide' : undefined}
          aria-current={href === current ? 'page' : undefined}
        >
          <Icon name={icon} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

const group = (raw: string, signed: boolean) => {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  const n = digits ? Number(digits).toLocaleString('es-CO').replace(/,/g, '.') : '';
  return signed && /^\s*[-−]/.test(raw) ? `-${n}` : n;
};

/** Pesos with thousand dots while typing. */
export function Pesos({
  label,
  hint,
  name,
  value,
  signed = false,
  required = false,
  big = false,
}: {
  label: string;
  hint?: string;
  name: string;
  value?: number;
  signed?: boolean;
  required?: boolean;
  big?: boolean;
}) {
  const [v, setV] = useState(value === undefined ? '' : group(String(value), signed));
  return (
    <label>
      {label}
      <span className={`wl-pesos ${big ? 'big' : ''}`}>
        <span aria-hidden="true">$</span>
        <input
          name={name}
          value={v}
          onChange={(e) => setV(group(e.target.value, signed))}
          inputMode={signed ? 'text' : 'numeric'}
          autoComplete="off"
          placeholder="0"
          required={required}
        />
      </span>
      {hint && <small>{hint}</small>}
    </label>
  );
}

const KINDS: [string, string][] = [
  ['expense', 'Gasto'],
  ['income', 'Ingreso'],
  ['transfer', 'Entre mis cuentas'],
  ['loan_given', 'Presté'],
  ['repayment_in', 'Me pagaron'],
  ['loan_received', 'Me prestaron'],
  ['repayment_out', 'Pagué una deuda'],
];

interface Option {
  id: string;
  name: string;
}
export interface TxFormValues {
  id?: string;
  kind: string;
  amount?: number;
  accountId?: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  person?: string;
  description?: string;
  date: string;
}

/** Add or edit a movement: only the fields that kind needs. */
export function TxForm({
  action,
  values,
  accounts,
  categories,
  people,
  today,
}: {
  action: (form: FormData) => Promise<void>;
  values: TxFormValues;
  accounts: Option[];
  categories: (Option & { kind: string; icon: string })[];
  people: string[];
  today: string;
}) {
  const [kind, setKind] = useState(KINDS.some(([k]) => k === values.kind) ? values.kind : 'expense');
  const loan = kind.startsWith('loan') || kind.startsWith('repayment');
  const select = (name: string, label: string, value: string | null | undefined, options: Option[]) => (
    <label>
      {label}
      <select name={name} defaultValue={value ?? ''} required>
        {!value && <option value="">Elige una</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <form action={action} className="wl-form">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <fieldset className="wl-kinds">
        <legend>¿Qué pasó?</legend>
        {KINDS.map(([k, label]) => (
          <label key={k}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <Pesos label="¿Cuánto?" name="amount" value={values.amount} required big />
      {loan && (
        <label>
          ¿Con quién?
          <input name="person" defaultValue={values.person} list="wl-people" maxLength={60} required />
          <datalist id="wl-people">
            {people.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
      )}
      {(kind === 'expense' || kind === 'income') && (
        <label key={kind}>
          Categoría
          <select name={`category_${kind}`} defaultValue={values.categoryId ?? ''}>
            <option value="">Sin categoría</option>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {select('account', kind === 'transfer' ? 'Sale de' : 'Cuenta', values.accountId, accounts)}
      {kind === 'transfer' && select('toAccount', 'Entra a', values.toAccountId, accounts)}
      <label>
        Detalle (opcional)
        <input
          name="description"
          defaultValue={values.description}
          maxLength={200}
          placeholder="Helado con los niños"
        />
      </label>
      <label>
        Fecha
        <input type="date" name="date" defaultValue={values.date} max={today} required />
      </label>
      <Submit>{values.id ? 'Guardar cambios' : 'Anotar movimiento'}</Submit>
    </form>
  );
}
