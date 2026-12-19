import { createFileRoute, redirect } from "@tanstack/react-router";

import { createPageHead } from "@/lib/page-head";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
  head: createPageHead(
    "Small business, in better balance",
    "Manage sales, purchases, customers, and stock with Ledgerly.",
  ),
});
