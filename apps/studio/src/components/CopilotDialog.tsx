import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import {
  deleteCopilotKey,
  hasCopilotKey,
  isKeychainAvailable,
  loadCopilotKey,
  saveCopilotKey,
} from "../copilot/keychain";
import { planBlocksFromText, type PlannerResult, type PlannerSummary } from "../copilot/planner";
import { suggestBlocksWithAi } from "../copilot/provider";
import type { ProjectIr } from "../ir/types";

interface CopilotDialogProps {
  onApply: (candidate: ProjectIr) => void;
  onClose: () => void;
}

interface Suggestion {
  ir: ProjectIr;
  summary: PlannerSummary;
  blocks: string[];
}

export function CopilotDialog({ onApply, onClose }: CopilotDialogProps) {
  const { t, locale, number } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [keychainAvailable, setKeychainAvailable] = useState(false);
  const [keySaved, setKeySaved] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [keyStatus, setKeyStatus] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const blockNames = t.blocks as unknown as Record<string, { name: string }>;

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    void isKeychainAvailable().then(async (available) => {
      if (!active) {
        return;
      }
      setKeychainAvailable(available);
      if (available) {
        setKeySaved(await hasCopilotKey());
      }
    });
    return () => {
      active = false;
    };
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

  function applyPlanner(result: PlannerResult) {
    if (!result.ok || !result.ir || !result.summary) {
      const code = result.error ?? "unsupported";
      setError(
        code === "empty-prompt"
          ? t.copilot.errors.emptyPrompt
          : code === "invalid-ir"
            ? t.copilot.errors.invalidIr
            : t.copilot.errors.unsupported,
      );
      setSuggestion(null);
      return;
    }
    setError(null);
    setSuggestion({ ir: result.ir, summary: result.summary, blocks: result.blocks });
  }

  function handleSuggestOffline() {
    setError(null);
    applyPlanner(planBlocksFromText(prompt));
  }

  async function handleSuggestAi() {
    setError(null);
    setSuggestion(null);
    if (prompt.trim().length === 0) {
      setError(t.copilot.errors.emptyPrompt);
      return;
    }
    const loaded = await loadCopilotKey();
    if (!loaded.ok || !loaded.key) {
      setError(t.copilot.errors.emptyKey);
      return;
    }
    setBusy(true);
    try {
      const result = await suggestBlocksWithAi(prompt, loaded.key);
      if (!result.ok || !result.ir || !result.summary) {
        const code = result.error ?? "network";
        setError(
          code === "invalid-json"
            ? t.copilot.errors.invalidJson
            : code === "invalid-ir"
              ? t.copilot.errors.invalidIrAi
              : code === "network"
                ? t.copilot.errors.network
                : t.copilot.errors.http,
        );
        return;
      }
      setSuggestion({
        ir: result.ir,
        summary: result.summary,
        blocks: result.ir.blocks.map((block) => block.type),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveKey() {
    setKeyStatus(null);
    const result = await saveCopilotKey(keyInput);
    if (result.ok) {
      setKeyInput("");
      setKeySaved(true);
      setKeyStatus(t.copilot.keySaved);
    } else {
      setKeyStatus(
        result.error === "empty"
          ? t.copilot.keyEmpty
          : result.error === "too-long"
            ? t.copilot.keyTooLong
            : t.copilot.keyError,
      );
    }
  }

  async function handleDeleteKey() {
    setKeyStatus(null);
    const result = await deleteCopilotKey();
    if (result.ok) {
      setKeySaved(false);
      setKeyInput("");
      setKeyStatus(t.copilot.keyDeleted);
    } else {
      setKeyStatus(t.copilot.keyError);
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
        className="advanced-panel copilot-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="copilot-title"
        aria-describedby="copilot-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <p className="eyebrow">{t.copilot.title}</p>
            <h2 id="copilot-title">{t.copilot.title}</h2>
            <p id="copilot-subtitle" className="panel-subtitle">
              {t.copilot.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.copilot.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body copilot-body">
          <div className="field">
            <label htmlFor="copilot-prompt">{t.copilot.promptLabel}</label>
            <textarea
              id="copilot-prompt"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder={t.copilot.promptPlaceholder}
              rows={4}
              dir="auto"
            />
          </div>
          <div className="copilot-examples">
            {[t.copilot.example1, t.copilot.example2, t.copilot.example3].map((example) => (
              <button
                key={example}
                type="button"
                className="related-chip"
                onClick={() => setPrompt(example)}
              >
                {example}
              </button>
            ))}
          </div>
          <p className="field-hint">
            <Icon name="check" size={16} />
            <span>{t.copilot.offlineNote}</span>
          </p>
          <div className="pack-dialog-actions">
            <button
              type="button"
              className="primary-button"
              onClick={handleSuggestOffline}
              disabled={busy}
            >
              <Icon name="sparkles" size={18} />
              <span>{t.copilot.suggest}</span>
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => void handleSuggestAi()}
              disabled={busy || !keychainAvailable || !keySaved}
            >
              <Icon name="sparkles" size={18} />
              <span>{busy ? t.copilot.suggesting : t.copilot.suggestAi}</span>
            </button>
          </div>

          {error ? (
            <div className="editor-alert editor-alert-error" role="alert">
              <p>{error}</p>
            </div>
          ) : null}

          {suggestion ? (
            <section className="copilot-preview" aria-labelledby="copilot-preview-title">
              <h3 id="copilot-preview-title">{t.copilot.previewTitle}</h3>
              <p>{locale === "fa" ? suggestion.summary.fa : suggestion.summary.en}</p>
              <p className="field-hint">{t.copilot.previewSafe}</p>
              <ul className="copilot-block-list">
                {suggestion.blocks.map((type, index) => (
                  <li key={`${type}-${index}`}>
                    <span>{number(index + 1)}</span>
                    <strong>{blockNames[type]?.name ?? type}</strong>
                  </li>
                ))}
              </ul>
              <div className="pack-dialog-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    onApply(suggestion.ir);
                    onClose();
                  }}
                >
                  <Icon name="check" size={18} />
                  <span>{t.copilot.apply}</span>
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setSuggestion(null)}
                >
                  {t.copilot.discard}
                </button>
              </div>
            </section>
          ) : null}

          <details className="copilot-online">
            <summary>{t.copilot.onlineTitle}</summary>
            <p className="field-hint">{t.copilot.onlineHint}</p>
            {!keychainAvailable ? (
              <p className="field-hint">{t.copilot.keychainUnavailable}</p>
            ) : (
              <>
                <p className="field-hint" role="status">
                  {keySaved ? t.copilot.keyPresent : t.copilot.keyMissing}
                </p>
                <div className="field">
                  <label htmlFor="copilot-key">{t.copilot.keyLabel}</label>
                  <input
                    id="copilot-key"
                    type="password"
                    value={keyInput}
                    onChange={(event) => setKeyInput(event.target.value)}
                    placeholder={t.copilot.keyPlaceholder}
                    autoComplete="off"
                    dir="ltr"
                  />
                </div>
                <div className="pack-dialog-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void handleSaveKey()}
                  >
                    {t.copilot.saveKey}
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void handleDeleteKey()}
                    disabled={!keySaved}
                  >
                    {t.copilot.deleteKey}
                  </button>
                </div>
                {keyStatus ? (
                  <p className="field-hint" role="status">
                    {keyStatus}
                  </p>
                ) : null}
              </>
            )}
          </details>
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.copilot.done}
          </button>
        </div>
      </div>
    </div>
  );
}
