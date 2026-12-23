use std::collections::{BTreeMap, HashMap, HashSet};
use std::fmt::Write as _;

use botforge_export_common::database::{
    database_enabled, database_plan, has_economy_blocks, migration_preservation_check, seed_sql,
    SqlEngine,
};
use botforge_export_common::generate_response;
use botforge_export_common::miniapp::{has_mini_app_blocks, render_miniapp_html};
use botforge_export_common::ops::admin_panel_html;
use botforge_export_common::services::{
    external_env_names, has_ai_blocks, has_email_blocks, has_error_blocks, has_external_blocks,
    has_scene_blocks, is_external_block,
};
use botforge_export_common::supply_chain::render_sbom;
use botforge_ir::{
    block_spec, validate_project, DatabaseColumn, IrBlock, ProjectIr, SocketType, IR_VERSION,
};
use serde_json::{json, Value};

pub use botforge_export_common::{
    CommentsLanguage, ExportError, ExportFile, ExportOptions, FolderStructure, OutputMode,
    ReadmeLanguage, TransportMode,
};

pub const GRAMMY_VERSION: &str = "1.48.0";
pub const TYPESCRIPT_VERSION: &str = "5.7.2";
pub const NODE_TYPES_VERSION: &str = "22.20.8";

pub fn supports_block(block_type: &str) -> bool {
    matches!(
        block_type,
        "event_command"
            | "event_message"
            | "event_button"
            | "send_message"
            | "send_buttons"
            | "send_mini_app"
            | "event_mini_app"
            | "mini_app_score"
            | "reply_to_message"
            | "received_message"
            | "message_text"
            | "logic_if"
            | "logic_compare_number"
            | "logic_not"
            | "boolean_literal"
            | "text_literal"
            | "number_literal"
            | "text_join"
            | "math_add"
            | "number_set"
            | "number_get"
            | "list_create"
            | "list_length"
            | "user_sender"
            | "user_name"
            | "user_is_admin"
            | "table_row"
            | "table_save"
            | "event_photo"
            | "event_file"
            | "event_join"
            | "event_reaction"
            | "event_poll"
            | "event_schedule"
            | "send_media"
            | "send_reply_keyboard"
            | "edit_message"
            | "delete_message"
            | "pin_message"
            | "send_channel_post"
            | "subscribe_user"
            | "broadcast_message"
            | "queue_post"
            | "approve_post"
            | "schedule_post"
            | "content_stats"
            | "warn_user"
            | "mute_user"
            | "ban_user"
            | "set_role"
            | "text_contains"
            | "user_id"
            | "db_set"
            | "db_update"
            | "db_get"
            | "db_delete"
            | "db_clear"
            | "db_count"
            | "db_sort"
            | "db_rank"
            | "text_equals"
            | "number_to_text"
            | "game_coins"
            | "game_xp"
            | "game_level"
            | "game_lives"
            | "game_set_lives"
            | "game_add_xp"
            | "game_reward_once"
            | "game_daily_reward"
            | "shop_buy"
            | "shop_purchase_ok"
            | "shop_inventory_count"
            | "shop_inventory_add"
            | "shop_inventory_remove"
            | "shop_sales_report"
            | "shop_receipt"
            | "shop_payment_status"
            | "shop_set_payment_status"
            | "http_get"
            | "http_post"
            | "http_request_advanced"
            | "api_response"
            | "api_ok"
            | "api_status"
            | "api_error"
            | "ai_chat"
            | "ai_summarize"
            | "ai_translate"
            | "ai_classify"
            | "ai_rag_answer"
            | "ai_moderate"
            | "ai_intent"
            | "memory_save"
            | "memory_recall"
            | "rss_fetch"
            | "rss_latest"
            | "send_email"
            | "discord_webhook"
            | "discord_embed"
            | "json_get"
            | "json_make"
            | "scene_set_background"
            | "sprite_create"
            | "sprite_move"
            | "sprite_touching"
            | "sprite_position"
            | "scene_add_score"
            | "scene_score"
            | "try_catch"
            | "retry_backoff"
            | "fallback_reply"
            | "dead_letter"
            | "delay_ms"
            | "schedule_job"
            | "schedule_reminder"
            | "webapp_data_save"
            | "rate_limit"
            | "debounce"
            | "per_user_lock"
            | "assert_condition"
            | "regex_matches"
            | "text_sanitize"
            | "text_mask"
            | "analytics_track"
            | "analytics_funnel"
            | "analytics_count"
            | "analytics_dau"
            | "analytics_error_rate"
    )
}

const PACKAGE_LOCK_TEMPLATE: &str = include_str!("package-lock.tmpl");

fn typescript_lock_file(package: &str) -> String {
    PACKAGE_LOCK_TEMPLATE.replace("__PACKAGE_NAME__", package)
}

fn typescript_sbom(project_name: &str) -> String {
    let template: Value = serde_json::from_str(PACKAGE_LOCK_TEMPLATE)
        .expect("embedded TypeScript package lock must be valid JSON");
    let mut components: Vec<(String, String, String)> = Vec::new();
    if let Some(packages) = template.get("packages").and_then(Value::as_object) {
        for (path, meta) in packages {
            if path.is_empty() {
                continue;
            }
            let Some(version) = meta.get("version").and_then(Value::as_str) else {
                continue;
            };
            let name = path
                .rsplit("node_modules/")
                .next()
                .unwrap_or(path)
                .to_string();
            let purl = format!("pkg:npm/{name}@{version}");
            components.push((name, version.to_string(), purl));
        }
    }
    render_sbom(project_name, &components)
}

fn quote_sql(identifier: &str) -> String {
    format!("\"{}\"", identifier.replace('"', "\"\""))
}

fn sql_literal_for(column: &DatabaseColumn, key_column: &str, key_value: &str) -> String {
    if column.name == key_column {
        if column.kind == "integer" || column.kind == "real" {
            key_value.to_string()
        } else {
            format!("'{}'", key_value.replace('\'', "''"))
        }
    } else if column.kind == "integer" || column.kind == "real" {
        "7".to_string()
    } else {
        format!("'{}'", column.name.replace('\'', "''"))
    }
}

const MINI_APP_VALIDATOR_TS: &str = r#"  static validateMiniAppData(raw: string): number {
    if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) {
      return 0;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        return 0;
      }
      const record = parsed as Record<string, unknown>;
      if (record["v"] !== 1 || record["game"] !== "tap") {
        return 0;
      }
      const score = record["score"];
      const duration = record["duration"];
      if (
        typeof score !== "number" ||
        !Number.isInteger(score) ||
        score < 0 ||
        score > 100000
      ) {
        return 0;
      }
      if (
        typeof duration !== "number" ||
        !Number.isInteger(duration) ||
        duration < 5 ||
        duration > 120
      ) {
        return 0;
      }
      return score;
    } catch {
      return 0;
    }
  }

"#;

const TS_EXTERNAL_HELPERS: &str = r##"  private setExternalResult(ok: boolean, status: number, response: string, error: string): void {
    this.apiOk = ok;
    this.apiStatus = status;
    this.apiResponse = response;
    this.apiError = error;
  }

  private async externalHttp(
    method: string,
    url: string,
    body = "",
    headersText = "",
    bearerEnv = "none",
  ): Promise<{ ok: boolean; status: number; response: string; error: string }> {
    if ((process.env["BOTFORGE_OFFLINE"] ?? "").trim() === "1") {
      return {
        ok: false,
        status: 0,
        response: "",
        error: "Offline mode is on. Turn off BOTFORGE_OFFLINE in .env to call external services.",
      };
    }
    const minInterval = Number(process.env["BOTFORGE_EXTERNAL_MIN_INTERVAL"] ?? "0.25");
    const interval = Number.isFinite(minInterval) ? Math.max(0, minInterval) : 0.25;
    const now = Date.now();
    if (this.lastExternalAt > 0 && now - this.lastExternalAt < interval * 1000) {
      await new Promise((resolve) =>
        setTimeout(resolve, interval * 1000 - (now - this.lastExternalAt)),
      );
    }
    this.lastExternalAt = Date.now();
    const headers: Record<string, string> = {};
    for (const rawLine of headersText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.toLowerCase() === "none") continue;
      const index = line.indexOf(":");
      if (index <= 0) continue;
      headers[line.slice(0, index).trim()] = line.slice(index + 1).trim();
    }
    const authEnv = bearerEnv.trim();
    if (authEnv && authEnv.toLowerCase() !== "none") {
      const token = (process.env[authEnv] ?? "").trim();
      if (!token || token.startsWith("replace-me")) {
        return { ok: false, status: 0, response: "", error: `Missing API key. Set ${authEnv} in .env.` };
      }
      headers["Authorization"] = `Bearer ${token}`;
    }
    const normalizedMethod = method.toUpperCase();
    const hasBody = normalizedMethod !== "GET" && normalizedMethod !== "HEAD" && body.length > 0;
    if (
      hasBody &&
      !Object.keys(headers).some((name) => name.toLowerCase() === "content-type")
    ) {
      headers["Content-Type"] = "application/json";
    }
    let lastStatus = 0;
    const lastError = "Could not reach the service. Check your internet connection and the URL.";
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(url, {
          method: normalizedMethod,
          headers,
          ...(hasBody ? { body } : {}),
          signal: controller.signal,
        });
        lastStatus = response.status;
        const text = (await response.text()).slice(0, 50000);
        if (response.status >= 200 && response.status < 300) {
          return { ok: true, status: response.status, response: text, error: "" };
        }
        if ((lastStatus === 429 || lastStatus >= 500) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        if (lastStatus === 401 || lastStatus === 403) {
          const keyName = authEnv && authEnv.toLowerCase() !== "none" ? authEnv : "API_KEY";
          return {
            ok: false,
            status: lastStatus,
            response: "",
            error: `The service rejected the key. Check ${keyName} in .env.`,
          };
        }
        if (lastStatus === 404) {
          return { ok: false, status: lastStatus, response: "", error: "The service address was not found. Check the URL." };
        }
        if (lastStatus === 429) {
          return { ok: false, status: lastStatus, response: "", error: "The service is busy right now. Please try again shortly." };
        }
        if (lastStatus >= 500) {
          return { ok: false, status: lastStatus, response: "", error: "The service is temporarily unavailable. Please try again shortly." };
        }
        return { ok: false, status: lastStatus, response: "", error: `The service returned status ${lastStatus}.` };
      } catch {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        return { ok: false, status: lastStatus, response: "", error: lastError };
      } finally {
        clearTimeout(timer);
      }
    }
    return { ok: false, status: lastStatus, response: "", error: lastError };
  }

  private async apiCall(
    method: string,
    url: string,
    body = "",
    headers = "",
    authEnv = "none",
  ): Promise<void> {
    const result = await this.externalHttp(method.toUpperCase(), url, body, headers, authEnv);
    this.setExternalResult(result.ok, result.status, result.response, result.error);
  }

  private async aiCall(kind: string, text: string, model: string, option = ""): Promise<string> {
    const firstLabel = option.split(",")[0]?.trim() ?? "";
    let fallback = "";
    let prompt = text;
    if (kind === "chat") {
      fallback = "";
      prompt = text;
    } else if (kind === "summarize") {
      fallback = text;
      prompt = `Summarize in at most ${option} words. Reply with only the summary:\n${text}`;
    } else if (kind === "translate") {
      fallback = text;
      prompt = `Translate to ${option}. Reply with only the translation:\n${text}`;
    } else {
      fallback = firstLabel || "unknown";
      prompt = `Classify into one of these labels: ${option}. Reply with only the label:\n${text}`;
    }
    const maxCalls = Math.max(
      1,
      Number.parseInt(process.env["BOTFORGE_AI_MAX_CALLS"] ?? "40", 10) || 40,
    );
    if (this.aiCalls >= maxCalls) {
      this.setExternalResult(false, 0, fallback, "AI call cap reached. Try again later.");
      return fallback;
    }
    this.aiCalls += 1;
    const apiKey = (process.env["BOTFORGE_AI_API_KEY"] ?? "").trim();
    if (!apiKey || apiKey.startsWith("replace-me")) {
      this.setExternalResult(
        false,
        0,
        fallback,
        "AI is not configured. Add BOTFORGE_AI_API_KEY to .env.",
      );
      return fallback;
    }
    const baseUrl = (
      (process.env["BOTFORGE_AI_BASE_URL"] ?? "").trim() || "https://api.openai.com/v1"
    ).replace(/\/+$/, "");
    const payload = JSON.stringify({
      model: model || "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a helpful assistant for a Telegram bot." },
        { role: "user", content: prompt },
      ],
      temperature: 0,
    });
    const result = await this.externalHttp(
      "POST",
      `${baseUrl}/chat/completions`,
      payload,
      "Accept: application/json",
      "BOTFORGE_AI_API_KEY",
    );
    if (!result.ok) {
      this.setExternalResult(false, result.status, fallback, result.error);
      return fallback;
    }
    try {
      const parsed = JSON.parse(result.response) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const content = parsed.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        throw new Error("Unexpected AI response");
      }
      const trimmed = content.trim();
      this.setExternalResult(true, result.status, trimmed, "");
      return trimmed;
    } catch {
      this.setExternalResult(
        false,
        result.status,
        fallback,
        "AI returned an unexpected answer. Try again.",
      );
      return fallback;
    }
  }

  private async aiRagAnswer(question: string, maxChunks: string, model: string): Promise<string> {
    const tokens = question
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((token) => token.length >= 2);
    const rows = Object.entries(this.tables)
      .filter(([key]) => key.startsWith("rag:") || key.startsWith("doc:"))
      .map(([key, value]) => {
        const haystack = `${key} ${value}`.toLowerCase();
        const score = tokens.filter((token) => haystack.includes(token)).length;
        return { key, value, score };
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
    const limit = Math.max(1, Math.min(10, Number.parseInt(maxChunks || "3", 10) || 3));
    const selected = rows.slice(0, limit);
    const context = selected.map((row) => row.value).join(" | ");
    const fallback = selected[0]?.value ?? "I could not find that yet.";
    if (!context) {
      this.setExternalResult(true, 200, fallback, "");
      return fallback;
    }
    const result = await this.aiCall(
      "chat",
      `Answer using only this bot data. If missing, say you do not know.\nData: ${context}\nQuestion: ${question}`,
      model,
    );
    if (!this.apiOk) {
      this.setExternalResult(false, this.apiStatus, fallback, this.apiError);
      return fallback;
    }
    return result;
  }

  private async aiModerate(text: string, blockedWords: string): Promise<void> {
    const words = blockedWords
      .split(",")
      .map((word) => word.trim().toLowerCase())
      .filter(Boolean);
    const blocked = words.some((word) => text.toLowerCase().includes(word));
    this.setExternalResult(
      !blocked,
      blocked ? 400 : 200,
      blocked ? "block" : "allow",
      blocked ? "Message blocked by moderation." : "",
    );
  }

  private async aiIntent(text: string, intents: string): Promise<void> {
    const labels = intents
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    const keywords: Record<string, string[]> = {
      greeting: ["hi", "hello", "hey", "salam", "سلام", "درود"],
      help: ["help", "support", "how", "کمک", "راهنما"],
      buy: ["buy", "price", "order", "cart", "خرید", "قیمت", "سفارش"],
      bye: ["bye", "goodbye", "خداحافظ"],
    };
    const lowered = text.toLowerCase();
    let matched = "other";
    for (const intent of labels) {
      if ((keywords[intent] ?? [intent]).some((keyword) => lowered.includes(keyword))) {
        matched = intent;
        break;
      }
    }
    this.setExternalResult(true, 200, matched, "");
  }

  private memorySave(key: string, value: string): void {
    this.tables[`memory:${this.currentUser.id}:${(key || "note").trim().toLowerCase()}`] = value;
  }

  private async sendEmail(to: string, subject: string, bodyText: string): Promise<void> {
    const apiKey = (process.env["BOTFORGE_EMAIL_API_KEY"] ?? "").trim();
    if (!apiKey || apiKey.startsWith("replace-me")) {
      this.setExternalResult(
        false,
        0,
        "",
        "Email is not configured. Add BOTFORGE_EMAIL_API_KEY to .env.",
      );
      return;
    }
    const sender = (process.env["BOTFORGE_EMAIL_FROM"] ?? "").trim() || "bot@example.com";
    const apiUrl =
      (process.env["BOTFORGE_EMAIL_API_URL"] ?? "").trim() || "https://api.resend.com/emails";
    const payload = JSON.stringify({ from: sender, to, subject, text: bodyText });
    const result = await this.externalHttp(
      "POST",
      apiUrl,
      payload,
      "Accept: application/json",
      "BOTFORGE_EMAIL_API_KEY",
    );
    this.setExternalResult(result.ok, result.status, result.response, result.error);
  }

  private async rssFetch(url: string): Promise<void> {
    const result = await this.externalHttp(
      "GET",
      url,
      "",
      "Accept: application/rss+xml, application/xml, text/xml",
      "none",
    );
    this.setExternalResult(result.ok, result.status, result.response, result.error);
    if (!result.ok) {
      this.rssLatest = "";
      return;
    }
    const match = result.response.match(
      /<(?:item|entry)[^>]*>[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/i,
    );
    if (!match?.[1]) {
      this.rssLatest = "";
      return;
    }
    this.rssLatest = match[1]
      .trim()
      .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1")
      .replace(/<[^>]+>/g, "")
      .trim();
  }

"##;

struct Generator<'a> {
    ir: &'a ProjectIr,
    options: &'a ExportOptions,
    by_id: HashMap<&'a str, &'a IrBlock>,
    names: HashMap<&'a str, String>,
    reachable: HashSet<&'a str>,
    events: Vec<&'a IrBlock>,
    package: String,
    slug: String,
}

fn js_string(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
}

fn field_str<'a>(block: &'a IrBlock, name: &str) -> &'a str {
    block.fields.get(name).and_then(Value::as_str).unwrap_or("")
}

fn field_number(block: &IrBlock, name: &str) -> f64 {
    match block.fields.get(name) {
        Some(Value::Number(number)) => number.as_f64().unwrap_or(0.0),
        Some(Value::String(text)) => text.trim().parse::<f64>().unwrap_or(0.0),
        _ => 0.0,
    }
}

fn format_number(value: f64) -> String {
    if !value.is_finite() {
        return "0".to_string();
    }
    if value.fract() == 0.0 && value.abs() < 1_000_000_000_000_000.0 {
        format!("{}", value as i64)
    } else {
        format!("{value}")
    }
}

fn sanitize_identifier(value: &str, prefix: &str) -> String {
    let mut result = String::from(prefix);
    for character in value.chars() {
        if character.is_ascii_alphanumeric() {
            result.push(character.to_ascii_lowercase());
        } else if character == '_' || character == '-' || character == ' ' {
            result.push('_');
        }
    }
    while result.ends_with('_') {
        result.pop();
    }
    if result.len() <= prefix.len() {
        format!("{prefix}bot")
    } else {
        result
    }
}

fn is_reserved(value: &str) -> bool {
    matches!(
        value,
        "break"
            | "case"
            | "catch"
            | "class"
            | "const"
            | "continue"
            | "debugger"
            | "default"
            | "delete"
            | "do"
            | "else"
            | "enum"
            | "export"
            | "extends"
            | "false"
            | "finally"
            | "for"
            | "function"
            | "if"
            | "import"
            | "in"
            | "instanceof"
            | "new"
            | "null"
            | "return"
            | "super"
            | "switch"
            | "this"
            | "throw"
            | "true"
            | "try"
            | "typeof"
            | "var"
            | "void"
            | "while"
            | "with"
            | "yield"
            | "let"
            | "static"
            | "await"
    )
}

fn package_name(name: &str) -> String {
    let mut slug = sanitize_identifier(name, "");
    if slug.starts_with(|character: char| character.is_ascii_digit()) {
        slug = format!("bot-{slug}");
    }
    if is_reserved(&slug) {
        slug = format!("{slug}-bot");
    }
    if slug.len() <= 5 {
        format!("botforge-{slug}")
    } else {
        slug
    }
}

fn ts_type(socket: SocketType) -> &'static str {
    match socket {
        SocketType::Text => "string",
        SocketType::Number => "number",
        SocketType::Boolean => "boolean",
        SocketType::User => "User",
        SocketType::Message => "IncomingMessage",
        SocketType::List => "string[]",
        SocketType::Table => "TableRow",
    }
}

