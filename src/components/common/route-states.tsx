import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { ApiError } from "@/services/api/apiClient";

export function RouteErrorState({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  // The session ended and the app is already redirecting to the login page.
  if (error instanceof ApiError && error.kind === "unauthorized") {
    return <div className="min-h-screen bg-background" />;
  }
  const message = error instanceof Error ? error.message : "Please try again in a moment.";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <section className="max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Ledgerly</p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">This page couldn’t load</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{message}</p>
        <button
          className="mt-6 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
          onClick={() => {
            router.invalidate();
            reset();
          }}
          type="button"
        >
          Try again
        </button>
      </section>
    </main>
  );
}

export function RouteNotFoundState() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <section className="max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Ledgerly</p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          That page doesn’t exist in this workspace.
        </p>
        <Link
          className="mt-6 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
          to="/dashboard"
        >
          Go to dashboard
        </Link>
      </section>
    </main>
  );
}
