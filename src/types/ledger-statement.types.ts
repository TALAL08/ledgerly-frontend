export interface LedgerStatementCustomer {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  openingBalance: number;
}

export interface LedgerStatementRow {
  date: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface LedgerStatementDto {
  customer: LedgerStatementCustomer;
  from: string;
  to: string;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  rows: LedgerStatementRow[];
}
