import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { APP_VERSION } from "../app-info";
import { PRIVACY_SECTIONS } from "../v5/privacy";
import { LOCALE_NAMES, SUPPORTED_LOCALES, interpolate, useI18n, type Locale } from "../i18n";
import { localizedPluginText, type PluginManifest } from "@botforge/blocks";

import type {
  AppSettings,
  BlockPalette,
  FontChoice,
  TextSize,
  Theme,
  UpdateChannel,
} from "../settings";
import type { CalendarMode } from "../format";
import type { StudioMode } from "../v4/modes";
import { RELEASES_PAGE_URL, checkForUpdates, type UpdateCheckResult } from "../updates";
import { downloadBugBundle } from "../errors/crash-reports";
import { BugReportDialog } from "./BugReportDialog";
import { ProgressCreature } from "./ProgressCreature";
import { PackManagerDialog } from "./PackManagerDialog";
import {
  buildSupportSummary,
  clearSupportLogs,
  loadSupportLogs,
  showLogsForMode,
  type SupportLogEntry,
} from "../v4/support";

interface AdvancedPanelProps {
  settings: AppSettings;
  projectCount?: number;
  projectOpen?: boolean;
  plugins?: readonly PluginManifest[];
  onInstallPlugin?: (rawText: string) => { ok: boolean; errors: string[] };
  onRemovePlugin?: (pluginId: string) => void;
  onChange: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
  onReset: () => void;
  onOpenBackup?: () => void;
}

const themeOptions: ReadonlyArray<{ value: Theme; labelKey: "themeLight" | "themeDark" }> = [
  { value: "light", labelKey: "themeLight" },
  { value: "dark", labelKey: "themeDark" },
];

const textSizeOptions: ReadonlyArray<{
  value: TextSize;
  labelKey: "sizeNormal" | "sizeLarge" | "sizeXLarge";
}> = [
  { value: "normal", labelKey: "sizeNormal" },
  { value: "large", labelKey: "sizeLarge" },
  { value: "xlarge", labelKey: "sizeXLarge" },
];

const fontOptions: ReadonlyArray<{
  value: FontChoice;
  labelKey:
    "fontAuto" | "fontInter" | "fontVazirmatn" | "fontIbmPlex" | "fontNotoNaskh" | "fontJetBrains";
}> = [
  { value: "auto", labelKey: "fontAuto" },
  { value: "inter", labelKey: "fontInter" },
  { value: "vazirmatn", labelKey: "fontVazirmatn" },
  { value: "ibm-plex", labelKey: "fontIbmPlex" },
  { value: "noto-naskh", labelKey: "fontNotoNaskh" },
  { value: "jetbrains-mono", labelKey: "fontJetBrains" },
];

