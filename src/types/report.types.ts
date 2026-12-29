export type TransactionReportType = "sales" | "purchases" | "all";

/** A product line on a report or ledger. Purchases with a known weight are priced per kg. */
export interface ReportItemDto {
  product: string;
  quantity: number;
  weightKg: number;
  price: number;
  priceUnit: "kg" | "unit";
}

export interface TransactionReportRowDto {
  id: string;
  kind: "Sale" | "Purchase";
  number: string;
  date: string;
  party: string;
  total: number;
  /** Purchases only; already included in total. */
  labourPackingCost?: number;
  discount: number;
  net: number;
  paid: number;
  balance: number;
  status: string;
  partyId: string | null;
  items: ReportItemDto[];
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
