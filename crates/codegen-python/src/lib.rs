use std::collections::{BTreeMap, HashMap, HashSet};
use std::fmt::Write as _;

use botforge_export_common::database::{
    database_enabled, database_plan, has_economy_blocks, migration_preservation_check, seed_sql,
    SqlEngine,
};
use botforge_export_common::miniapp::{has_mini_app_blocks, render_miniapp_html};
use botforge_export_common::ops::admin_panel_html;
use botforge_export_common::services::{
    external_env_names, has_ai_blocks, has_analytics_blocks, has_email_blocks, has_error_blocks,
    has_external_blocks, has_json_blocks, has_scene_blocks, has_sleep_blocks, has_timing_blocks,
    is_external_block,
};
use botforge_export_common::supply_chain::render_sbom;
use botforge_ir::{
    block_spec, validate_project, DatabaseColumn, IrBlock, ProjectIr, SocketType, IR_VERSION,
};
use serde_json::Value;

pub const AIOGRAM_VERSION: &str = "3.34.0";

/// Pinned minimal runtime closure for aiogram 3.34.0 (regenerate with pip-compile).
const PYTHON_LOCK_PACKAGES: &[(&str, &str)] = &[
    ("aiofiles", "25.1.0"),
    ("aiogram", AIOGRAM_VERSION),
    ("aiohappyeyeballs", "2.7.1"),
    ("aiohttp", "3.14.5"),
    ("aiosignal", "1.4.0"),
    ("annotated-types", "0.8.0"),
    ("attrs", "26.1.0"),
    ("certifi", "2026.11.20"),
    ("frozenlist", "1.8.0"),
    ("idna", "3.22"),
    ("magic-filter", "1.0.12"),
    ("multidict", "7.3.0"),
    ("propcache", "0.5.4"),
    ("pydantic", "2.14.4"),
    ("pydantic_core", "2.50.5"),
    ("typing-inspection", "0.4.5"),
    ("typing_extensions", "4.16.0"),
    ("yarl", "1.25.1"),
];

fn python_lock_file() -> String {
    let mut out = String::from(
        "# Pinned transitive runtime lock for aiogram 3.34.0. Regenerate with pip-compile.\n",
    );
    for (name, version) in PYTHON_LOCK_PACKAGES {
        out.push_str(&format!("{name}=={version}\n"));
    }
    out
}

fn python_sbom(project_name: &str) -> String {
    let components: Vec<(String, String, String)> = PYTHON_LOCK_PACKAGES
        .iter()
        .map(|(name, version)| {
            (
                (*name).to_string(),
                (*version).to_string(),
                format!("pkg:pypi/{name}@{version}"),
            )
        })
        .collect();
    render_sbom(project_name, &components)
}

pub fn supports_block(block_type: &str) -> bool {
    let supported = [
        "approve_post",
        "ban_user",
        "boolean_literal",
        "broadcast_message",
        "content_stats",
        "delete_message",
        "edit_message",
        "event_button",
        "event_command",
        "event_file",
        "event_join",
        "event_message",
        "event_mini_app",
        "event_photo",
        "event_poll",
        "event_reaction",
        "event_schedule",
        "list_create",
        "list_length",
        "logic_compare_number",
        "logic_if",
        "logic_not",
        "math_add",
        "message_text",
        "mini_app_score",
        "mute_user",
        "number_get",
        "number_literal",
        "number_set",
        "pin_message",
        "queue_post",
        "received_message",
        "reply_to_message",
        "schedule_post",
        "send_buttons",
        "send_channel_post",
        "send_mini_app",
        "send_media",
        "send_message",
        "send_reply_keyboard",
        "set_role",
        "subscribe_user",
        "table_row",
        "table_save",
        "text_contains",
        "text_join",
        "text_literal",
        "user_id",
        "user_is_admin",
        "user_name",
        "user_sender",
        "warn_user",
        "db_set",
        "db_update",
        "db_get",
        "db_delete",
        "db_clear",
        "db_count",
        "db_sort",
        "db_rank",
        "text_equals",
        "number_to_text",
        "game_coins",
        "game_xp",
        "game_level",
        "game_lives",
        "game_set_lives",
        "game_add_xp",
        "game_reward_once",
        "game_daily_reward",
        "shop_buy",
        "shop_purchase_ok",
        "shop_inventory_count",
        "shop_inventory_add",
        "shop_inventory_remove",
        "shop_sales_report",
        "shop_receipt",
        "shop_payment_status",
        "shop_set_payment_status",
        "http_get",
        "http_post",
        "http_request_advanced",
        "api_response",
        "api_ok",
        "api_status",
        "api_error",
        "ai_chat",
        "ai_summarize",
        "ai_translate",
        "ai_classify",
        "ai_rag_answer",
        "ai_moderate",
        "ai_intent",
        "memory_save",
        "memory_recall",
        "rss_fetch",
        "rss_latest",
        "send_email",
        "discord_webhook",
        "discord_embed",
        "json_get",
        "json_make",
        "scene_set_background",
        "sprite_create",
        "sprite_move",
        "sprite_touching",
        "sprite_position",
        "scene_add_score",
        "scene_score",
        "try_catch",
        "retry_backoff",
        "fallback_reply",
        "dead_letter",
        "delay_ms",
        "schedule_job",
        "schedule_reminder",
        "webapp_data_save",
        "rate_limit",
        "debounce",
        "per_user_lock",
        "assert_condition",
        "regex_matches",
        "text_sanitize",
        "text_mask",
        "analytics_track",
        "analytics_funnel",
        "analytics_count",
        "analytics_dau",
        "analytics_error_rate",
    ];
    supported.contains(&block_type)
}

pub use botforge_export_common::{
    CommentsLanguage, ExportError, ExportFile, ExportOptions, ExportResponse, FolderStructure,
    OutputMode, ReadmeLanguage, TransportMode,
};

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

const MINI_APP_VALIDATOR_PY: &str = r#"    @staticmethod
    def validate_mini_app_data(raw: str | None) -> int | float:
        if not isinstance(raw, str) or len(raw) == 0 or len(raw) > 2048:
            return 0
        try:
            parsed = json.loads(raw)
        except (ValueError, TypeError):
            return 0
        if not isinstance(parsed, dict):
            return 0
        if parsed.get("v") != 1 or parsed.get("game") != "tap":
            return 0
        score = parsed.get("score")
        duration = parsed.get("duration")
        if isinstance(score, bool) or not isinstance(score, int) or score < 0 or score > 100000:
            return 0
        if isinstance(duration, bool) or not isinstance(duration, int) or duration < 5 or duration > 120:
            return 0
        return score

"#;

const PYTHON_EXTERNAL_HELPERS: &str = r##"    def _set_external_result(self, ok: bool, status: int, response: str, error: str) -> None:
        self._api_ok = ok
        self._api_status = status
        self._api_response = response
        self._api_error = error

    async def _external_http(
        self,
        method: str,
        url: str,
        body: str = "",
        headers_text: str = "",
        bearer_env: str = "none",
    ) -> tuple[bool, int, str, str]:
        if os.environ.get("BOTFORGE_OFFLINE", "").strip() == "1":
            return (
                False,
                0,
                "",
                "Offline mode is on. Turn off BOTFORGE_OFFLINE in .env to call external services.",
            )
        try:
            min_interval = max(
                0.0, float(os.environ.get("BOTFORGE_EXTERNAL_MIN_INTERVAL", "0.25"))
            )
        except ValueError:
            min_interval = 0.25
        now = time.monotonic()
        if self._last_external_at and now - self._last_external_at < min_interval:
            await asyncio.sleep(min_interval - (now - self._last_external_at))
        self._last_external_at = time.monotonic()
        headers: dict[str, str] = {}
        for raw_line in headers_text.splitlines():
            line = raw_line.strip()
            if not line or line.lower() == "none" or ":" not in line:
                continue
            name, value = line.split(":", 1)
            headers[name.strip()] = value.strip()
        auth_env = bearer_env.strip()
        if auth_env and auth_env.lower() != "none":
            token = os.environ.get(auth_env, "").strip()
            if not token or token.startswith("replace-me"):
                return False, 0, "", f"Missing API key. Set {auth_env} in .env."
            headers["Authorization"] = f"Bearer {token}"
        data = body.encode("utf-8") if method not in ("GET", "HEAD") and body else None
        if data is not None and not any(name.lower() == "content-type" for name in headers):
            headers["Content-Type"] = "application/json"
        last_status = 0
        last_error = "Could not reach the service. Check your internet connection and the URL."
        for attempt in range(2):
            request = urllib.request.Request(url, data=data, headers=headers, method=method)
            try:
                with urllib.request.urlopen(request, timeout=10) as response:
                    status = int(response.status)
                    text = response.read(50000).decode("utf-8", errors="replace")
                    return True, status, text, ""
            except urllib.error.HTTPError as error:
                last_status = int(error.code)
                if (last_status == 429 or last_status >= 500) and attempt == 0:
                    await asyncio.sleep(0.3)
                    continue
                if last_status in (401, 403):
                    key_name = auth_env if auth_env else "API_KEY"
                    return False, last_status, "", f"The service rejected the key. Check {key_name} in .env."
                if last_status == 404:
                    return False, last_status, "", "The service address was not found. Check the URL."
                if last_status == 429:
                    return False, last_status, "", "The service is busy right now. Please try again shortly."
                if last_status >= 500:
                    return False, last_status, "", "The service is temporarily unavailable. Please try again shortly."
                return False, last_status, "", f"The service returned status {last_status}."
            except Exception:
                if attempt == 0:
                    await asyncio.sleep(0.3)
                    continue
                return False, last_status, "", last_error
        return False, last_status, "", last_error

    async def _api_call(
        self,
        method: str,
        url: str,
        body: str = "",
        headers: str = "",
        auth_env: str = "none",
    ) -> None:
        ok, status, response, error = await self._external_http(
            method.upper(), url, body, headers, auth_env
        )
        self._set_external_result(ok, status, response, error)

    async def _ai_call(self, kind: str, text: str, model: str, option: str = "") -> str:
        first_label = option.split(",")[0].strip() if option else ""
        if kind == "chat":
            fallback = ""
            prompt = text
        elif kind == "summarize":
            fallback = text
            prompt = f"Summarize in at most {option} words. Reply with only the summary:\n{text}"
        elif kind == "translate":
            fallback = text
            prompt = f"Translate to {option}. Reply with only the translation:\n{text}"
        else:
            fallback = first_label or "unknown"
            prompt = f"Classify into one of these labels: {option}. Reply with only the label:\n{text}"
        max_calls = int(os.environ.get("BOTFORGE_AI_MAX_CALLS", "40") or "40")
        self._ai_calls = getattr(self, "_ai_calls", 0)
        if self._ai_calls >= max(1, max_calls):
            self._set_external_result(False, 0, fallback, "AI call cap reached. Try again later.")
            return fallback
        self._ai_calls += 1
        api_key = os.environ.get("BOTFORGE_AI_API_KEY", "").strip()
        if not api_key or api_key.startswith("replace-me"):
            self._set_external_result(
                False, 0, fallback, "AI is not configured. Add BOTFORGE_AI_API_KEY to .env."
            )
            return fallback
        base_url = (
            os.environ.get("BOTFORGE_AI_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")
            or "https://api.openai.com/v1"
        )
        payload = json.dumps(
            {
                "model": model or "gpt-4o-mini",
                "messages": [
                    {"role": "system", "content": "You are a helpful assistant for a Telegram bot."},
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0,
            }
        )
        ok, status, response, error = await self._external_http(
            "POST",
            f"{base_url}/chat/completions",
            payload,
            "Accept: application/json",
            "BOTFORGE_AI_API_KEY",
        )
        if not ok:
            self._set_external_result(False, status, fallback, error)
            return fallback
        try:
            parsed = json.loads(response)
            content = parsed["choices"][0]["message"]["content"]
            if not isinstance(content, str):
                raise ValueError("content")
            content = content.strip()
            self._set_external_result(True, status, content, "")
            return content
        except Exception:
            self._set_external_result(
                False, status, fallback, "AI returned an unexpected answer. Try again."
            )
            return fallback

    async def _ai_rag_answer(self, question: str, max_chunks: str, model: str) -> str:
        tokens = [token.strip(".,!?;:()[]{}\"'") for token in question.lower().split()]
        tokens = [token for token in tokens if len(token) >= 2]
        rows = []
        for key, value in self.tables.items():
            if not (key.startswith("rag:") or key.startswith("doc:")):
                continue
            haystack = f"{key} {value}".lower()
            score = sum(1 for token in tokens if token in haystack)
            if score > 0:
                rows.append((score, key, value))
        rows.sort(key=lambda item: (-item[0], item[1]))
        try:
            limit = max(1, min(10, int(float(max_chunks or "3"))))
        except ValueError:
            limit = 3
        selected = rows[:limit]
        context = " | ".join(value for _score, _key, value in selected)
        fallback = selected[0][2] if selected else "I could not find that yet."
        if not context:
            self._set_external_result(True, 200, fallback, "")
            return fallback
        prompt = f"Answer using only this bot data. If missing, say you do not know.\nData: {context}\nQuestion: {question}"
        result = await self._ai_call("chat", prompt, model)
        if not self._api_ok:
            self._set_external_result(False, self._api_status, fallback, self._api_error)
            return fallback
        return result

    async def _ai_moderate(self, text: str, blocked_words: str) -> None:
        words = [word.strip().lower() for word in blocked_words.split(",") if word.strip()]
        blocked = any(word in text.lower() for word in words)
        self._set_external_result(
            not blocked,
            400 if blocked else 200,
            "block" if blocked else "allow",
            "Message blocked by moderation." if blocked else "",
        )

    async def _ai_intent(self, text: str, intents: str) -> None:
        labels = [item.strip().lower() for item in intents.split(",") if item.strip()]
        keywords = {
            "greeting": ["hi", "hello", "hey", "salam", "سلام", "درود"],
            "help": ["help", "support", "how", "کمک", "راهنما"],
            "buy": ["buy", "price", "order", "cart", "خرید", "قیمت", "سفارش"],
            "bye": ["bye", "goodbye", "خداحافظ"],
        }
        lowered = text.lower()
        matched = "other"
        for intent in labels:
            if any(keyword in lowered for keyword in keywords.get(intent, [intent])):
                matched = intent
                break
        self._set_external_result(True, 200, matched, "")

    def _memory_save(self, key: str, value: str) -> None:
        storage_key = "memory:" + str(self._current_user.id) + ":" + (key or "note").strip().lower()
        self.tables[storage_key] = value

    async def _send_email(self, to: str, subject: str, body_text: str) -> None:
        api_key = os.environ.get("BOTFORGE_EMAIL_API_KEY", "").strip()
        if not api_key or api_key.startswith("replace-me"):
            self._set_external_result(
                False, 0, "", "Email is not configured. Add BOTFORGE_EMAIL_API_KEY to .env."
            )
            return
        sender = (
            os.environ.get("BOTFORGE_EMAIL_FROM", "bot@example.com").strip() or "bot@example.com"
        )
        api_url = (
            os.environ.get("BOTFORGE_EMAIL_API_URL", "https://api.resend.com/emails").strip()
            or "https://api.resend.com/emails"
        )
        payload = json.dumps({"from": sender, "to": to, "subject": subject, "text": body_text})
        ok, status, response, error = await self._external_http(
            "POST", api_url, payload, "Accept: application/json", "BOTFORGE_EMAIL_API_KEY"
        )
        self._set_external_result(ok, status, response, error)

    async def _rss_fetch(self, url: str) -> None:
        ok, status, response, error = await self._external_http(
            "GET", url, "", "Accept: application/rss+xml, application/xml, text/xml", "none"
        )
        self._set_external_result(ok, status, response, error)
        if not ok:
            self._rss_latest = ""
            return
        match = re.search(
            r"<(?:item|entry)[^>]*>.*?<title[^>]*>(.*?)</title>",
            response,
            re.IGNORECASE | re.DOTALL,
        )
        if not match:
            self._rss_latest = ""
            return
        title = match.group(1).strip()
        title = re.sub(r"^<!\[CDATA\[(.*?)\]\]>$", r"\1", title, flags=re.DOTALL)
        title = re.sub(r"<[^>]+>", "", title).strip()
        self._rss_latest = title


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

fn py_string(value: &str) -> String {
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
        let mut text = format!("{value}");
        if !text.contains('.') && !text.contains('e') {
            text.push_str(".0");
        }
        text
    }
}

fn py_type(socket: SocketType) -> &'static str {
    match socket {
        SocketType::Text => "str",
        SocketType::Number => "int | float",
        SocketType::Boolean => "bool",
        SocketType::User => "User",
        SocketType::Message => "IncomingMessage",
        SocketType::List => "list[str]",
        SocketType::Table => "TableRow",
    }
}

