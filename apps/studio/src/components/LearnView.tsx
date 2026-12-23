import {
  localizedPluginText,
  type PluginManifest,
  type PluginTutorialPack,
} from "@botforge/blocks";
import { Icon, type IconName } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import { LESSONS, getLesson, getLessonText, nextIncompleteLesson } from "../learning/lessons";
import {
  isTourCompleted,
  questLevel,
  xpIntoLevel,
  XP_PER_LEVEL,
  type QuestProgress,
} from "../learning/quest-progress";
import { QUEST_DEFINITIONS, localizedText } from "../learning/tutorial-model";
import type { LearningProgress } from "../learning/progress";
import { PageHeader } from "./PageHeader";
import { V4QuestPanel } from "./V4QuestPanel";
import { LivingQuestPanel } from "./LivingQuestPanel";

interface LearnViewProps {
  onBack: () => void;
  progress: LearningProgress;
  questProgress: QuestProgress;
  plugins?: readonly PluginManifest[];
  onStartLesson: (lessonId: string, projectName: string) => void;
  onContinueLesson: () => void;
  onStartQuest: (questId: string) => void;
  onContinueQuest: () => void;
  onStartPluginPack: (pack: PluginTutorialPack, projectName: string) => void;
  onStartQuestChain?: (chainId: string) => void;
}

