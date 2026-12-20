import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { StarterSource, StarterViewItem } from "../starters";
import { PageHeader } from "./PageHeader";

interface ExamplesViewProps {
  onBack: () => void;
  onUse: (source: StarterSource) => void;
}

export function ExamplesView({ onBack, onUse }: ExamplesViewProps) {
  const { t } = useI18n();

  const items: StarterViewItem[] = [
    {
      id: "echo",
      name: t.examples.echoName,
      description: t.examples.echoDescription,
      icon: "sparkles",
      tone: "variables-lists",
    },
    {
      id: "reminder",
      name: t.examples.reminderName,
      description: t.examples.reminderDescription,
      icon: "learn",
      tone: "users-groups",
    },
    {
      id: "mini-shop",
      name: t.examples.miniShopName,
      description: t.examples.miniShopDescription,
      icon: "examples",
      tone: "games-economy",
    },
  ];

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.examples.eyebrow}
        title={t.examples.title}
        subtitle={t.examples.subtitle}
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
              onClick={() => onUse({ kind: "example", id: item.id, name: item.name })}
              aria-label={interpolate(t.examples.tryLabel, { name: item.name })}
            >
              <span>{t.examples.try}</span>
              <Icon name="arrow" size={18} className="icon-forward" />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
