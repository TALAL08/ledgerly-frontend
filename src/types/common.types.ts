import type { ApiQueryParams } from "@/services/api/apiClient";

export type ListParams = ApiQueryParams;

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface WorkspaceListRow {
  id: string;
  primary: string | null;
  secondary: string;
  reference: string;
  activity: string;
  status: string;
  amount: number;
  /** Shown in an extra column when the list sets `partyColumn`. */
  party?: string;
  partyDetail?: string | undefined;
  /** Makes the customer or vendor name open their ledger. */
  ledger?: { kind: "customer" | "vendor"; id: string | null } | undefined;
  /** On the product list, the product whose purchases the name opens. */
  productId?: string | undefined;
  /** Money movement for payments: "in" is received (customers), "out" is paid (vendors). */
  direction?: "in" | "out" | undefined;
}

export interface WorkspacePageData {
  total: number;
  rows: WorkspaceListRow[];
  /** Header of an optional customer/vendor column, e.g. on Payments. */
  partyColumn?: string;
}

export interface DashboardActivityDto {
  id: string;
  reference: string;
  party: string;
  kind: "Sale" | "Purchase" | "Payment";
  partyType?: "Customer" | "Vendor";
  date: string;
  status: string;
  amount: number;
}

export interface DashboardSummaryDto {
  monthlySales: number;
  salesChangePercent: number;
  outstandingReceivables: number;
  overdueInvoices: number;
  vendorPayables: number;
  monthlyPurchases: number;
  purchasesChangePercent: number;
  weeklySales: number[];
  weeklySalesAmount: number[];
  /** ISO dates (yyyy-mm-dd) matching weeklySalesAmount, oldest first; the last one is today. */
  weeklySalesDates?: string[];
  /** Sales over all of last month, which salesChangePercent compares this month against. */
  previousPeriodSales?: number;
  previousPeriodPurchases: number;
  previousPeriodFrom?: string;
  previousPeriodTo?: string;
  recentActivity: DashboardActivityDto[];
  /** How many customers owe money; topReceivables holds at most the 50 largest. */
  receivableCustomerCount: number;
  topReceivables: DashboardBalanceDto[];
  /** Same for vendors you owe. */
  payableVendorCount: number;
  topPayables: DashboardBalanceDto[];
  generatedAt: string;
}

export interface DashboardBalanceDto {
  id: string;
  name: string;
  company: string | null;
  balance: number;
}

export interface BusinessSettingsDto {
  businessName: string;
  currency: string;
  timezone: string;
}

export interface LedgerEntryDto {
  id: string;
  date: string;
  description: string;
  reference: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface ReportRowDto {
  id: string;
  label: string;
  detail: string;
  date: string;
  status: string;
  amount: number;
}
