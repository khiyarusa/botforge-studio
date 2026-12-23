import { defaultSettings, type AppSettings } from "../settings";
import { redactSecrets } from "../v4/support";

export const PRIVACY_SECTIONS = [
  {
    id: "local-only",
    title: { en: "Your bots stay on your device", fa: "ربات‌هایت روی دستگاه خودت می‌مانند" },
    body: {
      en: "Projects, blocks, backups, lessons and simulator data are stored only on this computer. BotForge sends no telemetry.",
      fa: "پروژه‌ها، بلوک‌ها، پشتیبان‌ها، درس‌ها و داده شبیه‌ساز فقط روی همین رایانه ذخیره می‌شوند. بات‌فورج هیچ تلمتری نمی‌فرستد.",
    },
  },
  {
    id: "network",
    title: {
      en: "When the app uses the internet",
      fa: "چه زمانی برنامه از اینترنت استفاده می‌کند",
    },
    body: {
      en: "Only when you press check for updates, test your bot token, register a webhook, or open shared community items. Editing, simulating and exporting work offline.",
      fa: "فقط وقتی بررسی به‌روزرسانی، تست توکن، ثبت وب‌هوک یا باز کردن موارد اشتراکی جامعه را خودت بزنی. ویرایش، شبیه‌سازی و خروجی آفلاین کار می‌کنند.",
    },
  },
  {
    id: "secrets",
    title: {
      en: "Secrets are never written to projects",
      fa: "رازها هرگز در پروژه نوشته نمی‌شوند",
    },
    body: {
      en: "Bot tokens stay in the OS secure vault or the exported .env file. Logs, support bundles and exports mask or block tokens.",
      fa: "توکن ربات در گاوصندوق امن سیستم یا فایل ‎.env‎ خروجی می‌ماند. لاگ‌ها، بسته‌های پشتیبانی و خروجی توکن‌ها را مخفی یا مسدود می‌کنند.",
    },
  },
  {
    id: "diagnostics",
    title: { en: "Local diagnostics only", fa: "تشخیص فقط روی دستگاه" },
    body: {
      en: "Crash reports are off by default. If you turn them on, records stay local and you can delete them anytime.",
      fa: "گزارش کرش پیش‌فرض خاموش است. اگر روشنش کنی، فقط محلی می‌ماند و هر وقت بخواهی پاک می‌شود.",
    },
  },
] as const;

export interface SupportBundlePreview {
  items: Array<{
    name: string;
    bytes: number;
    included: boolean;
    note: { en: string; fa: string };
  }>;
  redacted: string;
  totalBytes: number;
}

export function privacyDefaults(settings: AppSettings = defaultSettings): {
  telemetry: false;
  crashReportsOptIn: boolean;
  localOnly: true;
} {
  return {
    telemetry: false,
    crashReportsOptIn: settings.crashReportsOptIn === true,
    localOnly: true,
  };
}

export function buildSupportBundlePreview(input: {
  reportText: string;
  appVersion: string;
  locale: string;
  mode: string;
  logs: Array<{ code: string; detail: string }>;
}): SupportBundlePreview {
  const report = redactSecrets(input.reportText);
  const logLines = input.logs
    .slice(-10)
    .map((log) => `${log.code}: ${redactSecrets(log.detail)}`)
    .join("\n");
  const body = [
    `BotForge Studio ${input.appVersion}`,
    `locale=${input.locale} mode=${input.mode}`,
    "report:",
    report,
    "logs:",
    logLines,
  ].join("\n");
  const items: SupportBundlePreview["items"] = [
    {
      name: "app version",
      bytes: input.appVersion.length,
      included: true,
      note: { en: "Shown so support knows your version.", fa: "تا پشتیبانی نسخه‌ات را بداند." },
    },
    {
      name: "language and mode",
      bytes: input.locale.length + input.mode.length,
      included: true,
      note: {
        en: "Only English/Persian and beginner/creator/pro.",
        fa: "فقط زبان و حالت مبتدی/سازنده/حرفه‌ای.",
      },
    },
    {
      name: "your message",
      bytes: report.length,
      included: true,
      note: {
        en: "Tokens and keys are replaced with [redacted].",
        fa: "توکن و کلیدها با [redacted] جایگزین می‌شوند.",
      },
    },
    {
      name: "recent logs",
      bytes: logLines.length,
      included: input.logs.length > 0,
      note: { en: "At most 10 lines, secrets masked.", fa: "حداکثر ۱۰ خط، رازها مخفی." },
    },
    {
      name: "project files",
      bytes: 0,
      included: false,
      note: { en: "Never included.", fa: "هرگز فرستاده نمی‌شود." },
    },
    {
      name: "bot token",
      bytes: 0,
      included: false,
      note: { en: "Never included.", fa: "هرگز فرستاده نمی‌شود." },
    },
  ];
  return {
    items,
    redacted: body,
    totalBytes: new TextEncoder().encode(body).length,
  };
}

export function privacyPage(locale: "en" | "fa"): string {
  return PRIVACY_SECTIONS.map(
    (section) => `${section.title[locale]}\n${section.body[locale]}`,
  ).join("\n\n");
}
