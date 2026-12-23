import { useState, type CSSProperties } from "react";

import { Icon, type IconName } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectSummary } from "../projects";
import { ONBOARDING_STEPS, type OnboardingProgress } from "../onboarding/onboarding";

interface HomeViewProps {
  projects: readonly ProjectSummary[];
  onboardingProgress?: OnboardingProgress;
  onStartTour: (name: string) => void;
  onNewProject: () => void;
  onTemplates: () => void;
  onContinue: () => void;
  onLearn: () => void;
  onExamples: () => void;
  onOpenSearch?: () => void;
}

interface HomeCard {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  tone: string;
  onClick: () => void;
}

export function HomeView({
  projects,
  onboardingProgress,
  onStartTour,
  onNewProject,
  onTemplates,
  onContinue,
  onLearn,
  onExamples,
  onOpenSearch,
}: HomeViewProps) {
  const { t, number } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);
  const lastProject = projects[0];
  const tourActive =
    onboardingProgress?.active === true &&
    onboardingProgress.completed !== true &&
    onboardingProgress.skipped !== true;

  const primaryCard: HomeCard = {
    id: "new",
    title: t.cards.newTitle,
    description: t.cards.newDescription,
    icon: "new",
    tone: "primary",
    onClick: onNewProject,
  };
  const choices: HomeCard[] = [
    {
      id: "continue",
      title: t.cards.continueTitle,
      description: lastProject
        ? interpolate(t.cards.continueLast, { name: lastProject.name })
        : t.cards.continueEmptyDescription,
      icon: "continue",
      tone: "variables-lists",
      onClick: onContinue,
    },
    {
      id: "learn",
      title: t.cards.learnTitle,
      description: t.cards.learnDescription,
      icon: "learn",
      tone: "messages",
      onClick: onLearn,
    },
  ];
  const moreCards: HomeCard[] = [
    {
      id: "firstTen",
      title: t.cards.firstTenTitle,
      description: tourActive
        ? interpolate(t.cards.firstTenResume, {
            current: number((onboardingProgress?.step ?? 0) + 1),
            total: number(ONBOARDING_STEPS.length),
          })
        : t.cards.firstTenDescription,
      icon: "sparkles",
      tone: "variables-lists",
      onClick: () => onStartTour(t.onboarding.projectName),
    },
    {
      id: "templates",
      title: t.cards.templatesTitle,
      description: t.cards.templatesDescription,
      icon: "template",
      tone: "messages",
      onClick: onTemplates,
    },
    {
      id: "examples",
      title: t.cards.examplesTitle,
      description: t.cards.examplesDescription,
      icon: "examples",
      tone: "game2d",
      onClick: onExamples,
    },
  ];

  return (
    <div className="view view-home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">{t.app.homeEyebrow}</p>
          <h1>{t.app.homeTitle}</h1>
          <p className="page-subtitle">{t.app.homeSubtitle}</p>
          <p className="tagline">{t.app.tagline}</p>
        </div>
        <div className="hero-mascot" aria-hidden="true">
          <Icon name="mascot" size={88} />
        </div>
      </section>

      <div className="home-choice-grid">
        <button type="button" className="home-primary-cta" onClick={primaryCard.onClick}>
          <span className={`card-icon tone-${primaryCard.tone}`} aria-hidden="true">
            <Icon name={primaryCard.icon} size={34} />
          </span>
          <span className="card-copy">
            <span className="eyebrow">{t.home.primaryLabel}</span>
            <span className="card-title">{primaryCard.title}</span>
            <span className="card-description">
              <bdi>{primaryCard.description}</bdi>
            </span>
          </span>
          <span className="card-arrow" aria-hidden="true">
            <Icon name="arrow" size={24} className="icon-forward" />
          </span>
        </button>

        <div className="home-two-choices">
          {choices.map((card, index) => (
            <button
              key={card.id}
              type="button"
              className="home-card home-choice-card"
              onClick={card.onClick}
              style={{ "--card-index": index } as CSSProperties}
            >
              <span className={`card-icon tone-${card.tone}`} aria-hidden="true">
                <Icon name={card.icon} size={28} />
              </span>
              <span className="card-copy">
                <span className="card-title">{card.title}</span>
                <span className="card-description">
                  <bdi>{card.description}</bdi>
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="home-tools-row">
        {onOpenSearch ? (
          <button
            type="button"
            className="secondary-button home-search-button"
            onClick={onOpenSearch}
            aria-label={t.home.searchLabel}
          >
            <Icon name="search" size={18} />
            <span>{t.home.searchButton}</span>
            <kbd>{t.home.searchHint}</kbd>
          </button>
        ) : null}
        <button
          type="button"
          className="text-button"
          aria-expanded={moreOpen}
          aria-controls="home-more-panel"
          onClick={() => setMoreOpen((current) => !current)}
        >
          <Icon name="sparkles" size={17} />
          <span>{moreOpen ? t.home.hideMore : t.home.moreChoices}</span>
        </button>
      </div>

      {moreOpen ? (
        <section id="home-more-panel" className="home-more-panel" aria-label={t.home.moreChoices}>
          <p className="field-hint">{t.home.moreHint}</p>
          <nav className="card-grid home-card-grid" aria-label={t.home.moreChoices}>
            {moreCards.map((card, index) => (
              <button
                key={card.id}
                type="button"
                className="home-card"
                onClick={card.onClick}
                style={{ "--card-index": index } as CSSProperties}
              >
                <span className={`card-icon tone-${card.tone}`} aria-hidden="true">
                  <Icon name={card.icon} size={28} />
                </span>
                <span className="card-copy">
                  <span className="card-title">{card.title}</span>
                  <span className="card-description">
                    <bdi>{card.description}</bdi>
                  </span>
                </span>
              </button>
            ))}
          </nav>
        </section>
      ) : null}
    </div>
  );
}
