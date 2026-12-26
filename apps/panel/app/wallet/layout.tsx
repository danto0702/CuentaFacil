import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { parsePrefs, WALLET_PREFS_COOKIE } from '@/lib/wallet-prefs';
import './wallet.css';

export const metadata: Metadata = {
  title: { default: 'Pascal Wallet', template: '%s · Pascal Wallet' },
  description: 'Tus gastos, ingresos, préstamos y saldos, tal como se los cuentas a Pascal en WhatsApp.',
  robots: { index: false },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1F1F1F',
};
export const dynamic = 'force-dynamic';

export default async function WalletLayout({ children }: { children: ReactNode }) {
  const p = parsePrefs((await cookies()).get(WALLET_PREFS_COOKIE)?.value);
  return (
    <div className="wl" data-theme={p.theme} data-accent={p.accent} data-compact={p.compact || undefined}>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap"
      />
      {children}
    </div>
  );
}
