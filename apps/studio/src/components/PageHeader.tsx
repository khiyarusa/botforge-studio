import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  onBack: () => void;
}

export function PageHeader({ eyebrow, title, subtitle, onBack }: PageHeaderProps) {
  const { t } = useI18n();

  return (
    <div className="page-header">
      <button type="button" className="back-button" onClick={onBack}>
        <Icon name="arrow" size={18} className="icon-back" />
        <span>{t.app.backHome}</span>
      </button>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
    </div>
  );
}
