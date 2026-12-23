import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import { preExportChecklist } from "../export/clarity";
import {
  defaultExportDestination,
  writeExportFiles,
  type ExportFile,
  type ExportLanguage,
  type ExportOptions,
  type TransportMode,
} from "../export/api";
import {
  DEPLOY_TARGETS,
  PAAS_PROVIDERS,
  deployErrorMessage,
  generateDeployBundle,
  validateDeployOptions,
  type DeployOptions,
  type DeployTarget,
  type PaasProvider,
} from "../deploy/api";
import {
  checkBotToken,
  checkHealth,
  checkWebhook,
  registerWebhook,
  type LiveError,
  type TelegramFetch,
} from "../deploy/telegram";

interface DeployDialogProps {
  projectName: string;
  getIr: () => ProjectIr;
  onClose: () => void;
  fetchImpl?: TelegramFetch;
}

type Notice = { kind: "ok" | "error"; text: string } | null;

export function DeployDialog({ projectName, getIr, onClose, fetchImpl }: DeployDialogProps) {
  const { t, number, locale } = useI18n();
  const [language, setLanguage] = useState<ExportLanguage>("python");
  const [target, setTarget] = useState<DeployTarget>("local");
  const [provider, setProvider] = useState<PaasProvider>("render");
  const [transport, setTransport] = useState<TransportMode>("polling");
  const [domain, setDomain] = useState("");
  const [port, setPort] = useState(8080);
  const [adminPort, setAdminPort] = useState(8081);
  const [token, setToken] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [tokenNotice, setTokenNotice] = useState<Notice>(null);
  const [webhookNotice, setWebhookNotice] = useState<Notice>(null);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [webhookBusy, setWebhookBusy] = useState(false);
  const [files, setFiles] = useState<ExportFile[] | null>(null);
  const [selectedPath, setSelectedPath] = useState("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [healthNotice, setHealthNotice] = useState<Notice>(null);
  const [healthBusy, setHealthBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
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
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const deployOptions: DeployOptions = {
    target,
    provider,
    domain: domain.trim(),
    adminPort,
    port,
  };
  const exportOptions: ExportOptions = {
    outputMode: "multi_file",
    structure: "package",
    transport,
    docker: false,
    readmeLanguage: "both",
    commentsLanguage: "en",
  };
  const issues = validateDeployOptions(deployOptions);
  const selectedFile = files?.find((file) => file.path === selectedPath) ?? files?.[0] ?? null;
  const webhookUrl =
    domain.trim().length > 0 ? `${domain.trim().replace(/\/+$/, "")}/telegram` : "";
  const tokenErrors = t.deploy.tokenErrors as unknown as Record<LiveError, string>;
  const targetLabels = t.deploy.targets as unknown as Record<DeployTarget, string>;
  const providerLabels = t.deploy.providers as unknown as Record<PaasProvider, string>;
  const issueMessages = t.deploy.issues as unknown as Record<string, string>;
  const exportMessages = t.export as unknown as Record<string, string>;

  function liveErrorText(error: LiveError): string {
    return tokenErrors[error] ?? t.deploy.tokenErrors.http;
  }

  function bundleErrorText(error: string): string {
    const key = deployErrorMessage(error);
    if (key === "unsupportedLanguage") {
      return t.deploy.errors.unsupportedLanguage;
    }
    if (key === "invalidOptions") {
      return t.deploy.errors.invalidOptions;
    }
    return exportMessages[key] ?? t.deploy.errors.invokeFailed;
  }

  function updateField(action: () => void) {
    action();
    setFiles(null);
    setSelectedPath("");
    setMessage(null);
    setSavedMessage(null);
    setHealthNotice(null);
  }

  async function handleCheckToken() {
    setTokenNotice(null);
    setTokenBusy(true);
    try {
      const result = await checkBotToken(token, fetchImpl);
      if (result.ok) {
        setTokenNotice({
          kind: "ok",
          text: interpolate(t.deploy.tokenOk, {
            username: result.value.username,
            name: result.value.name,
          }),
        });
      } else {
        setTokenNotice({ kind: "error", text: liveErrorText(result.error) });
      }
    } finally {
      setTokenBusy(false);
    }
  }

  async function handleCheckWebhook() {
    setWebhookNotice(null);
    setWebhookBusy(true);
    try {
      const result = await checkWebhook(token, webhookUrl, fetchImpl);
      if (result.ok) {
        const text = result.value.matches ? t.deploy.webhookOk : t.deploy.webhookMismatch;
        setWebhookNotice({
          kind: result.value.matches ? "ok" : "error",
          text: interpolate(text, {
            url: result.value.info.url || "—",
            pending: number(result.value.info.pendingUpdates),
          }),
        });
      } else {
        setWebhookNotice({ kind: "error", text: liveErrorText(result.error) });
      }
    } finally {
      setWebhookBusy(false);
    }
  }

  async function handleRegisterWebhook() {
    setWebhookNotice(null);
    setWebhookBusy(true);
    try {
      const result = await registerWebhook(token, webhookUrl, webhookSecret, fetchImpl);
      if (result.ok) {
        setWebhookNotice({ kind: "ok", text: t.deploy.webhookRegistered });
      } else {
        setWebhookNotice({ kind: "error", text: liveErrorText(result.error) });
      }
    } finally {
      setWebhookBusy(false);
    }
  }

  async function handleGenerate() {
    setMessage(null);
    setSavedMessage(null);
    setHealthNotice(null);
    if (issues.length > 0) {
      setMessage(issueMessages[issues[0] ?? ""] ?? t.deploy.errors.invalidOptions);
      return;
    }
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
      setMessage(t.deploy.errors.invalidIr);
      setFiles(null);
      return;
    }
    setBusy(true);
    try {
      const response = await generateDeployBundle(language, ir, exportOptions, deployOptions);
      if (!response.ok) {
        setMessage(bundleErrorText(response.error));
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
      setMessage(t.deploy.errors.emptyFiles);
      return;
    }
    if (destination.trim().length === 0) {
      setMessage(t.deploy.errors.emptyDestination);
      return;
    }
    setMessage(null);
    setSaving(true);
    try {
      const response = await writeExportFiles(destination.trim(), files);
      if (!response.ok) {
        setMessage(bundleErrorText(response.error));
        return;
      }
      setSavedMessage(
        interpolate(t.deploy.saved, {
          count: number(response.count),
          folder: response.folder,
        }),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckHealth() {
    setHealthNotice(null);
    setHealthBusy(true);
    try {
      const result = await checkHealth(domain.trim(), fetchImpl);
      if (result.ok) {
        setHealthNotice({
          kind: "ok",
          text:
            result.value.uptimeSeconds !== undefined
              ? interpolate(t.deploy.healthOk, {
                  service: result.value.service ?? "botforge-bot",
                  seconds: number(result.value.uptimeSeconds),
                })
              : t.deploy.healthOkUnknown,
        });
      } else {
        setHealthNotice({ kind: "error", text: liveErrorText(result.error) });
      }
    } finally {
      setHealthBusy(false);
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
        className="advanced-panel deploy-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deploy-title"
        aria-describedby="deploy-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <p className="eyebrow">{t.deploy.button}</p>
            <h2 id="deploy-title">{t.deploy.title}</h2>
            <p id="deploy-subtitle" className="panel-subtitle">
              {t.deploy.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.deploy.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body deploy-layout">
          <section className="deploy-section" aria-labelledby="deploy-target-title">
            <h3 id="deploy-target-title">{t.deploy.targetLabel}</h3>
            <div className="deploy-choice-grid" role="radiogroup" aria-label={t.deploy.targetLabel}>
              {DEPLOY_TARGETS.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={target === item}
                  className={`deploy-choice ${target === item ? "selected" : ""}`}
                  onClick={() => updateField(() => setTarget(item))}
                >
                  {targetLabels[item]}
                </button>
              ))}
            </div>
            <div className="deploy-grid">
              <div className="field">
                <label htmlFor="deploy-language">{t.deploy.languageLabel}</label>
                <select
                  id="deploy-language"
                  value={language}
                  onChange={(event) =>
                    updateField(() => setLanguage(event.target.value as ExportLanguage))
                  }
                >
                  <option value="python">Python (aiogram 3)</option>
                  <option value="typescript">TypeScript (grammY)</option>
                  <option value="rust">Rust (teloxide)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="deploy-transport">{t.deploy.transportLabel}</label>
                <select
                  id="deploy-transport"
                  value={transport}
                  onChange={(event) =>
                    updateField(() => setTransport(event.target.value as TransportMode))
                  }
                >
                  <option value="polling">{t.deploy.polling}</option>
                  <option value="webhook">{t.deploy.webhook}</option>
                </select>
              </div>
              {target === "paas" ? (
                <div className="field">
                  <label htmlFor="deploy-provider">{t.deploy.providerLabel}</label>
                  <select
                    id="deploy-provider"
                    value={provider}
                    onChange={(event) =>
                      updateField(() => setProvider(event.target.value as PaasProvider))
                    }
                  >
                    {PAAS_PROVIDERS.map((item) => (
                      <option key={item} value={item}>
                        {providerLabels[item]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div className="field">
                <label htmlFor="deploy-domain">{t.deploy.domainLabel}</label>
                <input
                  id="deploy-domain"
                  type="url"
                  dir="ltr"
                  value={domain}
                  placeholder={t.deploy.domainPlaceholder}
                  onChange={(event) => updateField(() => setDomain(event.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="deploy-port">{t.deploy.portLabel}</label>
                <input
                  id="deploy-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={Number.isFinite(port) ? port : ""}
                  onChange={(event) => updateField(() => setPort(Number(event.target.value)))}
                />
              </div>
              <div className="field">
                <label htmlFor="deploy-admin-port">{t.deploy.adminPortLabel}</label>
                <input
                  id="deploy-admin-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={Number.isFinite(adminPort) ? adminPort : ""}
                  onChange={(event) => updateField(() => setAdminPort(Number(event.target.value)))}
                />
              </div>
            </div>
            {issues.length > 0 ? (
              <div className="editor-alert editor-alert-error" role="alert">
                <p>{issueMessages[issues[0] ?? ""] ?? t.deploy.errors.invalidOptions}</p>
              </div>
            ) : null}
          </section>

          <section className="deploy-section" aria-labelledby="deploy-token-title">
            <h3 id="deploy-token-title">{t.deploy.tokenTitle}</h3>
            <p className="field-hint">{t.deploy.tokenHint}</p>
            <div className="field">
              <label htmlFor="deploy-token">{t.deploy.tokenLabel}</label>
              <input
                id="deploy-token"
                type="password"
                autoComplete="off"
                dir="ltr"
                value={token}
                placeholder={t.deploy.tokenPlaceholder}
                onChange={(event) => setToken(event.target.value)}
              />
            </div>
            <div className="pack-dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => void handleCheckToken()}
                disabled={tokenBusy || token.trim().length === 0}
              >
                {tokenBusy ? t.deploy.checking : t.deploy.checkToken}
              </button>
            </div>
            {tokenNotice ? (
              <p
                className={`deploy-notice ${tokenNotice.kind === "ok" ? "deploy-ok" : "deploy-error"}`}
                role="status"
              >
                {tokenNotice.text}
              </p>
            ) : null}

            {transport === "webhook" || domain.trim().length > 0 ? (
              <>
                <p className="field-hint">{t.deploy.webhookHint}</p>
                <div className="field">
                  <label htmlFor="deploy-webhook-secret">{t.deploy.webhookSecretLabel}</label>
                  <input
                    id="deploy-webhook-secret"
                    type="password"
                    autoComplete="off"
                    dir="ltr"
                    value={webhookSecret}
                    onChange={(event) => setWebhookSecret(event.target.value)}
                  />
                </div>
                <div className="pack-dialog-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void handleCheckWebhook()}
                    disabled={
                      webhookBusy || token.trim().length === 0 || domain.trim().length === 0
                    }
                  >
                    {webhookBusy ? t.deploy.checking : t.deploy.checkWebhook}
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void handleRegisterWebhook()}
                    disabled={
                      webhookBusy || token.trim().length === 0 || domain.trim().length === 0
                    }
                  >
                    {t.deploy.registerWebhook}
                  </button>
                </div>
                {webhookNotice ? (
                  <p
                    className={`deploy-notice ${webhookNotice.kind === "ok" ? "deploy-ok" : "deploy-error"}`}
                    role="status"
                  >
                    {webhookNotice.text}
                  </p>
                ) : null}
              </>
            ) : null}
          </section>

          <section className="deploy-section" aria-labelledby="deploy-publish-title">
            <h3 id="deploy-publish-title">{t.deploy.healthTitle}</h3>
            <p className="field-hint">{t.deploy.bundleHint}</p>
            <div className="pack-dialog-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => void handleGenerate()}
                disabled={busy || issues.length > 0}
              >
                <Icon name="export" size={18} />
                <span>{busy ? t.deploy.publishing : t.deploy.generate}</span>
              </button>
            </div>
            {message ? (
              <div className="editor-alert editor-alert-error" role="alert">
                <p>{message}</p>
              </div>
            ) : null}

            {files ? (
              <div className="deploy-files">
                <h4>{interpolate(t.deploy.filesTitle, { count: number(files.length) })}</h4>
                <p className="field-hint">{t.deploy.filesHint}</p>
                <div className="deploy-file-list">
                  {files.map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      className={`deploy-file ${selectedFile?.path === file.path ? "selected" : ""}`}
                      onClick={() => setSelectedPath(file.path)}
                    >
                      {file.path}
                    </button>
                  ))}
                </div>
                {selectedFile ? (
                  <pre className="deploy-preview" dir="ltr">
                    {selectedFile.content}
                  </pre>
                ) : null}
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="deploy-destination">{t.deploy.saveLabel}</label>
              <input
                id="deploy-destination"
                type="text"
                dir="ltr"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
              />
            </div>
            <div className="pack-dialog-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => void handleSave()}
                disabled={!files || files.length === 0 || saving}
              >
                <Icon name="save" size={18} />
                <span>{saving ? t.deploy.publishingSave : t.deploy.publish}</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => void handleCheckHealth()}
                disabled={healthBusy || domain.trim().length === 0}
              >
                {healthBusy ? t.deploy.checking : t.deploy.checkHealth}
              </button>
            </div>
            {savedMessage ? (
              <p className="deploy-notice deploy-ok" role="status">
                {savedMessage}
              </p>
            ) : null}
            {healthNotice ? (
              <p
                className={`deploy-notice ${healthNotice.kind === "ok" ? "deploy-ok" : "deploy-error"}`}
                role="status"
              >
                {healthNotice.text}
              </p>
            ) : null}
            <p className="field-hint">{t.deploy.healthHint}</p>
            <p className="field-hint">{t.deploy.offlineNote}</p>
          </section>
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.deploy.done}
          </button>
        </div>
      </div>
    </div>
  );
}
