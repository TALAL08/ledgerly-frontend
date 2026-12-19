export type TransactionReportType = "sales" | "purchases" | "all";

export interface TransactionReportRowDto {
  id: string;
  kind: "Sale" | "Purchase";
  number: string;
  date: string;
  party: string;
  total: number;
  discount: number;
  net: number;
  paid: number;
  balance: number;
  status: string;
}

export interface TransactionTotalsDto {
  count: number;
  net: number;
  paid: number;
  balance: number;
}

export interface TransactionReportDto {
  from: string;
  to: string;
  rows: TransactionReportRowDto[];
  summary: {
    sales: TransactionTotalsDto;
    purchases: TransactionTotalsDto;
    /** Sales net minus purchases net for the period. */
    difference: number;
  };
}
