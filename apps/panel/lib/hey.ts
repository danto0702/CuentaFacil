import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { supabaseServer } from './supabase';
import { adminAuthConfigured, supabaseAdmin } from './supabase-admin';

export type Sb = Awaited<ReturnType<typeof supabaseServer>>;

/** Who is behind the web account, and their Hey Pascal subscription. Shared by the Wallet and Daily dashboards. */
export interface HeySession {
  sb: Sb;
  me: string;
  name: string;
  /** trial or active: can write. expired: can still see their data. */
  status: 'trial' | 'active' | 'expired' | 'none';
  endsAt: string | null;
  canWrite: boolean;
}

/**
 * The signed-in person, or a redirect to sign in (or to link their WhatsApp in the CuentaFacil portal).
 * `base`: the path the site hangs from.
 */
export const heySession = cache(async (base: '' | '/daily' = ''): Promise<HeySession> => {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect(`${base}/ingresar`);
  const { data: people, error } = await sb.rpc('portal_people');
  if (error) throw error;
  const self = ((people ?? []) as { id: string; full_name: string; is_self: boolean }[]).find(
    (p) => p.is_self,
  );
  if (!self) redirect(`${base}/ingresar?vincular=1`);
  if (!adminAuthConfigured()) throw new Error('SUPABASE_SERVICE_ROLE_KEY is empty on the panel service');
  // hey_state is service_role only; the id comes from the verified session above.
  const st = await supabaseAdmin().rpc('hey_state', { p_user: self.id });
  if (st.error) throw st.error;
  const row = (st.data as { status: HeySession['status']; ends_at: string | null }[])[0];
  const status = row?.status ?? 'none';
  return {
    sb,
    me: self.id,
    name: self.full_name,
    status,
    endsAt: row?.ends_at ?? null,
    canWrite: status === 'trial' || status === 'active',
  };
});
