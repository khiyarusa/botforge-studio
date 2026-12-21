import type { CSSProperties } from "react";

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
}

interface HomeCard {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  tone: string;
  onClick: () => void;
  primary?: boolean;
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
}: HomeViewProps) {
  const { t, number } = useI18n();
  const lastProject = projects[0];
  const tourActive =
    onboardingProgress?.active === true &&
    onboardingProgress.completed !== true &&
    onboardingProgress.skipped !== true;

  const cards: HomeCard[] = [
    {
      id: "new",
      title: t.cards.newTitle,
      description: t.cards.newDescription,
      icon: "new",
      tone: "primary",
      onClick: onNewProject,
      primary: true,
    },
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
      primary: false,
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
      tone: "ai",
      onClick: onLearn,
    },
    {
      id: "examples",
      title: t.cards.examplesTitle,
      description: t.cards.examplesDescription,
      icon: "examples",
      tone: "games-economy",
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

      <nav className="card-grid" aria-label={t.app.homeTitle}>
        {cards.map((card, index) => (
          <button
            key={card.id}
            type="button"
            className={`home-card${card.primary ? " home-card-primary" : ""}`}
            onClick={card.onClick}
            style={{ "--card-index": index } as CSSProperties}
          >
            <span className={`card-icon tone-${card.tone}`} aria-hidden="true">
              <Icon name={card.icon} size={30} />
            </span>
            <span className="card-copy">
              <span className="card-title">{card.title}</span>
              <span className="card-description">
                <bdi>{card.description}</bdi>
              </span>
            </span>
            <span className="card-arrow" aria-hidden="true">
              <Icon name="arrow" size={22} className="icon-forward" />
            </span>
          </button>
        ))}
      </nav>
    </div>
  );
}
