import { useMemo, useState } from "react";

import { BLOCK_CATEGORIES, CORE_BLOCKS, getBlockDefinition } from "@botforge/blocks";
import { Icon, type IconName } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import { explainBlock } from "../learning/block-explain";
import { PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from "./panel-state";

function blockName(messages: ReturnType<typeof useI18n>["t"], type: string): string {
  const blocks = messages.blocks as unknown as Record<string, { name?: string }>;
  return blocks[type]?.name ?? type;
}

export function PanelResizeHandle({
  width,
  onChange,
  label,
}: {
  width: number;
  onChange: (width: number) => void;
  label: string;
}) {
  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    const isRtl = document.documentElement.dir === "rtl";
    const target = event.currentTarget;
    target.setPointerCapture?.(event.pointerId);
    const move = (moveEvent: PointerEvent) => {
      const delta = (moveEvent.clientX - startX) * (isRtl ? 1 : -1);
      onChange(startWidth + delta);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  return (
    <div
      className="v6-panel-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={PANEL_MIN_WIDTH}
      aria-valuemax={PANEL_MAX_WIDTH}
      aria-valuenow={Math.round(width)}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          onChange(width + 12);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          onChange(width - 12);
        } else if (event.key === "Home") {
          event.preventDefault();
          onChange(PANEL_MIN_WIDTH);
        } else if (event.key === "End") {
          event.preventDefault();
          onChange(PANEL_MAX_WIDTH);
        }
      }}
    />
  );
}

export function ContextHelpCard({
  blockType,
  onShowMe,
}: {
  blockType: string | null;
  onShowMe?: () => void;
}) {
  const { t } = useI18n();
  const explanation = blockType ? explainBlock(blockType, t) : null;
  if (!explanation) {
    return (
      <section key="help-empty" className="side-card v6-help-card" aria-labelledby="v6-help-title">
        <h2 id="v6-help-title">{t.editor.panelHelpTitle}</h2>
        <p className="side-empty">{t.editor.helpSelectBlock}</p>
      </section>
    );
  }
  return (
    <section
      key={`help-${blockType}`}
      className="side-card v6-help-card"
      aria-labelledby="v6-help-title"
    >
      <div className="side-card-header">
        <h2 id="v6-help-title">{explanation.name}</h2>
        {onShowMe ? (
          <button type="button" className="secondary-button" onClick={onShowMe}>
            <Icon name="fit" size={15} />
            <span>{t.editor.helpShowMe}</span>
          </button>
        ) : null}
      </div>
      <p className="v6-help-description">{explanation.description}</p>
      <div className="v6-help-block">
        <h3>{t.learning.example}</h3>
        <code className="v6-help-example">{explanation.example}</code>
      </div>
      <div className="v6-help-block">
        <h3>{t.learning.commonMistake}</h3>
        <p>{explanation.mistake}</p>
      </div>
    </section>
  );
}

export function TutorialTipCard({
  title,
  body,
  tip,
  progress,
}: {
  title?: string;
  body?: string;
  tip?: string;
  progress?: string;
}) {
  const { t } = useI18n();
  return (
    <section className="side-card v6-tip-card" aria-labelledby="v6-tip-title">
      <div className="side-card-header">
        <h2 id="v6-tip-title">{t.editor.helpTipTitle}</h2>
        {progress ? <span className="status-pill status-neutral">{progress}</span> : null}
      </div>
      {title ? <strong>{title}</strong> : null}
      {body ? <p>{body}</p> : null}
      {tip ? (
        <p className="v6-tip-line">
          <Icon name="sparkles" size={15} />
          <span>{tip}</span>
        </p>
      ) : (
        <p className="side-empty">{t.editor.helpNoTutorial}</p>
      )}
    </section>
  );
}

const ADVANCED_FIELDS = new Set([
  "fallback",
  "timeout",
  "timeout_ms",
  "delay_ms",
  "headers",
  "parse_mode",
  "silent",
  "disable_web_page_preview",
  "retries",
  "method",
  "body",
]);

