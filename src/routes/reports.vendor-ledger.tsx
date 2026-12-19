import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { PartyLedgerPage } from "@/components/reports/party-ledger-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/reports/vendor-ledger")({
  ssr: false,
  beforeLoad: () => requireSession("/reports/vendor-ledger"),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead(
    "Vendor ledger",
    "Review a vendor's account with opening and closing balances.",
  ),
  component: () => <PartyLedgerPage kind="vendor" />,
});
