import type { RefObject } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import type { Theme } from "../settings";

interface HeaderProps {
  theme: Theme;
  advancedOpen: boolean;
  advancedButtonRef: RefObject<HTMLButtonElement>;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onOpenAdvanced: () => void;
  onOpenSearch?: () => void;
}

export function Header({
  theme,
  advancedOpen,
  advancedButtonRef,
  onToggleLanguage,
  onToggleTheme,
  onOpenAdvanced,
  onOpenSearch,
}: HeaderProps) {
  const { t } = useI18n();

  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <Icon name="forge" size={28} />
        </span>
        <span className="brand-name">{t.app.title}</span>
      </div>

      <div className="header-actions">
        {onOpenSearch ? (
          <button
            type="button"
            className="header-button header-search-button"
            onClick={onOpenSearch}
            aria-label={t.home.searchLabel}
          >
            <Icon name="search" size={19} />
            <span>{t.home.searchButton}</span>
          </button>
        ) : null}

        <button
          type="button"
          className="header-button"
          onClick={onToggleLanguage}
          title={t.app.languageSwitchLabel}
        >
          <Icon name="globe" size={19} />
          <span>{t.app.languageSwitchLabel}</span>
        </button>

        <button
          type="button"
          className="header-button"
          onClick={onToggleTheme}
          aria-label={theme === "light" ? t.app.themeToDark : t.app.themeToLight}
        >
          <Icon name={theme === "light" ? "moon" : "sun"} size={20} />
          <span>{theme === "light" ? t.app.themeLabelDark : t.app.themeLabelLight}</span>
        </button>

        <button
          type="button"
          className="header-button"
          ref={advancedButtonRef}
          onClick={onOpenAdvanced}
          aria-haspopup="dialog"
          aria-expanded={advancedOpen}
        >
          <Icon name="settings" size={19} />
          <span>{t.app.advanced}</span>
        </button>
      </div>
    </header>
  );
}