export function InspectorPanel({
  blockType,
  values,
  onChange,
}: {
  blockType: string | null;
  values: Record<string, string>;
  onChange: (field: string, value: string) => void;
}) {
  const { t } = useI18n();
  const definition = blockType ? getBlockDefinition(blockType) : null;
  if (!blockType || !definition) {
    return (
      <section className="side-card v6-inspector" aria-labelledby="v6-inspector-title">
        <h2 id="v6-inspector-title">{t.editor.panelInspectorTitle}</h2>
        <p className="side-empty">{t.editor.inspectorEmpty}</p>
      </section>
    );
  }
  const parts = (definition.parts ?? []).filter(
    (part) =>
      part.kind === "field-text" || part.kind === "field-number" || part.kind === "field-dropdown",
  );
  const terms = t.validation.terms as unknown as Record<string, string>;
  const blockText = t.blocks as unknown as Record<string, { options?: Record<string, string> }>;
  const mainParts = parts.filter((part) => !ADVANCED_FIELDS.has(part.name));
  const advancedParts = parts.filter((part) => ADVANCED_FIELDS.has(part.name));
  const renderField = (part: (typeof parts)[number]) => {
    const value = values[part.name] ?? "";
    const label = terms[part.name] ?? part.name.replaceAll("_", " ");
    const id = `inspector-${blockType}-${part.name}`;
    let error: string | null = null;
    if (part.kind === "field-number") {
      const numeric = Number(value);
      if (value.trim() === "" || Number.isNaN(numeric)) {
        error = interpolate(t.editor.inspectorInvalidNumber, {
          min: part.min ?? "-∞",
          max: part.max ?? "∞",
        });
      } else if (part.min !== undefined && numeric < part.min) {
        error = interpolate(t.editor.inspectorInvalidNumber, {
          min: part.min,
          max: part.max ?? "∞",
        });
      } else if (part.max !== undefined && numeric > part.max) {
        error = interpolate(t.editor.inspectorInvalidNumber, {
          min: part.min ?? "-∞",
          max: part.max,
        });
      }
    } else if (
      part.kind === "field-text" &&
      (part.name === "command" || part.name === "key") &&
      value.trim() === ""
    ) {
      error = t.editor.inspectorInvalidRequired;
    }
    return (
      <div className="field v6-inspector-field" key={part.name}>
        <label htmlFor={id}>{label}</label>
        {part.kind === "field-dropdown" ? (
          <select
            id={id}
            value={value}
            aria-invalid={error ? true : undefined}
            onChange={(event) => onChange(part.name, event.target.value)}
          >
            {part.options.map((option) => {
              const optionLabel = blockText[blockType]?.options?.[option.labelKey] ?? option.value;
              return (
                <option key={option.value} value={option.value}>
                  {optionLabel}
                </option>
              );
            })}
          </select>
        ) : (
          <input
            id={id}
            type={part.kind === "field-number" ? "number" : "text"}
            value={value}
            min={part.kind === "field-number" ? part.min : undefined}
            max={part.kind === "field-number" ? part.max : undefined}
            aria-invalid={error ? true : undefined}
            onChange={(event) => onChange(part.name, event.target.value)}
          />
        )}
        {error ? (
          <p className="v6-field-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  };
  return (
    <section className="side-card v6-inspector" aria-labelledby="v6-inspector-title">
      <h2 id="v6-inspector-title">{blockName(t, blockType)}</h2>
      {mainParts.length > 0 ? (
        <div className="v6-inspector-fields">{mainParts.map(renderField)}</div>
      ) : (
        <p className="side-empty">{t.editor.inspectorEmpty}</p>
      )}
      {advancedParts.length > 0 ? (
        <details className="v6-advanced-fields">
          <summary>{t.editor.inspectorAdvanced}</summary>
          <div className="v6-inspector-fields">{advancedParts.map(renderField)}</div>
        </details>
      ) : null}
    </section>
  );
}

export interface PaletteProps {
  searchQuery: string;
  recent: readonly string[];
  favorites: readonly string[];
  onAddBlock: (type: string) => void;
  onToggleFavorite: (type: string) => void;
}

export function PaletteExtras({
  searchQuery,
  recent,
  favorites,
  onAddBlock,
  onToggleFavorite,
}: PaletteProps) {
  const { t } = useI18n();
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const categories = useMemo(() => {
    const names = t.blockCategories as unknown as Record<string, string>;
    return BLOCK_CATEGORIES.map((category) => ({
      id: category,
      label: names[category] ?? category,
      blocks: CORE_BLOCKS.filter((block) => block.category === category),
    }));
  }, [t]);
  const suggestions = useMemo(() => {
    const preferred = [...recent, ...favorites, "event_command", "send_message", "send_buttons"];
    const unique: string[] = [];
    for (const type of preferred) {
      if (!unique.includes(type) && getBlockDefinition(type)) unique.push(type);
      if (unique.length >= 3) break;
    }
    return unique;
  }, [recent, favorites]);
  if (searchQuery.trim().length > 0) return null;
  const recentRow = [...new Set([...favorites, ...recent])].slice(0, 8);
  return (
    <div className="v6-palette-extras">
      <section aria-labelledby="palette-suggestions-title">
        <h3 id="palette-suggestions-title">{t.editor.paletteSuggestions}</h3>
        <div className="v6-palette-chips">
          {suggestions.map((type) => (
            <button
              key={type}
              type="button"
              className="v6-block-chip"
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData("text/x-botforge-block", type);
                event.dataTransfer.effectAllowed = "copy";
              }}
              onClick={() => onAddBlock(type)}
            >
              <span
                className={`search-result-dot tone-${getBlockDefinition(type)?.category ?? "events"}`}
              />
              <span>{blockName(t, type)}</span>
            </button>
          ))}
        </div>
      </section>
      <section aria-labelledby="palette-recent-title">
        <h3 id="palette-recent-title">{t.editor.paletteRecent}</h3>
        {recentRow.length > 0 ? (
          <div className="v6-palette-chips">
            {recentRow.map((type) => (
              <span className="v6-recent-chip" key={type}>
                <button
                  type="button"
                  className="v6-block-chip"
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/x-botforge-block", type);
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => onAddBlock(type)}
                >
                  {blockName(t, type)}
                </button>
                <button
                  type="button"
                  className="v6-fav-button"
                  aria-label={interpolate(
                    favorites.includes(type)
                      ? t.editor.paletteRemoveFavorite
                      : t.editor.paletteAddFavorite,
                    { name: blockName(t, type) },
                  )}
                  aria-pressed={favorites.includes(type)}
                  onClick={() => onToggleFavorite(type)}
                >
                  ★
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="side-empty">{t.editor.paletteEmptyRecent}</p>
        )}
      </section>
      <section aria-labelledby="palette-categories-title">
        <h3 id="palette-categories-title">{t.editor.paletteCategories}</h3>
        <div className="v6-palette-categories">
          {categories.map((category) => (
            <details
              key={category.id}
              open={openCategory === category.id}
              onToggle={(event) => {
                if ((event.currentTarget as HTMLDetailsElement).open) {
                  setOpenCategory(category.id);
                } else if (openCategory === category.id) {
                  setOpenCategory(null);
                }
              }}
            >
              <summary>{category.label}</summary>
              <div className="v6-palette-category-grid">
                {category.blocks.map((block) => (
                  <span className="v6-recent-chip" key={block.type}>
                    <button
                      type="button"
                      className="v6-block-chip"
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData("text/x-botforge-block", block.type);
                        event.dataTransfer.effectAllowed = "copy";
                      }}
                      onClick={() => onAddBlock(block.type)}
                    >
                      {blockName(t, block.type)}
                    </button>
                    <button
                      type="button"
                      className="v6-fav-button"
                      aria-label={interpolate(
                        favorites.includes(block.type)
                          ? t.editor.paletteRemoveFavorite
                          : t.editor.paletteAddFavorite,
                        { name: blockName(t, block.type) },
                      )}
                      aria-pressed={favorites.includes(block.type)}
                      onClick={() => onToggleFavorite(block.type)}
                    >
                      {favorites.includes(block.type) ? "★" : "☆"}
                    </button>
                  </span>
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

export function PanelPinButton({ pinned, onToggle }: { pinned: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const label = pinned ? t.editor.panelUnpin : t.editor.panelPin;
  const icon: IconName = "fit";
  return (
    <button
      type="button"
      className="icon-button v6-pin-button"
      aria-label={label}
      title={label}
      aria-pressed={pinned}
      onClick={onToggle}
    >
      <Icon name={icon} size={15} />
    </button>
  );
}
