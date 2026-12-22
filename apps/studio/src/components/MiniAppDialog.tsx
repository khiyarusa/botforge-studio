import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import type { ProjectMiniApp } from "../ir/types";
import {
  defaultMiniApp,
  normalizeMiniApp,
  validateMiniApp,
  type MiniAppIssue,
} from "../miniapp/model";
import { renderMiniAppPreviewHtml } from "../miniapp/preview";
import {
  MINIAPP_DEVICES,
  MINIAPP_THEMES,
  normalizeMiniAppDevice,
  normalizeMiniAppTheme,
  type MiniAppDeviceId,
  type MiniAppThemeId,
} from "../miniapp/pro";

interface MiniAppDialogProps {
  miniApp?: ProjectMiniApp;
  onSave: (miniApp: ProjectMiniApp) => void;
  onClose: () => void;
}

function numberValue(value: number): string {
  return Number.isFinite(value) ? String(value) : "";
}

export function MiniAppDialog({ miniApp, onSave, onClose }: MiniAppDialogProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<ProjectMiniApp>(() => {
    return normalizeMiniApp(miniApp ?? defaultMiniApp()) ?? defaultMiniApp();
  });
  const [theme, setTheme] = useState<MiniAppThemeId>("classic");
  const [device, setDevice] = useState<MiniAppDeviceId>("phone");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const issues = validateMiniApp(draft);
  const issueMessages = (t.miniapp.issues as unknown as Record<string, string>) ?? {};

  function update<K extends keyof ProjectMiniApp>(key: K, value: ProjectMiniApp[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function issueText(issue: MiniAppIssue): string {
    return issueMessages[issue] ?? issue;
  }

  function handleSave() {
    if (issues.length > 0) {
      return;
    }
    const normalized = normalizeMiniApp(draft);
    if (!normalized) {
      return;
    }
    onSave(normalized);
    onClose();
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="advanced-panel miniapp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="miniapp-title"
        aria-describedby="miniapp-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <p className="eyebrow">{t.miniapp.button}</p>
            <h2 id="miniapp-title">{t.miniapp.title}</h2>
            <p id="miniapp-subtitle" className="panel-subtitle">
              {t.miniapp.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.miniapp.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body miniapp-layout">
          <div className="miniapp-form">
            <label className="sim-toggle miniapp-toggle">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(event) => update("enabled", event.target.checked)}
              />
              <span>{t.miniapp.enabledLabel}</span>
            </label>
            <p className="field-hint">{t.miniapp.enabledHint}</p>

            <div className="field">
              <label htmlFor="miniapp-title-input">{t.miniapp.fields.title}</label>
              <input
                id="miniapp-title-input"
                type="text"
                value={draft.title}
                maxLength={120}
                dir="auto"
                onChange={(event) => update("title", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="miniapp-heading-input">{t.miniapp.fields.heading}</label>
              <textarea
                id="miniapp-heading-input"
                value={draft.heading}
                maxLength={200}
                rows={2}
                dir="auto"
                onChange={(event) => update("heading", event.target.value)}
              />
            </div>

            <div className="miniapp-number-grid">
              <div className="field">
                <label htmlFor="miniapp-duration">{t.miniapp.fields.durationSeconds}</label>
                <input
                  id="miniapp-duration"
                  type="number"
                  min={5}
                  max={120}
                  step={1}
                  value={numberValue(draft.durationSeconds)}
                  onChange={(event) =>
                    update(
                      "durationSeconds",
                      event.target.value === "" ? Number.NaN : Number(event.target.value),
                    )
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="miniapp-points">{t.miniapp.fields.pointsPerTap}</label>
                <input
                  id="miniapp-points"
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={numberValue(draft.pointsPerTap)}
                  onChange={(event) =>
                    update(
                      "pointsPerTap",
                      event.target.value === "" ? Number.NaN : Number(event.target.value),
                    )
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="miniapp-leaderboard">{t.miniapp.fields.leaderboardSize}</label>
                <input
                  id="miniapp-leaderboard"
                  type="number"
                  min={1}
                  max={20}
                  step={1}
                  value={numberValue(draft.leaderboardSize)}
                  onChange={(event) =>
                    update(
                      "leaderboardSize",
                      event.target.value === "" ? Number.NaN : Number(event.target.value),
                    )
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="miniapp-color">{t.miniapp.fields.accentColor}</label>
                <div className="miniapp-color-row">
                  <input
                    id="miniapp-color"
                    type="color"
                    value={
                      /^#([0-9a-fA-F]{6})$/.test(draft.accentColor) ? draft.accentColor : "#5b3fd6"
                    }
                    onChange={(event) => update("accentColor", event.target.value)}
                  />
                  <input
                    type="text"
                    value={draft.accentColor}
                    aria-label={t.miniapp.fields.accentColorHex}
                    maxLength={7}
                    dir="ltr"
                    onChange={(event) => update("accentColor", event.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="miniapp-number-grid">
              <div className="field">
                <label htmlFor="miniapp-open-button">{t.miniapp.fields.openButton}</label>
                <input
                  id="miniapp-open-button"
                  type="text"
                  value={draft.openButton}
                  maxLength={40}
                  dir="auto"
                  onChange={(event) => update("openButton", event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="miniapp-submit-label">{t.miniapp.fields.submitLabel}</label>
                <input
                  id="miniapp-submit-label"
                  type="text"
                  value={draft.submitLabel}
                  maxLength={40}
                  dir="auto"
                  onChange={(event) => update("submitLabel", event.target.value)}
                />
              </div>
            </div>

            {issues.length > 0 ? (
              <div className="editor-alert editor-alert-error" role="alert">
                <ul className="miniapp-issues">
                  {issues.map((issue) => (
                    <li key={issue}>{issueText(issue)}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="field-hint">
              <Icon name="check" size={16} />
              <span>{t.miniapp.previewNote}</span>
            </p>
          </div>

          <section className="miniapp-preview-panel" aria-labelledby="miniapp-preview-title">
            <h3 id="miniapp-preview-title">{t.miniapp.previewTitle}</h3>
            <div className="miniapp-pro-controls">
              <div className="field">
                <label htmlFor="miniapp-theme-select">{t.miniapp.themeLabel}</label>
                <select
                  id="miniapp-theme-select"
                  value={theme}
                  onChange={(event) => setTheme(normalizeMiniAppTheme(event.target.value))}
                >
                  {(Object.keys(MINIAPP_THEMES) as MiniAppThemeId[]).map((id) => (
                    <option key={id} value={id}>
                      {(t.miniapp as unknown as Record<string, string>)[
                        `theme${id.charAt(0).toUpperCase()}${id.slice(1)}`
                      ] ?? id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span>{t.miniapp.deviceLabel}</span>
                <div className="segmented" role="group" aria-label={t.miniapp.deviceLabel}>
                  {(Object.keys(MINIAPP_DEVICES) as MiniAppDeviceId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`segment${device === id ? " active" : ""}`}
                      aria-pressed={device === id}
                      onClick={() => setDevice(normalizeMiniAppDevice(id))}
                    >
                      {(t.miniapp as unknown as Record<string, string>)[
                        MINIAPP_DEVICES[id].labelKey
                      ] ?? id}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div
              className="miniapp-device-stage"
              data-device={device}
              data-testid="miniapp-device-stage"
            >
              <iframe
                className="miniapp-preview-frame"
                title={t.miniapp.previewTitle}
                data-device={device}
                data-theme={theme}
                sandbox="allow-scripts"
                style={{
                  width: `min(100%, ${MINIAPP_DEVICES[device].width}px)`,
                  height: device === "phone" ? "560px" : "480px",
                }}
                srcDoc={renderMiniAppPreviewHtml(draft, { theme, device })}
              />
            </div>
            <p className="field-hint">{t.miniapp.offlineNote}</p>
            <p className="field-hint">{t.miniapp.authNote}</p>
            <p className="field-hint">{t.miniapp.paymentNote}</p>
          </section>
        </div>

        <div className="advanced-panel-footer miniapp-footer">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setDraft(defaultMiniApp())}
          >
            {t.miniapp.reset}
          </button>
          <div className="pack-dialog-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              {t.miniapp.done}
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={handleSave}
              disabled={issues.length > 0}
            >
              <Icon name="save" size={18} />
              <span>{t.miniapp.save}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
