export type CustomSocket = "text" | "number" | "boolean" | "list" | "table" | "any";

export interface CustomBlockPart {
  name: string;
  socket: CustomSocket;
}

export interface CustomBlockDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  parts: CustomBlockPart[];
  output?: CustomSocket;
  template: string;
}

export interface EscapeHatchDefinition {
  id: string;
  name: string;
  language: "python" | "typescript" | "rust";
  imports: string[];
  sockets: CustomBlockPart[];
  output?: CustomSocket;
  body: string;
}

export interface ExportFramework {
  id: string;
  name: string;
  runtime: string;
  description: string;
  supportsWebhook: boolean;
  supportsDocker: boolean;
}

export interface AutomationRequest {
  command: "validate" | "simulate" | "test" | "export" | "backup";
  source?: string;
  language?: "python" | "typescript" | "rust";
  output?: string;
  input?: string;
  args: string[];
}

const SOCKETS: readonly CustomSocket[] = ["text", "number", "boolean", "list", "table", "any"];
const SECRET_OR_UNSAFE = [
  /\b(?:ghp_|github_pat_|sk-|AKIA)[A-Za-z0-9_-]{8,}/,
  /\b(?:token|secret|password|api[_-]?key)\s*[:=]\s*\S+/i,
  /<\s*script/i,
  /javascript\s*:/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

export function validateCustomBlock(
  raw: unknown,
): { ok: true; block: CustomBlockDefinition } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object") return { ok: false, errors: ["block must be an object"] };
  const record = raw as Partial<CustomBlockDefinition>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  if (!/^custom_[a-z0-9_]{2,36}$/.test(id)) errors.push("id must look like custom_my_block");
  const name = typeof record.name === "string" ? record.name.trim().slice(0, 60) : "";
  if (name.length < 2) errors.push("name is too short");
  const description =
    typeof record.description === "string" ? record.description.trim().slice(0, 240) : "";
  if (description.length < 5) errors.push("description is too short");
  const template = typeof record.template === "string" ? record.template.trim() : "";
  if (template.length < 3 || template.length > 1200) errors.push("template length is invalid");
  const parts: CustomBlockPart[] = [];
  if (!Array.isArray(record.parts) || record.parts.length > 10)
    errors.push("parts must be a list of up to 10 inputs");
  else {
    const names = new Set<string>();
    for (const part of record.parts) {
      if (
        !part ||
        typeof part !== "object" ||
        typeof (part as CustomBlockPart).name !== "string" ||
        !/^[a-zA-Z_][a-zA-Z0-9_]{0,30}$/.test((part as CustomBlockPart).name) ||
        !SOCKETS.includes((part as CustomBlockPart).socket)
      ) {
        errors.push("invalid input part");
        continue;
      }
      if (names.has((part as CustomBlockPart).name)) errors.push("duplicate input name");
      names.add((part as CustomBlockPart).name);
      parts.push({
        name: (part as CustomBlockPart).name,
        socket: (part as CustomBlockPart).socket,
      });
    }
    for (const match of template.matchAll(/\{\{(\w+)\}\}/g)) {
      if (!names.has(match[1]!)) errors.push(`template placeholder {{${match[1]}}} has no input`);
    }
  }
  if (record.output !== undefined && !SOCKETS.includes(record.output as CustomSocket))
    errors.push("output socket is invalid");
  const category =
    typeof record.category === "string" && record.category.trim().length > 0
      ? record.category.trim().slice(0, 40)
      : "custom-functions";
  if (SECRET_OR_UNSAFE.some((pattern) => pattern.test(template) || pattern.test(description)))
    errors.push("template contains unsafe or secret content");
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    block: {
      id,
      name,
      description,
      category,
      parts,
      ...(record.output ? { output: record.output } : {}),
      template,
    },
  };
}

export function renderCustomBlockTemplate(
  block: CustomBlockDefinition,
  values: Record<string, string | number | boolean>,
): string {
  return block.template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) return "";
    return String(value).slice(0, 500);
  });
}

