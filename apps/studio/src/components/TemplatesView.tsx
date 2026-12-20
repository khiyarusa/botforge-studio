import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { StarterSource, StarterViewItem } from "../starters";
import { PageHeader } from "./PageHeader";

interface TemplatesViewProps {
  onBack: () => void;
  onUse: (source: StarterSource) => void;
}

export function TemplatesView({ onBack, onUse }: TemplatesViewProps) {
  const { t } = useI18n();

  const items: StarterViewItem[] = [
    {
      id: "welcome",
      name: t.templates.welcomeName,
      description: t.templates.welcomeDescription,
      icon: "mascot",
      tone: "messages",
    },
    {
      id: "shop",
      name: t.templates.shopName,
      description: t.templates.shopDescription,
      icon: "template",
      tone: "shop-payments",
    },
    {
      id: "quiz",
      name: t.templates.quizName,
      description: t.templates.quizDescription,
      icon: "sparkles",
      tone: "ai",
    },
  ];

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.templates.eyebrow}
        title={t.templates.title}
        subtitle={t.templates.subtitle}
      />

      <div className="starter-grid">
        {items.map((item) => (
          <article key={item.id} className="starter-card">
            <span className={`card-icon tone-${item.tone}`} aria-hidden="true">
              <Icon name={item.icon} size={30} />
            </span>
            <h2>{item.name}</h2>
            <p>{item.description}</p>
            <button
              type="button"
              className="primary-button"
              onClick={() => onUse({ kind: "template", id: item.id, name: item.name })}
              aria-label={interpolate(t.templates.useLabel, { name: item.name })}
            >
              <span>{t.templates.use}</span>
              <Icon name="arrow" size={18} className="icon-forward" />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
