import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { TransactionReportPage } from "@/components/reports/transaction-report-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/reports/sales-purchases")({
  ssr: false,
  beforeLoad: () => requireSession("/reports/sales-purchases"),
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Sales & purchases", "Sales and purchases together for a date range."),
  component: () => <TransactionReportPage type="all" />,
});
