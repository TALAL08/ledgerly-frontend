import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";
import { auditPageQueryOptions } from "@/services/workspace/queryOptions";
import { formatShortDate } from "@/utils/format";

export const Route = createFileRoute("/audit-logs")({
  ssr: false,
  beforeLoad: () => requireSession("/audit-logs"),
  loader: ({ context }) => context.queryClient.ensureQueryData(auditPageQueryOptions()),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Activity log", "Review recent changes and business activity in Ledgerly."),
  component: ActivityRoute,
});

function ActivityRoute() {
  const { data } = useSuspenseQuery(auditPageQueryOptions());

  return (
    <AppShell>
      <div className="space-y-7">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">Review</p>
          <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
            Activity log
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            A clear timeline of recent activity across your business workspace.
          </p>
        </section>
        <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <div className="border-b border-border/70 px-5 py-4 sm:px-6">
            <h2 className="text-[13px] font-semibold">Recent changes</h2>
            <p className="mt-1 text-[11px] text-muted-foreground">{data.total} recent entries</p>
          </div>
          <div className="divide-y divide-border/60">
            {data.items.map((item) => (
              <article
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-4 sm:px-6"
                key={item.id}
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                >
                  {item.actor.slice(0, 1)}
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-medium">{item.action}</p>
                  <p className="mt-1 truncate text-[10px] text-muted-foreground">
                    {item.entity} · {item.entityId} · {item.actor}
                  </p>
                </div>
                <time
                  className="text-right text-[10px] text-muted-foreground"
                  dateTime={item.occurredAt}
                >
                  {formatShortDate(item.occurredAt.slice(0, 10))}
                </time>
              </article>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