export function AdvancedPanel({
  settings,
  projectCount = 0,
  projectOpen = false,
  plugins = [],
  onInstallPlugin,
  onRemovePlugin,
  onChange,
  onClose,
  onReset,
  onOpenBackup = undefined,
}: AdvancedPanelProps) {
  const { t, locale, date } = useI18n();
  const pluginThemes = plugins.flatMap((plugin) => plugin.themes ?? []);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  const [packsOpen, setPacksOpen] = useState(false);
  const [showAll, setShowAll] = useState(settings.mode !== "beginner");
  const showAdvanced = settings.mode !== "beginner" || showAll;
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [supportNotice, setSupportNotice] = useState<string | null>(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const [logs, setLogs] = useState<SupportLogEntry[]>([]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  async function handleCheckUpdates() {
    setUpdateChecking(true);
    try {
      setUpdateResult(await checkForUpdates(APP_VERSION));
    } finally {
      setUpdateChecking(false);
    }
  }

  useEffect(() => {
    if (bugReportOpen || packsOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );

      if (!focusable || focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, bugReportOpen, packsOpen]);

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
        className="advanced-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="advanced-title"
        aria-describedby="advanced-subtitle"
        ref={dialogRef}
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="advanced-title">{t.advanced.title}</h2>
            <p id="advanced-subtitle" className="panel-subtitle">
              {t.advanced.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeButtonRef}
            onClick={onClose}
            aria-label={t.advanced.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body">
          <section className="settings-group" aria-labelledby="settings-mode">
            <h3 id="settings-mode">{t.advanced.studioMode}</h3>
            <div className="settings-field">
              <label htmlFor="studio-mode-select">{t.advanced.studioMode}</label>
              <select
                id="studio-mode-select"
                value={settings.mode}
                onChange={(event) => onChange({ mode: event.target.value as StudioMode })}
              >
                <option value="beginner">{t.advanced.modeBeginner}</option>
                <option value="creator">{t.advanced.modeCreator}</option>
                <option value="pro">{t.advanced.modePro}</option>
              </select>
              <small className="field-hint">{t.advanced.modeHint}</small>
            </div>
            {settings.mode === "beginner" ? (
              <button
                type="button"
                className="text-button"
                onClick={() => setShowAll((value) => !value)}
              >
                {showAll ? t.advanced.hideMoreSettings : t.advanced.showMoreSettings}
              </button>
            ) : null}
          </section>
          <section className="settings-group" aria-labelledby="settings-appearance">
            <h3 id="settings-appearance">{t.advanced.appearance}</h3>

            <fieldset className="settings-field">
              <legend>{t.advanced.theme}</legend>
              <div className="segmented">
                {themeOptions.map((option) => (
                  <label key={option.value} className="segment">
                    <input
                      type="radio"
                      name="theme"
                      value={option.value}
                      checked={settings.theme === option.value}
                      onChange={() => onChange({ theme: option.value })}
                    />
                    <span>{t.advanced[option.labelKey]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="settings-field">
              <label htmlFor="language-select">{t.advanced.language}</label>
              <select
                id="language-select"
                value={settings.locale}
                onChange={(event) => onChange({ locale: event.target.value as Locale })}
              >
                {SUPPORTED_LOCALES.map((code) => (
                  <option key={code} value={code}>
                    {LOCALE_NAMES[code]}
                  </option>
                ))}
              </select>
              <small className="field-hint">{t.advanced.languageHint}</small>
            </div>

            {showAdvanced && pluginThemes.length > 0 ? (
              <div className="settings-field">
                <label htmlFor="plugin-theme-select">{t.advanced.pluginTheme}</label>
                <select
                  id="plugin-theme-select"
                  value={settings.pluginTheme}
                  onChange={(event) => onChange({ pluginTheme: event.target.value })}
                >
                  <option value="">{t.advanced.pluginThemeDefault}</option>
                  {pluginThemes.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {localizedPluginText(theme.name, locale)}
                    </option>
                  ))}
                </select>
                <small className="field-hint">{t.advanced.pluginThemeHint}</small>
              </div>
            ) : null}

            {showAdvanced ? (
              <div className="settings-field">
                <label htmlFor="font-select">{t.advanced.font}</label>
                <select
                  id="font-select"
                  value={settings.font}
                  onChange={(event) => onChange({ font: event.target.value as FontChoice })}
                >
                  {fontOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t.advanced[option.labelKey]}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </section>

          <section className="settings-group" aria-labelledby="settings-reading">
            <h3 id="settings-reading">{t.advanced.reading}</h3>

            <fieldset className="settings-field">
              <legend>{t.advanced.textSize}</legend>
              <div className="segmented">
                {textSizeOptions.map((option) => (
                  <label key={option.value} className="segment">
                    <input
                      type="radio"
                      name="text-size"
                      value={option.value}
                      checked={settings.textSize === option.value}
                      onChange={() => onChange({ textSize: option.value })}
                    />
                    <span>{t.advanced[option.labelKey]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(event) => onChange({ highContrast: event.target.checked })}
              />
              <span>
                <strong>{t.advanced.contrast}</strong>
                <small>{t.advanced.contrastHint}</small>
              </span>
            </label>

            <fieldset className="settings-field">
              <legend>{t.advanced.colorblind}</legend>
              <div className="segmented">
                {(
                  [
                    { value: "default", label: t.advanced.colorblindDefault },
                    { value: "colorblind", label: t.advanced.colorblind },
                  ] as ReadonlyArray<{ value: BlockPalette; label: string }>
                ).map((option) => (
                  <label key={option.value} className="segment">
                    <input
                      type="radio"
                      name="block-palette"
                      value={option.value}
                      checked={settings.blockPalette === option.value}
                      onChange={() => onChange({ blockPalette: option.value })}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
              <small className="field-hint">{t.advanced.colorblindHint}</small>
            </fieldset>
          </section>

          <section className="settings-group" aria-labelledby="settings-motion">
            <h3 id="settings-motion">{t.advanced.editorTools}</h3>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={settings.showEditorTools}
                onChange={(event) => onChange({ showEditorTools: event.target.checked })}
              />
              <span>
                <strong>{t.advanced.showEditorTools}</strong>
                <small>{t.advanced.showEditorToolsHint}</small>
              </span>
            </label>
          </section>

          <section className="settings-group" aria-labelledby="settings-motion">
            <h3 id="settings-motion">{t.advanced.motion}</h3>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={settings.motion !== "on" || settings.reduceMotion}
                onChange={(event) =>
                  onChange({
                    reduceMotion: event.target.checked,
                    motion: event.target.checked ? "reduced" : "on",
                  })
                }
              />
              <span>
                <strong>{t.advanced.reduceMotion}</strong>
                <small>{t.advanced.reduceMotionHint}</small>
              </span>
            </label>

            <div className="settings-field">
              <label htmlFor="motion-mode-select">{t.advanced.motionMode}</label>
              <select
                id="motion-mode-select"
                value={settings.motion}
                onChange={(event) => {
                  const motion = event.target.value as "on" | "reduced" | "off";
                  onChange({ motion, reduceMotion: motion !== "on" });
                }}
              >
                <option value="on">{t.advanced.motionOn}</option>
                <option value="reduced">{t.advanced.motionReduced}</option>
                <option value="off">{t.advanced.motionOff}</option>
              </select>
              <small className="field-hint">{t.advanced.motionModeHint}</small>
            </div>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={settings.persianNumerals}
                onChange={(event) => onChange({ persianNumerals: event.target.checked })}
              />
              <span>
                <strong>{t.advanced.persianNumerals}</strong>
                <small>{t.advanced.persianNumeralsHint}</small>
              </span>
            </label>
            <div className="settings-field">
              <label htmlFor="calendar-select">{t.advanced.calendar}</label>
              <select
                id="calendar-select"
                value={settings.calendar}
                onChange={(event) => onChange({ calendar: event.target.value as CalendarMode })}
              >
                <option value="auto">{t.advanced.calendarAuto}</option>
                <option value="jalali">{t.advanced.calendarJalali}</option>
                <option value="gregorian">{t.advanced.calendarGregorian}</option>
              </select>
              <small className="field-hint">{t.advanced.calendarHint}</small>
              <p className="calendar-preview" data-testid="calendar-preview">
                {interpolate(t.advanced.today, { date: date(new Date().toISOString()) })}
              </p>
            </div>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={settings.gentleSounds}
                onChange={(event) => onChange({ gentleSounds: event.target.checked })}
              />
              <span>
                <strong>{t.advanced.gentleSounds}</strong>
                <small>{t.advanced.gentleSoundsHint}</small>
              </span>
            </label>
          </section>

          <section className="settings-group" aria-labelledby="settings-privacy">
            <h3 id="settings-privacy">{t.advanced.privacy}</h3>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={settings.crashReportsOptIn}
                onChange={(event) => onChange({ crashReportsOptIn: event.target.checked })}
              />
              <span>
                <strong>{t.advanced.crashReports}</strong>
                <small>{t.advanced.crashReportsHint}</small>
              </span>
            </label>
            <button
              type="button"
              className="secondary-button"
              onClick={() => downloadBugBundle("BotForge Studio diagnostic bundle")}
            >
              <Icon name="bug" size={18} />
              <span>{t.advanced.bugBundle}</span>
            </button>
            <details className="privacy-page-details">
              <summary>{locale === "fa" ? "صفحه حریم خصوصی" : "Privacy page"}</summary>
              {PRIVACY_SECTIONS.map((section) => (
                <div key={section.id} className="privacy-section">
                  <strong>{section.title[locale === "fa" ? "fa" : "en"]}</strong>
                  <p>{section.body[locale === "fa" ? "fa" : "en"]}</p>
                </div>
              ))}
            </details>
          </section>

          {showAdvanced ? (
            <section className="settings-group" aria-labelledby="settings-updates">
              <div className="settings-label-row">
                <h3 id="settings-updates">{t.updates.title}</h3>
                <span className="status-pill status-neutral">
                  {interpolate(t.updates.currentVersion, { version: APP_VERSION })}
                </span>
              </div>
              <p className="field-hint">{t.updates.safe}</p>
              <div className="settings-field">
                <label htmlFor="update-channel-select">{t.updates.channel}</label>
                <select
                  id="update-channel-select"
                  value={settings.updateChannel}
                  onChange={(event) =>
                    onChange({ updateChannel: event.target.value as UpdateChannel })
                  }
                >
                  <option value="stable">{t.updates.channelStable}</option>
                  <option value="beta">{t.updates.channelBeta}</option>
                </select>
                <small className="field-hint">{t.updates.channelHint}</small>
              </div>
              <div className="update-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void handleCheckUpdates()}
                  disabled={updateChecking}
                >
                  {updateChecking ? (
                    <ProgressCreature decorative />
                  ) : (
                    <Icon name="sparkles" size={18} />
                  )}
                  <span>{updateChecking ? t.updates.checking : t.updates.check}</span>
                </button>
                {updateResult?.status === "up-to-date" ? (
                  <p className="field-hint" role="status">
                    {interpolate(t.updates.upToDate, {
                      version: updateResult.latestVersion ?? APP_VERSION,
                    })}
                  </p>
                ) : null}
                {updateResult?.status === "available" ? (
                  <div className="update-result" role="status">
                    <p>
                      {interpolate(t.updates.available, {
                        version: updateResult.latestVersion ?? "",
                      })}
                    </p>
                    <a
                      className="secondary-button"
                      href={
                        updateResult.downloadUrl ?? updateResult.releaseUrl ?? RELEASES_PAGE_URL
                      }
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      <Icon name="export" size={18} />
                      <span>{t.updates.download}</span>
                    </a>
                  </div>
                ) : null}
                {updateResult?.status === "error" ? (
                  <div className="update-result" role="status">
                    <p>{t.updates.error}</p>
                    <a
                      className="secondary-button"
                      href={RELEASES_PAGE_URL}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      <Icon name="export" size={18} />
                      <span>{t.updates.download}</span>
                    </a>
                  </div>
                ) : null}
              </div>
              <p className="field-hint">{t.updates.rollbackHint}</p>
            </section>
          ) : null}
          <section className="settings-group" aria-labelledby="support-logs-title">
            <h3 id="support-logs-title">{t.support.title}</h3>
            <p className="field-hint">
              {showLogsForMode(settings.mode) ? t.support.proHint : t.support.beginnerHint}
            </p>
            <div className="backup-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  const summary = buildSupportSummary({
                    appVersion: APP_VERSION,
                    locale: settings.locale,
                    mode: settings.mode,
                    userReport: "support request",
                    logs: loadSupportLogs(),
                  });
                  void navigator.clipboard?.writeText(summary).then(
                    () => setSupportNotice(t.support.copied),
                    () => setSupportNotice(t.support.copied),
                  );
                }}
              >
                {t.support.copyDetails}
              </button>
              {showLogsForMode(settings.mode) ? (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setLogs(loadSupportLogs());
                    setLogsOpen((current) => !current);
                  }}
                >
                  {logsOpen ? t.support.hideLogs : t.support.showLogs}
                </button>
              ) : null}
            </div>
            {supportNotice ? (
              <p role="status" className="field-hint">
                {supportNotice}
              </p>
            ) : null}
            {logsOpen && showLogsForMode(settings.mode) ? (
              <div className="support-logs">
                {logs.length === 0 ? (
                  <p className="field-hint">{t.support.noLogs}</p>
                ) : (
                  <ul>
                    {logs.slice(-10).map((entry, index) => (
                      <li key={`${entry.at}-${index}`}>
                        <code>{entry.code}</code> {entry.detail}
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    clearSupportLogs();
                    setLogs([]);
                  }}
                >
                  {t.support.clearLogs}
                </button>
              </div>
            ) : null}
          </section>
          <section className="settings-group about-section" aria-labelledby="settings-about">
            <h3 id="settings-about">{t.about.title}</h3>
            <p className="field-hint">{t.about.body}</p>
            <p className="field-hint">{interpolate(t.about.version, { version: APP_VERSION })}</p>
            <p className="about-creator">{t.about.creator}</p>
          </section>
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={() => setPacksOpen(true)}>
            <Icon name="template" size={18} />
            <span>{t.packs.open}</span>
          </button>
          <button type="button" className="secondary-button" onClick={() => setBugReportOpen(true)}>
            <Icon name="bug" size={18} />
            <span>{t.bugReport.open}</span>
          </button>
          <button type="button" className="secondary-button" onClick={onReset}>
            {t.advanced.reset}
          </button>
          <button type="button" className="primary-button" onClick={onClose}>
            {t.advanced.done}
          </button>
        </div>
      </div>
      {onOpenBackup ? (
        <div className="backup-open-row">
          <button type="button" className="secondary-button" onClick={onOpenBackup}>
            <Icon name="save" size={17} />
            <span>{t.backup.open}</span>
          </button>
        </div>
      ) : null}

      {bugReportOpen ? (
        <BugReportDialog
          settings={settings}
          projectCount={projectCount}
          projectOpen={projectOpen}
          onClose={() => setBugReportOpen(false)}
        />
      ) : null}
      {packsOpen ? (
        <PackManagerDialog
          plugins={plugins}
          onInstallPlugin={(rawText) =>
            onInstallPlugin?.(rawText) ?? { ok: false, errors: [t.packs.installFailed] }
          }
          onRemovePlugin={(pluginId) => onRemovePlugin?.(pluginId)}
          onClose={() => setPacksOpen(false)}
        />
      ) : null}
    </div>
  );
}
