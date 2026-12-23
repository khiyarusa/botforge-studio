import { useEffect, useRef, useState } from "react";

import { CORE_BLOCKS } from "@botforge/blocks";
import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import {
  defaultExportDestination,
  exportErrorMessage,
  generateExport,
  isTauriRuntime,
  runExportedBot,
  writeExportFiles,
  type CommentsLanguage,
  type ExportFile,
  type ExportLanguage,
  type ExportOptions,
  type FolderStructure,
  type OutputMode,
  type ReadmeLanguage,
  type TransportMode,
} from "../export/api";
import { ProgressCreature } from "../components/ProgressCreature";
import { EXPORT_LANGUAGES, blockSupportRow } from "./compatibility";
import {
  EXPORT_GOALS,
  envExampleFile,
  explainExportFile,
  partitionExportFiles,
  preExportChecklist,
  withBeginnerGuide,
  type ExportGoal,
} from "./clarity";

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
  const { t, number, locale } = useI18n();
  const [language, setLanguage] = useState<ExportLanguage>("python");
  const [goal, setGoal] = useState<ExportGoal>("pc");
  const [fixNotice, setFixNotice] = useState<string | null>(null);
  const [runBusy, setRunBusy] = useState(false);
  const [runMessage, setRunMessage] = useState<string | null>(null);
  const [options, setOptions] = useState<ExportOptions>(defaultOptions);
  const [files, setFiles] = useState<ExportFile[] | null>(null);
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [explainedHelp, setExplainedHelp] = useState<string | null>(null);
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

  const checklist = preExportChecklist(getIr());
  const bi = (text: { en: string; fa: string }) => (locale === "fa" ? text.fa : text.en);

  function chooseGoal(next: ExportGoal) {
    setGoal(next);
    const option = EXPORT_GOALS.find((item) => item.id === next);
    if (!option) return;
    setLanguage(option.language);
    setOptions((current) => ({
      ...current,
      outputMode: option.outputMode,
      transport: option.transport,
      docker: option.docker,
    }));
    setFiles(null);
    setSelectedPath("");
    setMessage(null);
    setSavedMessage(null);
  }

  function handleFix(fix: string | undefined, itemId: string) {
    if (!fix) return;
    if (fix === "open-editor") {
      setFixNotice(t.export.fixOpenEditor);
      onClose();
      return;
    }
    if (fix === "add-welcome") {
      setFixNotice(t.export.fixShowMe);
      return;
    }
    if (fix === "remove-token") {
      setFixNotice(t.export.fixRemoveToken);
      return;
    }
    if (fix === "add-env") {
      const example = envExampleFile();
      setFiles((current) => {
        const base = current ?? [];
        return base.some((file) => file.path === example.path) ? base : [...base, example];
      });
      setFixNotice(t.export.envAdded);
      return;
    }
    setFixNotice(itemId);
  }

  async function handleRun() {
    setRunMessage(null);
    setRunBusy(true);
    try {
      const response = await runExportedBot(language);
      if (response.ok) {
        setRunMessage(
          interpolate(t.export.runOk, {
            runtime: response.runtime || t.export.langNames[language],
          }),
        );
      } else if (response.error === "desktop-only") {
        setRunMessage(t.export.desktopOnly);
      } else {
        setRunMessage(
          interpolate(t.export.runMissing, {
            runtime: response.runtime || t.export.langNames[language],
          }),
        );
      }
    } finally {
      setRunBusy(false);
    }
  }

  async function handleGenerate() {
    setMessage(null);
    setSavedMessage(null);
    const ir = getIr();
    const secretItem = preExportChecklist(ir).items.find((item) => item.id === "token");
    if (secretItem && !secretItem.ok) {
      setMessage(
        `${secretItem.detail[locale === "fa" ? "fa" : "en"]} ${secretItem.fixLabel[locale === "fa" ? "fa" : "en"]}`,
      );
      setFiles(null);
      return;
    }
    const report = validateIr(ir);
    if (!report.valid) {
      setMessage(t.export.invalidIr);
      setFiles(null);
      return;
    }
    setBusy(true);
    try {
      const response = await generateExport(language, ir, options);
      if (!response.ok) {
        const errorText = t.export[exportErrorMessage(response.error) as keyof typeof t.export];
        setMessage(typeof errorText === "string" ? errorText : t.export.invokeFailed);
        setFiles(null);
        return;
      }
      const extras = withBeginnerGuide(response.files, projectName, language);
      const withEnv = extras.some((file) => file.path === ".env.example")
        ? extras
        : [...extras, envExampleFile()];
      setFiles(withEnv);
      const mainFile = withEnv.find((file) =>
        /(?:^|\/)(?:bot\.py|bot\.ts|index\.ts|main\.rs)$/.test(file.path),
      );
      setSelectedPath(mainFile?.path ?? withEnv[0]?.path ?? "");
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
        const errorText = t.export[exportErrorMessage(response.error) as keyof typeof t.export];
        setMessage(typeof errorText === "string" ? errorText : t.export.invokeFailed);
        return;
      }
      setSavedMessage(
        interpolate(t.export.saved, {
          count: number(response.count),
          folder: response.folder,
        }),
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("botforge:first-export"));
      }
    } finally {
      setSaving(false);
    }
  }

  type ExportHelpKey = keyof typeof t.export.help;
  function helpButton(key: ExportHelpKey, settingLabel: string) {
    const open = explainedHelp === key;
    return (
      <button
        type="button"
        className="text-button setting-explain"
        aria-expanded={open}
        aria-label={interpolate(t.learning.explainSettingLabel, { setting: settingLabel })}
        onClick={() => setExplainedHelp(open ? null : key)}
      >
        {open ? t.learning.hideExplain : t.learning.explain}
      </button>
    );
  }
  function helpText(key: ExportHelpKey) {
    return explainedHelp === key ? (
      <p className="setting-help" role="note">
        {t.export.help[key]}
      </p>
    ) : null;
  }

  const blockNames = t.blocks as unknown as Record<string, { name: string }>;
  const selectedFile = files?.find((file) => file.path === selectedPath) ?? files?.[0];
  const selectedExplanation = selectedFile ? explainExportFile(selectedFile.path) : null;
  const partitioned = files ? partitionExportFiles(files) : { simple: [], advanced: [] };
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

          <section className="settings-group" aria-labelledby="export-goal">
            <h3 id="export-goal">{t.export.goalTitle}</h3>
            <p className="field-hint">{t.export.goalHint}</p>
            <div
              className="segmented v4-export-goals"
              role="radiogroup"
              aria-labelledby="export-goal"
            >
              {EXPORT_GOALS.map((option) => (
                <label key={option.id} className="segment">
                  <input
                    type="radio"
                    name="export-goal"
                    value={option.id}
                    checked={goal === option.id}
                    onChange={() => chooseGoal(option.id)}
                  />
                  <span>
                    <strong>{bi(option.title)}</strong>
                    <small>{bi(option.description)}</small>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="settings-group" aria-labelledby="export-checklist">
            <h3 id="export-checklist">{t.export.checklistTitle}</h3>
            {checklist.ok ? (
              <p className="backup-status backup-ok">{t.export.checklistOk}</p>
            ) : null}
            <ul className="export-checklist">
              {checklist.items.map((item) => (
                <li key={item.id} className={item.ok ? "is-ok" : "is-problem"}>
                  <span aria-hidden="true">{item.ok ? "✓" : "!"}</span>
                  <span>
                    <strong>{bi(item.title)}</strong>
                    <small>{bi(item.detail)}</small>
                  </span>
                  {!item.ok && item.fix ? (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => handleFix(item.fix, item.id)}
                    >
                      {item.fix === "remove-token"
                        ? t.export.fixRemoveToken
                        : item.fix === "add-welcome"
                          ? bi(item.fixLabel)
                          : bi(item.fixLabel)}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
            {fixNotice ? (
              <p className="setting-help" role="note">
                {fixNotice}
              </p>
            ) : null}
          </section>

          <details className="export-advanced-options">
            <summary>{t.export.advancedOptions}</summary>
            <section className="settings-group" aria-labelledby="export-language">
              <h3 id="export-language">{t.export.language}</h3>
              <div className="settings-field">
                <div className="settings-label-row">
                  <label htmlFor="export-language-select">{t.export.language}</label>
                  {helpButton("language", t.export.language)}
                </div>
                <select
                  id="export-language-select"
                  value={language}
                  onChange={(event) => {
                    setLanguage(event.target.value as ExportLanguage);
                    setFiles(null);
                    setSelectedPath("");
                    setMessage(null);
                    setSavedMessage(null);
                  }}
                >
                  <option value="python">{t.export.python}</option>
                  <option value="typescript">{t.export.typescript}</option>
                  <option value="rust">{t.export.rust}</option>
                </select>
                <small className="field-hint">{t.export.languageHint}</small>
                {helpText("language")}
              </div>
            </section>

            <section className="settings-group" aria-labelledby="export-layout">
              <div className="settings-label-row">
                <h3 id="export-layout">{t.export.layout}</h3>
                {helpButton("outputMode", t.export.layout)}
              </div>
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
                      <span>
                        {mode === "single_file" ? t.export.singleFile : t.export.multiFile}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {helpText("outputMode")}

              <div className="settings-field">
                <div className="settings-label-row">
                  <label htmlFor="export-structure">{t.export.structure}</label>
                  {helpButton("structure", t.export.structure)}
                </div>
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
                {helpText("structure")}
              </div>
            </section>

            <section className="settings-group" aria-labelledby="export-runtime">
              <div className="settings-label-row">
                <h3 id="export-runtime">{t.export.transport}</h3>
                {helpButton("transport", t.export.transport)}
              </div>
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
              {helpText("transport")}

              <div className="settings-field">
                <div className="settings-label-row">
                  <label htmlFor="export-readme">{t.export.readmeLanguage}</label>
                  {helpButton("readmeLanguage", t.export.readmeLanguage)}
                </div>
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
                {helpText("readmeLanguage")}
              </div>

              <div className="settings-field">
                <div className="settings-label-row">
                  <label htmlFor="export-comments">{t.export.commentsLanguage}</label>
                  {helpButton("commentsLanguage", t.export.commentsLanguage)}
                </div>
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
                {helpText("commentsLanguage")}
              </div>

              <div className="settings-label-row">
                <span className="toggle-label">{t.export.docker}</span>
                {helpButton("docker", t.export.docker)}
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
              {helpText("docker")}
            </section>
          </details>
        </div>

        <details className="compatibility-details">
          <summary>{t.export.compatibility}</summary>
          <p className="field-hint">{t.export.compatibilityNote}</p>
          <div className="compatibility-table-wrap">
            <table className="compatibility-table">
              <thead>
                <tr>
                  <th scope="col">{t.export.compatibility}</th>
                  {EXPORT_LANGUAGES.map((item) => (
                    <th key={item} scope="col">
                      {t.export.langNames[item]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CORE_BLOCKS.map((block) => {
                  const support = blockSupportRow(block.type);
                  return (
                    <tr key={block.type}>
                      <th scope="row">{blockNames[block.type]?.name ?? block.type}</th>
                      {EXPORT_LANGUAGES.map((item) =>
                        support[item] ? (
                          <td key={item} className="compat-yes">
                            <Icon name="check" size={16} />
                            <span className="visually-hidden">{t.export.supported}</span>
                          </td>
                        ) : (
                          <td key={item} className="compat-no">
                            <span aria-label={t.export.notSupported}>—</span>
                          </td>
                        ),
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>

        <p className="field-hint export-engine-notice">{t.export.engineNotice}</p>

        <div className="export-actions">
          <button
            type="button"
            className="primary-button big-button"
            onClick={() => void handleGenerate()}
            disabled={busy}
          >
            {busy ? <ProgressCreature decorative /> : <Icon name="export" size={20} />}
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
              <div>
                <ul
                  className="export-file-list"
                  aria-label={t.export.files.replace("{{count}}", number(files.length))}
                >
                  {partitioned.simple.map((file) => (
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
                {partitioned.advanced.length > 0 ? (
                  <details className="export-advanced-files">
                    <summary>
                      {t.export.advancedOptions} ({number(partitioned.advanced.length)})
                    </summary>
                    <ul className="export-file-list">
                      {partitioned.advanced.map((file) => (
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
                  </details>
                ) : null}
              </div>
              <div className="export-file-preview">
                <h4>{t.export.previewTitle}</h4>
                <p className="export-file-path">{selectedFile?.path}</p>
                {selectedExplanation ? (
                  <p className="setting-help">
                    <strong>{t.export.fileGuide}</strong> {bi(selectedExplanation)}
                  </p>
                ) : null}
                <pre>{selectedFile?.content}</pre>
              </div>
            </div>

            <div className="export-save-row">
              <div className="settings-field">
                <div className="settings-label-row">
                  <label htmlFor="export-destination">{t.export.destination}</label>
                  {helpButton("destination", t.export.destination)}
                </div>
                <input
                  id="export-destination"
                  type="text"
                  value={destination}
                  onChange={(event) => setDestination(event.target.value)}
                  dir="ltr"
                />
                <small className="field-hint">{t.export.destinationHint}</small>
                {helpText("destination")}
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
              <button
                type="button"
                className="secondary-button"
                onClick={() => void handleRun()}
                disabled={runBusy}
              >
                <Icon name="arrow" size={19} />
                <span>{runBusy ? t.export.runChecking : t.export.run}</span>
              </button>
            </div>
            <p className="field-hint">{t.export.runHelp}</p>
            {runMessage ? (
              <p role="status" className="backup-status">
                {runMessage}
              </p>
            ) : null}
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
