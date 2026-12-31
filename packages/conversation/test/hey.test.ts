import { describe, expect, it } from 'vitest';
import { DEMO_IDS, DEMO_PHONES } from '../src/demo.js';
import { FakeAI } from '../src/fakes.js';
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
  // With Hey Pascal on, the person first chooses CuentaFacil from the menu.
  if (hey.enabled) await h.press('hey:cf');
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

describe('Hey Pascal: free CuentaFacil configuration (ADR-075)', () => {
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

describe('Hey Pascal router and menu (ADR-075)', () => {
  const on = (phone = NEW_PHONE) => {
    const h = harness({ phone, today: '2026-11-28' });
    h.store.data.hey = { enabled: true };
    return h;
  };

  it('in the pilot it answers only the people on the list (ADR-079)', async () => {
    const other = harness();
    other.store.data.hey = { enabled: false, pilot: ['someone-else'] };
    expect(show(await other.say('hey pascal')).join()).not.toContain('Wallet');
    const h = harness();
    const pilot = h.store.data.users[0]!.id;
    h.store.data.hey = { enabled: false, pilot: [pilot] };
    h.store.data.heySubscriptions = { [pilot]: { trialEndsAt: future() } };
    expect(show(await h.say('hey pascal')).join()).toContain('Wallet');
    expect(show(await h.say('gasté 2000 en un helado')).join()).toContain('$ 2.000');
    // Their contracts keep working as always.
    expect(show(await h.say('estado')).join('\n')).toContain('Planilla PILA');
  });

  it('after the consent, the person chooses what to do instead of going straight to the contract', async () => {
    const h = on();
    const out = show(await h.press('consent:yes'));
    expect(out[0]).toBe('✅ ¡Gracias! Soy Pascal, el asistente de PascalIA.');
    expect(out[1]).toMatch(
      /^¿Qué quieres hacer\?.*Wallet.*Daily.*CuentaFacil.*Firmar y PDF.*Mi suscripción/s,
    );
    expect(show(await h.press('hey:cf')).join('\n')).toMatch(/institución es tu contrato/);
  });

  it('while off, the consent goes to the contract setup as always', async () => {
    const h = harness({ phone: NEW_PHONE, today: '2026-11-28' });
    expect(show(await h.press('consent:yes'))[0]).toBe('✅ ¡Gracias! Ahora configuremos tu contrato.');
  });

  it('a money message from someone without contracts goes to Wallet and offers the trial', async () => {
    const h = on();
    await h.press('consent:yes');
    const out = show(await h.say('Hey Pascal, gasté 2000 pesos en un helado'));
    // Owner-approved change (2026-11-28): Wallet exists since H1, so it no longer says «en preparación».
    expect(out[0]).toMatch(/^💰 \*Pascal Wallet\*.* hace parte de \*Hey Pascal\*\. Pruébalo gratis 7 días/);
    expect(out[0]).toContain('[Probar 7 días gratis]');
  });

  it('starts the 7-day trial once and shows it in «mi suscripción»', async () => {
    const h = on();
    await h.press('consent:yes');
    expect(show(await h.press('hey:trial'))[0]).toMatch(
      /^🎉 Activé tu prueba gratis de \*Hey Pascal\* hasta el \d+ de \w+ de \d{4}/,
    );
    expect(show(await h.press('hey:trial'))[0]).toMatch(/^🎁 Tu prueba gratis de \*Hey Pascal\* va hasta el/);
    expect(show(await h.say('mi suscripción'))[0]).toMatch(/^🎁 Tu prueba gratis/);
    // Once in the trial, the skills no longer offer it.
    expect(show(await h.press('hey:daily'))[0]).not.toContain('Probar 7 días gratis');
  });

  it('without a subscription, «mi suscripción» says what it includes and its price', async () => {
    const h = on();
    await h.press('consent:yes');
    const out = show(await h.say('mi suscripción'))[0]!;
    expect(out).toMatch(/^Aún no tienes \*Hey Pascal\*/);
    expect(out).toContain('$ 19.900 al mes, IVA incluido');
    expect(out).toContain('No se renueva solo');
  });

  it('answers off-topic messages with a fixed reply (Meta policy) and the menu', async () => {
    const h = on();
    await h.press('consent:yes');
    const out = show(await h.say('cuéntame un chiste'));
    expect(out[0]).toMatch(/^🙂 Con eso no te puedo ayudar\./);
    expect(out[0]).toContain('[Ver opciones]');
  });

  it('a contractor keeps CuentaFacil: their activity and their menu are not taken by Hey Pascal', async () => {
    const h = harness({ phone: DEMO_PHONES.maria, today: '2026-11-28' });
    h.store.data.hey = { enabled: true };
    // Owner-requested change (2026-12-26, ADR-087): «menú» shows all of Pascal; CuentaFacil is one tap away.
    expect(show(await h.say('menú'))[0]).toMatch(/Wallet.*Daily.*CuentaFacil/s);
    expect(show(await h.press('hey:cf'))[0]).toMatch(/^Hola María 👋 ¿Qué quieres hacer\?/i);
    // An activity that mentions money is still a work activity when it also names the contract.
    const out = show(await h.say('pagué el refrigerio del taller de la obligación 2 del contrato'));
    expect(out.join('\n')).not.toContain('Pascal Wallet');
    // A purely personal expense goes to Wallet even for a contractor.
    expect(show(await h.say('gasté 15 mil en almuerzo'))[0]).toMatch(/Pascal Wallet/);
  });

  it('does not answer in the middle of a CuentaFacil flow', async () => {
    const h = on();
    await h.press('consent:yes');
    await h.press('hey:cf');
    // In the contract setup, a money-looking message is not taken by Hey Pascal.
    expect(show(await h.say('gasté 2000 en un helado')).join('\n')).not.toContain('Pascal Wallet');
  });
});

describe('Hey Pascal subscription payment (ADR-078)', () => {
  it('«Pagar 1 mes» opens a payment and sends the Wompi link with the full price', async () => {
    const h = harness({ phone: NEW_PHONE, today: '2026-11-28' });
    h.store.data.hey = { enabled: true };
    await h.press('consent:yes');
    const status = show(await h.say('mi suscripción'))[0]!;
    expect(status).toContain('[Pagar 1 mes]');
    const out = await h.press('hey:pay:month');
    expect(show(out)[0]).toMatch(
      /^💳 \*Hey Pascal\* por 1 mes: \*\$ 19\.900\*, IVA incluido\. No se renueva solo\./,
    );
    // The harness has no Wompi: Pascal sends the person to support for cash or transfer.
    expect(show(out)[0]).toContain('[Hablar con soporte]');
    const user = (await h.store.getUserByPhone(NEW_PHONE))!;
    expect(h.store.data.heyPayments).toEqual([
      expect.objectContaining({ userId: user.id, product: 'month', amount: 19_900, status: 'pending' }),
    ]);
  });

  it('is only monthly (ADR-098): the old «Pagar 1 año» button opens no payment', async () => {
    const h = harness({ phone: NEW_PHONE, today: '2026-11-28' });
    h.store.data.hey = { enabled: true };
    await h.press('consent:yes');
    await h.press('hey:trial');
    expect(show(await h.say('mi suscripción'))[0]).not.toContain('año');
    expect(show(await h.press('hey:pay:year'))[0]).toContain('[Pagar 1 mes]');
    expect(h.store.data.heyPayments ?? []).toHaveLength(0);
    await h.press('hey:pay:month');
    const p = h.store.data.heyPayments![0]!;
    expect(await h.store.settleHeyPayment(p.reference, 'wompi')).toBe(true);
    expect(show(await h.say('mi suscripción'))[0]).toMatch(/^✅ Tu suscripción a \*Hey Pascal\* está activa/);
  });
});

describe('natural routing, also for a gestor (ADR-087)', () => {
  /** María, with Hey Pascal, working the accounts of Ana. */
  async function acting() {
    const h = harness();
    const ana = '+573005556677';
    await h.say('agregar persona');
    await h.say('3005556677');
    await h.say('Ana María Pérez Gómez');
    await h.as(ana).say('Sí, autorizo');
    const anaUser = (await h.store.getUserByPhone(ana))!;
    const maria = (await h.store.getUserByPhone(DEMO_PHONES.maria))!;
    h.store.data.hey = { enabled: false, pilot: [maria.id] };
    h.store.data.heySubscriptions = { [maria.id]: { trialEndsAt: future() } };
    await h.press(`who:${anaUser.id}`);
    return { h, maria, anaUser };
  }

  it('for someone else only CuentaFacil works: nothing personal is recorded until they go back', async () => {
    const { h, maria, anaUser } = await acting();
    const out = show(await h.say('gasté 10 mil en gasolina'));
    expect(out).toEqual([
      'Estás trabajando las cuentas de *Ana María Pérez*, y ahí solo funciona CuentaFacil. Wallet y Hey Pascal son de tu cuenta personal. No anoté nada todavía. [Ir a mi cuenta] [Es de su contrato]',
    ]);
    for (const u of [maria, anaUser]) expect(await h.store.walletBalances(u.id)).toEqual([]);
    // Going back finishes what they had asked for, in their own account.
    const back = show(await h.press('hey:to:me'));
    expect(back[0]).toBe('👥 Listo, volvimos a *tus* cuentas.');
    expect(back[1]).toMatch(/^✅ Gasto \$ 10\.000/);
    expect((await h.store.walletBalances(maria.id))[0]).toMatchObject({ balance: -10_000 });
    expect(await h.store.walletBalances(anaUser.id)).toEqual([]);
  });

  it('the menu, the work and a wrong guess stay in the accounts of the other person', async () => {
    const { h, maria } = await acting();
    expect(show(await h.say('menú')).join()).toMatch(/👤 \*Ana María Pérez\*.*aún no tiene un contrato/s);
    expect(show(await h.say('mi correo de facturas'))[0]).toMatch(/^Estás trabajando las cuentas de/);
    const cf = show(await h.press('hey:to:cf'));
    expect(cf[0]).toMatch(/^👤 \*Ana María Pérez\*/);
    // A Wallet button from before does not act either, until they go back.
    expect(show(await h.press('hey:wallet'))[0]).toMatch(
      /^Estás trabajando.*nada todavía\. \[Ir a mi cuenta\]$/,
    );
    expect(show(await h.press('hey:to:me'))[1]).toMatch(/^💰 \*Pascal Wallet\*: cuéntame/);
    expect(await h.store.walletBalances(maria.id)).toEqual([]);
  });

  it('asks only when it could be personal money or the contract, and keeps the message', async () => {
    class Unsure extends FakeAI {
      override async routeMessage() {
        return { skills: ['wallet' as const, 'cuentafacil' as const], confidence: 0.4 };
      }
    }
    const h = harness({ ai: new Unsure() });
    const maria = (await h.store.getUserByPhone(DEMO_PHONES.maria))!;
    h.store.data.hey = { enabled: true };
    h.store.data.heySubscriptions = { [maria.id]: { trialEndsAt: future() } };
    const asked =
      '🤔 ¿Dónde va «gasté 10 mil en transporte»? Todavía no lo anoté.\n\n💰 *Wallet*: tu plata\n📅 *Daily*: tu agenda y tus tareas\n📄 *CuentaFacil*: lo que hiciste en tu contrato [💰 Wallet] [📅 Daily] [📄 CuentaFacil]';
    expect(show(await h.say('gasté 10 mil en transporte'))).toEqual([asked]);
    expect(show(await h.press('hey:to:wallet'))[0]).toMatch(/^✅ Gasto \$ 10\.000/);
    // The answer counts once.
    expect(show(await h.press('hey:to:wallet'))[0]).toMatch(/^Ya no tengo ese mensaje/);
    await h.say('gasté 10 mil en transporte');
    const cf = show(await h.press('hey:to:cf')).join('\n');
    expect(cf).not.toContain('✅ Gasto');
    expect(cf).not.toContain('¿Dónde va');
    expect((await h.store.walletBalances(maria.id))[0]).toMatchObject({ balance: -10_000 });
  });
});
