import { useEffect, useMemo, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectIr } from "../ir/types";
import {
  addState,
  addTransition,
  compileStateMachineToIr,
  removeState,
  removeTransition,
  updateState,
  updateTransition,
  type StateMachineDefinition,
  type TransitionTrigger,
} from "../statemachine/model";

interface StateMachineDesignerProps {
  project: { id: string; name: string };
  machine: StateMachineDefinition;
  onChange: (machine: StateMachineDefinition) => void;
  onApply: (ir: ProjectIr) => void;
  onClose: () => void;
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function StateMachineDesigner({
  project,
  machine,
  onChange,
  onApply,
  onClose,
}: StateMachineDesignerProps) {
  const { t, number } = useI18n();
  const [applied, setApplied] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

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

  const compiled = useMemo(() => compileStateMachineToIr(machine, project), [machine, project]);

  const columns = Math.min(3, Math.max(1, machine.states.length));
  const rows = Math.ceil(machine.states.length / columns);
  const diagramWidth = columns * 220 + 40;
  const diagramHeight = Math.max(130, rows * 150 + 20);
  const positions = new Map(
    machine.states.map((state, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      return [state.id, { x: 40 + col * 220, y: 30 + row * 150, width: 180, height: 80 }];
    }),
  );

  function update(patch: Partial<StateMachineDefinition>) {
    setApplied(false);
    onChange({ ...machine, ...patch });
  }

  function apply() {
    onApply(compiled);
    setApplied(true);
  }

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel statemachine-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="statemachine-title"
        aria-describedby="statemachine-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="statemachine-title">{t.stateMachine.title}</h2>
            <p id="statemachine-subtitle" className="panel-subtitle">
              {t.stateMachine.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.stateMachine.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body statemachine-body">
          <div className="statemachine-toolbar">
            <div className="field">
              <label htmlFor="sm-entry-trigger">{t.stateMachine.entryTrigger}</label>
              <input
                id="sm-entry-trigger"
                type="text"
                value={machine.entryTrigger}
                dir="ltr"
                maxLength={64}
                onChange={(event) => update({ entryTrigger: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="sm-initial-state">{t.stateMachine.initialState}</label>
              <select
                id="sm-initial-state"
                value={machine.initialStateId}
                onChange={(event) => update({ initialStateId: event.target.value })}
              >
                {machine.states.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="statemachine-toolbar-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => update(addState(machine))}
              >
                <Icon name="new" size={17} />
                <span>{t.stateMachine.addState}</span>
              </button>
              <span className="status-pill status-neutral" role="status" aria-live="polite">
                {interpolate(t.stateMachine.blockCount, { count: number(compiled.blocks.length) })}
              </span>
            </div>
          </div>

          <div
            className="statemachine-diagram"
            role="group"
            aria-label={t.stateMachine.diagramLabel}
          >
            <svg
              role="img"
              aria-label={t.stateMachine.diagramLabel}
              viewBox={`0 0 ${diagramWidth} ${diagramHeight}`}
              width="100%"
              height={diagramHeight}
            >
              <defs>
                <marker
                  id="sm-arrow"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                </marker>
              </defs>
              {machine.states.flatMap((state) =>
                state.transitions.map((transition) => {
                  const from = positions.get(state.id);
                  const to = positions.get(transition.to);
                  if (!from || !to) {
                    return [];
                  }
                  const x1 = from.x + from.width / 2;
                  const y1 = from.y + from.height;
                  const x2 = to.x + to.width / 2;
                  const y2 = to.y;
                  const labelX = (x1 + x2) / 2;
                  const labelY = (y1 + y2) / 2 - 4;
                  return [
                    <g key={`${state.id}-${transition.id}`} className="statemachine-edge">
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="currentColor"
                        strokeWidth="2"
                        markerEnd="url(#sm-arrow)"
                      />
                      <text x={labelX} y={labelY} textAnchor="middle" fontSize="11">
                        {truncate(transition.label || transition.trigger, 18)}
                      </text>
                    </g>,
                  ];
                }),
              )}
              {machine.states.map((state) => {
                const pos = positions.get(state.id)!;
                const isInitial = state.id === machine.initialStateId;
                return (
                  <g
                    key={state.id}
                    className={`statemachine-node${isInitial ? " is-initial" : ""}`}
                  >
                    <rect
                      x={pos.x}
                      y={pos.y}
                      width={pos.width}
                      height={pos.height}
                      rx="18"
                      fill={
                        isInitial
                          ? "var(--color-primary-soft, #ffe7d6)"
                          : "var(--color-surface, #fff)"
                      }
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <text
                      x={pos.x + pos.width / 2}
                      y={pos.y + 28}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                    >
                      {truncate(state.name, 20)}
                    </text>
                    <text
                      x={pos.x + pos.width / 2}
                      y={pos.y + 50}
                      textAnchor="middle"
                      fontSize="10"
                    >
                      {truncate(state.reply, 26)}
                    </text>
                    <text
                      x={pos.x + pos.width / 2}
                      y={pos.y + 68}
                      textAnchor="middle"
                      fontSize="9"
                      opacity="0.75"
                    >
                      {state.id === machine.initialStateId
                        ? t.stateMachine.startBadge
                        : `${state.transitions.length} ${t.stateMachine.transitionsShort}`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="statemachine-states">
            {machine.states.map((state) => (
              <article key={state.id} className="statemachine-card">
                <div className="statemachine-card-header">
                  <div className="field">
                    <label htmlFor={`sm-name-${state.id}`}>{t.stateMachine.stateName}</label>
                    <input
                      id={`sm-name-${state.id}`}
                      type="text"
                      maxLength={40}
                      value={state.name}
                      onChange={(event) =>
                        update(
                          updateState(machine, state.id, (current) => ({
                            ...current,
                            name: event.target.value,
                          })),
                        )
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="icon-button small-icon-button"
                    onClick={() => update(removeState(machine, state.id))}
                    disabled={machine.states.length <= 1}
                    aria-label={`${t.stateMachine.removeState} — ${state.name}`}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
                <div className="field">
                  <label htmlFor={`sm-reply-${state.id}`}>{t.stateMachine.reply}</label>
                  <textarea
                    id={`sm-reply-${state.id}`}
                    maxLength={120}
                    rows={2}
                    value={state.reply}
                    onChange={(event) =>
                      update(
                        updateState(machine, state.id, (current) => ({
                          ...current,
                          reply: event.target.value,
                        })),
                      )
                    }
                  />
                </div>
                <div className="statemachine-inline-fields">
                  <div className="field">
                    <label htmlFor={`sm-var-${state.id}`}>{t.stateMachine.setVariable}</label>
                    <input
                      id={`sm-var-${state.id}`}
                      type="text"
                      maxLength={40}
                      value={state.setVariable}
                      placeholder={t.stateMachine.optional}
                      onChange={(event) =>
                        update(
                          updateState(machine, state.id, (current) => ({
                            ...current,
                            setVariable: event.target.value,
                          })),
                        )
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`sm-val-${state.id}`}>{t.stateMachine.setValue}</label>
                    <input
                      id={`sm-val-${state.id}`}
                      type="number"
                      value={state.setValue}
                      onChange={(event) => {
                        const parsed = Number(event.target.value);
                        update(
                          updateState(machine, state.id, (current) => ({
                            ...current,
                            setValue: Number.isFinite(parsed) ? parsed : 0,
                          })),
                        );
                      }}
                    />
                  </div>
                </div>

                <div className="statemachine-transitions">
                  <h3>{t.stateMachine.transitions}</h3>
                  {state.transitions.length === 0 ? (
                    <p className="side-empty">{t.stateMachine.noTransitions}</p>
                  ) : (
                    state.transitions.map((transition) => (
                      <div key={transition.id} className="statemachine-transition-row">
                        <select
                          aria-label={t.stateMachine.trigger}
                          value={transition.trigger}
                          onChange={(event) =>
                            update(
                              updateTransition(machine, state.id, transition.id, (current) => ({
                                ...current,
                                trigger: event.target.value as TransitionTrigger,
                              })),
                            )
                          }
                        >
                          <option value="command">{t.stateMachine.triggers.command}</option>
                          <option value="button">{t.stateMachine.triggers.button}</option>
                          <option value="message">{t.stateMachine.triggers.message}</option>
                        </select>
                        <input
                          type="text"
                          maxLength={64}
                          aria-label={t.stateMachine.triggerLabel}
                          placeholder={t.stateMachine.triggerLabel}
                          value={transition.label}
                          onChange={(event) =>
                            update(
                              updateTransition(machine, state.id, transition.id, (current) => ({
                                ...current,
                                label: event.target.value,
                              })),
                            )
                          }
                        />
                        <select
                          aria-label={t.stateMachine.targetState}
                          value={transition.to}
                          onChange={(event) =>
                            update(
                              updateTransition(machine, state.id, transition.id, (current) => ({
                                ...current,
                                to: event.target.value,
                              })),
                            )
                          }
                        >
                          {machine.states.map((target) => (
                            <option key={target.id} value={target.id}>
                              {target.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="icon-button small-icon-button"
                          onClick={() => update(removeTransition(machine, state.id, transition.id))}
                          aria-label={t.stateMachine.removeTransition}
                        >
                          <Icon name="close" size={15} />
                        </button>
                      </div>
                    ))
                  )}
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => update(addTransition(machine, state.id))}
                  >
                    <Icon name="new" size={15} />
                    <span>{t.stateMachine.addTransition}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>

          {applied ? (
            <p className="statemachine-applied" role="status" aria-live="polite">
              <Icon name="check" size={17} />
              <span>{t.stateMachine.applied}</span>
            </p>
          ) : null}
        </div>

        <div className="advanced-panel-footer statemachine-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.stateMachine.close}
          </button>
          <button type="button" className="primary-button" onClick={apply}>
            <Icon name="check" size={17} />
            <span>{t.stateMachine.apply}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
