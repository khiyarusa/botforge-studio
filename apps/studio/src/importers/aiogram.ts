import type { TemplatePackage } from "../community/model";
import type { IrBlock, ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";

const MAX_SOURCE_CHARS = 120_000;

export interface AiogramImportResult {
  ok: boolean;
  handlers: Array<{ command: string; reply: string; warnings: string[] }>;
  warnings: string[];
  errors: string[];
  template?: TemplatePackage;
}

function unescapePythonString(value: string): string {
  return value
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\\\/g, "\\");
}

function extractReplyText(source: string): string | null {
  const callMatch = source.match(/\.(?:answer|reply|send_message)\s*\(([\s\S]{0,1200})/);
  const candidate = callMatch ? callMatch[1] : source;
  if (!candidate) {
    return null;
  }
  const literal = candidate.match(
    /([rRbBuUfF]*)("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/,
  );
  if (!literal) {
    return null;
  }
  if ((literal[1] ?? "").toLocaleLowerCase().includes("f")) {
    return null;
  }
  let text = literal[2] ?? "";
  if (text.startsWith('"""') || text.startsWith("'''")) {
    text = text.slice(3, -3);
  } else {
    text = text.slice(1, -1);
  }
  return unescapePythonString(text).trim().slice(0, 120);
}

function commandNamesFromDecorator(line: string): string[] {
  const commands: string[] = [];
  if (/CommandStart\s*\(/.test(line)) {
    commands.push("start");
  }
  const commandCall = line.match(/Command\s*\(\s*["']([^"']+)["']/);
  if (commandCall?.[1]) {
    commands.push(commandCall[1]);
  }
  const listMatch = line.match(/commands\s*=\s*\[([^\]]+)\]/);
  if (listMatch?.[1]) {
    for (const item of listMatch[1].matchAll(/["']([^"']+)["']/g)) {
      if (item[1]) {
        commands.push(item[1]);
      }
    }
  }
  return commands
    .map((command) => command.trim().replace(/^\//, "").toLocaleLowerCase())
    .filter((command) => /^[a-z0-9_]{1,32}$/.test(command));
}

function slugId(name: string): string {
  const slug = name
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || "aiogram-bot";
}

export function importAiogramSkeleton(
  source: string,
  metadata: { name: string; author?: string },
): AiogramImportResult {
  const name = metadata.name.trim();
  const handlers: Array<{ command: string; reply: string; warnings: string[] }> = [];
  const warnings: string[] = [];
  if (name.length === 0) {
    return { ok: false, handlers, warnings, errors: ["missing-name"] };
  }
  if (source.length > MAX_SOURCE_CHARS) {
    return { ok: false, handlers, warnings, errors: ["too-large"] };
  }
  const lines = source.split(/\r?\n/);
  const seen = new Set<string>();
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (!/^\s*@\w+(?:\.\w+)*\.message(?:_handler)?\s*\(/.test(line)) {
      continue;
    }
    const commands = commandNamesFromDecorator(line);
    if (commands.length === 0) {
      warnings.push(`unsupported-handler-line:${index + 1}`);
      continue;
    }
    let body = line;
    let cursor = index + 1;
    while (cursor < lines.length && cursor <= index + 20) {
      const nextLine = lines[cursor] ?? "";
      if (/^\s*@\w+(?:\.\w+)*\./.test(nextLine)) {
        break;
      }
      body += `\n${nextLine}`;
      cursor += 1;
    }
    const reply = extractReplyText(body) ?? "Imported reply — edit me";
    const handlerWarnings: string[] = [];
    if (/InlineKeyboard|ReplyKeyboard/.test(body)) {
      handlerWarnings.push("inline-keyboard-simplified");
      warnings.push("inline-keyboard-simplified");
    }
    if (reply === "Imported reply — edit me") {
      handlerWarnings.push("reply-not-found");
      warnings.push("reply-not-found");
    }
    for (const command of commands) {
      if (seen.has(command)) {
        warnings.push(`duplicate-command:${command}`);
        continue;
      }
      seen.add(command);
      handlers.push({ command, reply, warnings: handlerWarnings });
      if (handlers.length >= 50) {
        warnings.push("too-many-handlers");
        break;
      }
    }
    if (handlers.length >= 50) {
      break;
    }
  }
  if (handlers.length === 0) {
    return {
      ok: false,
      handlers,
      warnings,
      errors: ["no-handlers"],
    };
  }
  const blocks: IrBlock[] = [];
  handlers.forEach((handler, index) => {
    const suffix = `${index + 1}`;
    blocks.push(
      {
        id: `evt-${suffix}`,
        type: "event_command",
        fields: { command: `/${handler.command}` },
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
        fields: { value: handler.reply },
      },
    );
  });
  const ir: ProjectIr = {
    irVersion: 5,
    projectId: `import-aiogram-${slugId(name)}`,
    name,
    blocks,
  };
  const report = validateIr(ir);
  if (!report.valid) {
    return { ok: false, handlers, warnings, errors: ["invalid-ir"] };
  }
  const template: TemplatePackage = {
    format: "botforge.template.v1",
    id: `import-aiogram-${slugId(name)}`,
    name,
    description: `Best-effort import from an aiogram Python skeleton (${handlers.length} handlers). Review and edit every block.`,
    author: metadata.author ?? "aiogram best-effort import",
    version: "1.0.0",
    license: "MIT",
    tags: ["imported", "aiogram", "best-effort"],
    ir,
  };
  return { ok: true, handlers, warnings, errors: [], template };
}
