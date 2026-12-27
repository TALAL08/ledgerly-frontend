import { createFileRoute, redirect } from "@tanstack/react-router";

// Payments are split into a customer and a vendor screen; keep old links working.
export const Route = createFileRoute("/payments/")({
  beforeLoad: () => {
    throw redirect({ to: "/payments/customers", replace: true });
  },
});
