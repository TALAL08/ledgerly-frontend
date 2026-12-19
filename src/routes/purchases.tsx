import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { DocumentsPage, type DocumentViewData } from "@/components/workspace/documents-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";
import { productService } from "@/services/product/productService";
import { purchaseService } from "@/services/purchase/purchaseService";
import { vendorService } from "@/services/vendor/vendorService";
import type { PurchaseDto } from "@/types/purchase.types";
import type { ListParams } from "@/types/common.types";

export const Route = createFileRoute("/purchases")({
  ssr: false,
  beforeLoad: () => requireSession("/purchases"),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["purchases", "list", {}],
      queryFn: () => purchaseService.getAll({}),
    }),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Purchases", "Create purchase orders, track payables, and print slips."),
  component: PurchasesRoute,
});

function toViewData(purchase: PurchaseDto): DocumentViewData {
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
    paymentMethod: purchase.paymentMethod,
    itemCount: purchase.itemCount,
    total: purchase.total,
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

function PurchasesRoute() {
  return (
    <DocumentsPage
      config={{
        moduleKey: "purchases",
        title: "Purchases",
        description: "Order stock from vendors, pay fully or partially, and print order slips.",
        entityLabel: "purchase",
        addLabel: "New purchase",
        partyLabel: "Vendor",
        partyType: "Vendor",
        partyRequired: true,
        allowDescriptionOnly: false,
        remainingLabel: "Payable",
        showReceive: true,
        fetchParties: async () => {
          const result = await vendorService.getAll({});
          return result.items.map((vendor) => ({ id: vendor.id, name: vendor.name }));
        },
        fetchProducts: async () => {
          const result = await productService.getAll({});
          return result.items.map((product) => ({
            id: product.id,
            name: product.name,
            unitPrice: product.unitPrice,
            stockQuantity: product.stockQuantity,
          }));
        },
        fetchList: async (params: ListParams) => {
          const result = await purchaseService.getAll(params);
          return { items: result.items.map(toViewData), total: result.total };
        },
        fetchDetail: async (id: string) => toViewData(await purchaseService.getById(id)),
        create: (body: unknown) => purchaseService.create(body as never),
        update: (id: string, body: unknown) => purchaseService.update(id, body as never),
        softDelete: (id: string) => purchaseService.softDelete(id),
        recordPayment: (id: string, body) => purchaseService.recordPayment(id, body),
        receive: (id: string) => purchaseService.receive(id),
      }}
    />
  );
}
