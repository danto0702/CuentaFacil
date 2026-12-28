import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase';
import { signIn, signOut } from '../../mi-cuenta/actions';
import type { Search } from '../../wallet/parts';
import { Submit } from '../../wallet/ui';
import { Brand, Flash, Legal } from '../parts';

export const metadata = { title: 'Ingresar' };
const PORTAL = 'https://cuenta.pascalia.lat';

/** Same e-mail and password as cuenta.pascalia.lat: one PascalIA account. */
export default async function SignInPage({ searchParams }: { searchParams: Search }) {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  let unlinked = false;
  if (data.user) {
    const { data: people } = await sb.rpc('portal_people');
    if (((people ?? []) as { is_self: boolean }[]).some((p) => p.is_self)) redirect('/daily');
    unlinked = true;
  }
  return (
    <main className="wl-narrow">
      <Brand />
      <Flash search={searchParams} />
      {unlinked ? (
        <>
          <h1>Falta unir tu WhatsApp</h1>
          <p>
            Tu agenda está en el WhatsApp con el que le hablas a Pascal. Únelo una sola vez y vuelve aquí.
          </p>
          <a className="wl-btn" href={`${PORTAL}/vincular`}>
            Unir mi WhatsApp
          </a>
          <form action={signOut}>
            <input type="hidden" name="site" value="/daily" />
            <button type="submit" className="wl-link">
              Usar otra cuenta
            </button>
          </form>
        </>
      ) : (
        <>
          <h1>Mira lo que tienes por hacer</h1>
          <p>
            Tu agenda, tus tareas y tus listas, como se las cuentas a Pascal por WhatsApp. Entra con la misma
            cuenta de CuentaFacil.
          </p>
          <form action={signIn} className="wl-form">
            <input type="hidden" name="site" value="/daily" />
            <label>
              Correo
              <input type="email" name="email" autoComplete="email" required />
            </label>
            <label>
              Contraseña
              <input type="password" name="password" autoComplete="current-password" required />
            </label>
            <Submit pending="Ingresando…">Ingresar</Submit>
          </form>
          <p className="wl-mute">
            <a href={`${PORTAL}/recuperar`}>Olvidé mi contraseña</a> ·{' '}
            <a href={`${PORTAL}/registro`}>Crear mi cuenta</a>
          </p>
        </>
      )}
      <Legal />
    </main>
  );
}
