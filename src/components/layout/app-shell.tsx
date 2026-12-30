import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  ChevronDown,
  CircleUserRound,
  BanknoteArrowDown,
  BanknoteArrowUp,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackageSearch,
  Settings2,
  Tags,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Truck,
  UserCog,
  UsersRound,
  X,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { signOut } from "@/services/auth/authSession";
import { userProfileQueryOptions } from "@/services/workspace/queryOptions";

const navigationSections = [
  {
    label: "Workspace",
    items: [{ label: "Overview", to: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Manage",
    items: [
      { label: "Sales", to: "/sales", icon: ArrowLeftRight },
      { label: "Purchases", to: "/purchases", icon: ShoppingBag },
      { label: "Customers", to: "/customers", icon: UsersRound },
      { label: "Vendors", to: "/vendors", icon: Truck },
      { label: "Products", to: "/products", icon: Package },
      { label: "Categories", to: "/categories", icon: Tags },
      { label: "Customer payments", to: "/payments/customers", icon: BanknoteArrowDown },
      { label: "Vendor payments", to: "/payments/vendors", icon: BanknoteArrowUp },
    ],
  },
  {
    label: "Reports",
    items: [
      { label: "Sales report", to: "/reports/sales", icon: TrendingUp },
      { label: "Purchase report", to: "/reports/purchases", icon: TrendingDown },
      { label: "Product purchases", to: "/reports/product-purchases", icon: PackageSearch },
      { label: "Sales & purchases", to: "/reports/sales-purchases", icon: BarChart3 },
      { label: "Customer ledger", to: "/reports/customer-ledger", icon: BookOpenCheck },
      { label: "Vendor ledger", to: "/reports/vendor-ledger", icon: BookOpen },
      { label: "Activity log", to: "/audit-logs", icon: Activity },
    ],
  },
];

const adminNavigationSection = {
  label: "Administration",
  items: [{ label: "Users", to: "/users", icon: UserCog }],
};

const allNavigationItems = [...navigationSections, adminNavigationSection].flatMap(
  (section) => section.items,
);

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: profile } = useQuery(userProfileQueryOptions());
  const sections =
    profile?.role === "SystemAdmin"
      ? [...navigationSections, adminNavigationSection]
      : navigationSections;
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const currentPage = allNavigationItems.find((item) => item.to === pathname);
  const pageTitle = pathname === "/settings" ? "Settings" : (currentPage?.label ?? "Workspace");

  async function handleSignOut() {
    await signOut();
    await navigate({ to: "/login", replace: true });
    // Don't leave this account's data cached for whoever signs in next.
    queryClient.clear();
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside
        className={`${mobileMenuOpen ? "flex" : "hidden"} fixed inset-y-0 left-0 z-40 w-[250px] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex`}
      >
        <div className="flex h-[84px] items-center justify-between border-b border-sidebar-border px-6">
          <div>
            <p className="text-[21px] font-semibold tracking-[-0.04em] text-sidebar-foreground">
              Ledgerly
            </p>
            <p className="mt-0.5 text-[11px] tracking-wide text-sidebar-foreground/55">
              SMALL BUSINESS
            </p>
          </div>
          <button
            aria-label="Close navigation"
            className="rounded-lg p-2 text-sidebar-foreground/70 hover:bg-sidebar-accent md:hidden"
            onClick={() => setMobileMenuOpen(false)}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-5">
          {sections.map((section) => (
            <div className="mb-6" key={section.label}>
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
                {section.label}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const active = pathname === item.to;
                  const Icon = item.icon;

                  return (
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-sidebar-accent text-sidebar-foreground shadow-sm"
                          : "text-sidebar-foreground/65 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
                      }`}
                      key={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      to={item.to}
                    >
                      <Icon
                        aria-hidden="true"
                        className={
                          active
                            ? "text-sidebar-primary"
                            : "text-sidebar-foreground/45 group-hover:text-sidebar-primary"
                        }
                        size={17}
                        strokeWidth={1.8}
                      />
                      <span>{item.label}</span>
                      {active && (
                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <Link
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${pathname === "/settings" ? "bg-sidebar-accent text-sidebar-foreground" : "text-sidebar-foreground/65 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"}`}
            onClick={() => setMobileMenuOpen(false)}
            to="/settings"
          >
            <Settings2
              aria-hidden="true"
              className="text-sidebar-foreground/45"
              size={17}
              strokeWidth={1.8}
            />
            Settings
            <ChevronDown className="ml-auto rotate-[-90deg] text-sidebar-foreground/35" size={14} />
          </Link>
          <button
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-sidebar-foreground/65 transition-colors hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
            onClick={handleSignOut}
            type="button"
          >
            <LogOut aria-hidden="true" className="text-sidebar-foreground/45" size={17} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="md:ml-[250px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-border/80 bg-background/90 px-5 backdrop-blur-md md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label="Open navigation"
              className="rounded-lg border border-border bg-card p-2 text-muted-foreground md:hidden"
              onClick={() => setMobileMenuOpen(true)}
              type="button"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold">{pageTitle}</p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">Ledgerly</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              aria-label="Sign out of Ledgerly"
              className="rounded-xl border border-border bg-card p-2 text-muted-foreground shadow-sm transition hover:bg-muted"
              onClick={handleSignOut}
              type="button"
            >
              <LogOut size={15} />
            </button>
            <Link
              className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-[12px] font-medium text-foreground shadow-sm transition hover:bg-muted"
              to="/settings"
            >
              <CircleUserRound className="text-muted-foreground" size={15} />
              <span className="max-w-[160px] truncate">{profile?.displayName || "My account"}</span>
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1480px] px-5 py-7 md:px-8 md:py-9">{children}</main>
      </div>
    </div>
  );
}
