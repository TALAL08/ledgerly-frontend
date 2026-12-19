import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { PartyLedgerPage } from "@/components/reports/party-ledger-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/reports/customer-ledger")({
  ssr: false,
  beforeLoad: () => requireSession("/reports/customer-ledger"),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead(
    "Customer ledger",
    "Review a customer's account with opening and closing balances.",
  ),
  component: () => <PartyLedgerPage kind="customer" />,
});
