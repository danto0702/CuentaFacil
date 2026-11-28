import { heyPaidText, type Outgoing, type Store } from '@cuentasbot/conversation';
import { formatCOP } from '@cuentasbot/shared';
import type { WompiTransaction } from '../payments/wompi.js';

/** Subscription payments carry references HP-…; CuentaFacil's charges keep theirs. */
export const isHeyReference = (reference: string) => reference.startsWith('HP-');

export interface HeyPaymentDeps {
  store: Pick<Store, 'heyPaymentByReference' | 'settleHeyPayment' | 'getHeyState' | 'getUser'>;
  /** Sends to the person, respecting the 24-hour window (runtime/held.ts). */
  send(to: { id: string; phone: string; fullName: string }, out: Outgoing[], what: string): Promise<unknown>;
}

/**
 * A verified Wompi event for a Hey Pascal payment (ADR-075): an approved one with the right amount adds the
 * paid time (hey_settle_payment, which also frees pending CuentaFacil configurations) and tells the person.
 * Returns how to mark the inbox row.
 */
export async function processHeyPayment(
  d: HeyPaymentDeps,
  tx: WompiTransaction,
): Promise<{ status: 'processed' | 'failed' | 'rejected'; detail?: string }> {
  const p = await d.store.heyPaymentByReference(tx.reference);
  if (!p) return { status: 'rejected', detail: `unknown reference ${tx.reference}` };
  const user = await d.store.getUser(p.userId);
  if (tx.status === 'APPROVED') {
    if (tx.amountInCents !== p.amount * 100) return { status: 'failed', detail: 'amount mismatch' };
    if (p.status === 'pending' && (await d.store.settleHeyPayment(p.reference, 'wompi', tx.id))) {
      const st = await d.store.getHeyState(p.userId);
      await d.send(
        user,
        [{ type: 'text', text: heyPaidText(p.product, st.endsAt) }],
        'la confirmación de tu pago',
      );
    }
  } else if (tx.status === 'DECLINED' || tx.status === 'ERROR' || tx.status === 'VOIDED') {
    await d.send(
      user,
      [
        {
          type: 'text',
          text: `❌ Tu pago de ${formatCOP(p.amount)} para Hey Pascal no fue aprobado. Puedes intentarlo de nuevo desde *mi suscripción* o escribir *soporte*.`,
        },
      ],
      'una novedad sobre tu pago',
    );
  }
  return { status: 'processed' };
}
