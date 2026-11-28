import { demoData, MemoryStore, type Outgoing } from '@cuentasbot/conversation';
import { describe, expect, it } from 'vitest';
import { isHeyReference, processHeyPayment } from '../src/runtime/hey-payments.js';

const MARIA = 'usr-maria';

/** Text of the first message sent (fails clearly if nothing was sent). */
const firstText = (sent: { out: Outgoing[] }[]) => {
  const o = sent[0]?.out[0];
  if (!o || o.type !== 'text') throw new Error('no text message sent');
  return o.text;
};

function setup() {
  const store = new MemoryStore(demoData());
  const sent: { to: string; out: Outgoing[] }[] = [];
  const deps = {
    store,
    send: async (u: { phone: string }, out: Outgoing[]) => {
      sent.push({ to: u.phone, out });
    },
  };
  return { store, sent, deps };
}

describe('Hey Pascal payments from Wompi (ADR-075)', () => {
  it('tells subscription references from CuentaFacil ones', () => {
    expect(isHeyReference('HP-1A2B3C4D')).toBe(true);
    expect(isHeyReference('CF-1a2b3c4d')).toBe(false);
  });

  it('an approved payment activates the subscription and tells the person', async () => {
    const { store, sent, deps } = setup();
    const p = await store.openHeyPayment(MARIA, 'month');
    const r = await processHeyPayment(deps, {
      id: 'tx-1',
      status: 'APPROVED',
      reference: p.reference,
      amountInCents: 1_990_000,
    });
    expect(r.status).toBe('processed');
    expect((await store.getHeyState(MARIA)).status).toBe('active');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.out[0]).toMatchObject({ type: 'text' });
    expect(firstText(sent)).toMatch(
      /^✅ Recibí tu pago\. Tu suscripción a \*Hey Pascal\* está activa hasta el/,
    );
    // Wompi repeats events: the second one does nothing.
    await processHeyPayment(deps, {
      id: 'tx-1',
      status: 'APPROVED',
      reference: p.reference,
      amountInCents: 1_990_000,
    });
    expect(sent).toHaveLength(1);
  });

  it('a different amount is not accepted', async () => {
    const { store, sent, deps } = setup();
    const p = await store.openHeyPayment(MARIA, 'year');
    const r = await processHeyPayment(deps, {
      id: 'tx-2',
      status: 'APPROVED',
      reference: p.reference,
      amountInCents: 100,
    });
    expect(r).toEqual({ status: 'failed', detail: 'amount mismatch' });
    expect((await store.getHeyState(MARIA)).status).toBe('none');
    expect(sent).toHaveLength(0);
  });

  it('a declined payment tells the person and activates nothing', async () => {
    const { store, sent, deps } = setup();
    const p = await store.openHeyPayment(MARIA, 'month');
    await processHeyPayment(deps, {
      id: 'tx-3',
      status: 'DECLINED',
      reference: p.reference,
      amountInCents: 1_990_000,
    });
    expect((await store.getHeyState(MARIA)).status).toBe('none');
    expect(firstText(sent)).toMatch(/^❌ Tu pago de \$ 19\.900 para Hey Pascal no fue aprobado/);
  });

  it('an unknown reference is rejected', async () => {
    const { deps } = setup();
    expect(
      await processHeyPayment(deps, { id: 'x', status: 'APPROVED', reference: 'HP-NOPE', amountInCents: 1 }),
    ).toEqual({
      status: 'rejected',
      detail: 'unknown reference HP-NOPE',
    });
  });
});
