import { getBlockDefinition } from "@botforge/blocks";

import type { Diagnostic, IrBlock, ProjectIr } from "../ir/types";

const REPAIRABLE = new Set([
  "ir.missing_event",
  "ir.disconnected_stack",
  "ir.field_missing",
  "ir.field_empty",
  "ir.missing_input",
  "ir.secret_in_block",
]);

export function canRepairDiagnostic(diagnostic: Diagnostic): boolean {
  return (
    REPAIRABLE.has(diagnostic.code) &&
    (Boolean(diagnostic.blockId) || diagnostic.code === "ir.missing_event")
  );
}

function defaultFieldValue(
  field: string,
  kind: "text" | "number" | "dropdown",
  options: readonly string[],
  locale: string,
) {
  if (kind === "number") return 0;
  if (kind === "dropdown") return options[0] ?? "";
  if (field === "command") return "/start";
  if (locale === "fa") return "سلام!";
  return "Hello!";
}

function withBlockDefaults(
  ir: ProjectIr,
  diagnostic: Diagnostic,
  locale: string,
): ProjectIr | null {
  const block = ir.blocks.find((item) => item.id === diagnostic.blockId);
  if (!block || !diagnostic.field) return null;
  const definition = getBlockDefinition(block.type);
  const part = definition?.parts?.find(
    (candidate) => candidate.kind !== "input-value" && candidate.name === diagnostic.field,
  );
  if (!part) return null;
  const nextFields = { ...(block.fields ?? {}) };
  if (part.kind === "field-text") {
    nextFields[diagnostic.field] = defaultFieldValue(diagnostic.field, "text", [], locale);
  } else if (part.kind === "field-number") {
    nextFields[diagnostic.field] = defaultFieldValue(diagnostic.field, "number", [], locale);
  } else if (part.kind === "field-dropdown") {
    nextFields[diagnostic.field] = defaultFieldValue(
      diagnostic.field,
      "dropdown",
      part.options.map((option) => option.value),
      locale,
    );
  }
  return {
    ...ir,
    blocks: ir.blocks.map((item) =>
      item.id === block.id ? { ...item, fields: nextFields } : item,
    ),
  };
}

function addMissingInput(ir: ProjectIr, diagnostic: Diagnostic, locale: string): ProjectIr | null {
  const block = ir.blocks.find((item) => item.id === diagnostic.blockId);
  if (!block || !diagnostic.input) return null;
  const definition = getBlockDefinition(block.type);
  const part = definition?.parts?.find(
    (candidate) => candidate.kind === "input-value" && candidate.name === diagnostic.input,
  );
  if (!part || part.kind !== "input-value") return null;
  const literalId = `${block.id}-${diagnostic.input}-fill`;
  const literal: IrBlock =
    part.socket === "number"
      ? { id: literalId, type: "number_literal", fields: { value: 0 } }
      : {
          id: literalId,
          type: "text_literal",
          fields: { value: locale === "fa" ? "سلام!" : "Hello!" },
        };
  return {
    ...ir,
    blocks: [
      ...ir.blocks.map((item) =>
        item.id === block.id
          ? { ...item, inputs: { ...(item.inputs ?? {}), [diagnostic.input!]: literalId } }
          : item,
      ),
      literal,
    ],
  };
}

function maskSecrets(ir: ProjectIr, diagnostic: Diagnostic): ProjectIr {
  const pattern = /\b\d{6,}:[A-Za-z0-9_-]{20,}\b/g;
  const blocks = ir.blocks.map((block) => {
    if (diagnostic.blockId && block.id !== diagnostic.blockId) return block;
    const fields = block.fields
      ? Object.fromEntries(
          Object.entries(block.fields).map(([key, value]) => [
            key,
            typeof value === "string" ? value.replace(pattern, "***") : value,
          ]),
        )
      : undefined;
    return {
      ...block,
      ...(fields ? { fields } : {}),
      ...(block.inputs
        ? {
            inputs: Object.fromEntries(
              Object.entries(block.inputs).map(([key, value]) => [
                key,
                value.replace(pattern, "***"),
              ]),
            ),
          }
        : {}),
    };
  });
  return { ...ir, blocks };
}

