import { useEffect, useRef, useState, type FormEvent } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectIr } from "../ir/types";
import {
  createSimulatorState,
  runSimulation,
  type ChatButton,
  type ChatMessage,
  type GameState,
  type SavedDataRow,
  type SceneState,
  type ServiceState,
  type SimulationResult,
  createGameState,
  createSceneState,
  createServiceState,
} from "../simulator/engine";

interface SimulatorPanelProps {
  getIr: () => ProjectIr;
  activeBlockName: string | null;
  autoRunSignal?: number;
  autoRunCommand?: string;
  onActiveBlockChange: (blockId: string | null) => void;
  hasMiniApp?: boolean;
}

interface PendingRun {
  result: SimulationResult;
  index: number;
  inputText: string;
}

export function SimulatorPanel({
  getIr,
  activeBlockName,
  autoRunSignal = 0,
  autoRunCommand = "/start",
  onActiveBlockChange,
  hasMiniApp = false,
}: SimulatorPanelProps) {
  const { t, number } = useI18n();
  const [groupMode, setGroupMode] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [variables, setVariables] = useState<Record<string, number>>({});
  const [tables, setTables] = useState<Record<string, string>>({});
  const [savedData, setSavedData] = useState<Record<string, SavedDataRow>>({});
  const [game, setGame] = useState<GameState>(() => createGameState());
  const [service, setService] = useState<ServiceState>(() => createServiceState());
  const [scene, setScene] = useState<SceneState>(() => createSceneState());
  const [virtualNow, setVirtualNow] = useState(0);
  const [lastError, setLastError] = useState("");
  const [updatesCount, setUpdatesCount] = useState(0);
  const [errorsCount, setErrorsCount] = useState(0);
  const [input, setInput] = useState("");
  const [miniAppScore, setMiniAppScore] = useState("12");
  const [pending, setPending] = useState<PendingRun | null>(null);
  const nextIdRef = useRef(1);
  const lastAutoRunRef = useRef(0);

  const variableEntries = Object.entries(variables);
  const tableEntries = Object.entries(tables);
  const dataEntries = Object.entries(savedData);
  const wallet = game.wallets["1001"] ?? { coins: 0, xp: 0, lives: 3 };
  const inventoryEntries = Object.entries(game.inventory["1001"] ?? {});
  const spriteEntries = Object.entries(scene.sprites);

  function baseState() {
    if (pending) {
      return pending.result.finalState;
    }
    return {
      messages: chat,
      variables,
      tables,
      data: savedData,
      game,
      scene,
      service,
      nextMessageId: nextIdRef.current,
      virtualNow,
      lastError,
      updatesCount,
      errorsCount,
    };
  }

  function announceSimulatorAction(inputText: string, result: SimulationResult) {
    if (typeof window === "undefined") {
      return;
    }
    const replies = result.finalState.messages
      .filter((message) => message.sender === "bot")
      .map((message) => message.text);
    window.dispatchEvent(
      new CustomEvent("botforge:simulator-action", {
        detail: {
          input: inputText,
          matched: result.matchedEvent,
          ok: Boolean(result.matchedEvent) && !result.finalState.lastError,
          replies,
          blockId: result.steps[result.steps.length - 1]?.blockId ?? null,
        },
      }),
    );
  }

  function submitInput(
    text: string,
    button?: ChatButton,
    miniAppData?: string,
    runImmediately = false,
  ) {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    const base = baseState();
    const result = runSimulation(
      getIr(),
      {
        text: trimmed,
        ...(button ? { button } : {}),
        ...(miniAppData !== undefined ? { miniAppData } : {}),
      },
      {
        groupMode,
        admin,
        fakeUserName: t.simulator.userName,
        previousState: base,
      },
    );

    nextIdRef.current = result.finalState.nextMessageId;

    if (!result.matchedEvent) {
      const systemMessage: ChatMessage = {
        id: `msg-${nextIdRef.current}`,
        sender: "system",
        text: t.simulator.noMatch,
      };
      nextIdRef.current += 1;
      setChat([...base.messages, result.userMessage, systemMessage]);
      setVariables({ ...base.variables });
      setTables({ ...base.tables });
      setSavedData({ ...base.data });
      setGame(JSON.parse(JSON.stringify(base.game)) as GameState);
      setScene(JSON.parse(JSON.stringify(base.scene)) as SceneState);
      setService({ ...base.service });
      setVirtualNow(base.virtualNow);
      setLastError(base.lastError);
      setUpdatesCount(base.updatesCount);
      setErrorsCount(base.errorsCount);
      setPending(null);
      onActiveBlockChange(null);
      announceSimulatorAction(trimmed, result);
      return;
    }

    if (runImmediately) {
      setChat(result.finalState.messages);
      setVariables({ ...result.finalState.variables });
      setTables({ ...result.finalState.tables });
      setSavedData({ ...result.finalState.data });
      setGame(result.finalState.game);
      setScene(result.finalState.scene);
      setService(result.finalState.service);
      setVirtualNow(result.finalState.virtualNow);
      setLastError(result.finalState.lastError);
      setUpdatesCount(result.finalState.updatesCount);
      setErrorsCount(result.finalState.errorsCount);
      nextIdRef.current = Math.max(nextIdRef.current, result.finalState.nextMessageId);
      const lastStep = result.steps[result.steps.length - 1];
      onActiveBlockChange(lastStep?.blockId ?? null);
      setPending(null);
      announceSimulatorAction(trimmed, result);
      return;
    }

    setChat([...base.messages, result.userMessage]);
    setVariables({ ...base.variables });
    setTables({ ...base.tables });
    setSavedData({ ...base.data });
    setGame(JSON.parse(JSON.stringify(base.game)) as GameState);
    setScene(JSON.parse(JSON.stringify(base.scene)) as SceneState);
    setService({ ...base.service });
    setVirtualNow(base.virtualNow);
    setLastError(base.lastError);
    setPending({ result, index: 0, inputText: trimmed });
    onActiveBlockChange(null);
  }

  useEffect(() => {
    if (autoRunSignal <= 0 || autoRunSignal === lastAutoRunRef.current) {
      return;
    }
    lastAutoRunRef.current = autoRunSignal;
    submitInput(autoRunCommand, undefined, undefined, true);
    // submitInput closes over the latest simulator state for this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRunSignal, autoRunCommand]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitInput(input);
    setInput("");
  }

  function handleButton(button: ChatButton) {
    if (button.webApp) {
      const base = baseState();
      const systemMessage: ChatMessage = {
        id: `msg-${nextIdRef.current}`,
        sender: "system",
        text: t.simulator.miniAppOpened,
      };
      nextIdRef.current += 1;
      setChat([...base.messages, systemMessage]);
      return;
    }
    submitInput(button.text, button);
  }

  function submitMiniAppScore() {
    const parsed = Number(miniAppScore);
    const score = Number.isFinite(parsed) ? Math.min(100000, Math.max(0, Math.round(parsed))) : 0;
    const duration = getIr().miniApp?.durationSeconds ?? 15;
    submitInput("[mini_app]", undefined, JSON.stringify({ v: 1, game: "tap", score, duration }));
  }

  function applyStep(step: SimulationResult["steps"][number]) {
    if (step.message) {
      const message = step.message;
      setChat((current) => [...current, message]);
    }
    if (step.variable) {
      const variable = step.variable;
      setVariables((current) => ({ ...current, [variable.name]: variable.value }));
    }
    if (step.table) {
      const table = step.table;
      setTables((current) => ({ ...current, [table.key]: table.value }));
    }
    if (step.tableRemoved) {
      const key = step.tableRemoved;
      setTables((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
    if (step.data) {
      const row = step.data;
      setSavedData((current) => ({
        ...current,
        [row.key]: { value: row.value, number: row.number },
      }));
    }
    if (step.dataRemoved) {
      const key = step.dataRemoved;
      setSavedData((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
    if (step.dataCleared) {
      setSavedData({});
    }
    if (step.game) {
      setGame(step.game);
    }
    if (step.scene) {
      setScene(JSON.parse(JSON.stringify(step.scene)) as SceneState);
    }
    if (step.service) {
      setService(step.service);
    }
    if (typeof step.virtualTime === "number") {
      setVirtualNow(step.virtualTime);
    }
    if (step.error) {
      setLastError(step.error);
    }
    onActiveBlockChange(step.blockId);
  }

  function handleStep() {
    if (!pending) {
      return;
    }
    const step = pending.result.steps[pending.index];
    if (!step) {
      setPending(null);
      return;
    }
    applyStep(step);
    const nextIndex = pending.index + 1;
    if (nextIndex >= pending.result.steps.length) {
      setUpdatesCount(pending.result.finalState.updatesCount);
      setErrorsCount(pending.result.finalState.errorsCount);
      setPending(null);
      announceSimulatorAction(pending.inputText, pending.result);
    } else {
      setPending({ ...pending, index: nextIndex });
    }
  }

  function handleRunAll() {
    if (!pending) {
      return;
    }
    const { result } = pending;
    setChat(result.finalState.messages);
    setVariables({ ...result.finalState.variables });
    setTables({ ...result.finalState.tables });
    setSavedData({ ...result.finalState.data });
    setGame(result.finalState.game);
    setScene(result.finalState.scene);
    setService(result.finalState.service);
    setVirtualNow(result.finalState.virtualNow);
    setLastError(result.finalState.lastError);
    nextIdRef.current = Math.max(nextIdRef.current, result.finalState.nextMessageId);
    const lastStep = result.steps[result.steps.length - 1];
    onActiveBlockChange(lastStep?.blockId ?? null);
    announceSimulatorAction(pending.inputText, result);
    setPending(null);
  }

  function handleReset() {
    setChat([]);
    setVariables({});
    setTables({});
    setSavedData({});
    setGame(createGameState());
    setScene(createSceneState());
    setService(createServiceState());
    setVirtualNow(0);
    setLastError("");
    setUpdatesCount(0);
    setErrorsCount(0);
    setPending(null);
    nextIdRef.current = createSimulatorState().nextMessageId;
    onActiveBlockChange(null);
    setInput("");
    setMiniAppScore("12");
  }

  const pendingCount = pending ? pending.result.steps.length - pending.index : 0;

  return (
    <section
      className="side-card simulator-panel"
      aria-labelledby="simulator-panel-title"
      data-tour="simulator"
    >
      <div className="side-card-header">
        <h2 id="simulator-panel-title">{t.simulator.title}</h2>
        <button type="button" className="text-button" onClick={handleReset}>
          {t.simulator.reset}
        </button>
      </div>
      <p className="side-subtitle">{t.simulator.subtitle}</p>

      <div className="simulator-context">
        <label className="sim-toggle">
          <input
            type="checkbox"
            checked={groupMode}
            onChange={(event) => {
              setGroupMode(event.target.checked);
              if (!event.target.checked) {
                setAdmin(false);
              }
            }}
          />
          <span>{t.simulator.groupToggle}</span>
        </label>
        <label className="sim-toggle">
          <input
            type="checkbox"
            checked={admin}
            disabled={!groupMode}
            onChange={(event) => setAdmin(event.target.checked)}
          />
          <span>{t.simulator.adminToggle}</span>
        </label>
        <small>{t.simulator.adminHint}</small>
      </div>

      {hasMiniApp ? (
        <div className="simulator-miniapp">
          <div className="field">
            <label htmlFor="simulator-miniapp-score">{t.simulator.miniAppScoreLabel}</label>
            <input
              id="simulator-miniapp-score"
              type="number"
              min={0}
              max={100000}
              step={1}
              value={miniAppScore}
              onChange={(event) => setMiniAppScore(event.target.value)}
            />
          </div>
          <button type="button" className="secondary-button" onClick={submitMiniAppScore}>
            {t.simulator.miniAppSend}
          </button>
          <p className="simulator-miniapp-hint">{t.simulator.miniAppHint}</p>
        </div>
      ) : null}

      <div className="chat-log" role="log" aria-live="polite" aria-label={t.simulator.title}>
        {chat.length === 0 ? <p className="side-empty">{t.simulator.emptyChat}</p> : null}
        {chat.map((message) => (
          <div key={message.id} className={`chat-message chat-${message.sender}`}>
            {message.sender !== "system" ? (
              <span className="chat-sender">
                {message.sender === "user" ? t.simulator.userName : t.simulator.botName}
              </span>
            ) : null}
            <p className="chat-bubble" dir="auto">
              {message.text}
            </p>
            {message.buttons && message.buttons.length > 0 ? (
              <div className="chat-buttons" role="group" aria-label={t.simulator.buttonsLabel}>
                {message.buttons.map((button, index) => (
                  <button
                    key={`${message.id}-${button.payload}-${index}`}
                    type="button"
                    className="chat-button"
                    onClick={() => handleButton(button)}
                  >
                    {button.text}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <form className="simulator-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={t.simulator.inputPlaceholder}
          aria-label={t.simulator.inputLabel}
          autoComplete="off"
          dir="auto"
        />
        <button type="submit" className="primary-button" disabled={input.trim().length === 0}>
          <Icon name="arrow" size={18} className="icon-forward" />
          <span>{t.simulator.send}</span>
        </button>
      </form>

      <div className="simulator-controls">
        <button type="button" className="secondary-button" onClick={handleStep} disabled={!pending}>
          {t.simulator.step}
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={handleRunAll}
          disabled={!pending}
        >
          {t.simulator.runAll}
        </button>
      </div>

      <div className="simulator-time-travel" data-tour="simulator-time">
        <h3>{t.simulator.timeTravel}</h3>
        <p className="side-subtitle">{t.simulator.timeTravelHint}</p>
        <div className="simulator-time-readout" role="status" aria-live="polite">
          <span>{t.simulator.virtualClock}</span>
          <strong>
            <bdi>{number(virtualNow)} ms</bdi>
          </strong>
        </div>
        <div className="simulator-controls">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setVirtualNow((value) => value + 1000)}
          >
            {t.simulator.advanceOneSecond}
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setVirtualNow((value) => value + 60000)}
          >
            {t.simulator.advanceOneMinute}
          </button>
        </div>
        {lastError.length > 0 ? (
          <p className="simulator-error" role="alert">
            {interpolate(t.simulator.lastError, { message: lastError })}
          </p>
        ) : null}
      </div>

      <p className="simulator-active" role="status" aria-live="polite">
        {activeBlockName
          ? interpolate(t.simulator.activeBlock, { name: activeBlockName })
          : t.simulator.activeBlockNone}
        {pending && pendingCount > 0 ? (
          <span className="pending-badge">{number(pendingCount)}</span>
        ) : null}
      </p>

      <div className="live-values">
        <h3>{t.simulator.variables}</h3>
        {variableEntries.length === 0 ? (
          <p className="side-empty">{t.simulator.variablesEmpty}</p>
        ) : (
          <ul className="value-list">
            {variableEntries.map(([name, value]) => (
              <li key={name}>
                <span>{name}</span>
                <strong>{number(value)}</strong>
              </li>
            ))}
          </ul>
        )}
        <h3>{t.simulator.tables}</h3>
        {tableEntries.length === 0 ? (
          <p className="side-empty">{t.simulator.tablesEmpty}</p>
        ) : (
          <ul className="value-list">
            {tableEntries.map(([key, value]) => (
              <li key={key}>
                <span>{key}</span>
                <strong>{value}</strong>
              </li>
            ))}
          </ul>
        )}
        <h3>{t.simulator.data}</h3>
        {dataEntries.length === 0 ? (
          <p className="side-empty">{t.simulator.dataEmpty}</p>
        ) : (
          <ul className="value-list">
            {dataEntries.map(([key, row]) => (
              <li key={key}>
                <span>{key}</span>
                <strong>
                  {row.value} · {number(row.number)}
                </strong>
              </li>
            ))}
          </ul>
        )}
        <h3>{t.simulator.economy}</h3>
        <ul className="value-list">
          <li>
            <span>{t.simulator.coins}</span>
            <strong>{number(wallet.coins)}</strong>
          </li>
          <li>
            <span>{t.simulator.experience}</span>
            <strong>{number(wallet.xp)}</strong>
          </li>
          <li>
            <span>{t.simulator.level}</span>
            <strong>{number(1 + Math.floor(wallet.xp / 100))}</strong>
          </li>
          <li>
            <span>{t.simulator.lives}</span>
            <strong>{number(wallet.lives)}</strong>
          </li>
        </ul>
        <h3>{t.simulator.scene}</h3>
        <ul className="value-list">
          <li>
            <span>{t.simulator.sceneBackground}</span>
            <strong>{scene.background}</strong>
          </li>
          <li>
            <span>{t.simulator.sceneScoreLabel}</span>
            <strong>{number(scene.score)}</strong>
          </li>
        </ul>
        {spriteEntries.length > 0 ? (
          <ul className="value-list">
            {spriteEntries.map(([name, sprite]) => (
              <li key={name}>
                <span>{name}</span>
                <strong>
                  {number(sprite.x)}, {number(sprite.y)} · {number(sprite.width)}×
                  {number(sprite.height)}
                </strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="side-empty">{t.simulator.sceneEmpty}</p>
        )}
        <h3>{t.simulator.apiState}</h3>
        <ul className="value-list">
          <li>
            <span>{t.simulator.apiStatusLabel}</span>
            <strong>{service.ok ? t.simulator.apiOk : t.simulator.apiFailed}</strong>
          </li>
          <li>
            <span>{t.simulator.apiStatus}</span>
            <strong>{number(service.status)}</strong>
          </li>
          {service.response.length > 0 ? (
            <li>
              <span>{t.simulator.apiResponse}</span>
              <strong>{service.response}</strong>
            </li>
          ) : null}
          {service.error.length > 0 ? (
            <li>
              <span>{t.simulator.apiError}</span>
              <strong>{service.error}</strong>
            </li>
          ) : null}
        </ul>
        <h3>{t.simulator.inventory}</h3>
        {inventoryEntries.length === 0 ? (
          <p className="side-empty">{t.simulator.inventoryEmpty}</p>
        ) : (
          <ul className="value-list">
            {inventoryEntries.map(([item, quantity]) => (
              <li key={item}>
                <span>{item}</span>
                <strong>{number(quantity)}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