fn default_for(socket: SocketType) -> &'static str {
    match socket {
        SocketType::Text => "\"\"",
        SocketType::Number => "0",
        SocketType::Boolean => "False",
        SocketType::User => "None",
        SocketType::Message => "None",
        SocketType::List => "[]",
        SocketType::Table => "None",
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

fn is_python_keyword(value: &str) -> bool {
    matches!(
        value,
        "False"
            | "None"
            | "True"
            | "and"
            | "as"
            | "assert"
            | "async"
            | "await"
            | "break"
            | "class"
            | "continue"
            | "def"
            | "del"
            | "elif"
            | "else"
            | "except"
            | "finally"
            | "for"
            | "from"
            | "global"
            | "if"
            | "import"
            | "in"
            | "is"
            | "lambda"
            | "nonlocal"
            | "not"
            | "or"
            | "pass"
            | "raise"
            | "return"
            | "try"
            | "while"
            | "with"
            | "yield"
    )
}

fn python_module_name(name: &str) -> String {
    let mut slug = sanitize_identifier(name, "");
    if slug.starts_with(|character: char| character.is_ascii_digit()) {
        slug = format!("bot_{slug}");
    }
    if is_python_keyword(&slug) {
        slug = format!("{slug}_bot");
    }
    slug
}

impl<'a> Generator<'a> {
    fn new(ir: &'a ProjectIr, options: &'a ExportOptions) -> Self {
        let by_id: HashMap<&str, &IrBlock> = ir
            .blocks
            .iter()
            .map(|block| (block.id.as_str(), block))
            .collect();

        let mut used_names: HashSet<String> = HashSet::new();
        let mut names = HashMap::new();
        for block in &ir.blocks {
            let base = sanitize_identifier(&block.id, "b_");
            let mut candidate = base.clone();
            let mut counter = 2;
            while !used_names.insert(candidate.clone()) {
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

        let slug = python_module_name(&ir.name);
        let package = python_module_name(&ir.name);
        Self {
            ir,
            options,
            by_id,
            names,
            reachable,
            events,
            package,
            slug,
        }
    }

    fn comment(&self, english: &str, persian: &str) -> String {
        match self.options.comments_language {
            CommentsLanguage::En => format!("# {english}"),
            CommentsLanguage::Fa => format!("# {persian}"),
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

    fn value_call(&self, block: &IrBlock, input: &str) -> Option<String> {
        self.input_target(block, input)
            .map(|target| format!("self._value_{}()", self.name(&target.id)))
    }

    fn value_call_or(&self, block: &IrBlock, input: &str, socket: SocketType) -> String {
        self.value_call(block, input)
            .unwrap_or_else(|| default_for(socket).to_string())
    }

    fn tail(&self, block: &IrBlock, out: &mut String, indent: &str) {
        if let Some(next_id) = &block.next {
            if self.reachable.contains(next_id.as_str())
                && self.by_id.contains_key(next_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}await self._run_{}(transport)",
                    self.name(next_id)
                );
            }
        }
    }

    fn database_code(&self, with_imports: bool) -> String {
        let Some(plan) = database_plan(self.ir) else {
            return String::new();
        };
        let mut out = String::new();
        if with_imports {
            out.push_str("import os\nimport sqlite3\n\n");
        }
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
                "# Migration SQL targets PostgreSQL; see README for DATABASE_URL setup.\n",
            );
        }
        out.push_str("MIGRATIONS = [\n");
        for migration in &plan.migrations {
            out.push_str("    {\n");
            let _ = writeln!(out, "        \"id\": {},", py_string(&migration.id));
            let _ = writeln!(
                out,
                "        \"description\": {},",
                py_string(&migration.description)
            );
            let _ = writeln!(out, "        \"sql\": {},", py_string(&migration.sql));
            out.push_str("    },\n");
        }
        out.push_str("]\n\n\n");
        out.push_str(r##"class Database:
    def __init__(self, path: str = "botforge.db", auto_migrate: bool = True) -> None:
        if path != ":memory:":
            parent = os.path.dirname(path)
            if parent:
                os.makedirs(parent, exist_ok=True)
        self.path = path
        self._connection = sqlite3.connect(path, check_same_thread=False)
        self._connection.row_factory = sqlite3.Row
        if auto_migrate:
            self.migrate()

    def migrate(self) -> None:
        self.migrate_until(len(MIGRATIONS))

    def migrate_until(self, script_count: int) -> None:
        cursor = self._connection.cursor()
        cursor.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
        )
        for migration in MIGRATIONS[:script_count]:
            cursor.execute("SELECT 1 FROM schema_migrations WHERE id = ?", (migration["id"],))
            if cursor.fetchone() is not None:
                continue
            cursor.executescript(migration["sql"])
            cursor.execute(
                "INSERT INTO schema_migrations (id, applied_at) VALUES (?, datetime('now'))",
                (migration["id"],),
            )
        self._connection.commit()

    def set(self, key: str, value: str, number: int | float) -> None:
        self._connection.execute(
            "INSERT INTO data_items (key, value, number) VALUES (?, ?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value, number = excluded.number",
            (key, value, float(number)),
        )
        self._connection.commit()

    def update(self, key: str, value: str, number: int | float) -> None:
        self._connection.execute(
            "UPDATE data_items SET value = ?, number = ? WHERE key = ?",
            (value, float(number), key),
        )
        self._connection.commit()

    def get(self, key: str) -> str:
        row = self._connection.execute("SELECT value FROM data_items WHERE key = ?", (key,)).fetchone()
        return str(row["value"]) if row is not None else ""

    def delete(self, key: str) -> None:
        self._connection.execute("DELETE FROM data_items WHERE key = ?", (key,))
        self._connection.commit()

    def clear(self) -> None:
        self._connection.execute("DELETE FROM data_items")
        self._connection.commit()

    def count(self) -> int:
        row = self._connection.execute("SELECT COUNT(*) AS total FROM data_items").fetchone()
        return int(row["total"]) if row is not None else 0

    def sort(self, direction: str = "desc") -> list[str]:
        order = "ASC" if direction == "asc" else "DESC"
        rows = self._connection.execute(
            f"SELECT key FROM data_items ORDER BY number {order}, key ASC"
        ).fetchall()
        return [str(row["key"]) for row in rows]

    def rank(self, key: str) -> int:
        row = self._connection.execute("SELECT number FROM data_items WHERE key = ?", (key,)).fetchone()
        if row is None:
            return 0
        better = self._connection.execute(
            "SELECT COUNT(*) AS total FROM data_items WHERE number > ?", (row["number"],)
        ).fetchone()
        return int(better["total"]) + 1 if better is not None else 1

    def execute_raw(self, sql: str, params: tuple = ()) -> None:
        self._connection.execute(sql, params)
        self._connection.commit()

    def fetch_one_raw(self, sql: str, params: tuple = ()) -> dict | None:
        row = self._connection.execute(sql, params).fetchone()
        return dict(row) if row is not None else None

    def table_columns(self, table: str) -> list[str]:
        rows = self._connection.execute(f"PRAGMA table_info('{table}')").fetchall()
        return [str(row["name"]) for row in rows]

    @staticmethod
    def _format_number(value: float) -> str:
        return f"{value:g}"

    def _ensure_wallet(self, user_id: str) -> None:
        self._connection.execute(
            "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)",
            (user_id,),
        )
        self._connection.commit()

    def coins(self, user_id: str) -> float:
        self._ensure_wallet(user_id)
        row = self._connection.execute("SELECT coins FROM wallets WHERE user_id = ?", (user_id,)).fetchone()
        return float(row["coins"]) if row is not None else 0.0

    def xp(self, user_id: str) -> float:
        self._ensure_wallet(user_id)
        row = self._connection.execute("SELECT xp FROM wallets WHERE user_id = ?", (user_id,)).fetchone()
        return float(row["xp"]) if row is not None else 0.0

    def level(self, user_id: str) -> float:
        return float(1 + int(self.xp(user_id) // 100))

    def lives(self, user_id: str) -> float:
        self._ensure_wallet(user_id)
        row = self._connection.execute("SELECT lives FROM wallets WHERE user_id = ?", (user_id,)).fetchone()
        return float(row["lives"]) if row is not None else 3.0

    def set_lives(self, user_id: str, lives: float) -> None:
        self._ensure_wallet(user_id)
        self._connection.execute("UPDATE wallets SET lives = ? WHERE user_id = ?", (float(lives), user_id))
        self._connection.commit()

    def add_xp(self, user_id: str, amount: float) -> None:
        self._ensure_wallet(user_id)
        self._connection.execute("UPDATE wallets SET xp = xp + ? WHERE user_id = ?", (float(amount), user_id))
        self._connection.commit()

    def reward_once(self, user_id: str, claim: str, amount: float) -> bool:
        cursor = self._connection.cursor()
        cursor.execute("BEGIN IMMEDIATE")
        try:
            result = cursor.execute(
                "INSERT OR IGNORE INTO reward_claims (user_id, claim, claimed_at) VALUES (?, ?, datetime('now'))",
                (user_id, claim),
            )
            if result.rowcount == 0:
                self._connection.rollback()
                return False
            cursor.execute(
                "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)",
                (user_id,),
            )
            cursor.execute(
                "UPDATE wallets SET coins = coins + ? WHERE user_id = ?",
                (float(amount), user_id),
            )
            self._connection.commit()
            return True
        except Exception:
            self._connection.rollback()
            raise

    def daily_reward(self, user_id: str, amount: float) -> bool:
        row = self._connection.execute("SELECT date('now') AS today").fetchone()
        today = str(row["today"]) if row is not None else ""
        return self.reward_once(user_id, f"daily:{today}", amount)

    def buy(self, user_id: str, item: str, price: float) -> bool:
        cursor = self._connection.cursor()
        cursor.execute("BEGIN IMMEDIATE")
        try:
            cursor.execute(
                "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)",
                (user_id,),
            )
            result = cursor.execute(
                "UPDATE wallets SET coins = coins - ? WHERE user_id = ? AND coins >= ?",
                (float(price), user_id, float(price)),
            )
            if price < 0 or result.rowcount == 0:
                self._connection.rollback()
                return False
            cursor.execute(
                "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, 1) "
                "ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + 1",
                (user_id, item),
            )
            cursor.execute(
                "INSERT INTO orders (user_id, item, price, status, created_at) "
                "VALUES (?, ?, ?, 'paid', datetime('now'))",
                (user_id, item, float(price)),
            )
            self._connection.commit()
            return True
        except Exception:
            self._connection.rollback()
            raise

    def inventory_add(self, user_id: str, item: str, quantity: float) -> None:
        if quantity <= 0:
            return
        self._connection.execute(
            "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, ?) "
            "ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + excluded.quantity",
            (user_id, item, float(quantity)),
        )
        self._connection.commit()

    def inventory_remove(self, user_id: str, item: str, quantity: float) -> bool:
        if quantity <= 0:
            return False
        cursor = self._connection.execute(
            "UPDATE inventory SET quantity = quantity - ? "
            "WHERE user_id = ? AND item = ? AND quantity >= ?",
            (float(quantity), user_id, item, float(quantity)),
        )
        self._connection.commit()
        return cursor.rowcount > 0

    def inventory_count(self, user_id: str, item: str) -> float:
        row = self._connection.execute(
            "SELECT quantity FROM inventory WHERE user_id = ? AND item = ?",
            (user_id, item),
        ).fetchone()
        return float(row["quantity"]) if row is not None else 0.0

    def sales_report(self) -> str:
        row = self._connection.execute(
            "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, "
            "COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders"
        ).fetchone()
        if row is None:
            return "orders=0, revenue=0, paid=0"
        return f"orders={int(row['orders'])}, revenue={self._format_number(float(row['revenue']))}, paid={int(row['paid'])}"

    def admin_summary(self) -> dict:
        try:
            row = self._connection.execute(
                "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, "
                "COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders"
            ).fetchone()
            if row is None:
                return {"orders": 0, "revenue": 0.0, "paid": 0}
            return {"orders": int(row["orders"]), "revenue": float(row["revenue"]), "paid": int(row["paid"])}
        except Exception:
            return {"orders": 0, "revenue": 0.0, "paid": 0}

    def backup_snapshot(self) -> dict:
        snapshot: dict = {}
        try:
            tables = self._connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
            for table in tables:
                name = str(table["name"])
                quoted = name.replace('"', '""')
                rows = self._connection.execute(f'SELECT * FROM "{quoted}"').fetchall()
                snapshot[name] = [dict(row) for row in rows]
        except Exception:
            return {}
        return snapshot

    def last_receipt(self, user_id: str) -> str:
        row = self._connection.execute(
            "SELECT id, item, price FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1",
            (user_id,),
        ).fetchone()
        if row is None:
            return ""
        return f"Order #{int(row['id'])}: {row['item']} x1 = {self._format_number(float(row['price']))} coins"

    def last_payment_status(self, user_id: str) -> str:
        row = self._connection.execute(
            "SELECT status FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1",
            (user_id,),
        ).fetchone()
        return str(row["status"]) if row is not None else "none"

    def set_payment_status(self, user_id: str, status: str) -> None:
        self._connection.execute(
            "UPDATE orders SET status = ? WHERE id = (SELECT MAX(id) FROM orders WHERE user_id = ?)",
            (status, user_id),
        )
        self._connection.commit()


"##);
        out
    }

    fn runtime_code(&self) -> String {
        let mut out = String::new();
        out.push_str("from __future__ import annotations\n\n");
        out.push_str("from dataclasses import dataclass\n");
        out.push_str("from typing import Protocol, Sequence\n\n\n");
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Small data types shared by the generated bot logic.",
                "تایپ‌های داده کوچک مشترک برای منطق ربات تولیدشده."
            )
        );
        out.push_str("@dataclass\nclass User:\n    id: int\n    name: str\n    username: str = \"\"\n    is_admin: bool = False\n\n\n");
        out.push_str("@dataclass\nclass Button:\n    text: str\n    payload: str\n\n\n");
        out.push_str("@dataclass\nclass TableRow:\n    key: str\n    value: str\n\n\n");
        out.push_str("@dataclass\nclass IncomingMessage:\n    id: str\n    text: str\n    sender: User\n\n\n");
        out.push_str(
            "class Transport(Protocol):\n    async def send_message(\n        self,\n        text: str,\n        buttons: Sequence[Button] | None = None,\n        reply_to: str | None = None,\n    ) -> None: ...\n",
        );
        out.push_str(
            "    async def send_mini_app(self, text: str, url: str, button: str) -> None: ...\n",
        );
        out.push_str(
            "    async def send_media(self, kind: str, url: str, caption: str) -> None: ...\n",
        );
        out.push_str(
            "    async def send_keyboard(self, text: str, buttons: Sequence[str]) -> None: ...\n",
        );
        out.push_str("    async def edit_message(self, message_id: str, text: str) -> None: ...\n");
        out.push_str("    async def delete_message(self, message_id: str) -> None: ...\n");
        out.push_str("    async def pin_message(self, message_id: str) -> None: ...\n");
        out.push_str("    async def send_to_channel(self, chat_id: str, text: str) -> None: ...\n");
        out.push_str("    async def warn_user(self, user: User, reason: str) -> None: ...\n");
        out.push_str(
            "    async def mute_user(self, user: User, minutes: int | float) -> None: ...\n",
        );
        out.push_str("    async def ban_user(self, user: User, reason: str) -> None: ...\n");
        out.push_str("    async def set_role(self, user: User, role: str) -> None: ...\n");
        out
    }

    fn logic_code(&self, runtime_import: Option<&str>) -> String {
        let mut out = String::new();
        let db_enabled = database_enabled(self.ir);
        let external = has_external_blocks(self.ir);
        let mini_app = has_mini_app_blocks(self.ir);
        let error_blocks = has_error_blocks(self.ir);
        let sleep_blocks = has_sleep_blocks(self.ir);
        let timing_blocks = has_timing_blocks(self.ir);
        if let Some(import) = runtime_import {
            let _ = writeln!(out, "{import}");
            out.push_str("import json\nimport re\nimport time\n");
            if external {
                out.push_str("import asyncio\nimport json\nimport os\nimport re\nimport time\nimport urllib.error\nimport urllib.request\n");
            } else {
                if sleep_blocks {
                    out.push_str("import asyncio\n");
                }
                if timing_blocks {
                    out.push_str("import time\n");
                }
                if db_enabled || has_json_blocks(self.ir) || mini_app {
                    if db_enabled {
                        out.push_str("import os\n");
                    }
                    if has_json_blocks(self.ir) || mini_app {
                        out.push_str("import json\n");
                    }
                }
            }
            if db_enabled {
                match self.options.output_mode {
                    OutputMode::SingleFile => {}
                    OutputMode::MultiFile => match self.options.structure {
                        FolderStructure::Package => {
                            out.push_str("from .database import Database\n")
                        }
                        FolderStructure::Flat => out.push_str("from database import Database\n"),
                    },
                }
            }
            out.push('\n');
        }
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Bot logic generated from BotForge Studio IR. Edit it freely.",
                "منطق ربات تولیدشده از IR استودیو BotForge. آزادانه ویرایشش کن."
            )
        );
        out.push_str("class Logic:\n");
        if db_enabled {
            out.push_str("    def __init__(self, database_path: str | None = None) -> None:\n");
            out.push_str("        self._database = Database(database_path or os.environ.get(\"BOTFORGE_DB_PATH\", \"botforge.db\"))\n");
            out.push_str("        self._last_purchase_ok = False\n");
        } else {
            out.push_str("    def __init__(self) -> None:\n");
        }
        out.push_str("        self.variables: dict[str, int | float] = {}\n");
        out.push_str("        self.tables: dict[str, str] = {}\n");
        out.push_str("        self._updates_count = 0\n");
        out.push_str("        self._errors_count = 0\n");
        out.push_str("        self._recent_errors: list[str] = []\n");
        out.push_str("        self._known_users: dict[int, User] = {}\n");
        out.push_str("        self._current_user = User(id=0, name=\"\")\n");
        out.push_str("        self._incoming = IncomingMessage(id=\"\", text=\"\", sender=self._current_user)\n");
        out.push_str("        self._message_counter = 0\n");
        if error_blocks {
            out.push_str("        self._last_error = \"\"\n");
        }
        if mini_app {
            out.push_str("        self._mini_app_score = 0\n");
        }
        if external {
            out.push_str("        self._api_ok = False\n");
            out.push_str("        self._api_status = 0\n");
            out.push_str("        self._api_response = \"\"\n");
            out.push_str("        self._api_error = \"\"\n");
            out.push_str("        self._rss_latest = \"\"\n");
            out.push_str("        self._last_external_at = 0.0\n");
        }
        if has_scene_blocks(self.ir) {
            out.push_str("        self._scene_background = \"#fff8f2\"\n");
            out.push_str("        self._sprites: dict[str, dict[str, float]] = {}\n");
            out.push_str("        self._scene_score = 0.0\n");
        }
        out.push('\n');
        if external {
            out.push_str(PYTHON_EXTERNAL_HELPERS);
        }
        if mini_app {
            out.push_str(MINI_APP_VALIDATOR_PY);
        }
        let analytics_methods = r#"    @staticmethod
    def _analytics_hash(value: str) -> str:
        hashed = 2166136261
        for byte in str(value).encode("utf-8"):
            hashed = ((hashed ^ byte) * 16777619) & 0xFFFFFFFF
        return f"{hashed:08x}"

    @staticmethod
    def _analytics_day() -> int:
        return int(time.time() // 86400)

    def _analytics_summary(self) -> dict:
        day = self._analytics_day()
        dau = sum(1 for key in self.tables if key.startswith(f"analytics:dau:{day}:"))
        events = {}
        funnel = []
        for key, value in self.tables.items():
            if key.startswith("analytics:event:"):
                try:
                    events[key[len("analytics:event:"):]] = int(float(value or 0))
                except ValueError:
                    events[key[len("analytics:event:"):]] = 0
            elif key.startswith("analytics:funnel:"):
                rest = key[len("analytics:funnel:"):]
                order_text, _, step = rest.partition(":")
                try:
                    order = int(order_text)
                    count = int(float(value or 0))
                except ValueError:
                    order, count = 0, 0
                funnel.append({"order": order, "step": step, "count": count})
        funnel.sort(key=lambda item: (item["order"], item["step"]))
        rate = round(self._errors_count * 100.0 / self._updates_count, 2) if self._updates_count else 0.0
        return {"dau": dau, "events": events, "funnel": funnel, "errorRate": rate}

"#;
        let _ = has_analytics_blocks(self.ir);
        out.push_str(analytics_methods);
        out.push_str("    async def handle_message(\n        self,\n        text: str,\n        user: User,\n        transport: Transport,\n        *,\n        is_button: bool = False,\n        mini_app_data: str | None = None,\n    ) -> None:\n");
        out.push_str("        is_mini_app = mini_app_data is not None\n");
        if mini_app {
            out.push_str("        self._mini_app_score = self.validate_mini_app_data(mini_app_data) if is_mini_app else 0.0\n");
        }
        out.push_str("        self._message_counter += 1\n");
        out.push_str("        self._updates_count += 1\n");
        out.push_str("        if user.id != 0:\n            self._known_users[user.id] = user\n            while len(self._known_users) > 5000:\n                self._known_users.pop(next(iter(self._known_users)))\n");
        out.push_str("        self._current_user = user\n");
        if error_blocks {
            out.push_str("        self._last_error = \"\"\n");
        }
        out.push_str("        self._incoming = IncomingMessage(\n            id=f\"msg-{self._message_counter}\",\n            text=text,\n            sender=user,\n        )\n");
        out.push_str("        stripped = text.strip()\n");
        out.push_str("        command = stripped.split()[0] if stripped else \"\"\n");

        if self.events.is_empty() {
            let _ = writeln!(
                out,
                "        {}",
                self.comment(
                    "No event blocks in this project yet.",
                    "هنوز هیچ بلوک رویدادی در این پروژه نیست."
                )
            );
            out.push_str("        return\n");
        }

        for event in &self.events {
            let next_call = event.next.as_deref().and_then(|next_id| {
                if self.reachable.contains(next_id) && self.by_id.contains_key(next_id) {
                    Some(format!("self._run_{}", self.name(next_id)))
                } else {
                    None
                }
            });
            match event.block_type.as_str() {
                "event_command" => {
                    let command = field_str(event, "command");
                    let _ = writeln!(
                        out,
                        "        if (not is_button) and (not is_mini_app) and command == {}:",
                        py_string(command)
                    );
                }
                "event_message" => {
                    out.push_str("        if (not is_button) and (not is_mini_app):\n");
                }
                "event_mini_app" => {
                    out.push_str("        if (not is_button) and is_mini_app:\n");
                }
                "event_button" => {
                    let payload = field_str(event, "payload").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if (not is_mini_app) and is_button and text.strip().casefold() == {}.casefold():",
                        py_string(&payload)
                    );
                }
                "event_photo" => {
                    out.push_str("        if (not is_button) and (not is_mini_app) and stripped == \"[photo]\":\n");
                }
                "event_file" => {
                    out.push_str("        if (not is_button) and (not is_mini_app) and stripped == \"[file]\":\n");
                }
                "event_join" => {
                    out.push_str("        if (not is_button) and (not is_mini_app) and stripped == \"[join]\":\n");
                }
                "event_reaction" => {
                    let emoji = field_str(event, "emoji").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if (not is_button) and (not is_mini_app) and stripped.casefold() == {}.casefold():",
                        py_string(&format!("[reaction] {emoji}"))
                    );
                }
                "event_poll" => {
                    out.push_str("        if (not is_button) and (not is_mini_app) and stripped == \"[poll]\":\n");
                }
                "event_schedule" => {
                    let every = field_str(event, "every").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if (not is_button) and (not is_mini_app) and stripped.casefold() == {}.casefold():",
                        py_string(&format!("[schedule:{every}]"))
                    );
                }
                _ => {
                    out.push_str("        if False:\n");
                }
            }
            if let Some(call) = next_call {
                let _ = writeln!(out, "            await {call}(transport)");
            } else {
                out.push_str("            pass\n");
            }
        }
        out.push('\n');
        out.push_str(
            r##"    def record_error(self, message: str) -> None:
        self._errors_count += 1
        clean = re.sub(r"\d{5,}:[A-Za-z0-9_-]{10,}", "[redacted]", str(message or ""))[:240]
        if clean:
            self._recent_errors.append(clean)
            if len(self._recent_errors) > 10:
                self._recent_errors = self._recent_errors[-10:]

    def _admin_recipient_list(self, segment: str) -> list[str]:
        ids: set[str] = set()
        normalized = str(segment or "").strip().casefold()
        def add_known(admins_only: bool) -> None:
            for user in self._known_users.values():
                if (not admins_only) or user.is_admin:
                    ids.add(str(user.id))
        def add_subscribers(prefix: str) -> None:
            for key in self.tables:
                if key.startswith(prefix):
                    ids.add(key[len(prefix):])
        if normalized in ("", "all"):
            add_known(False)
            add_subscribers("subscriber:")
        elif normalized == "users":
            add_known(False)
        elif normalized == "admins":
            add_known(True)
        elif normalized == "subscribers":
            add_subscribers("subscriber:")
        elif normalized.startswith("tag:"):
            add_subscribers(f"segment:{normalized[4:]}:")
        return sorted(ids)

    def admin_recipient_total(self, segment: str) -> int:
        return len(self._admin_recipient_list(segment))

    def admin_recipients(self, segment: str, offset: int = 0, limit: int = 25) -> list[str]:
        safe_offset = max(0, int(offset or 0))
        safe_limit = min(100, max(1, int(limit or 25)))
        return self._admin_recipient_list(segment)[safe_offset : safe_offset + safe_limit]

"##,
        );
        if db_enabled {
            out.push_str("    def _admin_stats(self) -> dict:\n        summary = self._database.admin_summary()\n");
        } else {
            out.push_str("    def _admin_stats(self) -> dict:\n        summary = {\"orders\": 0, \"revenue\": 0.0, \"paid\": 0}\n");
        }
        out.push_str("        return {\"updates\": self._updates_count, \"errors\": self._errors_count, \"users\": len(self._known_users), \"subscribers\": sum(1 for key in self.tables if key.startswith(\"subscriber:\")), \"orders\": int(summary[\"orders\"]), \"revenue\": float(summary[\"revenue\"]), \"paid\": int(summary[\"paid\"]), \"lastErrors\": self._recent_errors[-5:], \"analytics\": self._analytics_summary()}\n\n");
        out.push_str("    def admin_stats_json(self) -> str:\n        return json.dumps(self._admin_stats(), ensure_ascii=False)\n\n");
        let db_backup = if db_enabled {
            "self._database.backup_snapshot()"
        } else {
            "None"
        };
        let _ = writeln!(
            out,
            "    def admin_backup_json(self) -> str:\n        users = [{{\"id\": user.id, \"name\": user.name, \"username\": user.username, \"isAdmin\": user.is_admin}} for user in self._known_users.values()]\n        return json.dumps({{\"project\": {}, \"variables\": self.variables, \"tables\": self.tables, \"users\": users, \"recentErrors\": self._recent_errors, \"database\": {}}}, ensure_ascii=False)\n\n",
            py_string(&self.ir.name),
            db_backup
        );
        out.push_str(r#"    def restore_backup_json(self, raw: str) -> bool:
        if not isinstance(raw, str) or len(raw) > 2_000_000:
            return False
        try:
            payload = json.loads(raw)
        except (ValueError, TypeError):
            return False
        if not isinstance(payload, dict):
            return False
        variables = payload.get("variables")
        tables = payload.get("tables")
        if not isinstance(variables, dict) or not isinstance(tables, dict):
            return False
        restored_variables: dict[str, int | float] = {}
        for key, value in variables.items():
            if isinstance(key, str) and isinstance(value, (int, float)) and not isinstance(value, bool):
                restored_variables[key[:80]] = value
        restored_tables: dict[str, str] = {}
        for key, value in tables.items():
            if isinstance(key, str) and isinstance(value, (str, int, float, bool)):
                restored_tables[key[:120]] = str(value)
        self.variables = restored_variables
        self.tables = restored_tables
        return True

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

        out
    }

    fn write_value_method(&self, block: &IrBlock, output: SocketType, out: &mut String) {
        let _ = writeln!(
            out,
            "    def _value_{}(self) -> {}:",
            self.name(&block.id),
            py_type(output)
        );
        match block.block_type.as_str() {
            "received_message" => {
                out.push_str("        return self._incoming\n\n");
            }
            "message_text" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        message = {message}");
                out.push_str("        return message.text if message is not None else \"\"\n\n");
            }
            "text_literal" => {
                let _ = writeln!(
                    out,
                    "        return {}",
                    py_string(field_str(block, "value"))
                );
                out.push('\n');
            }
            "number_literal" => {
                let _ = writeln!(
                    out,
                    "        return {}",
                    format_number(field_number(block, "value"))
                );
                out.push('\n');
            }
            "boolean_literal" => {
                let value = if field_str(block, "value") == "true" {
                    "True"
                } else {
                    "False"
                };
                let _ = writeln!(out, "        return {value}");
                out.push('\n');
            }
            "text_join" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "        return str({first}) + str({second})");
                out.push('\n');
            }
            "math_add" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let _ = writeln!(out, "        return ({first}) + ({second})");
                out.push('\n');
            }
            "logic_compare_number" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let operator = match field_str(block, "operator") {
                    ">" => ">",
                    "<" => "<",
                    _ => "==",
                };
                let _ = writeln!(out, "        return ({first}) {operator} ({second})");
                out.push('\n');
            }
            "logic_not" => {
                let value = self.value_call_or(block, "value", SocketType::Boolean);
                let _ = writeln!(out, "        return not ({value})");
                out.push('\n');
            }
            "number_get" => {
                let _ = writeln!(
                    out,
                    "        return self.variables.get({}, 0)",
                    py_string(field_str(block, "name"))
                );
                out.push('\n');
            }
            "memory_recall" => {
                let key = field_str(block, "key").trim().to_lowercase();
                let fallback = field_str(block, "fallback");
                let _ = writeln!(
                    out,
                    "        return self.tables.get(\"memory:\" + str(self._current_user.id) + \":\" + {}, {})",
                    py_string(&key),
                    py_string(fallback)
                );
                out.push('\n');
            }
            "list_create" => {
                let first = self.value_call_or(block, "first", SocketType::Text);
                let second = self.value_call_or(block, "second", SocketType::Text);
                let _ = writeln!(out, "        return [{first}, {second}]");
                out.push('\n');
            }
            "list_length" => {
                let list = self.value_call_or(block, "list", SocketType::List);
                let _ = writeln!(out, "        return len({list})");
                out.push('\n');
            }
            "user_sender" => {
                out.push_str("        return self._current_user\n\n");
            }
            "user_name" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        user = {user}");
                out.push_str("        return user.name if user is not None else \"\"\n\n");
            }
            "user_is_admin" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        user = {user}");
                out.push_str("        return bool(user is not None and user.is_admin)\n\n");
            }
            "table_row" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        return TableRow(key={key}, value={value})");
                out.push('\n');
            }
            "text_contains" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let fragment = self.value_call_or(block, "fragment", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        return str({fragment}).casefold() in str({text}).casefold()"
                );
                out.push('\n');
            }
            "user_id" => {
                out.push_str("        return str(self._current_user.id)\n\n");
            }
            "content_stats" => {
                out.push_str("        queued = sum(1 for key in self.tables if key.startswith(\"queue:\"))\n");
                out.push_str("        scheduled = sum(1 for key in self.tables if key.startswith(\"schedule:\"))\n");
                out.push_str("        subscribers = sum(1 for key in self.tables if key.startswith(\"subscriber:\"))\n");
                out.push_str("        return f\"queued={queued}, scheduled={scheduled}, subscribers={subscribers}\"\n\n");
            }
            "regex_matches" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let pattern = self.value_call_or(block, "pattern", SocketType::Text);
                let _ = writeln!(out, "        text = str({text})");
                let _ = writeln!(out, "        pattern = str({pattern})");
                out.push_str("        try:\n            return re.search(pattern, text) is not None\n        except re.error:\n            return False\n\n");
            }
            "text_sanitize" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let mode = field_str(block, "mode");
                let _ = writeln!(out, "        text = str({text})");
                let _ = writeln!(out, "        mode = {}", py_string(mode));
                out.push_str("        if mode == \"lower\":\n            return text.lower()\n        if mode == \"upper\":\n            return text.upper()\n        if mode == \"digits\":\n            return re.sub(r\"[^0-9]\", \"\", text)\n        if mode == \"alnum\":\n            return re.sub(r\"[^A-Za-z0-9]\", \"\", text)\n        if mode == \"strip_html\":\n            return re.sub(r\"<[^>]*>\", \"\", text).strip()\n        return text.strip()\n\n");
            }
            "text_mask" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let mode = field_str(block, "mode");
                let _ = writeln!(out, "        text = str({text})");
                let _ = writeln!(out, "        mode = {}", py_string(mode));
                out.push_str("        if mode == \"email\":\n            trimmed = text.strip()\n            at = trimmed.find(\"@\")\n            if at > 0:\n                return trimmed[:1] + \"***\" + trimmed[at:]\n            return trimmed[:1] + \"***\"\n        if mode == \"phone\":\n            digits = re.sub(r\"[^0-9]\", \"\", text)\n            if len(digits) <= 2:\n                return \"*\" * len(digits) if digits else \"***\"\n            return \"*\" * (len(digits) - 2) + digits[-2:]\n        digits = re.sub(r\"[^0-9]\", \"\", text)\n        if not digits:\n            return \"****\"\n        visible = digits[-4:] if len(digits) > 4 else digits[-1:]\n        return \"*\" * max(0, len(digits) - len(visible)) + visible\n\n");
            }
            "analytics_count" => {
                let event = self.value_call_or(block, "event", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        event_name = str({event}).strip()[:80] or \"event\""
                );
                out.push_str("        try:\n            return int(float(self.tables.get(f\"analytics:event:{event_name}\", \"0\") or \"0\"))\n        except ValueError:\n            return 0\n\n");
            }
            "analytics_dau" => {
                out.push_str("        prefix = f\"analytics:dau:{self._analytics_day()}:\"\n        return sum(1 for key in self.tables if key.startswith(prefix))\n\n");
            }
            "analytics_error_rate" => {
                out.push_str("        if not self._updates_count:\n            return 0.0\n        return round(self._errors_count * 100.0 / self._updates_count, 2)\n\n");
            }
            "db_get" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        return self._database.get({key})\n");
            }
            "db_count" => {
                out.push_str("        return self._database.count()\n\n");
            }
            "db_sort" => {
                let direction = field_str(block, "direction");
                let _ = writeln!(
                    out,
                    "        return self._database.sort({})\n",
                    py_string(direction)
                );
            }
            "db_rank" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        return self._database.rank({key})\n");
            }
            "text_equals" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "        return ({first}) == ({second})\n");
            }
            "number_to_text" => {
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "        return format({number}, \"g\")\n");
            }
            "game_coins" => {
                out.push_str("        return self._database.coins(str(self._current_user.id))\n\n");
            }
            "game_xp" => {
                out.push_str("        return self._database.xp(str(self._current_user.id))\n\n");
            }
            "game_level" => {
                out.push_str("        return self._database.level(str(self._current_user.id))\n\n");
            }
            "game_lives" => {
                out.push_str("        return self._database.lives(str(self._current_user.id))\n\n");
            }
            "shop_purchase_ok" => {
                out.push_str("        return self._last_purchase_ok\n\n");
            }
            "shop_inventory_count" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        return self._database.inventory_count(str(self._current_user.id), {item})\n"
                );
            }
            "shop_sales_report" => {
                out.push_str("        return self._database.sales_report()\n\n");
            }
            "shop_receipt" => {
                out.push_str(
                    "        return self._database.last_receipt(str(self._current_user.id))\n\n",
                );
            }
            "shop_payment_status" => {
                out.push_str("        return self._database.last_payment_status(str(self._current_user.id))\n\n");
            }
            "api_response" => {
                out.push_str("        return self._api_response\n\n");
            }
            "api_ok" => {
                out.push_str("        return self._api_ok\n\n");
            }
            "api_status" => {
                out.push_str("        return self._api_status\n\n");
            }
            "api_error" => {
                out.push_str("        return self._api_error\n\n");
            }
            "rss_latest" => {
                out.push_str("        return self._rss_latest\n\n");
            }
            "json_get" => {
                let json = self.value_call_or(block, "json", SocketType::Text);
                let path = self.value_call_or(block, "path", SocketType::Text);
                let _ = writeln!(out, "        json_text = {json}");
                let _ = writeln!(out, "        json_path = str({path})");
                out.push_str("        try:\n");
                out.push_str("            value = json.loads(json_text)\n");
                out.push_str("            for part in json_path.split(\".\"):\n");
                out.push_str("                if not part:\n                    continue\n");
                out.push_str("                if isinstance(value, list):\n");
                out.push_str("                    index = int(part)\n");
                out.push_str("                    value = value[index] if -len(value) <= index < len(value) else None\n");
                out.push_str("                elif isinstance(value, dict):\n");
                out.push_str("                    value = value.get(part)\n");
                out.push_str("                else:\n");
                out.push_str("                    value = None\n");
                out.push_str("                if value is None:\n                    break\n");
                out.push_str("            if value is None:\n                return \"\"\n");
                out.push_str("            return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)\n");
                out.push_str("        except Exception:\n            return \"\"\n\n");
            }
            "json_make" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        return json.dumps({{str({key}): str({value})}}, ensure_ascii=False)"
                );
                out.push('\n');
            }
            "sprite_touching" => {
                let first = py_string(field_str(block, "first"));
                let second = py_string(field_str(block, "second"));
                let _ = writeln!(out, "        first = self._sprites.get({first})");
                let _ = writeln!(out, "        second = self._sprites.get({second})");
                out.push_str("        return bool(first is not None and second is not None and first[\"x\"] < second[\"x\"] + second[\"width\"] and first[\"x\"] + first[\"width\"] > second[\"x\"] and first[\"y\"] < second[\"y\"] + second[\"height\"] and first[\"y\"] + first[\"height\"] > second[\"y\"])\n\n");
            }
            "sprite_position" => {
                let name = py_string(field_str(block, "name"));
                let axis = if field_str(block, "axis") == "y" {
                    "y"
                } else {
                    "x"
                };
                let _ = writeln!(out, "        sprite = self._sprites.get({name})");
                let _ = writeln!(
                    out,
                    "        return float(sprite[\"{axis}\"]) if sprite is not None else 0.0"
                );
                out.push('\n');
            }
            "scene_score" => {
                out.push_str("        return self._scene_score\n\n");
            }
            "mini_app_score" => {
                out.push_str("        return self._mini_app_score\n\n");
            }
            _ => {
                out.push_str("        raise NotImplementedError\n\n");
            }
        }
    }

    fn write_statement_body(&self, block: &IrBlock, name: &str, out: &mut String, indent: &str) {
        if let Some(body_id) = block.statements.get(name) {
            if self.reachable.contains(body_id.as_str())
                && self.by_id.contains_key(body_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}await self._run_{}(transport)",
                    self.name(body_id)
                );
            } else {
                let _ = writeln!(out, "{indent}pass");
            }
        } else {
            let _ = writeln!(out, "{indent}pass");
        }
    }

    fn write_run_method(&self, block: &IrBlock, out: &mut String) {
        let _ = writeln!(
            out,
            "    async def _run_{}(self, transport: Transport) -> None:",
            self.name(&block.id)
        );
        match block.block_type.as_str() {
            "send_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        await transport.send_message({text})");
                self.tail(block, out, "        ");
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
                let _ = writeln!(out, "        mini_app_text = {text}");
                let _ = writeln!(out, "        mini_app_url = str({url})");
                out.push_str("        if (\n            mini_app_url.startswith(\"https://\")\n            and len(\"https://\") < len(mini_app_url) <= 2048\n            and not any(ch.isspace() for ch in mini_app_url)\n        ):\n");
                let _ = writeln!(
                    out,
                    "            await transport.send_mini_app(mini_app_text, mini_app_url, {})",
                    py_string(button)
                );
                out.push_str("        # Unsafe or non-HTTPS URLs are skipped; Telegram requires public HTTPS for mini apps.\n");
                self.tail(block, out, "        ");
            }
            "send_buttons" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("        buttons = [\n");
                for field in ["button1", "button2"] {
                    let label = field_str(block, field).trim();
                    if !label.is_empty() {
                        let escaped = py_string(label);
                        let _ = writeln!(
                            out,
                            "            Button(text={escaped}, payload={escaped}),"
                        );
                    }
                }
                out.push_str("        ]\n");
                let _ = writeln!(
                    out,
                    "        await transport.send_message({text}, buttons=buttons)"
                );
                self.tail(block, out, "        ");
            }
            "reply_to_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        message = {message}");
                out.push_str("        reply_id = message.id if message is not None else None\n");
                let _ = writeln!(
                    out,
                    "        await transport.send_message({text}, reply_to=reply_id)"
                );
                self.tail(block, out, "        ");
            }
            "logic_if" => {
                let condition = self.value_call_or(block, "condition", SocketType::Boolean);
                let _ = writeln!(out, "        if {condition}:");
                if let Some(body_id) = block.statements.get("do") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "            await self._run_{}(transport)",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("            pass\n");
                    }
                } else {
                    out.push_str("            pass\n");
                }
                self.tail(block, out, "        ");
            }
            "try_catch" => {
                out.push_str("        try:\n");
                if let Some(body_id) = block.statements.get("try") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "            await self._run_{}(transport)",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("            pass\n");
                    }
                } else {
                    out.push_str("            pass\n");
                }
                out.push_str("        except Exception as error:\n            self._last_error = str(error) or \"error\"\n");
                if let Some(body_id) = block.statements.get("catch") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "            await self._run_{}(transport)",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("            pass\n");
                    }
                } else {
                    out.push_str("            pass\n");
                }
                self.tail(block, out, "        ");
            }
            "retry_backoff" => {
                let attempts = (field_number(block, "attempts").round() as i64).clamp(1, 5);
                let base_ms = field_number(block, "base_ms").clamp(0.0, 5000.0);
                out.push_str("        last_retry_error = None\n");
                let _ = writeln!(out, "        for attempt in range({attempts}):");
                out.push_str("            self._last_error = \"\"\n            try:\n");
                if let Some(body_id) = block.statements.get("do") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "                await self._run_{}(transport)",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("                pass\n");
                    }
                } else {
                    out.push_str("                pass\n");
                }
                out.push_str("                last_retry_error = None\n                break\n");
                out.push_str("            except Exception as error:\n                last_retry_error = error\n");
                if attempts > 1 && base_ms > 0.0 {
                    let _ = writeln!(
                        out,
                        "                if attempt < {}:
                    await asyncio.sleep({} * (2 ** attempt) / 1000.0)",
                        attempts - 1,
                        format_number(base_ms)
                    );
                }
                out.push_str("        if last_retry_error is not None:\n");
                out.push_str(
                    "            self._last_error = str(last_retry_error) or \"retry failed\"\n",
                );
                out.push_str("            raise last_retry_error\n");
                self.tail(block, out, "        ");
            }
            "fallback_reply" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("        if self._last_error:\n");
                let _ = writeln!(out, "            await transport.send_message({text})");
                out.push_str("            self._last_error = \"\"\n");
                self.tail(block, out, "        ");
            }
            "dead_letter" => {
                let payload = self.value_call_or(block, "payload", SocketType::Text);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "        dead_payload = {payload}");
                let _ = writeln!(out, "        dead_reason = {reason}");
                out.push_str("        dead_count = sum(1 for key in self.tables if key.startswith(\"dead_letter:\"))\n");
                out.push_str("        self.tables[f\"dead_letter:{dead_count + 1}\"] = f\"{dead_payload}|{dead_reason}\"\n");
                self.tail(block, out, "        ");
            }
            "delay_ms" => {
                let ms = field_number(block, "ms").clamp(0.0, 60000.0);
                let _ = writeln!(out, "        await asyncio.sleep({:.3})", ms / 1000.0);
                self.tail(block, out, "        ");
            }
            "schedule_reminder" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let when = field_str(block, "when").trim().to_string();
                let delay_ms: i64 = match when.as_str() {
                    "minute" => 60_000,
                    "day" => 86_400_000,
                    _ => 3_600_000,
                };
                let _ = writeln!(out, "        reminder_text = {text}");
                out.push_str("        reminder_count = sum(1 for key in self.tables if key.startswith(\"reminder:\"))\n");
                let _ = writeln!(
                    out,
                    "        reminder_due = int(time.time() * 1000) + {delay_ms}"
                );
                out.push_str("        self.tables[f\"reminder:{reminder_count + 1}\"] = f\"{reminder_due}|{reminder_text}\"\n");
                self.tail(block, out, "        ");
            }
            "webapp_data_save" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        webapp_key = {key}");
                let _ = writeln!(out, "        webapp_value = {value}");
                out.push_str("        if webapp_key is not None and webapp_value is not None:\n            self.tables[str(webapp_key)] = str(webapp_value)\n");
                self.tail(block, out, "        ");
            }
            "schedule_job" => {
                let payload = self.value_call_or(block, "payload", SocketType::Text);
                let delay_ms = field_number(block, "delay_ms").clamp(0.0, 3600000.0);
                let _ = writeln!(out, "        job_payload = {payload}");
                out.push_str("        job_count = sum(1 for key in self.tables if key.startswith(\"job:\"))\n");
                let _ = writeln!(
                    out,
                    "        job_due = int(time.time() * 1000) + {}",
                    format_number(delay_ms)
                );
                out.push_str("        self.tables[f\"job:{job_count + 1}\"] = f\"{job_due}|{job_payload}\"\n");
                self.tail(block, out, "        ");
            }
            "rate_limit" => {
                let key = field_str(block, "key").trim();
                let key = if key.is_empty() { "default" } else { key };
                let limit = (field_number(block, "limit").round() as i64).max(1);
                let window_ms = field_number(block, "window_ms").clamp(0.0, 600000.0);
                let _ = writeln!(
                    out,
                    "        rate_key = {}",
                    py_string(&format!("rate:{key}"))
                );
                let _ = writeln!(out, "        rate_now = time.monotonic() * 1000.0");
                out.push_str("        rate_count = 0\n        rate_since = rate_now\n");
                out.push_str("        rate_raw = self.tables.get(rate_key, \"\")\n");
                out.push_str("        if \":\" in rate_raw:\n            raw_count, raw_since = rate_raw.split(\":\", 1)\n            try:\n                rate_count = int(float(raw_count))\n                rate_since = float(raw_since)\n            except ValueError:\n                rate_count = 0\n                rate_since = rate_now\n");
                let _ = writeln!(out, "        if rate_now - rate_since >= {:.3}:", window_ms);
                out.push_str("            rate_count = 0\n            rate_since = rate_now\n");
                let _ = writeln!(out, "        if rate_count < {limit}:");
                out.push_str(
                    "            self.tables[rate_key] = f\"{rate_count + 1}:{rate_since:.3f}\"\n",
                );
                self.write_statement_body(block, "do", out, "            ");
                self.tail(block, out, "        ");
            }
            "debounce" => {
                let key = field_str(block, "key").trim();
                let key = if key.is_empty() { "default" } else { key };
                let window_ms = field_number(block, "window_ms").clamp(0.0, 600000.0);
                let _ = writeln!(
                    out,
                    "        debounce_key = {}",
                    py_string(&format!("debounce:{key}"))
                );
                out.push_str("        debounce_now = time.monotonic() * 1000.0\n");
                out.push_str("        debounce_raw = self.tables.get(debounce_key)\n");
                out.push_str("        debounce_last = None\n");
                out.push_str("        if debounce_raw is not None:\n            try:\n                debounce_last = float(debounce_raw)\n            except ValueError:\n                debounce_last = None\n");
                let _ = writeln!(
                    out,
                    "        if debounce_last is None or debounce_now - debounce_last >= {:.3}:",
                    window_ms
                );
                out.push_str("            self.tables[debounce_key] = f\"{debounce_now:.3f}\"\n");
                self.write_statement_body(block, "do", out, "            ");
                self.tail(block, out, "        ");
            }
            "per_user_lock" => {
                let name = field_str(block, "name").trim();
                let name = if name.is_empty() { "default" } else { name };
                let _ = writeln!(
                    out,
                    "        lock_key = {}",
                    py_string(&format!("lock:{name}:")) + " + str(self._current_user.id)"
                );
                out.push_str("        if lock_key not in self.tables:\n            self.tables[lock_key] = \"1\"\n            try:\n");
                self.write_statement_body(block, "do", out, "                ");
                out.push_str(
                    "            finally:\n                self.tables.pop(lock_key, None)\n",
                );
                self.tail(block, out, "        ");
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
                let _ = writeln!(out, "        if not ({condition}):");
                let _ = writeln!(
                    out,
                    "            self._last_error = {}",
                    py_string(&message)
                );
                let _ = writeln!(
                    out,
                    "            raise RuntimeError({})",
                    py_string(&message)
                );
                self.tail(block, out, "        ");
            }
            "analytics_track" => {
                let event = self.value_call_or(block, "event", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        analytics_event = str({event}).strip()[:80] or \"event\""
                );
                out.push_str("        analytics_key = f\"analytics:event:{analytics_event}\"\n        try:\n            analytics_count = int(float(self.tables.get(analytics_key, \"0\") or \"0\")) + 1\n        except ValueError:\n            analytics_count = 1\n        self.tables[analytics_key] = str(analytics_count)\n        analytics_dau_key = f\"analytics:dau:{self._analytics_day()}:{self._analytics_hash(str(self._current_user.id))}\"\n        self.tables[analytics_dau_key] = \"1\"\n");
                self.tail(block, out, "        ");
            }
            "analytics_funnel" => {
                let step = self.value_call_or(block, "step", SocketType::Text);
                let order = (field_number(block, "order").round() as i64).clamp(1, 50);
                let _ = writeln!(
                    out,
                    "        funnel_step = str({step}).strip()[:80] or \"step\""
                );
                let _ = writeln!(
                    out,
                    "        funnel_key = f\"analytics:funnel:{order:02}:{{funnel_step}}\""
                );
                out.push_str("        try:\n            funnel_count = int(float(self.tables.get(funnel_key, \"0\") or \"0\")) + 1\n        except ValueError:\n            funnel_count = 1\n        self.tables[funnel_key] = str(funnel_count)\n");
                self.tail(block, out, "        ");
            }
            "number_set" => {
                let value = self.value_call_or(block, "value", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.variables[{}] = {value}",
                    py_string(field_str(block, "name"))
                );
                self.tail(block, out, "        ");
            }
            "table_save" => {
                let row = self.value_call_or(block, "row", SocketType::Table);
                let _ = writeln!(out, "        row = {row}");
                out.push_str(
                    "        if row is not None:\n            self.tables[row.key] = row.value\n",
                );
                self.tail(block, out, "        ");
            }
            "send_media" => {
                let kind = field_str(block, "kind");
                let url = self.value_call_or(block, "url", SocketType::Text);
                let caption = self.value_call_or(block, "caption", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await transport.send_media({}, {url}, {caption})",
                    py_string(kind)
                );
                self.tail(block, out, "        ");
            }
            "send_reply_keyboard" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("        keyboard_buttons = []\n");
                for field in ["button1", "button2", "button3"] {
                    let label = field_str(block, field).trim();
                    if !label.is_empty() {
                        let _ =
                            writeln!(out, "        keyboard_buttons.append({})", py_string(label));
                    }
                }
                let _ = writeln!(
                    out,
                    "        await transport.send_keyboard({text}, keyboard_buttons)"
                );
                self.tail(block, out, "        ");
            }
            "edit_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        message = {message}");
                out.push_str("        message_id = message.id if message is not None else \"\"\n");
                let _ = writeln!(
                    out,
                    "        await transport.edit_message(message_id, {text})"
                );
                self.tail(block, out, "        ");
            }
            "delete_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        message = {message}");
                out.push_str("        message_id = message.id if message is not None else \"\"\n");
                out.push_str("        await transport.delete_message(message_id)\n");
                self.tail(block, out, "        ");
            }
            "pin_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        message = {message}");
                out.push_str("        message_id = message.id if message is not None else \"\"\n");
                out.push_str("        await transport.pin_message(message_id)\n");
                self.tail(block, out, "        ");
            }
            "send_channel_post" => {
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await transport.send_to_channel({channel}, {text})"
                );
                self.tail(block, out, "        ");
            }
            "subscribe_user" => {
                out.push_str(
                    "        self.tables[f\"subscriber:{self._current_user.id}\"] = self._current_user.name\n",
                );
                self.tail(block, out, "        ");
            }
            "broadcast_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        message_text = {text}");
                out.push_str("        for table_key in sorted(self.tables):\n");
                out.push_str("            if table_key.startswith(\"subscriber:\"):\n");
                out.push_str("                await transport.send_to_channel(table_key.split(\":\", 1)[1], message_text)\n");
                self.tail(block, out, "        ");
            }
            "queue_post" => {
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("        queue_index = 1\n");
                out.push_str("        while f\"queue:{queue_index}\" in self.tables:\n");
                out.push_str("            queue_index += 1\n");
                let _ = writeln!(
                    out,
                    "        self.tables[f\"queue:{{queue_index}}\"] = f\"{{{channel}}}\\n{{{text}}}\""
                );
                self.tail(block, out, "        ");
            }
            "approve_post" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        post_value = self.tables.pop({key}, None)");
                out.push_str("        if post_value:\n");
                out.push_str(
                    "            post_channel, _, post_text = post_value.partition(\"\\n\")\n",
                );
                out.push_str(
                    "            await transport.send_to_channel(post_channel, post_text)\n",
                );
                self.tail(block, out, "        ");
            }
            "schedule_post" => {
                let when = field_str(block, "when");
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        self.tables[{}] = f\"{{{channel}}}\\n{{{text}}}\"",
                    py_string(&format!("schedule:{when}"))
                );
                self.tail(block, out, "        ");
            }
            "warn_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "        await transport.warn_user({user}, {reason})");
                self.tail(block, out, "        ");
            }
            "mute_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let minutes = self.value_call_or(block, "minutes", SocketType::Number);
                let _ = writeln!(out, "        await transport.mute_user({user}, {minutes})");
                self.tail(block, out, "        ");
            }
            "ban_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "        await transport.ban_user({user}, {reason})");
                self.tail(block, out, "        ");
            }
            "set_role" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let role = field_str(block, "role");
                let _ = writeln!(
                    out,
                    "        await transport.set_role({user}, {})",
                    py_string(role)
                );
                self.tail(block, out, "        ");
            }
            "db_set" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "        self._database.set({key}, {value}, {number})");
                self.tail(block, out, "        ");
            }
            "db_update" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._database.update({key}, {value}, {number})"
                );
                self.tail(block, out, "        ");
            }
            "db_delete" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        self._database.delete({key})");
                self.tail(block, out, "        ");
            }
            "db_clear" => {
                out.push_str("        self._database.clear()\n");
                self.tail(block, out, "        ");
            }
            "game_set_lives" => {
                let lives = self.value_call_or(block, "lives", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._database.set_lives(str(self._current_user.id), {lives})"
                );
                self.tail(block, out, "        ");
            }
            "game_add_xp" => {
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._database.add_xp(str(self._current_user.id), {amount})"
                );
                self.tail(block, out, "        ");
            }
            "game_reward_once" => {
                let claim = field_str(block, "claim");
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._database.reward_once(str(self._current_user.id), {}, {amount})",
                    py_string(claim)
                );
                self.tail(block, out, "        ");
            }
            "game_daily_reward" => {
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._database.daily_reward(str(self._current_user.id), {amount})"
                );
                self.tail(block, out, "        ");
            }
            "shop_buy" => {
                let item = field_str(block, "item");
                let price = self.value_call_or(block, "price", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._last_purchase_ok = self._database.buy(str(self._current_user.id), {}, {price})",
                    py_string(item)
                );
                self.tail(block, out, "        ");
            }
            "shop_inventory_add" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let quantity = self.value_call_or(block, "quantity", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._database.inventory_add(str(self._current_user.id), {item}, {quantity})"
                );
                self.tail(block, out, "        ");
            }
            "shop_inventory_remove" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let quantity = self.value_call_or(block, "quantity", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._database.inventory_remove(str(self._current_user.id), {item}, {quantity})"
                );
                self.tail(block, out, "        ");
            }
            "shop_set_payment_status" => {
                let status = field_str(block, "status");
                let _ = writeln!(
                    out,
                    "        self._database.set_payment_status(str(self._current_user.id), {})",
                    py_string(status)
                );
                self.tail(block, out, "        ");
            }
            "http_get" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let _ = writeln!(out, "        await self._api_call(\"GET\", {url})");
                self.tail(block, out, "        ");
            }
            "http_post" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(out, "        await self._api_call(\"POST\", {url}, {body})");
                self.tail(block, out, "        ");
            }
            "http_request_advanced" => {
                let method = field_str(block, "method");
                let headers = field_str(block, "headers");
                let auth_env = field_str(block, "auth_env");
                let url = self.value_call_or(block, "url", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._api_call({}, {url}, {body}, {}, {})",
                    py_string(method),
                    py_string(headers),
                    py_string(auth_env)
                );
                self.tail(block, out, "        ");
            }
            "ai_chat" => {
                let model = field_str(block, "model");
                let prompt = self.value_call_or(block, "prompt", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._ai_call(\"chat\", {prompt}, {})",
                    py_string(model)
                );
                self.tail(block, out, "        ");
            }
            "ai_summarize" => {
                let model = field_str(block, "model");
                let max_words = format_number(field_number(block, "max_words"));
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._ai_call(\"summarize\", {text}, {}, {})",
                    py_string(model),
                    py_string(&max_words)
                );
                self.tail(block, out, "        ");
            }
            "ai_translate" => {
                let model = field_str(block, "model");
                let language = field_str(block, "language");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._ai_call(\"translate\", {text}, {}, {})",
                    py_string(model),
                    py_string(language)
                );
                self.tail(block, out, "        ");
            }
            "ai_classify" => {
                let model = field_str(block, "model");
                let labels = field_str(block, "labels");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._ai_call(\"classify\", {text}, {}, {})",
                    py_string(model),
                    py_string(labels)
                );
                self.tail(block, out, "        ");
            }
            "ai_rag_answer" => {
                let model = field_str(block, "model");
                let max_chunks = format_number(field_number(block, "max_chunks"));
                let question = self.value_call_or(block, "question", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._ai_rag_answer({question}, {}, {})",
                    py_string(&max_chunks),
                    py_string(model)
                );
                self.tail(block, out, "        ");
            }
            "ai_moderate" => {
                let words = field_str(block, "blocked_words");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._ai_moderate({text}, {})",
                    py_string(words)
                );
                self.tail(block, out, "        ");
            }
            "ai_intent" => {
                let intents = field_str(block, "intents");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._ai_intent({text}, {})",
                    py_string(intents)
                );
                self.tail(block, out, "        ");
            }
            "memory_save" => {
                let key = field_str(block, "key");
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        self._memory_save({}, {value})",
                    py_string(key)
                );
                self.tail(block, out, "        ");
            }
            "rss_fetch" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let _ = writeln!(out, "        await self._rss_fetch({url})");
                self.tail(block, out, "        ");
            }
            "send_email" => {
                let to = self.value_call_or(block, "to", SocketType::Text);
                let subject = self.value_call_or(block, "subject", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        await self._send_email({to}, {subject}, {body})"
                );
                self.tail(block, out, "        ");
            }
            "discord_webhook" => {
                let env_name = field_str(block, "webhook_env");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        discord_text = {text}");
                let _ = writeln!(
                    out,
                    "        discord_url = os.environ.get({}, \"\").strip()",
                    py_string(env_name)
                );
                out.push_str("        if not discord_url or \"replace-me\" in discord_url:\n");
                let _ = writeln!(
                    out,
                    "            self._set_external_result(False, 0, \"\", {})",
                    py_string(&format!(
                        "Discord webhook is not configured. Add {env_name} to .env."
                    ))
                );
                out.push_str("        else:\n");
                out.push_str("            discord_body = json.dumps({\"content\": str(discord_text)}, ensure_ascii=False)\n");
                out.push_str("            await self._api_call(\"POST\", discord_url, discord_body, \"Accept: application/json\", \"none\")\n");
                self.tail(block, out, "        ");
            }
            "discord_embed" => {
                let env_name = field_str(block, "webhook_env");
                let title = self.value_call_or(block, "title", SocketType::Text);
                let description = self.value_call_or(block, "description", SocketType::Text);
                let _ = writeln!(out, "        discord_title = {title}");
                let _ = writeln!(out, "        discord_description = {description}");
                let _ = writeln!(
                    out,
                    "        discord_url = os.environ.get({}, \"\").strip()",
                    py_string(env_name)
                );
                out.push_str("        if not discord_url or \"replace-me\" in discord_url:\n");
                let _ = writeln!(
                    out,
                    "            self._set_external_result(False, 0, \"\", {})",
                    py_string(&format!(
                        "Discord webhook is not configured. Add {env_name} to .env."
                    ))
                );
                out.push_str("        else:\n");
                out.push_str("            discord_body = json.dumps({\"embeds\": [{\"title\": str(discord_title), \"description\": str(discord_description)}]}, ensure_ascii=False)\n");
                out.push_str("            await self._api_call(\"POST\", discord_url, discord_body, \"Accept: application/json\", \"none\")\n");
                self.tail(block, out, "        ");
            }
            "scene_set_background" => {
                let color = field_str(block, "color");
                let _ = writeln!(out, "        self._scene_background = {}", py_string(color));
                self.tail(block, out, "        ");
            }
            "sprite_create" => {
                let name = py_string(field_str(block, "name"));
                let width = format_number(field_number(block, "width"));
                let height = format_number(field_number(block, "height"));
                let x = self.value_call_or(block, "x", SocketType::Number);
                let y = self.value_call_or(block, "y", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self._sprites[{name}] = {{\"x\": float({x}), \"y\": float({y}), \"width\": float({width}), \"height\": float({height})}}"
                );
                self.tail(block, out, "        ");
            }
            "sprite_move" => {
                let name = py_string(field_str(block, "name"));
                let dx = self.value_call_or(block, "dx", SocketType::Number);
                let dy = self.value_call_or(block, "dy", SocketType::Number);
                let _ = writeln!(out, "        sprite = self._sprites.get({name})");
                let _ = writeln!(
                    out,
                    "        if sprite is not None:\n            sprite[\"x\"] += float({dx})\n            sprite[\"y\"] += float({dy})"
                );
                self.tail(block, out, "        ");
            }
            "scene_add_score" => {
                let points = self.value_call_or(block, "points", SocketType::Number);
                let _ = writeln!(out, "        self._scene_score += float({points})");
                self.tail(block, out, "        ");
            }
            _ => {
                self.tail(block, out, "        ");
                if block.next.is_none() {
                    out.push_str("        pass\n");
                }
            }
        }
        out.push('\n');
    }

    #[allow(clippy::redundant_locals)]
    fn adapter_code(&self) -> String {
        let mut out = String::new();
        out.push_str("import json\nimport re\nimport signal\nimport socket\nimport time\nfrom urllib.parse import unquote, urlparse\n\n");
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "aiogram 3 adapter: polling or webhook, retries and rate guidance.",
                "آداپتور aiogram 3: پولینگ یا وب‌هوک، تلاش دوباره و رعایت محدودیت سرعت."
            )
        );
        out.push_str(r##"def _load_env_file(path: str = ".env") -> None:
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as handle:
        for raw_line in handle:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


UPDATE_QUEUE = __QUEUE_NAME__


class _RespIncomplete(Exception):
    pass


def _redis_target():
    raw = os.environ.get("BOTFORGE_REDIS_URL", "").strip()
    if not raw:
        return None
    try:
        parsed = urlparse(raw)
        if parsed.scheme != "redis":
            return None
        db_text = (parsed.path or "/0").strip("/") or "0"
        return (
            parsed.hostname or "127.0.0.1",
            parsed.port or 6379,
            unquote(parsed.password or ""),
            int(db_text) if db_text.isdigit() else 0,
        )
    except ValueError:
        return None


def _resp_encode(parts) -> bytes:
    chunks = [f"*{len(parts)}\r\n".encode("utf-8")]
    for part in parts:
        data = str(part).encode("utf-8")
        chunks.append(f"${len(data)}\r\n".encode("utf-8"))
        chunks.append(data)
        chunks.append(b"\r\n")
    return b"".join(chunks)


def _resp_line(data: bytes, offset: int):
    end = data.find(b"\r\n", offset)
    if end < 0:
        raise _RespIncomplete
    return data[offset:end].decode("utf-8", "replace"), end + 2


def _resp_parse(data: bytes, offset: int = 0):
    if offset >= len(data):
        raise _RespIncomplete
    kind = chr(data[offset])
    line, next_offset = _resp_line(data, offset + 1)
    if kind == "+":
        return line, next_offset
    if kind == ":":
        return int(line), next_offset
    if kind == "-":
        raise ValueError("redis-error")
    if kind == "$":
        length = int(line)
        if length < 0:
            return None, next_offset
        end = next_offset + length
        if end + 2 > len(data):
            raise _RespIncomplete
        return data[next_offset:end].decode("utf-8", "replace"), end + 2
    if kind == "*":
        count = int(line)
        if count < 0:
            return None, next_offset
        items = []
        cursor = next_offset
        for _ in range(count):
            item, cursor = _resp_parse(data, cursor)
            items.append(item)
        return items, cursor
    raise ValueError("redis-protocol")


async def _redis_command(parts):
    target = _redis_target()
    if target is None:
        return (False, True, None)
    host, port, password, db = target
    commands = []
    if password:
        commands.append(["AUTH", password])
    if db:
        commands.append(["SELECT", str(db)])
    commands.append(parts)
    try:
        reader, writer = await asyncio.wait_for(asyncio.open_connection(host, port), timeout=2.0)
    except Exception:
        return (False, False, None)
    try:
        writer.write(b"".join(_resp_encode(command) for command in commands))
        await writer.drain()
        data = b""
        last = None
        for _attempt in range(20):
            try:
                cursor = 0
                for _command in commands:
                    value, cursor = _resp_parse(data, cursor)
                    last = value
                return (True, False, last)
            except _RespIncomplete:
                chunk = await asyncio.wait_for(reader.read(4096), timeout=2.0)
                if not chunk:
                    return (False, False, None)
                data += chunk
        return (False, False, None)
    except Exception:
        return (False, False, None)
    finally:
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass


async def _queue_enqueue(event: dict) -> bool:
    seen_key = f"{UPDATE_QUEUE}:seen:{event.get('key', '')}"
    ok, disabled, reply = await _redis_command(["SET", seen_key, "1", "NX", "EX", "86400"])
    if disabled or not ok:
        return False
    if not (isinstance(reply, str) and reply.upper() == "OK"):
        return True
    try:
        max_depth = max(1, int(os.environ.get("BOTFORGE_QUEUE_MAX", "10000") or "10000"))
    except ValueError:
        max_depth = 10000
    depth_ok, _depth_disabled, depth_reply = await _redis_command(["LLEN", UPDATE_QUEUE])
    depth = depth_reply if isinstance(depth_reply, int) else 0
    if not depth_ok or depth >= max_depth:
        await _redis_command(["DEL", seen_key])
        if depth_ok and depth >= max_depth:
            _log_structured("warn", "queue.backpressure", depth=depth, max_depth=max_depth)
        return False
    ok, _disabled, _reply = await _redis_command(
        ["RPUSH", UPDATE_QUEUE, json.dumps(event, ensure_ascii=False)]
    )
    if not ok:
        await _redis_command(["DEL", seen_key])
        return False
    return True


async def _queue_pop():
    ok, disabled, reply = await _redis_command(["LPOP", UPDATE_QUEUE])
    if disabled or not ok:
        return None
    return reply if isinstance(reply, str) else None


_OPS_STATE: dict = {}
_ADMIN_PANEL_HTML = __ADMIN_PANEL_HTML__
_SEEN_UPDATES: dict = {}
_SEEN_UPDATE_LIMIT = 4096
_UPDATE_TTL_SECONDS = 86400.0


def _is_duplicate_update(key: str) -> bool:
    if not key:
        return False
    now = time.monotonic()
    seen_at = _SEEN_UPDATES.get(key)
    if seen_at is not None and now - seen_at < _UPDATE_TTL_SECONDS:
        return True
    _SEEN_UPDATES[key] = now
    if len(_SEEN_UPDATES) > _SEEN_UPDATE_LIMIT:
        stale = sorted(_SEEN_UPDATES, key=lambda item: _SEEN_UPDATES[item])[: len(_SEEN_UPDATES) - _SEEN_UPDATE_LIMIT]
        for item in stale:
            _SEEN_UPDATES.pop(item, None)
    return False


def resolve_transport(configured: str, env_value: str | None = None) -> str:
    raw = env_value if env_value is not None else os.environ.get("BOTFORGE_TRANSPORT", "")
    override = raw.strip().lower()
    if override in ("polling", "webhook"):
        return override
    return "webhook" if configured == "webhook" else "polling"


def _install_stop_event() -> asyncio.Event:
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for name in ("SIGINT", "SIGTERM"):
        sig = getattr(signal, name, None)
        if sig is None:
            continue
        try:
            loop.add_signal_handler(sig, stop.set)
        except (NotImplementedError, RuntimeError, ValueError):
            pass
    return stop


async def _run_polling(bot, dispatcher) -> None:
    if not _OPS_STATE.get("admin_started"):
        ops_port = os.environ.get("BOTFORGE_ADMIN_PORT", "").strip() or os.environ.get("PORT", "").strip()
        if ops_port.isdigit():
            try:
                ops_host = os.environ.get("BOTFORGE_ADMIN_HOST", "127.0.0.1").strip() or "127.0.0.1"
                asyncio.get_running_loop().create_task(_run_admin_server(ops_host, int(ops_port)))
                _OPS_STATE["admin_started"] = True
            except RuntimeError:
                pass
    failed = False
    for attempt in range(3):
        stop = _install_stop_event()
        _log_structured("info", "bot.starting", transport="polling", attempt=attempt + 1)
        polling_task = asyncio.create_task(dispatcher.start_polling(bot))
        stop_task = asyncio.create_task(stop.wait())
        await asyncio.wait({polling_task, stop_task}, return_when=asyncio.FIRST_COMPLETED)
        if stop.is_set():
            _log_structured("info", "bot.shutdown", transport="polling")
            try:
                await dispatcher.stop_polling()
            except Exception:
                pass
            polling_task.cancel()
            try:
                await polling_task
            except asyncio.CancelledError:
                pass
            except Exception:
                pass
            failed = False
            break
        stop_task.cancel()
        try:
            await stop_task
        except asyncio.CancelledError:
            pass
        error = polling_task.exception() if not polling_task.cancelled() else None
        if error is None:
            failed = False
            break
        failed = True
        _log_structured("warn", "polling.failed", attempt=attempt + 1, reason=str(error))
        await asyncio.sleep(min(2.0, 0.2 * (attempt + 1)))
    if failed:
        _log_structured("error", "bot.stopped", transport="polling")
    try:
        await bot.session.close()
    except Exception:
        pass


def _log_structured(level: str, event: str, **fields) -> None:
    record = {"ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "level": level, "event": event}
    record.update(fields)
    print(json.dumps(record, ensure_ascii=False), flush=True)


def _ops_authorized(request) -> bool:
    token = os.environ.get("BOTFORGE_ADMIN_TOKEN", "").strip()
    if not token or token == "replace-me-with-a-long-random-token":
        return False
    return request.headers.get("Authorization", "") == f"Bearer {token}"


def _ops_uptime() -> int:
    started = float(_OPS_STATE.get("started", time.monotonic()))
    return max(0, int(round(time.monotonic() - started)))


async def _ops_health(request):
    from aiohttp import web
    return web.json_response({"ok": True, "service": "botforge-bot", "uptimeSeconds": _ops_uptime()})


async def _ops_admin_page(request):
    from aiohttp import web
    return web.Response(text=_ADMIN_PANEL_HTML, content_type="text/html")


async def _ops_metrics(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    if logic is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    stats = json.loads(logic.admin_stats_json())
    lines = [
        "# HELP botforge_updates_total Handled updates",
        "# TYPE botforge_updates_total counter",
        f"botforge_updates_total {stats.get('updates', 0)}",
        f"botforge_errors_total {stats.get('errors', 0)}",
        f"botforge_known_users {stats.get('users', 0)}",
        f"botforge_subscribers {stats.get('subscribers', 0)}",
        f"botforge_orders_total {stats.get('orders', 0)}",
        f"botforge_uptime_seconds {_ops_uptime()}",
        "",
    ]
    return web.Response(text="\n".join(lines), content_type="text/plain")


async def _ops_stats(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    if logic is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    stats = json.loads(logic.admin_stats_json())
    payload = {"ok": True, "uptimeSeconds": _ops_uptime()}
    payload.update(stats)
    return web.json_response(payload)


async def _ops_backup(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    if logic is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    return web.Response(text=logic.admin_backup_json(), content_type="application/json")


async def _ops_restore(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    if logic is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    try:
        raw = await request.text()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid-backup"}, status=400)
    if logic.restore_backup_json(raw):
        return web.json_response({"ok": True})
    return web.json_response({"ok": False, "error": "invalid-backup"}, status=400)


async def _ops_broadcast(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    transport = _OPS_STATE.get("transport")
    if logic is None or transport is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid-json"}, status=400)
    if not isinstance(payload, dict):
        return web.json_response({"ok": False, "error": "invalid-json"}, status=400)
    text = str(payload.get("text") or "").strip()
    if not text or len(text) > 4096:
        return web.json_response({"ok": False, "error": "invalid-text"}, status=400)
    segment = str(payload.get("segment") or "all").strip().casefold() or "all"
    try:
        offset = max(0, int(payload.get("offset") or 0))
        limit = min(100, max(1, int(payload.get("limit") or 25)))
    except (TypeError, ValueError):
        offset, limit = 0, 25
    total = logic.admin_recipient_total(segment)
    recipients = logic.admin_recipients(segment, offset, limit)
    sent = 0
    failed = 0
    for chat_id in recipients:
        try:
            await transport.send_to_channel(str(chat_id), text)
            sent += 1
        except Exception:
            failed += 1
    _log_structured("info", "admin.broadcast", segment=segment, total=total, sent=sent, failed=failed)
    next_offset = offset + len(recipients) if offset + len(recipients) < total else None
    return web.json_response({"ok": True, "segment": segment, "total": total, "sent": sent, "failed": failed, "nextOffset": next_offset})


def _register_ops_routes(app) -> None:
    app.router.add_get("/health", _ops_health)
    app.router.add_get("/admin", _ops_admin_page)
    app.router.add_get("/metrics", _ops_metrics)
    app.router.add_get("/admin/api/stats", _ops_stats)
    app.router.add_get("/admin/api/backup", _ops_backup)
    app.router.add_post("/admin/api/backup", _ops_backup)
    app.router.add_post("/admin/api/broadcast", _ops_broadcast)
    app.router.add_post("/admin/api/restore", _ops_restore)


async def _run_admin_server(host: str, port: int) -> None:
    from aiohttp import web
    app = web.Application()
    _register_ops_routes(app)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, host, port)
    await site.start()
    _log_structured("info", "admin.listening", host=host, port=port)
    await asyncio.Event().wait()


def build_aiogram_app(token: str):
    from datetime import timedelta
    from aiogram import Bot, Dispatcher
    from aiogram.exceptions import TelegramAPIError, TelegramRetryAfter
    from aiogram.types import (
        CallbackQuery,
        ChatPermissions,
        InlineKeyboardButton,
        InlineKeyboardMarkup,
        KeyboardButton,
        Message as TelegramMessage,
        ReplyKeyboardMarkup,
        WebAppInfo,
    )

    bot = Bot(token=token)
    dispatcher = Dispatcher()
    logic = Logic()
    min_interval = float(os.environ.get("BOTFORGE_MIN_SEND_INTERVAL", "0.05"))

    def build_user(source) -> User:
        return User(
            id=source.id,
            name=source.full_name,
            username=source.username or "",
            is_admin=False,
        )

    class AiogramTransport:
        def __init__(self, chat_id: int, incoming_message_id: int | None = None) -> None:
            self.chat_id = chat_id
            self.incoming_message_id = incoming_message_id
            self._lock = asyncio.Lock()
            self._last_sent = 0.0

        def _resolve_message_id(self, message_id: str) -> int:
            if message_id.isdigit() or (message_id.startswith("-") and message_id[1:].isdigit()):
                return int(message_id)
            return self.incoming_message_id or 0

        def _resolve_chat(self, chat_id: str):
            text = chat_id.strip()
            return int(text) if text.lstrip("-").isdigit() else text

        async def _call(self, action):
            loop = asyncio.get_running_loop()
            async with self._lock:
                for _attempt in range(3):
                    delay = min_interval - (loop.time() - self._last_sent)
                    if delay > 0:
                        await asyncio.sleep(delay)
                    try:
                        await action()
                        self._last_sent = loop.time()
                        return
                    except TelegramRetryAfter as error:
                        await asyncio.sleep(min(float(error.retry_after), 30.0))
                    except TelegramAPIError:
                        logging.exception("Telegram could not send a message.")
                        return

        async def send_message(self, text, buttons=None, reply_to=None):
            markup = None
            if buttons:
                markup = InlineKeyboardMarkup(
                    inline_keyboard=[[InlineKeyboardButton(text=button.text, callback_data=button.payload) for button in buttons]]
                )
            await self._call(lambda: bot.send_message(self.chat_id, text, reply_markup=markup))

        async def send_mini_app(self, text, url, button):
            if not (isinstance(url, str) and url.startswith("https://") and len("https://") < len(url) <= 2048 and not any(ch.isspace() for ch in url)):
                logging.error("Mini app URL must be a public HTTPS address; message skipped.")
                return
            markup = InlineKeyboardMarkup(
                inline_keyboard=[[InlineKeyboardButton(text=button or "Open mini app", web_app=WebAppInfo(url=url))]]
            )
            await self._call(lambda: bot.send_message(self.chat_id, text, reply_markup=markup))

        async def send_media(self, kind, url, caption):
            if kind == "video":
                await self._call(lambda: bot.send_video(self.chat_id, url, caption=caption))
            elif kind == "document":
                await self._call(lambda: bot.send_document(self.chat_id, url, caption=caption))
            else:
                await self._call(lambda: bot.send_photo(self.chat_id, url, caption=caption))

        async def send_keyboard(self, text, buttons):
            markup = ReplyKeyboardMarkup(
                keyboard=[[KeyboardButton(text=label)] for label in buttons],
                resize_keyboard=True,
            )
            await self._call(lambda: bot.send_message(self.chat_id, text, reply_markup=markup))

        async def edit_message(self, message_id, text):
            target = self._resolve_message_id(message_id)
            await self._call(lambda: bot.edit_message_text(text=text, chat_id=self.chat_id, message_id=target))

        async def delete_message(self, message_id):
            target = self._resolve_message_id(message_id)
            await self._call(lambda: bot.delete_message(self.chat_id, target))

        async def pin_message(self, message_id):
            target = self._resolve_message_id(message_id)
            await self._call(lambda: bot.pin_chat_message(self.chat_id, target))

        async def send_to_channel(self, chat_id, text):
            target = self._resolve_chat(chat_id)
            await self._call(lambda: bot.send_message(target, text))

        async def warn_user(self, user, reason):
            await self._call(lambda: bot.send_message(self.chat_id, f"Warning for {user.name}: {reason}"))

        async def mute_user(self, user, minutes):
            permissions = ChatPermissions(can_send_messages=False)
            await self._call(
                lambda: bot.restrict_chat_member(
                    self.chat_id,
                    user.id,
                    permissions=permissions,
                    until_date=timedelta(minutes=int(minutes)),
                )
            )

        async def ban_user(self, user, reason):
            await self._call(lambda: bot.ban_chat_member(self.chat_id, user.id))

        async def set_role(self, user, role):
            if role == "admin":
                await self._call(lambda: bot.promote_chat_member(self.chat_id, user.id))
            else:
                logging.info("Role for user %s set to %s", user.name, role)

    async def process_event(event: dict) -> None:
        user = User(
            id=int(event.get("userId") or 0),
            name=str(event.get("userName") or ""),
            username=str(event.get("username") or ""),
            is_admin=bool(event.get("isAdmin", False)),
        )
        try:
            await logic.handle_message(
                str(event.get("text") or ""),
                user,
                AiogramTransport(event.get("chatId", user.id), event.get("messageId")),
                is_button=bool(event.get("isButton", False)),
                mini_app_data=event.get("miniAppData"),
            )
        except Exception as error:
            logic.record_error(str(error))
            _log_structured("error", "handler.failed")

    async def dispatch_event(event: dict) -> None:
        if _redis_target() is not None:
            try:
                if await _queue_enqueue(event):
                    return
            except Exception:
                _log_structured("warn", "queue.enqueue_failed")
        await process_event(event)

    if _redis_target() is not None:
        try:
            _worker_count = min(32, max(1, int(os.environ.get("BOTFORGE_WORKERS", "1") or "1")))

            async def _worker_loop() -> None:
                while True:
                    try:
                        raw = await _queue_pop()
                        if not raw:
                            await asyncio.sleep(0.15)
                            continue
                        event = json.loads(raw)
                        if isinstance(event, dict):
                            await process_event(event)
                    except Exception as error:
                        _log_structured("warn", "queue.worker_failed", error=str(error))
                        await asyncio.sleep(0.5)

            _queue_loop = asyncio.get_running_loop()
            for _index in range(_worker_count):
                _queue_loop.create_task(_worker_loop())
            _log_structured("info", "queue.worker_started", backend="redis", workers=_worker_count)
        except RuntimeError:
            pass

    @dispatcher.message()
    async def handle_message(message: TelegramMessage) -> None:
        if message.from_user is None:
            return
        trigger = None
        mini_app_data = None
        source = message.from_user
        web_app_data = getattr(message, "web_app_data", None)
        if web_app_data is not None:
            trigger = "[mini_app]"
            mini_app_data = str(getattr(web_app_data, "data", ""))
        elif message.photo:
            trigger = "[photo]"
        elif message.document:
            trigger = "[file]"
        elif message.new_chat_members:
            trigger = "[join]"
            source = message.new_chat_members[0]
        elif message.text is not None:
            trigger = message.text
        if trigger is None:
            return
        update_key = f"message:{message.chat.id}:{message.message_id}"
        if _is_duplicate_update(update_key):
            _log_structured("info", "update.duplicate", kind="message")
            return
        user = build_user(source)
        await dispatch_event(
            {
                "key": f"message:{message.chat.id}:{message.message_id}",
                "text": trigger,
                "userId": user.id,
                "userName": user.name,
                "username": user.username,
                "isAdmin": user.is_admin,
                "isButton": False,
                "miniAppData": mini_app_data,
                "chatId": message.chat.id,
                "messageId": message.message_id,
            }
        )

    @dispatcher.callback_query()
    async def handle_callback(callback: CallbackQuery) -> None:
        if callback.data is None or callback.from_user is None or callback.message is None:
            return
        await callback.answer()
        if _is_duplicate_update(f"callback:{callback.id}"):
            _log_structured("info", "update.duplicate", kind="callback")
            return
        user = build_user(callback.from_user)
        await dispatch_event(
            {
                "key": f"callback:{callback.id}",
                "text": callback.data,
                "userId": user.id,
                "userName": user.name,
                "username": user.username,
                "isAdmin": user.is_admin,
                "isButton": True,
                "chatId": callback.message.chat.id,
                "messageId": callback.message.message_id,
            }
        )

    @dispatcher.message_reaction()
    async def handle_reaction(reaction) -> None:
        if reaction.user is None:
            return
        emoji = next((getattr(item, "emoji", None) for item in reaction.new_reaction if getattr(item, "emoji", None)), None)
        if emoji is None:
            return
        if _is_duplicate_update(f"reaction:{reaction.chat.id}:{getattr(reaction, 'message_id', 0)}:{emoji}"):
            _log_structured("info", "update.duplicate", kind="reaction")
            return
        user = build_user(reaction.user)
        await dispatch_event(
            {
                "key": f"reaction:{reaction.chat.id}:{getattr(reaction, 'message_id', 0)}:{emoji}",
                "text": f"[reaction] {emoji}",
                "userId": user.id,
                "userName": user.name,
                "username": user.username,
                "isAdmin": user.is_admin,
                "isButton": False,
                "chatId": reaction.chat.id,
            }
        )

    @dispatcher.poll_answer()
    async def handle_poll_answer(answer) -> None:
        if getattr(answer, "user", None) is None:
            return
        if _is_duplicate_update(f"poll:{getattr(answer, 'poll_id', '')}:{getattr(answer.user, 'id', 0)}"):
            _log_structured("info", "update.duplicate", kind="poll")
            return
        user = build_user(answer.user)
        await dispatch_event(
            {
                "key": f"poll:{getattr(answer, 'poll_id', '')}:{user.id}",
                "text": "[poll]",
                "userId": user.id,
                "userName": user.name,
                "username": user.username,
                "isAdmin": user.is_admin,
                "isButton": False,
                "chatId": user.id,
            }
        )

"##);
        let schedules = self.scheduled_intervals();
        if !schedules.is_empty() {
            out.push_str("    async def run_schedule(every: str) -> None:\n");
            out.push_str(
                "        chat_value = os.environ.get(\"BOTFORGE_ADMIN_CHAT_ID\", \"\").strip()\n",
            );
            out.push_str("        if not chat_value:\n            return\n");
            out.push_str("        target = int(chat_value) if chat_value.lstrip(\"-\").isdigit() else chat_value\n");
            out.push_str("        seconds = {\"minute\": 60, \"hour\": 3600, \"day\": 86400}.get(every, 3600)\n");
            out.push_str("        scheduler_user = User(id=0, name=\"Scheduler\")\n");
            out.push_str("        while True:\n");
            out.push_str("            await asyncio.sleep(seconds)\n");
            out.push_str("            try:\n");
            out.push_str("                await dispatch_event({\n");
            out.push_str("                    \"key\": f\"schedule:{every}:{int(time.time() // seconds)}\",\n");
            out.push_str("                    \"text\": f\"[schedule:{every}]\",\n");
            out.push_str("                    \"userId\": scheduler_user.id,\n");
            out.push_str("                    \"userName\": scheduler_user.name,\n");
            out.push_str("                    \"username\": scheduler_user.username,\n");
            out.push_str("                    \"isAdmin\": False,\n");
            out.push_str("                    \"isButton\": False,\n");
            out.push_str("                    \"chatId\": target,\n");
            out.push_str("                })\n");
            out.push_str("            except Exception:\n");
            out.push_str(
                "                logging.exception(\"The scheduled handler failed.\")\n\n",
            );
            out.push_str("    try:\n");
            out.push_str("        _running_loop = asyncio.get_running_loop()\n");
            out.push_str("    except RuntimeError:\n");
            out.push_str("        _running_loop = None\n");
            out.push_str("    if _running_loop is not None:\n");
            for every in &schedules {
                let _ = writeln!(
                    out,
                    "        _running_loop.create_task(run_schedule({}))",
                    py_string(every)
                );
            }
            out.push('\n');
        }
        out.push_str("    _OPS_STATE.update(logic=logic, transport=AiogramTransport(0), started=time.monotonic())\n");
        out.push_str("__START_POLLING_OPS__\n");
        out.push_str("    return bot, dispatcher\n\n\n");
        out.push_str("async def run_bot() -> None:\n");
        out.push_str("    _load_env_file()\n");
        out.push_str("    logging.basicConfig(level=os.environ.get(\"LOG_LEVEL\", \"INFO\"))\n");
        out.push_str("    token = os.environ.get(\"TELEGRAM_BOT_TOKEN\", \"\").strip()\n");
        out.push_str("    if not token or token == \"replace-me-with-your-bot-token\":\n");
        let missing_token = self.runtime_text(
            "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
            "توکن TELEGRAM_BOT_TOKEN پیدا نشد. فایل .env.example را به .env کپی کن و توکن رباتت را بگذار.",
        );
        let _ = writeln!(
            out,
            "        raise SystemExit({})",
            py_string(&missing_token)
        );
        out.push_str("    bot, dispatcher = build_aiogram_app(token)\n");
        let configured = match self.options.transport {
            TransportMode::Polling => "polling",
            TransportMode::Webhook => "webhook",
        };
        let _ = writeln!(
            out,
            "    mode = resolve_transport({})",
            py_string(configured)
        );
        out.push_str("    if mode == \"webhook\":\n");
        out.push_str("        try:\n");
        out.push_str("            from aiohttp import web\n");
        out.push_str("            from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application\n");
        out.push_str("            base_url = os.environ.get(\"WEBHOOK_BASE_URL\", \"\").strip()\n");
        out.push_str("            if not base_url or base_url == \"https://example.com\":\n");
        let missing_webhook = self.runtime_text(
            "Missing WEBHOOK_BASE_URL. Set it in .env to run webhook mode.",
            "آدرس WEBHOOK_BASE_URL پیدا نشد. برای اجرای حالت وب‌هوک آن را در .env بگذار.",
        );
        let _ = writeln!(
            out,
            "                raise RuntimeError({})",
            py_string(&missing_webhook)
        );
        out.push_str("            path = os.environ.get(\"WEBHOOK_PATH\", \"/telegram\").strip() or \"/telegram\"\n");
        out.push_str("            secret = os.environ.get(\"WEBHOOK_SECRET\", \"\").strip()\n");
        out.push_str("            port = int(os.environ.get(\"PORT\", \"8080\"))\n");
        out.push_str("            app = web.Application()\n");
        out.push_str("            _register_ops_routes(app)\n");
        out.push_str("            handler = SimpleRequestHandler(dispatcher=dispatcher, bot=bot, secret_token=secret or None)\n");
        out.push_str("            handler.register(app, path=path)\n");
        out.push_str("            setup_application(app, dispatcher, bot=bot)\n");
        out.push_str("            await bot.set_webhook(f\"{base_url.rstrip('/')}{path}\", secret_token=secret or None)\n");
        out.push_str("            runner = web.AppRunner(app)\n");
        out.push_str("            await runner.setup()\n");
        out.push_str("            site = web.TCPSite(runner, \"0.0.0.0\", port)\n");
        out.push_str("            await site.start()\n");
        out.push_str("            _log_structured(\"info\", \"webhook.listening\", port=port)\n");
        out.push_str("            stop = _install_stop_event()\n");
        out.push_str("            await stop.wait()\n");
        out.push_str(
            "            _log_structured(\"info\", \"bot.shutdown\", transport=\"webhook\")\n",
        );
        out.push_str("            try:\n                await bot.delete_webhook()\n            except Exception:\n                pass\n");
        out.push_str("            await runner.cleanup()\n");
        out.push_str("            try:\n                await bot.session.close()\n            except Exception:\n                pass\n");
        out.push_str("        except Exception as error:\n");
        out.push_str("            _log_structured(\"warn\", \"transport.failover\", from_transport=\"webhook\", to_transport=\"polling\", reason=str(error))\n");
        out.push_str("            await _run_polling(bot, dispatcher)\n");
        out.push_str("    else:\n");
        out.push_str("        await _run_polling(bot, dispatcher)\n\n\n");
        let mut out = out;
        out = out.replace("__ADMIN_PANEL_HTML__", &py_string(admin_panel_html()));
        out = out.replace(
            "__QUEUE_NAME__",
            &py_string(&format!("botforge:{}:updates", self.package)),
        );
        out = out.replace("__START_POLLING_OPS__\n", "");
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

    fn entry_guard(&self) -> String {
        "if __name__ == \"__main__\":\n    asyncio.run(run_bot())\n".to_string()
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
        out.push_str("from __future__ import annotations\n\n");
        out.push_str(
            "import asyncio\nimport json\nimport logging\nimport os\nimport re\nimport time\n",
        );
        if database_enabled(self.ir) {
            out.push_str("import sqlite3\n");
        }
        if has_external_blocks(self.ir) {
            out.push_str(
                "import json\nimport re\nimport time\nimport urllib.error\nimport urllib.request\n",
            );
        } else if has_mini_app_blocks(self.ir) {
            out.push_str("import json\n");
        }
        out.push_str(
            "from dataclasses import dataclass\nfrom typing import Protocol, Sequence\n\n\n",
        );
        out.push_str(&self.runtime_code_without_imports());
        out.push('\n');
        if database_enabled(self.ir) {
            out.push_str(&self.database_code(false));
            out.push('\n');
        }
        out.push_str(&self.logic_code(None));
        out.push('\n');
        out.push_str(&self.adapter_code());
        out.push_str(&self.entry_guard());
        out
    }

    fn runtime_code_without_imports(&self) -> String {
        let full = self.runtime_code();
        full.lines()
            .skip_while(|line| {
                *line == "from __future__ import annotations"
                    || *line == "from dataclasses import dataclass"
                    || *line == "from typing import Protocol, Sequence"
                    || line.trim().is_empty()
            })
            .collect::<Vec<_>>()
            .join("\n")
            + "\n"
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
        let external = has_external_blocks(self.ir);
        out.push_str("import json\nimport sys\nimport unittest\nfrom pathlib import Path\n");
        if db_enabled || external {
            out.push_str("import os\n");
        }
        out.push('\n');
        out.push_str("ROOT = Path(__file__).resolve().parents[1]\n");
        out.push_str("if str(ROOT) not in sys.path:\n    sys.path.insert(0, str(ROOT))\n\n");
        if db_enabled {
            out.push_str("os.environ[\"BOTFORGE_DB_PATH\"] = \":memory:\"\n");
        }
        if external {
            out.push_str("os.environ[\"BOTFORGE_OFFLINE\"] = \"1\"\n");
        }
        if db_enabled || external {
            out.push('\n');
        }
        match import_mode {
            TestImport::SingleFile => {
                out.push_str("import bot as app\n");
            }
            TestImport::Package => {
                let _ = writeln!(out, "from {}.logic import Logic", self.package);
                let _ = writeln!(out, "from {}.runtime import User", self.package);
                let _ = writeln!(
                    out,
                    "from {}.main import _resp_encode, _resp_parse",
                    self.package
                );
                if db_enabled {
                    let _ = writeln!(out, "from {}.database import Database", self.package);
                }
            }
            TestImport::Flat => {
                out.push_str("from logic import Logic\n");
                out.push_str("from runtime import User\n");
                out.push_str("from main import _resp_encode, _resp_parse\n");
                if db_enabled {
                    out.push_str("from database import Database\n");
                }
            }
        }
        out.push_str("\n\nclass FakeTelegramTransport:\n");
        out.push_str("    def __init__(self) -> None:\n        self.messages = []\n\n");
        out.push_str(r##"    async def send_message(self, text, buttons=None, reply_to=None) -> None:
        self.messages.append(
            {
                "text": text,
                "buttons": [button.text for button in (buttons or [])],
                "reply_to": reply_to,
            }
        )

    async def send_mini_app(self, text, url, button) -> None:
        self.messages.append({"text": text, "buttons": [button], "reply_to": None})

    async def send_media(self, kind, url, caption) -> None:
        self.messages.append({"text": caption or f"[{kind}] {url}", "buttons": [], "reply_to": None})

    async def send_keyboard(self, text, buttons) -> None:
        self.messages.append({"text": text, "buttons": list(buttons), "reply_to": None})

    async def edit_message(self, message_id, text) -> None:
        self.messages.append({"text": text, "buttons": [], "reply_to": message_id})

    async def delete_message(self, message_id) -> None:
        self.messages.append({"text": f"deleted {message_id}", "buttons": [], "reply_to": None})

    async def pin_message(self, message_id) -> None:
        self.messages.append({"text": f"pinned {message_id}", "buttons": [], "reply_to": None})

    async def send_to_channel(self, chat_id, text) -> None:
        self.messages.append({"text": f"[{chat_id}] {text}", "buttons": [], "reply_to": None})

    async def warn_user(self, user, reason) -> None:
        self.messages.append({"text": f"warn {user.name}: {reason}", "buttons": [], "reply_to": None})

    async def mute_user(self, user, minutes) -> None:
        self.messages.append({"text": f"mute {user.name} {minutes}", "buttons": [], "reply_to": None})

    async def ban_user(self, user, reason) -> None:
        self.messages.append({"text": f"ban {user.name}: {reason}", "buttons": [], "reply_to": None})

    async def set_role(self, user, role) -> None:
        self.messages.append({"text": f"role {user.name} {role}", "buttons": [], "reply_to": None})


"##);
        out.push_str("class BotLogicTests(unittest.IsolatedAsyncioTestCase):\n");
        let logic_expr = match import_mode {
            TestImport::SingleFile => "app.Logic()",
            TestImport::Package | TestImport::Flat => "Logic()",
        };
        let user_expr = match import_mode {
            TestImport::SingleFile => "app.User(id=1, name=\"Mina\", username=\"mina_test\")",
            TestImport::Package | TestImport::Flat => {
                "User(id=1, name=\"Mina\", username=\"mina_test\")"
            }
        };
        out.push_str("    def test_project_logic_starts(self) -> None:\n");
        let _ = writeln!(out, "        logic = {logic_expr}");
        out.push_str("        self.assertIsNotNone(logic)\n");
        let resp_module = match import_mode {
            TestImport::SingleFile => "app",
            TestImport::Package | TestImport::Flat => "",
        };
        let _ = writeln!(
            out,
            "\n    def test_redis_queue_resp_helpers(self) -> None:"
        );
        let encode_expr = if resp_module.is_empty() {
            "_resp_encode([\"SET\", \"key\", \"1\"])".to_string()
        } else {
            format!("{resp_module}._resp_encode([\"SET\", \"key\", \"1\"])")
        };
        let parse_expr = |payload: &str| {
            if resp_module.is_empty() {
                format!("_resp_parse(b{})[0]", py_string(payload))
            } else {
                format!("{resp_module}._resp_parse(b{})[0]", py_string(payload))
            }
        };
        let _ = writeln!(
            out,
            "        self.assertTrue({encode_expr}.startswith(b\"*3\\r\\n\"))"
        );
        let _ = writeln!(
            out,
            "        self.assertEqual({}, \"OK\")",
            parse_expr("+OK\r\n")
        );
        let _ = writeln!(
            out,
            "        self.assertEqual({}, \"hello\")",
            parse_expr("$5\r\nhello\r\n")
        );
        let _ = writeln!(
            out,
            "\n    async def test_admin_stats_backup_and_segments(self) -> None:"
        );
        let _ = writeln!(out, "        logic = {logic_expr}");
        out.push_str("        transport = FakeTelegramTransport()\n");
        let admin_user_expr = match import_mode {
            TestImport::SingleFile => {
                "app.User(id=42, name=\"Mina\", username=\"mina_test\", is_admin=True)"
            }
            TestImport::Package | TestImport::Flat => {
                "User(id=42, name=\"Mina\", username=\"mina_test\", is_admin=True)"
            }
        };
        let _ = writeln!(
            out,
            "        await logic.handle_message(\"hello\", {admin_user_expr}, transport)"
        );
        out.push_str(
            "        logic.record_error(\"bad token 123456789:ABCDEFGHIJKLMNOPQRSTUV\")\n",
        );
        out.push_str("        stats = json.loads(logic.admin_stats_json())\n");
        out.push_str("        self.assertEqual(stats[\"updates\"], 1)\n");
        out.push_str("        self.assertEqual(stats[\"users\"], 1)\n");
        out.push_str("        self.assertEqual(stats[\"errors\"], 1)\n");
        out.push_str("        self.assertEqual(logic.admin_recipient_total(\"users\"), 1)\n");
        out.push_str("        self.assertEqual(logic.admin_recipient_total(\"admins\"), 1)\n");
        out.push_str(
            "        self.assertEqual(logic.admin_recipients(\"all\", 0, 25), [\"42\"])\n",
        );
        out.push_str("        backup = logic.admin_backup_json()\n");
        out.push_str("        self.assertIn(\"project\", backup)\n");
        out.push_str("        self.assertNotIn(\"ABCDEFGHIJKLMNOPQRSTUV\", backup)\n");
        out.push_str("        self.assertTrue(logic.restore_backup_json(backup))\n");
        out.push_str("        self.assertFalse(logic.restore_backup_json(\"{ nope\"))\n");
        out.push_str("        self.assertTrue(logic.restore_backup_json(json.dumps({\"variables\": {\"restore_check\": 3}, \"tables\": {\"restore_k\": \"ok\"}})))\n");
        out.push_str("        self.assertEqual(logic.variables.get(\"restore_check\"), 3)\n");
        out.push_str("        self.assertEqual(logic.tables.get(\"restore_k\"), \"ok\")\n");
        if has_mini_app_blocks(self.ir) {
            let logic_cls = match import_mode {
                TestImport::SingleFile => "app.Logic",
                TestImport::Package | TestImport::Flat => "Logic",
            };
            let _ = writeln!(
                out,
                "\n    def test_mini_app_data_is_validated(self) -> None:"
            );
            for (payload, expected) in [
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":42,\"duration\":15}",
                    "42",
                ),
                ("{\"v\":1,\"game\":\"tap\",\"score\":0,\"duration\":5}", "0"),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":-1,\"duration\":15}",
                    "0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":100001,\"duration\":15}",
                    "0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":1.5,\"duration\":15}",
                    "0",
                ),
                (
                    "{\"v\":2,\"game\":\"tap\",\"score\":5,\"duration\":15}",
                    "0",
                ),
                (
                    "{\"v\":1,\"game\":\"other\",\"score\":5,\"duration\":15}",
                    "0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":5,\"duration\":121}",
                    "0",
                ),
                ("not-json", "0"),
            ] {
                let _ = writeln!(
                    out,
                    "        self.assertEqual({logic_cls}.validate_mini_app_data({}), {expected})",
                    py_string(payload)
                );
            }
            let _ = writeln!(
                out,
                "        self.assertEqual({logic_cls}.validate_mini_app_data(\"x\" * 3000), 0)"
            );
        }
        if db_enabled {
            let db_expr = match import_mode {
                TestImport::SingleFile => "app.Database",
                TestImport::Package | TestImport::Flat => "Database",
            };
            let _ = writeln!(out, "\n    def test_database_data_store(self) -> None:");
            let _ = writeln!(out, "        db = {db_expr}(\":memory:\")");
            out.push_str("        db.set(\"p1\", \"Mina\", 12)\n");
            out.push_str("        db.set(\"p2\", \"Ali\", 20)\n");
            out.push_str("        db.update(\"p1\", \"Mina\", 30)\n");
            out.push_str("        self.assertEqual(db.get(\"p1\"), \"Mina\")\n");
            out.push_str("        self.assertEqual(db.count(), 2)\n");
            out.push_str("        self.assertEqual(db.sort(\"desc\"), [\"p1\", \"p2\"])\n");
            out.push_str("        self.assertEqual(db.rank(\"p1\"), 1)\n");
            out.push_str("        self.assertEqual(db.rank(\"p2\"), 2)\n");
            out.push_str("        db.delete(\"p2\")\n");
            out.push_str("        self.assertEqual(db.count(), 1)\n");
            out.push_str("        db.clear()\n");
            out.push_str("        self.assertEqual(db.count(), 0)\n");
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
                let _ = writeln!(
                    out,
                    "\n    def test_database_migration_keeps_old_data(self) -> None:"
                );
                out.push_str("        import tempfile\n");
                out.push_str("        with tempfile.TemporaryDirectory() as tmp:\n");
                let _ = writeln!(
                    out,
                    "            db = {db_expr}(f\"{{tmp}}/migration.db\", auto_migrate=False)"
                );
                let _ = writeln!(
                    out,
                    "            db.migrate_until({})",
                    check.before_scripts
                );
                let _ = writeln!(
                    out,
                    "            db.execute_raw({})",
                    py_string(&insert_sql)
                );
                out.push_str("            db.migrate()\n");
                let _ = writeln!(
                    out,
                    "            row = db.fetch_one_raw({})",
                    py_string(&select_sql)
                );
                out.push_str("            self.assertIsNotNone(row)\n");
                let _ = writeln!(
                    out,
                    "            self.assertEqual(str(row[{}]), {})",
                    py_string(&keys),
                    py_string(&key_value)
                );
                let _ = writeln!(
                    out,
                    "            self.assertIn({}, db.table_columns({}))",
                    py_string(&check.new_column),
                    py_string(&check.table_name)
                );
            }
        }

        if has_economy_blocks(self.ir) {
            let db_expr = match import_mode {
                TestImport::SingleFile => "app.Database",
                TestImport::Package | TestImport::Flat => "Database",
            };
            let _ = writeln!(
                out,
                "\n    def test_economy_is_atomic_and_replay_safe(self) -> None:"
            );
            let _ = writeln!(out, "        db = {db_expr}(\":memory:\")");
            out.push_str("        self.assertTrue(db.reward_once(\"u1\", \"mission\", 10))\n");
            out.push_str("        self.assertFalse(db.reward_once(\"u1\", \"mission\", 10))\n");
            out.push_str("        self.assertTrue(db.daily_reward(\"u1\", 5))\n");
            out.push_str("        self.assertFalse(db.daily_reward(\"u1\", 5))\n");
            out.push_str("        self.assertEqual(db.coins(\"u1\"), 15)\n");
            out.push_str("        self.assertTrue(db.buy(\"u1\", \"apple\", 10))\n");
            out.push_str("        self.assertFalse(db.buy(\"u1\", \"apple\", 10))\n");
            out.push_str("        self.assertEqual(db.coins(\"u1\"), 5)\n");
            out.push_str("        self.assertEqual(db.inventory_count(\"u1\", \"apple\"), 1)\n");
            out.push_str("        db.inventory_add(\"u1\", \"key\", 2)\n");
            out.push_str("        self.assertEqual(db.inventory_count(\"u1\", \"key\"), 2)\n");
            out.push_str("        self.assertTrue(db.inventory_remove(\"u1\", \"key\", 1))\n");
            out.push_str("        self.assertFalse(db.inventory_remove(\"u1\", \"key\", 5))\n");
            out.push_str("        self.assertEqual(db.inventory_count(\"u1\", \"key\"), 1)\n");
            out.push_str("        db.add_xp(\"u1\", 150)\n");
            out.push_str("        self.assertEqual(db.level(\"u1\"), 2)\n");
            out.push_str("        db.set_lives(\"u1\", 2)\n");
            out.push_str("        self.assertEqual(db.lives(\"u1\"), 2)\n");
            out.push_str(
                "        self.assertEqual(db.sales_report(), \"orders=1, revenue=10, paid=1\")\n",
            );
            out.push_str("        self.assertIn(\"apple\", db.last_receipt(\"u1\"))\n");
            out.push_str("        db.set_payment_status(\"u1\", \"pending\")\n");
            out.push_str("        self.assertEqual(db.last_payment_status(\"u1\"), \"pending\")\n");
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
            let _ = writeln!(
                out,
                "\n    async def test_external_services_fail_safely(self) -> None:"
            );
            let _ = writeln!(out, "        logic = {logic_expr}");
            out.push_str("        transport = FakeTelegramTransport()\n");
            let call = if is_button {
                format!(
                    "await logic.handle_message({}, {user_expr}, transport, is_button=True)",
                    py_string(&input_text)
                )
            } else {
                format!(
                    "await logic.handle_message({}, {user_expr}, transport)",
                    py_string(&input_text)
                )
            };
            let _ = writeln!(out, "        {call}");
            out.push_str("        self.assertIsInstance(transport.messages, list)\n");
        }

        for (index, event) in self.events.iter().enumerate() {
            let (input_text, is_button, mini_app_data) = match event.block_type.as_str() {
                "event_command" => {
                    let command = field_str(event, "command");
                    (command.to_string(), false, None)
                }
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
                "\n    async def test_event_{}_{}(self) -> None:",
                index + 1,
                sanitize_identifier(&event.id, "")
            );
            let _ = writeln!(out, "        logic = {logic_expr}");
            out.push_str("        transport = FakeTelegramTransport()\n");
            let args = match (is_button, &mini_app_data) {
                (true, Some(data)) => format!("is_button=True, mini_app_data={}", py_string(data)),
                (true, None) => "is_button=True".to_string(),
                (false, Some(data)) => format!("mini_app_data={}", py_string(data)),
                (false, None) => String::new(),
            };
            let call = if args.is_empty() {
                format!(
                    "await logic.handle_message({}, {user_expr}, transport)",
                    py_string(&input_text)
                )
            } else {
                format!(
                    "await logic.handle_message({}, {user_expr}, transport, {args})",
                    py_string(&input_text)
                )
            };
            let _ = writeln!(out, "        {call}");
            if !has_dynamic {
                let expected = expected_literals
                    .iter()
                    .map(|text| py_string(text))
                    .collect::<Vec<_>>()
                    .join(", ");
                let _ = writeln!(
                    out,
                    "        self.assertEqual([message[\"text\"] for message in transport.messages], [{expected}])"
                );
            } else {
                out.push_str("        self.assertIsInstance(transport.messages, list)\n");
            }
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
                "send_message" => {
                    if let Some(text) = self.literal_text(block, "text") {
                        messages.push(text);
                    } else {
                        has_dynamic = true;
                    }
                }
                "send_buttons" | "send_mini_app" => {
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

    fn run_sh(&self) -> String {
        match self.options.output_mode {
            OutputMode::SingleFile => "#!/usr/bin/env sh\nset -eu\npython bot.py\n".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => {
                    format!(
                        "#!/usr/bin/env sh\nset -eu\npython -m {}.main\n",
                        self.package
                    )
                }
                FolderStructure::Flat => "#!/usr/bin/env sh\nset -eu\npython main.py\n".to_string(),
            },
        }
    }

    fn run_bat(&self) -> String {
        match self.options.output_mode {
            OutputMode::SingleFile => "@echo off\r\npython bot.py\r\n".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => {
                    format!("@echo off\r\npython -m {}.main\r\n", self.package)
                }
                FolderStructure::Flat => "@echo off\r\npython main.py\r\n".to_string(),
            },
        }
    }

    fn dockerfile(&self) -> String {
        let mut out = String::new();
        out.push_str("FROM python:3.12-slim\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("ENV PYTHONDONTWRITEBYTECODE=1 \\\n    PYTHONUNBUFFERED=1\n\n");
        out.push_str("COPY requirements.txt requirements.lock ./\n");
        out.push_str("RUN pip install --no-cache-dir -r requirements.lock\n\n");
        out.push_str("COPY . .\n\n");
        if self.options.transport == TransportMode::Webhook {
            out.push_str("EXPOSE 8080\n\n");
        }
        let command = match self.options.output_mode {
            OutputMode::SingleFile => "\"python\", \"bot.py\"".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => {
                    format!("\"python\", \"-m\", \"{}.main\"", self.package)
                }
                FolderStructure::Flat => "\"python\", \"main.py\"".to_string(),
            },
        };
        let _ = writeln!(out, "CMD [{command}]");
        out
    }

    fn dockerignore(&self) -> String {
        ".env\n.venv\n__pycache__/\n*.pyc\n.git\ntests/\n*.botforge\n".to_string()
    }

    fn main_files(&self, files: &mut BTreeMap<String, String>) {
        let test_import = match self.options.output_mode {
            OutputMode::SingleFile => TestImport::SingleFile,
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => TestImport::Package,
                FolderStructure::Flat => TestImport::Flat,
            },
        };
        files.insert("tests/test_bot.py".to_string(), self.test_code(test_import));
        files.insert("tests/__init__.py".to_string(), String::new());
    }
}

#[derive(Clone, Copy)]
enum TestImport {
    SingleFile,
    Package,
    Flat,
}

impl Generator<'_> {
    fn readme(&self, persian: bool) -> String {
        let mut out = String::new();
        let name = &self.ir.name;
        if persian {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("تولیدشده با **BotForge Studio** برای Python 3 و aiogram 3.\n\n");
            out.push_str("## شروع سریع\n");
            out.push_str("۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را با توکن رباتت از @BotFather بگذار.\n");
            out.push_str("۲. وابستگی‌ها را نصب کن:\n\n```bash\npython -m venv .venv\n. .venv/bin/activate\n# Windows: .venv\\Scripts\\activate\npip install -r requirements.txt\n```\n\n");
            out.push_str("۳. ربات را اجرا کن:\n");
            match self.options.output_mode {
                OutputMode::SingleFile => {
                    out.push_str("- لینوکس/مک: `./run.sh` یا `python bot.py`\n- ویندوز: `run.bat` یا `python bot.py`\n\n");
                }
                OutputMode::MultiFile => match self.options.structure {
                    FolderStructure::Package => {
                        let _ =
                            writeln!(out, "- `python -m {}.main` (یا `./run.sh`)\n", self.package);
                    }
                    FolderStructure::Flat => {
                        out.push_str("- `python main.py` (یا `./run.sh`)\n");
                    }
                },
            }
            if self.options.transport == TransportMode::Webhook {
                out.push_str("\n### حالت وب‌هوک\n");
                out.push_str("در `.env` مقدارهای `WEBHOOK_BASE_URL` (آدرس HTTPS عمومی)، `WEBHOOK_PATH`، `WEBHOOK_SECRET` و `PORT` را تنظیم کن.\n");
                out.push_str("ربات روی پورت `PORT` (پیش‌فرض ۸۰۸۰) گوش می‌دهد و وب‌هوک را به تلگرام معرفی می‌کند.\n\n");
            }
            out.push_str("## اجرای تست‌ها (بدون توکن)\n");
            out.push_str("```bash\npython -m unittest discover -s tests -v\n```\n");
            out.push_str(
                "تست‌ها از ترابری فرضی تلگرام استفاده می‌کنند و هرگز به تلگرام وصل نمی‌شوند.\n\n",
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
            out.push_str("## فایل‌های پروژه\n");
            out.push_str("- `tests/` تست‌های رفتاری با تلگرام فرضی\n");
            out.push_str("- `.env.example` نمونه تنظیمات بدون سکرت\n");
            out.push_str("- `run.sh` و `run.bat` اسکریپت اجرا\n");
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("- `miniapp/index.html` بازی HTML5 و جدول امتیاز\n");
            }
            if self.options.docker {
                out.push_str("- `Dockerfile` و `.dockerignore`\n");
            }
            out.push_str(
                "\nتوکن و کلید فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.\n",
            );
            out.push_str("برای تغییر رفتار ربات، بلوک‌ها را در BotForge Studio ویرایش کن و دوباره خروجی بگیر.\n");
        } else {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("Generated by **BotForge Studio** for Python 3 and aiogram 3.\n\n");
            out.push_str("## Quick start\n");
            out.push_str("1. Copy `.env.example` to `.env` and set `TELEGRAM_BOT_TOKEN` to your bot token from @BotFather.\n");
            out.push_str("2. Install dependencies:\n\n```bash\npython -m venv .venv\n. .venv/bin/activate\n# Windows: .venv\\Scripts\\activate\npip install -r requirements.txt\n```\n\n");
            out.push_str("3. Run the bot:\n");
            match self.options.output_mode {
                OutputMode::SingleFile => {
                    out.push_str("- Linux/macOS: `./run.sh` or `python bot.py`\n- Windows: `run.bat` or `python bot.py`\n\n");
                }
                OutputMode::MultiFile => match self.options.structure {
                    FolderStructure::Package => {
                        let _ =
                            writeln!(out, "- `python -m {}.main` (or `./run.sh`)\n", self.package);
                    }
                    FolderStructure::Flat => {
                        out.push_str("- `python main.py` (or `./run.sh`)\n");
                    }
                },
            }
            if self.options.transport == TransportMode::Webhook {
                out.push_str("\n### Webhook mode\n");
                out.push_str("Set `WEBHOOK_BASE_URL` (a public HTTPS URL), `WEBHOOK_PATH`, `WEBHOOK_SECRET` and `PORT` in `.env`.\n");
                out.push_str("The bot listens on `PORT` (default 8080) and registers the webhook with Telegram.\n\n");
            }
            out.push_str("## Run the tests (no token needed)\n");
            out.push_str("```bash\npython -m unittest discover -s tests -v\n```\n");
            out.push_str("The tests use a fake Telegram transport and never contact Telegram.\n\n");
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
            out.push_str("## Project files\n");
            out.push_str("- `tests/` behavior tests with a fake Telegram transport\n");
            out.push_str("- `.env.example` placeholder settings with no secrets\n");
            out.push_str("- `run.sh` and `run.bat` run scripts\n");
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("- `miniapp/index.html` HTML5 game and leaderboard\n");
            }
            if self.options.docker {
                out.push_str("- `Dockerfile` and `.dockerignore`\n");
            }
            out.push_str(
                "\nSecrets stay only in your own `.env` and are never written into the project.\n",
            );
            out.push_str(
                "To change the bot, edit its blocks in BotForge Studio and export again.\n",
            );
        }
        out
    }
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
            files.insert("bot.py".to_string(), generator.single_bot_code());
        }
        OutputMode::MultiFile => {
            match options.structure {
                FolderStructure::Package => {
                    let package = &generator.package;
                    files.insert(
                        format!("{package}/__init__.py"),
                        format!(
                            "# {} generated bot package by BotForge Studio.\n",
                            ir.name.replace(['\n', '\r'], " ")
                        ),
                    );
                    files.insert(format!("{package}/runtime.py"), generator.runtime_code());
                    if database_enabled(ir) {
                        files.insert(
                            format!("{package}/database.py"),
                            generator.database_code(true),
                        );
                    }
                    files.insert(
                    format!("{package}/logic.py"),
                    generator.logic_code(Some(
                        "from .runtime import Button, IncomingMessage, TableRow, Transport, User",
                    )),
                );
                    let mut main = String::new();
                    main.push_str("from __future__ import annotations\n\n");
                    main.push_str("import asyncio\nimport logging\nimport os\n\n");
                    main.push_str("from .logic import Logic\n");
                    main.push_str("from .runtime import Button, IncomingMessage, TableRow, Transport, User\n\n");
                    main.push_str(&generator.adapter_code());
                    main.push_str(&generator.entry_guard());
                    files.insert(format!("{package}/main.py"), main);
                    files.insert(
                    format!("{package}/__main__.py"),
                    "from .main import run_bot\n\nif __name__ == \"__main__\":\n    import asyncio\n\n    asyncio.run(run_bot())\n".to_string(),
                );
                }
                FolderStructure::Flat => {
                    files.insert("runtime.py".to_string(), generator.runtime_code());
                    if database_enabled(ir) {
                        files.insert("database.py".to_string(), generator.database_code(true));
                    }
                    files.insert(
                    "logic.py".to_string(),
                    generator.logic_code(Some(
                        "from runtime import Button, IncomingMessage, TableRow, Transport, User",
                    )),
                );
                    let mut main = String::new();
                    main.push_str("from __future__ import annotations\n\n");
                    main.push_str("import asyncio\nimport logging\nimport os\n\n");
                    main.push_str("from logic import Logic\n");
                    main.push_str("from runtime import Button, IncomingMessage, TableRow, Transport, User\n\n");
                    main.push_str(&generator.adapter_code());
                    main.push_str(&generator.entry_guard());
                    files.insert("main.py".to_string(), main);
                }
            }
        }
    }

    files.insert(
        "requirements.txt".to_string(),
        format!("aiogram=={AIOGRAM_VERSION}\n"),
    );
    files.insert("requirements.lock".to_string(), python_lock_file());
    files.insert("sbom.cdx.json".to_string(), python_sbom(&ir.name));
    files.insert(".env.example".to_string(), generator.env_example());
    files.insert("run.sh".to_string(), generator.run_sh());
    files.insert("run.bat".to_string(), generator.run_bat());
    if options.docker {
        files.insert("Dockerfile".to_string(), generator.dockerfile());
        files.insert(".dockerignore".to_string(), generator.dockerignore());
    }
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
    generator.main_files(&mut files);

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
    botforge_export_common::generate_response(ir_json, options_json, generate)
}

pub fn contract_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}
