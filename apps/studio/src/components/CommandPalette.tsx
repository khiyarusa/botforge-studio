import { useEffect, useMemo, useRef, useState } from "react";

import { CORE_BLOCKS } from "@botforge/blocks";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import { getLessonText, LESSONS } from "../learning/lessons";
import type { ProjectSummary } from "../projects";
import type { AppSettings } from "../settings";
import {
  PALETTE_BLOCK_ALIASES,
  searchPaletteCommands,
  type PaletteCommand,
} from "../v5/command-palette";
import { getEmptyState } from "../v5/empty-states";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: AppSettings;
  projects: readonly ProjectSummary[];
  onNewProject: () => void;
  onTemplates: () => void;
  onExamples: () => void;
  onLearn: () => void;
  onStartTour: (name: string) => void;
  onOpenAdvanced: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onStartLesson: (lessonId: string, projectName: string) => void;
  onOpenProject: (projectId: string) => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  settings,
  projects,
  onNewProject,
  onTemplates,
  onExamples,
  onLearn,
  onStartTour,
  onOpenAdvanced,
  onUpdateSettings,
  onStartLesson,
  onOpenProject,
}: CommandPaletteProps) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const commands = useMemo<PaletteCommand[]>(() => {
    const blockTexts = t.blocks as unknown as Record<
      string,
      { name: string; description?: string }
    >;
    const items: PaletteCommand[] = [
      {
        id: "action-new",
        kind: "action",
        title: t.cards.newTitle,
        subtitle: t.cards.newDescription,
        keywords: ["new", "create", "ساخت", "جدید"],
        run: onNewProject,
      },
      {
        id: "action-templates",
        kind: "action",
        title: t.cards.templatesTitle,
        subtitle: t.cards.templatesDescription,
        keywords: ["template", "قالب"],
        run: onTemplates,
      },
      {
        id: "action-examples",
        kind: "action",
        title: t.cards.examplesTitle,
        subtitle: t.cards.examplesDescription,
        keywords: ["examples", "نمونه"],
        run: onExamples,
      },
      {
        id: "action-learn",
        kind: "action",
        title: t.cards.learnTitle,
        subtitle: t.cards.learnDescription,
        keywords: ["learn", "tutorial", "یادگیری", "آموزش"],
        run: onLearn,
      },
      {
        id: "action-tour",
        kind: "action",
        title: t.cards.firstTenTitle,
        subtitle: t.cards.firstTenDescription,
        keywords: ["tour", "start", "تور", "شروع"],
        run: () => onStartTour(t.onboarding.projectName),
      },
      {
        id: "setting-advanced",
        kind: "setting",
        title: t.app.advanced,
        subtitle: t.home.searchLabel,
        keywords: ["settings", "options", "تنظیمات", "گزینه"],
        run: onOpenAdvanced,
      },
      {
        id: "setting-language",
        kind: "setting",
        title: t.app.languageSwitchLabel,
        keywords: ["language", "persian", "english", "زبان", "فارسی", "انگلیسی"],
        run: () => onUpdateSettings({ locale: settings.locale === "en" ? "fa" : "en" }),
      },
      {
        id: "setting-theme",
        kind: "setting",
        title: settings.theme === "light" ? t.app.themeToDark : t.app.themeToLight,
        keywords: ["theme", "dark", "light", "تم", "روشن", "تیره"],
        run: () => onUpdateSettings({ theme: settings.theme === "light" ? "dark" : "light" }),
      },
    ];
    for (const lesson of LESSONS) {
      const text = getLessonText(t, lesson.id);
      items.push({
        id: `tutorial-${lesson.id}`,
        kind: "tutorial",
        title: text.title,
        subtitle: text.summary,
        keywords: ["lesson", "tutorial", "درس", "آموزش", lesson.id],
        run: () => onStartLesson(lesson.id, text.title),
      });
    }
    for (const project of projects) {
      items.push({
        id: `file-${project.id}`,
        kind: "file",
        title: project.name,
        subtitle: t.cards.continueTitle,
        keywords: ["project", "file", "پروژه", "فایل"],
        run: () => onOpenProject(project.id),
      });
    }
    for (const block of CORE_BLOCKS) {
      const label = blockTexts[block.type]?.name ?? block.type;
      items.push({
        id: `block-${block.type}`,
        kind: "block",
        title: label,
        subtitle: blockTexts[block.type]?.description ?? block.type,
        keywords: [block.type, block.category, ...(PALETTE_BLOCK_ALIASES[block.type] ?? [])],
        run: () => {
          window.dispatchEvent(
            new CustomEvent("botforge:palette-block", { detail: { type: block.type } }),
          );
        },
      });
    }
    return items;
  }, [
    onExamples,
    onLearn,
    onNewProject,
    onOpenAdvanced,
    onOpenProject,
    onStartLesson,
    onStartTour,
    onTemplates,
    onUpdateSettings,
    projects,
    settings.locale,
    settings.theme,
    t,
  ]);
  const matches = useMemo(() => searchPaletteCommands(commands, query), [commands, query]);
  const empty = getEmptyState("palette")!;
  const emptyTitle = locale === "fa" ? empty.title.fa : empty.title.en;
  const emptyExample = locale === "fa" ? empty.example.fa : empty.example.en;
  const emptyAction = locale === "fa" ? empty.action.fa : empty.action.en;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(0, matches.length - 1)));
  }, [matches.length]);

  if (!open) return null;

  function runCommand(command: PaletteCommand) {
    onOpenChange(false);
    command.run();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (matches.length === 0 ? 0 : (current + 1) % matches.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) =>
        matches.length === 0 ? 0 : (current - 1 + matches.length) % matches.length,
      );
    } else if (event.key === "Enter" && matches[activeIndex]) {
      event.preventDefault();
      runCommand(matches[activeIndex]);
    }
  }

  return (
    <div
      className="dialog-backdrop command-palette-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      <section
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label={t.palette.title}
      >
        <div className="command-palette-head">
          <Icon name="search" size={20} />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.palette.placeholder}
            aria-label={t.palette.placeholder}
            aria-controls="command-palette-results"
            aria-activedescendant={
              matches[activeIndex] ? `palette-${matches[activeIndex].id}` : undefined
            }
          />
          <kbd>Esc</kbd>
        </div>
        {matches.length > 0 ? (
          <ul id="command-palette-results" className="command-palette-list" role="listbox">
            {matches.map((command, index) => (
              <li key={command.id} role="option" aria-selected={index === activeIndex}>
                <button
                  id={`palette-${command.id}`}
                  type="button"
                  className={`command-palette-item${index === activeIndex ? " active" : ""}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => runCommand(command)}
                >
                  <span className="command-palette-kind">{t.palette.kinds[command.kind]}</span>
                  <span>
                    <strong>{command.title}</strong>
                    {command.subtitle ? <small>{command.subtitle}</small> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state command-palette-empty" role="status">
            <strong>{emptyTitle}</strong>
            <p>{emptyExample}</p>
            <button type="button" className="secondary-button" onClick={() => setQuery("")}>
              {emptyAction}
            </button>
          </div>
        )}
        <p className="field-hint command-palette-hint">{t.palette.hint}</p>
      </section>
    </div>
  );
}
