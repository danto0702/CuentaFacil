import type { ReactNode } from 'react';
import { walletSession } from '@/lib/wallet';
import { signOut } from '../../mi-cuenta/actions';
import { Icon } from '../icons';
import { Brand, Legal, waLink } from '../parts';
import { Tabs } from '../ui';

const day = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long' }).format(
    new Date(iso),
  );

export default async function AppLayout({ children }: { children: ReactNode }) {
  const w = await walletSession();
  return (
    <>
      <a className="wl-skip" href="#contenido">
        Ir al contenido
      </a>
      <header className="wl-top">
        <Brand />
        {w.status !== 'none' && <Tabs />}
        <div className="wl-tools">
          {w.status !== 'none' && (
            <a href="/ajustes" aria-label="Ajustes">
              <Icon name="settings" />
            </a>
          )}
          <form action={signOut}>
            <button type="submit" className="wl-link">
              Salir
            </button>
          </form>
        </div>
      </header>
      <main className="wl-main" id="contenido">
        {w.status === 'none' ? (
          <section className="wl-narrow">
            <h1>Aún no tienes Pascal Wallet</h1>
            <p>Hace parte de Hey Pascal. Escríbele a Pascal para saber cuándo lo puedes usar.</p>
            <a className="wl-btn" href={waLink('hey pascal')} target="_blank" rel="noopener">
              Escribirle a Pascal
            </a>
          </section>
        ) : (
          <>
            {w.status === 'expired' && (
              <p className="wl-flash bad">
                Tu tiempo de Hey Pascal terminó. Puedes ver tus datos, pero no cambiarlos.{' '}
                <a href={waLink('mi suscripción')} target="_blank" rel="noopener">
                  Ver mi suscripción
                </a>
              </p>
            )}
            {children}
            {w.status === 'trial' && w.endsAt && (
              <p className="wl-mute wl-end">Tu prueba de Hey Pascal va hasta el {day(w.endsAt)}.</p>
            )}
          </>
        )}
      </main>
      <Legal />
    </>
  );
}