const ALLOWED_IMPORTS: Record<EscapeHatchDefinition["language"], readonly string[]> = {
  python: ["json", "math", "datetime", "re", "decimal", "hashlib"],
  typescript: ["node:crypto", "node:util", "zod"],
  rust: ["serde_json", "std::collections::BTreeMap", "chrono"],
};
const FORBIDDEN_CODE = [
  /\b(?:eval|exec)\s*\(/i,
  /\b(?:os\.system|subprocess\.|child_process|process\.exit)\b/i,
  /\b(?:fetch|requests\.|urllib|axios)\b/i,
  /\b(?:rm\s+-rf|Invoke-Expression|powershell)\b/i,
  /<\s*script/i,
];

export function validateEscapeHatch(
  raw: unknown,
): { ok: true; hatch: EscapeHatchDefinition } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object") return { ok: false, errors: ["hatch must be an object"] };
  const record = raw as Partial<EscapeHatchDefinition>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  if (!/^escape_[a-z0-9_]{2,36}$/.test(id)) errors.push("id must look like escape_my_block");
  if (!["python", "typescript", "rust"].includes(String(record.language)))
    errors.push("unsupported language");
  const language = record.language as EscapeHatchDefinition["language"];
  const imports = Array.isArray(record.imports)
    ? record.imports.map((item) => String(item).trim())
    : [];
  for (const name of imports) {
    if (!ALLOWED_IMPORTS[language]?.includes(name)) errors.push(`import ${name} is not allowed`);
  }
  const body = typeof record.body === "string" ? record.body.trim() : "";
  if (body.length < 5 || body.length > 2000) errors.push("body length is invalid");
  if (FORBIDDEN_CODE.some((pattern) => pattern.test(body)))
    errors.push("body contains unsafe operations");
  if (
    SECRET_OR_UNSAFE.some((pattern) => pattern.test(body)) ||
    /\bprocess\.env\b|\bos\.environ\b|\bstd::env\b/.test(body)
  )
    errors.push("body cannot read environment secrets");
  const sockets = Array.isArray(record.sockets)
    ? record.sockets.filter(
        (part): part is CustomBlockPart =>
          Boolean(part) && SOCKETS.includes((part as CustomBlockPart).socket),
      )
    : [];
  return errors.length > 0
    ? { ok: false, errors }
    : {
        ok: true,
        hatch: {
          id,
          name: typeof record.name === "string" ? record.name.trim().slice(0, 60) || id : id,
          language,
          imports,
          sockets,
          output: record.output as CustomSocket | undefined,
          body,
        },
      };
}

export function instantiateEscapeHatch(
  hatch: EscapeHatchDefinition,
  bindings: Record<string, string>,
): string {
  const safeBindings = Object.fromEntries(
    Object.entries(bindings).map(([key, value]) => [
      key,
      String(value)
        .slice(0, 500)
        .replace(/[\r\n]/g, " "),
    ]),
  );
  const replaced = hatch.body.replace(
    /\{\{(\w+)\}\}/g,
    (_match, name: string) => safeBindings[name] ?? "",
  );
  const comment = hatch.language === "python" ? "#" : "//";
  const imports = hatch.imports.map((name) =>
    hatch.language === "python"
      ? `import ${name}`
      : hatch.language === "typescript"
        ? `import "${name}";`
        : `use ${name};`,
  );
  return [...imports, `${comment} BotForge typed escape hatch: ${hatch.id}`, replaced].join("\n");
}

export const EXPORT_FRAMEWORKS: readonly ExportFramework[] = [
  {
    id: "python-aiogram",
    name: "Python aiogram 3",
    runtime: "python",
    description: "Full Telegram bot with polling/webhook, admin API and tests.",
    supportsWebhook: true,
    supportsDocker: false,
  },
  {
    id: "typescript-grammy",
    name: "TypeScript grammY",
    runtime: "node",
    description: "Typed Node bot with grammY adapter and tests.",
    supportsWebhook: true,
    supportsDocker: true,
  },
  {
    id: "rust-teloxide",
    name: "Rust teloxide",
    runtime: "rust",
    description: "Binary bot with axum ops server and tests.",
    supportsWebhook: true,
    supportsDocker: true,
  },
  {
    id: "fastapi-webhook",
    name: "FastAPI webhook (preview)",
    runtime: "python",
    description: "Preview framework mapping webhook handlers to FastAPI routes.",
    supportsWebhook: true,
    supportsDocker: true,
  },
  {
    id: "hono-worker",
    name: "Hono edge worker (preview)",
    runtime: "node",
    description: "Preview framework mapping webhook handlers to a Hono worker.",
    supportsWebhook: true,
    supportsDocker: false,
  },
];

