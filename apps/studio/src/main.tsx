import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/vazirmatn";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/noto-naskh-arabic/400.css";

import "@botforge/ui/styles.css";
import "@botforge/ui/text-layout.css";

import { App } from "./App";
import { ErrorBoundary } from "./errors/ErrorBoundary";
import "./styles.css";
import "./v6-shell-overlay.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element #root was not found in index.html");
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
