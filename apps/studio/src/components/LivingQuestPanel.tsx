import { useState } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import {
  CONCEPT_DEMOS,
  QUEST_CHAINS,
  chainPercent,
  loadChainProgress,
  markChainStep,
  startChain,
  undoChainStep,
  type ChainProgress,
} from "../v5/living-tutorials";

interface LivingQuestPanelProps {
  onStartChain?: (chainId: string) => void;
}

function text(value: { en: string; fa: string }, locale: string): string {
  return locale === "fa" ? value.fa : value.en;
}

export function LivingQuestPanel({ onStartChain }: LivingQuestPanelProps) {
  const { locale } = useI18n();
  const [progress, setProgress] = useState<Record<string, ChainProgress>>(() =>
    loadChainProgress(),
  );

  function begin(chainId: string) {
    if (onStartChain) {
      onStartChain(chainId);
      setProgress(loadChainProgress());
      return;
    }
    setProgress(startChain(chainId, `local:${chainId}`));
  }

  function completeStep(chainId: string, stepId: string) {
    setProgress(markChainStep(chainId, stepId));
  }

  function undo(chainId: string) {
    setProgress(undoChainStep(chainId));
  }

  return (
    <section className="panel living-quest-panel" aria-labelledby="living-quest-title">
      <p className="eyebrow">{locale === "fa" ? "زنجیره‌های یادگیری" : "Learning chains"}</p>
      <h2 id="living-quest-title">
        {locale === "fa" ? "برای هر ربات یک مسیر کامل" : "One full path for each bot"}
      </h2>
      <div className="chain-grid">
        {QUEST_CHAINS.map((chain) => {
          const saved = progress[chain.id];
          const value = saved ?? undefined;
          const percent = chainPercent(chain, value);
          return (
            <article key={chain.id} className="chain-card">
              <div className="chain-head">
                <strong>{text(chain.title, locale)}</strong>
                <span className="status-pill status-neutral">{percent}%</span>
              </div>
              <div className="progress-bar" aria-hidden="true">
                <span className="progress-fill" style={{ width: `${percent}%` }} />
              </div>
              <ol className="chain-steps">
                {chain.steps.map((step) => {
                  const done = saved?.completedSteps.includes(step.id) ?? false;
                  return (
                    <li key={step.id} className={done ? "done" : ""}>
                      <button
                        type="button"
                        className="text-button"
                        disabled={done || !saved}
                        onClick={() => completeStep(chain.id, step.id)}
                        aria-label={`${text(step.title, locale)}${done ? " ✓" : ""}`}
                      >
                        <Icon name={done ? "check" : "learn"} size={15} />
                        <span>{text(step.title, locale)}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {saved?.completed ? (
                <p className="chain-reward" role="status">
                  <Icon name="sparkles" size={16} />
                  <span>{text(chain.reward, locale)}</span>
                </p>
              ) : null}
              <div className="chain-actions">
                {!saved ? (
                  <button type="button" className="primary-button" onClick={() => begin(chain.id)}>
                    {locale === "fa" ? "شروع زنجیره" : "Start chain"}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => begin(chain.id)}
                    >
                      {locale === "fa" ? "باز کردن ربات" : "Open my bot"}
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => undo(chain.id)}
                      disabled={saved.completedSteps.length <= 1}
                    >
                      {locale === "fa" ? "برگرد آخرین قدم" : "Undo last step"}
                    </button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <h3 className="concept-heading">
        {locale === "fa" ? "نمایش کوتاه مفهوم‌ها" : "Tiny animated concept demos"}
      </h3>
      <div className="concept-grid">
        {CONCEPT_DEMOS.map((concept) => (
          <article key={concept.id} className="concept-card">
            <div className="concept-demo" aria-hidden="true">
              <span className="concept-dot" />
              <span className="concept-dot" />
              <span className="concept-dot" />
            </div>
            <strong>{text(concept.title, locale)}</strong>
            <p>{text(concept.explanation, locale)}</p>
            <ol className="concept-frames">
              {concept.frames.map((frame, index) => (
                <li key={index}>{text(frame, locale)}</li>
              ))}
            </ol>
            <small>
              <b>{locale === "fa" ? "حالا امتحان کن: " : "Try it now: "}</b>
              {text(concept.tryIt, locale)}
            </small>
          </article>
        ))}
      </div>
    </section>
  );
}