export function LearnView({
  onBack,
  progress,
  questProgress,
  plugins = [],
  onStartLesson,
  onContinueLesson,
  onStartQuest,
  onContinueQuest,
  onStartPluginPack,
  onStartQuestChain,
}: LearnViewProps) {
  const { t, locale, number } = useI18n();
  const activeLesson = getLesson(progress.activeLessonId);
  const activeText = activeLesson ? getLessonText(t, activeLesson.id) : null;
  const nextLesson = nextIncompleteLesson(progress.completedLessons);
  const nextText = nextLesson ? getLessonText(t, nextLesson.id) : null;
  const completedCount = progress.completedLessons.length;
  const total = LESSONS.length;
  const allDone = completedCount >= total;
  const nextQuest = QUEST_DEFINITIONS.find(
    (quest) => !isTourCompleted(questProgress, "quest", quest.id),
  );
  const questsDone = QUEST_DEFINITIONS.filter((quest) =>
    isTourCompleted(questProgress, "quest", quest.id),
  ).length;
  const level = questLevel(questProgress.xp);
  const xpInLevel = xpIntoLevel(questProgress.xp);
  const activeQuestId = questProgress.activeTourId?.startsWith("quest:")
    ? questProgress.activeTourId.slice("quest:".length)
    : null;
  const communityPacks = plugins.flatMap((plugin) =>
    (plugin.tutorials ?? []).map((pack) => ({ plugin, pack })),
  );

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.learn.eyebrow}
        title={t.learn.title}
        subtitle={t.learn.subtitle}
      />

      <V4QuestPanel />

      <LivingQuestPanel onStartChain={onStartQuestChain} />

      <section className="panel learning-summary" aria-labelledby="learning-path-title">
        <div className="learning-summary-head">
          <div>
            <p className="eyebrow">{t.learning.pathTitle}</p>
            <h2 id="learning-path-title">{t.learning.pathSubtitle}</h2>
          </div>
          <span className="status-pill status-ok">
            {interpolate(t.learning.progressLabel, {
              done: number(completedCount),
              total: number(total),
            })}
          </span>
        </div>
        <div
          className="progress-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={completedCount}
          aria-label={t.learning.pathTitle}
        >
          <span
            className="progress-fill"
            style={{ width: `${Math.round((completedCount / total) * 100)}%` }}
          />
        </div>

        {activeLesson && activeText ? (
          <div className="resume-card">
            <div>
              <strong>{t.learning.resumeTitle}</strong>
              <p>
                {interpolate(t.learning.resumeText, {
                  lesson: activeText.title,
                  step: number(progress.activeStepIndex + 1),
                  total: number(activeLesson.steps.length),
                })}
              </p>
            </div>
            <button type="button" className="primary-button" onClick={onContinueLesson}>
              <Icon name="continue" size={18} />
              <span>{t.learning.continueLesson}</span>
            </button>
          </div>
        ) : nextLesson && nextText ? (
          <div className="resume-card next-up-card">
            <div>
              <strong>{t.learning.nextUp}</strong>
              <p>{nextText.title}</p>
            </div>
          </div>
        ) : (
          <div className="resume-card all-done-card">
            <div>
              <strong>{t.learning.allDoneTitle}</strong>
              <p>{t.learning.allDoneText}</p>
            </div>
          </div>
        )}
      </section>

      <section className="panel quest-map-panel" aria-labelledby="quest-map-title">
        <div className="quest-map-head">
          <div>
            <p className="eyebrow">{t.tutorials.questMap}</p>
            <h2 id="quest-map-title">{t.tutorials.questsTitle}</h2>
            <p className="page-subtitle">{t.tutorials.questsSubtitle}</p>
          </div>
          <div className="quest-xp-row">
            <span className="status-pill status-ok">
              {interpolate(t.tutorials.level, { level: number(level) })}
            </span>
            <span className="status-pill status-neutral">
              {interpolate(t.tutorials.xp, { xp: number(questProgress.xp) })}
            </span>
            <span className="field-hint">
              {interpolate(t.tutorials.xpToNext, {
                xp: number(xpInLevel),
                next: number(XP_PER_LEVEL),
              })}
            </span>
          </div>
        </div>
        <div
          className="progress-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={XP_PER_LEVEL}
          aria-valuenow={xpInLevel}
          aria-label={t.tutorials.questMap}
        >
          <span
            className="progress-fill"
            style={{ width: `${Math.round((xpInLevel / XP_PER_LEVEL) * 100)}%` }}
          />
        </div>
        <p className="field-hint">
          {interpolate(t.tutorials.questsProgress, {
            done: number(questsDone),
            total: number(QUEST_DEFINITIONS.length),
          })}
        </p>
        <ol className="quest-map-grid">
          {QUEST_DEFINITIONS.map((quest) => {
            const title = localizedText(quest.title, locale);
            const summary = localizedText(quest.summary, locale);
            const badgeName = localizedText(quest.badge.name, locale);
            const done = isTourCompleted(questProgress, "quest", quest.id);
            const active = activeQuestId === quest.id;
            return (
              <li
                key={quest.id}
                className={`quest-card${done ? " quest-complete" : ""}${active ? " quest-active" : ""}`}
              >
                <div className="quest-card-top">
                  <span className="quest-card-icon" aria-hidden="true">
                    <Icon name={quest.badge.icon as IconName} size={24} />
                  </span>
                  <span
                    className={`status-pill ${done ? "status-ok" : active ? "status-warning" : "status-neutral"}`}
                  >
                    {done
                      ? t.tutorials.questCompleted
                      : active
                        ? t.tutorials.questActive
                        : t.tutorials.questAvailable}
                  </span>
                </div>
                <h3>{title}</h3>
                <p>{summary}</p>
                <div className="quest-card-meta">
                  <span className="status-pill status-neutral">
                    {interpolate(t.tutorials.xp, { xp: number(quest.xp) })}
                  </span>
                  <span className="lesson-badge">
                    <Icon name="sparkles" size={14} />
                    <span>{badgeName}</span>
                  </span>
                </div>
                <div className="quest-card-actions">
                  {active ? (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={onContinueQuest}
                      aria-label={interpolate(t.tutorials.continueQuestLabel, { name: title })}
                    >
                      <span>{t.tutorials.continueQuest}</span>
                      <Icon name="arrow" size={17} className="icon-forward" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={
                        !done && nextQuest?.id === quest.id ? "primary-button" : "secondary-button"
                      }
                      onClick={() => onStartQuest(quest.id)}
                      aria-label={interpolate(t.tutorials.startQuestLabel, { name: title })}
                    >
                      <span>{done ? t.tutorials.practiceQuest : t.tutorials.startQuest}</span>
                      <Icon name="arrow" size={17} className="icon-forward" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <div>
          <p className="field-hint">
            <strong>{t.tutorials.badges}</strong>
          </p>
          <div className="badge-shelf">
            {QUEST_DEFINITIONS.map((quest) => {
              const earned = questProgress.badges.includes(quest.badge.id);
              return (
                <span
                  key={quest.badge.id}
                  className={`badge-chip${earned ? " earned" : ""}`}
                  title={earned ? t.tutorials.badgeEarned : t.tutorials.badgeLocked}
                >
                  <Icon name={quest.badge.icon as IconName} size={15} />
                  <span>{localizedText(quest.badge.name, locale)}</span>
                  <span>{earned ? t.tutorials.badgeEarned : t.tutorials.badgeLocked}</span>
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {communityPacks.length > 0 ? (
        <section className="panel community-packs" aria-labelledby="community-packs-title">
          <h2 id="community-packs-title">{t.tutorials.communityPacksTitle}</h2>
          <p className="panel-subtitle">{t.tutorials.communityPacksSubtitle}</p>
          <div className="starter-grid">
            {communityPacks.map(({ plugin, pack }) => {
              const packText = (text: { en: string; fa?: string }) =>
                localizedPluginText(text, locale);
              const title = packText(pack.title);
              return (
                <article key={`${plugin.id}:${pack.id}`} className="starter-card">
                  <span className="tour-pill">
                    <Icon name="sparkles" size={14} />
                    <span>{interpolate(t.tutorials.installedPlugin, { name: plugin.name })}</span>
                  </span>
                  <h3>{title}</h3>
                  <p>{packText(pack.summary)}</p>
                  <span className="field-hint">
                    {interpolate(t.tutorials.packSteps, {
                      count: number(pack.steps.length),
                    })}
                  </span>
                  <ol className="pack-step-list">
                    {pack.steps.map((step) => (
                      <li key={step.id}>
                        <strong>{packText(step.title)}</strong>
                        <p>{packText(step.body)}</p>
                        {step.tip ? <small>{packText(step.tip)}</small> : null}
                      </li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => onStartPluginPack(pack, title)}
                    aria-label={interpolate(t.tutorials.startPackLabel, { name: title })}
                  >
                    <span>{t.tutorials.startPack}</span>
                    <Icon name="arrow" size={17} className="icon-forward" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <ol className="lesson-path">
        {LESSONS.map((lesson, index) => {
          const text = getLessonText(t, lesson.id);
          const done = progress.completedLessons.includes(lesson.id);
          const isActive = progress.activeLessonId === lesson.id;
          const isNext = nextLesson?.id === lesson.id;
          return (
            <li
              key={lesson.id}
              className={`lesson-card${done ? " lesson-done" : ""}${isNext ? " lesson-next" : ""}${isActive ? " lesson-active" : ""}`}
            >
              <div className="lesson-card-head">
                <span className="step-number" aria-hidden="true">
                  {done ? <Icon name="check" size={18} /> : number(index + 1)}
                </span>
                <div>
                  <h2>{text.title}</h2>
                  <p>{text.summary}</p>
                </div>
              </div>
              <div className="lesson-card-meta">
                <span
                  className={`status-pill ${done ? "status-ok" : isActive ? "status-warning" : "status-neutral"}`}
                >
                  {done
                    ? t.learning.completed
                    : isActive
                      ? interpolate(t.learning.stepLabel, {
                          current: number(progress.activeStepIndex + 1),
                          total: number(lesson.steps.length),
                        })
                      : interpolate(t.learning.stepsCount, { count: number(lesson.steps.length) })}
                </span>
                <small className="lesson-badge">
                  <Icon name="sparkles" size={14} />
                  <span>{done ? t.learning.badgeEarned : text.badge}</span>
                </small>
              </div>
              <div className="lesson-card-actions">
                {isActive ? (
                  <button type="button" className="primary-button" onClick={onContinueLesson}>
                    <span>{t.learning.continueLesson}</span>
                    <Icon name="arrow" size={18} className="icon-forward" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className={isNext ? "primary-button" : "secondary-button"}
                    onClick={() => onStartLesson(lesson.id, text.title)}
                  >
                    <span>{done ? t.learning.practiceLesson : t.learning.startLesson}</span>
                    <Icon name="arrow" size={18} className="icon-forward" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {!allDone ? (
        <div className="view-actions">
          <button
            type="button"
            className="primary-button big-button"
            onClick={() => {
              const lesson = nextLesson ?? LESSONS[0]!;
              onStartLesson(lesson.id, getLessonText(t, lesson.id).title);
            }}
          >
            <Icon name="sparkles" size={22} />
            <span>{t.learn.start}</span>
          </button>
        </div>
      ) : null}
      <p className="field-hint learning-saved-note">
        <Icon name="check" size={16} />
        <span>{t.learning.progressSaved}</span>
      </p>
    </div>
  );
}
