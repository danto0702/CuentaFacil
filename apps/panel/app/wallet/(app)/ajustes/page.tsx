import { type Category, invoiceAddress, listCategories, listRules, walletSession } from '@/lib/wallet';
import { ACCENTS, BLOCKS, THEMES } from '@/lib/wallet-prefs';
import { changeBlock, deleteRule, saveCategory, saveLook, saveReports, saveStartDay } from '../../actions';
import { Icon } from '../../icons';
import { Flash, type Search } from '../../parts';
import { Submit } from '../../ui';

export const metadata = { title: 'Ajustes' };

export default async function SettingsPage({ searchParams }: { searchParams: Search }) {
  const w = await walletSession();
  if (w.status === 'none') return null;
  const [categories, rules, address] = await Promise.all([
    listCategories(w),
    listRules(w),
    invoiceAddress(w),
  ]);
  const p = w.prefs;
  return (
    <div className="wl-column">
      <h1>Ajustes</h1>
      <Flash search={searchParams} />
      <section className="wl-block">
        <h2>Cómo lo quieres ver</h2>
        <form action={saveLook} className="wl-form">
          <fieldset className="wl-kinds">
            <legend>Tema</legend>
            {Object.entries(THEMES).map(([k, label]) => (
              <label key={k}>
                <input type="radio" name="theme" value={k} defaultChecked={p.theme === k} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="wl-kinds">
            <legend>Color</legend>
            {Object.entries(ACCENTS).map(([k, label]) => (
              <label key={k}>
                <input type="radio" name="accent" value={k} defaultChecked={p.accent === k} />
                <span>
                  <i className="wl-dot" data-accent={k} aria-hidden="true" />
                  {label}
                </span>
              </label>
            ))}
          </fieldset>
          <label className="wl-check">
            <input type="checkbox" name="compact" defaultChecked={p.compact} />
            Listas más apretadas
          </label>
          <Submit>Guardar vista</Submit>
          <small>Se guarda en este celular o computador.</small>
        </form>
      </section>
      {w.canWrite && (
        <section className="wl-block">
          <h2>Tu mes</h2>
          <form action={saveStartDay} className="wl-form">
            <label>
              Tu mes empieza el día
              <select name="startDay" defaultValue={w.startDay}>
                {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d === 1 ? '1 (mes calendario)' : d}
                  </option>
                ))}
              </select>
              <small>
                Elige el día en que te pagan para ver tu plata de pago a pago. Pascal también lo tiene en
                cuenta en el chat.
              </small>
            </label>
            <Submit>Guardar día</Submit>
          </form>
        </section>
      )}
      {w.canWrite && (
        <section className="wl-block">
          <h2>Tus resúmenes por WhatsApp</h2>
          <form action={saveReports} className="wl-form">
            <label className="wl-check">
              <input type="checkbox" name="week" defaultChecked={w.reports.week} />
              El de la semana, cada lunes
            </label>
            <label className="wl-check">
              <input type="checkbox" name="month" defaultChecked={w.reports.month} />
              El del mes, cuando termina
            </label>
            <Submit>Guardar resúmenes</Submit>
            <small>También puedes pedírselo a Pascal: «¿cómo me fue este mes?».</small>
          </form>
        </section>
      )}
      <section className="wl-block" id="resumen">
        <h2>Qué sale en tu resumen</h2>
        <ul className="wl-rows">
          {p.order.map((b, i) => {
            const off = p.hidden.includes(b);
            return (
              <li key={b}>
                <span className={off ? 'dim' : ''}>{BLOCKS[b]}</span>
                <form action={changeBlock} className="wl-inline">
                  <input type="hidden" name="block" value={b} />
                  <button
                    type="submit"
                    name="to"
                    value="up"
                    disabled={i === 0}
                    aria-label={`Subir ${BLOCKS[b]}`}
                  >
                    <Icon name="up" size={20} />
                  </button>
                  <button
                    type="submit"
                    name="to"
                    value="down"
                    disabled={i === p.order.length - 1}
                    aria-label={`Bajar ${BLOCKS[b]}`}
                  >
                    <Icon name="down" size={20} />
                  </button>
                  <button type="submit" name="to" value="toggle" className="wl-link">
                    {off ? 'Mostrar' : 'Ocultar'}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="wl-block" id="categorias">
        <h2>Tus categorías</h2>
        <CategoryGroup title="De gastos" kind="expense" list={categories} canWrite={w.canWrite} />
        <CategoryGroup title="De ingresos" kind="income" list={categories} canWrite={w.canWrite} />
      </section>
      {address && (
        <section className="wl-block">
          <h2>Tu correo de facturas</h2>
          <p className="wl-address">{address}</p>
          <small>
            Reenvía ahí tus facturas electrónicas y Pascal las anota. Es solo tuya: no la compartas. Para
            cambiarla, escríbele a Pascal «mi correo de facturas».
          </small>
        </section>
      )}
      {rules.length > 0 && (
        <section className="wl-block">
          <h2>Lo que Pascal aprendió de ti</h2>
          <ul className="wl-rows">
            {rules.map((r) => (
              <li key={r.id}>
                <span>
                  «{r.pattern}» va en {categories.find((c) => c.id === r.category_id)?.name}
                </span>
                {w.canWrite && (
                  <form action={deleteRule}>
                    <input type="hidden" name="id" value={r.id} />
                    <Submit className="wl-link" pending="Borrando…">
                      Olvidar
                    </Submit>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CategoryGroup({
  title,
  kind,
  list,
  canWrite,
}: {
  title: string;
  kind: Category['kind'];
  list: Category[];
  canWrite: boolean;
}) {
  const own = list.filter((c) => c.kind === kind).sort((a, b) => Number(a.archived) - Number(b.archived));
  return (
    <>
      <h3>{title}</h3>
      <ul className="wl-rows">
        {own.map((c) => (
          <li key={`${c.id}${c.name}${c.icon}`} className="cat">
            {canWrite && !c.archived ? (
              <details>
                <summary>
                  <span aria-hidden="true">{c.icon}</span> {c.name}
                </summary>
                <CategoryForm c={c} kind={kind} />
              </details>
            ) : (
              <span className="dim">
                {c.icon} {c.name}
              </span>
            )}
            {canWrite && (
              <form action={saveCategory}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="archive" value={c.archived ? '0' : '1'} />
                <Submit className="wl-link">{c.archived ? 'Volver a usar' : 'Archivar'}</Submit>
              </form>
            )}
          </li>
        ))}
      </ul>
      {canWrite && (
        <details className="wl-add">
          <summary>Agregar categoría</summary>
          <CategoryForm kind={kind} />
        </details>
      )}
    </>
  );
}

function CategoryForm({ c, kind }: { c?: Category; kind: Category['kind'] }) {
  return (
    <form action={saveCategory} className="wl-form wl-catform">
      {c && <input type="hidden" name="id" value={c.id} />}
      <input type="hidden" name="kind" value={kind} />
      <label>
        Ícono
        <input name="icon" defaultValue={c?.icon ?? ''} placeholder="🎯" maxLength={16} />
      </label>
      <label>
        Nombre
        <input name="name" defaultValue={c?.name} maxLength={40} required />
      </label>
      <Submit>Guardar</Submit>
    </form>
  );
}
