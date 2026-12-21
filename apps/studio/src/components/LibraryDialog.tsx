import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { BlockLibrary } from "../workspace/libraries";

interface LibraryDialogProps {
  libraries: readonly BlockLibrary[];
  selectedBlockName: string | null;
  onSaveSelected: (name: string) => string | null;
  onInsert: (library: BlockLibrary) => void;
  onDelete: (libraryId: string) => void;
  onClose: () => void;
}

export function LibraryDialog({
  libraries,
  selectedBlockName,
  onSaveSelected,
  onInsert,
  onDelete,
  onClose,
}: LibraryDialogProps) {
  const { t, number } = useI18n();
  const [name, setName] = useState(selectedBlockName ?? t.libraries.defaultName);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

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

  function handleSave() {
    setError(null);
    const failure = onSaveSelected(name);
    if (failure) {
      const messages = t.libraries as unknown as Record<string, string>;
      setError(messages[failure] ?? failure);
      return;
    }
    setName(t.libraries.defaultName);
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="advanced-panel library-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="library-title"
        aria-describedby="library-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="library-title">{t.libraries.title}</h2>
            <p id="library-subtitle" className="panel-subtitle">
              {t.libraries.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.libraries.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="advanced-panel-body">
          <section className="settings-group" aria-labelledby="library-save-title">
            <h3 id="library-save-title">{t.libraries.saveSelected}</h3>
            <div className="field">
              <label htmlFor="library-name">{t.libraries.nameLabel}</label>
              <input
                id="library-name"
                type="text"
                value={name}
                maxLength={60}
                dir="auto"
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <p className="field-hint">
              {selectedBlockName
                ? interpolate(t.libraries.selectedHint, { name: selectedBlockName })
                : t.libraries.noSelection}
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={handleSave}
              disabled={!selectedBlockName}
            >
              <Icon name="save" size={18} />
              <span>{t.libraries.saveSelected}</span>
            </button>
            {error ? (
              <div className="editor-alert editor-alert-error" role="alert">
                <p>{error}</p>
              </div>
            ) : null}
          </section>
          <section className="settings-group" aria-labelledby="library-list-title">
            <h3 id="library-list-title">{t.libraries.savedTitle}</h3>
            {libraries.length === 0 ? (
              <p className="side-empty">{t.libraries.empty}</p>
            ) : (
              <ul className="pack-list">
                {libraries.map((library) => (
                  <li key={library.id} className="pack-card">
                    <div>
                      <strong>{library.name}</strong>
                      <small>
                        {interpolate(t.libraries.blocksCount, {
                          count: number(library.blockCount),
                        })}
                      </small>
                    </div>
                    <div className="library-actions">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => onInsert(library)}
                        aria-label={interpolate(t.libraries.insertLabel, { name: library.name })}
                      >
                        {t.libraries.insert}
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => onDelete(library.id)}
                        aria-label={interpolate(t.libraries.deleteLabel, { name: library.name })}
                      >
                        {t.libraries.delete}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="advanced-panel-footer">
          <button type="button" className="primary-button" onClick={onClose}>
            {t.advanced.done}
          </button>
        </div>
      </div>
    </div>
  );
}
