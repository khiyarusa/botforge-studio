import { Icon } from "@botforge/ui";

import { baseLocale, useI18n } from "../i18n";
import { localizedError, type ErrorAction } from "../errors/catalog";

interface ErrorNoticeProps {
  code: string;
  onAction?: (action: ErrorAction) => void;
  onDismiss?: () => void;
}

const ACTION_LABELS: Record<ErrorAction, { en: string; fa: string }> = {
  openFile: { en: "Open another file", fa: "بازکردن فایل دیگر" },
  restoreBackup: { en: "Restore backup", fa: "بازگرداندن پشتیبان" },
  openProjectCheck: { en: "Open project check", fa: "بازکردن بررسی پروژه" },
  openExport: { en: "Open export", fa: "بازکردن خروجی" },
  openDeploy: { en: "Open deploy", fa: "بازکردن استقرار" },
  openBugReport: { en: "Open bug report", fa: "بازکردن گزارش باگ" },
  retry: { en: "Try again", fa: "تلاش دوباره" },
  reload: { en: "Reload studio", fa: "بارگذاری دوباره استودیو" },
  downloadBundle: { en: "Download bug bundle", fa: "دریافت بسته گزارش باگ" },
};

export function ErrorNotice({ code, onAction, onDismiss }: ErrorNoticeProps) {
  const { locale, t } = useI18n();
  const text = localizedError(code, locale);
  return (
    <div className="editor-alert editor-alert-error error-notice" role="alert">
      <div>
        <strong>{text.title}</strong>
        <p>{text.message}</p>
        <p>{text.cause}</p>
        <p>{text.fix}</p>
        {text.action && onAction ? (
          <button type="button" className="secondary-button" onClick={() => onAction(text.action!)}>
            {ACTION_LABELS[text.action][baseLocale(locale)]}
          </button>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          className="icon-button"
          onClick={onDismiss}
          aria-label={t.editor.dismiss}
        >
          <Icon name="close" size={18} />
        </button>
      ) : null}
    </div>
  );
}