impl<'a> Generator<'a> {
    fn new(ir: &'a ProjectIr, options: &'a ExportOptions) -> Self {
        let by_id: HashMap<&str, &IrBlock> = ir
            .blocks
            .iter()
            .map(|block| (block.id.as_str(), block))
            .collect();

        let mut used: HashSet<String> = HashSet::new();
        let mut names = HashMap::new();
        for block in &ir.blocks {
            let base = sanitize_identifier(&block.id, "b_");
            let mut candidate = base.clone();
            let mut counter = 2;
            while !used.insert(candidate.clone()) {
                candidate = format!("{base}_{counter}");
                counter += 1;
            }
            names.insert(block.id.as_str(), candidate);
        }

        let mut referenced: HashSet<&str> = HashSet::new();
        for block in &ir.blocks {
            for target in block.inputs.values() {
                referenced.insert(target.as_str());
            }
            for target in block.statements.values() {
                referenced.insert(target.as_str());
            }
            if let Some(next) = &block.next {
                referenced.insert(next.as_str());
            }
        }
        let events: Vec<&IrBlock> = ir
            .blocks
            .iter()
            .filter(|block| {
                !referenced.contains(block.id.as_str())
                    && block_spec(&block.block_type)
                        .map(|spec| spec.is_event)
                        .unwrap_or(false)
            })
            .collect();

        let mut reachable: HashSet<&str> = HashSet::new();
        let mut stack: Vec<&str> = events.iter().map(|block| block.id.as_str()).collect();
        while let Some(id) = stack.pop() {
            if !reachable.insert(id) {
                continue;
            }
            if let Some(block) = by_id.get(id) {
                for target in block.inputs.values() {
                    stack.push(target.as_str());
                }
                for target in block.statements.values() {
                    stack.push(target.as_str());
                }
                if let Some(next) = &block.next {
                    stack.push(next.as_str());
                }
            }
        }

        let slug = package_name(&ir.name);
        Self {
            ir,
            options,
            by_id,
            names,
            reachable,
            events,
            package: slug.clone(),
            slug,
        }
    }

    fn comment(&self, english: &str, persian: &str) -> String {
        match self.options.comments_language {
            CommentsLanguage::En => format!("// {english}"),
            CommentsLanguage::Fa => format!("// {persian}"),
        }
    }

    fn runtime_text(&self, english: &str, persian: &str) -> String {
        match self.options.comments_language {
            CommentsLanguage::En => english.to_string(),
            CommentsLanguage::Fa => persian.to_string(),
        }
    }

    fn name(&self, id: &str) -> &str {
        self.names
            .get(id)
            .map(String::as_str)
            .unwrap_or("b_missing")
    }

    fn input_target(&self, block: &IrBlock, input: &str) -> Option<&'a IrBlock> {
        let target_id = block.inputs.get(input)?;
        let target = self.by_id.get(target_id.as_str())?;
        if !self.reachable.contains(target.id.as_str())
            || block_spec(&target.block_type)
                .and_then(|spec| spec.output)
                .is_none()
        {
            return None;
        }
        Some(*target)
    }

    fn value_call_or(&self, block: &IrBlock, input: &str, socket: SocketType) -> String {
        if let Some(target) = self.input_target(block, input) {
            return format!("this.value_{}()", self.name(&target.id));
        }
        match socket {
            SocketType::Text => "\"\"".to_string(),
            SocketType::Number => "0".to_string(),
            SocketType::Boolean => "false".to_string(),
            SocketType::User => "this.currentUser".to_string(),
            SocketType::Message => "this.incoming".to_string(),
            SocketType::List => "[]".to_string(),
            SocketType::Table => "{ key: \"\", value: \"\" }".to_string(),
        }
    }

    fn tail(&self, block: &IrBlock, out: &mut String, indent: &str) {
        if let Some(next_id) = &block.next {
            if self.reachable.contains(next_id.as_str())
                && self.by_id.contains_key(next_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}await this.run_{}(transport);",
                    self.name(next_id)
                );
            }
        }
    }

    fn database_code(&self) -> String {
        let Some(plan) = database_plan(self.ir) else {
            return String::new();
        };
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Local database layer generated from the database designer. Migrations are safe and idempotent.",
                "لایه دیتابیس محلی تولیدشده از طراح دیتابیس. مایگریشن‌ها امن و تکرارپذیرند."
            )
        );
        if plan.engine == SqlEngine::Postgres {
            out.push_str(
                "// Migration SQL targets PostgreSQL; see README for DATABASE_URL setup.\n",
            );
        }
        out.push_str("export interface Migration {\n  id: string;\n  description: string;\n  sql: string;\n}\n\n");
        out.push_str("export const MIGRATIONS: Migration[] = [\n");
        for migration in &plan.migrations {
            let _ = writeln!(
                out,
                "  {{ id: {}, description: {}, sql: {} }},",
                js_string(&migration.id),
                js_string(&migration.description),
                js_string(&migration.sql)
            );
        }
        out.push_str("];\n\n");
        out.push_str(r##"export class Database {
  private readonly connection: DatabaseSync;

  constructor(path = process.env["BOTFORGE_DB_PATH"] ?? "botforge.db", autoMigrate = true) {
    this.connection = new DatabaseSync(path);
    if (autoMigrate) this.migrate();
  }

  migrate(): void {
    this.migrateUntil(MIGRATIONS.length);
  }

  migrateUntil(scriptCount: number): void {
    this.connection.exec(
      "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)",
    );
    for (const migration of MIGRATIONS.slice(0, scriptCount)) {
      const applied = this.connection
        .prepare("SELECT 1 AS found FROM schema_migrations WHERE id = ?")
        .get(migration.id);
      if (applied) continue;
      this.connection.exec(migration.sql);
      this.connection
        .prepare("INSERT INTO schema_migrations (id, applied_at) VALUES (?, datetime('now'))")
        .run(migration.id);
    }
  }

  set(key: string, value: string, number: number): void {
    this.connection
      .prepare(
        "INSERT INTO data_items (key, value, number) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, number = excluded.number",
      )
      .run(key, value, number);
  }

  update(key: string, value: string, number: number): void {
    this.connection
      .prepare("UPDATE data_items SET value = ?, number = ? WHERE key = ?")
      .run(value, number, key);
  }

  get(key: string): string {
    const row = this.connection
      .prepare("SELECT value FROM data_items WHERE key = ?")
      .get(key) as { value?: string } | undefined;
    return row?.value ?? "";
  }

  delete(key: string): void {
    this.connection.prepare("DELETE FROM data_items WHERE key = ?").run(key);
  }

  clear(): void {
    this.connection.exec("DELETE FROM data_items");
  }

  count(): number {
    const row = this.connection
      .prepare("SELECT COUNT(*) AS total FROM data_items")
      .get() as { total?: number } | undefined;
    return Number(row?.total ?? 0);
  }

  sort(direction = "desc"): string[] {
    const order = direction === "asc" ? "ASC" : "DESC";
    const rows = this.connection
      .prepare(`SELECT key FROM data_items ORDER BY number ${order}, key ASC`)
      .all() as Array<{ key: string }>;
    return rows.map((row) => row.key);
  }

  rank(key: string): number {
    const row = this.connection
      .prepare("SELECT number FROM data_items WHERE key = ?")
      .get(key) as { number?: number } | undefined;
    if (!row) return 0;
    const better = this.connection
      .prepare("SELECT COUNT(*) AS total FROM data_items WHERE number > ?")
      .get(row.number ?? 0) as { total?: number } | undefined;
    return Number(better?.total ?? 0) + 1;
  }

  executeRaw(sql: string): void {
    this.connection.exec(sql);
  }

  fetchOneRaw(sql: string): Record<string, unknown> | undefined {
    return this.connection.prepare(sql).get() as Record<string, unknown> | undefined;
  }

  tableColumns(table: string): string[] {
    const rows = this.connection
      .prepare(`PRAGMA table_info('${table.replaceAll("'", "''")}')`)
      .all() as Array<{ name: string }>;
    return rows.map((row) => row.name);
  }

  private formatNumber(value: number): string {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
  }

  private ensureWallet(userId: string): void {
    this.connection
      .prepare("INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)")
      .run(userId);
  }

  coins(userId: string): number {
    this.ensureWallet(userId);
    const row = this.connection
      .prepare("SELECT coins FROM wallets WHERE user_id = ?")
      .get(userId) as { coins?: number } | undefined;
    return Number(row?.coins ?? 0);
  }

  xp(userId: string): number {
    this.ensureWallet(userId);
    const row = this.connection
      .prepare("SELECT xp FROM wallets WHERE user_id = ?")
      .get(userId) as { xp?: number } | undefined;
    return Number(row?.xp ?? 0);
  }

  level(userId: string): number {
    return 1 + Math.floor(this.xp(userId) / 100);
  }

  lives(userId: string): number {
    this.ensureWallet(userId);
    const row = this.connection
      .prepare("SELECT lives FROM wallets WHERE user_id = ?")
      .get(userId) as { lives?: number } | undefined;
    return Number(row?.lives ?? 3);
  }

  setLives(userId: string, lives: number): void {
    this.ensureWallet(userId);
    this.connection
      .prepare("UPDATE wallets SET lives = ? WHERE user_id = ?")
      .run(lives, userId);
  }

  addXp(userId: string, amount: number): void {
    this.ensureWallet(userId);
    this.connection
      .prepare("UPDATE wallets SET xp = xp + ? WHERE user_id = ?")
      .run(amount, userId);
  }

  rewardOnce(userId: string, claim: string, amount: number): boolean {
    this.connection.exec("BEGIN IMMEDIATE");
    try {
      const result = this.connection
        .prepare(
          "INSERT OR IGNORE INTO reward_claims (user_id, claim, claimed_at) VALUES (?, ?, datetime('now'))",
        )
        .run(userId, claim);
      if (Number(result.changes) === 0) {
        this.connection.exec("ROLLBACK");
        return false;
      }
      this.ensureWallet(userId);
      this.connection
        .prepare("UPDATE wallets SET coins = coins + ? WHERE user_id = ?")
        .run(amount, userId);
      this.connection.exec("COMMIT");
      return true;
    } catch (error) {
      this.connection.exec("ROLLBACK");
      throw error;
    }
  }

  dailyReward(userId: string, amount: number): boolean {
    const row = this.connection
      .prepare("SELECT date('now') AS today")
      .get() as { today?: string } | undefined;
    return this.rewardOnce(userId, `daily:${row?.today ?? ""}`, amount);
  }

  buy(userId: string, item: string, price: number): boolean {
    this.connection.exec("BEGIN IMMEDIATE");
    try {
      this.ensureWallet(userId);
      const result = this.connection
        .prepare(
          "UPDATE wallets SET coins = coins - ? WHERE user_id = ? AND coins >= ?",
        )
        .run(price, userId, price);
      if (price < 0 || Number(result.changes) === 0) {
        this.connection.exec("ROLLBACK");
        return false;
      }
      this.connection
        .prepare(
          "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, 1) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + 1",
        )
        .run(userId, item);
      this.connection
        .prepare(
          "INSERT INTO orders (user_id, item, price, status, created_at) VALUES (?, ?, ?, 'paid', datetime('now'))",
        )
        .run(userId, item, price);
      this.connection.exec("COMMIT");
      return true;
    } catch (error) {
      this.connection.exec("ROLLBACK");
      throw error;
    }
  }

  inventoryAdd(userId: string, item: string, quantity: number): void {
    if (quantity <= 0) return;
    this.connection
      .prepare(
        "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, ?) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + excluded.quantity",
      )
      .run(userId, item, quantity);
  }

  inventoryRemove(userId: string, item: string, quantity: number): boolean {
    if (quantity <= 0) return false;
    const result = this.connection
      .prepare(
        "UPDATE inventory SET quantity = quantity - ? WHERE user_id = ? AND item = ? AND quantity >= ?",
      )
      .run(quantity, userId, item, quantity);
    return Number(result.changes) > 0;
  }

  inventoryCount(userId: string, item: string): number {
    const row = this.connection
      .prepare("SELECT quantity FROM inventory WHERE user_id = ? AND item = ?")
      .get(userId, item) as { quantity?: number } | undefined;
    return Number(row?.quantity ?? 0);
  }

  salesReport(): string {
    const row = this.connection
      .prepare(
        "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders",
      )
      .get() as { orders?: number; revenue?: number; paid?: number } | undefined;
    const orders = Number(row?.orders ?? 0);
    const revenue = Number(row?.revenue ?? 0);
    const paid = Number(row?.paid ?? 0);
    return `orders=${orders}, revenue=${this.formatNumber(revenue)}, paid=${paid}`;
  }

  adminSummary(): { orders: number; revenue: number; paid: number } {
    try {
      const row = this.connection
        .prepare(
          "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders",
        )
        .get() as { orders?: number; revenue?: number; paid?: number } | undefined;
      return {
        orders: Number(row?.orders ?? 0),
        revenue: Number(row?.revenue ?? 0),
        paid: Number(row?.paid ?? 0),
      };
    } catch {
      return { orders: 0, revenue: 0, paid: 0 };
    }
  }

  backupSnapshot(): Record<string, unknown> {
    const snapshot: Record<string, unknown> = {};
    try {
      const tables = this.connection
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
        )
        .all() as Array<{ name?: string }>;
      for (const table of tables) {
        if (!table.name) continue;
        const safeName = String(table.name).replaceAll('"', '""');
        snapshot[String(table.name)] = this.connection
          .prepare(`SELECT * FROM "${safeName}"`)
          .all() as unknown[];
      }
    } catch {
      return {};
    }
    return snapshot;
  }

  lastReceipt(userId: string): string {
    const row = this.connection
      .prepare("SELECT id, item, price FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1")
      .get(userId) as { id?: number; item?: string; price?: number } | undefined;
    if (!row) return "";
    return `Order #${Number(row.id ?? 0)}: ${row.item ?? ""} x1 = ${this.formatNumber(Number(row.price ?? 0))} coins`;
  }

  lastPaymentStatus(userId: string): string {
    const row = this.connection
      .prepare("SELECT status FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1")
      .get(userId) as { status?: string } | undefined;
    return row?.status ?? "none";
  }

  setPaymentStatus(userId: string, status: string): void {
    this.connection
      .prepare(
        "UPDATE orders SET status = ? WHERE id = (SELECT MAX(id) FROM orders WHERE user_id = ?)",
      )
      .run(status, userId);
  }
}

