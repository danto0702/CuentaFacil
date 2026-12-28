import { type NextRequest, NextResponse } from 'next/server';

/**
 * cuenta.pascalia.lat serves the contractor portal (app/mi-cuenta, ADR-061). Done here rather than with
 * next.config rewrites so it also applies to server-action redirects and client navigations, which the
 * host-based config rewrites missed (a 404 after «Crear cuenta»).
 */
const SITES: Record<string, string> = {
  [process.env.PORTAL_HOST ?? 'cuenta.pascalia.lat']: '/mi-cuenta',
  // Pascal Wallet dashboard (app/wallet, ADR-080).
  [process.env.WALLET_HOST ?? 'wallet.pascalia.lat']: '/wallet',
  // Pascal Daily dashboard (app/daily, ADR-094).
  [process.env.DAILY_HOST ?? 'daily.pascalia.lat']: '/daily',
};

export function proxy(req: NextRequest) {
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(':')[0];
  const base = host && Object.hasOwn(SITES, host) ? SITES[host] : undefined;
  if (!base) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname === base || pathname.startsWith(`${base}/`)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = pathname === '/' ? base : `${base}${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/((?!_next/|favicon\\.ico$).*)'],
};
