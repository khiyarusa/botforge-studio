import { Icon, type IconName } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import { isTourCompleted, type QuestProgress } from "../learning/quest-progress";
import { GALLERY_ITEMS, localizedText } from "../learning/tutorial-model";
import type { StarterSource } from "../starters";
import { PageHeader } from "./PageHeader";

interface ExamplesViewProps {
  onBack: () => void;
  questProgress: QuestProgress;
  onUse: (source: StarterSource) => void;
}

export function ExamplesView({ onBack, questProgress, onUse }: ExamplesViewProps) {
  const { t, locale, number } = useI18n();

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.examples.eyebrow}
        title={t.examples.title}
        subtitle={t.examples.subtitle}
      />

      <div className="gallery-toolbar">
        <p>{interpolate(t.tutorials.galleryCount, { count: number(GALLERY_ITEMS.length) })}</p>
      </div>

      <div className="starter-grid">
        {GALLERY_ITEMS.map((item) => {
          const name = localizedText(item.title, locale);
          const description = localizedText(item.description, locale);
          const tourDone = isTourCompleted(questProgress, "gallery", item.id);
          return (
            <article key={item.id} className="starter-card">
              <span className={`card-icon tone-${item.tone}`} aria-hidden="true">
                <Icon name={item.icon as IconName} size={30} />
              </span>
              <span className={`tour-pill${tourDone ? " done" : ""}`}>
                <Icon name={tourDone ? "check" : "sparkles"} size={14} />
                <span>{tourDone ? t.tutorials.tourDone : t.tutorials.tourIncluded}</span>
              </span>
              <h2>{name}</h2>
              <p>
                <bdi>{description}</bdi>
              </p>
              <div className="gallery-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => onUse({ kind: "example", id: item.templateId, name })}
                  aria-label={interpolate(t.examples.tryLabel, { name })}
                >
                  <span>{t.examples.try}</span>
                  <Icon name="arrow" size={18} className="icon-forward" />
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    onUse({
                      kind: "example",
                      id: item.templateId,
                      name: interpolate(t.tutorials.remixName, { name }),
                    })
                  }
                  aria-label={interpolate(t.tutorials.remixLabel, { name })}
                >
                  <Icon name="copy" size={17} />
                  <span>{t.tutorials.remix}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
