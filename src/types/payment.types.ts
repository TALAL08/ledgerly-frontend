export interface PaymentAllocationDto {
  /** null when the amount settled the party's opening balance. */
  documentId: string | null;
  documentNumber: string;
  documentDate: string | null;
  amount: number;
}

export interface PaymentDto {
  id: string;
  reference: string;
  partyId: string | null;
  partyName: string;
  partyType: "Customer" | "Vendor";
  paymentDate: string;
  method: "Bank transfer" | "Card" | "Cash" | "Cheque";
  status: "Completed" | "Pending" | "Failed" | "Deleted";
  amount: number;
  /** Order = taken on a sales/purchase order, Invoice = recorded on a document, Manual = entered on a payment screen. */
  source: "Order" | "Invoice" | "Manual";
  sourceDocumentId: string | null;
  sourceDocumentNumber: string | null;
  allocatedAmount: number;
  /** Not yet applied to any document: customer credit / vendor advance. */
  unallocatedAmount: number;
  allocations: PaymentAllocationDto[];
}

export interface PaymentUpdateRequest {
  /** null keeps the current party; only Manual payments can move to another one. */
  partyId: string | null;
  paymentDate: string;
  method: PaymentDto["method"];
  amount: number;
}

export interface PaymentCreateRequest {
  partyId: string;
  partyType: "Customer" | "Vendor";
  paymentDate: string;
  method: PaymentDto["method"];
  amount: number;
}
