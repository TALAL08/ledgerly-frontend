import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { DocumentsPage } from "@/components/workspace/documents-page";
import { createPageHead } from "@/lib/page-head";
import { fetchAllPages } from "@/services/api/fetchAllPages";
import { requireSession } from "@/services/auth/authSession";
import { productService } from "@/services/product/productService";
import { purchaseService } from "@/services/purchase/purchaseService";
import { vendorService } from "@/services/vendor/vendorService";
import { purchaseToView } from "@/services/workspace/documentView";
import type { ListParams } from "@/types/common.types";

export const Route = createFileRoute("/purchases")({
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
        showCondition: true,
        showItems: true,
        singleProduct: true,
        showLabourPackingCost: true,
        allowDescriptionOnly: false,
        remainingLabel: "Payable",
        fetchParties: async () => {
          const records = await fetchAllPages((params) => vendorService.getAll(params));
          return records.map((vendor) => ({
            id: vendor.id,
            name: vendor.name,
            company: vendor.company,
          }));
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
          const result = await purchaseService.getAll(params);
          return { items: result.items.map(purchaseToView), total: result.total };
        },
        create: (body: unknown) => purchaseService.create(body as never),
        update: (id: string, body: unknown) => purchaseService.update(id, body as never),
        softDelete: (id: string) => purchaseService.softDelete(id),
      }}
    />
  );
}
