import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { Provider } from "react-redux";
import store from "./store/store.js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { isNetworkError } from "./utils/networkMonitor";
import { initPwa } from "./pwa/install";

import { initTheme } from "./hooks/useTheme";
import apiClient from "./api/client";
import { installDiagnostics } from "./features/support/diagnostics";

initTheme();
initPwa();
// Remembers recent errors and failed API calls for Support bug reports
installDiagnostics(apiClient);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutes: keep data fresh but reduce redundant refetches
      refetchOnWindowFocus: false, // Don't refetch on tab switch by default
      retry: (failureCount, error) => {
        if (isNetworkError(error)) return failureCount < 4;
        return failureCount < 1;
      },
      refetchOnReconnect: true,
    },
  },
});

if (typeof window !== "undefined" && window.desktop) {
  const basePath = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");

  window.addEventListener(
    "error",
    (event) => {
      const target = event.target;

      if (
        target instanceof HTMLImageElement &&
        target.dataset.assetFallbackApplied !== "true"
      ) {
        const originalSrc = target.getAttribute("src");

        if (originalSrc && originalSrc.startsWith("/")) {
          event.preventDefault();
          event.stopPropagation();

          target.dataset.assetFallbackApplied = "true";
          target.src = `${basePath}${originalSrc.slice(1)}`;
        }
      }
    },
    true
  );
}

createRoot(document.getElementById("root")).render(
  // <StrictMode>
  <QueryClientProvider client={queryClient}>
    <Provider store={store}>
      <App />
    </Provider>
  </QueryClientProvider>
  // </StrictMode>
);
