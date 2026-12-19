import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { TransactionReportPage } from "@/components/reports/transaction-report-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/reports/sales")({
  ssr: false,
  beforeLoad: () => requireSession("/reports/sales"),
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead(
    "Sales report",
    "Sales invoices for a date range with received and outstanding amounts.",
  ),
  component: () => <TransactionReportPage type="sales" />,
});