"##);
        out
    }

    fn runtime_code(&self) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Shared data types and transport contract for the generated bot.",
                "تایپ‌های داده مشترک و قرارداد ترابری برای ربات تولیدشده."
            )
        );
        out.push_str("export interface User {\n  id: number;\n  name: string;\n  username: string;\n  isAdmin: boolean;\n}\n\n");
        out.push_str("export interface Button {\n  text: string;\n  payload: string;\n}\n\n");
        out.push_str("export interface TableRow {\n  key: string;\n  value: string;\n}\n\n");
        out.push_str("export interface IncomingMessage {\n  id: string;\n  text: string;\n  sender: User;\n}\n\n");
        out.push_str(
            "export interface SendOptions {\n  buttons?: Button[];\n  replyTo?: string;\n}\n\n",
        );
        out.push_str("export interface Transport {\n");
        out.push_str("  sendMessage(text: string, options?: SendOptions): Promise<void>;\n");
        out.push_str("  sendMiniApp(text: string, url: string, button: string): Promise<void>;\n");
        out.push_str("  sendMedia(kind: string, url: string, caption: string): Promise<void>;\n");
        out.push_str("  sendKeyboard(text: string, buttons: string[]): Promise<void>;\n");
        out.push_str("  editMessage(messageId: string, text: string): Promise<void>;\n");
        out.push_str("  deleteMessage(messageId: string): Promise<void>;\n");
        out.push_str("  pinMessage(messageId: string): Promise<void>;\n");
        out.push_str("  sendToChannel(chatId: string, text: string): Promise<void>;\n");
        out.push_str("  warnUser(user: User, reason: string): Promise<void>;\n");
        out.push_str("  muteUser(user: User, minutes: number): Promise<void>;\n");
        out.push_str("  banUser(user: User, reason: string): Promise<void>;\n");
        out.push_str("  setRole(user: User, role: string): Promise<void>;\n");
        out.push_str("}\n");
        out
    }

    fn reachable_has(&self, block_type: &str) -> bool {
        self.ir.blocks.iter().any(|block| {
            block.block_type == block_type && self.reachable.contains(block.id.as_str())
        })
    }

    fn logic_type_names(&self) -> Vec<&'static str> {
        let mut names = vec!["IncomingMessage", "Transport", "User"];
        if self.reachable_has("send_buttons") {
            names.push("Button");
        }
        if self.reachable_has("table_row") {
            names.push("TableRow");
        }
        names.sort_unstable();
        names
    }

    fn main_type_names(&self) -> Vec<&'static str> {
        vec!["SendOptions", "Transport", "User"]
    }

    fn logic_code(&self, runtime_path: Option<&str>) -> String {
        let mut out = String::new();
        let db_enabled = database_enabled(self.ir);
        let external = has_external_blocks(self.ir);
        if let Some(path) = runtime_path {
            let names = self.logic_type_names().join(", ");
            let _ = writeln!(out, "import type {{ {names} }} from {}\n", js_string(path));
        }
        if db_enabled && self.options.output_mode == OutputMode::MultiFile {
            out.push_str("import { Database } from \"./database.js\";\n");
        }
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Bot logic generated from BotForge Studio IR. Edit it freely.",
                "منطق ربات تولیدشده از IR استودیو BotForge. آزادانه ویرایشش کن."
            )
        );
        out.push_str("export class Logic {\n");
        if db_enabled {
            out.push_str("  private database: Database;\n");
            out.push_str("  private lastPurchaseOk = false;\n");
        }
        let mini_app = has_mini_app_blocks(self.ir);
        if mini_app {
            out.push_str("  private miniAppScore = 0;\n");
        }
        if has_scene_blocks(self.ir) {
            out.push_str("  private sceneBackground = \"#fff8f2\";\n");
            out.push_str("  private sprites: Record<string, { x: number; y: number; width: number; height: number }> = {};\n");
            out.push_str("  private sceneScore = 0;\n");
        }
        if has_external_blocks(self.ir) {
            out.push_str("  private apiOk = false;\n");
            out.push_str("  private apiStatus = 0;\n");
            out.push_str("  private apiResponse = \"\";\n");
            out.push_str("  private apiError = \"\";\n");
            out.push_str("  private rssLatest = \"\";\n");
            out.push_str("  private lastExternalAt = 0;\n");
        }
        out.push_str("  variables: Record<string, number> = {};\n");
        out.push_str("  tables: Record<string, string> = {};\n");
        out.push_str("  private updatesCount = 0;\n");
        out.push_str("  private errorsCount = 0;\n");
        out.push_str("  private recentErrors: string[] = [];\n");
        out.push_str("  private knownUsers = new Map<number, User>();\n");
        if db_enabled {
            out.push_str("\n  constructor(databasePath?: string) {\n");
            out.push_str("    this.database = new Database(\n");
            out.push_str(
                "      databasePath ?? process.env[\"BOTFORGE_DB_PATH\"] ?? \"botforge.db\",\n",
            );
            out.push_str("    );\n");
            out.push_str("  }\n");
        }
        out.push_str("  private currentUser: User = { id: 0, name: \"\", username: \"\", isAdmin: false };\n");
        if external {
            out.push_str("  private aiCalls = 0;\n");
        }
        out.push_str("  private incoming: IncomingMessage = { id: \"\", text: \"\", sender: this.currentUser };\n");
        out.push_str("  private messageCounter = 0;\n");
        if has_error_blocks(self.ir) {
            out.push_str("  private lastError = \"\";\n");
        }
        if external {
            out.push_str(TS_EXTERNAL_HELPERS);
        }
        if mini_app {
            out.push_str(MINI_APP_VALIDATOR_TS);
        }
        out.push('\n');
        out.push_str("  async handleMessage(\n    text: string,\n    user: User,\n    transport: Transport,\n    options: { isButton?: boolean; miniAppData?: string } = {},\n  ): Promise<void> {\n");
        out.push_str("    const isButton = options.isButton === true;\n");
        out.push_str("    const isMiniApp = typeof options.miniAppData === \"string\";\n");
        if mini_app {
            out.push_str("    this.miniAppScore = isMiniApp ? Logic.validateMiniAppData(options.miniAppData ?? \"\") : 0;\n");
        }
        out.push_str("    this.messageCounter += 1;\n");
        if has_error_blocks(self.ir) {
            out.push_str("    this.lastError = \"\";\n");
        }
        out.push_str("    this.updatesCount += 1;\n");
        out.push_str("    if (user.id !== 0) {\n      this.knownUsers.set(user.id, { ...user });\n      if (this.knownUsers.size > 5000) {\n        const oldest = this.knownUsers.keys().next().value;\n        if (oldest !== undefined) this.knownUsers.delete(oldest);\n      }\n    }\n");
        out.push_str("    this.currentUser = user;\n");
        out.push_str("    this.incoming = {\n      id: `msg-${this.messageCounter}`,\n      text,\n      sender: user,\n    };\n");
        let uses_command = self
            .events
            .iter()
            .any(|event| event.block_type == "event_command");
        if uses_command {
            out.push_str("    const stripped = text.trim();\n");
            out.push_str("    const command = stripped.length > 0 ? (stripped.split(/\\s+/)[0] ?? \"\") : \"\";\n");
        }
        for event in &self.events {
            let next_call = event.next.as_deref().and_then(|next_id| {
                if self.reachable.contains(next_id) && self.by_id.contains_key(next_id) {
                    Some(format!("this.run_{}", self.name(next_id)))
                } else {
                    None
                }
            });
            match event.block_type.as_str() {
                "event_command" => {
                    let _ = writeln!(
                        out,
                        "    if (!isButton && !isMiniApp && command === {}) {{",
                        js_string(field_str(event, "command"))
                    );
                }
                "event_message" => {
                    out.push_str("    if (!isButton && !isMiniApp) {\n");
                }
                "event_mini_app" => {
                    out.push_str("    if (!isButton && isMiniApp) {\n");
                }
                "event_button" => {
                    let payload = field_str(event, "payload").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "    if (!isMiniApp && isButton && text.trim().toLowerCase() === {}) {{",
                        js_string(&payload)
                    );
                }
                "event_photo" => {
                    out.push_str(
                        "    if (!isButton && !isMiniApp && text.trim() === \"[photo]\") {\n",
                    );
                }
                "event_file" => {
                    out.push_str(
                        "    if (!isButton && !isMiniApp && text.trim() === \"[file]\") {\n",
                    );
                }
                "event_join" => {
                    out.push_str(
                        "    if (!isButton && !isMiniApp && text.trim() === \"[join]\") {\n",
                    );
                }
                "event_reaction" => {
                    let emoji = field_str(event, "emoji").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "    if (!isButton && !isMiniApp && text.trim().toLowerCase() === {}) {{",
                        js_string(&format!("[reaction] {emoji}"))
                    );
                }
                "event_poll" => {
                    out.push_str(
                        "    if (!isButton && !isMiniApp && text.trim() === \"[poll]\") {\n",
                    );
                }
                "event_schedule" => {
                    let every = field_str(event, "every").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "    if (!isButton && !isMiniApp && text.trim().toLowerCase() === {}) {{",
                        js_string(&format!("[schedule:{every}]"))
                    );
                }
                _ => {
                    out.push_str("    if (false) {\n");
                }
            }
            if let Some(call) = next_call {
                let _ = writeln!(out, "      await {call}(transport);");
            } else {
                out.push_str("      // No blocks below this event yet.\n");
            }
            out.push_str("    }\n");
        }
        out.push_str("  }\n\n");
        out.push_str("  recordError(message: string): void {\n");
        out.push_str("    this.errorsCount += 1;\n");
        out.push_str("    const clean = String(message ?? \"\").replace(/\\d{5,}:[A-Za-z0-9_-]{10,}/g, \"[redacted]\").slice(0, 240);\n");
        out.push_str("    if (clean.length > 0) {\n      this.recentErrors.push(clean);\n      if (this.recentErrors.length > 10) this.recentErrors.splice(0, this.recentErrors.length - 10);\n    }\n  }\n\n");
        out.push_str("  private adminRecipientList(segment: string): string[] {\n");
        out.push_str("    const ids = new Set<string>();\n");
        out.push_str("    const normalized = String(segment ?? \"\").trim().toLowerCase();\n");
        out.push_str("    const addKnown = (adminsOnly: boolean) => {\n      for (const user of this.knownUsers.values()) {\n        if (!adminsOnly || user.isAdmin) ids.add(String(user.id));\n      }\n    };\n");
        out.push_str("    const addSubscribers = (prefix: string) => {\n      for (const key of Object.keys(this.tables)) {\n        if (key.startsWith(prefix)) ids.add(key.slice(prefix.length));\n      }\n    };\n");
        out.push_str("    if (normalized === \"\" || normalized === \"all\") { addKnown(false); addSubscribers(\"subscriber:\"); }\n");
        out.push_str("    else if (normalized === \"users\") addKnown(false);\n");
        out.push_str("    else if (normalized === \"admins\") addKnown(true);\n");
        out.push_str(
            "    else if (normalized === \"subscribers\") addSubscribers(\"subscriber:\");\n",
        );
        out.push_str("    else if (normalized.startsWith(\"tag:\")) addSubscribers(`segment:${normalized.slice(4)}:`);\n");
        out.push_str("    return Array.from(ids).sort();\n  }\n\n");
        out.push_str("  adminRecipientTotal(segment: string): number { return this.adminRecipientList(segment).length; }\n\n");
        out.push_str("  adminRecipients(segment: string, offset = 0, limit = 25): string[] {\n");
        out.push_str("    const safeOffset = Math.max(0, Math.trunc(Number(offset) || 0));\n");
        out.push_str(
            "    const safeLimit = Math.min(100, Math.max(1, Math.trunc(Number(limit) || 25)));\n",
        );
        out.push_str("    return this.adminRecipientList(segment).slice(safeOffset, safeOffset + safeLimit);\n  }\n\n");
        out.push_str(
            r#"  private analyticsHash(value: string): string {
    let hashed = 2166136261;
    for (const byte of new TextEncoder().encode(String(value))) {
      hashed = Math.imul(hashed ^ byte, 16777619) >>> 0;
    }
    return hashed.toString(16).padStart(8, "0");
  }

  private analyticsDay(): number {
    return Math.floor(Date.now() / 86_400_000);
  }

  private analyticsSummary(): {
    dau: number;
    events: Record<string, number>;
    funnel: Array<{ order: number; step: string; count: number }>;
    errorRate: number;
  } {
    const day = this.analyticsDay();
    const prefix = `analytics:dau:${day}:`;
    const dau = Object.keys(this.tables).filter((key) => key.startsWith(prefix)).length;
    const events: Record<string, number> = {};
    const funnel: Array<{ order: number; step: string; count: number }> = [];
    for (const [key, value] of Object.entries(this.tables)) {
      if (key.startsWith("analytics:event:")) {
        const parsed = Number(value);
        events[key.slice("analytics:event:".length)] = Number.isFinite(parsed) ? parsed : 0;
      } else if (key.startsWith("analytics:funnel:")) {
        const rest = key.slice("analytics:funnel:".length);
        const separator = rest.indexOf(":");
        if (separator > 0) {
          const order = Number(rest.slice(0, separator));
          const parsed = Number(value);
          funnel.push({
            order: Number.isFinite(order) ? order : 0,
            step: rest.slice(separator + 1),
            count: Number.isFinite(parsed) ? parsed : 0,
          });
        }
      }
    }
    funnel.sort((a, b) => a.order - b.order || a.step.localeCompare(b.step));
    const errorRate =
      this.updatesCount > 0
        ? Math.round((this.errorsCount / this.updatesCount) * 10_000) / 100
        : 0;
    return { dau, events, funnel, errorRate };
  }

"#,
        );
        out.push_str("  adminStatsJson(): string {\n");
        if db_enabled {
            out.push_str("    const summary = this.database.adminSummary();\n");
        } else {
            out.push_str("    const summary = { orders: 0, revenue: 0, paid: 0 };\n");
        }
        out.push_str("    return JSON.stringify({\n");
        out.push_str("      updates: this.updatesCount,\n      errors: this.errorsCount,\n      users: this.knownUsers.size,\n      subscribers: Object.keys(this.tables).filter((key) => key.startsWith(\"subscriber:\")).length,\n");
        out.push_str("      orders: summary.orders,\n      revenue: summary.revenue,\n      paid: summary.paid,\n      lastErrors: this.recentErrors.slice(-5),\n      analytics: this.analyticsSummary(),\n    });\n  }\n\n");
        out.push_str("  adminBackupJson(): string {\n");
        let _ = writeln!(out, "    return JSON.stringify({{\n      project: {},\n      variables: this.variables,\n      tables: this.tables,\n      users: Array.from(this.knownUsers.values()),\n      recentErrors: this.recentErrors,\n      database: {},\n    }});\n  }}\n\n", js_string(&self.ir.name), if db_enabled { "this.database.backupSnapshot()" } else { "null" });
        out.push_str(r#"  restoreBackupJson(raw: string): boolean {
    if (typeof raw !== "string" || raw.length > 2_000_000) return false;
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return false;
    }
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) return false;
    const record = payload as Record<string, unknown>;
    const variables = record["variables"];
    const tables = record["tables"];
    if (variables === null || typeof variables !== "object" || Array.isArray(variables)) return false;
    if (tables === null || typeof tables !== "object" || Array.isArray(tables)) return false;
    const nextVariables: Record<string, number> = {};
    for (const [key, value] of Object.entries(variables as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        nextVariables[key.slice(0, 80)] = value;
      }
    }
    const nextTables: Record<string, string> = {};
    for (const [key, value] of Object.entries(tables as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        nextTables[key.slice(0, 120)] = String(value);
      }
    }
    this.variables = nextVariables;
    this.tables = nextTables;
    return true;
  }

