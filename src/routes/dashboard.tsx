import { useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { DashboardPage } from "@/components/workspace/dashboard-page";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";
import { dashboardQueryOptions } from "@/services/workspace/queryOptions";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: () => requireSession("/dashboard"),
  loader: ({ context }) => context.queryClient.ensureQueryData(dashboardQueryOptions()),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead(
    "Overview",
    "See Ledgerly sales, purchases, receivables, and payables at a glance.",
  ),
  component: DashboardRoute,
});

function DashboardRoute() {
  const { data: summary, refetch, isFetching } = useSuspenseQuery(dashboardQueryOptions());

  const refresh = async () => {
    const result = await refetch();
    if (result.isError) toast.error("Couldn't refresh the dashboard. Please try again.");
  };

  return <DashboardPage onRefresh={refresh} refreshing={isFetching} summary={summary} />;
}
