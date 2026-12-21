import { useEffect, useMemo, useState } from "react";

import type { BlockDefinition } from "@botforge/blocks";
import { Icon } from "@botforge/ui";
import type * as BlocklyTypes from "blockly/core";

import { interpolate, useI18n } from "../i18n";
import {
  addKeyboardBlock,
  applyKeyboardField,
  connectKeyboardBlocks,
  deleteKeyboardBlock,
  disconnectKeyboardBlock,
  moveKeyboardBlockUp,
  readKeyboardBlocks,
} from "../editor/keyboard-canvas";

interface KeyboardCanvasPanelProps {
  workspace: BlocklyTypes.WorkspaceSvg | null;
  definitions: readonly BlockDefinition[];
  onSelectBlock?: (blockId: string | null) => void;
  onAnnounce?: (message: string) => void;
  onClose: () => void;
}

export function KeyboardCanvasPanel({
  workspace,
  definitions,
  onSelectBlock,
  onAnnounce,
  onClose,
}: KeyboardCanvasPanelProps) {
  const { t } = useI18n();
  const [tick, setTick] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addType, setAddType] = useState("event_command");
  const [targetId, setTargetId] = useState("");
  const [draftFields, setDraftFields] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!workspace) return;
    const listener = () => setTick((value) => value + 1);
    workspace.addChangeListener(listener);
    return () => workspace.removeChangeListener(listener);
  }, [workspace]);

  useEffect(() => {
    const addSelect = document.getElementById("keyboard-add-block");
    if (addSelect instanceof HTMLElement) {
      addSelect.focus();
    }
  }, []);

  const blockNames = useMemo(() => {
    const blockTexts = t.blocks as unknown as Record<string, { name?: string }>;
    return Object.fromEntries(
      definitions.map((definition) => [
        definition.type,
        blockTexts[definition.type]?.name ?? definition.type,
      ]),
    );
  }, [definitions, t]);

  const blocks = useMemo(() => {
    void tick;
    return workspace ? readKeyboardBlocks(workspace, blockNames) : [];
  }, [workspace, blockNames, tick]);
  const selected = blocks.find((block) => block.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedId && !blocks.some((block) => block.id === selectedId)) {
      setSelectedId(null);
      onSelectBlock?.(null);
    }
  }, [blocks, selectedId, onSelectBlock]);

  useEffect(() => {
    if (!selectedId || !workspace) {
      setDraftFields({});
      return;
    }
    const current = readKeyboardBlocks(workspace).find((block) => block.id === selectedId);
    setDraftFields(
      current ? Object.fromEntries(current.fields.map((field) => [field.name, field.value])) : {},
    );
  }, [selectedId, workspace]);

  useEffect(() => {
    if (targetId && !blocks.some((block) => block.id === targetId && block.id !== selectedId)) {
      setTargetId("");
    }
  }, [blocks, targetId, selectedId]);

  function announce(text: string) {
    setMessage(text);
    onAnnounce?.(text);
  }

  function selectBlock(blockId: string) {
    setSelectedId(blockId);
    setTargetId("");
    onSelectBlock?.(blockId);
    if (workspace) {
      const block = workspace.getBlockById(blockId);
      if (block) {
        if (block instanceof Object && "select" in block && typeof block.select === "function") {
          (block as BlocklyTypes.BlockSvg).select();
        }
        workspace.centerOnBlock?.(blockId);
      }
    }
    const found = blocks.find((block) => block.id === blockId);
    announce(interpolate(t.accessibility.blockSelected, { name: found?.name ?? blockId }));
    setTick((value) => value + 1);
  }

  function handleAddBlock() {
    if (!workspace) return;
    try {
      const block = addKeyboardBlock(workspace, addType);
      const name = blockNames[addType] ?? addType;
      setSelectedId(block.id);
      setTargetId("");
      onSelectBlock?.(block.id);
      announce(interpolate(t.accessibility.blockAdded, { name }));
      setTick((value) => value + 1);
      requestAnimationFrame(() => {
        document.querySelector<HTMLButtonElement>(`[data-keyboard-block="${block.id}"]`)?.focus();
      });
    } catch {
      announce(t.accessibility.applyError);
    }
  }

  function handleApplyFields() {
    if (!workspace || !selected) return;
    let failed = false;
    for (const field of selected.fields) {
      const nextValue = draftFields[field.name] ?? field.value;
      if (!applyKeyboardField(workspace, selected.id, field.name, nextValue)) {
        failed = true;
      }
    }
    announce(failed ? t.accessibility.applyError : t.accessibility.fieldApplied);
    setTick((value) => value + 1);
  }

  function handleConnect() {
    if (!workspace || !selected || !targetId) return;
    const result = connectKeyboardBlocks(workspace, selected.id, targetId);
    if (result.ok) {
      const target = blocks.find((block) => block.id === targetId);
      announce(
        interpolate(t.accessibility.connected, {
          from: selected.name,
          to: target?.name ?? targetId,
        }),
      );
    } else if (result.reason === "cycle") {
      announce(t.accessibility.compatibilityError);
    } else {
      announce(t.accessibility.connectError);
    }
    setTick((value) => value + 1);
  }

  function handleDisconnect() {
    if (!workspace || !selected) return;
    const changed = disconnectKeyboardBlock(workspace, selected.id);
    announce(
      changed
        ? interpolate(t.accessibility.disconnected, { name: selected.name })
        : t.accessibility.connectError,
    );
    setTick((value) => value + 1);
  }

  function handleDelete() {
    if (!workspace || !selected) return;
    const name = selected.name;
    deleteKeyboardBlock(workspace, selected.id);
    setSelectedId(null);
    onSelectBlock?.(null);
    announce(interpolate(t.accessibility.blockDeleted, { name }));
    setTick((value) => value + 1);
  }

  function handleMoveUp() {
    if (!workspace || !selected) return;
    if (moveKeyboardBlockUp(workspace, selected.id)) {
      announce(interpolate(t.accessibility.reordered, { name: selected.name }));
      setTick((value) => value + 1);
    }
  }

  return (
    <section
      id="keyboard-canvas"
      className="keyboard-canvas-panel"
      aria-labelledby="keyboard-canvas-title"
      tabIndex={-1}
      data-testid="keyboard-canvas"
    >
      <div className="keyboard-canvas-header">
        <div>
          <h2 id="keyboard-canvas-title">{t.accessibility.title}</h2>
          <p className="field-hint">{t.accessibility.hint}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label={t.accessibility.closeKeyboardCanvas}
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      <p className="keyboard-live" role="status" aria-live="polite" aria-atomic="true">
        {message || t.accessibility.shortcutHint}
      </p>

      <div className="keyboard-canvas-controls">
        <div className="field">
          <label htmlFor="keyboard-add-block">{t.accessibility.addBlockLabel}</label>
          <select
            id="keyboard-add-block"
            value={addType}
            onChange={(event) => setAddType(event.target.value)}
          >
            {definitions.map((definition) => (
              <option key={definition.type} value={definition.type}>
                {blockNames[definition.type] ?? definition.type}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="primary-button" onClick={handleAddBlock}>
          <Icon name="new" size={17} />
          <span>{t.accessibility.addBlockButton}</span>
        </button>
      </div>

      <div className="keyboard-canvas-grid">
        <div>
          <h3>{t.accessibility.blocksLabel}</h3>
          {blocks.length === 0 ? (
            <p className="side-empty">{t.accessibility.noBlocks}</p>
          ) : (
            <ul className="keyboard-block-list" aria-label={t.accessibility.blocksLabel}>
              {blocks.map((block) => (
                <li
                  key={block.id}
                  style={{ paddingInlineStart: `${Math.min(block.depth, 3) * 0.75}rem` }}
                >
                  <button
                    type="button"
                    className={`keyboard-block-button${block.id === selectedId ? " is-selected" : ""}`}
                    aria-pressed={block.id === selectedId}
                    data-keyboard-block={block.id}
                    onClick={() => selectBlock(block.id)}
                  >
                    <span dir="auto">{block.name}</span>
                    {block.nextName ? (
                      <small>
                        → <bdi>{block.nextName}</bdi>
                      </small>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="keyboard-block-editor">
          <h3>{t.accessibility.selectedTitle}</h3>
          {!selected ? (
            <p className="side-empty">{t.accessibility.noSelection}</p>
          ) : (
            <>
              <p className="keyboard-selected-name">
                <strong>{selected.name}</strong>
              </p>
              <h4>{t.accessibility.fieldsTitle}</h4>
              {selected.fields.length === 0 ? (
                <p className="field-hint">{t.accessibility.noFields}</p>
              ) : (
                <div className="keyboard-fields">
                  {selected.fields.map((field) => {
                    const id = `keyboard-field-${selected.id}-${field.name}`;
                    const value = draftFields[field.name] ?? field.value;
                    return (
                      <div className="field" key={field.name}>
                        <label htmlFor={id}>
                          {interpolate(t.accessibility.fieldLabel, { name: field.name })}
                        </label>
                        {field.kind === "dropdown" ? (
                          <select
                            id={id}
                            value={value}
                            onChange={(event) =>
                              setDraftFields((current) => ({
                                ...current,
                                [field.name]: event.target.value,
                              }))
                            }
                          >
                            {(field.options ?? []).map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        ) : field.kind === "checkbox" ? (
                          <input
                            id={id}
                            type="checkbox"
                            checked={value === "true" || value === "TRUE"}
                            onChange={(event) =>
                              setDraftFields((current) => ({
                                ...current,
                                [field.name]: event.target.checked ? "true" : "false",
                              }))
                            }
                          />
                        ) : (
                          <input
                            id={id}
                            type={field.kind === "number" ? "number" : "text"}
                            dir="ltr"
                            value={value}
                            onChange={(event) =>
                              setDraftFields((current) => ({
                                ...current,
                                [field.name]: event.target.value,
                              }))
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                  <button type="button" className="secondary-button" onClick={handleApplyFields}>
                    {t.accessibility.applyField}
                  </button>
                </div>
              )}

              <h4>{t.accessibility.connectLabel}</h4>
              <div className="keyboard-connect-row">
                <label className="visually-hidden" htmlFor="keyboard-connect-target">
                  {t.accessibility.connectLabel}
                </label>
                <select
                  id="keyboard-connect-target"
                  value={targetId}
                  onChange={(event) => setTargetId(event.target.value)}
                >
                  <option value="">{t.accessibility.connectTargetNone}</option>
                  {blocks
                    .filter((block) => block.id !== selected.id)
                    .map((block) => (
                      <option key={block.id} value={block.id}>
                        {block.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!targetId}
                  onClick={handleConnect}
                >
                  {t.accessibility.connectButton}
                </button>
              </div>
              <div className="keyboard-connect-actions">
                <button type="button" className="text-button" onClick={handleDisconnect}>
                  {t.accessibility.disconnectButton}
                </button>
                <button type="button" className="text-button" onClick={handleMoveUp}>
                  {t.accessibility.moveUp}
                </button>
                <button type="button" className="text-button danger-text" onClick={handleDelete}>
                  {t.accessibility.deleteButton}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
