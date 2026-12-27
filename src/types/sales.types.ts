export type DocumentStatus = "Paid" | "Partially Paid" | "Unpaid" | "Overdue";

export interface DocumentItemDto {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  weightKg: number;
  unitPrice: number;
  pricedByWeight: boolean;
  lineTotal: number;
}

export interface DocumentAppliedPaymentDto {
  paymentId: string;
  reference: string;
  paymentDate: string;
  method: string;
  /** Order = amount received/paid on the order form, Invoice = recorded on this document, Manual = Payment Records. */
  source: "Order" | "Invoice" | "Manual";
  paymentAmount: number;
  appliedAmount: number;
}

export interface SalesInvoiceDto {
  id: string;
  invoiceNumber: string;
  customerId: string | null;
  customerName: string;
  issueDate: string;
  dueDate: string;
  description: string;
  itemCount: number;
  status: DocumentStatus;
  discount: number;
  total: number;
  grandTotal: number;
  /** All payments applied to this invoice, from any screen. */
  amountPaid: number;
  /** The part of amountPaid entered as "Amount received" on the sales order itself. */
  amountReceivedOnOrder: number;
  receivable: number;
  paymentMethod: string;
  weightNote: string;
  deletedAt: string | null;
  items: DocumentItemDto[];
  payments: DocumentAppliedPaymentDto[];
}

export interface DocumentItemRequest {
  productId?: string;
  quantity: number;
  weightKg?: number;
  unitPrice: number;
  /** Purchases only: amount = weightKg × unitPrice. */
  pricedByWeight?: boolean;
}

export interface SalesCreateRequest {
  partyId?: string;
  description?: string;
  issueDate?: string;
  dueDate?: string;
  discount?: number;
  paidAmount?: number;
  totalAmount?: number;
  paymentMethod?: string;
  weightNote?: string;
  items?: DocumentItemRequest[];
}

export interface DocumentPaymentRequest {
  paymentDate: string;
  method: string;
  amount: number;
}
