import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { TransactionReportPage } from "@/components/reports/transaction-report-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/reports/purchases")({
  ssr: false,
  beforeLoad: () => requireSession("/reports/purchases"),
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead(
    "Purchase report",
    "Purchase orders for a date range with paid and outstanding amounts.",
  ),
  component: () => <TransactionReportPage type="purchases" />,
});