"#);

        for block in &self.ir.blocks {
            if !self.reachable.contains(block.id.as_str()) {
                continue;
            }
            let Some(spec) = block_spec(&block.block_type) else {
                continue;
            };
            if spec.is_event {
                continue;
            }
            if let Some(output) = spec.output {
                self.write_value_method(block, output, &mut out);
            } else {
                self.write_run_method(block, &mut out);
            }
        }
        out.push_str("}\n");
        out
    }

    fn write_value_method(&self, block: &IrBlock, output: SocketType, out: &mut String) {
        let _ = writeln!(
            out,
            "  private value_{}(): {} {{",
            self.name(&block.id),
            ts_type(output)
        );
        match block.block_type.as_str() {
            "received_message" => {
                out.push_str("    return this.incoming;\n");
            }
            "message_text" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "    const message = {message};");
                out.push_str("    return message.text;\n");
            }
            "text_literal" => {
                let _ = writeln!(out, "    return {};", js_string(field_str(block, "value")));
            }
            "number_literal" => {
                let _ = writeln!(
                    out,
                    "    return {};",
                    format_number(field_number(block, "value"))
                );
            }
            "boolean_literal" => {
                let value = if field_str(block, "value") == "true" {
                    "true"
                } else {
                    "false"
                };
                let _ = writeln!(out, "    return {value};");
            }
            "text_join" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "    return String({first}) + String({second});");
            }
            "math_add" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let _ = writeln!(out, "    return ({first}) + ({second});");
            }
            "logic_compare_number" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let operator = match field_str(block, "operator") {
                    ">" => ">",
                    "<" => "<",
                    _ => "===",
                };
                let _ = writeln!(out, "    return ({first}) {operator} ({second});");
            }
            "logic_not" => {
                let value = self.value_call_or(block, "value", SocketType::Boolean);
                let _ = writeln!(out, "    return !({value});");
            }
            "number_get" => {
                let _ = writeln!(
                    out,
                    "    return this.variables[{}] ?? 0;",
                    js_string(field_str(block, "name"))
                );
            }
            "memory_recall" => {
                let key = field_str(block, "key").trim().to_lowercase();
                let fallback = field_str(block, "fallback");
                let _ = writeln!(
                    out,
                    "    return this.tables[\"memory:\" + String(this.currentUser.id) + \":\" + {}] ?? {};",
                    js_string(&key),
                    js_string(fallback)
                );
            }
            "list_create" => {
                let first = self.value_call_or(block, "first", SocketType::Text);
                let second = self.value_call_or(block, "second", SocketType::Text);
                let _ = writeln!(out, "    return [{first}, {second}];");
            }
            "list_length" => {
                let list = self.value_call_or(block, "list", SocketType::List);
                let _ = writeln!(out, "    return ({list}).length;");
            }
            "user_sender" => {
                out.push_str("    return this.currentUser;\n");
            }
            "user_name" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "    return ({user}).name;");
            }
            "user_is_admin" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "    return ({user}).isAdmin;");
            }
            "table_row" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "    return {{ key: {key}, value: {value} }};");
            }
            "text_contains" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let fragment = self.value_call_or(block, "fragment", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    return String({text}).toLowerCase().includes(String({fragment}).toLowerCase());"
                );
            }
            "user_id" => {
                out.push_str("    return String(this.currentUser.id);\n");
            }
            "content_stats" => {
                out.push_str("    const keys = Object.keys(this.tables);\n");
                out.push_str(
                    "    const queued = keys.filter((key) => key.startsWith(\"queue:\")).length;\n",
                );
                out.push_str("    const scheduled = keys.filter((key) => key.startsWith(\"schedule:\")).length;\n");
                out.push_str("    const subscribers = keys.filter((key) => key.startsWith(\"subscriber:\")).length;\n");
                out.push_str("    return `queued=${queued}, scheduled=${scheduled}, subscribers=${subscribers}`;\n");
            }
            "regex_matches" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let pattern = self.value_call_or(block, "pattern", SocketType::Text);
                let _ = writeln!(out, "    const regexText = String({text});");
                let _ = writeln!(out, "    const regexPattern = String({pattern});");
                out.push_str("    try {\n      return new RegExp(regexPattern).test(regexText);\n    } catch {\n      return false;\n    }\n");
            }
            "text_sanitize" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let mode = field_str(block, "mode");
                let _ = writeln!(out, "    const sanitizeText = String({text});");
                let _ = writeln!(out, "    const sanitizeMode: string = {};", js_string(mode));
                out.push_str("    switch (sanitizeMode) {\n      case \"lower\":\n        return sanitizeText.toLowerCase();\n      case \"upper\":\n        return sanitizeText.toUpperCase();\n      case \"digits\":\n        return sanitizeText.replace(/[^0-9]/g, \"\");\n      case \"alnum\":\n        return sanitizeText.replace(/[^A-Za-z0-9]/g, \"\");\n      case \"strip_html\":\n        return sanitizeText.replace(/<[^>]*>/g, \"\").trim();\n      default:\n        return sanitizeText.trim();\n    }\n");
            }
            "text_mask" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let mode = field_str(block, "mode");
                let _ = writeln!(out, "    const maskText = String({text});");
                let _ = writeln!(out, "    const maskMode = {};", js_string(mode));
                out.push_str("    if (maskMode === \"email\") {\n      const trimmed = maskText.trim();\n      const at = trimmed.indexOf(\"@\");\n      return at > 0 ? `${trimmed.slice(0, 1)}***${trimmed.slice(at)}` : `${trimmed.slice(0, 1)}***`;\n    }\n");
                out.push_str("    const digits = maskText.replace(/[^0-9]/g, \"\");\n");
                out.push_str("    if (maskMode === \"phone\") {\n      if (digits.length <= 2) return digits.length > 0 ? \"*\".repeat(digits.length) : \"***\";\n      return `${\"*\".repeat(digits.length - 2)}${digits.slice(-2)}`;\n    }\n");
                out.push_str("    if (digits.length === 0) return \"****\";\n    const visible = digits.length > 4 ? digits.slice(-4) : digits.slice(-1);\n    return `${\"*\".repeat(Math.max(0, digits.length - visible.length))}${visible}`;\n");
            }
            "analytics_count" => {
                let event = self.value_call_or(block, "event", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    const analyticsEvent = String({event}).trim().slice(0, 80) || \"event\";"
                );
                out.push_str("    const analyticsParsed = Number(this.tables[`analytics:event:${analyticsEvent}`] ?? \"0\");\n    return Number.isFinite(analyticsParsed) ? analyticsParsed : 0;\n");
            }
            "analytics_dau" => {
                out.push_str("    const dauPrefix = `analytics:dau:${this.analyticsDay()}:`;\n    return Object.keys(this.tables).filter((key) => key.startsWith(dauPrefix)).length;\n");
            }
            "analytics_error_rate" => {
                out.push_str("    return this.updatesCount > 0 ? Math.round((this.errorsCount / this.updatesCount) * 10_000) / 100 : 0;\n");
            }
            "db_get" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "    return this.database.get({key});");
            }
            "db_count" => {
                out.push_str("    return this.database.count();\n");
            }
            "db_sort" => {
                let direction = field_str(block, "direction");
                let _ = writeln!(
                    out,
                    "    return this.database.sort({});",
                    js_string(direction)
                );
            }
            "db_rank" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "    return this.database.rank({key});");
            }
            "text_equals" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "    return String({first}) === String({second});");
            }
            "number_to_text" => {
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "    return String({number});");
            }
            "game_coins" => {
                out.push_str("    return this.database.coins(String(this.currentUser.id));\n");
            }
            "game_xp" => {
                out.push_str("    return this.database.xp(String(this.currentUser.id));\n");
            }
            "game_level" => {
                out.push_str("    return this.database.level(String(this.currentUser.id));\n");
            }
            "game_lives" => {
                out.push_str("    return this.database.lives(String(this.currentUser.id));\n");
            }
            "shop_purchase_ok" => {
                out.push_str("    return this.lastPurchaseOk;\n");
            }
            "shop_inventory_count" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    return this.database.inventoryCount(String(this.currentUser.id), {item});"
                );
            }
            "shop_sales_report" => {
                out.push_str("    return this.database.salesReport();\n");
            }
            "shop_receipt" => {
                out.push_str(
                    "    return this.database.lastReceipt(String(this.currentUser.id));\n",
                );
            }
            "shop_payment_status" => {
                out.push_str(
                    "    return this.database.lastPaymentStatus(String(this.currentUser.id));\n",
                );
            }
            "api_response" => {
                out.push_str("    return this.apiResponse;\n");
            }
            "api_ok" => {
                out.push_str("    return this.apiOk;\n");
            }
            "api_status" => {
                out.push_str("    return this.apiStatus;\n");
            }
            "api_error" => {
                out.push_str("    return this.apiError;\n");
            }
            "rss_latest" => {
                out.push_str("    return this.rssLatest;\n");
            }
            "json_get" => {
                let json = self.value_call_or(block, "json", SocketType::Text);
                let path = self.value_call_or(block, "path", SocketType::Text);
                let _ = writeln!(out, "    const jsonText = {json};");
                let _ = writeln!(out, "    const jsonPath = String({path});");
                out.push_str("    try {\n      let current: unknown = JSON.parse(jsonText);\n");
                out.push_str("      for (const part of jsonPath.split(\".\").filter((item) => item.length > 0)) {\n");
                out.push_str("        if (Array.isArray(current)) {\n          const index = Number(part);\n          current = Number.isInteger(index) ? current[index] : undefined;\n");
                out.push_str("        } else if (current !== null && typeof current === \"object\") {\n          current = (current as Record<string, unknown>)[part];\n");
                out.push_str("        } else {\n          current = undefined;\n        }\n");
                out.push_str("        if (current === undefined || current === null) {\n          break;\n        }\n      }\n");
                out.push_str("      if (current === undefined || current === null) {\n        return \"\";\n      }\n");
                out.push_str("      return typeof current === \"string\" ? current : JSON.stringify(current);\n");
                out.push_str("    } catch {\n      return \"\";\n    }\n");
            }
            "json_make" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    return JSON.stringify({{ [String({key})]: String({value}) }});"
                );
            }
            "sprite_touching" => {
                let first = js_string(field_str(block, "first"));
                let second = js_string(field_str(block, "second"));
                let _ = writeln!(out, "    const first = this.sprites[{first}];");
                let _ = writeln!(out, "    const second = this.sprites[{second}];");
                out.push_str("    return Boolean(first && second && first.x < second.x + second.width && first.x + first.width > second.x && first.y < second.y + second.height && first.y + first.height > second.y);\n");
            }
            "sprite_position" => {
                let name = js_string(field_str(block, "name"));
                let axis = if field_str(block, "axis") == "y" {
                    "y"
                } else {
                    "x"
                };
                let _ = writeln!(out, "    return this.sprites[{name}]?.{axis} ?? 0;");
            }
            "scene_score" => {
                out.push_str("    return this.sceneScore;\n");
            }
            "mini_app_score" => {
                out.push_str("    return this.miniAppScore;\n");
            }
            _ => {
                out.push_str("    throw new Error(\"Unsupported block\");\n");
            }
        }
        out.push_str("  }\n\n");
    }

    fn write_statement_body(&self, block: &IrBlock, name: &str, out: &mut String, indent: &str) {
        if let Some(body_id) = block.statements.get(name) {
            if self.reachable.contains(body_id.as_str())
                && self.by_id.contains_key(body_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}await this.run_{}(transport);",
                    self.name(body_id)
                );
            } else {
                let _ = writeln!(out, "{indent}// No blocks inside this stack yet.");
            }
        } else {
            let _ = writeln!(out, "{indent}// No blocks inside this stack yet.");
        }
    }

    fn write_run_method(&self, block: &IrBlock, out: &mut String) {
        let _ = writeln!(
            out,
            "  private async run_{}(transport: Transport): Promise<void> {{",
            self.name(&block.id)
        );
        out.push_str("    void transport;\n");
        match block.block_type.as_str() {
            "send_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "    await transport.sendMessage({text});");
                self.tail(block, out, "    ");
            }
            "send_mini_app" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let url = self.value_call_or(block, "url", SocketType::Text);
                let button = field_str(block, "button").trim();
                let button = if button.is_empty() {
                    "Open mini app"
                } else {
                    button
                };
                let _ = writeln!(out, "    const miniAppText = {text};");
                let _ = writeln!(out, "    const miniAppUrl = String({url});");
                out.push_str(
                    r#"    if (!/^https:\/\/[^\s]{1,2040}$/i.test(miniAppUrl)) {
"#,
                );
                out.push_str("      console.error(\"Mini app URL must be a public HTTPS address; message skipped.\");\n");
                out.push_str("    } else {\n");
                let _ = writeln!(
                    out,
                    "      await transport.sendMiniApp(miniAppText, miniAppUrl, {});",
                    js_string(button)
                );
                out.push_str("    }\n");
                self.tail(block, out, "    ");
            }
            "send_buttons" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("    const buttons: Button[] = [\n");
                for field in ["button1", "button2"] {
                    let label = field_str(block, field).trim();
                    if !label.is_empty() {
                        let escaped = js_string(label);
                        let _ = writeln!(out, "      {{ text: {escaped}, payload: {escaped} }},");
                    }
                }
                out.push_str("    ];\n");
                let _ = writeln!(
                    out,
                    "    await transport.sendMessage({text}, {{ buttons }});"
                );
                self.tail(block, out, "    ");
            }
            "reply_to_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "    const message = {message};");
                let _ = writeln!(
                    out,
                    "    await transport.sendMessage({text}, {{ replyTo: message.id }});"
                );
                self.tail(block, out, "    ");
            }
            "logic_if" => {
                let condition = self.value_call_or(block, "condition", SocketType::Boolean);
                let _ = writeln!(out, "    if ({condition}) {{");
                if let Some(body_id) = block.statements.get("do") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "      await this.run_{}(transport);",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("      // No blocks inside this If yet.\n");
                    }
                } else {
                    out.push_str("      // No blocks inside this If yet.\n");
                }
                out.push_str("    }\n");
                self.tail(block, out, "    ");
            }
            "try_catch" => {
                out.push_str("    try {\n");
                self.write_statement_body(block, "try", out, "      ");
                out.push_str("    } catch (error) {\n      this.lastError = error instanceof Error ? error.message : String(error);\n");
                self.write_statement_body(block, "catch", out, "      ");
                out.push_str("    }\n");
                self.tail(block, out, "    ");
            }
            "retry_backoff" => {
                let attempts = (field_number(block, "attempts").round() as i64).clamp(1, 5);
                let base_ms = field_number(block, "base_ms").clamp(0.0, 5000.0);
                out.push_str("    let lastRetryError: unknown = null;\n");
                let _ = writeln!(
                    out,
                    "    for (let attempt = 0; attempt < {attempts}; attempt += 1) {{"
                );
                out.push_str("      this.lastError = \"\";\n      try {\n");
                self.write_statement_body(block, "do", out, "        ");
                out.push_str("        lastRetryError = null;\n        break;\n      } catch (error) {\n        lastRetryError = error;\n");
                if attempts > 1 && base_ms > 0.0 {
                    let _ = writeln!(
                        out,
                        "        if (attempt < {}) {{\n          await new Promise((resolve) => setTimeout(resolve, {} * (2 ** attempt)));\n        }}",
                        attempts - 1,
                        format_number(base_ms)
                    );
                }
                out.push_str("      }\n    }\n");
                out.push_str("    if (lastRetryError !== null) {\n      this.lastError = lastRetryError instanceof Error ? lastRetryError.message : String(lastRetryError);\n      throw lastRetryError;\n    }\n");
                self.tail(block, out, "    ");
            }
            "fallback_reply" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("    if (this.lastError.length > 0) {\n");
                let _ = writeln!(out, "      await transport.sendMessage({text});");
                out.push_str("      this.lastError = \"\";\n    }\n");
                self.tail(block, out, "    ");
            }
            "dead_letter" => {
                let payload = self.value_call_or(block, "payload", SocketType::Text);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "    const deadPayload = {payload};");
                let _ = writeln!(out, "    const deadReason = {reason};");
                out.push_str("    const deadCount = Object.keys(this.tables).filter((key) => key.startsWith(\"dead_letter:\")).length;\n");
                out.push_str("    this.tables[`dead_letter:${deadCount + 1}`] = `${deadPayload}|${deadReason}`;\n");
                self.tail(block, out, "    ");
            }
            "delay_ms" => {
                let ms = field_number(block, "ms").clamp(0.0, 60000.0);
                let _ = writeln!(
                    out,
                    "    await new Promise((resolve) => setTimeout(resolve, {}));",
                    format_number(ms)
                );
                self.tail(block, out, "    ");
            }
            "schedule_reminder" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let when = field_str(block, "when").trim().to_string();
                let delay_ms: i64 = match when.as_str() {
                    "minute" => 60_000,
                    "day" => 86_400_000,
                    _ => 3_600_000,
                };
                let _ = writeln!(out, "    const reminderText = {text};");
                out.push_str("    const reminderCount = Object.keys(this.tables).filter((key) => key.startsWith(\"reminder:\")).length;\n");
                let _ = writeln!(out, "    const reminderDue = Date.now() + {delay_ms};");
                out.push_str("    this.tables[`reminder:${reminderCount + 1}`] = `${reminderDue}|${reminderText}`;\n");
                self.tail(block, out, "    ");
            }
            "webapp_data_save" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "    const webappKey = {key};");
                let _ = writeln!(out, "    const webappValue = {value};");
                out.push_str("    if (webappKey !== undefined && webappKey !== null) this.tables[String(webappKey)] = String(webappValue ?? \"\");\n");
                self.tail(block, out, "    ");
            }
            "schedule_job" => {
                let payload = self.value_call_or(block, "payload", SocketType::Text);
                let delay_ms = field_number(block, "delay_ms").clamp(0.0, 3600000.0);
                let _ = writeln!(out, "    const jobPayload = {payload};");
                out.push_str("    const jobCount = Object.keys(this.tables).filter((key) => key.startsWith(\"job:\")).length;\n");
                let _ = writeln!(
                    out,
                    "    const jobDue = Date.now() + {};",
                    format_number(delay_ms)
                );
                out.push_str(
                    "    this.tables[`job:${jobCount + 1}`] = `${jobDue}|${jobPayload}`;\n",
                );
                self.tail(block, out, "    ");
            }
            "rate_limit" => {
                let key = field_str(block, "key").trim();
                let key = if key.is_empty() { "default" } else { key };
                let limit = (field_number(block, "limit").round() as i64).max(1);
                let window_ms = field_number(block, "window_ms").clamp(0.0, 600000.0);
                let _ = writeln!(
                    out,
                    "    const rateKey = {};",
                    js_string(&format!("rate:{key}"))
                );
                out.push_str("    const rateNow = Date.now();\n    const rateParts = (this.tables[rateKey] ?? \"\").split(\":\");\n");
                out.push_str("    let rateCount = Number(rateParts[0] ?? \"0\");\n    let rateSince = Number(rateParts[1] ?? \"0\");\n");
                out.push_str("    if (!Number.isFinite(rateCount) || !Number.isFinite(rateSince) || rateNow - rateSince >= ");
                out.push_str(&format!("{:.3}", window_ms));
                out.push_str(") {\n      rateCount = 0;\n      rateSince = rateNow;\n    }\n");
                let _ = writeln!(out, "    if (rateCount < {limit}) {{");
                out.push_str("      this.tables[rateKey] = `${rateCount + 1}:${rateSince}`;\n");
                self.write_statement_body(block, "do", out, "      ");
                out.push_str("    }\n");
                self.tail(block, out, "    ");
            }
            "debounce" => {
                let key = field_str(block, "key").trim();
                let key = if key.is_empty() { "default" } else { key };
                let window_ms = field_number(block, "window_ms").clamp(0.0, 600000.0);
                let _ = writeln!(
                    out,
                    "    const debounceKey = {};",
                    js_string(&format!("debounce:{key}"))
                );
                out.push_str("    const debounceNow = Date.now();\n    const debounceLast = Number(this.tables[debounceKey] ?? \"\");\n");
                let _ = writeln!(out, "    if (!Number.isFinite(debounceLast) || debounceNow - debounceLast >= {:.3}) {{", window_ms);
                out.push_str("      this.tables[debounceKey] = String(debounceNow);\n");
                self.write_statement_body(block, "do", out, "      ");
                out.push_str("    }\n");
                self.tail(block, out, "    ");
            }
            "per_user_lock" => {
                let name = field_str(block, "name").trim();
                let name = if name.is_empty() { "default" } else { name };
                let _ = writeln!(
                    out,
                    "    const lockKey = {} + String(this.currentUser.id);",
                    js_string(&format!("lock:{name}:"))
                );
                out.push_str("    if (!(lockKey in this.tables)) {\n      this.tables[lockKey] = \"1\";\n      try {\n");
                self.write_statement_body(block, "do", out, "        ");
                out.push_str(
                    "      } finally {\n        delete this.tables[lockKey];\n      }\n    }\n",
                );
                self.tail(block, out, "    ");
            }
            "assert_condition" => {
                let condition = self.value_call_or(block, "condition", SocketType::Boolean);
                let label = field_str(block, "label");
                let label = if label.trim().is_empty() {
                    "assertion"
                } else {
                    label
                };
                let message = format!("{label} failed");
                let _ = writeln!(out, "    if (!({condition})) {{");
                let _ = writeln!(out, "      const assertMessage = {};", js_string(&message));
                out.push_str("      this.lastError = assertMessage;\n      throw new Error(assertMessage);\n    }\n");
                self.tail(block, out, "    ");
            }
            "analytics_track" => {
                let event = self.value_call_or(block, "event", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    const analyticsEvent = String({event}).trim().slice(0, 80) || \"event\";"
                );
                out.push_str("    const analyticsKey = `analytics:event:${analyticsEvent}`;\n    const analyticsCurrent = Number(this.tables[analyticsKey] ?? \"0\");\n    this.tables[analyticsKey] = String(Math.max(0, Math.trunc(Number.isFinite(analyticsCurrent) ? analyticsCurrent : 0)) + 1);\n    this.tables[`analytics:dau:${this.analyticsDay()}:${this.analyticsHash(String(this.currentUser.id))}`] = \"1\";\n");
                self.tail(block, out, "    ");
            }
            "analytics_funnel" => {
                let step = self.value_call_or(block, "step", SocketType::Text);
                let order = (field_number(block, "order").round() as i64).clamp(1, 50);
                let _ = writeln!(
                    out,
                    "    const funnelStep = String({step}).trim().slice(0, 80) || \"step\";"
                );
                let _ = writeln!(
                    out,
                    "    const funnelKey = `analytics:funnel:{order:02}:${{funnelStep}}`;"
                );
                out.push_str("    const funnelCurrent = Number(this.tables[funnelKey] ?? \"0\");\n    this.tables[funnelKey] = String(Math.max(0, Math.trunc(Number.isFinite(funnelCurrent) ? funnelCurrent : 0)) + 1);\n");
                self.tail(block, out, "    ");
            }
            "number_set" => {
                let value = self.value_call_or(block, "value", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.variables[{}] = {value};",
                    js_string(field_str(block, "name"))
                );
                self.tail(block, out, "    ");
            }
            "table_save" => {
                let row = self.value_call_or(block, "row", SocketType::Table);
                let _ = writeln!(out, "    const row = {row};");
                out.push_str("    this.tables[row.key] = row.value;\n");
                self.tail(block, out, "    ");
            }
            "send_media" => {
                let kind = field_str(block, "kind");
                let url = self.value_call_or(block, "url", SocketType::Text);
                let caption = self.value_call_or(block, "caption", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await transport.sendMedia({}, {url}, {caption});",
                    js_string(kind)
                );
                self.tail(block, out, "    ");
            }
            "send_reply_keyboard" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("    const keyboardButtons: string[] = [];\n");
                for field in ["button1", "button2", "button3"] {
                    let label = field_str(block, field).trim();
                    if !label.is_empty() {
                        let _ = writeln!(out, "    keyboardButtons.push({});", js_string(label));
                    }
                }
                let _ = writeln!(
                    out,
                    "    await transport.sendKeyboard({text}, keyboardButtons);"
                );
                self.tail(block, out, "    ");
            }
            "edit_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "    const message = {message};");
                writeln!(out, "    await transport.editMessage(message.id, {text});").unwrap();
                self.tail(block, out, "    ");
            }
            "delete_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "    const message = {message};");
                out.push_str("    await transport.deleteMessage(message.id);\n");
                self.tail(block, out, "    ");
            }
            "pin_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "    const message = {message};");
                out.push_str("    await transport.pinMessage(message.id);\n");
                self.tail(block, out, "    ");
            }
            "send_channel_post" => {
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "    await transport.sendToChannel({channel}, {text});");
                self.tail(block, out, "    ");
            }
            "subscribe_user" => {
                out.push_str("    this.tables[`subscriber:${this.currentUser.id}`] = this.currentUser.name;\n");
                self.tail(block, out, "    ");
            }
            "broadcast_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "    const broadcastText = {text};");
                out.push_str("    const recipients = Object.keys(this.tables).filter((key) => key.startsWith(\"subscriber:\")).sort();\n");
                out.push_str("    for (const key of recipients) {\n");
                out.push_str("      await transport.sendToChannel(key.slice(\"subscriber:\".length), broadcastText);\n");
                out.push_str("    }\n");
                self.tail(block, out, "    ");
            }
            "queue_post" => {
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "    const queueChannel = {channel};");
                let _ = writeln!(out, "    const queueText = {text};");
                out.push_str("    let queueIndex = 1;\n");
                out.push_str("    while (`queue:${queueIndex}` in this.tables) {\n");
                out.push_str("      queueIndex += 1;\n");
                out.push_str("    }\n");
                out.push_str(
                    "    this.tables[`queue:${queueIndex}`] = `${queueChannel}\\n${queueText}`;\n",
                );
                self.tail(block, out, "    ");
            }
            "approve_post" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "    const postKey = {key};");
                out.push_str("    const postValue = this.tables[postKey];\n");
                out.push_str("    if (postValue !== undefined) {\n");
                out.push_str("      delete this.tables[postKey];\n");
                out.push_str("      const newline = postValue.indexOf(\"\\n\");\n");
                out.push_str("      const postChannel = newline >= 0 ? postValue.slice(0, newline) : postValue;\n");
                out.push_str(
                    "      const postText = newline >= 0 ? postValue.slice(newline + 1) : \"\";\n",
                );
                out.push_str("      await transport.sendToChannel(postChannel, postText);\n");
                out.push_str("    }\n");
                self.tail(block, out, "    ");
            }
            "schedule_post" => {
                let when = field_str(block, "when");
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    this.tables[{}] = `${{{channel}}}\\n{{{text}}}`;",
                    js_string(&format!("schedule:{when}"))
                );
                self.tail(block, out, "    ");
            }
            "warn_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "    await transport.warnUser({user}, {reason});");
                self.tail(block, out, "    ");
            }
            "mute_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let minutes = self.value_call_or(block, "minutes", SocketType::Number);
                let _ = writeln!(out, "    await transport.muteUser({user}, {minutes});");
                self.tail(block, out, "    ");
            }
            "ban_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "    await transport.banUser({user}, {reason});");
                self.tail(block, out, "    ");
            }
            "set_role" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let role = field_str(block, "role");
                let _ = writeln!(
                    out,
                    "    await transport.setRole({user}, {});",
                    js_string(role)
                );
                self.tail(block, out, "    ");
            }
            "db_set" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "    this.database.set({key}, {value}, {number});");
                self.tail(block, out, "    ");
            }
            "db_update" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "    this.database.update({key}, {value}, {number});");
                self.tail(block, out, "    ");
            }
            "db_delete" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "    this.database.delete({key});");
                self.tail(block, out, "    ");
            }
            "db_clear" => {
                out.push_str("    this.database.clear();\n");
                self.tail(block, out, "    ");
            }
            "game_set_lives" => {
                let lives = self.value_call_or(block, "lives", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.database.setLives(String(this.currentUser.id), {lives});"
                );
                self.tail(block, out, "    ");
            }
            "game_add_xp" => {
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.database.addXp(String(this.currentUser.id), {amount});"
                );
                self.tail(block, out, "    ");
            }
            "game_reward_once" => {
                let claim = field_str(block, "claim");
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.database.rewardOnce(String(this.currentUser.id), {}, {amount});",
                    js_string(claim)
                );
                self.tail(block, out, "    ");
            }
            "game_daily_reward" => {
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.database.dailyReward(String(this.currentUser.id), {amount});"
                );
                self.tail(block, out, "    ");
            }
            "shop_buy" => {
                let item = field_str(block, "item");
                let price = self.value_call_or(block, "price", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.lastPurchaseOk = this.database.buy(String(this.currentUser.id), {}, {price});",
                    js_string(item)
                );
                self.tail(block, out, "    ");
            }
            "shop_inventory_add" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let quantity = self.value_call_or(block, "quantity", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.database.inventoryAdd(String(this.currentUser.id), {item}, {quantity});"
                );
                self.tail(block, out, "    ");
            }
            "shop_inventory_remove" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let quantity = self.value_call_or(block, "quantity", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.database.inventoryRemove(String(this.currentUser.id), {item}, {quantity});"
                );
                self.tail(block, out, "    ");
            }
            "shop_set_payment_status" => {
                let status = field_str(block, "status");
                let _ = writeln!(
                    out,
                    "    this.database.setPaymentStatus(String(this.currentUser.id), {});",
                    js_string(status)
                );
                self.tail(block, out, "    ");
            }
            "http_get" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let _ = writeln!(out, "    await this.apiCall(\"GET\", {url});");
                self.tail(block, out, "    ");
            }
            "http_post" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(out, "    await this.apiCall(\"POST\", {url}, {body});");
                self.tail(block, out, "    ");
            }
            "http_request_advanced" => {
                let method = field_str(block, "method");
                let headers = field_str(block, "headers");
                let auth_env = field_str(block, "auth_env");
                let url = self.value_call_or(block, "url", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.apiCall({}, {url}, {body}, {}, {});",
                    js_string(method),
                    js_string(headers),
                    js_string(auth_env)
                );
                self.tail(block, out, "    ");
            }
            "ai_chat" => {
                let model = field_str(block, "model");
                let prompt = self.value_call_or(block, "prompt", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.aiCall(\"chat\", {prompt}, {});",
                    js_string(model)
                );
                self.tail(block, out, "    ");
            }
            "ai_summarize" => {
                let model = field_str(block, "model");
                let max_words = format_number(field_number(block, "max_words"));
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.aiCall(\"summarize\", {text}, {}, {});",
                    js_string(model),
                    js_string(&max_words)
                );
                self.tail(block, out, "    ");
            }
            "ai_translate" => {
                let model = field_str(block, "model");
                let language = field_str(block, "language");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.aiCall(\"translate\", {text}, {}, {});",
                    js_string(model),
                    js_string(language)
                );
                self.tail(block, out, "    ");
            }
            "ai_classify" => {
                let model = field_str(block, "model");
                let labels = field_str(block, "labels");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.aiCall(\"classify\", {text}, {}, {});",
                    js_string(model),
                    js_string(labels)
                );
                self.tail(block, out, "    ");
            }
            "ai_rag_answer" => {
                let model = field_str(block, "model");
                let max_chunks = format_number(field_number(block, "max_chunks"));
                let question = self.value_call_or(block, "question", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.aiRagAnswer({question}, {}, {});",
                    js_string(&max_chunks),
                    js_string(model)
                );
                self.tail(block, out, "    ");
            }
            "ai_moderate" => {
                let words = field_str(block, "blocked_words");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.aiModerate({text}, {});",
                    js_string(words)
                );
                self.tail(block, out, "    ");
            }
            "ai_intent" => {
                let intents = field_str(block, "intents");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "    await this.aiIntent({text}, {});",
                    js_string(intents)
                );
                self.tail(block, out, "    ");
            }
            "memory_save" => {
                let key = field_str(block, "key");
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "    this.memorySave({}, {value});", js_string(key));
                self.tail(block, out, "    ");
            }
            "rss_fetch" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let _ = writeln!(out, "    await this.rssFetch({url});");
                self.tail(block, out, "    ");
            }
            "send_email" => {
                let to = self.value_call_or(block, "to", SocketType::Text);
                let subject = self.value_call_or(block, "subject", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(out, "    await this.sendEmail({to}, {subject}, {body});");
                self.tail(block, out, "    ");
            }
            "discord_webhook" => {
                let env_name = field_str(block, "webhook_env");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "    const discordText = {text};");
                let _ = writeln!(
                    out,
                    "    const discordUrl = (process.env[{}] ?? \"\").trim();",
                    js_string(env_name)
                );
                out.push_str("    if (!discordUrl || discordUrl.includes(\"replace-me\")) {\n");
                let _ = writeln!(
                    out,
                    "      this.setExternalResult(false, 0, \"\", {});",
                    js_string(&format!(
                        "Discord webhook is not configured. Add {env_name} to .env."
                    ))
                );
                out.push_str("    } else {\n      await this.apiCall(\"POST\", discordUrl, JSON.stringify({ content: String(discordText) }), \"Accept: application/json\", \"none\");\n    }\n");
                self.tail(block, out, "    ");
            }
            "discord_embed" => {
                let env_name = field_str(block, "webhook_env");
                let title = self.value_call_or(block, "title", SocketType::Text);
                let description = self.value_call_or(block, "description", SocketType::Text);
                let _ = writeln!(out, "    const discordTitle = {title};");
                let _ = writeln!(out, "    const discordDescription = {description};");
                let _ = writeln!(
                    out,
                    "    const discordUrl = (process.env[{}] ?? \"\").trim();",
                    js_string(env_name)
                );
                out.push_str("    if (!discordUrl || discordUrl.includes(\"replace-me\")) {\n");
                let _ = writeln!(
                    out,
                    "      this.setExternalResult(false, 0, \"\", {});",
                    js_string(&format!(
                        "Discord webhook is not configured. Add {env_name} to .env."
                    ))
                );
                out.push_str("    } else {\n      await this.apiCall(\"POST\", discordUrl, JSON.stringify({ embeds: [{ title: String(discordTitle), description: String(discordDescription) }] }), \"Accept: application/json\", \"none\");\n    }\n");
                self.tail(block, out, "    ");
            }
            "scene_set_background" => {
                let color = field_str(block, "color");
                let _ = writeln!(out, "    this.sceneBackground = {};", js_string(color));
                self.tail(block, out, "    ");
            }
            "sprite_create" => {
                let name = field_str(block, "name");
                let width = format_number(field_number(block, "width"));
                let height = format_number(field_number(block, "height"));
                let x = self.value_call_or(block, "x", SocketType::Number);
                let y = self.value_call_or(block, "y", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    this.sprites[{}] = {{ x: {x}, y: {y}, width: {width}, height: {height} }};",
                    js_string(name)
                );
                self.tail(block, out, "    ");
            }
            "sprite_move" => {
                let name = field_str(block, "name");
                let dx = self.value_call_or(block, "dx", SocketType::Number);
                let dy = self.value_call_or(block, "dy", SocketType::Number);
                let _ = writeln!(
                    out,
                    "    const sprite = this.sprites[{}] ?? {{ x: 0, y: 0, width: 16, height: 16 }};",
                    js_string(name)
                );
                let _ = writeln!(out, "    sprite.x += {dx};\n    sprite.y += {dy};");
                let _ = writeln!(out, "    this.sprites[{}] = sprite;", js_string(name));
                self.tail(block, out, "    ");
            }
            "scene_add_score" => {
                let points = self.value_call_or(block, "points", SocketType::Number);
                let _ = writeln!(out, "    this.sceneScore += {points};");
                self.tail(block, out, "    ");
            }
            _ => {
                self.tail(block, out, "    ");
                if block.next.is_none() {
                    out.push_str("    // Nothing to run for this block.\n");
                }
            }
        }
        out.push_str("  }\n\n");
    }

    #[allow(clippy::redundant_locals)]
    fn adapter_code(&self) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "grammY adapter with environment settings, retries and send pacing.",
                "آداپتور grammY با تنظیمات محیطی، تلاش دوباره و فاصله ارسال."
            )
        );
        out.push_str(r##"const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function loadEnvFile(path = ".env"): void {
  try {
    const content = readFileSync(path, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#") || !line.includes("=")) continue;
      const index = line.indexOf("=");
      const key = line.slice(0, index).trim();
      const value = line.slice(index + 1).trim().replace(/^["']|["']$/g, "");
      if (key && !(key in process.env)) process.env[key] = value;
    }
  } catch {
    // .env is optional; environment variables still work.
  }
}

function requireEnv(name: string, placeholder: string, message: string): string {
  const value = (process.env[name] ?? "").trim();
  if (!value || value === placeholder) {
    throw new Error(message);
  }
  return value;
}

function buildUser(from: { id: number; first_name: string; last_name?: string; username?: string }): User {
  const fullName = [from.first_name, from.last_name].filter(Boolean).join(" ") || from.first_name;
  return {
    id: from.id,
    name: fullName,
    username: from.username ?? "",
    isAdmin: false,
  };
}

const ADMIN_PANEL_HTML = __ADMIN_PANEL_HTML__;
let activeOpsHandler: ((request: HttpRequest, response: ServerResponse) => Promise<boolean>) | null = null;

function logStructured(level: "info" | "warn" | "error", event: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  response.end(body);
}

function adminTokenValid(): string {
  const token = (process.env["BOTFORGE_ADMIN_TOKEN"] ?? "").trim();
  if (token.length === 0 || token === "replace-me-with-a-long-random-token") return "";
  return token;
}

function adminAuthorized(request: HttpRequest): boolean {
  const expected = adminTokenValid();
  return expected.length > 0 && request.headers.authorization === `Bearer ${expected}`;
}

async function readJsonBody(request: HttpRequest): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 8192) {
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        resolve(parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null);
      } catch {
        resolve(null);
      }
    });
    request.on("error", () => resolve(null));
  });
}

