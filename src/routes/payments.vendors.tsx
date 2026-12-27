import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { loadPaymentsPage, PaymentsPage } from "@/components/workspace/payments-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/payments/vendors")({
  beforeLoad: () => requireSession("/payments/vendors"),
  loader: ({ context }) => loadPaymentsPage(context.queryClient, "Vendor"),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Vendor payments", "Record money paid to vendors."),
  component: () => <PaymentsPage key="Vendor" partyType="Vendor" />,
});