export function repairProjectIr(
  ir: ProjectIr,
  diagnostic: Diagnostic,
  locale: string,
): ProjectIr | null {
  if (!canRepairDiagnostic(diagnostic)) return null;
  if (diagnostic.code === "ir.missing_event") {
    const suffix = Date.now().toString(36).slice(-4);
    const textId = `fix-welcome-text-${suffix}`;
    const sendId = `fix-welcome-send-${suffix}`;
    const eventId = `fix-welcome-event-${suffix}`;
    const message = locale === "fa" ? "سلام! به ربات خوش آمدی." : "Hi! Welcome to your bot.";
    return {
      ...ir,
      blocks: [
        ...ir.blocks,
        { id: eventId, type: "event_command", fields: { command: "/start" }, next: sendId },
        { id: sendId, type: "send_message", inputs: { text: textId } },
        { id: textId, type: "text_literal", fields: { value: message } },
      ],
    };
  }
  if (diagnostic.code === "ir.disconnected_stack" && diagnostic.blockId) {
    const orphan = ir.blocks.find((block) => block.id === diagnostic.blockId);
    if (!orphan) return null;
    const event = ir.blocks.find((block) => block.type.startsWith("event_"));
    if (event) {
      let tail = event;
      const visited = new Set<string>([event.id]);
      while (tail.next && !visited.has(tail.next)) {
        const next = ir.blocks.find((block) => block.id === tail.next);
        if (!next) break;
        visited.add(next.id);
        tail = next;
      }
      if (!tail.next) {
        return {
          ...ir,
          blocks: ir.blocks.map((block) =>
            block.id === tail.id ? { ...block, next: orphan.id } : block,
          ),
        };
      }
    }
    const eventId = `fix-event-${orphan.id}`.slice(0, 48);
    return {
      ...ir,
      blocks: [
        ...ir.blocks.map((block) =>
          block.id === orphan.id ? { ...block, next: block.next } : block,
        ),
        { id: eventId, type: "event_message", next: orphan.id },
      ],
    };
  }
  if (diagnostic.code === "ir.secret_in_block") return maskSecrets(ir, diagnostic);
  if (diagnostic.code === "ir.missing_input") return addMissingInput(ir, diagnostic, locale);
  if (diagnostic.code === "ir.field_missing" || diagnostic.code === "ir.field_empty") {
    return withBlockDefaults(ir, diagnostic, locale);
  }
  return null;
}

export interface GentleHint {
  id: "no-blocks" | "no-start" | "orphans" | "secret";
  en: string;
  fa: string;
  blocking: false;
}

export function inlineValidationHints(ir: ProjectIr): GentleHint[] {
  const hints: GentleHint[] = [];
  if (ir.blocks.length === 0) {
    hints.push({
      id: "no-blocks",
      en: "Start with a When /start block, then add a message below it.",
      fa: "با بلوک «وقتی /start» شروع کن و زیرش یک پیام بگذار.",
      blocking: false,
    });
  } else if (!ir.blocks.some((block) => block.type.startsWith("event_"))) {
    hints.push({
      id: "no-start",
      en: "Add a When block so your bot knows when to run.",
      fa: "یک بلوک «وقتی» اضافه کن تا ربات بداند کِی اجرا شود.",
      blocking: false,
    });
  }
  if (/\b\d{6,}:[A-Za-z0-9_-]{20,}\b/.test(JSON.stringify(ir))) {
    hints.push({
      id: "secret",
      en: "A bot token is inside the project. Keep it only in .env.",
      fa: "یک توکن ربات داخل پروژه است. فقط در ‎.env‎ نگهش دار.",
      blocking: false,
    });
  }
  return hints;
}
