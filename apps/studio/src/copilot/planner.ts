import type { IrBlock, ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";

export interface PlannerSummary {
  en: string;
  fa: string;
}

export interface PlannerResult {
  ok: boolean;
  ir?: ProjectIr;
  summary?: PlannerSummary;
  error?: "empty-prompt" | "unsupported" | "invalid-ir";
  blocks: string[];
}

const COMMAND_PATTERN = /\/[a-zA-Z][a-zA-Z0-9_]{0,31}/;
const JOIN_PATTERN = /(\bjoin\b|new member|someone joins|عضو|عضویت|عضو شد)/i;
const SEND_INTENT_PATTERN =
  /(\bsend\b|\bsay\b|\breply\b|\bmessage\b|\bwelcome\b|\bbuttons?\b|\bquiz\b|بفرست|بگو|پیام|خوش[\s\u200c-]?آمد|دکمه)/i;

function extractQuoted(text: string): string[] {
  const values: string[] = [];
  const patterns = [
    /"([^"\n]{1,120})"/g,
    /“([^”\n]{1,120})”/g,
    /«([^»\n]{1,120})»/g,
    /'([^'\n]{1,120})'/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      if (match[1] && !values.includes(match[1].trim())) {
        values.push(match[1].trim());
      }
    }
  }
  return values;
}

function extractButtons(text: string): string[] {
  const match =
    /\b(?:with\s+)?buttons?\s*(?:called|named|:|=|are|of)?\s*([^.;\n]+)/i.exec(text) ??
    /(?:با\s+)?دکمه(?:‌های|‌ها|های)?\s*(?:[:=]|به نام|شامل)?\s*([^.;\n]+)/i.exec(text);
  if (!match?.[1]) {
    return [];
  }
  const segment = match[1];
  const quoted = extractQuoted(segment);
  if (quoted.length > 0) {
    return quoted.slice(0, 2);
  }
  return segment
    .split(/\s*(?:,|،|\band\b|\bو\b)\s*/i)
    .map((item) => item.replace(/[.!?]+$/g, "").trim())
    .filter((item) => item.length > 0 && item.length <= 40)
    .slice(0, 2);
}

function extractMessage(text: string, quoted: string[], buttons: string[]): string {
  const candidates = quoted.filter((item) => !buttons.includes(item));
  if (candidates.length > 0) {
    return candidates[0]!;
  }
  const cleaned = text
    .replace(/\b(?:with\s+)?buttons?\b[\s\S]*$/i, "")
    .replace(/دکمه(?:‌های|‌ها|های)?[\s\S]*$/i, "");
  const explicit =
    /(?:\bsay\b|\bsend\b|\breply\b|\bmessage\b)\s*[:=]?\s*([^.;\n]+)/i.exec(cleaned) ??
    /(?:بگو|بفرست|پیام)\s*[:=]?\s*([^.;\n]+)/i.exec(cleaned);
  if (explicit?.[1]) {
    const value = explicit[1].replace(COMMAND_PATTERN, "").trim();
    if (value.length > 0) {
      return value;
    }
  }
  return /[\u0600-\u06FF]/.test(text) ? "سلام از BotForge!" : "Hello from BotForge!";
}

export function planBlocksFromText(rawText: string): PlannerResult {
  const text = rawText.trim().replace(/\s+/g, " ");
  if (text.length === 0) {
    return { ok: false, error: "empty-prompt", blocks: [] };
  }
  if (text.length > 600) {
    return { ok: false, error: "unsupported", blocks: [] };
  }
  const commandMatch = COMMAND_PATTERN.exec(text);
  const isJoin = JOIN_PATTERN.test(text);
  if (!commandMatch && !isJoin && !SEND_INTENT_PATTERN.test(text)) {
    return { ok: false, error: "unsupported", blocks: [] };
  }
  const quoted = extractQuoted(text);
  const buttons = extractButtons(text);
  const message = extractMessage(text, quoted, buttons);
  const persian = /[\u0600-\u06FF]/.test(text);

  const blocks: IrBlock[] = [];
  let eventType: string;
  let summary: PlannerSummary;
  if (isJoin) {
    eventType = "event_join";
    summary = {
      en: "When someone joins the group, reply with your message.",
      fa: "وقتی کسی عضو گروه شد، پیام تو را بفرست.",
    };
  } else if (commandMatch) {
    eventType = "event_command";
    summary = {
      en: `When ${commandMatch[0]} arrives, reply with your message.`,
      fa: `وقتی دستور ${commandMatch[0]} آمد، پیام تو را بفرست.`,
    };
  } else {
    eventType = "event_message";
    summary = {
      en: "When a message arrives, reply with your message.",
      fa: "وقتی پیامی رسید، پیام تو را بفرست.",
    };
  }

  const event: IrBlock = {
    id: "copilot-event",
    type: eventType,
    ...(eventType === "event_command" ? { fields: { command: commandMatch![0] } } : {}),
    next: "copilot-send",
  };
  blocks.push(event);

  if (buttons.length > 0) {
    const second = buttons[1] ?? (persian ? "باشه" : "OK");
    blocks.push({
      id: "copilot-send",
      type: "send_buttons",
      fields: { button1: buttons[0]!, button2: second },
      inputs: { text: "copilot-text" },
    });
    summary = {
      en: `${summary.en} Two buttons let people tap ${buttons[0]} or ${second}.`,
      fa: `${summary.fa} دو دکمه برای لمس ${buttons[0]} یا ${second}.`,
    };
  } else {
    blocks.push({
      id: "copilot-send",
      type: "send_message",
      inputs: { text: "copilot-text" },
    });
  }
  blocks.push({
    id: "copilot-text",
    type: "text_literal",
    fields: { value: message.slice(0, 400) },
  });

  const ir: ProjectIr = {
    irVersion: 5,
    projectId: "copilot-preview",
    name: "Copilot preview",
    blocks,
  };
  const report = validateIr(ir);
  if (!report.valid) {
    return { ok: false, error: "invalid-ir", blocks: blocks.map((block) => block.type) };
  }
  return { ok: true, ir, summary, blocks: blocks.map((block) => block.type) };
}
