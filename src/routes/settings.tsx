import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CircleUserRound, Globe2, Wallet } from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";
import { settingsQueryOptions, userProfileQueryOptions } from "@/services/workspace/queryOptions";

export const Route = createFileRoute("/settings")({
  beforeLoad: () => requireSession("/settings"),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(settingsQueryOptions()),
      context.queryClient.ensureQueryData(userProfileQueryOptions()),
    ]);
  },
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Settings", "Review your Ledgerly account and business details."),
  component: SettingsRoute,
});

function SettingsRoute() {
  const { data: settings } = useSuspenseQuery(settingsQueryOptions());
  const { data: profile } = useSuspenseQuery(userProfileQueryOptions());
  const sections = [
    {
      icon: CircleUserRound,
      title: "Your profile",
      description: "The account you're signed in with.",
      value: profile.displayName,
      subValue: profile.email || (profile.username ? `@${profile.username}` : "No email set"),
    },
    {
      icon: Wallet,
      title: "Business currency",
      description: "How Ledgerly presents money amounts.",
      value: settings.currency || "PKR",
      subValue: "Pakistani rupee",
    },
    {
      icon: Globe2,
      title: "Business name",
      description: "The name displayed for your business.",
      value: settings.businessName || "Not set yet",
      subValue: "Shown across Ledgerly",
    },
  ];

  return (
    <AppShell>
      <div className="space-y-7">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">
            Account
          </p>
          <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
            Settings
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Your account and business details.
          </p>
        </section>
        <section className="grid gap-3 lg:grid-cols-2">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <article
                className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm"
                key={section.title}
              >
                <div className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[13px] font-semibold">{section.title}</h2>
                    <p className="mt-1 text-[11px] text-muted-foreground">{section.description}</p>
                    <p className="mt-4 truncate text-sm font-medium">{section.value}</p>
                    <p className="mt-1 break-words text-[10px] leading-5 text-muted-foreground">
                      {section.subValue}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </AppShell>
  );
}
