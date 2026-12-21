import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { StarterSource, StarterViewItem } from "../starters";
import { PageHeader } from "./PageHeader";

interface TemplatesViewProps {
  onBack: () => void;
  onUse: (source: StarterSource) => void;
  onCommunity: () => void;
}

export function TemplatesView({ onBack, onUse, onCommunity }: TemplatesViewProps) {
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
      id: "support",
      name: t.templates.supportName,
      description: t.templates.supportDescription,
      icon: "save",
      tone: "messages",
    },
    {
      id: "group",
      name: t.templates.groupName,
      description: t.templates.groupDescription,
      icon: "group",
      tone: "users-groups",
    },
    {
      id: "channel",
      name: t.templates.channelName,
      description: t.templates.channelDescription,
      icon: "export",
      tone: "messages",
    },
    {
      id: "appointment",
      name: t.templates.appointmentName,
      description: t.templates.appointmentDescription,
      icon: "template",
      tone: "variables-lists",
    },
    {
      id: "contest",
      name: t.templates.contestName,
      description: t.templates.contestDescription,
      icon: "sparkles",
      tone: "games-economy",
    },
    {
      id: "score-game",
      name: t.templates.scoreName,
      description: t.templates.scoreDescription,
      icon: "mascot",
      tone: "games-economy",
    },
    {
      id: "quiz-game",
      name: t.templates.quizGameName,
      description: t.templates.quizGameDescription,
      icon: "sparkles",
      tone: "games-economy",
    },
    {
      id: "shop-store",
      name: t.templates.storeName,
      description: t.templates.storeDescription,
      icon: "template",
      tone: "shop-payments",
    },
    {
      id: "ai-assistant",
      name: t.templates.aiAssistantName,
      description: t.templates.aiAssistantDescription,
      icon: "sparkles",
      tone: "ai",
    },
    {
      id: "api-hub",
      name: t.templates.apiHubName,
      description: t.templates.apiHubDescription,
      icon: "template",
      tone: "internet-api",
    },
    {
      id: "discord-alerts",
      name: t.templates.discordAlertsName,
      description: t.templates.discordAlertsDescription,
      icon: "sparkles",
      tone: "discord",
    },
    {
      id: "automation-demo",
      name: t.templates.automationDemoName,
      description: t.templates.automationDemoDescription,
      icon: "template",
      tone: "automation",
    },
    {
      id: "game2d-demo",
      name: t.templates.game2dDemoName,
      description: t.templates.game2dDemoDescription,
      icon: "mascot",
      tone: "game2d",
    },
    {
      id: "admin-console",
      name: t.templates.adminConsoleName,
      description: t.templates.adminConsoleDescription,
      icon: "group",
      tone: "users-groups",
    },
    {
      id: "poll-maker",
      name: t.templates.pollMakerName,
      description: t.templates.pollMakerDescription,
      icon: "sparkles",
      tone: "variables-lists",
    },
    {
      id: "feedback-box",
      name: t.templates.feedbackBoxName,
      description: t.templates.feedbackBoxDescription,
      icon: "save",
      tone: "messages",
    },
    {
      id: "mini-app-game",
      name: t.templates.miniAppDemoName,
      description: t.templates.miniAppDemoDescription,
      icon: "sparkles",
      tone: "games-economy",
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

      <div className="view-actions">
        <button type="button" className="secondary-button" onClick={onCommunity}>
          <Icon name="examples" size={18} />
          <span>{t.templates.communityButton}</span>
        </button>
      </div>
    </div>
  );
}
