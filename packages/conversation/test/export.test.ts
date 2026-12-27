import type { WalletExport } from '@cuentasbot/shared';
import { describe, expect, it } from 'vitest';
import type { Outgoing } from '../src/ports.js';
import { harness, show } from './harness.js';

const content = (o: Outgoing | undefined) =>
  JSON.parse((o as Extract<Outgoing, { type: 'document' }>).data.toString()) as WalletExport;

describe('export of the movements in the chat (ADR-091)', () => {
  it('sends the file asked for, or asks which one', async () => {
    const h = harness({ phone: '+573009998877', today: '2026-12-27' });
    h.store.data.hey = { enabled: true };
    await h.press('consent:yes');
    await h.press('hey:trial');
    expect(show(await h.say('mándame mis movimientos en Excel'))).toEqual([
      'No tienes movimientos anotados este mes.',
    ]);
    await h.say('gasté 20000 en taxi');
    await h.say('le presté 50 mil a Pedro');
    const user = (await h.store.getUserByPhone('+573009998877'))!;
    const taxi = h.store.data.wallet!.txs.find((t) => t.amount === 20_000)!;
    await h.store.saveWalletTx({ ...taxi, occurredOn: '2026-02-10' });

    const month = await h.say('mándame mis movimientos en Excel');
    expect(month[0]).toMatchObject({ type: 'document', filename: 'Movimientos.xlsx' });
    expect(content(month[0])).toMatchObject({ owner: user.fullName, from: '2026-12-01', to: '2026-12-27' });
    expect(content(month[0]).rows).toEqual([
      expect.objectContaining({ kind: 'loan_given', person: 'Pedro', account: 'Efectivo', amount: 50_000 }),
    ]);

    const ask = await h.say('mándame mis movimientos de este año');
    expect(show(ask)[0]).toMatch(/Tienes 2 movimientos este año.*\[Excel\] \[PDF\]/);
    const pdf = await h.press((ask[0] as Extract<Outgoing, { type: 'buttons' }>).buttons[1]!.id);
    expect(pdf[0]).toMatchObject({ filename: 'Movimientos.pdf' });
    expect(content(pdf[0]).rows.map((r) => [r.date, r.category])).toEqual([
      ['2026-02-10', 'Transporte'],
      ['2026-12-27', null],
    ]);
  });
});
