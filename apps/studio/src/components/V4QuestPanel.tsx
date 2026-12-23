import { useEffect, useState } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import {
  BLOCK_FAMILY_LESSONS,
  V4_QUESTS,
  checkQuestStep,
  checkSandboxAnswer,
  loadQuestSaves,
  nextStuckAction,
  questProgress,
  saveQuestSave,
  type QuestSave,
} from "../v4/tutorials";

export function V4QuestPanel() {
  const { t, locale } = useI18n();
  const [saves, setSaves] = useState<Record<string, QuestSave>>(() => loadQuestSaves());
  const [activeId, setActiveId] = useState(V4_QUESTS[0]!.id);
  const quest = V4_QUESTS.find((item) => item.id === activeId) ?? V4_QUESTS[0]!;
  const save = saves[quest.id] ?? {
    questId: quest.id,
    stepIndex: 0,
    completed: false,
    wrongAttempts: 0,
  };
  const [checked, setChecked] = useState(false);
  const [verdict, setVerdict] = useState<"ok" | "wrong" | null>(null);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [lessonId, setLessonId] = useState(BLOCK_FAMILY_LESSONS[0]!.id);
  const [sandboxAnswer, setSandboxAnswer] = useState("");
  const [sandboxVerdict, setSandboxVerdict] = useState<"ok" | "wrong" | null>(null);
  const lesson =
    BLOCK_FAMILY_LESSONS.find((item) => item.id === lessonId) ?? BLOCK_FAMILY_LESSONS[0]!;
  const stuck = nextStuckAction(save.wrongAttempts, idleSeconds);
  const title = (text: { en: string; fa: string }) => (locale === "fa" ? text.fa : text.en);
  const activeStep = quest.steps[save.stepIndex];

  useEffect(() => {
    const timer = window.setInterval(() => setIdleSeconds((value) => value + 5), 5000);
    return () => window.clearInterval(timer);
  }, []);

  function touch() {
    setIdleSeconds(0);
  }

  function commit(next: QuestSave) {
    touch();
    setSaves(saveQuestSave(next));
  }

  return (
    <section className="panel v4-quest-panel" aria-labelledby="v4-quest-title">
      <h2 id="v4-quest-title">{t.v4quest.title}</h2>
      <div className="v4-quest-tabs">
        {V4_QUESTS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="text-button"
            aria-pressed={item.id === quest.id}
            onClick={() => {
              setActiveId(item.id);
              setVerdict(null);
              touch();
            }}
          >
            {title(item.title)} · {item.minutes}m
          </button>
        ))}
      </div>
      <div className="v4-quest-body" onPointerDown={touch} onKeyDown={touch}>
        <p>
          <strong>{title(quest.title)}</strong> · {questProgress(save, quest)}%
        </p>
        <ol className="pack-step-list v4-quest-steps">
          {quest.steps.map((step, index) => {
            const active = index === save.stepIndex && !save.completed;
            return (
              <li
                key={step.id}
                className={active ? "v4-quest-step is-active" : "v4-quest-step"}
                aria-current={active ? "step" : undefined}
              >
                <span className="v4-quest-spotlight" aria-hidden="true">
                  {active ? "▶" : save.completed || index < save.stepIndex ? "✓" : "○"}
                </span>
                <span>{title(step.title)}</span>
                {active ? (
                  <span className="v4-quest-pointer" aria-hidden="true">
                    👆
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
        {activeStep ? <p className="v4-quest-hint">{title(activeStep.hint)}</p> : null}
        {save.completed ? (
          <p role="status" className="backup-status backup-ok">
            <Icon name="check" size={16} /> {t.v4quest.done}
          </p>
        ) : (
          <>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => {
                  setChecked(event.target.checked);
                  touch();
                }}
              />
              <span>{t.v4quest.didStep}</span>
            </label>
            <div className="backup-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  const ok = checkQuestStep(
                    quest,
                    save.stepIndex,
                    checked ? [quest.steps[save.stepIndex]!.check] : [],
                  );
                  setVerdict(ok ? "ok" : "wrong");
                  if (ok) {
                    const nextIndex = save.stepIndex + 1;
                    commit({
                      ...save,
                      stepIndex: nextIndex,
                      completed: nextIndex >= quest.steps.length,
                      wrongAttempts: 0,
                    });
                    setChecked(false);
                  } else {
                    commit({ ...save, wrongAttempts: save.wrongAttempts + 1 });
                  }
                }}
              >
                {t.v4quest.check}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  commit({ ...save, stepIndex: Math.max(0, save.stepIndex - 1), completed: false });
                  setVerdict(null);
                }}
              >
                {t.v4quest.back}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  commit({ questId: quest.id, stepIndex: 0, completed: false, wrongAttempts: 0 });
                  setVerdict(null);
                }}
              >
                {t.v4quest.replay}
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setActiveId(
                    V4_QUESTS[
                      (V4_QUESTS.findIndex((q) => q.id === quest.id) + 1) % V4_QUESTS.length
                    ]!.id,
                  );
                  setVerdict(null);
                  touch();
                }}
              >
                {t.v4quest.skip}
              </button>
            </div>
          </>
        )}
        {verdict === "ok" ? (
          <p role="status" className="backup-status backup-ok">
            <Icon name="check" size={16} /> {t.v4quest.correct}
          </p>
        ) : null}
        {verdict === "wrong" ? (
          <p role="status" className="backup-status backup-bad">
            {stuck === "do-it-for-me"
              ? t.v4quest.doIt
              : stuck === "show-me"
                ? t.v4quest.showMe
                : t.v4quest.hint}
            {stuck === "do-it-for-me" ? (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  const nextIndex = save.stepIndex + 1;
                  commit({
                    ...save,
                    stepIndex: nextIndex,
                    completed: nextIndex >= quest.steps.length,
                    wrongAttempts: 0,
                  });
                  setVerdict(null);
                  setChecked(false);
                }}
              >
                {t.v4quest.doItButton}
              </button>
            ) : null}
          </p>
        ) : null}
      </div>

      <div className="v4-lessons" aria-labelledby="v4-lessons-title">
        <h3 id="v4-lessons-title">{t.v4quest.lessonsTitle}</h3>
        <div className="v4-quest-tabs">
          {BLOCK_FAMILY_LESSONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="text-button"
              aria-pressed={item.id === lesson.id}
              onClick={() => {
                setLessonId(item.id);
                setSandboxAnswer("");
                setSandboxVerdict(null);
              }}
            >
              {title(item.title)}
            </button>
          ))}
        </div>
        <p>
          <strong>{title(lesson.title)}</strong> · 60s
        </p>
        <p>{title(lesson.summary)}</p>
        <label className="field-label" htmlFor="v4-lesson-sandbox">
          {title(lesson.prompt)}
        </label>
        <div className="backup-actions">
          <input
            id="v4-lesson-sandbox"
            className="text-input"
            value={sandboxAnswer}
            onChange={(event) => setSandboxAnswer(event.target.value)}
            placeholder={title(lesson.prompt)}
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              setSandboxVerdict(checkSandboxAnswer(lesson, sandboxAnswer) ? "ok" : "wrong")
            }
          >
            {t.v4quest.tryIt}
          </button>
        </div>
        {sandboxVerdict === "ok" ? (
          <p role="status" className="backup-status backup-ok">
            {t.v4quest.correct}
          </p>
        ) : null}
        {sandboxVerdict === "wrong" ? (
          <p role="status" className="backup-status backup-bad">
            {t.v4quest.tryAgain}
          </p>
        ) : null}
      </div>
    </section>
  );
}