async function readRawBody(request: HttpRequest, maxBytes = 2_000_000): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", () => resolve(null));
  });
}

async function handleOpsRequest(
  request: HttpRequest,
  response: ServerResponse,
  logic: Logic,
  transportFor: (chatId: string) => Transport,
  startedAt: number,
): Promise<boolean> {
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;
  const method = request.method ?? "GET";
  if (method === "GET" && path === "/health") {
    sendJson(response, 200, {
      ok: true,
      service: "botforge-bot",
      uptimeSeconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
    });
    return true;
  }
  if (method === "GET" && path === "/admin") {
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "content-length": Buffer.byteLength(ADMIN_PANEL_HTML),
    });
    response.end(ADMIN_PANEL_HTML);
    return true;
  }
  const opsPaths = new Set(["/metrics", "/admin/api/stats", "/admin/api/backup", "/admin/api/broadcast", "/admin/api/restore"]);
  if (!opsPaths.has(path)) return false;
  if (!adminAuthorized(request)) {
    sendJson(response, 403, { ok: false, error: "forbidden" });
    return true;
  }
  const uptimeSeconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
  if (method === "GET" && path === "/metrics") {
    const stats = JSON.parse(logic.adminStatsJson()) as Record<string, number>;
    const lines = [
      "# HELP botforge_updates_total Handled updates",
      "# TYPE botforge_updates_total counter",
      `botforge_updates_total ${Number(stats["updates"] ?? 0)}`,
      `botforge_errors_total ${Number(stats["errors"] ?? 0)}`,
      `botforge_known_users ${Number(stats["users"] ?? 0)}`,
      `botforge_subscribers ${Number(stats["subscribers"] ?? 0)}`,
      `botforge_orders_total ${Number(stats["orders"] ?? 0)}`,
      `botforge_uptime_seconds ${uptimeSeconds}`,
      "",
    ];
    const body = lines.join("\n");
    response.writeHead(200, {
      "content-type": "text/plain; version=0.0.4; charset=utf-8",
      "content-length": Buffer.byteLength(body),
    });
    response.end(body);
    return true;
  }
  if (method === "GET" && path === "/admin/api/stats") {
    const stats = JSON.parse(logic.adminStatsJson()) as Record<string, unknown>;
    sendJson(response, 200, { ok: true, uptimeSeconds, ...stats });
    return true;
  }
  if ((method === "GET" || method === "POST") && path === "/admin/api/backup") {
    const body = logic.adminBackupJson();
    response.writeHead(200, {
      "content-type": "application/json; charset=utf-8",
      "content-length": Buffer.byteLength(body),
    });
    response.end(body);
    return true;
  }
  if (method === "POST" && path === "/admin/api/restore") {
    const raw = await readRawBody(request);
    if (raw === null || !logic.restoreBackupJson(raw)) {
      sendJson(response, 400, { ok: false, error: "invalid-backup" });
      return true;
    }
    sendJson(response, 200, { ok: true });
    return true;
  }
  if (method === "POST" && path === "/admin/api/broadcast") {
    const payload = await readJsonBody(request);
    if (!payload) {
      sendJson(response, 400, { ok: false, error: "invalid-json" });
      return true;
    }
    const text = typeof payload["text"] === "string" ? payload["text"].trim() : "";
    if (text.length === 0 || text.length > 4096) {
      sendJson(response, 400, { ok: false, error: "invalid-text" });
      return true;
    }
    const segment =
      typeof payload["segment"] === "string"
        ? payload["segment"].trim().toLowerCase() || "all"
        : "all";
    const offset = Math.max(0, Math.trunc(Number(payload["offset"]) || 0));
    const limit = Math.min(100, Math.max(1, Math.trunc(Number(payload["limit"]) || 25)));
    const total = logic.adminRecipientTotal(segment);
    const recipients = logic.adminRecipients(segment, offset, limit);
    let sent = 0;
    let failed = 0;
    for (const chatId of recipients) {
      try {
        await transportFor(chatId).sendMessage(text);
        sent += 1;
      } catch {
        failed += 1;
      }
    }
    logStructured("info", "admin.broadcast", { segment, total, sent, failed });
    sendJson(response, 200, {
      ok: true,
      segment,
      total,
      sent,
      failed,
      nextOffset: offset + recipients.length < total ? offset + recipients.length : null,
    });
    return true;
  }
  return true;
}

interface QueuedEvent {
  key: string;
  text: string;
  userId: number;
  userName: string;
  username: string;
  isAdmin: boolean;
  isButton: boolean;
  miniAppData?: string;
  chatId: number | string;
  messageId?: number;
}

interface RedisTarget {
  host: string;
  port: number;
  password: string;
  db: number;
}

type RedisReply = string | number | null | RedisReply[];

const UPDATE_QUEUE = __QUEUE_NAME__;
const SEEN_UPDATES = new Map<string, number>();
const SEEN_UPDATE_LIMIT = 4096;
const SEEN_UPDATE_TTL_MS = 86_400_000;

export function resolveTransport(configured: string, envValue?: string): "polling" | "webhook" {
  const raw = envValue !== undefined ? envValue : (process.env["BOTFORGE_TRANSPORT"] ?? "");
  const override = raw.trim().toLowerCase();
  if (override === "polling" || override === "webhook") return override;
  return configured === "webhook" ? "webhook" : "polling";
}

export function isDuplicateUpdate(key: string): boolean {
  if (!key) return false;
  const now = Date.now();
  const seenAt = SEEN_UPDATES.get(key);
  if (seenAt !== undefined && now - seenAt < SEEN_UPDATE_TTL_MS) return true;
  SEEN_UPDATES.set(key, now);
  if (SEEN_UPDATES.size > SEEN_UPDATE_LIMIT) {
    const stale = [...SEEN_UPDATES.entries()]
      .sort((a, b) => a[1] - b[1])
      .slice(0, SEEN_UPDATES.size - SEEN_UPDATE_LIMIT);
    for (const [staleKey] of stale) SEEN_UPDATES.delete(staleKey);
  }
  return false;
}

function redisTarget(): RedisTarget | null {
  const raw = (process.env["BOTFORGE_REDIS_URL"] ?? "").trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "redis:") return null;
    return {
      host: parsed.hostname || "127.0.0.1",
      port: Number(parsed.port || "6379") || 6379,
      password: decodeURIComponent(parsed.password || ""),
      db: Number((parsed.pathname || "/0").replace(/^\/+/, "")) || 0,
    };
  } catch {
    return null;
  }
}

export function respEncode(parts: string[]): Buffer {
  let out = `*${parts.length}\r\n`;
  for (const part of parts) {
    const data = Buffer.from(part, "utf8");
    out += `$${data.length}\r\n`;
    out += `${part}\r\n`;
  }
  return Buffer.from(out, "utf8");
}

function readRespLine(buffer: Buffer, offset: number): { line: string; next: number } | null {
  const end = buffer.indexOf("\r\n", offset);
  if (end < 0) return null;
  return { line: buffer.toString("utf8", offset, end), next: end + 2 };
}

export function parseResp(buffer: Buffer, offset = 0): { value: RedisReply; next: number } | null {
  if (offset >= buffer.length) return null;
  const kind = String.fromCharCode(buffer[offset]!);
  const lineInfo = readRespLine(buffer, offset + 1);
  if (!lineInfo) return null;
  const { line, next } = lineInfo;
  if (kind === "+") return { value: line, next };
  if (kind === ":") return { value: Number(line), next };
  if (kind === "-") throw new Error("redis-error");
  if (kind === "$") {
    const length = Number(line);
    if (length < 0) return { value: null, next };
    if (next + length + 2 > buffer.length) return null;
    return { value: buffer.toString("utf8", next, next + length), next: next + length + 2 };
  }
  if (kind === "*") {
    const count = Number(line);
    if (count < 0) return { value: null, next };
    let cursor = next;
    const items: RedisReply[] = [];
    for (let index = 0; index < count; index += 1) {
      const item = parseResp(buffer, cursor);
      if (!item) return null;
      items.push(item.value);
      cursor = item.next;
    }
    return { value: items, next: cursor };
  }
  throw new Error("redis-protocol");
}

type RedisResult = { ok: true; reply: RedisReply } | { ok: false; disabled: boolean; error?: string };

async function redisCommand(parts: string[]): Promise<RedisResult> {
  const target = redisTarget();
  if (!target) return { ok: false, disabled: true };
  const commands: string[][] = [];
  if (target.password) commands.push(["AUTH", target.password]);
  if (target.db > 0) commands.push(["SELECT", String(target.db)]);
  commands.push(parts);
  const payload = Buffer.from(commands.map((command) => respEncode(command).toString("utf8")).join(""), "utf8");
  return await new Promise<RedisResult>((resolve) => {
    const socket = createConnection({ host: target.host, port: target.port });
    let buffer = Buffer.alloc(0);
    let done = false;
    const finish = (result: RedisResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ ok: false, disabled: false, error: "timeout" }), 2000);
    socket.on("connect", () => socket.write(payload));
    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      try {
        let offset = 0;
        let last: RedisReply = null;
        for (let index = 0; index < commands.length; index += 1) {
          const parsed = parseResp(buffer, offset);
          if (!parsed) return;
          last = parsed.value;
          offset = parsed.next;
        }
        finish({ ok: true, reply: last });
      } catch {
        finish({ ok: false, disabled: false, error: "protocol" });
      }
    });
    socket.on("error", () => finish({ ok: false, disabled: false, error: "network" }));
  });
}

async function queueEnqueue(event: QueuedEvent): Promise<boolean> {
  const seenKey = `${UPDATE_QUEUE}:seen:${event.key}`;
  const claim = await redisCommand(["SET", seenKey, "1", "NX", "EX", "86400"]);
  if (!claim.ok) return false;
  const isNew = typeof claim.reply === "string" && claim.reply.toUpperCase() === "OK";
  if (!isNew) return true;
  const maxDepthRaw = Number((process.env["BOTFORGE_QUEUE_MAX"] ?? "10000").trim());
  const maxDepth = Number.isFinite(maxDepthRaw) && maxDepthRaw >= 1 ? Math.trunc(maxDepthRaw) : 10000;
  const depthResult = await redisCommand(["LLEN", UPDATE_QUEUE]);
  const depth = depthResult.ok && typeof depthResult.reply === "number" ? depthResult.reply : 0;
  if (!depthResult.ok || depth >= maxDepth) {
    await redisCommand(["DEL", seenKey]);
    if (depthResult.ok && depth >= maxDepth) {
      logStructured("warn", "queue.backpressure", { depth, maxDepth });
    }
    return false;
  }
  const push = await redisCommand(["RPUSH", UPDATE_QUEUE, JSON.stringify(event)]);
  if (!push.ok) {
    await redisCommand(["DEL", seenKey]);
    return false;
  }
  return true;
}

async function queuePop(): Promise<string | null> {
  const result = await redisCommand(["LPOP", UPDATE_QUEUE]);
  if (!result.ok) return null;
  return typeof result.reply === "string" ? result.reply : null;
}

