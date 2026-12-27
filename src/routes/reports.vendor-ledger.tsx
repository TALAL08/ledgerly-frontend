import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { PartyLedgerPage } from "@/components/reports/party-ledger-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/reports/vendor-ledger")({
  validateSearch: (search: Record<string, unknown>): { party?: string } =>
    typeof search["party"] === "string" ? { party: search["party"] } : {},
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
  component: LedgerRoute,
});

function LedgerRoute() {
  const { party } = Route.useSearch();
  return <PartyLedgerPage kind="vendor" partyId={party} />;
}
