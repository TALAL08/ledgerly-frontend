import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

/** A product name that opens the list of its purchases. Plain text when the product is unknown. */
export function ProductLink({
  id,
  children,
  onClick,
}: {
  id: string | null | undefined;
  children: ReactNode;
  onClick?: () => void;
}) {
  if (!id) return <>{children}</>;
  return (
    <Link
      className="underline-offset-2 transition hover:text-primary hover:underline"
      onClick={() => onClick?.()}
      search={{ product: id }}
      title="Open product purchases"
      to="/reports/product-purchases"
    >
      {children}
    </Link>
  );
}
