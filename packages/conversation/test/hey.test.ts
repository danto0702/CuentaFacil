import { describe, expect, it } from 'vitest';
import { DEMO_IDS } from '../src/demo.js';
import { harness, show } from './harness.js';

const NEW_PHONE = '+573009998866';
const future = () => new Date(Date.now() + 20 * 86_400_000).toISOString();

/** Configures a contract in live billing; `hey` sets the person's Hey Pascal right after the consent. */
async function configure(hey: { enabled: boolean; paidUntil?: string; trialEndsAt?: string }) {
  const h = harness({ phone: NEW_PHONE, today: '2026-10-10' });
  h.store.data.billing = { mode: 'live', prices: { setup: 15_000, report: 50_000 } };
  h.store.data.hey = { enabled: hey.enabled };
  await h.press('consent:yes');
  const user = (await h.store.getUserByPhone(NEW_PHONE))!;
  h.store.data.heySubscriptions = { [user.id]: { paidUntil: hey.paidUntil, trialEndsAt: hey.trialEndsAt } };
  await h.press(`ent:${DEMO_IDS.hrno}`);
  await h.document('contrato.pdf');
  await h.document('clausulado.pdf');
  await h.press('setup:ok');
  await h.say('01/10/2026');
  await h.press('mode:month_end');
  await h.press('cert:no');
  await h.press('prior:none');
  const out = show(await h.press('sig:skip'));
  const [contract] = await h.store.listContracts(user.id);
  return { h, out, charge: await h.store.findCharge(contract!.id, 'setup', null) };
}

describe('Hey Pascal: free CuentaFacil configuration (ADR-072)', () => {
  it('with Hey Pascal paid, the configuration is free and the contract is active at once', async () => {
    const { out, charge } = await configure({ enabled: true, paidUntil: future() });
    expect(out.at(-1)).toMatch(
      /^🎁 Con tu suscripción a Hey Pascal la configuración de tus contratos no tiene costo\./,
    );
    expect(out.at(-1)).toContain('¡Tu contrato quedó activo!');
    expect(out.join('\n')).not.toContain('💳');
    expect(charge).toMatchObject({ status: 'free', method: 'hey_pascal', amount: 15_000 });
  });

  it('during the trial the configuration is still charged', async () => {
    const { out, charge } = await configure({ enabled: true, trialEndsAt: future() });
    expect(out.at(-1)).toMatch(/^💳 Para activar tu contrato .* \*\$ 15\.000\*/);
    expect(charge?.status).toBe('pending');
  });

  it('while Hey Pascal is off nothing changes, even with a paid subscription', async () => {
    const { out, charge } = await configure({ enabled: false, paidUntil: future() });
    expect(out.at(-1)).toMatch(/^💳 Para activar tu contrato/);
    expect(charge?.status).toBe('pending');
  });

  it('paying Hey Pascal later frees the pending configuration on the next message', async () => {
    const { h, charge } = await configure({ enabled: true, trialEndsAt: future() });
    expect(charge?.status).toBe('pending');
    const user = (await h.store.getUserByPhone(NEW_PHONE))!;
    h.store.data.heySubscriptions = { [user.id]: { paidUntil: future() } };
    const out = show(await h.say('menú'));
    expect(out[0]).toBe(
      '🎁 Con tu suscripción a Hey Pascal la configuración de tus contratos no tiene costo.',
    );
    expect((await h.store.getCharge(charge!.id)).status).toBe('free');
  });
});
