import type { IsoDate } from './dates.js';

export type MovementKind =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'loan_given'
  | 'loan_received'
  | 'repayment_in'
  | 'repayment_out';

export type ExportFormat = 'xlsx' | 'pdf';

/** What a person takes out of their Wallet, with names instead of ids (ADR-091). */
export interface WalletExport {
  owner: string;
  from: IsoDate;
  to: IsoDate;
  rows: {
    date: IsoDate;
    kind: MovementKind;
    description: string;
    category: string | null;
    person: string | null;
    account: string;
    toAccount: string | null;
    amount: number;
  }[];
}
