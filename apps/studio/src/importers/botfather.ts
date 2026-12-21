import type { TemplatePackage } from "../community/model";
import type { IrBlock, ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";

export const MAX_BOTFATHER_COMMANDS = 50;

export interface BotFatherImportResult {
  ok: boolean;
  commands: Array<{ command: string; description: string }>;
  warnings: string[];
  errors: string[];
  template?: TemplatePackage;
}

function slugId(name: string): string {
  const slug = name
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || "botfather-bot";
}

export function parseBotFatherCommands(raw: string): {
  commands: Array<{ command: string; description: string }>;
  warnings: string[];
  errors: string[];
} {
  const commands: Array<{ command: string; description: string }> = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  if (raw.length > 60_000) {
    return { commands, warnings, errors: ["too-large"] };
  }
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const match = line.match(/^\/?([A-Za-z0-9_]+)\s*(?:-\s*(.*))?$/);
    if (!match) {
      warnings.push(`skipped-unreadable:${line.slice(0, 40)}`);
      continue;
    }
    const command = (match[1] ?? "").toLocaleLowerCase();
    if (!/^[a-z0-9_]{1,32}$/.test(command)) {
      warnings.push(`skipped-command:${line.slice(0, 40)}`);
      continue;
    }
    if (seen.has(command)) {
      warnings.push(`duplicate-command:${command}`);
      continue;
    }
    if (commands.length >= MAX_BOTFATHER_COMMANDS) {
      warnings.push("too-many-commands");
      break;
    }
    seen.add(command);
    let description = (match[2] ?? "").trim();
    if (description.length > 120) {
      description = description.slice(0, 117).trimEnd() + "…";
      warnings.push(`shortened-description:${command}`);
    }
    commands.push({
      command,
      description: description.length > 0 ? description : `Imported /${command}`,
    });
  }
  if (commands.length === 0 && errors.length === 0) {
    errors.push("no-commands");
  }
  return { commands, warnings, errors };
}

export function botFatherCommandsToIr(
  commands: ReadonlyArray<{ command: string; description: string }>,
  project: { id: string; name: string },
): ProjectIr {
  const blocks: IrBlock[] = [];
  commands.forEach((entry, index) => {
    const suffix = `${index + 1}`;
    blocks.push(
      {
        id: `evt-${suffix}`,
        type: "event_command",
        fields: { command: `/${entry.command}` },
        next: `send-${suffix}`,
      },
      {
        id: `send-${suffix}`,
        type: "send_message",
        inputs: { text: `text-${suffix}` },
      },
      {
        id: `text-${suffix}`,
        type: "text_literal",
        fields: { value: entry.description },
      },
    );
  });
  return {
    irVersion: 1,
    projectId: project.id,
    name: project.name,
    blocks,
  };
}

export function importBotFatherCommands(
  raw: string,
  metadata: { name: string; author?: string },
): BotFatherImportResult {
  const name = metadata.name.trim();
  if (name.length === 0) {
    return { ok: false, commands: [], warnings: [], errors: ["missing-name"] };
  }
  const parsed = parseBotFatherCommands(raw);
  if (parsed.errors.length > 0) {
    return {
      ok: false,
      commands: parsed.commands,
      warnings: parsed.warnings,
      errors: parsed.errors,
    };
  }
  const ir = botFatherCommandsToIr(parsed.commands, {
    id: `import-botfather-${slugId(name)}`,
    name,
  });
  const report = validateIr(ir);
  if (!report.valid) {
    return {
      ok: false,
      commands: parsed.commands,
      warnings: parsed.warnings,
      errors: ["invalid-ir"],
    };
  }
  const template: TemplatePackage = {
    format: "botforge.template.v1",
    id: `import-botfather-${slugId(name)}`,
    name,
    description: `Imported from a BotFather command list (${parsed.commands.length} commands).`,
    author: metadata.author ?? "BotFather import",
    version: "1.0.0",
    license: "MIT",
    tags: ["imported", "botfather"],
    ir,
  };
  return {
    ok: true,
    commands: parsed.commands,
    warnings: parsed.warnings,
    errors: [],
    template,
  };
}
