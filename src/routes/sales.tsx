import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { DocumentsPage } from "@/components/workspace/documents-page";
import { createPageHead } from "@/lib/page-head";
import { fetchAllPages } from "@/services/api/fetchAllPages";
import { requireSession } from "@/services/auth/authSession";
import { customerService } from "@/services/customer/customerService";
import { productService } from "@/services/product/productService";
import { salesService } from "@/services/sales/salesService";
import { saleToView } from "@/services/workspace/documentView";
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
        fetchParties: async () => {
          const records = await fetchAllPages((params) => customerService.getAll(params));
          return records.map((customer) => ({
            id: customer.id,
            name: customer.name,
            company: customer.company,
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
          const result = await salesService.getAll(params);
          return { items: result.items.map(saleToView), total: result.total };
        },
        create: (body: unknown) => salesService.create(body as never),
        update: (id: string, body: unknown) => salesService.update(id, body as never),
        softDelete: (id: string) => salesService.softDelete(id),
      }}
    />
  );
}
