import { purchaseService } from "@/services/purchase/purchaseService";
import { salesService } from "@/services/sales/salesService";
import type { PurchaseDto } from "@/types/purchase.types";
import type { ReportItemDto } from "@/types/report.types";
import type { SalesInvoiceDto } from "@/types/sales.types";

export type DocumentKind = "Sale" | "Purchase";

export const paymentMethods = ["Bank transfer", "Card", "Cash", "Cheque"] as const;

/** A sales invoice or purchase order in the one shape the screens show. */
export interface DocumentViewData {
  id: string;
  number: string;
  partyId: string | null;
  partyName: string;
  issueDate: string;
  dueDate: string;
  status: string;
  description: string;
  weightNote: string;
  condition: string;
  paymentMethod: string;
  itemCount: number;
  total: number;
  /** Purchases only; already included in total. */
  labourPackingCost: number;
  discount: number;
  grandTotal: number;
  /** Every payment applied to the document, from any screen. */
  amountPaid: number;
  /** The part entered as "Amount received/paid" on the order form; what the form edits. */
  amountReceivedOnOrder: number;
  remaining: number;
  deletedAt: string | null;
  payments: Array<{
    paymentId: string;
    reference: string;
    paymentDate: string;
    method: string;
    source: "Order" | "Invoice" | "Manual";
    paymentAmount: number;
    appliedAmount: number;
  }>;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    weightKg: number;
    unitPrice: number;
    /** The amount is kg × price per kg; otherwise quantity × unit price. */
    pricedByWeight: boolean;
    lineTotal: number;
  }>;
}

export function saleToView(sale: SalesInvoiceDto): DocumentViewData {
  return {
    id: sale.id,
    number: sale.invoiceNumber,
    partyId: sale.customerId,
    partyName: sale.customerName,
    issueDate: sale.issueDate,
    dueDate: sale.dueDate,
    status: sale.status,
    description: sale.description,
    weightNote: sale.weightNote,
    condition: "",
    paymentMethod: sale.paymentMethod,
    itemCount: sale.itemCount,
    total: sale.total,
    labourPackingCost: 0,
    discount: sale.discount,
    grandTotal: sale.grandTotal,
    amountPaid: sale.amountPaid,
    amountReceivedOnOrder: sale.amountReceivedOnOrder,
    remaining: sale.receivable,
    deletedAt: sale.deletedAt,
    items: sale.items,
    payments: sale.payments,
  };
}

export function purchaseToView(purchase: PurchaseDto): DocumentViewData {
  return {
    id: purchase.id,
    number: purchase.purchaseNumber,
    partyId: purchase.vendorId,
    partyName: purchase.vendorName,
    issueDate: purchase.orderDate,
    dueDate: purchase.dueDate,
    status: purchase.status,
    description: purchase.description,
    weightNote: purchase.weightNote,
    condition: purchase.condition ?? "",
    paymentMethod: purchase.paymentMethod,
    itemCount: purchase.itemCount,
    total: purchase.total,
    labourPackingCost: purchase.labourPackingCost ?? 0,
    discount: purchase.discount,
    grandTotal: purchase.grandTotal,
    amountPaid: purchase.amountPaid,
    amountReceivedOnOrder: purchase.amountReceivedOnOrder,
    remaining: purchase.payable,
    deletedAt: purchase.deletedAt,
    items: purchase.items,
    payments: purchase.payments,
  };
}

/** Purchase lines as the purchase report shows them: per kg, also when recorded per bag. */
export function purchaseReportItems(items: DocumentViewData["items"]): ReportItemDto[] {
  return items
    .map((item): ReportItemDto => {
      const base = {
        productId: item.productId,
        product: item.productName,
        quantity: item.quantity,
        weightKg: item.weightKg,
      };
      if (item.weightKg <= 0) return { ...base, price: item.unitPrice, priceUnit: "unit" };
      const price = item.pricedByWeight
        ? item.unitPrice
        : Math.round((item.lineTotal / item.weightKg) * 100) / 100;
      return { ...base, price, priceUnit: "kg" };
    })
    .sort((a, b) => a.product.localeCompare(b.product));
}

export async function fetchDocument(kind: DocumentKind, id: string): Promise<DocumentViewData> {
  return kind === "Sale"
    ? saleToView(await salesService.getById(id))
    : purchaseToView(await purchaseService.getById(id));
}
