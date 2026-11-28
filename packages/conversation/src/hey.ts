import type { Store } from './ports.js';

/**
 * Hey Pascal paid (ADR-072): CuentaFacil configurations of the person are free (owner, 2026-11-28).
 * Settles their pending configuration charges as free and returns the ids of the charges it waived. During the
 * trial the configuration is still charged; paying Hey Pascal later waives it here or in the database.
 */
export async function waiveSetupsForHey(store: Store, userId: string): Promise<string[]> {
  if (!(await store.getHeySettings()).enabled) return [];
  if (!(await store.getHeyState(userId)).paid) return [];
  const waived: string[] = [];
  for (const c of await store.listContracts(userId)) {
    const charge = await store.findCharge(c.id, 'setup', null);
    if (charge?.status !== 'pending') continue;
    await store.settleCharge(charge.id, 'free', 'hey_pascal');
    waived.push(charge.id);
  }
  return waived;
}

export const HEY_SETUP_FREE =
  '🎁 Con tu suscripción a Hey Pascal la configuración de tus contratos no tiene costo.';
