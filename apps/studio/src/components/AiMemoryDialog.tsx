import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";

interface AiMemoryDialogProps {
  projectName: string;
  usedKeys: readonly string[];
  onAdd: (type: "memory_save" | "memory_recall", key: string, fallback: string) => void;
  onClose: () => void;
}

const KEY_PATTERN = /^[A-Za-z0-9_]{2,40}$/;

export function AiMemoryDialog({ projectName, usedKeys, onAdd, onClose }: AiMemoryDialogProps) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [key, setKey] = useState("name");
  const [fallback, setFallback] = useState(t.aiMemory.fallbackPlaceholder);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  function add(type: "memory_save" | "memory_recall") {
    setError(null);
    setMessage(null);
    const normalizedKey = key.trim();
    if (!KEY_PATTERN.test(normalizedKey)) {
      setError(t.aiMemory.invalidKey);
      return;
    }
    const safeFallback = fallback.trim().slice(0, 80) || t.aiMemory.fallbackPlaceholder;
    onAdd(type, normalizedKey.toLowerCase(), safeFallback);
    const name = type === "memory_save" ? t.blocks.memory_save.name : t.blocks.memory_recall.name;
    setMessage(interpolate(t.aiMemory.added, { name, key: normalizedKey.toLowerCase() }));
  }

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel ai-memory-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-memory-title"
        aria-describedby="ai-memory-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="ai-memory-title">{t.aiMemory.title}</h2>
            <p id="ai-memory-subtitle" className="panel-subtitle">
              {t.aiMemory.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.aiMemory.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body ai-memory-body">
          <p className="field-hint">{t.aiMemory.hint}</p>
          <p className="field-hint">
            <bdi>{projectName}</bdi> · {t.aiMemory.note}
          </p>
          <div className="backup-grid">
            <div className="field">
              <label htmlFor="ai-memory-key">{t.aiMemory.keyLabel}</label>
              <input
                id="ai-memory-key"
                type="text"
                dir="ltr"
                maxLength={40}
                value={key}
                placeholder={t.aiMemory.keyPlaceholder}
                onChange={(event) => setKey(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="ai-memory-fallback">{t.aiMemory.fallbackLabel}</label>
              <input
                id="ai-memory-fallback"
                type="text"
                maxLength={80}
                value={fallback}
                placeholder={t.aiMemory.fallbackPlaceholder}
                onChange={(event) => setFallback(event.target.value)}
              />
            </div>
          </div>
          {error ? (
            <p className="backup-status backup-bad" role="alert">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="backup-status backup-ok" role="status">
              {message}
            </p>
          ) : null}
          <div className="backup-actions">
            <button type="button" className="primary-button" onClick={() => add("memory_save")}>
              <Icon name="save" size={17} />
              <span>{t.aiMemory.addRemember}</span>
            </button>
            <button type="button" className="secondary-button" onClick={() => add("memory_recall")}>
              <Icon name="learn" size={17} />
              <span>{t.aiMemory.addRecall}</span>
            </button>
          </div>
          <div>
            <h3>{t.aiMemory.usedTitle}</h3>
            {usedKeys.length === 0 ? (
              <p className="side-empty">{t.aiMemory.usedEmpty}</p>
            ) : (
              <ul className="pack-list">
                {usedKeys.map((usedKey) => (
                  <li key={usedKey} className="pack-card">
                    <strong dir="ltr">{usedKey}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.aiMemory.close}
          </button>
        </div>
      </div>
    </div>
  );
}
