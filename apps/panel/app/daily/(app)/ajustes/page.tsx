import { cookies } from 'next/headers';
import { morningSummary } from '@/lib/daily';
import { heySession } from '@/lib/hey';
import { ACCENTS, parsePrefs, THEMES, WALLET_PREFS_COOKIE } from '@/lib/wallet-prefs';
import type { Search } from '../../../wallet/parts';
import { Submit } from '../../../wallet/ui';
import { saveLook, saveSummary } from '../../actions';
import { Flash } from '../../parts';

export const metadata = { title: 'Ajustes' };

export default async function SettingsPage({ searchParams }: { searchParams: Search }) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const summary = await morningSummary(w);
  const p = parsePrefs((await cookies()).get(WALLET_PREFS_COOKIE)?.value);
  return (
    <div className="wl-column">
      <h1>Ajustes</h1>
      <Flash search={searchParams} />
      {w.canWrite && (
        <section className="wl-block">
          <h2>Tu día por WhatsApp</h2>
          <form action={saveSummary} className="wl-form">
            <label className="wl-check">
              <input type="checkbox" name="summary" defaultChecked={summary} />
              Enviarme cada mañana lo que tengo ese día
            </label>
            <Submit>Guardar</Submit>
            <small>Los avisos con hora te llegan igual, aunque apagues este resumen.</small>
          </form>
        </section>
      )}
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
      <section className="wl-block">
        <h2>Tu plata</h2>
        <p>
          <a href="https://wallet.pascalia.lat">Abrir Pascal Wallet</a>
        </p>
      </section>
    </div>
  );
}
