import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { CircleAlert, CircleCheck, UserPlus } from "lucide-react";

import { ListSearchInput } from "@/components/common/list-controls";
import { AppShell } from "@/components/layout/app-shell";
import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";
import { userService } from "@/services/user/userService";
import { userProfileQueryOptions, usersListQueryOptions } from "@/services/workspace/queryOptions";
import { formatShortDate } from "@/utils/format";
import type { CreateUserRequest, UserRole } from "@/types/user.types";

export const Route = createFileRoute("/users")({
  beforeLoad: async ({ context }) => {
    requireSession("/users");
    const profile = await context.queryClient.ensureQueryData(userProfileQueryOptions());
    if (profile.role !== "SystemAdmin") {
      throw redirect({ to: "/dashboard" });
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(usersListQueryOptions()),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Users", "Create and review admin users for your Ledgerly workspace."),
  component: UsersRoute,
});

const emptyForm: CreateUserRequest = { displayName: "", username: "", email: "", password: "" };

const roleLabels: Record<UserRole, string> = {
  SystemAdmin: "System admin",
  Admin: "Admin",
};

const inputClass =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25";

function UsersRoute() {
  const queryClient = useQueryClient();
  const { data: users } = useSuspenseQuery(usersListQueryOptions());
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const shownUsers = term
    ? users.filter((user) =>
        [user.displayName, user.username, user.email].some((value) =>
          value?.toLowerCase().includes(term),
        ),
      )
    : users;
  const [form, setForm] = useState<CreateUserRequest>(emptyForm);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [localError, setLocalError] = useState("");
  const [created, setCreated] = useState("");

  const createUser = useMutation({
    mutationFn: (data: CreateUserRequest) => userService.createAdmin(data),
    onSuccess: async (user) => {
      setForm(emptyForm);
      setConfirmPassword("");
      setCreated(`${user.displayName} can now sign in as ${user.username ?? user.email ?? ""}.`);
      await queryClient.invalidateQueries({ queryKey: usersListQueryOptions().queryKey });
    },
  });

  function update<K extends keyof CreateUserRequest>(key: K, value: CreateUserRequest[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreated("");
    setLocalError("");
    if (!form.displayName.trim() || !form.username.trim()) {
      setLocalError("Name and username are required.");
      return;
    }
    if (form.password.length < 8) {
      setLocalError("Password must be at least 8 characters.");
      return;
    }
    if (form.password !== confirmPassword) {
      setLocalError("Passwords don't match.");
      return;
    }
    const email = form.email?.trim();
    createUser.mutate({
      displayName: form.displayName.trim(),
      username: form.username.trim(),
      password: form.password,
      ...(email ? { email } : {}),
    });
  }

  const error = localError || (createUser.isError ? createUser.error.message : "");

  return (
    <AppShell>
      <div className="space-y-7">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">
            Administration
          </p>
          <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
            Users
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Create admin users who can sign in and manage your business records.
          </p>
        </section>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <UserPlus aria-hidden="true" size={17} strokeWidth={1.8} />
              </span>
              <div>
                <h2 className="text-[13px] font-semibold">New admin user</h2>
                <p className="text-[11px] text-muted-foreground">They sign in with the username.</p>
              </div>
            </div>

            {error && (
              <div
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3"
                role="alert"
              >
                <CircleAlert
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-destructive"
                  size={15}
                />
                <p className="text-xs leading-5 text-destructive">{error}</p>
              </div>
            )}
            {created && (
              <div
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/10 px-4 py-3"
                role="status"
              >
                <CircleCheck
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-primary"
                  size={15}
                />
                <p className="text-xs leading-5 text-primary">{created}</p>
              </div>
            )}

            <form className="mt-5 space-y-4" noValidate onSubmit={handleSubmit}>
              <Field id="user-name" label="Full name">
                <input
                  autoComplete="name"
                  className={inputClass}
                  id="user-name"
                  maxLength={200}
                  onChange={(e) => update("displayName", e.target.value)}
                  required
                  value={form.displayName}
                />
              </Field>
              <Field id="user-username" label="Username">
                <input
                  autoCapitalize="none"
                  autoComplete="off"
                  className={inputClass}
                  id="user-username"
                  maxLength={50}
                  onChange={(e) => update("username", e.target.value)}
                  placeholder="letters, numbers, . _ -"
                  required
                  value={form.username}
                />
              </Field>
              <Field id="user-email" label="Email (optional)">
                <input
                  autoComplete="off"
                  className={inputClass}
                  id="user-email"
                  maxLength={200}
                  onChange={(e) => update("email", e.target.value)}
                  type="email"
                  value={form.email ?? ""}
                />
              </Field>
              <Field id="user-password" label="Password">
                <input
                  autoComplete="new-password"
                  className={inputClass}
                  id="user-password"
                  maxLength={128}
                  onChange={(e) => update("password", e.target.value)}
                  required
                  type="password"
                  value={form.password}
                />
              </Field>
              <Field id="user-password-confirm" label="Confirm password">
                <input
                  autoComplete="new-password"
                  className={inputClass}
                  id="user-password-confirm"
                  maxLength={128}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  type="password"
                  value={confirmPassword}
                />
              </Field>
              <button
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={createUser.isPending}
                type="submit"
              >
                {createUser.isPending ? "Creating…" : "Create admin user"}
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
            <div className="border-b border-border/70 px-5 py-4 sm:px-6">
              <h2 className="text-[13px] font-semibold">All users</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {term ? `${shownUsers.length} of ${users.length} users` : `${users.length} users`}
              </p>
              <div className="mt-3">
                <ListSearchInput
                  id="users-search"
                  label="Search users"
                  onChange={setSearch}
                  placeholder="Search by name, username or email"
                  value={search}
                />
              </div>
            </div>
            <div className="divide-y divide-border/60">
              {term && shownUsers.length === 0 && (
                <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                  No users match “{search.trim()}”.
                </p>
              )}
              {shownUsers.map((user) => (
                <article
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-4 sm:px-6"
                  key={user.id}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                  >
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium">{user.displayName}</p>
                    <p className="mt-1 truncate text-[10px] text-muted-foreground">
                      {[user.username && `@${user.username}`, user.email]
                        .filter(Boolean)
                        .join(" · ")}
                      {" · "}
                      added {formatShortDate(user.createdAt.slice(0, 10))}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      user.role === "SystemAdmin"
                        ? "bg-primary/10 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {roleLabels[user.role]}
                  </span>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}
