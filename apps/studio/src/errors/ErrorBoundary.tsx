import { Component, type ErrorInfo, type ReactNode } from "react";

import { loadSettings } from "../settings";
import { isRtlLocale } from "../i18n";
import { localizedError } from "./catalog";
import { downloadBugBundle, recordAnonymousCrash } from "./crash-reports";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    recordAnonymousCrash(error, "render-crash", info.componentStack ? "component" : "app");
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    const locale = loadSettings().locale;
    const text = localizedError("render-crash", locale);
    const dir = isRtlLocale(locale) ? "rtl" : "ltr";
    return (
      <main className="app-main error-boundary-screen" dir={dir}>
        <section className="editor-alert editor-alert-error" role="alert">
          <div>
            <h1>{text.title}</h1>
            <p>{text.message}</p>
            <p>{text.cause}</p>
            <p>{text.fix}</p>
          </div>
        </section>
        <div className="alert-actions">
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>
            {text.fix}
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => downloadBugBundle(`${text.title}\n${text.message}\n${text.cause}`)}
          >
            {locale === "fa" ? "دریافت بسته گزارش باگ" : "Download bug bundle"}
          </button>
        </div>
      </main>
    );
  }
}
