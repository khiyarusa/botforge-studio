import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import {
  ANALYTICS_DAU_PREFIX,
  analyticsDay,
  analyticsFromBotBackup,
  analyticsFunnelDropoffs,
  type AnalyticsSummary,
} from "../analytics/model";

interface AnalyticsDashboardDialogProps {
  onClose: () => void;
}

export function sampleAnalyticsBackupText(): string {
  return JSON.stringify({
    project: "Shop bot",
    updates: 40,
    errors: 2,
    tables: {
      "analytics:event:order_paid": "12",
      "analytics:event:cart_open": "30",
      "analytics:event:help": "5",
      "analytics:funnel:01:start": "20",
      "analytics:funnel:02:cart": "14",
      "analytics:funnel:03:pay": "12",
      [`${ANALYTICS_DAU_PREFIX}${analyticsDay(Date.now())}:aa11bb22`]: "1",
      [`${ANALYTICS_DAU_PREFIX}${analyticsDay(Date.now())}:cc33dd44`]: "1",
      [`${ANALYTICS_DAU_PREFIX}${analyticsDay(Date.now())}:ee55ff66`]: "1",
    },
  });
}

export function AnalyticsDashboardDialog({ onClose }: AnalyticsDashboardDialogProps) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [raw, setRaw] = useState("");
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function analyze(text = raw) {
    setError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setError(t.analytics.invalidJson);
      return;
    }
    const next = analyticsFromBotBackup(parsed);
    if (!next) {
      setError(t.analytics.invalidBackup);
      return;
    }
    setSummary(next);
  }

  function loadSample() {
    const sample = sampleAnalyticsBackupText();
    setRaw(sample);
    analyze(sample);
  }

  const eventEntries = summary ? Object.entries(summary.events).sort((a, b) => b[1] - a[1]) : [];
  const maxEvent = Math.max(1, ...eventEntries.map(([, count]) => count));
  const funnel = summary ? analyticsFunnelDropoffs(summary.funnel) : [];
  const maxFunnel = Math.max(1, ...funnel.map((item) => item.count));

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel analytics-dashboard-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="analytics-dashboard-title"
        aria-describedby="analytics-dashboard-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="analytics-dashboard-title">{t.analytics.title}</h2>
            <p id="analytics-dashboard-subtitle" className="panel-subtitle">
              {t.analytics.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.analytics.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body analytics-dashboard-body">
          <p className="field-hint">{t.analytics.privacyNote}</p>
          <div className="field">
            <label htmlFor="analytics-backup-json">{t.analytics.pasteBackup}</label>
            <textarea
              id="analytics-backup-json"
              className="backup-json"
              dir="ltr"
              rows={4}
              value={raw}
              onChange={(event) => setRaw(event.target.value)}
              placeholder={t.analytics.pastePlaceholder}
            />
          </div>
          <div className="backup-actions">
            <button type="button" className="primary-button" onClick={() => analyze()}>
              {t.analytics.analyze}
            </button>
            <button type="button" className="secondary-button" onClick={loadSample}>
              {t.analytics.loadSample}
            </button>
          </div>
          {error ? (
            <p className="backup-status backup-bad" role="alert">
              {error}
            </p>
          ) : null}
          {summary ? (
            <div className="analytics-dashboard-content" data-testid="analytics-dashboard-content">
              <div className="analytics-metrics">
                <div className="analytics-metric">
                  <span>{t.analytics.dau}</span>
                  <strong data-testid="analytics-dau">{summary.dau}</strong>
                </div>
                <div className="analytics-metric">
                  <span>{t.analytics.errorRate}</span>
                  <strong data-testid="analytics-error-rate">{summary.errorRate}%</strong>
                </div>
                <div className="analytics-metric">
                  <span>{t.analytics.events}</span>
                  <strong>{eventEntries.length}</strong>
                </div>
                <div className="analytics-metric">
                  <span>{t.analytics.funnelSteps}</span>
                  <strong>{funnel.length}</strong>
                </div>
              </div>
              <section>
                <h3>{t.analytics.eventsTitle}</h3>
                {eventEntries.length === 0 ? (
                  <p className="field-hint">{t.analytics.noData}</p>
                ) : (
                  <ul className="analytics-bars">
                    {eventEntries.map(([name, count]) => (
                      <li key={name}>
                        <span dir="ltr">{name}</span>
                        <div className="analytics-bar-track">
                          <div
                            className="analytics-bar-fill"
                            style={{ width: `${Math.max(4, (count / maxEvent) * 100)}%` }}
                          />
                        </div>
                        <strong>{count}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h3>{t.analytics.funnelTitle}</h3>
                {funnel.length === 0 ? (
                  <p className="field-hint">{t.analytics.noData}</p>
                ) : (
                  <ul className="analytics-bars analytics-funnel">
                    {funnel.map((item, index) => (
                      <li key={`${item.step}-${index}`}>
                        <span dir="ltr">
                          {index + 1}. {item.step}
                        </span>
                        <div className="analytics-bar-track">
                          <div
                            className="analytics-bar-fill funnel"
                            style={{ width: `${Math.max(4, (item.count / maxFunnel) * 100)}%` }}
                          />
                        </div>
                        <strong>
                          {item.count}
                          {index > 0 ? ` (−${item.dropoffPercent}%)` : ""}
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          ) : (
            <p className="side-empty">{t.analytics.empty}</p>
          )}
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.analytics.close}
          </button>
        </div>
      </div>
    </div>
  );
}