export function buildBot(token: string): Bot {
  const bot = new Bot(token);
  const logic = new Logic();
  const minInterval = Number(process.env["BOTFORGE_MIN_SEND_INTERVAL"] ?? "0.05");

  const resolveChat = (chatId: string): number | string => {
    const trimmed = chatId.trim();
    return /^-?\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
  };

  const createTransport = (chatId: number | string, incomingMessageId?: number): Transport => {
    let lastSent = 0;
    let lock: Promise<void> = Promise.resolve();
    const resolveMessageId = (messageId: string): number => {
      if (/^-?\d+$/.test(messageId)) return Number(messageId);
      return incomingMessageId ?? 0;
    };
    const runWithRetry = async (action: () => Promise<unknown>): Promise<void> => {
      const run = async (): Promise<void> => {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const delay = minInterval - (Date.now() - lastSent) / 1000;
          if (delay > 0) await sleep(delay * 1000);
          try {
            await action();
            lastSent = Date.now();
            return;
          } catch (error) {
            const retryAfter =
              typeof error === "object" && error !== null && "parameters" in error
                ? (error as { parameters?: { retry_after?: number } }).parameters?.retry_after
                : undefined;
            if (typeof retryAfter === "number") {
              await sleep(Math.min(retryAfter, 30) * 1000);
              continue;
            }
            console.error(
              "Telegram could not send a message:",
              error instanceof Error ? error.message : "unknown error",
            );
            return;
          }
        }
      };
      const next = lock.then(run, run);
      lock = next;
      await next;
    };
    return {
      async sendMessage(text: string, options?: SendOptions): Promise<void> {
        const keyboard = new InlineKeyboard();
        for (const button of options?.buttons ?? []) {
          keyboard.text(button.text, button.payload);
        }
        const replyMarkup = (options?.buttons ?? []).length > 0 ? keyboard : undefined;
        await runWithRetry(() =>
          bot.api.sendMessage(chatId, text, replyMarkup ? { reply_markup: replyMarkup } : {}),
        );
      },
      async sendMiniApp(text: string, url: string, button: string): Promise<void> {
        if (!/^https:\/\/[^\s]{1,2040}$/i.test(url)) {
          console.error("Mini app URL must be a public HTTPS address; message skipped.");
          return;
        }
        const keyboard = new InlineKeyboard().webApp(button || "Open mini app", url);
        await runWithRetry(() =>
          bot.api.sendMessage(chatId, text, { reply_markup: keyboard }),
        );
      },
      async sendMedia(kind: string, url: string, caption: string): Promise<void> {
        if (kind === "video") {
          await runWithRetry(() => bot.api.sendVideo(chatId, url, { caption }));
        } else if (kind === "document") {
          await runWithRetry(() => bot.api.sendDocument(chatId, url, { caption }));
        } else {
          await runWithRetry(() => bot.api.sendPhoto(chatId, url, { caption }));
        }
      },
      async sendKeyboard(text: string, buttons: string[]): Promise<void> {
        const replyMarkup = {
          keyboard: buttons.map((label) => [{ text: label }]),
          resize_keyboard: true,
        };
        await runWithRetry(() => bot.api.sendMessage(chatId, text, { reply_markup: replyMarkup }));
      },
      async editMessage(messageId: string, text: string): Promise<void> {
        await runWithRetry(() => bot.api.editMessageText(chatId, resolveMessageId(messageId), text));
      },
      async deleteMessage(messageId: string): Promise<void> {
        await runWithRetry(() => bot.api.deleteMessage(chatId, resolveMessageId(messageId)));
      },
      async pinMessage(messageId: string): Promise<void> {
        await runWithRetry(() => bot.api.pinChatMessage(chatId, resolveMessageId(messageId)));
      },
      async sendToChannel(target: string, text: string): Promise<void> {
        await runWithRetry(() => bot.api.sendMessage(resolveChat(target), text));
      },
      async warnUser(user: User, reason: string): Promise<void> {
        await runWithRetry(() => bot.api.sendMessage(chatId, `Warning for ${user.name}: ${reason}`));
      },
      async muteUser(user: User, minutes: number): Promise<void> {
        const untilDate = Math.floor(Date.now() / 1000) + Math.max(1, Math.trunc(minutes)) * 60;
        await runWithRetry(() =>
          bot.api.restrictChatMember(
            chatId,
            user.id,
            { can_send_messages: false },
            { until_date: untilDate },
          ),
        );
      },
      async banUser(user: User, reason: string): Promise<void> {
        void reason;
        await runWithRetry(() => bot.api.banChatMember(chatId, user.id));
      },
      async setRole(user: User, role: string): Promise<void> {
        if (role === "admin") {
          await runWithRetry(() => bot.api.promoteChatMember(chatId, user.id));
        } else {
          console.info(`Role for ${user.name} set to ${role}`);
        }
      },
    };
  };

  const opsStartedAt = Date.now();
  activeOpsHandler = (request, response) =>
    handleOpsRequest(request, response, logic, (chatId) => createTransport(chatId), opsStartedAt);
  void activeOpsHandler;
  __START_POLLING_OPS__

  const processQueuedEvent = async (event: QueuedEvent): Promise<void> => {
    const user: User = {
      id: event.userId,
      name: event.userName,
      username: event.username,
      isAdmin: event.isAdmin,
    };
    try {
      await logic.handleMessage(
        event.text,
        user,
        createTransport(event.chatId, event.messageId),
        {
          isButton: event.isButton,
          ...(event.miniAppData !== undefined ? { miniAppData: event.miniAppData } : {}),
        },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      logic.recordError(message);
      logStructured("error", "handler.failed", { event: event.isButton ? "callback" : "message" });
    }
  };

  const dispatchQueuedEvent = async (event: QueuedEvent): Promise<void> => {
    if (redisTarget()) {
      try {
        if (await queueEnqueue(event)) return;
      } catch {
        logStructured("warn", "queue.enqueue_failed");
      }
    }
    await processQueuedEvent(event);
  };

  if (redisTarget()) {
    const workers = Math.min(32, Math.max(1, Math.trunc(Number(process.env["BOTFORGE_WORKERS"]) || 1)));
    for (let index = 0; index < workers; index += 1) {
      void (async () => {
        while (true) {
          try {
            const raw = await queuePop();
            if (!raw) {
              await sleep(150);
              continue;
            }
            const event = JSON.parse(raw) as QueuedEvent;
            await processQueuedEvent(event);
          } catch (error) {
            logStructured("warn", "queue.worker_failed", {
              error: error instanceof Error ? error.message : "unknown",
            });
            await sleep(500);
          }
        }
      })();
    }
    logStructured("info", "queue.worker_started", { backend: "redis", workers });
  }

  bot.on("message", async (ctx): Promise<void> => {
    const message = ctx.message;
    if (!message) return;
    let trigger: string | undefined;
    let sender = ctx.from;
    let miniAppData: string | undefined;
    if (message.web_app_data) {
      trigger = "[mini_app]";
      miniAppData = message.web_app_data.data;
    } else if (message.photo && message.photo.length > 0) {
      trigger = "[photo]";
    } else if (message.document) {
      trigger = "[file]";
    } else if (message.new_chat_members && message.new_chat_members.length > 0) {
      const joined = message.new_chat_members[0];
      if (joined) {
        trigger = "[join]";
        sender = joined;
      }
    } else if (message.text !== undefined) {
      trigger = message.text;
    }
    if (!trigger || !sender) return;
    if (isDuplicateUpdate(`message:${message.chat.id}:${message.message_id}`)) {
      logStructured("info", "update.duplicate", { kind: "message" });
      return;
    }
    const user = buildUser(sender);
    await dispatchQueuedEvent({
      key: `message:${message.chat.id}:${message.message_id}`,
      text: trigger,
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: false,
      ...(miniAppData !== undefined ? { miniAppData } : {}),
      chatId: message.chat.id,
      messageId: message.message_id,
    });
  });

  bot.on("callback_query:data", async (ctx): Promise<void> => {
    const query = ctx.callbackQuery;
    const from = ctx.from;
    const message = query?.message;
    const chatId = message && "chat" in message ? message.chat.id : ctx.chat?.id;
    const messageId = message && "message_id" in message ? message.message_id : undefined;
    const data = query?.data;
    if (!query || !from || !data || chatId === undefined) return;
    await ctx.answerCallbackQuery();
    if (isDuplicateUpdate(`callback:${query.id}`)) {
      logStructured("info", "update.duplicate", { kind: "callback" });
      return;
    }
    const user = buildUser(from);
    await dispatchQueuedEvent({
      key: `callback:${query.id}`,
      text: data,
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: true,
      chatId,
      ...(messageId !== undefined ? { messageId } : {}),
    });
  });

  bot.on("message_reaction", async (ctx): Promise<void> => {
    const reaction = ctx.messageReaction;
    const from = reaction.user;
    const emoji = reaction.new_reaction
      .map((item) => ("emoji" in item ? item.emoji : undefined))
      .find((value) => value !== undefined);
    if (!from || !emoji) return;
    if (isDuplicateUpdate(`reaction:${reaction.chat.id}:${reaction.message_id}:${emoji}`)) {
      logStructured("info", "update.duplicate", { kind: "reaction" });
      return;
    }
    const user = buildUser(from);
    await dispatchQueuedEvent({
      key: `reaction:${reaction.chat.id}:${reaction.message_id}:${emoji}`,
      text: `[reaction] ${emoji}`,
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: false,
      chatId: reaction.chat.id,
      messageId: reaction.message_id,
    });
  });

  bot.on("poll_answer", async (ctx): Promise<void> => {
    const answer = ctx.pollAnswer;
    const from = answer.user;
    if (!from) return;
    if (isDuplicateUpdate(`poll:${answer.poll_id}:${from.id}`)) {
      logStructured("info", "update.duplicate", { kind: "poll" });
      return;
    }
    const user = buildUser(from);
    await dispatchQueuedEvent({
      key: `poll:${answer.poll_id}:${user.id}`,
      text: "[poll]",
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: false,
      chatId: user.id,
    });
  });

"##);
        let schedules = self.scheduled_intervals();
        if !schedules.is_empty() {
            out.push_str(
                "  const adminChatId = (process.env[\"BOTFORGE_ADMIN_CHAT_ID\"] ?? \"\").trim();\n",
            );
            out.push_str("  if (adminChatId) {\n");
            out.push_str("    const scheduleTarget = resolveChat(adminChatId);\n");
            out.push_str("    const schedulerUser: User = { id: 0, name: \"Scheduler\", username: \"\", isAdmin: false };\n");
            out.push_str("    const scheduleSeconds: Record<string, number> = { minute: 60, hour: 3600, day: 86400 };\n");
            out.push_str("    const scheduleList = [");
            for (index, every) in schedules.iter().enumerate() {
                if index > 0 {
                    out.push_str(", ");
                }
                let _ = write!(
                    out,
                    "{{ every: {}, seconds: {} }}",
                    js_string(every),
                    match every.as_str() {
                        "minute" => 60,
                        "day" => 86400,
                        _ => 3600,
                    }
                );
            }
            out.push_str("];\n");
            out.push_str("    for (const item of scheduleList) {\n");
            out.push_str("      const seconds = scheduleSeconds[item.every] ?? 3600;\n");
            out.push_str("      void (async () => {\n");
            out.push_str("        while (true) {\n");
            out.push_str("          await sleep(seconds * 1000);\n");
            out.push_str("          try {\n");
            out.push_str("            await dispatchQueuedEvent({\n");
            out.push_str("              key: `schedule:${item.every}:${Math.floor(Date.now() / (item.seconds * 1000))}`,\n");
            out.push_str("              text: `[schedule:${item.every}]`,\n");
            out.push_str("              userId: schedulerUser.id,\n");
            out.push_str("              userName: schedulerUser.name,\n");
            out.push_str("              username: schedulerUser.username,\n");
            out.push_str("              isAdmin: false,\n");
            out.push_str("              isButton: false,\n");
            out.push_str("              chatId: scheduleTarget,\n");
            out.push_str("            });\n");
            out.push_str("          } catch (error) {\n");
            out.push_str("            console.error(\"The scheduled handler failed:\", error instanceof Error ? error.message : \"unknown error\");\n");
            out.push_str("          }\n");
            out.push_str("        }\n");
            out.push_str("      })();\n");
            out.push_str("    }\n");
            out.push_str("  }\n\n");
        }
        out.push_str("  return bot;\n");
        out.push_str("}\n\n");
        let mut out = out;
        out = out.replace("__ADMIN_PANEL_HTML__", &js_string(admin_panel_html()));
        out = out.replace(
            "__QUEUE_NAME__",
            &js_string(&format!("botforge:{}:updates", self.package)),
        );
        let mut polling_ops = String::new();
        if self.options.transport == TransportMode::Polling {
            polling_ops.push_str(
                r#"  {
    const opsPort = Number((process.env["BOTFORGE_ADMIN_PORT"] ?? process.env["PORT"] ?? "").trim());
    if (Number.isFinite(opsPort) && opsPort > 0) {
      const opsHost = (process.env["BOTFORGE_ADMIN_HOST"] ?? "127.0.0.1").trim() || "127.0.0.1";
      const opsServer = createServer((request, response) => {
        void handleOpsRequest(request, response, logic, (chatId) => createTransport(chatId), opsStartedAt)
          .then((handled) => {
            if (!handled) sendJson(response, 404, { ok: false, error: "not-found" });
          })
          .catch((error: unknown) => {
            logic.recordError(error instanceof Error ? error.message : "unknown");
            logStructured("error", "admin.request_failed");
            sendJson(response, 500, { ok: false, error: "internal" });
          });
      });
      opsServer.listen(opsPort, opsHost, () => logStructured("info", "admin.listening", { host: opsHost, port: opsPort }));
    }
  }
"#,
            );
        }
        out = out.replace("__START_POLLING_OPS__", &polling_ops);
        out.push_str("export async function main(): Promise<void> {\n");
        out.push_str("  loadEnvFile();\n");
        out.push_str("  const token = requireEnv(\n");
        out.push_str("    \"TELEGRAM_BOT_TOKEN\",\n");
        out.push_str("    \"replace-me-with-your-bot-token\",\n");
        let missing_token = self.runtime_text(
            "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
            "توکن TELEGRAM_BOT_TOKEN پیدا نشد. فایل .env.example را به .env کپی کن و توکن رباتت را بگذار.",
        );
        let _ = writeln!(out, "    {},", js_string(&missing_token));
        out.push_str("  );\n");
        out.push_str("  const bot = buildBot(token);\n");
        let configured = match self.options.transport {
            TransportMode::Polling => "polling",
            TransportMode::Webhook => "webhook",
        };
        let _ = writeln!(
            out,
            "  const configuredTransport = {};",
            js_string(configured)
        );
        out.push_str("  const transport = resolveTransport(configuredTransport);\n");
        out.push_str("  if (transport === \"webhook\") {\n");
        out.push_str("    try {\n");
        out.push_str("      const baseUrl = requireEnv(\n");
        out.push_str("        \"WEBHOOK_BASE_URL\",\n");
        out.push_str("        \"https://example.com\",\n");
        let missing_webhook = self.runtime_text(
            "Missing WEBHOOK_BASE_URL. Set it in .env to run webhook mode.",
            "آدرس WEBHOOK_BASE_URL پیدا نشد. برای اجرای حالت وب‌هوک آن را در .env بگذار.",
        );
        let _ = writeln!(out, "        {},", js_string(&missing_webhook));
        out.push_str("      );\n");
        out.push_str("      const path = (process.env[\"WEBHOOK_PATH\"] ?? \"/telegram\").trim() || \"/telegram\";\n");
        out.push_str("      const secret = (process.env[\"WEBHOOK_SECRET\"] ?? \"\").trim();\n");
        out.push_str("      const port = Number(process.env[\"PORT\"] ?? \"8080\");\n");
        out.push_str("      if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error(\"Invalid PORT\");\n");
        out.push_str("      const callback = webhookCallback(bot, \"http\", secret ? { secretToken: secret } : undefined);\n");
        out.push_str("      const server = createServer((request, response) => {\n");
        out.push_str("        void (async () => {\n");
        out.push_str("          if (activeOpsHandler && (await activeOpsHandler(request, response))) return;\n");
        out.push_str("          await callback(request, response);\n");
        out.push_str("        })().catch((error: unknown) => {\n");
        out.push_str("          logStructured(\"error\", \"webhook.request_failed\", { error: error instanceof Error ? error.message : \"unknown\" });\n");
        out.push_str("          if (!response.headersSent) sendJson(response, 500, { ok: false, error: \"internal\" });\n");
        out.push_str("        });\n");
        out.push_str("      });\n");
        out.push_str("      await new Promise<void>((resolve, reject) => { server.once(\"error\", reject); server.listen(port, \"0.0.0.0\", resolve); });\n");
        out.push_str("      try {\n        await bot.api.setWebhook(`${baseUrl.replace(/\\/+$/, \"\")}${path}`, secret ? { secret_token: secret } : undefined);\n      } catch (error) {\n        await new Promise<void>((resolve) => server.close(() => resolve()));\n        throw error;\n      }\n");
        out.push_str("      logStructured(\"info\", \"webhook.listening\", { port });\n");
        out.push_str("      await new Promise<void>((resolve) => {\n");
        out.push_str("        let stopping = false;\n");
        out.push_str("        const shutdown = () => {\n          if (stopping) return;\n          stopping = true;\n          logStructured(\"info\", \"bot.shutdown\", { transport: \"webhook\" });\n          server.close(() => resolve());\n        };\n");
        out.push_str("        process.once(\"SIGINT\", shutdown);\n        process.once(\"SIGTERM\", shutdown);\n");
        out.push_str("      });\n");
        out.push_str("      await bot.stop().catch(() => undefined);\n");
        out.push_str("      return;\n");
        out.push_str("    } catch (error: unknown) {\n");
        out.push_str("      logStructured(\"warn\", \"transport.failover\", { from_transport: \"webhook\", to_transport: \"polling\", reason: error instanceof Error ? error.message : \"unknown\" });\n");
        out.push_str("    }\n");
        out.push_str("  }\n");
        out.push_str("  await new Promise<void>((resolve) => {\n");
        out.push_str("    let stopping = false;\n");
        out.push_str("    const shutdown = () => {\n      if (stopping) return;\n      stopping = true;\n      logStructured(\"info\", \"bot.shutdown\", { transport: \"polling\" });\n      void bot.stop().catch(() => undefined).finally(() => resolve());\n    };\n");
        out.push_str(
            "    process.once(\"SIGINT\", shutdown);\n    process.once(\"SIGTERM\", shutdown);\n",
        );
        out.push_str(
            "    logStructured(\"info\", \"bot.starting\", { transport: \"polling\" });\n",
        );
        out.push_str("    void bot.start().catch((error: unknown) => {\n      logStructured(\"error\", \"polling.failed\", { reason: error instanceof Error ? error.message : \"unknown\" });\n      resolve();\n    });\n");
        out.push_str("  });\n");
        out.push_str("}\n\n");
        out.push_str(
            "if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {\n",
        );
        out.push_str("  void main().catch((error: unknown) => {\n");
        out.push_str("    logStructured(\"error\", \"bot.fatal\", { error: error instanceof Error ? error.message : \"unknown\" });\n");
        out.push_str("    console.error(error instanceof Error ? error.message : error);\n");
        out.push_str("    process.exitCode = 1;\n");
        out.push_str("  });\n");
        out.push_str("}\n");
        out
    }

    fn scheduled_intervals(&self) -> Vec<String> {
        let mut values: Vec<String> = Vec::new();
        for event in &self.events {
            if event.block_type == "event_schedule" {
                let every = field_str(event, "every").trim().to_lowercase();
                if !values.contains(&every) {
                    values.push(every);
                }
            }
        }
        values
    }

    fn grammy_import(&self) -> &'static str {
        "import { Bot, InlineKeyboard, webhookCallback } from \"grammy\";\n"
    }

    fn http_import(&self) -> &'static str {
        "import { createServer, type IncomingMessage as HttpRequest, type ServerResponse } from \"node:http\";\nimport { createConnection } from \"node:net\";\n"
    }

    fn single_bot_code(&self) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Generated by BotForge Studio. This single-file bot needs no coding to run.",
                "تولیدشده با استودیو BotForge. این ربات تک‌فایلی برای اجرا به کدنویسی نیاز ندارد."
            )
        );
        out.push_str("import { readFileSync } from \"node:fs\";\n");
        out.push_str(self.http_import());
        if database_enabled(self.ir) {
            out.push_str("import { DatabaseSync } from \"node:sqlite\";\n");
        }
        out.push_str("import { pathToFileURL } from \"node:url\";\n");
        out.push_str(self.grammy_import());
        out.push('\n');
        out.push_str(&self.runtime_code());
        out.push('\n');
        if database_enabled(self.ir) {
            out.push_str(&self.database_code());
            out.push('\n');
        }
        out.push_str(&self.logic_code(None));
        out.push('\n');
        out.push_str(&self.adapter_code());
        out
    }

    fn test_code(&self, import_mode: TestImport) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Behavior tests generated from the project IR. They use a fake Telegram transport.",
                "تست‌های رفتاری تولیدشده از IR پروژه. آن‌ها از ترابری فرضی تلگرام استفاده می‌کنند."
            )
        );
        let db_enabled = database_enabled(self.ir);
        let has_migration_check = migration_preservation_check(self.ir).is_some();
        out.push_str("import assert from \"node:assert/strict\";\n");
        out.push_str("import { test } from \"node:test\";\n");
        if db_enabled && has_migration_check {
            out.push_str("import { mkdtempSync, rmSync } from \"node:fs\";\n");
            out.push_str("import { tmpdir } from \"node:os\";\n");
            out.push_str("import { join } from \"node:path\";\n");
        }
        match import_mode {
            TestImport::SingleFile => {
                if db_enabled {
                    out.push_str("import { Database, Logic } from \"../bot.js\";\n");
                } else {
                    out.push_str("import { Logic } from \"../bot.js\";\n");
                }
                out.push_str("import type { SendOptions, Transport, User } from \"../bot.js\";\n");
            }
            TestImport::Package => {
                let _ = writeln!(
                    out,
                    "import {{ Logic }} from \"../{}/logic.js\";",
                    self.package
                );
                if db_enabled {
                    let _ = writeln!(
                        out,
                        "import {{ Database }} from \"../{}/database.js\";",
                        self.package
                    );
                }
                let _ = writeln!(
                    out,
                    "import type {{ SendOptions, Transport, User }} from \"../{}/runtime.js\";",
                    self.package
                );
            }
            TestImport::Flat => {
                out.push_str("import { Logic } from \"../logic.js\";\n");
                if db_enabled {
                    out.push_str("import { Database } from \"../database.js\";\n");
                }
                out.push_str(
                    "import type { SendOptions, Transport, User } from \"../runtime.js\";\n",
                );
            }
        }
        match import_mode {
            TestImport::SingleFile => {
                out.push_str("import { parseResp, respEncode } from \"../bot.js\";\n");
            }
            TestImport::Package => {
                let _ = writeln!(
                    out,
                    "import {{ parseResp, respEncode }} from \"../{}/main.js\";",
                    self.package
                );
            }
            TestImport::Flat => {
                out.push_str("import { parseResp, respEncode } from \"../main.js\";\n");
            }
        }
        let external = has_external_blocks(self.ir);
        if db_enabled {
            out.push_str("\nprocess.env[\"BOTFORGE_DB_PATH\"] = \":memory:\";\n");
        }
        if external {
            out.push_str("process.env[\"BOTFORGE_OFFLINE\"] = \"1\";\n");
        }
        out.push_str("\ninterface SentMessage {\n  text: string;\n  buttons: string[];\n  replyTo: string | undefined;\n}\n\n");
        out.push_str("class FakeTelegramTransport implements Transport {\n");
        out.push_str("  messages: SentMessage[] = [];\n\n");
        out.push_str(
            r#"  async sendMessage(text: string, options?: SendOptions): Promise<void> {
    this.messages.push({
      text,
      buttons: (options?.buttons ?? []).map((button) => button.text),
      replyTo: options?.replyTo,
    });
  }

  async sendMiniApp(text: string, _url: string, button: string): Promise<void> {
    this.messages.push({
      text,
      buttons: [button],
      replyTo: undefined,
    });
  }

  async sendMedia(kind: string, url: string, caption: string): Promise<void> {
    this.messages.push({
      text: caption || `[${kind}] ${url}`,
      buttons: [],
      replyTo: undefined,
    });
  }

  async sendKeyboard(text: string, buttons: string[]): Promise<void> {
    this.messages.push({ text, buttons: [...buttons], replyTo: undefined });
  }

  async editMessage(messageId: string, text: string): Promise<void> {
    this.messages.push({ text, buttons: [], replyTo: messageId });
  }

  async deleteMessage(messageId: string): Promise<void> {
    this.messages.push({ text: `deleted ${messageId}`, buttons: [], replyTo: undefined });
  }

  async pinMessage(messageId: string): Promise<void> {
    this.messages.push({ text: `pinned ${messageId}`, buttons: [], replyTo: undefined });
  }

  async sendToChannel(chatId: string, text: string): Promise<void> {
    this.messages.push({ text: `[${chatId}] ${text}`, buttons: [], replyTo: undefined });
  }

  async warnUser(user: User, reason: string): Promise<void> {
    this.messages.push({ text: `warn ${user.name}: ${reason}`, buttons: [], replyTo: undefined });
  }

  async muteUser(user: User, minutes: number): Promise<void> {
    this.messages.push({ text: `mute ${user.name} ${minutes}`, buttons: [], replyTo: undefined });
  }

  async banUser(user: User, reason: string): Promise<void> {
    this.messages.push({ text: `ban ${user.name}: ${reason}`, buttons: [], replyTo: undefined });
  }

  async setRole(user: User, role: string): Promise<void> {
    this.messages.push({ text: `role ${user.name} ${role}`, buttons: [], replyTo: undefined });
  }
}

