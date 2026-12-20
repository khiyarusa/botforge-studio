import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import { PageHeader } from "./PageHeader";

interface LearnViewProps {
  onBack: () => void;
  onStart: () => void;
}

export function LearnView({ onBack, onStart }: LearnViewProps) {
  const { t, number } = useI18n();

  const steps = [
    { title: t.learn.step1Title, text: t.learn.step1Text },
    { title: t.learn.step2Title, text: t.learn.step2Text },
    { title: t.learn.step3Title, text: t.learn.step3Text },
    { title: t.learn.step4Title, text: t.learn.step4Text },
  ];

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.learn.eyebrow}
        title={t.learn.title}
        subtitle={t.learn.subtitle}
      />

      <div className="learn-layout">
        <div className="learn-mascot" aria-hidden="true">
          <Icon name="mascot" size={76} />
        </div>
        <ol className="step-list">
          {steps.map((step, index) => (
            <li key={step.title} className="step-card">
              <span className="step-number" aria-hidden="true">
                {number(index + 1)}
              </span>
              <div>
                <h2>{step.title}</h2>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="view-actions">
        <button type="button" className="primary-button big-button" onClick={onStart}>
          <Icon name="sparkles" size={22} />
          <span>{t.learn.start}</span>
        </button>
      </div>
    </div>
  );
}
