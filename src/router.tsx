import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ApiError } from "./services/api/apiClient";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // Created once at startup in src/main.tsx; the app runs entirely in the browser.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Retrying cannot fix a rejected sign-in, missing permission or invalid request; it only
        // delays the redirect to the login page. Other failures keep Query's default 3 retries.
        retry: (failureCount, error) =>
          !(
            error instanceof ApiError &&
            ["unauthorized", "forbidden", "validation", "configuration"].includes(error.kind)
          ) && failureCount < 3,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
