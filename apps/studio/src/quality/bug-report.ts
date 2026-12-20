import { APP_NAME, APP_STAGE, APP_VERSION } from "../app-info";

export interface BugReportSettings {
  locale: string;
  theme: string;
  textSize: string;
  highContrast: boolean;
  reduceMotion: boolean;
  persianNumerals: boolean;
  font: string;
  showEditorTools: boolean;
}

export interface BugReportInput {
  note: string;
  settings: BugReportSettings;
  projectCount?: number;
  projectOpen?: boolean;
  platform?: string;
  userAgent?: string;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /ghp_[A-Za-z0-9]{10,}/g,
  /github_pat_[A-Za-z0-9_]{10,}/g,
  /sk-[A-Za-z0-9_-]{10,}/g,
  /AKIA[0-9A-Z]{12,}/g,
  /-----BEGIN [^-]+ PRIVATE KEY-----[\s\S]*?-----END [^-]+ PRIVATE KEY-----/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b(?:token|secret|password|api[_-]?key)\s*[:=]\s*\S+/gi,
];

export function scrubSecrets(text: string): string {
  let result = text;
  for (const pattern of SECRET_PATTERNS) {
    result = result.replace(pattern, "[redacted]");
  }
  return result;
}

export function buildBugReport(input: BugReportInput): string {
  const note = scrubSecrets(input.note.trim());
  const settings = input.settings;
  const lines = [
    `${APP_NAME} bug report`,
    `version: ${APP_VERSION} (stage ${APP_STAGE})`,
    `locale: ${settings.locale}`,
    `theme: ${settings.theme}`,
    `textSize: ${settings.textSize}`,
    `highContrast: ${settings.highContrast}`,
    `reduceMotion: ${settings.reduceMotion}`,
    `persianNumerals: ${settings.persianNumerals}`,
    `font: ${settings.font}`,
    `showEditorTools: ${settings.showEditorTools}`,
    `projects: ${input.projectCount ?? 0}`,
    `projectOpen: ${input.projectOpen === true}`,
    `platform: ${scrubSecrets(input.platform ?? "unknown")}`,
    `userAgent: ${scrubSecrets(input.userAgent ?? "unknown")}`,
    "",
    "What happened:",
    note.length > 0 ? note : "(describe the bug here)",
    "",
    "Privacy: this report contains app settings and your note only. No tokens, chats, project blocks or file contents are included.",
  ];
  return lines.join("\n");
}
