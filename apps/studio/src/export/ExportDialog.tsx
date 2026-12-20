import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import {
  defaultExportDestination,
  exportErrorMessage,
  generatePythonExport,
  isTauriRuntime,
  writeExportFiles,
  type CommentsLanguage,
  type ExportFile,
  type ExportOptions,
  type FolderStructure,
  type OutputMode,
  type ReadmeLanguage,
  type TransportMode,
} from "../export/api";

interface ExportDialogProps {
  projectName: string;
  getIr: () => ProjectIr;
  onClose: () => void;
}

const defaultOptions: ExportOptions = {
  outputMode: "multi_file",
  structure: "package",
  transport: "polling",
  docker: false,
  readmeLanguage: "both",
  commentsLanguage: "en",
};

export function ExportDialog({ projectName, getIr, onClose }: ExportDialogProps) {
  const { t, number } = useI18n();
  const [options, setOptions] = useState<ExportOptions>(defaultOptions);
  const [files, setFiles] = useState<ExportFile[] | null>(null);
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    void defaultExportDestination(projectName).then((path) => {
      if (active) {
        setDestination((current) => current || path);
      }
    });
    return () => {
      active = false;
    };
  }, [projectName]);

  useEffect(() => {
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
  }, [onClose]);

  function updateOptions(patch: Partial<ExportOptions>) {
    setOptions((current) => ({ ...current, ...patch }));
    setFiles(null);
    setSelectedPath("");
    setMessage(null);
    setSavedMessage(null);
  }

  async function handleGenerate() {
    setMessage(null);
    setSavedMessage(null);
    const ir = getIr();
    const report = validateIr(ir);
    if (!report.valid) {
      setMessage(t.export.invalidIr);
      setFiles(null);
      return;
    }
    setBusy(true);
    try {
      const response = await generatePythonExport(ir, options);
      if (!response.ok) {
        setMessage(
          t.export[exportErrorMessage(response.error) as keyof typeof t.export] ??
            t.export.invokeFailed,
        );
        setFiles(null);
        return;
      }
      setFiles(response.files);
      setSelectedPath(response.files[0]?.path ?? "");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    if (!files || files.length === 0) {
      setMessage(t.export.emptyFiles);
      return;
    }
    if (destination.trim().length === 0) {
      setMessage(t.export.emptyDestination);
      return;
    }
    setMessage(null);
    setSaving(true);
    try {
      const response = await writeExportFiles(destination.trim(), files);
      if (!response.ok) {
        setMessage(
          t.export[exportErrorMessage(response.error) as keyof typeof t.export] ??
            t.export.invokeFailed,
        );
        return;
      }
      setSavedMessage(
        interpolate(t.export.saved, {
          count: number(response.count),
          folder: response.folder,
        }),
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedFile = files?.find((file) => file.path === selectedPath) ?? files?.[0];
  const desktopHint = !isTauriRuntime() ? t.export.desktopOnly : null;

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
        className="advanced-panel export-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        aria-describedby="export-subtitle"
        ref={dialogRef}
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="export-title">{t.export.title}</h2>
            <p id="export-subtitle" className="panel-subtitle">
              {t.export.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeButtonRef}
            onClick={onClose}
            aria-label={t.export.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body">
          {desktopHint ? (
            <div className="editor-alert editor-alert-info" role="status">
              <div>
                <p>{desktopHint}</p>
              </div>
            </div>
          ) : null}

          <section className="settings-group" aria-labelledby="export-language">
            <h3 id="export-language">{t.export.language}</h3>
            <div className="settings-field">
              <label htmlFor="export-language-select">{t.export.language}</label>
              <select id="export-language-select" value="python" disabled>
                <option value="python">{t.export.python}</option>
              </select>
              <small className="field-hint">{t.export.languageHint}</small>
            </div>
          </section>

          <section className="settings-group" aria-labelledby="export-layout">
            <h3 id="export-layout">{t.export.layout}</h3>
            <fieldset className="settings-field">
              <legend className="visually-hidden">{t.export.layout}</legend>
              <div className="segmented">
                {(["single_file", "multi_file"] as OutputMode[]).map((mode) => (
                  <label key={mode} className="segment">
                    <input
                      type="radio"
                      name="output-mode"
                      value={mode}
                      checked={options.outputMode === mode}
                      onChange={() => updateOptions({ outputMode: mode })}
                    />
                    <span>{mode === "single_file" ? t.export.singleFile : t.export.multiFile}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="settings-field">
              <label htmlFor="export-structure">{t.export.structure}</label>
              <select
                id="export-structure"
                value={options.structure}
                disabled={options.outputMode === "single_file"}
                onChange={(event) =>
                  updateOptions({ structure: event.target.value as FolderStructure })
                }
              >
                <option value="package">{t.export.package}</option>
                <option value="flat">{t.export.flat}</option>
              </select>
            </div>
          </section>

          <section className="settings-group" aria-labelledby="export-runtime">
            <h3 id="export-runtime">{t.export.transport}</h3>
            <fieldset className="settings-field">
              <legend className="visually-hidden">{t.export.transport}</legend>
              <div className="segmented">
                {(["polling", "webhook"] as TransportMode[]).map((mode) => (
                  <label key={mode} className="segment">
                    <input
                      type="radio"
                      name="transport-mode"
                      value={mode}
                      checked={options.transport === mode}
                      onChange={() => updateOptions({ transport: mode })}
                    />
                    <span>{mode === "polling" ? t.export.polling : t.export.webhook}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="settings-field">
              <label htmlFor="export-readme">{t.export.readmeLanguage}</label>
              <select
                id="export-readme"
                value={options.readmeLanguage}
                onChange={(event) =>
                  updateOptions({ readmeLanguage: event.target.value as ReadmeLanguage })
                }
              >
                <option value="both">{t.export.langBoth}</option>
                <option value="en">{t.export.langEn}</option>
                <option value="fa">{t.export.langFa}</option>
              </select>
            </div>

            <div className="settings-field">
              <label htmlFor="export-comments">{t.export.commentsLanguage}</label>
              <select
                id="export-comments"
                value={options.commentsLanguage}
                onChange={(event) =>
                  updateOptions({ commentsLanguage: event.target.value as CommentsLanguage })
                }
              >
                <option value="en">{t.export.langEn}</option>
                <option value="fa">{t.export.langFa}</option>
              </select>
            </div>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={options.docker}
                onChange={(event) => updateOptions({ docker: event.target.checked })}
              />
              <span>
                <strong>{t.export.docker}</strong>
              </span>
            </label>
          </section>
        </div>

        <p className="field-hint export-engine-notice">{t.export.engineNotice}</p>

        <div className="export-actions">
          <button
            type="button"
            className="primary-button big-button"
            onClick={() => void handleGenerate()}
            disabled={busy}
          >
            <Icon name="export" size={20} />
            <span>{busy ? t.export.generating : t.export.generate}</span>
          </button>
        </div>

        {message ? (
          <div className="editor-alert editor-alert-error" role="alert">
            <div>
              <p>{message}</p>
            </div>
          </div>
        ) : null}

        {files && files.length > 0 ? (
          <div className="export-preview">
            <div className="export-preview-header">
              <h3>{interpolate(t.export.files, { count: number(files.length) })}</h3>
              <p className="field-hint">{t.export.previewHint}</p>
            </div>
            <div className="export-preview-grid">
              <ul
                className="export-file-list"
                aria-label={t.export.files.replace("{{count}}", number(files.length))}
              >
                {files.map((file) => (
                  <li key={file.path}>
                    <button
                      type="button"
                      className={`export-file-button${file.path === selectedFile?.path ? " active" : ""}`}
                      onClick={() => setSelectedPath(file.path)}
                    >
                      {file.path}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="export-file-preview">
                <h4>{t.export.previewTitle}</h4>
                <p className="export-file-path">{selectedFile?.path}</p>
                <pre>{selectedFile?.content}</pre>
              </div>
            </div>

            <div className="export-save-row">
              <div className="settings-field">
                <label htmlFor="export-destination">{t.export.destination}</label>
                <input
                  id="export-destination"
                  type="text"
                  value={destination}
                  onChange={(event) => setDestination(event.target.value)}
                  dir="ltr"
                />
                <small className="field-hint">{t.export.destinationHint}</small>
              </div>
              <button
                type="button"
                className="primary-button"
                onClick={() => void handleSave()}
                disabled={saving}
              >
                <Icon name="save" size={19} />
                <span>{saving ? t.export.saving : t.export.save}</span>
              </button>
            </div>
            {savedMessage ? (
              <div className="editor-toast" role="status">
                <Icon name="check" size={18} />
                <span>{savedMessage}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.export.done}
          </button>
        </div>
      </div>
    </div>
  );
}
