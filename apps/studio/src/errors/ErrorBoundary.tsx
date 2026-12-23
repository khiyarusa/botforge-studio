import { Component, type ErrorInfo, type ReactNode } from "react";

import { loadSettings } from "../settings";
import { isRtlLocale } from "../i18n";
import { localizedError } from "./catalog";
import { downloadBugBundle, recordAnonymousCrash } from "./crash-reports";
import { buildSupportSummary, loadSupportLogs } from "../v4/support";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  copied: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, copied: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true, copied: false };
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
            onClick={() => {
              const summary = buildSupportSummary({
                appVersion: "4.0.0",
                locale,
                mode: loadSettings().mode,
                userReport: `${text.title} — ${text.message} — ${text.cause}`,
                logs: loadSupportLogs(),
              });
              void navigator.clipboard?.writeText(summary).then(
                () => this.setState({ copied: true }),
                () => undefined,
              );
            }}
          >
            {this.state.copied
              ? locale === "fa"
                ? "کپی شد!"
                : "Copied!"
              : locale === "fa"
                ? "کپی جزئیات برای پشتیبانی"
                : "Copy details for support"}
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
