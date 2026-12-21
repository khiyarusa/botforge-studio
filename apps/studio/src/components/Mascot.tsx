import { useEffect, useState } from "react";

import { Icon } from "@botforge/ui";

import { playGentleSound } from "../editor/sound";
import { useI18n } from "../i18n";
import { loadSettings } from "../settings";

const FIRST_EXPORT_FLAG = "botforge.first-export-celebrated.v1";

type Mood = "celebrate" | "hint" | "worry";

interface MascotState {
  mood: Mood;
  confetti: boolean;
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
    window.addEventListener("botforge:first-export", onFirstExport);
    window.addEventListener("botforge:mascot-hint", onHint);
    window.addEventListener("botforge:mascot-worry", onWorry);
    return () => {
      window.removeEventListener("botforge:first-export", onFirstExport);
      window.removeEventListener("botforge:mascot-hint", onHint);
      window.removeEventListener("botforge:mascot-worry", onWorry);
    };
  }, []);

  if (!state || dismissed) {
    return null;
  }
  const message =
    state.mood === "celebrate"
      ? t.mascot.celebrate
      : state.mood === "hint"
        ? t.mascot.hint
        : t.mascot.worry;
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
