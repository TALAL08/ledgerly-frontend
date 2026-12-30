export type TransactionReportType = "sales" | "purchases" | "all";

/** A product line on a report or ledger. Purchases with a known weight are priced per kg. */
export interface ReportItemDto {
  productId?: string | null;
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

/** One product line of a purchase, before the order's discount. */
export interface ProductPurchaseRowDto extends ReportItemDto {
  documentId: string;
  number: string;
  date: string;
  partyId: string | null;
  party: string;
  productId: string;
  amount: number;
  /** Of the whole purchase; on its first line only, so the column adds up. */
  labourPackingCost?: number;
}

export interface ProductPurchaseReportDto {
  rows: ProductPurchaseRowDto[];
  summary: {
    purchases: number;
    quantity: number;
    weightKg: number;
    amount: number;
    labourPackingCost?: number;
    /** Only lines with a weight count; null when there are none. */
    averagePricePerKg: number | null;
  };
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
