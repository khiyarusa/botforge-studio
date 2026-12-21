import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import { downloadBugBundle } from "../errors/crash-reports";
import { buildBugReport } from "../quality/bug-report";
import type { AppSettings } from "../settings";

interface BugReportDialogProps {
  settings: AppSettings;
  projectCount: number;
  projectOpen: boolean;
  onClose: () => void;
}

export function BugReportDialog({
  settings,
  projectCount,
  projectOpen,
  onClose,
}: BugReportDialogProps) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previewRef = useRef<HTMLTextAreaElement>(null);
  const report = buildBugReport({
    note,
    settings,
    projectCount,
    projectOpen,
    platform: typeof navigator !== "undefined" ? navigator.platform : "unknown",
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
  });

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

  async function handleCopy() {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(report);
        setStatus(t.bugReport.copied);
        return;
      }
      throw new Error("clipboard unavailable");
    } catch {
      try {
        previewRef.current?.focus();
        previewRef.current?.select();
        const copied = typeof document !== "undefined" && document.execCommand("copy");
        setStatus(copied ? t.bugReport.copied : t.bugReport.copyFailed);
      } catch {
        setStatus(t.bugReport.copyFailed);
      }
    }
  }

  function handleBundle() {
    const ok = downloadBugBundle(report);
    setStatus(ok ? t.bugReport.bundleDownloaded : t.bugReport.downloadFailed);
  }

  function handleDownload() {
    try {
      if (
        typeof document === "undefined" ||
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("download unavailable");
      }
      const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "botforge-bug-report.txt";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setStatus(t.bugReport.downloadFailed);
    }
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
        className="advanced-panel bug-report-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bug-report-title"
        aria-describedby="bug-report-subtitle"
        ref={dialogRef}
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="bug-report-title">{t.bugReport.title}</h2>
            <p id="bug-report-subtitle" className="panel-subtitle">
              {t.bugReport.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.bugReport.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body bug-report-body">
          <div className="field">
            <label htmlFor="bug-report-note">{t.bugReport.noteLabel}</label>
            <textarea
              id="bug-report-note"
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                setStatus(null);
              }}
              placeholder={t.bugReport.notePlaceholder}
              rows={4}
              dir="auto"
            />
          </div>

          <p className="field-hint">
            <Icon name="check" size={16} />
            <span>{t.bugReport.safeNote}</span>
          </p>

          <div className="field">
            <label htmlFor="bug-report-preview">{t.bugReport.previewLabel}</label>
            <textarea
              id="bug-report-preview"
              ref={previewRef}
              className="bug-report-preview"
              value={report}
              readOnly
              rows={12}
              dir="ltr"
            />
          </div>

          {status ? (
            <div className="editor-alert editor-alert-info" role="status">
              <p>{status}</p>
            </div>
          ) : null}
        </div>

        <div className="advanced-panel-footer bug-report-actions">
          <button type="button" className="secondary-button" onClick={() => void handleCopy()}>
            <Icon name="copy" size={18} />
            <span>{t.bugReport.copy}</span>
          </button>
          <button type="button" className="secondary-button" onClick={handleDownload}>
            <Icon name="save" size={18} />
            <span>{t.bugReport.download}</span>
          </button>
          <button type="button" className="secondary-button" onClick={handleBundle}>
            <Icon name="bug" size={18} />
            <span>{t.bugReport.bundleDownload}</span>
          </button>
          <button type="button" className="primary-button" onClick={onClose}>
            {t.bugReport.done}
          </button>
        </div>
      </div>
    </div>
  );
}
