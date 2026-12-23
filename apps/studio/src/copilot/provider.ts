import { IrError, migrateIrObject } from "../ir/migrate";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import type { PlannerSummary } from "./planner";

export interface AiSuggestion {
  ok: boolean;
  ir?: ProjectIr;
  summary?: PlannerSummary;
  error?: "empty" | "invalid-json" | "invalid-ir" | "network" | "http";
}

export interface AiProviderOptions {
  baseUrl?: string;
  model?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const SYSTEM_PROMPT = `You convert a simple request into BotForge Telegram bot IR JSON.
Return ONLY a JSON object: {"name":"Short name","blocks":[...]}.
Use these block types and fields:
- event_command fields {command:"/name"} or event_message or event_join
- send_message inputs {text:<block id>} with text_literal fields {value:"..."}
- send_buttons fields {button1:"...",button2:"..."} inputs {text:<block id>}
Every block needs a unique id; use next ids for statements and inputs ids for values.
Keep text short and friendly. Never include secrets, tokens, URLs or code.`;

export async function suggestBlocksWithAi(
  prompt: string,
  apiKey: string,
  options: AiProviderOptions = {},
): Promise<AiSuggestion> {
  const trimmed = prompt.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "empty" };
  }
  const key = apiKey.trim();
  if (key.length === 0) {
    return { ok: false, error: "http" };
  }
  const baseUrl = (options.baseUrl ?? "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = options.model ?? "gpt-4o-mini";
  const fetchImpl = options.fetchImpl ?? (typeof fetch === "function" ? fetch : undefined);
  if (!fetchImpl) {
    return { ok: false, error: "network" };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  try {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: trimmed },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, error: "http" };
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return { ok: false, error: "invalid-json" };
    }
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start < 0 || end <= start) {
      return { ok: false, error: "invalid-json" };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(content.slice(start, end + 1));
    } catch {
      return { ok: false, error: "invalid-json" };
    }
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as { blocks?: unknown }).blocks)
    ) {
      return { ok: false, error: "invalid-json" };
    }
    const candidate = parsed as { name?: unknown; blocks: unknown[] };
    let ir: ProjectIr;
    try {
      ir = migrateIrObject({
        irVersion: 5,
        projectId: "ai-preview",
        name:
          typeof candidate.name === "string" && candidate.name.trim().length > 0
            ? candidate.name.trim().slice(0, 80)
            : "AI preview",
        blocks: candidate.blocks,
      });
    } catch (error) {
      return { ok: false, error: error instanceof IrError ? "invalid-ir" : "invalid-json" };
    }
    const report = validateIr(ir);
    if (!report.valid) {
      return { ok: false, error: "invalid-ir" };
    }
    return {
      ok: true,
      ir,
      summary: {
        en: "The online AI suggested blocks. Review them before applying.",
        fa: "هوش مصنوعی آنلاین بلوک‌هایی پیشنهاد داد. قبل از اعمال بررسی کن.",
      },
    };
  } catch {
    return { ok: false, error: "network" };
  } finally {
    clearTimeout(timeout);
  }
}
