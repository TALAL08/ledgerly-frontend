import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export type PartyKind = "customer" | "vendor";

export const ledgerPath = (kind: PartyKind) =>
  kind === "customer" ? "/reports/customer-ledger" : "/reports/vendor-ledger";

/** A customer or vendor name that opens their ledger. Plain text when there is no party (walk-in). */
export function PartyLink({
  kind,
  id,
  children,
  className = "",
}: {
  kind: PartyKind;
  id: string | null | undefined;
  children: ReactNode;
  className?: string;
}) {
  if (!id) return <span className={className}>{children}</span>;
  return (
    <Link
      className={`underline-offset-2 transition hover:text-primary hover:underline ${className}`}
      search={{ party: id }}
      title="Open ledger"
      to={ledgerPath(kind)}
    >
      {children}
    </Link>
  );
}
