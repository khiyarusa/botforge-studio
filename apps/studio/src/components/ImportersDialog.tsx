import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import type { TemplatePackage } from "../community/model";
import { interpolate, useI18n } from "../i18n";
import { importAiogramSkeleton } from "../importers/aiogram";
import { importBotFatherCommands } from "../importers/botfather";
import { importTemplateZip } from "../importers/template-zip";

interface ImportersDialogProps {
  onClose: () => void;
  onImportTemplate: (pkg: TemplatePackage) => void;
}

type Tab = "botfather" | "aiogram" | "zip";

type Preview =
  | {
      kind: "botfather";
      title: string;
      count: number;
      warnings: string[];
      template: TemplatePackage;
    }
  | {
      kind: "aiogram";
      title: string;
      count: number;
      warnings: string[];
      template: TemplatePackage;
    }
  | {
      kind: "zip";
      title: string;
      warnings: string[];
      templates: TemplatePackage[];
    };

export function ImportersDialog({ onClose, onImportTemplate }: ImportersDialogProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("botfather");
  const [name, setName] = useState(t.importers.botFatherDefaultName);
  const [botFatherText, setBotFatherText] = useState("");
  const [aiogramText, setAiogramText] = useState("");
  const [zipBytes, setZipBytes] = useState<Uint8Array | null>(null);
  const [zipFileName, setZipFileName] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  function errorText(code: string): string {
    const errorsMap = t.importers.errors as unknown as Record<string, string>;
    if (errorsMap[code]) return errorsMap[code];
    if (code.startsWith("scan:")) {
      return interpolate(errorsMap.scan ?? code, { detail: code.slice(5) });
    }
    return code;
  }

  function resetFeedback() {
    setErrors([]);
    setPreview(null);
  }

  function selectTab(next: Tab) {
    setTab(next);
    resetFeedback();
    if (next === "botfather") setName(t.importers.botFatherDefaultName);
    if (next === "aiogram") setName(t.importers.aiogramDefaultName);
  }

  function handleBotFather() {
    resetFeedback();
    const result = importBotFatherCommands(botFatherText, { name });
    if (!result.ok || !result.template) {
      setErrors(result.errors.map(errorText));
      return;
    }
    setPreview({
      kind: "botfather",
      title: result.template.name,
      count: result.commands.length,
      warnings: result.warnings,
      template: result.template,
    });
  }

  function handleAiogram() {
    resetFeedback();
    const result = importAiogramSkeleton(aiogramText, { name });
    if (!result.ok || !result.template) {
      setErrors(result.errors.map(errorText));
      return;
    }
    setPreview({
      kind: "aiogram",
      title: result.template.name,
      count: result.handlers.length,
      warnings: result.warnings,
      template: result.template,
    });
  }

  async function handleZipFile(file: File | undefined) {
    if (!file) return;
    resetFeedback();
    try {
      const buffer = await file.arrayBuffer();
      setZipBytes(new Uint8Array(buffer));
      setZipFileName(file.name);
    } catch {
      setZipBytes(null);
      setZipFileName("");
      setErrors([errorText("bad-zip")]);
    }
  }

  function handleZip() {
    resetFeedback();
    if (!zipBytes) {
      setErrors([t.importers.noFile]);
      return;
    }
    const result = importTemplateZip(zipBytes);
    if (!result.ok) {
      setErrors(result.errors.map(errorText));
      return;
    }
    setPreview({
      kind: "zip",
      title: zipFileName,
      warnings: result.warnings,
      templates: result.templates,
    });
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "botfather", label: t.importers.tabBotFather },
    { id: "aiogram", label: t.importers.tabAiogram },
    { id: "zip", label: t.importers.tabZip },
  ];

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="advanced-panel importer-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="importer-title"
        aria-describedby="importer-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="importer-title">{t.importers.title}</h2>
            <p id="importer-subtitle" className="panel-subtitle">
              {t.importers.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.importers.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body">
          <div
            className="segmented importer-tabs"
            role="tablist"
            aria-label={t.importers.tabsLabel}
          >
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={`segment${tab === item.id ? " active" : ""}`}
                onClick={() => selectTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="importer-name">{t.importers.projectNameLabel}</label>
            <input
              id="importer-name"
              type="text"
              value={name}
              maxLength={60}
              dir="auto"
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          {tab === "botfather" ? (
            <section className="settings-group" aria-label={t.importers.tabBotFather}>
              <p className="field-hint">{t.importers.botFatherHint}</p>
              <div className="field">
                <label htmlFor="importer-botfather">{t.importers.botFatherLabel}</label>
                <textarea
                  id="importer-botfather"
                  rows={8}
                  dir="ltr"
                  value={botFatherText}
                  placeholder={"start - Start the bot\nhelp - Show help"}
                  onChange={(event) => setBotFatherText(event.target.value)}
                />
              </div>
              <button type="button" className="primary-button" onClick={handleBotFather}>
                <Icon name="sparkles" size={18} />
                <span>{t.importers.parseBotFather}</span>
              </button>
            </section>
          ) : null}

          {tab === "aiogram" ? (
            <section className="settings-group" aria-label={t.importers.tabAiogram}>
              <p className="field-hint">{t.importers.aiogramHint}</p>
              <div className="field">
                <label htmlFor="importer-aiogram">{t.importers.aiogramLabel}</label>
                <textarea
                  id="importer-aiogram"
                  rows={10}
                  dir="ltr"
                  value={aiogramText}
                  placeholder={
                    '@dp.message(CommandStart())\nasync def start(message):\n    await message.answer("Hello!")'
                  }
                  onChange={(event) => setAiogramText(event.target.value)}
                />
              </div>
              <button type="button" className="primary-button" onClick={handleAiogram}>
                <Icon name="learn" size={18} />
                <span>{t.importers.parseAiogram}</span>
              </button>
            </section>
          ) : null}

          {tab === "zip" ? (
            <section className="settings-group" aria-label={t.importers.tabZip}>
              <p className="field-hint">{t.importers.zipHint}</p>
              <div className="pack-dialog-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => fileRef.current?.click()}
                >
                  <Icon name="folder" size={18} />
                  <span>{t.importers.zipLabel}</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".zip,application/zip"
                  className="visually-hidden"
                  aria-label={t.importers.zipLabel}
                  tabIndex={-1}
                  onChange={(event) => {
                    void handleZipFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <span className="field-hint">{zipFileName || "—"}</span>
                <button type="button" className="primary-button" onClick={handleZip}>
                  <Icon name="check" size={18} />
                  <span>{t.importers.parseZip}</span>
                </button>
              </div>
            </section>
          ) : null}

          {errors.length > 0 ? (
            <div className="editor-alert editor-alert-error" role="alert">
              <div>
                <ul className="pack-error-list">
                  {errors.map((error, index) => (
                    <li key={`${error}-${index}`}>{error}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {preview ? (
            <section
              className="settings-group import-preview"
              aria-label={t.importers.previewTitle}
            >
              <h3>{t.importers.previewTitle}</h3>
              <p>
                <strong>{preview.title}</strong>
              </p>
              {preview.kind === "botfather" ? (
                <p>{interpolate(t.importers.commandsCount, { count: preview.count })}</p>
              ) : null}
              {preview.kind === "aiogram" ? (
                <>
                  <p className="field-hint">{t.importers.bestEffort}</p>
                  <p>{interpolate(t.importers.handlersCount, { count: preview.count })}</p>
                </>
              ) : null}
              {preview.kind === "zip" ? (
                <p>
                  {interpolate(t.importers.templatesCount, { count: preview.templates.length })}
                </p>
              ) : null}
              {preview.warnings.length > 0 ? (
                <div role="status">
                  <strong>{t.importers.warningsTitle}</strong>
                  <ul className="import-warning-list">
                    {preview.warnings.map((warning, index) => (
                      <li key={`${warning}-${index}`}>{warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {preview.kind === "zip" ? (
                <ul className="import-template-list">
                  {preview.templates.map((pkg) => (
                    <li key={pkg.id} className="pack-card">
                      <div>
                        <strong>{pkg.name}</strong>
                        <p>{pkg.description}</p>
                      </div>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => onImportTemplate(pkg)}
                      >
                        {t.importers.useTemplate}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <button
                  type="button"
                  className="primary-button big-button"
                  onClick={() => onImportTemplate(preview.template)}
                >
                  <Icon name="check" size={20} />
                  <span>{t.importers.openImported}</span>
                </button>
              )}
            </section>
          ) : null}
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.advanced.done}
          </button>
        </div>
      </div>
    </div>
  );
}
