import { useEffect, useState } from "react";

import { Icon } from "@botforge/ui";

import { playGentleSound } from "../editor/sound";
import { useI18n } from "../i18n";
import { loadSettings } from "../settings";
import {
  CONTEXTUAL_HINT_CLEAR_EVENT,
  CONTEXTUAL_HINT_EVENT,
  type ContextualHintEventDetail,
} from "../errors/contextual-hints";

const FIRST_EXPORT_FLAG = "botforge.first-export-celebrated.v1";

type Mood = "celebrate" | "hint" | "worry";

interface MascotState {
  mood: Mood;
  confetti: boolean;
  message?: string;
  actionLabel?: string;
  action?: () => void;
}

/**
 * Non-blocking studio mascot. Listens for plain window events so any screen
 * (editor, export dialog, tutorial) can ask for a gentle reaction.
 */
export function MascotHost() {
  const { t } = useI18n();
  const [state, setState] = useState<MascotState | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    function onFirstExport() {
      const settings = loadSettings();
      try {
        if (window.localStorage.getItem(FIRST_EXPORT_FLAG) === "1") {
          return;
        }
        window.localStorage.setItem(FIRST_EXPORT_FLAG, "1");
      } catch {
        // Storage can be full or disabled; still celebrate once this session.
      }
      setDismissed(false);
      setState({ mood: "celebrate", confetti: !settings.reduceMotion });
      playGentleSound("celebrate", settings.gentleSounds && !settings.reduceMotion);
    }
    function onHint() {
      setDismissed(false);
      setState({ mood: "hint", confetti: false });
    }
    function onWorry() {
      setDismissed(false);
      setState({ mood: "worry", confetti: false });
    }
    function onContextualHint(event: Event) {
      const detail = (event as CustomEvent<ContextualHintEventDetail>).detail;
      if (!detail?.message) {
        return;
      }
      setDismissed(false);
      setState({
        mood: detail.mood,
        confetti: false,
        message: detail.message,
        ...(detail.actionLabel ? { actionLabel: detail.actionLabel } : {}),
        ...(detail.action ? { action: detail.action } : {}),
      });
    }
    function onContextualClear() {
      setState((current) =>
        current?.message ? null : current && current.mood === "worry" ? null : current,
      );
    }
    window.addEventListener("botforge:first-export", onFirstExport);
    window.addEventListener("botforge:mascot-hint", onHint);
    window.addEventListener("botforge:mascot-worry", onWorry);
    window.addEventListener(CONTEXTUAL_HINT_EVENT, onContextualHint);
    window.addEventListener(CONTEXTUAL_HINT_CLEAR_EVENT, onContextualClear);
    return () => {
      window.removeEventListener("botforge:first-export", onFirstExport);
      window.removeEventListener("botforge:mascot-hint", onHint);
      window.removeEventListener("botforge:mascot-worry", onWorry);
      window.removeEventListener(CONTEXTUAL_HINT_EVENT, onContextualHint);
      window.removeEventListener(CONTEXTUAL_HINT_CLEAR_EVENT, onContextualClear);
    };
  }, []);

  if (!state || dismissed) {
    return null;
  }
  const message =
    state.message ??
    (state.mood === "celebrate"
      ? t.mascot.celebrate
      : state.mood === "hint"
        ? t.mascot.hint
        : t.mascot.worry);
  return (
    <aside
      className={`mascot-bubble mascot-${state.mood}`}
      role="status"
      aria-live="polite"
      data-mood={state.mood}
    >
      {state.confetti ? (
        <span className="confetti-layer" aria-hidden="true">
          {Array.from({ length: 18 }, (_value, index) => (
            <span key={index} style={{ ["--confetti-index" as string]: index }} />
          ))}
        </span>
      ) : null}
      <span className="mascot-face" aria-hidden="true">
        <Icon name="mascot" size={38} />
      </span>
      <p>{message}</p>
      {state.action && state.actionLabel ? (
        <button
          type="button"
          className="secondary-button mascot-action"
          onClick={() => {
            const run = state.action;
            setDismissed(true);
            run?.();
          }}
        >
          <Icon name="check" size={16} />
          <span>{state.actionLabel}</span>
        </button>
      ) : null}
      <button
        type="button"
        className="icon-button"
        aria-label={t.mascot.close}
        onClick={() => setDismissed(true)}
      >
        <Icon name="close" size={16} />
      </button>
    </aside>
  );
}