export function validateFrameworkTarget(id: string): ExportFramework | null {
  return EXPORT_FRAMEWORKS.find((framework) => framework.id === id) ?? null;
}

function safeRelativePath(path: string): boolean {
  return (
    path.length > 0 &&
    path.length <= 240 &&
    !path.startsWith("/") &&
    !path.includes("..") &&
    !/[;&|`$<>\n\r]/.test(path) &&
    !path.includes("\0")
  );
}

export function parseAutomationCommand(
  raw: string,
): { ok: true; request: AutomationRequest } | { ok: false; error: string } {
  if (/[;&|`$<>\n\r]/.test(raw)) return { ok: false, error: "unsafe path" };
  const tokens = raw.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { ok: false, error: "empty command" };
  const command = tokens[0] as AutomationRequest["command"];
  if (!["validate", "simulate", "test", "export", "backup"].includes(command)) {
    return { ok: false, error: "unsupported command" };
  }
  const flags: Record<string, string> = {};
  const args: string[] = [];
  for (let index = 1; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const value = tokens[index + 1];
      if (!value || value.startsWith("--"))
        return { ok: false, error: `missing value for --${key}` };
      if (!["input", "language", "out", "options"].includes(key))
        return { ok: false, error: `unknown flag --${key}` };
      if (key === "language" && !["python", "typescript", "rust"].includes(value))
        return { ok: false, error: "unsupported language" };
      flags[key] = value;
      index += 1;
    } else {
      args.push(token);
    }
  }
  if (args.length === 0) return { ok: false, error: "missing source" };
  if (args.length > 2) return { ok: false, error: "too many arguments" };
  if (!args.every(safeRelativePath)) return { ok: false, error: "unsafe path" };
  if (command === "export") {
    if (!flags.language || !flags.out)
      return { ok: false, error: "export requires --language and --out" };
    if (!safeRelativePath(flags.out)) return { ok: false, error: "unsafe output path" };
  }
  if (command === "simulate" && !flags.input)
    return { ok: false, error: "simulate requires --input" };
  return {
    ok: true,
    request: {
      command,
      source: args[0],
      args: args.slice(1),
      ...(flags.language ? { language: flags.language as AutomationRequest["language"] } : {}),
      ...(flags.out ? { output: flags.out } : {}),
      ...(flags.input ? { input: flags.input.slice(0, 1000) } : {}),
    },
  };
}

export function importOtherBuilderWorkflow(raw: unknown): {
  ok: boolean;
  steps: Array<{
    id: string;
    kind: "trigger" | "message" | "condition" | "delay" | "unknown";
    summary: string;
  }>;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      return { ok: false, steps: [], warnings: ["invalid-json"] };
    }
  }
  const record = raw as { steps?: unknown } | null;
  if (!record || !Array.isArray(record.steps))
    return { ok: false, steps: [], warnings: ["missing-steps"] };
  const steps = record.steps.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const step = item as { id?: unknown; type?: unknown; label?: unknown };
    const id =
      typeof step.id === "string" && step.id.trim().length > 0
        ? step.id.trim().slice(0, 60)
        : `step-${index + 1}`;
    const rawType = String(step.type ?? "").toLowerCase();
    const kind: "trigger" | "message" | "condition" | "delay" | "unknown" =
      /trigger|webhook|command|event/.test(rawType)
        ? "trigger"
        : /message|reply|send/.test(rawType)
          ? "message"
          : /condition|if|filter|branch/.test(rawType)
            ? "condition"
            : /delay|wait|timer/.test(rawType)
              ? "delay"
              : "unknown";
    if (kind === "unknown") warnings.push(`unknown-step:${rawType.slice(0, 30)}`);
    return [
      {
        id,
        kind,
        summary:
          typeof step.label === "string" ? step.label.trim().slice(0, 120) : rawType.slice(0, 60),
      },
    ];
  });
  return { ok: steps.some((step) => step.kind === "trigger"), steps, warnings };
}
