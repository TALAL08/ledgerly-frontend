import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { loadPaymentsPage, PaymentsPage } from "@/components/workspace/payments-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/payments/customers")({
  beforeLoad: () => requireSession("/payments/customers"),
  loader: ({ context }) => loadPaymentsPage(context.queryClient, "Customer"),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Customer payments", "Record money received from customers."),
  component: () => <PaymentsPage key="Customer" partyType="Customer" />,
});
