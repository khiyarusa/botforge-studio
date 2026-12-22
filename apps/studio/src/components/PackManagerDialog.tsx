import { useEffect, useRef, useState } from "react";

import {
  BUILTIN_PACKS,
  PLUGIN_FORMAT_V2,
  localizedPluginText,
  pluginDeprecationNotice,
  validatePluginManifest,
  verifyPluginSignature,
  type PluginManifest,
  type PluginSignatureStatus,
} from "@botforge/blocks";
import { Icon } from "@botforge/ui";

import examplePlugin from "../../../../fixtures/packs/example-plugin.json";
import examplePluginV2 from "../../../../fixtures/packs/example-plugin-v2.json";
import { interpolate, useI18n } from "../i18n";
import { scanSharedText } from "../community/model";

interface PackManagerDialogProps {
  plugins: readonly PluginManifest[];
  onInstallPlugin: (rawText: string) => { ok: boolean; errors: string[] };
  onRemovePlugin: (pluginId: string) => void;
  onClose: () => void;
}

interface PendingInstall {
  rawText: string;
  plugin: PluginManifest;
  signatureStatus: PluginSignatureStatus;
}

export function PackManagerDialog({
  plugins,
  onInstallPlugin,
  onRemovePlugin,
  onClose,
}: PackManagerDialogProps) {
  const { t, locale, number } = useI18n();
  const [rawText, setRawText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingInstall, setPendingInstall] = useState<PendingInstall | null>(null);
  const [trustUnsigned, setTrustUnsigned] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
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

  function signatureLabel(status: PluginSignatureStatus, keyId?: string): string {
    switch (status) {
      case "valid":
        return interpolate(t.packs.signatureValid, { keyId: keyId ?? "" });
      case "unknown-key":
        return interpolate(t.packs.signatureUnknown, { keyId: keyId ?? "" });
      case "invalid":
        return t.packs.signatureInvalid;
      case "unsupported":
        return t.packs.signatureUnsupported;
      case "unsigned":
      default:
        return t.packs.signatureUnsigned;
    }
  }

  function finishInstall(text: string, pending?: PendingInstall) {
    if (pending && pending.signatureStatus !== "valid" && !trustUnsigned) {
      return;
    }
    const result = onInstallPlugin(text);
    if (result.ok) {
      setRawText("");
      setPendingInstall(null);
      setStatus(t.packs.installAllowed);
    } else {
      setPendingInstall(null);
      setErrors(result.errors.length > 0 ? result.errors : [t.packs.installFailed]);
    }
  }

  async function handleInstall() {
    setErrors([]);
    setStatus(null);
    setFileError(null);
    setPendingInstall(null);
    setTrustUnsigned(false);
    if (rawText.trim().length === 0) {
      setErrors([t.packs.emptyJson]);
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      setErrors([t.packs.invalidJson]);
      return;
    }
    const validation = validatePluginManifest(parsed);
    if (!validation.ok) {
      setErrors(validation.errors.length > 0 ? validation.errors : [t.packs.installFailed]);
      return;
    }
    const scan = scanSharedText(rawText);
    if (!scan.item || scan.item.kind !== "plugin") {
      const codes = t.community.errorCodes as unknown as Record<string, string>;
      setErrors(
        scan.result.errors.length > 0
          ? scan.result.errors.map((error) => codes[error.code] ?? error.code)
          : [t.packs.installFailed],
      );
      return;
    }
    setVerifying(true);
    let signatureStatus: PluginSignatureStatus = "unsigned";
    try {
      signatureStatus = await verifyPluginSignature(validation.plugin);
    } finally {
      setVerifying(false);
    }
    if (signatureStatus === "invalid" || signatureStatus === "unsupported") {
      setErrors([
        signatureStatus === "invalid" ? t.packs.signatureInvalid : t.community.signatureUnsupported,
      ]);
      return;
    }
    // Permission disclosure and signature status are always shown before install.
    setTrustUnsigned(false);
    setPendingInstall({ rawText, plugin: validation.plugin, signatureStatus });
  }

  async function handleFile(file: File | undefined) {
    if (!file) {
      return;
    }
    try {
      setRawText(await file.text());
      setErrors([]);
      setStatus(null);
      setFileError(null);
      setPendingInstall(null);
    } catch {
      setFileError(t.packs.fileReadFailed);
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
        className="advanced-panel pack-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="packs-title"
        aria-describedby="packs-subtitle"
        ref={dialogRef}
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="packs-title">{t.packs.title}</h2>
            <p id="packs-subtitle" className="panel-subtitle">
              {t.packs.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.packs.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body pack-dialog-body">
          <section className="settings-group" aria-labelledby="builtin-packs-title">
            <h3 id="builtin-packs-title">{t.packs.builtinTitle}</h3>
            <ul className="pack-list">
              {BUILTIN_PACKS.map((pack) => (
                <li key={pack.id} className="pack-card">
                  <span className={`card-icon tone-${pack.id}`} aria-hidden="true">
                    <Icon name="template" size={24} />
                  </span>
                  <div>
                    <strong>{localizedPluginText(pack.name, locale)}</strong>
                    <p>{localizedPluginText(pack.description, locale)}</p>
                    <small>
                      {pack.version} ·{" "}
                      {interpolate(t.packs.blocksCount, { count: number(pack.blocks.length) })} ·{" "}
                      {pack.permissions.length > 0
                        ? interpolate(t.packs.permissions, { list: pack.permissions.join(", ") })
                        : t.packs.noPermissions}
                    </small>
                  </div>
                  <span className="status-pill status-ok">{t.packs.builtIn}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="settings-group" aria-labelledby="plugin-install-title">
            <h3 id="plugin-install-title">{t.packs.pluginTitle}</h3>
            <p className="field-hint">{t.packs.pluginHint}</p>
            {plugins.length === 0 ? (
              <p className="side-empty">{t.packs.pluginEmpty}</p>
            ) : (
              <ul className="pack-list">
                {plugins.map((plugin) => {
                  const deprecation = pluginDeprecationNotice(plugin);
                  const themeNames = (plugin.themes ?? []).map((theme) =>
                    localizedPluginText(theme.name, locale),
                  );
                  const tutorialNames = (plugin.tutorials ?? []).map((pack) =>
                    localizedPluginText(pack.title, locale),
                  );
                  return (
                    <li key={plugin.id} className="pack-card">
                      <div>
                        <strong>{plugin.name}</strong>
                        <p>{plugin.description}</p>
                        <small>
                          {plugin.id} · {plugin.version} · {plugin.author} ·{" "}
                          {interpolate(t.packs.blocksCount, {
                            count: number(plugin.blocks.length),
                          })}
                          {plugin.permissions.length > 0
                            ? ` · ${interpolate(t.packs.pluginPermissions, {
                                list: plugin.permissions.join(", "),
                              })}`
                            : ""}
                        </small>
                        {themeNames.length > 0 ? (
                          <small>
                            {interpolate(t.packs.pluginThemes, { list: themeNames.join(", ") })}
                          </small>
                        ) : null}
                        {tutorialNames.length > 0 ? (
                          <small>
                            {interpolate(t.packs.pluginTutorials, {
                              list: tutorialNames.join(", "),
                            })}
                          </small>
                        ) : null}
                        {deprecation ? (
                          <small className="deprecation-note">{t.packs.deprecatedV1}</small>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => {
                          onRemovePlugin(plugin.id);
                          setStatus(t.packs.removed);
                          setErrors([]);
                        }}
                        aria-label={interpolate(t.packs.removeLabel, { name: plugin.name })}
                      >
                        {t.packs.remove}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="field">
              <label htmlFor="plugin-json">{t.packs.installLabel}</label>
              <textarea
                id="plugin-json"
                value={rawText}
                onChange={(event) => {
                  setRawText(event.target.value);
                  setPendingInstall(null);
                }}
                placeholder={t.packs.installPlaceholder}
                rows={8}
                dir="ltr"
              />
            </div>
            <div className="pack-dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setRawText(JSON.stringify(examplePlugin, null, 2));
                  setErrors([]);
                  setStatus(t.packs.exampleLoaded);
                  setFileError(null);
                  setPendingInstall(null);
                }}
              >
                <Icon name="sparkles" size={17} />
                <span>{t.packs.loadExample}</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setRawText(JSON.stringify(examplePluginV2, null, 2));
                  setErrors([]);
                  setStatus(t.packs.exampleLoaded);
                  setFileError(null);
                  setPendingInstall(null);
                }}
              >
                <Icon name="sparkles" size={17} />
                <span>{t.packs.loadExampleV2}</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => fileRef.current?.click()}
              >
                <Icon name="folder" size={17} />
                <span>{t.packs.openFile}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="visually-hidden"
                tabIndex={-1}
                aria-label={t.packs.openFile}
                onChange={(event) => {
                  void handleFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                className="primary-button"
                onClick={() => void handleInstall()}
                disabled={verifying}
              >
                <Icon name="check" size={18} />
                <span>{t.packs.install}</span>
              </button>
            </div>
            {pendingInstall ? (
              <div
                className="editor-alert editor-alert-info permission-prompt"
                role="group"
                aria-label={t.packs.permissionPromptTitle}
              >
                <div>
                  <strong>{t.packs.permissionPromptTitle}</strong>
                  <p>
                    {interpolate(t.packs.permissionPromptBody, {
                      name: pendingInstall.plugin.name,
                      permissions: pendingInstall.plugin.permissions.join(", ") || "—",
                    })}
                  </p>
                  {pendingInstall.plugin.permissions.map((permission) => (
                    <p key={permission} className="permission-line">
                      <Icon name="check" size={15} />
                      <span>
                        {permission === "network" ? t.packs.permissionNetwork : permission}
                      </span>
                    </p>
                  ))}
                  <p className="field-hint">
                    {signatureLabel(
                      pendingInstall.signatureStatus,
                      pendingInstall.plugin.signature?.keyId,
                    )}
                  </p>
                  {pendingInstall.plugin.format !== PLUGIN_FORMAT_V2 ? (
                    <p className="field-hint">{t.packs.deprecatedV1}</p>
                  ) : null}
                  {pendingInstall.signatureStatus !== "valid" ? (
                    <label className="toggle-row trust-unsigned-row">
                      <input
                        type="checkbox"
                        checked={trustUnsigned}
                        onChange={(event) => setTrustUnsigned(event.target.checked)}
                      />
                      <span>{t.community.trustUnsignedCheckbox}</span>
                    </label>
                  ) : null}
                  <div className="alert-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        setPendingInstall(null);
                        setTrustUnsigned(false);
                      }}
                    >
                      {t.packs.cancelInstall}
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={pendingInstall.signatureStatus !== "valid" && !trustUnsigned}
                      onClick={() => finishInstall(pendingInstall.rawText, pendingInstall)}
                    >
                      {t.packs.confirmInstall}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
            {errors.length > 0 ? (
              <div className="editor-alert editor-alert-error" role="alert">
                <div>
                  <strong>{t.packs.errorsTitle}</strong>
                  <ul className="pack-error-list">
                    {errors.map((error) => (
                      <li key={error}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
            {fileError ? (
              <div className="editor-alert editor-alert-error" role="alert">
                <p>{fileError}</p>
              </div>
            ) : null}
            {status ? (
              <div className="editor-alert editor-alert-info" role="status">
                <p>{status}</p>
              </div>
            ) : null}
          </section>
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="primary-button" onClick={onClose}>
            {t.packs.done}
          </button>
        </div>
      </div>
    </div>
  );
}
