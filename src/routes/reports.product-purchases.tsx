import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { ProductPurchasesPage } from "@/components/reports/product-purchases-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/reports/product-purchases")({
  validateSearch: (search: Record<string, unknown>): { product?: string } =>
    typeof search["product"] === "string" ? { product: search["product"] } : {},
  beforeLoad: () => requireSession("/reports/product-purchases"),
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead(
    "Product purchases",
    "Every purchase of a product with vendor, kg and price.",
  ),
  component: ProductPurchasesRoute,
});

function ProductPurchasesRoute() {
  const { product } = Route.useSearch();
  return <ProductPurchasesPage productId={product} />;
}
