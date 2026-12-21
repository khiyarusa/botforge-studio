import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import {
  BackupError,
  createBackupEnvelope,
  isBackupDue,
  loadBackupSchedule,
  loadScheduledBackups,
  parseBackupText,
  restoreProjectBackupPayload,
  runRestoreDrill,
  runScheduledBackup,
  saveBackupSchedule,
  type BackupSchedule,
} from "../backup/backup";
import {
  decryptBotBackup,
  downloadBotBackup,
  encryptBotBackup,
  restoreBotBackup,
} from "../backup/bot-backup";

interface BackupCenterDialogProps {
  onClose: () => void;
  onRestored: () => void;
}

function downloadText(filename: string, content: string) {
  if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) {
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL?.(url), 0);
}

export function BackupCenterDialog({ onClose, onRestored }: BackupCenterDialogProps) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [passphrase, setPassphrase] = useState("");
  const [encryptProjects, setEncryptProjects] = useState(true);
  const [projectsText, setProjectsText] = useState("");
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const [botUrl, setBotUrl] = useState("");
  const [botToken, setBotToken] = useState("");
  const [botText, setBotText] = useState("");
  const [encryptBot, setEncryptBot] = useState(false);
  const [schedule, setSchedule] = useState<BackupSchedule>(() => loadBackupSchedule());
  const [scheduledCount, setScheduledCount] = useState(() => loadScheduledBackups().length);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drill, setDrill] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  function reportError(caught: unknown) {
    if (caught instanceof BackupError) {
      const code = caught.code as keyof typeof t.backup.errors;
      setError(t.backup.errors[code] ?? caught.code);
      return;
    }
    setError(t.backup.errors.invalid_payload);
  }

  function updateSchedule(patch: Partial<BackupSchedule>) {
    const next = { ...schedule, ...patch };
    setSchedule(next);
    saveBackupSchedule(next);
  }

  async function createProjectsBackup() {
    setError(null);
    setMessage(null);
    if (encryptProjects && passphrase.trim().length < 4) {
      setError(t.backup.errors.passphrase_required);
      return;
    }
    setBusy(true);
    try {
      const envelope = await createBackupEnvelope(undefined, {
        ...(encryptProjects ? { passphrase } : {}),
      });
      const text = JSON.stringify(envelope, null, 2);
      setProjectsText(text);
      downloadText(`botforge-backup-${new Date().toISOString().slice(0, 10)}.json`, text);
      setMessage(t.backup.projectsCreated);
    } catch (caught) {
      reportError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function restoreProjects() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const parsed = await parseBackupText(projectsText, passphrase);
      const result = restoreProjectBackupPayload(parsed.payload, restoreMode);
      setMessage(
        interpolate(t.backup.projectsRestored, {
          count: String(result.restored),
          names: result.names.join(", "),
        }),
      );
      onRestored();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("botforge:projects-restored"));
      }
    } catch (caught) {
      reportError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function pullBotBackup() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const raw = await downloadBotBackup(botUrl, botToken);
      setBotText(raw);
      setMessage(t.backup.botDownloaded);
    } catch (caught) {
      reportError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function pushBotBackup() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const plain = await decryptBotBackup(botText, passphrase);
      await restoreBotBackup(botUrl, botToken, plain);
      setMessage(t.backup.botRestored);
    } catch (caught) {
      reportError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function encryptBotText() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      if (passphrase.trim().length < 4) {
        setError(t.backup.errors.passphrase_required);
        return;
      }
      setBotText(await encryptBotBackup(botText, passphrase));
      setMessage(t.backup.botEncrypted);
    } catch (caught) {
      reportError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function runNowScheduled() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      if (encryptProjects && passphrase.trim().length < 4) {
        setError(t.backup.errors.passphrase_required);
        return;
      }
      const result = await runScheduledBackup({
        ...(encryptProjects ? { passphrase } : {}),
      });
      setScheduledCount(loadScheduledBackups().length);
      setSchedule(loadBackupSchedule());
      setMessage(
        result.stored
          ? interpolate(t.backup.scheduledDone, { count: String(result.projects) })
          : t.backup.errors.storage_failed,
      );
    } catch (caught) {
      reportError(caught);
    } finally {
      setBusy(false);
    }
  }

  async function startDrill() {
    setError(null);
    setDrill(null);
    setBusy(true);
    try {
      const result = await runRestoreDrill(
        passphrase.trim().length >= 4 ? passphrase : "botforge-drill",
      );
      setDrill(
        result.ok
          ? interpolate(t.backup.drillPassed, { count: String(result.projects) })
          : t.backup.drillFailed,
      );
    } catch (caught) {
      if (caught instanceof BackupError && caught.code === "no-projects") {
        setError(t.backup.errors.no_projects);
      } else {
        reportError(caught);
      }
    } finally {
      setBusy(false);
    }
  }

  const errors = t.backup.errors;
  void errors;

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel backup-center-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-center-title"
        aria-describedby="backup-center-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="backup-center-title">{t.backup.title}</h2>
            <p id="backup-center-subtitle" className="panel-subtitle">
              {t.backup.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.backup.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body backup-center-body">
          <div className="backup-passphrase-row">
            <div className="field">
              <label htmlFor="backup-passphrase">{t.backup.passphrase}</label>
              <input
                id="backup-passphrase"
                type="password"
                autoComplete="new-password"
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
                placeholder={t.backup.passphraseHint}
              />
            </div>
            <p className="field-hint">{t.backup.passphraseNote}</p>
          </div>

          {message ? (
            <p className="backup-status backup-ok" role="status">
              {message}
            </p>
          ) : null}
          {error ? (
            <p className="backup-status backup-bad" role="alert">
              {error}
            </p>
          ) : null}

          <section className="backup-card" aria-labelledby="backup-projects-title">
            <h3 id="backup-projects-title">{t.backup.projectsTitle}</h3>
            <p className="field-hint">{t.backup.projectsHint}</p>
            <label className="sim-toggle">
              <input
                type="checkbox"
                checked={encryptProjects}
                onChange={(event) => setEncryptProjects(event.target.checked)}
              />
              <span>{t.backup.encryptProjects}</span>
            </label>
            <div className="backup-actions">
              <button
                type="button"
                className="primary-button"
                disabled={busy}
                onClick={() => void createProjectsBackup()}
              >
                {t.backup.createProjects}
              </button>
              <label className="secondary-button backup-file-button">
                <span>{t.backup.loadFile}</span>
                <input
                  type="file"
                  accept="application/json"
                  aria-label={t.backup.loadFile}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      void file.text().then(setProjectsText);
                    }
                  }}
                />
              </label>
            </div>
            <textarea
              className="backup-json"
              aria-label={t.backup.projectsJson}
              dir="ltr"
              rows={4}
              value={projectsText}
              onChange={(event) => setProjectsText(event.target.value)}
              placeholder={t.backup.projectsJsonPlaceholder}
            />
            <div className="backup-actions">
              <label className="field backup-inline-field">
                <span>{t.backup.restoreMode}</span>
                <select
                  value={restoreMode}
                  onChange={(event) => setRestoreMode(event.target.value as "merge" | "replace")}
                >
                  <option value="merge">{t.backup.merge}</option>
                  <option value="replace">{t.backup.replace}</option>
                </select>
              </label>
              <button
                type="button"
                className="secondary-button"
                disabled={busy || projectsText.trim().length === 0}
                onClick={() => void restoreProjects()}
              >
                {t.backup.restoreProjects}
              </button>
            </div>
          </section>

          <section className="backup-card" aria-labelledby="backup-bot-title">
            <h3 id="backup-bot-title">{t.backup.botTitle}</h3>
            <p className="field-hint">{t.backup.botHint}</p>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="backup-bot-url">{t.backup.botUrl}</label>
                <input
                  id="backup-bot-url"
                  type="url"
                  dir="ltr"
                  value={botUrl}
                  placeholder="https://bot.example.com"
                  onChange={(event) => setBotUrl(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="backup-bot-token">{t.backup.botToken}</label>
                <input
                  id="backup-bot-token"
                  type="password"
                  autoComplete="off"
                  value={botToken}
                  onChange={(event) => setBotToken(event.target.value)}
                  placeholder="BOTFORGE_ADMIN_TOKEN"
                />
              </div>
            </div>
            <p className="field-hint">{t.backup.botTokenNote}</p>
            <div className="backup-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={busy || botUrl.trim().length === 0 || botToken.trim().length === 0}
                onClick={() => void pullBotBackup()}
              >
                {t.backup.downloadBot}
              </button>
              <label className="sim-toggle">
                <input
                  type="checkbox"
                  checked={encryptBot}
                  onChange={(event) => setEncryptBot(event.target.checked)}
                />
                <span>{t.backup.encryptBot}</span>
              </label>
              <button
                type="button"
                className="secondary-button"
                disabled={busy || !encryptBot || botText.trim().length === 0}
                onClick={() => void encryptBotText()}
              >
                {t.backup.encryptBotNow}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy || botText.trim().length === 0}
                onClick={() => void pushBotBackup()}
              >
                {t.backup.restoreBot}
              </button>
            </div>
            <textarea
              className="backup-json"
              aria-label={t.backup.botJson}
              dir="ltr"
              rows={3}
              value={botText}
              onChange={(event) => setBotText(event.target.value)}
              placeholder={t.backup.botJsonPlaceholder}
            />
          </section>

          <section className="backup-card" aria-labelledby="backup-schedule-title">
            <h3 id="backup-schedule-title">{t.backup.scheduleTitle}</h3>
            <div className="backup-grid">
              <label className="sim-toggle">
                <input
                  type="checkbox"
                  checked={schedule.enabled}
                  onChange={(event) => updateSchedule({ enabled: event.target.checked })}
                />
                <span>{t.backup.scheduleEnable}</span>
              </label>
              <div className="field">
                <label htmlFor="backup-interval">{t.backup.intervalDays}</label>
                <input
                  id="backup-interval"
                  type="number"
                  min={1}
                  max={30}
                  value={schedule.intervalDays}
                  onChange={(event) =>
                    updateSchedule({
                      intervalDays: Math.min(30, Math.max(1, Number(event.target.value) || 1)),
                    })
                  }
                />
              </div>
            </div>
            <p className="field-hint">
              {interpolate(t.backup.scheduleStatus, {
                count: String(scheduledCount),
                status: isBackupDue(schedule) ? t.backup.due : t.backup.notDue,
              })}
            </p>
            <div className="backup-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => void runNowScheduled()}
              >
                {t.backup.runScheduled}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => void startDrill()}
              >
                {t.backup.runDrill}
              </button>
            </div>
            {drill ? (
              <p className="backup-status backup-ok" role="status">
                {drill}
              </p>
            ) : null}
            <p className="field-hint">{t.backup.drillHint}</p>
          </section>
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.backup.close}
          </button>
        </div>
      </div>
    </div>
  );
}
