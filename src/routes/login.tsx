import { useMutation } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CircleAlert, Wallet } from "lucide-react";

import { createPageHead } from "@/lib/page-head";
import { authService } from "@/services/auth/authService";
import { isAuthenticated, setSession } from "@/services/auth/authSession";

export const Route = createFileRoute("/login")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
  }),
  beforeLoad: () => {
    if (isAuthenticated()) {
      throw redirect({ to: "/dashboard" });
    }
  },
  head: createPageHead("Sign in", "Sign in to your Ledgerly workspace."),
  component: LoginRoute,
});

function LoginRoute() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const login = useMutation({
    mutationFn: () => {
      const value = identifier.trim();
      return authService.login(
        value.includes("@") ? { email: value, password } : { username: value, password },
      );
    },
    onSuccess: (tokens) => {
      setSession(tokens);
      const target = search.redirect?.startsWith("/") ? search.redirect : "/dashboard";
      void navigate({ to: target, replace: true });
    },
  });

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate();
  }

  const message = login.error?.message ?? "";

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-14 sm:px-12 lg:px-20">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Wallet aria-hidden="true" size={19} strokeWidth={1.9} />
            </span>
            <div>
              <p className="text-[17px] font-semibold tracking-[-0.04em]">Ledgerly</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Small business
              </p>
            </div>
          </div>

          <h1 className="mt-9 text-2xl font-semibold tracking-[-0.03em]">Sign in</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use the account created for your workspace to reach your business records.
          </p>

          {login.isError && (
            <div
              className="mt-6 flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3"
              role="alert"
            >
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-destructive"
                size={15}
              />
              <p className="text-xs leading-5 text-destructive">
                {message.startsWith("Invalid email or password")
                  ? "That username, email or password doesn't match an account."
                  : message || "We couldn't sign you in. Please try again."}
              </p>
            </div>
          )}

          <form className="mt-7 space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label className="mb-1.5 block text-xs font-semibold" htmlFor="login-email">
                Username or email
              </label>
              <input
                autoComplete="username"
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
                id="login-email"
                name="email"
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder="username or you@business.com"
                required
                type="text"
                value={identifier}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold" htmlFor="login-password">
                Password
              </label>
              <input
                autoComplete="current-password"
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
                id="login-password"
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your password"
                required
                type="password"
                value={password}
              />
            </div>
            <button
              className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={login.isPending}
              type="submit"
            >
              {login.isPending ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </div>

      <div className="hidden border-l border-border/70 bg-muted/40 lg:block">
        <div className="flex h-full flex-col justify-center px-16 xl:px-24">
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">
            Ledgerly workspace
          </p>
          <h2 className="mt-3 max-w-md text-3xl font-semibold leading-tight tracking-[-0.03em]">
            Small business, in better balance
          </h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
            Sales, purchases, customers, and stock — protected behind your owner sign-in, kept in
            sync with your connected API.
          </p>
          <dl className="mt-9 grid max-w-md grid-cols-2 gap-4 text-center">
            {[
              ["Real-time records", "Every screen reads live business data"],
              ["Owner-only access", "Your records stay behind your sign-in"],
            ].map(([title, detail]) => (
              <div
                className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm"
                key={title}
              >
                <dt className="text-xs font-semibold">{title}</dt>
                <dd className="mt-1 text-[11px] leading-5 text-muted-foreground">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
