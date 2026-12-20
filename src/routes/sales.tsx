import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { DocumentsPage, type DocumentViewData } from "@/components/workspace/documents-page";
import { createPageHead } from "@/lib/page-head";
import { fetchAllPages } from "@/services/api/fetchAllPages";
import { requireSession } from "@/services/auth/authSession";
import { customerService } from "@/services/customer/customerService";
import { productService } from "@/services/product/productService";
import { salesService } from "@/services/sales/salesService";
import type { SalesInvoiceDto } from "@/types/sales.types";
import type { ListParams } from "@/types/common.types";

export const Route = createFileRoute("/sales")({
  beforeLoad: () => requireSession("/sales"),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["sales", "list", {}],
      queryFn: () => salesService.getAll({}),
    }),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Sales", "Create, edit, and track customer invoices in Ledgerly."),
  component: SalesRoute,
});

function toViewData(sale: SalesInvoiceDto): DocumentViewData {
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

function SalesRoute() {
  return (
    <DocumentsPage
      config={{
        moduleKey: "sales",
        title: "Sales",
        description: "Create invoices, take full or partial payments, and print sales slips.",
        entityLabel: "sale",
        addLabel: "New sale",
        partyLabel: "Customer",
        partyType: "Customer",
        partyRequired: false,
        allowDescriptionOnly: true,
        remainingLabel: "Receivable",
        showReceive: false,
        fetchParties: async () => {
          const records = await fetchAllPages((params) => customerService.getAll(params));
          return records.map((customer) => ({ id: customer.id, name: customer.name }));
        },
        fetchProducts: async () => {
          const records = await fetchAllPages((params) => productService.getAll(params));
          return records.map((product) => ({
            id: product.id,
            name: product.name,
            unitPrice: product.unitPrice,
            stockQuantity: product.stockQuantity,
          }));
        },
        fetchList: async (params: ListParams) => {
          const result = await salesService.getAll(params);
          return { items: result.items.map(toViewData), total: result.total };
        },
        fetchDetail: async (id: string) => toViewData(await salesService.getById(id)),
        create: (body: unknown) => salesService.create(body as never),
        update: (id: string, body: unknown) => salesService.update(id, body as never),
        softDelete: (id: string) => salesService.softDelete(id),
        recordPayment: (id: string, body) => salesService.recordPayment(id, body),
      }}
    />
  );
}
