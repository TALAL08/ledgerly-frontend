import type { DocumentAppliedPaymentDto, DocumentStatus } from "@/types/sales.types";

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

export interface PurchaseDto {
  id: string;
  purchaseNumber: string;
  vendorId: string | null;
  vendorName: string;
  orderDate: string;
  dueDate: string;
  description: string;
  itemCount: number;
  status: DocumentStatus | "Received";
  discount: number;
  /** Labour and packing; already included in total. */
  labourPackingCost?: number;
  total: number;
  grandTotal: number;
  amountPaid: number;
  amountReceivedOnOrder: number;
  payable: number;
  paymentMethod: string;
  weightNote: string;
  /** Payment terms or status, e.g. "2 MONTH AND 15 DAYS", "CASH". */
  condition?: string;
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

export interface PurchaseCreateRequest {
  partyId?: string;
  description?: string;
  issueDate?: string;
  dueDate?: string;
  discount?: number;
  labourPackingCost?: number;
  paidAmount?: number;
  totalAmount?: number;
  paymentMethod?: string;
  weightNote?: string;
  condition?: string;
  items?: DocumentItemRequest[];
}

export interface DocumentPaymentRequest {
  paymentDate: string;
  method: string;
  amount: number;
}