"#,
        );
        out.push_str("test(\"project logic starts\", () => {\n  const logic = new Logic();\n  assert.ok(logic);\n});\n");
        let admin_test = r#"test("admin stats, backup and segments work locally", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 42, name: "Mina", username: "mina_test", isAdmin: true };
  await logic.handleMessage("hello", user, transport);
  logic.recordError("bad token 123456789:ABCDEFGHIJKLMNOPQRSTUV");
  const stats = JSON.parse(logic.adminStatsJson()) as Record<string, number>;
  assert.equal(stats["updates"], 1);
  assert.equal(stats["users"], 1);
  assert.equal(stats["errors"], 1);
  assert.equal(logic.adminRecipientTotal("users"), 1);
  assert.equal(logic.adminRecipientTotal("admins"), 1);
  assert.deepEqual(logic.adminRecipients("all", 0, 25), ["42"]);
  const backup = logic.adminBackupJson();
  assert.ok(backup.includes('"project"'));
  assert.ok(!backup.includes("ABCDEFGHIJKLMNOPQRSTUV"));
  assert.equal(logic.restoreBackupJson(backup), true);
  assert.equal(logic.restoreBackupJson("{ nope"), false);
  assert.equal(logic.restoreBackupJson(JSON.stringify({ variables: { restore_check: 3 }, tables: { restore_k: "ok" } })), true);
  assert.equal(logic.variables["restore_check"], 3);
  assert.equal(logic.tables["restore_k"], "ok");
});
"#;
        let _ = writeln!(out, "{admin_test}");
        let _ = writeln!(
            out,
            r#"test("redis queue RESP helpers round-trip", () => {{
  assert.ok(respEncode(["SET", "key", "1"]).toString("utf8").startsWith("*3\r\n"));
  assert.equal(parseResp(Buffer.from("+OK\r\n"))?.value, "OK");
  assert.equal(parseResp(Buffer.from("$5\r\nhello\r\n"))?.value, "hello");
  assert.equal(parseResp(Buffer.from("$3\r\nab")), null);
}});"#
        );
        if has_mini_app_blocks(self.ir) {
            out.push_str(
                r#"test("mini app data is validated strictly", () => {
  assert.equal(Logic.validateMiniAppData('{"v":1,"game":"tap","score":42,"duration":15}'), 42);
  assert.equal(Logic.validateMiniAppData('{"v":1,"game":"tap","score":0,"duration":5}'), 0);
  assert.equal(Logic.validateMiniAppData('{"v":1,"game":"tap","score":-1,"duration":15}'), 0);
  assert.equal(Logic.validateMiniAppData('{"v":1,"game":"tap","score":100001,"duration":15}'), 0);
  assert.equal(Logic.validateMiniAppData('{"v":1,"game":"tap","score":1.5,"duration":15}'), 0);
  assert.equal(Logic.validateMiniAppData('{"v":2,"game":"tap","score":5,"duration":15}'), 0);
  assert.equal(Logic.validateMiniAppData('{"v":1,"game":"other","score":5,"duration":15}'), 0);
  assert.equal(Logic.validateMiniAppData('{"v":1,"game":"tap","score":5,"duration":121}'), 0);
  assert.equal(Logic.validateMiniAppData("not-json"), 0);
  assert.equal(Logic.validateMiniAppData("x".repeat(3000)), 0);
});
"#,
            );
        }
        if db_enabled {
            out.push_str("\ntest(\"database data store\", () => {\n  const db = new Database(\":memory:\");\n");
            out.push_str("  db.set(\"p1\", \"Mina\", 12);\n  db.set(\"p2\", \"Ali\", 20);\n");
            out.push_str("  db.update(\"p1\", \"Mina\", 30);\n");
            out.push_str("  assert.equal(db.get(\"p1\"), \"Mina\");\n");
            out.push_str("  assert.equal(db.count(), 2);\n");
            out.push_str("  assert.deepEqual(db.sort(\"desc\"), [\"p1\", \"p2\"]);\n");
            out.push_str("  assert.equal(db.rank(\"p1\"), 1);\n");
            out.push_str("  assert.equal(db.rank(\"p2\"), 2);\n");
            out.push_str("  db.delete(\"p2\");\n  assert.equal(db.count(), 1);\n");
            out.push_str("  db.clear();\n  assert.equal(db.count(), 0);\n});\n");
            if let Some(check) = migration_preservation_check(self.ir) {
                let table = quote_sql(&check.table_name);
                let keys = check.key_column.clone();
                let key_value = check.key_value.clone();
                let columns_sql = check
                    .columns
                    .iter()
                    .map(|column| quote_sql(&column.name))
                    .collect::<Vec<_>>()
                    .join(", ");
                let values_sql = check
                    .columns
                    .iter()
                    .map(|column| sql_literal_for(column, &keys, &key_value))
                    .collect::<Vec<_>>()
                    .join(", ");
                let key_literal = check
                    .columns
                    .iter()
                    .find(|column| column.name == keys)
                    .map(|column| sql_literal_for(column, &keys, &key_value))
                    .unwrap_or_else(|| format!("'{}'", key_value));
                let insert_sql =
                    format!("INSERT INTO {table} ({columns_sql}) VALUES ({values_sql})");
                let select_sql = format!(
                    "SELECT {} FROM {table} WHERE {} = {key_literal}",
                    quote_sql(&keys),
                    quote_sql(&keys)
                );
                out.push_str("\ntest(\"database migration keeps old data\", () => {\n");
                out.push_str("  const tempDir = mkdtempSync(join(tmpdir(), \"botforge-db-\"));\n");
                out.push_str("  try {\n");
                out.push_str(
                    "    const db = new Database(join(tempDir, \"migration.db\"), false);\n",
                );
                let _ = writeln!(out, "    db.migrateUntil({});", check.before_scripts);
                let _ = writeln!(out, "    db.executeRaw({});", js_string(&insert_sql));
                out.push_str("    db.migrate();\n");
                let _ = writeln!(
                    out,
                    "    const row = db.fetchOneRaw({});",
                    js_string(&select_sql)
                );
                out.push_str("    assert.ok(row);\n");
                let _ = writeln!(
                    out,
                    "    assert.equal(String(row[{}]), {});",
                    js_string(&keys),
                    js_string(&key_value)
                );
                let _ = writeln!(
                    out,
                    "    assert.ok(db.tableColumns({}).includes({}));",
                    js_string(&check.table_name),
                    js_string(&check.new_column)
                );
                out.push_str("  } finally {\n    rmSync(tempDir, { recursive: true, force: true });\n  }\n});\n");
            }
        }
        if has_economy_blocks(self.ir) {
            out.push_str("\ntest(\"economy is atomic and replay safe\", () => {\n  const db = new Database(\":memory:\");\n");
            out.push_str("  assert.equal(db.rewardOnce(\"u1\", \"mission\", 10), true);\n");
            out.push_str("  assert.equal(db.rewardOnce(\"u1\", \"mission\", 10), false);\n");
            out.push_str("  assert.equal(db.dailyReward(\"u1\", 5), true);\n");
            out.push_str("  assert.equal(db.dailyReward(\"u1\", 5), false);\n");
            out.push_str("  assert.equal(db.coins(\"u1\"), 15);\n");
            out.push_str("  assert.equal(db.buy(\"u1\", \"apple\", 10), true);\n");
            out.push_str("  assert.equal(db.buy(\"u1\", \"apple\", 10), false);\n");
            out.push_str("  assert.equal(db.coins(\"u1\"), 5);\n");
            out.push_str("  assert.equal(db.inventoryCount(\"u1\", \"apple\"), 1);\n");
            out.push_str("  db.inventoryAdd(\"u1\", \"key\", 2);\n");
            out.push_str("  assert.equal(db.inventoryCount(\"u1\", \"key\"), 2);\n");
            out.push_str("  assert.equal(db.inventoryRemove(\"u1\", \"key\", 1), true);\n");
            out.push_str("  assert.equal(db.inventoryRemove(\"u1\", \"key\", 5), false);\n");
            out.push_str("  assert.equal(db.inventoryCount(\"u1\", \"key\"), 1);\n");
            out.push_str("  db.addXp(\"u1\", 150);\n  assert.equal(db.level(\"u1\"), 2);\n");
            out.push_str("  db.setLives(\"u1\", 2);\n  assert.equal(db.lives(\"u1\"), 2);\n");
            out.push_str("  assert.equal(db.salesReport(), \"orders=1, revenue=10, paid=1\");\n");
            out.push_str("  assert.ok(db.lastReceipt(\"u1\").includes(\"apple\"));\n");
            out.push_str("  db.setPaymentStatus(\"u1\", \"pending\");\n  assert.equal(db.lastPaymentStatus(\"u1\"), \"pending\");\n});\n");
        }

        if external {
            let external_event = self
                .events
                .iter()
                .copied()
                .find(|event| self.event_reaches_external(event))
                .or_else(|| self.events.first().copied());
            let (input_text, is_button) = match external_event {
                Some(event) => match event.block_type.as_str() {
                    "event_command" => (field_str(event, "command").to_string(), false),
                    "event_button" => (field_str(event, "payload").to_string(), true),
                    "event_photo" => ("[photo]".to_string(), false),
                    "event_file" => ("[file]".to_string(), false),
                    "event_join" => ("[join]".to_string(), false),
                    "event_reaction" => {
                        (format!("[reaction] {}", field_str(event, "emoji")), false)
                    }
                    "event_poll" => ("[poll]".to_string(), false),
                    "event_schedule" => {
                        (format!("[schedule:{}]", field_str(event, "every")), false)
                    }
                    _ => ("hello".to_string(), false),
                },
                None => ("hello".to_string(), false),
            };
            out.push_str("\ntest(\"external services fail safely offline\", async () => {\n");
            out.push_str(
                "  const logic = new Logic();\n  const transport = new FakeTelegramTransport();\n",
            );
            out.push_str("  const user: User = { id: 1, name: \"Mina\", username: \"mina_test\", isAdmin: false };\n");
            let options = if is_button {
                ", { isButton: true }"
            } else {
                ""
            };
            let _ = writeln!(
                out,
                "  await logic.handleMessage({}, user, transport{});",
                js_string(&input_text),
                options
            );
            out.push_str("  assert.ok(Array.isArray(transport.messages));\n});\n");
        }

        for (index, event) in self.events.iter().enumerate() {
            let (input_text, is_button, mini_app_data) = match event.block_type.as_str() {
                "event_command" => (field_str(event, "command").to_string(), false, None),
                "event_message" => ("hello".to_string(), false, None),
                "event_button" => (field_str(event, "payload").to_string(), true, None),
                "event_photo" => ("[photo]".to_string(), false, None),
                "event_file" => ("[file]".to_string(), false, None),
                "event_join" => ("[join]".to_string(), false, None),
                "event_mini_app" => (
                    "[mini_app]".to_string(),
                    false,
                    Some("{\"v\":1,\"game\":\"tap\",\"score\":7,\"duration\":15}".to_string()),
                ),
                "event_reaction" => (
                    format!("[reaction] {}", field_str(event, "emoji")),
                    false,
                    None,
                ),
                "event_poll" => ("[poll]".to_string(), false, None),
                "event_schedule" => (
                    format!("[schedule:{}]", field_str(event, "every")),
                    false,
                    None,
                ),
                _ => ("hello".to_string(), false, None),
            };
            let (expected_literals, has_dynamic) = self.expected_messages(event);
            let _ = writeln!(
                out,
                "\ntest(\"event {}_{}\", async () => {{",
                index + 1,
                sanitize_identifier(&event.id, "")
            );
            out.push_str("  const logic = new Logic();\n");
            out.push_str("  const transport = new FakeTelegramTransport();\n");
            out.push_str("  const user: User = { id: 1, name: \"Mina\", username: \"mina_test\", isAdmin: false };\n");
            let options = match (is_button, &mini_app_data) {
                (true, Some(data)) => {
                    format!("{{ isButton: true, miniAppData: {} }}", js_string(data))
                }
                (true, None) => "{ isButton: true }".to_string(),
                (false, Some(data)) => format!("{{ miniAppData: {} }}", js_string(data)),
                (false, None) => String::new(),
            };
            let call = if options.is_empty() {
                format!(
                    "await logic.handleMessage({}, user, transport);",
                    js_string(&input_text)
                )
            } else {
                format!(
                    "await logic.handleMessage({}, user, transport, {options});",
                    js_string(&input_text)
                )
            };
            let _ = writeln!(out, "  {call}");
            if !has_dynamic {
                let expected = expected_literals
                    .iter()
                    .map(|text| js_string(text))
                    .collect::<Vec<_>>()
                    .join(", ");
                let _ = writeln!(
                    out,
                    "  assert.deepEqual(transport.messages.map((message) => message.text), [{expected}]);"
                );
            } else {
                out.push_str("  assert.ok(Array.isArray(transport.messages));\n");
            }
            out.push_str("});\n");
        }
        out
    }

    fn event_reaches_external(&self, event: &IrBlock) -> bool {
        let mut stack: Vec<String> = Vec::new();
        if let Some(next) = event.next.as_deref() {
            stack.push(next.to_string());
        }
        let mut seen: HashSet<String> = HashSet::new();
        while let Some(id) = stack.pop() {
            if !seen.insert(id.clone()) {
                continue;
            }
            let Some(block) = self.by_id.get(id.as_str()).copied() else {
                continue;
            };
            if is_external_block(&block.block_type) {
                return true;
            }
            for target in block.statements.values() {
                stack.push(target.clone());
            }
            if let Some(next) = block.next.as_deref() {
                stack.push(next.to_string());
            }
        }
        false
    }

    fn expected_messages(&self, event: &IrBlock) -> (Vec<String>, bool) {
        let mut messages = Vec::new();
        let mut has_dynamic = false;
        let mut visited = HashSet::new();
        let mut current = event.next.as_deref();
        while let Some(current_id) = current {
            if !visited.insert(current_id) {
                has_dynamic = true;
                break;
            }
            let Some(block) = self.by_id.get(current_id).copied() else {
                break;
            };
            match block.block_type.as_str() {
                "send_message" | "send_buttons" | "send_mini_app" => {
                    if let Some(text) = self.literal_text(block, "text") {
                        messages.push(text);
                    } else {
                        has_dynamic = true;
                    }
                }
                "reply_to_message" => {
                    if let Some(text) = self.literal_text(block, "text") {
                        messages.push(text);
                    } else {
                        has_dynamic = true;
                    }
                }
                "logic_if" => {
                    has_dynamic = true;
                }
                "number_set"
                | "table_save"
                | "db_set"
                | "db_update"
                | "db_delete"
                | "db_clear"
                | "game_set_lives"
                | "game_add_xp"
                | "game_reward_once"
                | "game_daily_reward"
                | "shop_buy"
                | "shop_inventory_add"
                | "shop_inventory_remove"
                | "shop_set_payment_status"
                | "http_get"
                | "http_post"
                | "http_request_advanced"
                | "ai_chat"
                | "ai_summarize"
                | "ai_translate"
                | "ai_classify"
                | "ai_rag_answer"
                | "ai_moderate"
                | "ai_intent"
                | "memory_save"
                | "rss_fetch"
                | "send_email"
                | "discord_webhook"
                | "discord_embed"
                | "scene_set_background"
                | "sprite_create"
                | "sprite_move"
                | "scene_add_score" => {}
                _ => {
                    has_dynamic = true;
                }
            }
            current = block.next.as_deref();
        }
        (messages, has_dynamic)
    }

    fn literal_text(&self, block: &IrBlock, input: &str) -> Option<String> {
        let target = self.input_target(block, input)?;
        self.literal_text_value(target)
    }

    fn literal_text_value(&self, block: &IrBlock) -> Option<String> {
        match block.block_type.as_str() {
            "text_literal" => Some(field_str(block, "value").to_string()),
            "text_join" => {
                let first = self.literal_text_value(self.input_target(block, "a")?)?;
                let second = self.literal_text_value(self.input_target(block, "b")?)?;
                Some(format!("{first}{second}"))
            }
            _ => None,
        }
    }

    fn package_json(&self) -> String {
        let start_script = match self.options.output_mode {
            OutputMode::SingleFile => "node dist/bot.js".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => format!("node dist/{}/main.js", self.package),
                FolderStructure::Flat => "node dist/main.js".to_string(),
            },
        };
        let engine_version = if database_enabled(self.ir) {
            ">=22"
        } else {
            ">=20"
        };
        serde_json::to_string_pretty(&json!({
            "name": self.slug,
            "version": "0.1.0",
            "private": true,
            "type": "module",
            "engines": { "node": engine_version },
            "scripts": {
                "build": "tsc -p tsconfig.json",
                "typecheck": "tsc --noEmit -p tsconfig.json",
                "start": start_script,
                "test": "npm run build && node --test dist/tests/bot.test.js"
            },
            "dependencies": { "grammy": GRAMMY_VERSION },
            "devDependencies": {
                "typescript": TYPESCRIPT_VERSION,
                "@types/node": NODE_TYPES_VERSION
            }
        }))
        .unwrap_or_else(|_| "{}".to_string())
            + "\n"
    }

    fn tsconfig(&self) -> String {
        serde_json::to_string_pretty(&json!({
            "compilerOptions": {
                "target": "ES2022",
                "module": "NodeNext",
                "moduleResolution": "NodeNext",
                "strict": true,
                "noUncheckedIndexedAccess": true,
                "esModuleInterop": true,
                "forceConsistentCasingInFileNames": true,
                "skipLibCheck": true,
                "rootDir": ".",
                "outDir": "dist",
                "types": ["node"]
            },
            "include": ["**/*.ts"],
            "exclude": ["node_modules", "dist"]
        }))
        .unwrap_or_else(|_| "{}".to_string())
            + "\n"
    }

    fn env_example(&self) -> String {
        let mut out = String::new();
        out.push_str("# Copy this file to .env and fill in your own values.\n");
        out.push_str("# Never commit .env or real tokens.\n");
        out.push_str("TELEGRAM_BOT_TOKEN=replace-me-with-your-bot-token\n");
        out.push_str("LOG_LEVEL=INFO\n");
        out.push_str("BOTFORGE_MIN_SEND_INTERVAL=0.05\n");
        out.push_str("# Structured JSON logs and optional admin/metrics server.\n");
        out.push_str("BOTFORGE_LOG_FORMAT=json\n");
        out.push_str("BOTFORGE_ADMIN_PORT=\n");
        out.push_str("BOTFORGE_ADMIN_HOST=127.0.0.1\n");
        out.push_str("BOTFORGE_ADMIN_TOKEN=replace-me-with-a-long-random-token\n");
        out.push_str("# Optional Redis update queue for horizontal scaling (redis://[:password@]host:6379/0).\n");
        out.push_str("BOTFORGE_REDIS_URL=\n");
        out.push_str("BOTFORGE_WORKERS=1\nBOTFORGE_QUEUE_MAX=10000\n# Optional transport override: polling or webhook (webhook falls back to polling on failure).\nBOTFORGE_TRANSPORT=\n");
        if database_enabled(self.ir) {
            out.push_str("BOTFORGE_DB_PATH=botforge.db\n");
        }
        if has_external_blocks(self.ir) {
            out.push_str("# External service names only. Real keys belong in your own .env, never in blocks or exports.\n");
            out.push_str("BOTFORGE_OFFLINE=0\n");
            out.push_str("BOTFORGE_EXTERNAL_MIN_INTERVAL=0.25\n");
            if has_ai_blocks(self.ir) {
                out.push_str("BOTFORGE_AI_API_KEY=replace-me\n");
                out.push_str("BOTFORGE_AI_BASE_URL=https://api.openai.com/v1\n");
            }
            if has_email_blocks(self.ir) {
                out.push_str("BOTFORGE_EMAIL_API_KEY=replace-me\n");
                out.push_str("BOTFORGE_EMAIL_FROM=bot@example.com\n");
                out.push_str("BOTFORGE_EMAIL_API_URL=https://api.resend.com/emails\n");
            }
            for name in external_env_names(self.ir) {
                if ![
                    "BOTFORGE_AI_API_KEY",
                    "BOTFORGE_AI_BASE_URL",
                    "BOTFORGE_EMAIL_API_KEY",
                    "BOTFORGE_EMAIL_FROM",
                    "BOTFORGE_EMAIL_API_URL",
                ]
                .contains(&name.as_str())
                {
                    let _ = writeln!(out, "{name}=replace-me");
                }
            }
        }
        if self.options.transport == TransportMode::Webhook {
            out.push_str("WEBHOOK_BASE_URL=https://example.com\n");
            out.push_str("WEBHOOK_PATH=/telegram\n");
            out.push_str("WEBHOOK_SECRET=replace-me-with-a-random-secret\n");
            out.push_str("PORT=8080\n");
        }
        out
    }

    fn gitignore(&self) -> String {
        "node_modules/\ndist/\n.env\n*.botforge\n".to_string()
    }

    fn run_sh(&self) -> String {
        "#!/usr/bin/env sh\nset -eu\nnpm run build\nnpm start\n".to_string()
    }

    fn run_bat(&self) -> String {
        "@echo off\r\nnpm run build\r\nnpm start\r\n".to_string()
    }

    fn dockerfile(&self) -> String {
        let mut out = String::new();
        out.push_str("FROM node:22-slim AS build\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("COPY package.json package-lock.json ./\n");
        out.push_str("RUN npm ci --no-audit --no-fund\n\n");
        out.push_str("COPY . .\n");
        out.push_str("RUN npm run build\n\n");
        out.push_str("FROM node:22-slim\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("ENV NODE_ENV=production\n");
        out.push_str("COPY package.json package-lock.json ./\n");
        out.push_str("RUN npm ci --omit=dev --no-audit --no-fund\n");
        out.push_str("COPY --from=build /app/dist ./dist\n");
        out.push_str("COPY .env.example ./.env.example\n\n");
        if self.options.transport == TransportMode::Webhook {
            out.push_str("EXPOSE 8080\n\n");
        }
        let command = match self.options.output_mode {
            OutputMode::SingleFile => "\"node\", \"dist/bot.js\"".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => {
                    format!("\"node\", \"dist/{}/main.js\"", self.package)
                }
                FolderStructure::Flat => "\"node\", \"dist/main.js\"".to_string(),
            },
        };
        let _ = writeln!(out, "CMD [{command}]");
        out
    }

    fn dockerignore(&self) -> String {
        ".env\nnode_modules\ndist\n.git\ntests\n*.botforge\n".to_string()
    }

    fn readme(&self, persian: bool) -> String {
        let mut out = String::new();
        let name = &self.ir.name;
        if persian {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("تولیدشده با **BotForge Studio** برای TypeScript و grammY.\n\n");
            out.push_str("## شروع سریع\n");
            out.push_str("۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را از @BotFather بگذار.\n");
            out.push_str("۲. نصب و بیلد:\n\n```bash\nnpm install\nnpm run build\n```\n\n");
            out.push_str("۳. اجرای ربات:\n- لینوکس/مک: `npm start` یا `./run.sh`\n- ویندوز: `npm start` یا `run.bat`\n\n");
            if self.options.transport == TransportMode::Webhook {
                out.push_str("\n### حالت وب‌هوک\n");
                out.push_str("در `.env` مقدارهای `WEBHOOK_BASE_URL` (آدرس HTTPS عمومی)، `WEBHOOK_PATH`، `WEBHOOK_SECRET` و `PORT` را تنظیم کن.\n\n");
            }
            out.push_str("## بررسی نوع و تست‌ها (بدون توکن)\n");
            out.push_str("```bash\nnpm run typecheck\nnpm test\n```\n");
            out.push_str(
                "تست‌ها با ترابری فرضی تلگرام اجرا می‌شوند و هرگز به تلگرام وصل نمی‌شوند.\n\n",
            );
            if database_enabled(self.ir) {
                out.push_str("## دیتابیس و مایگریشن‌ها\n");
                out.push_str("- SQLite بدون تنظیم آماده است و فایل محلی با `BOTFORGE_DB_PATH` (پیش‌فرض `botforge.db`) مشخص می‌شود. اگر PostgreSQL را در طراح انتخاب کنی، فایل‌های SQL مایگریشن در `migrations/` با لهجه PostgreSQL ساخته می‌شوند.\n");
                out.push_str("- مایگریشن‌ها هنگام شروع خودکار و تکرارپذیر اجرا می‌شوند و تغییر جدول‌ها داده‌های قبلی را پاک نمی‌کند. داده نمونه در طراح دیتابیس دیده می‌شود و می‌توانی از طراحی پشتیبان بگیری.\n\n");
            }
            if has_external_blocks(self.ir) {
                out.push_str("## سرویس‌های بیرونی و کلیدها\n");
                out.push_str("- کلیدها فقط در `.env` خودت می‌مانند و هرگز در بلوک‌ها، پروژه یا خروجی نوشته نمی‌شوند؛ بلوک‌ها فقط نام متغیر محیطی را نگه می‌دارند.\n");
                out.push_str("- برای هوش مصنوعی سازگار با OpenAI، `BOTFORGE_AI_API_KEY` و در صورت نیاز `BOTFORGE_AI_BASE_URL` را در `.env` بگذار.\n");
                out.push_str("- برای ایمیل، `BOTFORGE_EMAIL_API_KEY`، `BOTFORGE_EMAIL_FROM` و در صورت نیاز `BOTFORGE_EMAIL_API_URL` را تنظیم کن.\n");
                out.push_str("- اگر سرویس بیرونی قطع باشد ربات خطا نمی‌خوابد؛ پاسخ جایگزین یا پیام خطای ساده برمی‌گردد. محدودیت نرخ با `BOTFORGE_EXTERNAL_MIN_INTERVAL` و تلاش دوباره خودکار است. برای تست آفلاین `BOTFORGE_OFFLINE=1` بگذار.\n\n");
            }
            if self.options.docker {
                out.push_str("## داکر\n");
                let _ = writeln!(
                    out,
                    "```bash\ndocker build -t {} .\ndocker run --env-file .env {}",
                    self.slug, self.slug
                );
                if self.options.transport == TransportMode::Webhook {
                    out.push_str(" -p 8080:8080");
                }
                out.push_str("```\n\n");
            }
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("## مینی‌اپ بازی\n");
                out.push_str("- پوشه `miniapp/index.html` یک بازی HTML5 خودبسنده با جدول امتیاز محلی است. آن را روی یک آدرس HTTPS عمومی میزبانی کن و همان آدرس را در بلوک «بازکردن مینی‌اپ» بگذار.\n");
                out.push_str("- بازی فقط داخل تلگرام با `Telegram.WebApp.sendData` امتیاز می‌فرستد؛ ربات فقط پیام سرویس `web_app_data` تلگرام را می‌پذیرد و JSON/محدوده امتیاز را اعتبارسنجی می‌کند. توکن ربات را هرگز داخل پوشه مینی‌اپ نگذار.\n\n");
            }
            out.push_str("## مشاهده‌پذیری و پنل ادمین\n");
            out.push_str("- لاگ ساخت‌یافته JSON، مسیر `/health`، متریک Prometheus در `/metrics` و پنل وب `/admin` همراه APIهای محافظت‌شده آمار، پیام همگانی بخش‌بندی‌شده و پشتیبان JSON در کد تعبیه شده‌اند.\n");
            out.push_str("- برای فعال‌کردن متریک/ادمین، `BOTFORGE_ADMIN_TOKEN` را در `.env` بگذار؛ در پولینگ `BOTFORGE_ADMIN_PORT` (یا `PORT`) و در وب‌هوک همان پورت وب‌هوک سرو می‌شود. توکن هرگز داخل پروژه یا خروجی نوشته نمی‌شود.\n\n");
            out.push_str("## فایل‌های پروژه\n- `tests/` تست‌های رفتاری با تلگرام فرضی\n- `.env.example` نمونه بدون سکرت\n- `run.sh` و `run.bat`\n- `tsconfig.json` با حالت strict\n");
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("- `miniapp/index.html` بازی HTML5 و جدول امتیاز\n");
            }
            if self.options.docker {
                out.push_str("- `Dockerfile` و `.dockerignore`\n");
            }
            out.push_str("\nتوکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.\n");
        } else {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("Generated by **BotForge Studio** for TypeScript and grammY.\n\n");
            out.push_str("## Quick start\n");
            out.push_str("1. Copy `.env.example` to `.env` and set `TELEGRAM_BOT_TOKEN` to your bot token from @BotFather.\n");
            out.push_str("2. Install and build:\n\n```bash\nnpm install\nnpm run build\n```\n\n");
            out.push_str("3. Run the bot:\n- Linux/macOS: `npm start` or `./run.sh`\n- Windows: `npm start` or `run.bat`\n\n");
            if self.options.transport == TransportMode::Webhook {
                out.push_str("\n### Webhook mode\n");
                out.push_str("Set `WEBHOOK_BASE_URL` (a public HTTPS URL), `WEBHOOK_PATH`, `WEBHOOK_SECRET` and `PORT` in `.env`.\n\n");
            }
            out.push_str("## Typecheck and tests (no token needed)\n");
            out.push_str("```bash\nnpm run typecheck\nnpm test\n```\n");
            out.push_str(
                "Tests run with a fake Telegram transport and never contact Telegram.\n\n",
            );
            if database_enabled(self.ir) {
                out.push_str("## Database & migrations\n");
                out.push_str("- SQLite works with no setup and stores its local file at `BOTFORGE_DB_PATH` (default `botforge.db`). If you pick PostgreSQL in the designer, the SQL files in `migrations/` use PostgreSQL syntax.\n");
                out.push_str("- Migrations run automatically on startup and are idempotent; changing a table keeps existing rows safe. Sample data is visible in the database designer and you can back up the design there.\n\n");
            }
            if has_external_blocks(self.ir) {
                out.push_str("## External services & secrets\n");
                out.push_str("- Real keys stay only in your own `.env` and never enter blocks, project files or exports; blocks store only environment variable names.\n");
                out.push_str("- For OpenAI-compatible AI set `BOTFORGE_AI_API_KEY` and optionally `BOTFORGE_AI_BASE_URL` in `.env`.\n");
                out.push_str("- For email set `BOTFORGE_EMAIL_API_KEY`, `BOTFORGE_EMAIL_FROM` and optionally `BOTFORGE_EMAIL_API_URL`.\n");
                out.push_str("- If an external service is down the bot never crashes: it returns a fallback or a plain-language error. Requests are paced by `BOTFORGE_EXTERNAL_MIN_INTERVAL`, retried once, and time out after 10 seconds. Set `BOTFORGE_OFFLINE=1` for offline tests.\n\n");
            }
            if self.options.docker {
                out.push_str("## Docker\n");
                let _ = writeln!(
                    out,
                    "```bash\ndocker build -t {} .\ndocker run --env-file .env {}",
                    self.slug, self.slug
                );
                if self.options.transport == TransportMode::Webhook {
                    out.push_str(" -p 8080:8080");
                }
                out.push_str("```\n\n");
            }
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("## Mini app game\n");
                out.push_str("- `miniapp/index.html` is a self-contained HTML5 game with a local leaderboard. Host this folder on a public HTTPS address and put that URL in the **Open mini app** block.\n");
                out.push_str("- The game only sends scores inside Telegram via `Telegram.WebApp.sendData`; the bot accepts only Telegram `web_app_data` service messages and validates the JSON payload and score range. Never put your bot token in the mini app folder.\n\n");
            }
            out.push_str("## Observability & admin panel\n");
            out.push_str("- Structured JSON logs, `/health`, Prometheus `/metrics` and a built-in `/admin` web panel with token-protected stats, segmented broadcast and JSON backup APIs are included.\n");
            out.push_str("- Set `BOTFORGE_ADMIN_TOKEN` in `.env` to enable metrics/admin; polling serves them on `BOTFORGE_ADMIN_PORT` (or `PORT`) and webhook mode serves them on the same webhook port. Secrets never enter the project or exports. Use the Studio **Deploy** wizard for ready Docker/VPS/PaaS bundles.\n\n");
            out.push_str("## Project files\n- `tests/` behavior tests with a fake Telegram transport\n- `.env.example` placeholder settings with no secrets\n- `run.sh` and `run.bat` run scripts\n- `tsconfig.json` with strict mode\n");
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("- `miniapp/index.html` HTML5 game and leaderboard\n");
            }
            if self.options.docker {
                out.push_str("- `Dockerfile` and `.dockerignore`\n");
            }
            out.push_str(
                "\nSecrets stay only in your own `.env` and are never written into the project.\n",
            );
        }
        out
    }
}

