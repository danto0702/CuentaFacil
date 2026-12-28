'use client';

/** Anything that fails on the server: say it in Spanish and offer a way out. */
export default function DailyError({ reset }: { reset: () => void }) {
  return (
    <main className="wl-narrow">
      <h1>No pude abrir tu Daily</h1>
      <p>Tu agenda está a salvo. Espera un momento e intenta de nuevo.</p>
      <button type="button" className="wl-btn" onClick={() => reset()}>
        Intentar de nuevo
      </button>
      <a href="https://wa.me/573123885012?text=soporte" target="_blank" rel="noopener">
        Escribirle a soporte
      </a>
    </main>
  );
}
