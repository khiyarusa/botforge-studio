import { useEffect, useRef } from "react";

import { CORE_BLOCKS } from "@botforge/blocks";
import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import { explainBlock } from "../learning/block-explain";

interface ExplainDialogProps {
  blockType: string;
  onSelectBlock?: (type: string) => void;
  onClose: () => void;
}

export function ExplainDialog({ blockType, onSelectBlock, onClose }: ExplainDialogProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const blockTexts = t.blocks as unknown as Record<string, { name: string }>;
  const explanation = explainBlock(blockType, t);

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
        className="advanced-panel explain-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="explain-title"
        ref={dialogRef}
      >
        <div className="advanced-panel-header">
          <div>
            <p className="eyebrow">{t.editor.blockLibraryTitle}</p>
            <h2 id="explain-title">{explanation?.name ?? blockType}</h2>
            <p className="panel-subtitle">{t.editor.blockLibraryHint}</p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.learning.hideExplain}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body explain-body">
          {onSelectBlock ? (
            <div className="field">
              <label htmlFor="explain-block-select">{t.learning.chooseBlock}</label>
              <select
                id="explain-block-select"
                value={blockType}
                onChange={(event) => onSelectBlock(event.target.value)}
              >
                {CORE_BLOCKS.map((block) => (
                  <option key={block.type} value={block.type}>
                    {blockTexts[block.type]?.name ?? block.type}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {explanation ? (
            <>
              <span className={`explain-chip tone-${explanation.category}`}>
                {explanation.categoryLabel}
                {explanation.dangerous ? ` · ${t.editor.dangerBadge}` : ""}
              </span>
              <section className="explain-section">
                <h3>{t.learning.whatItDoes}</h3>
                <p>{explanation.description}</p>
              </section>
              <section className="explain-section">
                <h3>{t.learning.example}</h3>
                <p className="explain-example">
                  <code>{explanation.example}</code>
                </p>
              </section>
              <section className="explain-section">
                <h3>{t.learning.commonMistake}</h3>
                <p>{explanation.mistake}</p>
              </section>
              {explanation.related.length > 0 ? (
                <section className="explain-section">
                  <h3>{t.learning.related}</h3>
                  <div className="explain-related">
                    {explanation.relatedTypes.map((relatedType, index) => (
                      <button
                        key={relatedType}
                        type="button"
                        className="related-chip"
                        onClick={() => onSelectBlock?.(relatedType)}
                        disabled={!onSelectBlock}
                      >
                        {explanation.related[index]}
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
              <section className="explain-section explain-lesson">
                <h3>{t.learning.miniLesson}</h3>
                <p>{explanation.lesson}</p>
              </section>
            </>
          ) : (
            <p>{interpolate(t.learning.chooseBlock, {})}</p>
          )}
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.learning.closeExplain}
          </button>
        </div>
      </div>
    </div>
  );
}
