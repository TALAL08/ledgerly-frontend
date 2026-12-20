import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";

import { getRouter } from "./router";
import { onSessionExpired } from "./services/auth/authSession";
import "./styles.css";

const router = getRouter();

// The refresh token is no longer accepted: send the user to sign in, then come back here.
onSessionExpired(() => {
  const { pathname, href } = router.state.location;
  if (pathname === "/login") return;
  toast.info("Your session has ended. Please sign in again.", { id: "session-expired" });
  void router
    .navigate({ to: "/login", search: { redirect: href }, replace: true })
    // Drop the previous session's cached data once its pages have unmounted.
    .then(() => router.options.context.queryClient.clear());
});

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing #root element in index.html");

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