#[derive(Clone, Copy)]
enum TestImport {
    SingleFile,
    Package,
    Flat,
}

fn export_project(ir: &ProjectIr, options: &ExportOptions) -> Result<Vec<ExportFile>, ExportError> {
    let report = validate_project(ir);
    if !report.valid {
        return Err(ExportError::InvalidIr(report));
    }
    for block in &ir.blocks {
        if !supports_block(&block.block_type) {
            return Err(ExportError::InvalidOptions(format!(
                "unsupported-block:{}",
                block.block_type
            )));
        }
    }

    let generator = Generator::new(ir, options);
    let mut files: BTreeMap<String, String> = BTreeMap::new();

    match options.output_mode {
        OutputMode::SingleFile => {
            files.insert("bot.ts".to_string(), generator.single_bot_code());
        }
        OutputMode::MultiFile => match options.structure {
            FolderStructure::Package => {
                let package = &generator.package;
                files.insert(
                    format!("{package}/index.ts"),
                    format!(
                        "{}export {{ Logic }} from \"./logic.js\";\nexport type {{ Button, IncomingMessage, SendOptions, TableRow, Transport, User }} from \"./runtime.js\";\n",
                        generator.comment("Package entry point.", "نقطه ورود پکیج.")
                            + "\n"
                    ),
                );
                files.insert(format!("{package}/runtime.ts"), generator.runtime_code());
                if database_enabled(ir) {
                    files.insert(
                        format!("{package}/database.ts"),
                        format!(
                            "import {{ DatabaseSync }} from \"node:sqlite\";\n\n{}",
                            generator.database_code()
                        ),
                    );
                }
                files.insert(
                    format!("{package}/logic.ts"),
                    generator.logic_code(Some("./runtime.js")),
                );
                let mut main = String::new();
                main.push_str("import { readFileSync } from \"node:fs\";\n");
                main.push_str(generator.http_import());
                main.push_str("import { pathToFileURL } from \"node:url\";\n");
                main.push_str(generator.grammy_import());
                main.push_str("import { Logic } from \"./logic.js\";\n");
                main.push_str(&format!(
                    "import type {{ {} }} from \"./runtime.js\";\n\n",
                    generator.main_type_names().join(", ")
                ));
                main.push_str(&generator.adapter_code());
                files.insert(format!("{package}/main.ts"), main);
            }
            FolderStructure::Flat => {
                files.insert("runtime.ts".to_string(), generator.runtime_code());
                if database_enabled(ir) {
                    files.insert(
                        "database.ts".to_string(),
                        format!(
                            "import {{ DatabaseSync }} from \"node:sqlite\";\n\n{}",
                            generator.database_code()
                        ),
                    );
                }
                files.insert(
                    "logic.ts".to_string(),
                    generator.logic_code(Some("./runtime.js")),
                );
                let mut main = String::new();
                main.push_str("import { readFileSync } from \"node:fs\";\n");
                main.push_str(generator.http_import());
                main.push_str("import { pathToFileURL } from \"node:url\";\n");
                main.push_str(generator.grammy_import());
                main.push_str("import { Logic } from \"./logic.js\";\n");
                main.push_str(&format!(
                    "import type {{ {} }} from \"./runtime.js\";\n\n",
                    generator.main_type_names().join(", ")
                ));
                main.push_str(&generator.adapter_code());
                files.insert("main.ts".to_string(), main);
            }
        },
    }

    let test_import = match options.output_mode {
        OutputMode::SingleFile => TestImport::SingleFile,
        OutputMode::MultiFile => match options.structure {
            FolderStructure::Package => TestImport::Package,
            FolderStructure::Flat => TestImport::Flat,
        },
    };
    if let Some(plan) = database_plan(ir) {
        for migration in &plan.migrations {
            files.insert(
                format!("migrations/{}", migration.file_name),
                migration.sql.clone(),
            );
        }
        if let Some(database) = ir.database.as_ref() {
            if let Some(seed) = seed_sql(database, plan.engine) {
                files.insert("seeds/seed.sql".to_string(), seed);
            }
        }
    }
    if let Some(mini_app) = ir.mini_app.as_ref().filter(|mini_app| mini_app.enabled) {
        files.insert(
            "miniapp/index.html".to_string(),
            render_miniapp_html(mini_app),
        );
    }
    files.insert(
        "tests/bot.test.ts".to_string(),
        generator.test_code(test_import),
    );
    files.insert("package.json".to_string(), generator.package_json());
    files.insert(
        "package-lock.json".to_string(),
        typescript_lock_file(&generator.package),
    );
    files.insert("sbom.cdx.json".to_string(), typescript_sbom(&ir.name));
    files.insert("tsconfig.json".to_string(), generator.tsconfig());
    files.insert(".env.example".to_string(), generator.env_example());
    files.insert(".gitignore".to_string(), generator.gitignore());
    files.insert("run.sh".to_string(), generator.run_sh());
    files.insert("run.bat".to_string(), generator.run_bat());
    if options.docker {
        files.insert("Dockerfile".to_string(), generator.dockerfile());
        files.insert(".dockerignore".to_string(), generator.dockerignore());
    }
    match options.readme_language {
        ReadmeLanguage::En => {
            files.insert("README.md".to_string(), generator.readme(false));
        }
        ReadmeLanguage::Fa => {
            files.insert("README.md".to_string(), generator.readme(true));
        }
        ReadmeLanguage::Both => {
            files.insert("README.md".to_string(), generator.readme(false));
            files.insert("README.fa.md".to_string(), generator.readme(true));
        }
    }

    Ok(files
        .into_iter()
        .map(|(path, content)| ExportFile { path, content })
        .collect())
}

pub fn generate(ir: &ProjectIr, options: &ExportOptions) -> Result<Vec<ExportFile>, ExportError> {
    if ir.ir_version != IR_VERSION {
        return Err(ExportError::InvalidIr(validate_project(ir)));
    }
    export_project(ir, options)
}

pub fn generate_json(ir_json: &str, options_json: &str) -> String {
    generate_response(ir_json, options_json, generate)
}

pub fn contract_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg(test)]
mod tests {
    use super::*;
    use botforge_ir::ALL_BLOCK_TYPES;

    #[test]
    fn exposes_package_version() {
        assert_eq!(contract_version(), "5.0.0");
    }

    #[test]
    fn supports_every_catalog_block_type() {
        for block_type in ALL_BLOCK_TYPES {
            assert!(supports_block(block_type), "missing {block_type}");
        }
    }
}
