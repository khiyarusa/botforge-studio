//! Rust (teloxide) generator for BotForge Studio.
//!
//! Generates a standalone Cargo project from the versioned IR. The generated
//! project separates the pure bot logic (`Logic` + `Transport` trait) from the
//! teloxide adapter, uses typed errors (`BotError`), reads settings from `.env`
//! and ships behavior tests that never contact Telegram.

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
    has_regex_blocks, has_scene_blocks, is_external_block,
};
use botforge_export_common::supply_chain::render_sbom;
use botforge_ir::{
    block_spec, validate_project, DatabaseColumn, IrBlock, ProjectIr, SocketType, IR_VERSION,
};
use serde_json::Value;

pub use botforge_export_common::{
    CommentsLanguage, ExportError, ExportFile, ExportOptions, FolderStructure, OutputMode,
    ReadmeLanguage, TransportMode,
};

pub const TELOXIDE_VERSION: &str = "0.17.0";

pub fn supports_block(block_type: &str) -> bool {
    matches!(
        block_type,
        "event_command"
            | "event_message"
            | "event_button"
            | "send_message"
            | "send_buttons"
            | "event_mini_app"
            | "send_mini_app"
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

const CARGO_LOCK_TEMPLATES: [&str; 8] = [
    include_str!("Cargo.lock.0.tmpl"),
    include_str!("Cargo.lock.1.tmpl"),
    include_str!("Cargo.lock.2.tmpl"),
    include_str!("Cargo.lock.3.tmpl"),
    include_str!("Cargo.lock.4.tmpl"),
    include_str!("Cargo.lock.5.tmpl"),
    include_str!("Cargo.lock.6.tmpl"),
    include_str!("Cargo.lock.7.tmpl"),
];

fn semver_key(version: &str) -> Vec<u64> {
    version
        .split(|character: char| !character.is_ascii_digit())
        .filter(|part| !part.is_empty())
        .filter_map(|part| part.parse::<u64>().ok())
        .collect()
}

fn rust_lock_file(ir: &ProjectIr, package: &str) -> (String, Vec<(String, String, String)>) {
    let mut bits = 0usize;
    if database_enabled(ir) {
        bits |= 1;
    }
    if botforge_export_common::services::has_external_blocks(ir) {
        bits |= 2;
    }
    if botforge_export_common::services::has_regex_blocks(ir) {
        bits |= 4;
    }
    let template = CARGO_LOCK_TEMPLATES[bits].replace("__PACKAGE_NAME__", package);
    let marker = "[[package]]";
    let Some(first) = template.find(marker) else {
        return (template, Vec::new());
    };
    let header = template[..first].to_string();
    let mut blocks: Vec<(String, String, String)> = Vec::new();
    for chunk in template[first..].split(marker).skip(1) {
        let text = format!("{marker}{chunk}");
        let mut name = String::new();
        let mut version = String::new();
        for line in chunk.lines() {
            let trimmed = line.trim();
            if let Some(rest) = trimmed.strip_prefix("name = \"") {
                name = rest.trim_end_matches('"').to_string();
            } else if let Some(rest) = trimmed.strip_prefix("version = \"") {
                version = rest.trim_end_matches('"').to_string();
            }
        }
        if !name.is_empty() {
            blocks.push((name, version, text.trim_end().to_string() + "\n\n"));
        }
    }
    blocks.sort_by(|a, b| {
        a.0.cmp(&b.0)
            .then_with(|| semver_key(&a.1).cmp(&semver_key(&b.1)))
            .then_with(|| a.1.cmp(&b.1))
    });
    let components: Vec<(String, String, String)> = blocks
        .iter()
        .filter(|(name, _, _)| name != package)
        .map(|(name, version, _)| {
            (
                name.clone(),
                version.clone(),
                format!("pkg:cargo/{name}@{version}"),
            )
        })
        .collect();
    let mut output = header;
    for (_, _, text) in &blocks {
        output.push_str(text);
    }
    (output, components)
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

const MINI_APP_VALIDATOR_RS: &str = r#"    pub fn validate_mini_app_data(raw: &str) -> f64 {
        if raw.is_empty() || raw.len() > 2048 {
            return 0.0;
        }
        let Ok(parsed) = serde_json::from_str::<serde_json::Value>(raw) else {
            return 0.0;
        };
        let Some(object) = parsed.as_object() else {
            return 0.0;
        };
        if object.get("v").and_then(|value| value.as_i64()) != Some(1)
            || object.get("game").and_then(|value| value.as_str()) != Some("tap")
        {
            return 0.0;
        }
        let Some(score) = object.get("score").and_then(|value| value.as_i64()) else {
            return 0.0;
        };
        let Some(duration) = object.get("duration").and_then(|value| value.as_i64()) else {
            return 0.0;
        };
        if !(0..=100000).contains(&score) || !(5..=120).contains(&duration) {
            return 0.0;
        }
        score as f64
    }

"#;

const RUST_EXTERNAL_HELPERS: &str = r##"    #[allow(dead_code)]
    fn set_external_result(&mut self, ok: bool, status: f64, response: String, error: String) {
        self.api_ok = ok;
        self.api_status = status;
        self.api_response = response;
        self.api_error = error;
    }

    #[allow(dead_code)]
    async fn external_http(
        &mut self,
        method: &str,
        url: &str,
        body: &str,
        headers_text: &str,
        bearer_env: &str,
    ) -> (bool, u16, String, String) {
        if std::env::var("BOTFORGE_OFFLINE")
            .map(|value| value.trim() == "1")
            .unwrap_or(false)
        {
            return (
                false,
                0,
                String::new(),
                "Offline mode is on. Turn off BOTFORGE_OFFLINE in .env to call external services."
                    .to_string(),
            );
        }
        let interval = std::env::var("BOTFORGE_EXTERNAL_MIN_INTERVAL")
            .ok()
            .and_then(|value| value.trim().parse::<f64>().ok())
            .unwrap_or(0.25)
            .max(0.0);
        if let Some(last) = self.last_external_at {
            let elapsed = last.elapsed().as_secs_f64();
            if elapsed < interval {
                tokio::time::sleep(Duration::from_secs_f64(interval - elapsed)).await;
            }
        }
        self.last_external_at = Some(Instant::now());
        let mut headers: Vec<(String, String)> = Vec::new();
        for raw_line in headers_text.lines() {
            let line = raw_line.trim();
            if line.is_empty() || line.eq_ignore_ascii_case("none") {
                continue;
            }
            let Some((name, value)) = line.split_once(':') else {
                continue;
            };
            headers.push((name.trim().to_string(), value.trim().to_string()));
        }
        let auth_env = bearer_env.trim();
        let has_auth = !auth_env.is_empty() && !auth_env.eq_ignore_ascii_case("none");
        if has_auth {
            let token = std::env::var(auth_env).unwrap_or_default();
            let token = token.trim();
            if token.is_empty() || token.starts_with("replace-me") {
                return (
                    false,
                    0,
                    String::new(),
                    format!("Missing API key. Set {auth_env} in .env."),
                );
            }
            headers.push(("Authorization".to_string(), format!("Bearer {token}")));
        }
        let normalized_method = method.to_uppercase();
        let has_body =
            normalized_method != "GET" && normalized_method != "HEAD" && !body.is_empty();
        if has_body
            && !headers
                .iter()
                .any(|(name, _)| name.eq_ignore_ascii_case("content-type"))
        {
            headers.push(("Content-Type".to_string(), "application/json".to_string()));
        }
        let client = match reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
        {
            Ok(client) => client,
            Err(_) => {
                return (
                    false,
                    0,
                    String::new(),
                    "Could not reach the service. Check your internet connection and the URL."
                        .to_string(),
                )
            }
        };
        let method_value = reqwest::Method::from_bytes(normalized_method.as_bytes())
            .unwrap_or(reqwest::Method::GET);
        let last_error =
            "Could not reach the service. Check your internet connection and the URL.".to_string();
        let mut last_status = 0u16;
        for attempt in 0..2 {
            let mut request = client.request(method_value.clone(), url);
            for (name, value) in &headers {
                request = request.header(name.as_str(), value.as_str());
            }
            if has_body {
                request = request.body(body.to_string());
            }
            match request.send().await {
                Ok(response) => {
                    last_status = response.status().as_u16();
                    let response_text = response.text().await.unwrap_or_default();
                    let text: String = response_text.chars().take(50000).collect();
                    if (200..300).contains(&last_status) {
                        return (true, last_status, text, String::new());
                    }
                    if (last_status == 429 || last_status >= 500) && attempt == 0 {
                        tokio::time::sleep(Duration::from_millis(300)).await;
                        continue;
                    }
                    if last_status == 401 || last_status == 403 {
                        let key_name = if has_auth { auth_env } else { "API_KEY" };
                        return (
                            false,
                            last_status,
                            String::new(),
                            format!("The service rejected the key. Check {key_name} in .env."),
                        );
                    }
                    if last_status == 404 {
                        return (
                            false,
                            last_status,
                            String::new(),
                            "The service address was not found. Check the URL.".to_string(),
                        );
                    }
                    if last_status == 429 {
                        return (
                            false,
                            last_status,
                            String::new(),
                            "The service is busy right now. Please try again shortly.".to_string(),
                        );
                    }
                    if last_status >= 500 {
                        return (
                            false,
                            last_status,
                            String::new(),
                            "The service is temporarily unavailable. Please try again shortly."
                                .to_string(),
                        );
                    }
                    return (
                        false,
                        last_status,
                        String::new(),
                        format!("The service returned status {last_status}."),
                    );
                }
                Err(_) => {
                    if attempt == 0 {
                        tokio::time::sleep(Duration::from_millis(300)).await;
                        continue;
                    }
                    return (false, last_status, String::new(), last_error);
                }
            }
        }
        (false, last_status, String::new(), last_error)
    }

    #[allow(dead_code)]
    async fn api_call(
        &mut self,
        method: &str,
        url: &str,
        body: &str,
        headers: &str,
        auth_env: &str,
    ) {
        let (ok, status, response, error) = self
            .external_http(method, url, body, headers, auth_env)
            .await;
        self.set_external_result(ok, status as f64, response, error);
    }

    #[allow(dead_code)]
    async fn ai_call(&mut self, kind: &str, text: &str, model: &str, option: &str) -> String {
        let first_label = option.split(',').next().unwrap_or("").trim().to_string();
        let (fallback, prompt): (String, String) = if kind == "chat" {
            (String::new(), text.to_string())
        } else if kind == "summarize" {
            (
                text.to_string(),
                format!("Summarize in at most {option} words. Reply with only the summary:\n{text}"),
            )
        } else if kind == "translate" {
            (
                text.to_string(),
                format!("Translate to {option}. Reply with only the translation:\n{text}"),
            )
        } else {
            let fallback = if first_label.is_empty() {
                "unknown".to_string()
            } else {
                first_label
            };
            (
                fallback,
                format!(
                    "Classify into one of these labels: {option}. Reply with only the label:\n{text}"
                ),
            )
        };
        let max_calls = std::env::var("BOTFORGE_AI_MAX_CALLS")
            .ok()
            .and_then(|value| value.trim().parse::<u32>().ok())
            .unwrap_or(40)
            .max(1);
        if self.ai_calls >= max_calls {
            self.set_external_result(
                false,
                0.0,
                fallback.clone(),
                "AI call cap reached. Try again later.".to_string(),
            );
            return fallback;
        }
        self.ai_calls += 1;
        let api_key = std::env::var("BOTFORGE_AI_API_KEY")
            .unwrap_or_default()
            .trim()
            .to_string();
        if api_key.is_empty() || api_key.starts_with("replace-me") {
            self.set_external_result(
                false,
                0.0,
                fallback.clone(),
                "AI is not configured. Add BOTFORGE_AI_API_KEY to .env.".to_string(),
            );
            return fallback;
        }
        let base_url = std::env::var("BOTFORGE_AI_BASE_URL")
            .unwrap_or_else(|_| "https://api.openai.com/v1".to_string())
            .trim()
            .trim_end_matches('/')
            .to_string();
        let base_url = if base_url.is_empty() {
            "https://api.openai.com/v1".to_string()
        } else {
            base_url
        };
        let payload = serde_json::json!({
            "model": if model.is_empty() { "gpt-4o-mini" } else { model },
            "messages": [
                {"role": "system", "content": "You are a helpful assistant for a Telegram bot."},
                {"role": "user", "content": prompt},
            ],
            "temperature": 0,
        })
        .to_string();
        let (ok, status, response, error) = self
            .external_http(
                "POST",
                &format!("{base_url}/chat/completions"),
                &payload,
                "Accept: application/json",
                "BOTFORGE_AI_API_KEY",
            )
            .await;
        if !ok {
            self.set_external_result(false, status as f64, fallback.clone(), error);
            return fallback;
        }
        let content = serde_json::from_str::<serde_json::Value>(&response)
            .ok()
            .and_then(|value| {
                value
                    .pointer("/choices/0/message/content")
                    .and_then(|item| item.as_str())
                    .map(|item| item.trim().to_string())
            });
        match content {
            Some(value) if !value.is_empty() => {
                self.set_external_result(true, status as f64, value.clone(), String::new());
                value
            }
            _ => {
                self.set_external_result(
                    false,
                    status as f64,
                    fallback.clone(),
                    "AI returned an unexpected answer. Try again.".to_string(),
                );
                fallback
            }
        }
    }

    #[allow(dead_code)]
    async fn ai_rag_answer(&mut self, question: &str, max_chunks: &str, model: &str) -> String {
        let tokens: Vec<String> = question
            .to_lowercase()
            .split_whitespace()
            .map(|token| token.trim_matches(|c: char| !c.is_alphanumeric()).to_string())
            .filter(|token| token.len() >= 2)
            .collect();
        let mut rows: Vec<(usize, String, String)> = self
            .tables
            .iter()
            .filter(|(key, _)| key.starts_with("rag:") || key.starts_with("doc:"))
            .filter_map(|(key, value)| {
                let haystack = format!("{} {}", key, value).to_lowercase();
                let score = tokens.iter().filter(|token| haystack.contains(token.as_str())).count();
                if score > 0 {
                    Some((score, key.clone(), value.clone()))
                } else {
                    None
                }
            })
            .collect();
        rows.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
        let limit = max_chunks.trim().parse::<usize>().unwrap_or(3).clamp(1, 10);
        rows.truncate(limit);
        let context = rows.iter().map(|row| row.2.clone()).collect::<Vec<_>>().join(" | ");
        let fallback = rows.first().map(|row| row.2.clone()).unwrap_or_else(|| "I could not find that yet.".to_string());
        if context.is_empty() {
            self.set_external_result(true, 200.0, fallback.clone(), String::new());
            return fallback;
        }
        let prompt = format!(
            "Answer using only this bot data. If missing, say you do not know.\nData: {}\nQuestion: {}",
            context, question
        );
        let result = self.ai_call("chat", &prompt, model, "").await;
        if !self.api_ok {
            let status = self.api_status;
            let error = self.api_error.clone();
            self.set_external_result(false, status, fallback.clone(), error);
            return fallback;
        }
        result
    }

    #[allow(dead_code)]
    async fn ai_moderate(&mut self, text: &str, blocked_words: &str) {
        let lowered = text.to_lowercase();
        let words: Vec<String> = blocked_words
            .split(',')
            .map(|word| word.trim().to_lowercase())
            .filter(|word| !word.is_empty())
            .collect();
        let blocked = words.iter().any(|word| lowered.contains(word));
        self.set_external_result(
            !blocked,
            if blocked { 400.0 } else { 200.0 },
            if blocked { "block" } else { "allow" }.to_string(),
            if blocked { "Message blocked by moderation." } else { "" }.to_string(),
        );
    }

    #[allow(dead_code)]
    async fn ai_intent(&mut self, text: &str, intents: &str) {
        let lowered = text.to_lowercase();
        let labels: Vec<String> = intents
            .split(',')
            .map(|item| item.trim().to_lowercase())
            .filter(|item| !item.is_empty())
            .collect();
        let mut matched = "other".to_string();
        for intent in &labels {
            let keywords: Vec<&str> = match intent.as_str() {
                "greeting" => vec!["hi", "hello", "hey", "salam", "سلام", "درود"],
                "help" => vec!["help", "support", "how", "کمک", "راهنما"],
                "buy" => vec!["buy", "price", "order", "cart", "خرید", "قیمت", "سفارش"],
                "bye" => vec!["bye", "goodbye", "خداحافظ"],
                _ => vec![intent.as_str()],
            };
            if keywords.iter().any(|keyword| lowered.contains(keyword)) {
                matched = intent.clone();
                break;
            }
        }
        self.set_external_result(true, 200.0, matched, String::new());
    }

    #[allow(dead_code)]
    fn memory_save(&mut self, key: &str, value: &str) {
        let normalized = key.trim().to_lowercase();
        let storage_key = format!(
            "memory:{}:{}",
            self.current_user.id,
            if normalized.is_empty() { "note" } else { normalized.as_str() }
        );
        self.tables.insert(storage_key, value.to_string());
    }

    #[allow(dead_code)]
    async fn send_email(&mut self, to: &str, subject: &str, body_text: &str) {
        let api_key = std::env::var("BOTFORGE_EMAIL_API_KEY")
            .unwrap_or_default()
            .trim()
            .to_string();
        if api_key.is_empty() || api_key.starts_with("replace-me") {
            self.set_external_result(
                false,
                0.0,
                String::new(),
                "Email is not configured. Add BOTFORGE_EMAIL_API_KEY to .env.".to_string(),
            );
            return;
        }
        let sender = std::env::var("BOTFORGE_EMAIL_FROM")
            .ok()
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "bot@example.com".to_string());
        let api_url = std::env::var("BOTFORGE_EMAIL_API_URL")
            .ok()
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "https://api.resend.com/emails".to_string());
        let payload = serde_json::json!({
            "from": sender,
            "to": to,
            "subject": subject,
            "text": body_text,
        })
        .to_string();
        let (ok, status, response, error) = self
            .external_http(
                "POST",
                &api_url,
                &payload,
                "Accept: application/json",
                "BOTFORGE_EMAIL_API_KEY",
            )
            .await;
        self.set_external_result(ok, status as f64, response, error);
    }

    #[allow(dead_code)]
    async fn rss_fetch(&mut self, url: &str) {
        let (ok, status, response, error) = self
            .external_http(
                "GET",
                url,
                "",
                "Accept: application/rss+xml, application/xml, text/xml",
                "none",
            )
            .await;
        self.set_external_result(ok, status as f64, response.clone(), error);
        self.rss_latest = if ok {
            Self::parse_rss_title(&response)
        } else {
            String::new()
        };
    }

    #[allow(dead_code)]
    fn parse_rss_title(response: &str) -> String {
        let lower = response.to_ascii_lowercase();
        let start = lower
            .find("<item")
            .or_else(|| lower.find("<entry"))
            .unwrap_or(0);
        let rest = &response[start..];
        let rest_lower = rest.to_ascii_lowercase();
        let Some(title_start) = rest_lower.find("<title") else {
            return String::new();
        };
        let Some(open_offset) = rest_lower[title_start..].find('>') else {
            return String::new();
        };
        let content_start = title_start + open_offset + 1;
        let Some(close_offset) = rest_lower[content_start..].find("</title>") else {
            return String::new();
        };
        let mut title = rest[content_start..content_start + close_offset]
            .trim()
            .to_string();
        if title.starts_with("<![CDATA[") && title.ends_with("]]>") && title.len() >= 12 {
            title = title[9..title.len() - 3].trim().to_string();
        }
        let mut cleaned = String::new();
        let mut inside = false;
        for character in title.chars() {
            if character == '<' {
                inside = true;
            } else if character == '>' {
                inside = false;
            } else if !inside {
                cleaned.push(character);
            }
        }
        cleaned.trim().to_string()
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
}

fn rust_string(value: &str) -> String {
    let mut out = String::from("\"");
    for character in value.chars() {
        match character {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => {
                let _ = write!(out, "\\u{{{:x}}}", c as u32);
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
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

fn rust_number(value: f64) -> String {
    if !value.is_finite() {
        return "0.0".to_string();
    }
    if value.fract() == 0.0 && value.abs() < 1_000_000_000_000_000.0 {
        return format!("{}.0", value as i64);
    }
    let text = format!("{value}");
    if text.contains('.') || text.contains('e') || text.contains('E') {
        text
    } else {
        format!("{text}.0")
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
        format!("{prefix}block")
    } else {
        result
    }
}

fn is_reserved(value: &str) -> bool {
    matches!(
        value,
        "as" | "break"
            | "const"
            | "continue"
            | "crate"
            | "else"
            | "enum"
            | "extern"
            | "false"
            | "fn"
            | "for"
            | "if"
            | "impl"
            | "in"
            | "let"
            | "loop"
            | "match"
            | "mod"
            | "move"
            | "mut"
            | "pub"
            | "ref"
            | "return"
            | "self"
            | "Self"
            | "static"
            | "struct"
            | "super"
            | "trait"
            | "true"
            | "type"
            | "unsafe"
            | "use"
            | "where"
            | "while"
            | "async"
            | "await"
            | "dyn"
            | "abstract"
            | "become"
            | "box"
            | "do"
            | "final"
            | "macro"
            | "override"
            | "priv"
            | "typeof"
            | "unsized"
            | "virtual"
            | "yield"
            | "try"
    )
}

fn rust_ops_code(admin_html: &str) -> String {
    let html_literal = format!("r####\"{}\"####", admin_html);
    let template = r##"#[derive(Clone)]
struct OpsState {
    state: Arc<AppState>,
    bot: Bot,
    started: Instant,
}

const ADMIN_PANEL_HTML: &str = __HTML__;

fn log_structured(level: &str, event: &str, fields: serde_json::Value) {
    let payload = serde_json::json!({
        "ts": chrono::Utc::now().to_rfc3339(),
        "level": level,
        "event": event,
        "fields": fields
    });
    match level {
        "error" => log::error!("{}", payload),
        "warn" => log::warn!("{}", payload),
        _ => log::info!("{}", payload),
    }
}

fn ops_authorized(headers: &HeaderMap) -> bool {
    let token = env::var("BOTFORGE_ADMIN_TOKEN").unwrap_or_default().trim().to_string();
    if token.is_empty() || token == "replace-me-with-a-long-random-token" {
        return false;
    }
    let expected = format!("Bearer {token}");
    headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value == expected)
}

fn forbidden_response() -> Response {
    (
        StatusCode::FORBIDDEN,
        Json(serde_json::json!({"ok": false, "error": "forbidden"})),
    )
        .into_response()
}

async fn ops_health(State(ops): State<OpsState>) -> Response {
    Json(serde_json::json!({
        "ok": true,
        "service": "botforge-bot",
        "uptimeSeconds": ops.started.elapsed().as_secs()
    }))
    .into_response()
}

async fn ops_admin_page() -> Response {
    Html(ADMIN_PANEL_HTML).into_response()
}

async fn ops_metrics(State(ops): State<OpsState>, headers: HeaderMap) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let logic = ops.state.logic.lock().await;
    let stats: serde_json::Value =
        serde_json::from_str(&logic.admin_stats_json()).unwrap_or_else(|_| serde_json::json!({}));
    drop(logic);
    let number = |key: &str| stats.get(key).and_then(serde_json::Value::as_f64).unwrap_or(0.0);
    let body = format!(
        "# HELP botforge_updates_total Handled updates\n# TYPE botforge_updates_total counter\nbotforge_updates_total {}\nbotforge_errors_total {}\nbotforge_known_users {}\nbotforge_subscribers {}\nbotforge_orders_total {}\nbotforge_uptime_seconds {}\n",
        number("updates") as u64,
        number("errors") as u64,
        number("users") as u64,
        number("subscribers") as u64,
        number("orders") as u64,
        ops.started.elapsed().as_secs()
    );
    (
        [("content-type", "text/plain; version=0.0.4; charset=utf-8")],
        body,
    )
        .into_response()
}

async fn ops_stats(State(ops): State<OpsState>, headers: HeaderMap) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let logic = ops.state.logic.lock().await;
    let stats: serde_json::Value =
        serde_json::from_str(&logic.admin_stats_json()).unwrap_or_else(|_| serde_json::json!({}));
    drop(logic);
    let mut object = serde_json::Map::new();
    object.insert("ok".to_string(), serde_json::json!(true));
    object.insert(
        "uptimeSeconds".to_string(),
        serde_json::json!(ops.started.elapsed().as_secs()),
    );
    if let serde_json::Value::Object(map) = stats {
        for (key, value) in map {
            object.insert(key, value);
        }
    }
    Json(serde_json::Value::Object(object)).into_response()
}

async fn ops_backup(State(ops): State<OpsState>, headers: HeaderMap) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let logic = ops.state.logic.lock().await;
    let body = logic.admin_backup_json();
    drop(logic);
    ([("content-type", "application/json; charset=utf-8")], body).into_response()
}

async fn ops_restore(
    State(ops): State<OpsState>,
    headers: HeaderMap,
    Json(payload): Json<serde_json::Value>,
) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let raw = payload.to_string();
    let mut logic = ops.state.logic.lock().await;
    if logic.restore_backup_json(&raw) {
        Json(serde_json::json!({"ok": true})).into_response()
    } else {
        (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({"ok": false, "error": "invalid-backup"})),
        )
            .into_response()
    }
}

async fn ops_broadcast(
    State(ops): State<OpsState>,
    headers: HeaderMap,
    Json(payload): Json<serde_json::Value>,
) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let text = payload
        .get("text")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    if text.is_empty() || text.len() > 4096 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({"ok": false, "error": "invalid-text"})),
        )
            .into_response();
    }
    let segment = payload
        .get("segment")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("all")
        .trim()
        .to_lowercase();
    let segment = if segment.is_empty() { "all".to_string() } else { segment };
    let offset = payload
        .get("offset")
        .and_then(serde_json::Value::as_u64)
        .unwrap_or(0) as usize;
    let limit = payload
        .get("limit")
        .and_then(serde_json::Value::as_u64)
        .unwrap_or(25)
        .clamp(1, 100) as usize;
    let (total, recipients) = {
        let logic = ops.state.logic.lock().await;
        (
            logic.admin_recipient_total(&segment),
            logic.admin_recipients(&segment, offset, limit),
        )
    };
    let mut sent = 0usize;
    let mut failed = 0usize;
    for (index, chat_id) in recipients.iter().enumerate() {
        match ops
            .bot
            .send_message(recipient_from_text(chat_id), text.clone())
            .await
        {
            Ok(_) => sent += 1,
            Err(_) => failed += 1,
        }
        if index + 1 < recipients.len() {
            tokio::time::sleep(ops.state.min_interval).await;
        }
    }
    log_structured(
        "info",
        "admin.broadcast",
        serde_json::json!({"segment": segment, "total": total, "sent": sent, "failed": failed}),
    );
    let next_offset = if offset + recipients.len() < total {
        serde_json::json!(offset + recipients.len())
    } else {
        serde_json::Value::Null
    };
    Json(serde_json::json!({
        "ok": true,
        "segment": segment,
        "total": total,
        "sent": sent,
        "failed": failed,
        "nextOffset": next_offset
    }))
    .into_response()
}

fn ops_router(ops: OpsState) -> Router {
    Router::new()
        .route("/health", get(ops_health))
        .route("/admin", get(ops_admin_page))
        .route("/metrics", get(ops_metrics))
        .route("/admin/api/stats", get(ops_stats))
        .route("/admin/api/backup", get(ops_backup).post(ops_backup))
        .route("/admin/api/broadcast", post(ops_broadcast))
        .route("/admin/api/restore", post(ops_restore))
        .with_state(ops)
}

#[allow(dead_code)]
async fn serve_ops(ops: OpsState, host: &str, port: u16) {
    let address = format!("{host}:{port}");
    let listener = match tokio::net::TcpListener::bind(&address).await {
        Ok(listener) => listener,
        Err(error) => {
            log_structured(
                "error",
                "admin.bind_failed",
                serde_json::json!({"host": host, "port": port, "error": error.to_string()}),
            );
            return;
        }
    };
    log_structured(
        "info",
        "admin.listening",
        serde_json::json!({"host": host, "port": port}),
    );
    if let Err(error) = axum::serve(listener, ops_router(ops)).await {
        log_structured(
            "error",
            "admin.server_failed",
            serde_json::json!({"error": error.to_string()}),
        );
    }
}
"##;
    template.replace("__HTML__", &html_literal)
}

const RUST_QUEUE_TESTS: &str = r#"
#[cfg(test)]
mod queue_tests {
    use super::*;

    #[test]
    fn resp_roundtrip_and_parse() {
        let encoded = resp_encode(&["SET", "key", "1"]);
        assert!(encoded.starts_with(b"*3\r\n"));
        let (value, used) = parse_resp(b"+OK\r\n", 0).unwrap().unwrap();
        assert!(matches!(value, Resp::Simple(ref text) if text == "OK"));
        assert_eq!(used, 5);
        let (value, _) = parse_resp(b"$5\r\nhello\r\n", 0).unwrap().unwrap();
        assert!(matches!(value, Resp::Bulk(Some(ref text)) if text == "hello"));
        assert!(parse_resp(b"$3\r\nab", 0).unwrap().is_none());
    }
}
"#;

fn rust_queue_code(package: &str) -> String {
    let template = r##"#[derive(Clone)]
struct RedisTarget {
    host: String,
    port: u16,
    password: String,
    db: u32,
}

fn redis_target() -> Option<RedisTarget> {
    let raw = env::var("BOTFORGE_REDIS_URL").unwrap_or_default();
    let raw = raw.trim();
    if raw.is_empty() {
        return None;
    }
    let parsed = url::Url::parse(raw).ok()?;
    if parsed.scheme() != "redis" {
        return None;
    }
    let host = parsed.host_str().unwrap_or("127.0.0.1").to_string();
    let port = parsed.port().unwrap_or(6379);
    let password = parsed.password().unwrap_or("").to_string();
    let db = parsed.path().trim_matches('/').parse::<u32>().unwrap_or(0);
    Some(RedisTarget { host, port, password, db })
}

#[derive(Debug, Clone)]
#[allow(dead_code)]
enum Resp {
    Simple(String),
    Int(i64),
    Bulk(Option<String>),
    Array(Vec<Resp>),
    Nil,
}

fn resp_encode(parts: &[&str]) -> Vec<u8> {
    let mut out = format!("*{}\r\n", parts.len()).into_bytes();
    for part in parts {
        out.extend_from_slice(format!("${}\r\n", part.len()).as_bytes());
        out.extend_from_slice(part.as_bytes());
        out.extend_from_slice(b"\r\n");
    }
    out
}

fn resp_line(data: &[u8], offset: usize) -> Option<(String, usize)> {
    if offset >= data.len() {
        return None;
    }
    let position = data[offset..].windows(2).position(|window| window == b"\r\n")?;
    let end = offset + position;
    let line = String::from_utf8_lossy(&data[offset..end]).to_string();
    Some((line, end + 2))
}

fn parse_resp(data: &[u8], offset: usize) -> Result<Option<(Resp, usize)>, String> {
    if offset >= data.len() {
        return Ok(None);
    }
    let kind = data[offset];
    let Some((line, next)) = resp_line(data, offset + 1) else {
        return Ok(None);
    };
    match kind {
        b'+' => Ok(Some((Resp::Simple(line), next))),
        b':' => Ok(Some((
            Resp::Int(line.parse().map_err(|_| "resp-int".to_string())?),
            next,
        ))),
        b'-' => Err("redis-error".to_string()),
        b'$' => {
            let length: i64 = line.parse().map_err(|_| "resp-length".to_string())?;
            if length < 0 {
                return Ok(Some((Resp::Bulk(None), next)));
            }
            let length = length as usize;
            let end = next + length;
            if end + 2 > data.len() {
                return Ok(None);
            }
            Ok(Some((
                Resp::Bulk(Some(String::from_utf8_lossy(&data[next..end]).to_string())),
                end + 2,
            )))
        }
        b'*' => {
            let count: i64 = line.parse().map_err(|_| "resp-count".to_string())?;
            if count < 0 {
                return Ok(Some((Resp::Nil, next)));
            }
            let mut items = Vec::new();
            let mut cursor = next;
            for _ in 0..count {
                match parse_resp(data, cursor)? {
                    Some((item, next_cursor)) => {
                        items.push(item);
                        cursor = next_cursor;
                    }
                    None => return Ok(None),
                }
            }
            Ok(Some((Resp::Array(items), cursor)))
        }
        _ => Err("resp-kind".to_string()),
    }
}

async fn redis_command(parts: &[&str]) -> Result<Option<Resp>, String> {
    let Some(target) = redis_target() else {
        return Ok(None);
    };
    let mut command_strings: Vec<Vec<String>> = Vec::new();
    if !target.password.is_empty() {
        command_strings.push(vec!["AUTH".to_string(), target.password.clone()]);
    }
    if target.db > 0 {
        command_strings.push(vec!["SELECT".to_string(), target.db.to_string()]);
    }
    command_strings.push(parts.iter().map(|part| part.to_string()).collect());
    let payload: Vec<u8> = command_strings
        .iter()
        .flat_map(|command| {
            let refs: Vec<&str> = command.iter().map(String::as_str).collect();
            resp_encode(&refs)
        })
        .collect();
    let operation = async move {
        let mut stream = tokio::net::TcpStream::connect((target.host.as_str(), target.port))
            .await
            .map_err(|error| error.to_string())?;
        stream
            .write_all(&payload)
            .await
            .map_err(|error| error.to_string())?;
        stream.flush().await.ok();
        let mut data: Vec<u8> = Vec::new();
        let mut chunk = [0_u8; 4096];
        for _attempt in 0..20 {
            let read = stream.read(&mut chunk).await.map_err(|error| error.to_string())?;
            if read == 0 {
                return Err("redis-closed".to_string());
            }
            data.extend_from_slice(&chunk[..read]);
            let mut cursor = 0usize;
            let mut completed = 0usize;
            let mut last = Resp::Nil;
            for _command in &command_strings {
                match parse_resp(&data, cursor)? {
                    Some((value, next_cursor)) => {
                        last = value;
                        cursor = next_cursor;
                        completed += 1;
                    }
                    None => break,
                }
            }
            if completed == command_strings.len() {
                return Ok(Some(last));
            }
        }
        Err("redis-incomplete".to_string())
    };
    tokio::time::timeout(Duration::from_secs(2), operation)
        .await
        .map_err(|_| "timeout".to_string())?
}

async fn queue_enqueue(queue: &str, event: &serde_json::Value) -> Result<bool, String> {
    if redis_target().is_none() {
        return Ok(false);
    }
    let event_key = event.get("key").and_then(serde_json::Value::as_str).unwrap_or("");
    let seen_key = format!("{queue}:seen:{event_key}");
    let claim = redis_command(&["SET", &seen_key, "1", "NX", "EX", "86400"]).await?;
    let is_new = matches!(claim, Some(Resp::Simple(ref value)) if value.eq_ignore_ascii_case("OK"));
    if !is_new {
        return Ok(true);
    }
    let max_depth = env::var("BOTFORGE_QUEUE_MAX")
        .ok()
        .and_then(|value| value.trim().parse::<usize>().ok())
        .filter(|value| *value >= 1)
        .unwrap_or(10_000);
    let depth = match redis_command(&["LLEN", queue]).await? {
        Some(Resp::Int(value)) if value >= 0 => value as usize,
        Some(Resp::Bulk(Some(text))) => text.parse::<usize>().unwrap_or(0),
        _ => {
            let _ = redis_command(&["DEL", &seen_key]).await;
            return Ok(false);
        }
    };
    if depth >= max_depth {
        let _ = redis_command(&["DEL", &seen_key]).await;
        log_structured(
            "warn",
            "queue.backpressure",
            serde_json::json!({"depth": depth, "max_depth": max_depth}),
        );
        return Ok(false);
    }
    let payload = serde_json::to_string(event).map_err(|error| error.to_string())?;
    match redis_command(&["RPUSH", queue, &payload]).await {
        Ok(Some(_)) => Ok(true),
        Ok(None) => Ok(false),
        Err(error) => {
            let _ = redis_command(&["DEL", &seen_key]).await;
            Err(error)
        }
    }
}

async fn queue_pop(queue: &str) -> Result<Option<String>, String> {
    match redis_command(&["LPOP", queue]).await? {
        Some(Resp::Bulk(Some(text))) => Ok(Some(text)),
        _ => Ok(None),
    }
}

async fn process_event(state: Arc<AppState>, bot: Bot, event: serde_json::Value) -> BotResult<()> {
    let text = event.get("text").and_then(serde_json::Value::as_str).unwrap_or("");
    let user = User {
        id: event.get("userId").and_then(serde_json::Value::as_i64).unwrap_or(0),
        name: event
            .get("userName")
            .and_then(serde_json::Value::as_str)
            .unwrap_or("")
            .to_string(),
        username: event
            .get("username")
            .and_then(serde_json::Value::as_str)
            .unwrap_or("")
            .to_string(),
        is_admin: event
            .get("isAdmin")
            .and_then(serde_json::Value::as_bool)
            .unwrap_or(false),
    };
    let chat_id = match event.get("chatId") {
        Some(serde_json::Value::Number(number)) => number.as_i64().unwrap_or(user.id),
        Some(serde_json::Value::String(text)) => text.parse::<i64>().unwrap_or(user.id),
        _ => user.id,
    };
    let message_id = event
        .get("messageId")
        .and_then(serde_json::Value::as_i64)
        .map(|value| value as i32);
    let is_button = event
        .get("isButton")
        .and_then(serde_json::Value::as_bool)
        .unwrap_or(false);
    let mini_app_data = event
        .get("miniAppData")
        .and_then(serde_json::Value::as_str)
        .map(|value| value.to_string());
    let transport = TelegramTransport::new(bot, ChatId(chat_id), state.min_interval, message_id);
    let mut logic = state.logic.lock().await;
    let result = logic
        .handle_message(text, user, &transport, is_button, mini_app_data.as_deref())
        .await;
    if let Err(error) = &result {
        logic.record_error(&error.to_string());
        log_structured(
            "error",
            "handler.failed",
            serde_json::json!({"event": if is_button { "callback" } else { "message" }}),
        );
    }
    result
}

async fn dispatch_event(state: Arc<AppState>, bot: Bot, event: serde_json::Value) -> BotResult<()> {
    if redis_target().is_some() {
        match queue_enqueue(__QUEUE_NAME__, &event).await {
            Ok(true) => return Ok(()),
            Ok(false) => {}
            Err(error) => {
                log_structured("warn", "queue.enqueue_failed", serde_json::json!({"error": error}));
            }
        }
    }
    process_event(state, bot, event).await
}

fn spawn_queue_workers(state: Arc<AppState>, bot: Bot) {
    if redis_target().is_none() {
        return;
    }
    let workers = env::var("BOTFORGE_WORKERS")
        .ok()
        .and_then(|value| value.trim().parse::<usize>().ok())
        .unwrap_or(1)
        .clamp(1, 32);
    for _index in 0..workers {
        let worker_state = Arc::clone(&state);
        let worker_bot = bot.clone();
        tokio::spawn(async move {
            loop {
                match queue_pop(__QUEUE_NAME__).await {
                    Ok(Some(raw)) => match serde_json::from_str::<serde_json::Value>(&raw) {
                        Ok(event) => {
                            if let Err(error) = process_event(Arc::clone(&worker_state), worker_bot.clone(), event).await {
                                log_structured(
                                    "error",
                                    "queue.process_failed",
                                    serde_json::json!({"error": error.to_string()}),
                                );
                            }
                        }
                        Err(_) => {
                            log_structured("warn", "queue.invalid_payload", serde_json::json!({}));
                        }
                    },
                    Ok(None) => tokio::time::sleep(Duration::from_millis(150)).await,
                    Err(error) => {
                        log_structured("warn", "queue.pop_failed", serde_json::json!({"error": error}));
                        tokio::time::sleep(Duration::from_millis(500)).await;
                    }
                }
            }
        });
    }
    log_structured(
        "info",
        "queue.worker_started",
        serde_json::json!({"backend": "redis", "workers": workers}),
    );
}
"##;
    template.replace(
        "__QUEUE_NAME__",
        &rust_string(&format!("botforge:{package}:updates")),
    )
}

fn package_name(name: &str) -> String {
    let mut slug = sanitize_identifier(name, "");
    if slug == "block" && name.trim().is_empty() {
        slug = "botforge_bot".to_string();
    }
    if slug.chars().next().is_some_and(|c| c.is_ascii_digit()) {
        slug = format!("bot_{slug}");
    }
    if is_reserved(&slug) {
        slug = format!("{slug}_bot");
    }
    slug
}

fn rust_type(socket: SocketType) -> &'static str {
    match socket {
        SocketType::Text => "String",
        SocketType::Number => "f64",
        SocketType::Boolean => "bool",
        SocketType::User => "User",
        SocketType::Message => "IncomingMessage",
        SocketType::List => "Vec<String>",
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

        let package = package_name(&ir.name);
        Self {
            ir,
            options,
            by_id,
            names,
            reachable,
            events,
            package,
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
        self.names.get(id).map(String::as_str).unwrap_or("b_block")
    }

    fn reachable_has(&self, block_type: &str) -> bool {
        self.ir.blocks.iter().any(|block| {
            block.block_type == block_type && self.reachable.contains(block.id.as_str())
        })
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
            return format!("self.value_{}()", self.name(&target.id));
        }
        match socket {
            SocketType::Text => "String::new()".to_string(),
            SocketType::Number => "0.0".to_string(),
            SocketType::Boolean => "false".to_string(),
            SocketType::User => "self.current_user.clone()".to_string(),
            SocketType::Message => "self.incoming.clone()".to_string(),
            SocketType::List => "Vec::new()".to_string(),
            SocketType::Table => {
                "TableRow { key: String::new(), value: String::new() }".to_string()
            }
        }
    }

    fn tail(&self, block: &IrBlock, out: &mut String, indent: &str) {
        if let Some(next_id) = &block.next {
            if self.reachable.contains(next_id.as_str())
                && self.by_id.contains_key(next_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}self.run_{}(transport).await?;",
                    self.name(next_id)
                );
            }
        }
    }

    fn runtime_code(&self) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Shared data types, transport contract and typed errors for the generated bot.",
                "تایپ‌های داده مشترک، قرارداد ترابری و خطاهای تایپ‌دار برای ربات تولیدشده."
            )
        );
        out.push_str("use async_trait::async_trait;\n");
        out.push_str("use thiserror::Error;\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct User {\n    pub id: i64,\n    pub name: String,\n    pub username: String,\n    pub is_admin: bool,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct Button {\n    pub text: String,\n    pub payload: String,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct TableRow {\n    pub key: String,\n    pub value: String,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct IncomingMessage {\n    pub id: String,\n    pub text: String,\n    pub sender: User,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, Default, PartialEq, Eq)]\n");
        out.push_str("pub struct SendOptions {\n    pub buttons: Vec<Button>,\n    pub reply_to: Option<String>,\n}\n\n");
        out.push_str(
            r#"#[async_trait]
pub trait Transport: Send + Sync {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()>;
    async fn send_mini_app(&self, _text: &str, _url: &str, _button: &str) -> BotResult<()> {
        Ok(())
    }
    async fn send_media(&self, _kind: &str, _url: &str, _caption: &str) -> BotResult<()> {
        Ok(())
    }
    async fn send_keyboard(&self, _text: &str, _buttons: Vec<String>) -> BotResult<()> {
        Ok(())
    }
    async fn edit_message(&self, _message_id: &str, _text: &str) -> BotResult<()> {
        Ok(())
    }
    async fn delete_message(&self, _message_id: &str) -> BotResult<()> {
        Ok(())
    }
    async fn pin_message(&self, _message_id: &str) -> BotResult<()> {
        Ok(())
    }
    async fn send_to_channel(&self, _chat_id: &str, _text: &str) -> BotResult<()> {
        Ok(())
    }
    async fn warn_user(&self, _user: &User, _reason: &str) -> BotResult<()> {
        Ok(())
    }
    async fn mute_user(&self, _user: &User, _minutes: f64) -> BotResult<()> {
        Ok(())
    }
    async fn ban_user(&self, _user: &User, _reason: &str) -> BotResult<()> {
        Ok(())
    }
    async fn set_role(&self, _user: &User, _role: &str) -> BotResult<()> {
        Ok(())
    }
}

"#,
        );
        out.push_str("#[derive(Debug, Error)]\n");
        out.push_str("pub enum BotError {\n");
        out.push_str("    #[error(\"configuration error: {0}\")]\n");
        out.push_str("    Config(String),\n");
        out.push_str("    #[error(\"telegram request failed: {0}\")]\n");
        out.push_str("    Telegram(#[from] teloxide::RequestError),\n");
        out.push_str("    #[error(\"webhook setup failed: {0}\")]\n");
        out.push_str("    Webhook(String),\n");
        out.push_str("    #[error(\"database error: {0}\")]\n");
        out.push_str("    Database(String),\n");
        out.push_str("}\n\n");
        out.push_str("pub type BotResult<T> = Result<T, BotError>;\n\n");
        out.push_str("pub fn resolve_transport(configured: &str, env_value: Option<&str>) -> String {\n    let raw = env_value.map(str::to_string).unwrap_or_else(|| std::env::var(\"BOTFORGE_TRANSPORT\").unwrap_or_default());\n    let override_value = raw.trim().to_ascii_lowercase();\n    if override_value == \"polling\" || override_value == \"webhook\" {\n        return override_value;\n    }\n    if configured == \"webhook\" { \"webhook\".to_string() } else { \"polling\".to_string() }\n}\n\n");
        out
    }

    fn logic_import_names(&self) -> Vec<&'static str> {
        let mut names = vec!["BotResult", "IncomingMessage", "Transport", "User"];
        if has_error_blocks(self.ir) {
            names.push("BotError");
        }
        if self.reachable_has("send_buttons") {
            names.push("Button");
        }
        if self.reachable_has("table_row") {
            names.push("TableRow");
        }
        if self.reachable_has("send_message")
            || self.reachable_has("send_buttons")
            || self.reachable_has("send_mini_app")
            || self.reachable_has("reply_to_message")
            || self.reachable_has("fallback_reply")
        {
            names.push("SendOptions");
        }
        names.sort_unstable();
        names
    }

    fn database_code(&self, with_crate_imports: bool) -> String {
        let Some(plan) = database_plan(self.ir) else {
            return String::new();
        };
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Local SQLite database layer generated from the database designer. Migrations are safe and idempotent.",
                "لایه دیتابیس SQLite محلی تولیدشده از طراح دیتابیس. مایگریشن‌ها امن و تکرارپذیرند."
            )
        );
        if with_crate_imports {
            out.push_str("use rusqlite::{params, Connection, OptionalExtension};\n");
            out.push_str("use crate::{BotError, BotResult};\n\n");
        } else {
            out.push_str("use rusqlite::{params, Connection, OptionalExtension};\n\n");
        }
        if plan.engine == SqlEngine::Postgres {
            out.push_str(
                "// Migration SQL targets PostgreSQL; see README for DATABASE_URL setup.\n",
            );
        }
        out.push_str("pub const MIGRATIONS: &[(&str, &str, &str)] = &[\n");
        for migration in &plan.migrations {
            out.push_str("    (");
            out.push_str(&rust_string(&migration.id));
            out.push_str(", ");
            out.push_str(&rust_string(&migration.description));
            out.push_str(", r##\"");
            out.push_str(&migration.sql.replace("\"##", "\"# #"));
            out.push_str("\"##),\n");
        }
        out.push_str("];\n\n");
        out.push_str(r##"pub struct Database {
    connection: Connection,
}

impl Database {
    pub fn open(path: &str) -> BotResult<Self> {
        let connection = if path == ":memory:" {
            Connection::open_in_memory()
        } else {
            if let Some(parent) = std::path::Path::new(path).parent() {
                if !parent.as_os_str().is_empty() {
                    std::fs::create_dir_all(parent)
                        .map_err(|error| BotError::Database(error.to_string()))?;
                }
            }
            Connection::open(path)
        }
        .map_err(|error| BotError::Database(error.to_string()))?;
        let database = Self { connection };
        database.migrate()?;
        Ok(database)
    }

    pub fn open_unmigrated(path: &str) -> BotResult<Self> {
        let connection = if path == ":memory:" {
            Connection::open_in_memory()
        } else {
            Connection::open(path)
        }
        .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(Self { connection })
    }

    pub fn migrate(&self) -> BotResult<()> {
        self.migrate_until(MIGRATIONS.len())
    }

    pub fn migrate_until(&self, script_count: usize) -> BotResult<()> {
        self.connection
            .execute_batch(
                "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)",
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        for (id, _description, sql) in MIGRATIONS.iter().take(script_count) {
            let exists: i64 = self
                .connection
                .query_row(
                    "SELECT COUNT(*) FROM schema_migrations WHERE id = ?1",
                    params![id],
                    |row| row.get(0),
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            if exists > 0 {
                continue;
            }
            self.connection
                .execute_batch(sql)
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute(
                    "INSERT INTO schema_migrations (id, applied_at) VALUES (?1, datetime('now'))",
                    params![id],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
        }
        Ok(())
    }

    pub fn set(&self, key: &str, value: &str, number: f64) -> BotResult<()> {
        self.connection
            .execute(
                "INSERT INTO data_items (key, value, number) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET value = excluded.value, number = excluded.number",
                params![key, value, number],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn update(&self, key: &str, value: &str, number: f64) -> BotResult<()> {
        self.connection
            .execute(
                "UPDATE data_items SET value = ?1, number = ?2 WHERE key = ?3",
                params![value, number, key],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn get(&self, key: &str) -> String {
        self.connection
            .query_row(
                "SELECT value FROM data_items WHERE key = ?1",
                params![key],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or_default()
    }

    pub fn delete(&self, key: &str) -> BotResult<()> {
        self.connection
            .execute("DELETE FROM data_items WHERE key = ?1", params![key])
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn clear(&self) -> BotResult<()> {
        self.connection
            .execute("DELETE FROM data_items", [])
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn count(&self) -> i64 {
        self.connection
            .query_row("SELECT COUNT(*) FROM data_items", [], |row| row.get(0))
            .unwrap_or(0)
    }

    pub fn sort(&self, direction: &str) -> Vec<String> {
        let order = if direction == "asc" { "ASC" } else { "DESC" };
        let sql = format!("SELECT key FROM data_items ORDER BY number {order}, key ASC");
        let Ok(mut statement) = self.connection.prepare(&sql) else {
            return Vec::new();
        };
        let Ok(rows) = statement.query_map([], |row| row.get::<_, String>(0)) else {
            return Vec::new();
        };
        rows.filter_map(Result::ok).collect()
    }

    pub fn rank(&self, key: &str) -> i64 {
        let number: Option<f64> = self
            .connection
            .query_row(
                "SELECT number FROM data_items WHERE key = ?1",
                params![key],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten();
        let Some(number) = number else {
            return 0;
        };
        let better: i64 = self
            .connection
            .query_row(
                "SELECT COUNT(*) FROM data_items WHERE number > ?1",
                params![number],
                |row| row.get(0),
            )
            .unwrap_or(0);
        better + 1
    }

    pub fn execute_batch(&self, sql: &str) -> BotResult<()> {
        self.connection
            .execute_batch(sql)
            .map_err(|error| BotError::Database(error.to_string()))
    }

    pub fn fetch_text(&self, sql: &str) -> Option<String> {
        self.connection
            .query_row(sql, [], |row| row.get::<_, String>(0))
            .optional()
            .ok()
            .flatten()
    }

    pub fn column_names(&self, table: &str) -> Vec<String> {
        let sql = format!("PRAGMA table_info('{}')", table.replace('\'', "''"));
        let Ok(mut statement) = self.connection.prepare(&sql) else {
            return Vec::new();
        };
        let Ok(rows) = statement.query_map([], |row| row.get::<_, String>(1)) else {
            return Vec::new();
        };
        rows.filter_map(Result::ok).collect()
    }

    fn format_number(value: f64) -> String {
        if value.fract() == 0.0 {
            format!("{}", value as i64)
        } else {
            format!("{value}")
        }
    }

    fn ensure_wallet(&self, user_id: &str) -> BotResult<()> {
        self.connection
            .execute(
                "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?1, 0, 0, 3)",
                params![user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn coins(&self, user_id: &str) -> f64 {
        let _ = self.ensure_wallet(user_id);
        self.connection
            .query_row(
                "SELECT coins FROM wallets WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(0.0)
    }

    pub fn xp(&self, user_id: &str) -> f64 {
        let _ = self.ensure_wallet(user_id);
        self.connection
            .query_row(
                "SELECT xp FROM wallets WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(0.0)
    }

    pub fn level(&self, user_id: &str) -> f64 {
        1.0 + (self.xp(user_id) / 100.0).floor()
    }

    pub fn lives(&self, user_id: &str) -> f64 {
        let _ = self.ensure_wallet(user_id);
        self.connection
            .query_row(
                "SELECT lives FROM wallets WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(3.0)
    }

    pub fn set_lives(&self, user_id: &str, lives: f64) -> BotResult<()> {
        self.ensure_wallet(user_id)?;
        self.connection
            .execute(
                "UPDATE wallets SET lives = ?1 WHERE user_id = ?2",
                params![lives, user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn add_xp(&self, user_id: &str, amount: f64) -> BotResult<()> {
        self.ensure_wallet(user_id)?;
        self.connection
            .execute(
                "UPDATE wallets SET xp = xp + ?1 WHERE user_id = ?2",
                params![amount, user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn reward_once(&self, user_id: &str, claim: &str, amount: f64) -> BotResult<bool> {
        let result = (|| -> BotResult<bool> {
            self.connection
                .execute_batch("BEGIN IMMEDIATE")
                .map_err(|error| BotError::Database(error.to_string()))?;
            let inserted = self
                .connection
                .execute(
                    "INSERT OR IGNORE INTO reward_claims (user_id, claim, claimed_at) VALUES (?1, ?2, datetime('now'))",
                    params![user_id, claim],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            if inserted == 0 {
                self.connection
                    .execute_batch("ROLLBACK")
                    .map_err(|error| BotError::Database(error.to_string()))?;
                return Ok(false);
            }
            self.ensure_wallet(user_id)?;
            self.connection
                .execute(
                    "UPDATE wallets SET coins = coins + ?1 WHERE user_id = ?2",
                    params![amount, user_id],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute_batch("COMMIT")
                .map_err(|error| BotError::Database(error.to_string()))?;
            Ok(true)
        })();
        if result.is_err() {
            let _ = self.connection.execute_batch("ROLLBACK");
        }
        result
    }

    pub fn daily_reward(&self, user_id: &str, amount: f64) -> BotResult<bool> {
        let today: String = self
            .connection
            .query_row("SELECT date('now')", [], |row| row.get(0))
            .map_err(|error| BotError::Database(error.to_string()))?;
        self.reward_once(user_id, &format!("daily:{today}"), amount)
    }

    pub fn buy(&self, user_id: &str, item: &str, price: f64) -> BotResult<bool> {
        let result = (|| -> BotResult<bool> {
            self.connection
                .execute_batch("BEGIN IMMEDIATE")
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.ensure_wallet(user_id)?;
            let changed = self
                .connection
                .execute(
                    "UPDATE wallets SET coins = coins - ?1 WHERE user_id = ?2 AND coins >= ?3",
                    params![price, user_id, price],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            if price < 0.0 || changed == 0 {
                self.connection
                    .execute_batch("ROLLBACK")
                    .map_err(|error| BotError::Database(error.to_string()))?;
                return Ok(false);
            }
            self.connection
                .execute(
                    "INSERT INTO inventory (user_id, item, quantity) VALUES (?1, ?2, 1) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + 1",
                    params![user_id, item],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute(
                    "INSERT INTO orders (user_id, item, price, status, created_at) VALUES (?1, ?2, ?3, 'paid', datetime('now'))",
                    params![user_id, item, price],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute_batch("COMMIT")
                .map_err(|error| BotError::Database(error.to_string()))?;
            Ok(true)
        })();
        if result.is_err() {
            let _ = self.connection.execute_batch("ROLLBACK");
        }
        result
    }

    pub fn inventory_add(&self, user_id: &str, item: &str, quantity: f64) -> BotResult<()> {
        if quantity <= 0.0 {
            return Ok(());
        }
        self.connection
            .execute(
                "INSERT INTO inventory (user_id, item, quantity) VALUES (?1, ?2, ?3) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + excluded.quantity",
                params![user_id, item, quantity],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn inventory_remove(&self, user_id: &str, item: &str, quantity: f64) -> BotResult<bool> {
        if quantity <= 0.0 {
            return Ok(false);
        }
        let changed = self
            .connection
            .execute(
                "UPDATE inventory SET quantity = quantity - ?1 WHERE user_id = ?2 AND item = ?3 AND quantity >= ?4",
                params![quantity, user_id, item, quantity],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(changed > 0)
    }

    pub fn inventory_count(&self, user_id: &str, item: &str) -> f64 {
        self.connection
            .query_row(
                "SELECT quantity FROM inventory WHERE user_id = ?1 AND item = ?2",
                params![user_id, item],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(0.0)
    }

    pub fn sales_report(&self) -> String {
        let row: (i64, f64, i64) = self
            .connection
            .query_row(
                "SELECT COUNT(*), COALESCE(SUM(price), 0), COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) FROM orders",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap_or((0, 0.0, 0));
        format!(
            "orders={}, revenue={}, paid={}",
            row.0,
            Self::format_number(row.1),
            row.2
        )
    }

    pub fn admin_summary(&self) -> (i64, f64, i64) {
        self.connection
            .query_row(
                "SELECT COUNT(*), COALESCE(SUM(price), 0), COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) FROM orders",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap_or((0, 0.0, 0))
    }

    pub fn backup_snapshot(&self) -> serde_json::Value {
        let mut snapshot = serde_json::Map::new();
        let Ok(mut tables_stmt) = self.connection.prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
        ) else {
            return serde_json::Value::Object(snapshot);
        };
        let names: Vec<String> = tables_stmt
            .query_map([], |row| row.get(0))
            .ok()
            .map(|rows| rows.filter_map(Result::ok).collect())
            .unwrap_or_default();
        for name in names {
            let quoted = name.replace('"', "\"\"");
            let Ok(mut columns_stmt) = self
                .connection
                .prepare(&format!("PRAGMA table_info(\"{quoted}\")"))
            else {
                continue;
            };
            let columns: Vec<String> = columns_stmt
                .query_map([], |row| row.get(1))
                .ok()
                .map(|rows| rows.filter_map(Result::ok).collect())
                .unwrap_or_default();
            if columns.is_empty() {
                continue;
            }
            let select_cols = columns
                .iter()
                .map(|column| format!("\"{}\"", column.replace('"', "\"\"")))
                .collect::<Vec<_>>()
                .join(", ");
            let Ok(mut rows_stmt) = self
                .connection
                .prepare(&format!("SELECT {select_cols} FROM \"{quoted}\""))
            else {
                continue;
            };
            let mut rows_json = Vec::new();
            if let Ok(mut rows) = rows_stmt.query([]) {
                while let Ok(Some(row)) = rows.next() {
                    let mut object = serde_json::Map::new();
                    for (index, column) in columns.iter().enumerate() {
                        let value = match row.get_ref(index) {
                            Ok(rusqlite::types::ValueRef::Null) => serde_json::Value::Null,
                            Ok(rusqlite::types::ValueRef::Integer(value)) => serde_json::json!(value),
                            Ok(rusqlite::types::ValueRef::Real(value)) => serde_json::json!(value),
                            Ok(rusqlite::types::ValueRef::Text(value)) => {
                                serde_json::json!(String::from_utf8_lossy(value))
                            }
                            Ok(rusqlite::types::ValueRef::Blob(value)) => {
                                serde_json::json!(format!("blob:{}", value.len()))
                            }
                            Err(_) => serde_json::Value::Null,
                        };
                        object.insert(column.clone(), value);
                    }
                    rows_json.push(serde_json::Value::Object(object));
                }
            }
            snapshot.insert(name, serde_json::Value::Array(rows_json));
        }
        serde_json::Value::Object(snapshot)
    }

    pub fn last_receipt(&self, user_id: &str) -> String {
        let row: Option<(i64, String, f64)> = self
            .connection
            .query_row(
                "SELECT id, item, price FROM orders WHERE user_id = ?1 ORDER BY id DESC LIMIT 1",
                params![user_id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .optional()
            .ok()
            .flatten();
        match row {
            Some((id, item, price)) => format!(
                "Order #{id}: {item} x1 = {} coins",
                Self::format_number(price)
            ),
            None => String::new(),
        }
    }

    pub fn last_payment_status(&self, user_id: &str) -> String {
        self.connection
            .query_row(
                "SELECT status FROM orders WHERE user_id = ?1 ORDER BY id DESC LIMIT 1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or_else(|| "none".to_string())
    }

    pub fn set_payment_status(&self, user_id: &str, status: &str) -> BotResult<()> {
        self.connection
            .execute(
                "UPDATE orders SET status = ?1 WHERE id = (SELECT MAX(id) FROM orders WHERE user_id = ?2)",
                params![status, user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }
}

"##);
        out
    }

    fn logic_code(&self, runtime_import: Option<&str>) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Bot logic generated from BotForge Studio IR. Edit it freely.",
                "منطق ربات تولیدشده از IR استودیو BotForge. آزادانه ویرایشش کن."
            )
        );
        let db_enabled = database_enabled(self.ir);
        let external = has_external_blocks(self.ir);
        let has_scene = has_scene_blocks(self.ir);
        let mini_app = has_mini_app_blocks(self.ir);
        out.push_str("use std::collections::BTreeMap;\n");
        if external {
            out.push_str("use std::time::{Duration, Instant};\n");
        }
        if has_scene {
            out.push_str("\n#[derive(Clone)]\nstruct Sprite {\n    x: f64,\n    y: f64,\n    width: f64,\n    height: f64,\n}\n");
        }
        if db_enabled {
            match self.options.output_mode {
                OutputMode::SingleFile => {}
                OutputMode::MultiFile => match self.options.structure {
                    FolderStructure::Package => {
                        let _ = writeln!(out, "use crate::{}::database::Database;", self.package);
                    }
                    FolderStructure::Flat => out.push_str("use crate::database::Database;\n"),
                },
            }
        }
        if let Some(path) = runtime_import {
            let names = self.logic_import_names().join(", ");
            let _ = writeln!(out, "use {path}::{{{names}}};");
        }
        out.push('\n');
        out.push_str("pub struct Logic {\n");
        if db_enabled {
            out.push_str("    database: Database,\n");
            out.push_str("    #[allow(dead_code)]\n");
            out.push_str("    last_purchase_ok: bool,\n");
        }
        if external {
            out.push_str("    #[allow(dead_code)]\n    ai_calls: u32,\n");
            out.push_str("    #[allow(dead_code)]\n    api_ok: bool,\n");
            out.push_str("    #[allow(dead_code)]\n    api_status: f64,\n");
            out.push_str("    #[allow(dead_code)]\n    api_response: String,\n");
            out.push_str("    #[allow(dead_code)]\n    api_error: String,\n");
            out.push_str("    #[allow(dead_code)]\n    rss_latest: String,\n");
            out.push_str("    #[allow(dead_code)]\n    last_external_at: Option<Instant>,\n");
        }
        if has_scene {
            out.push_str("    #[allow(dead_code)]\n    scene_background: String,\n");
            out.push_str("    #[allow(dead_code)]\n    sprites: BTreeMap<String, Sprite>,\n");
            out.push_str("    #[allow(dead_code)]\n    scene_score: f64,\n");
        }
        if mini_app {
            out.push_str("    #[allow(dead_code)]\n    mini_app_score: f64,\n");
        }
        if has_error_blocks(self.ir) {
            out.push_str("    #[allow(dead_code)]\n    last_error: String,\n");
        }
        out.push_str("    pub variables: BTreeMap<String, f64>,\n");
        out.push_str("    pub tables: BTreeMap<String, String>,\n");
        out.push_str("    current_user: User,\n");
        out.push_str("    incoming: IncomingMessage,\n");
        out.push_str("    message_counter: u64,\n");
        out.push_str("    updates_count: u64,\n");
        out.push_str("    errors_count: u64,\n");
        out.push_str("    recent_errors: Vec<String>,\n");
        out.push_str("    known_users: BTreeMap<i64, User>,\n");
        out.push_str("}\n\n");
        out.push_str("impl Default for Logic {\n    fn default() -> Self {\n        Self::new()\n    }\n}\n\n");
        out.push_str("impl Logic {\n");
        if db_enabled {
            out.push_str("    pub fn new() -> Self {\n");
            out.push_str("        let path = std::env::var(\"BOTFORGE_DB_PATH\").unwrap_or_else(|_| \"botforge.db\".to_string());\n");
            out.push_str("        Self::with_database(&path)\n");
            out.push_str("    }\n\n");
            out.push_str("    pub fn with_database(database_path: &str) -> Self {\n");
            out.push_str(
                "        let database = Database::open(database_path).expect(\"open database\");\n",
            );
        } else {
            out.push_str("    pub fn new() -> Self {\n");
        }
        out.push_str("        let current_user = User {\n");
        out.push_str("            id: 0,\n");
        out.push_str("            name: String::new(),\n");
        out.push_str("            username: String::new(),\n");
        out.push_str("            is_admin: false,\n");
        out.push_str("        };\n");
        out.push_str("        let incoming = IncomingMessage {\n");
        out.push_str("            id: String::new(),\n");
        out.push_str("            text: String::new(),\n");
        out.push_str("            sender: current_user.clone(),\n");
        out.push_str("        };\n");
        out.push_str("        Self {\n");
        if db_enabled {
            out.push_str("            database,\n");
            out.push_str("            last_purchase_ok: false,\n");
        }
        if external {
            out.push_str("            ai_calls: 0,\n");
            out.push_str("            api_ok: false,\n");
            out.push_str("            api_status: 0.0,\n");
            out.push_str("            api_response: String::new(),\n");
            out.push_str("            api_error: String::new(),\n");
            out.push_str("            rss_latest: String::new(),\n");
            out.push_str("            last_external_at: None,\n");
        }
        if has_scene {
            out.push_str("            scene_background: \"#fff8f2\".to_string(),\n");
            out.push_str("            sprites: BTreeMap::new(),\n");
            out.push_str("            scene_score: 0.0,\n");
        }
        if mini_app {
            out.push_str("            mini_app_score: 0.0,\n");
        }
        if has_error_blocks(self.ir) {
            out.push_str("            last_error: String::new(),\n");
        }
        out.push_str("            variables: BTreeMap::new(),\n");
        out.push_str("            tables: BTreeMap::new(),\n");
        out.push_str("            current_user,\n");
        out.push_str("            incoming,\n");
        out.push_str("            message_counter: 0,\n");
        out.push_str("            updates_count: 0,\n");
        out.push_str("            errors_count: 0,\n");
        out.push_str("            recent_errors: Vec::new(),\n");
        out.push_str("            known_users: BTreeMap::new(),\n");
        out.push_str("        }\n");
        out.push_str("    }\n\n");
        if external {
            out.push_str(RUST_EXTERNAL_HELPERS);
        }
        if mini_app {
            out.push_str(MINI_APP_VALIDATOR_RS);
        }
        out.push_str("    pub async fn handle_message(\n");
        out.push_str("        &mut self,\n");
        out.push_str("        text: &str,\n");
        out.push_str("        user: User,\n");
        out.push_str("        transport: &dyn Transport,\n");
        out.push_str("        is_button: bool,\n");
        out.push_str("        mini_app_data: Option<&str>,\n");
        out.push_str("    ) -> BotResult<()> {\n");
        out.push_str("        let is_mini_app = mini_app_data.is_some();\n");
        out.push_str("        let _ = is_mini_app;\n");
        if mini_app {
            out.push_str("        self.mini_app_score = mini_app_data\n            .map(Self::validate_mini_app_data)\n            .unwrap_or(0.0);\n");
        }
        out.push_str("        self.message_counter += 1;\n");
        if has_error_blocks(self.ir) {
            out.push_str("        self.last_error.clear();\n");
        }
        out.push_str("        self.updates_count += 1;\n");
        out.push_str("        if user.id != 0 {\n            self.known_users.insert(user.id, user.clone());\n            if self.known_users.len() > 5000 {\n                if let Some(oldest) = self.known_users.keys().next().copied() {\n                    self.known_users.remove(&oldest);\n                }\n            }\n        }\n");
        out.push_str("        self.current_user = user.clone();\n");
        out.push_str("        self.incoming = IncomingMessage {\n");
        out.push_str("            id: format!(\"msg-{}\", self.message_counter),\n");
        out.push_str("            text: text.to_string(),\n");
        out.push_str("            sender: user,\n");
        out.push_str("        };\n");
        let uses_command = self
            .events
            .iter()
            .any(|event| event.block_type == "event_command");
        if uses_command {
            out.push_str("        let stripped = text.trim();\n");
            out.push_str(
                "        let command = stripped.split_whitespace().next().unwrap_or(\"\");\n",
            );
        }
        for event in &self.events {
            let next_call = event.next.as_deref().and_then(|next_id| {
                if self.reachable.contains(next_id) && self.by_id.contains_key(next_id) {
                    Some(format!("self.run_{}", self.name(next_id)))
                } else {
                    None
                }
            });
            match event.block_type.as_str() {
                "event_command" => {
                    let _ = writeln!(
                        out,
                        "        if !is_button && !is_mini_app && command == {} {{",
                        rust_string(field_str(event, "command"))
                    );
                }
                "event_message" => {
                    out.push_str("        if !is_button && !is_mini_app {\n");
                }
                "event_mini_app" => {
                    out.push_str("        if !is_button && is_mini_app {\n");
                }
                "event_button" => {
                    let payload = field_str(event, "payload").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if !is_mini_app && is_button && text.trim().to_lowercase() == {} {{",
                        rust_string(&payload)
                    );
                }
                "event_photo" => {
                    out.push_str(
                        "        if !is_button && !is_mini_app && text.trim() == \"[photo]\" {\n",
                    );
                }
                "event_file" => {
                    out.push_str(
                        "        if !is_button && !is_mini_app && text.trim() == \"[file]\" {\n",
                    );
                }
                "event_join" => {
                    out.push_str(
                        "        if !is_button && !is_mini_app && text.trim() == \"[join]\" {\n",
                    );
                }
                "event_reaction" => {
                    let emoji = field_str(event, "emoji").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if !is_button && !is_mini_app && text.trim().to_lowercase() == {} {{",
                        rust_string(&format!("[reaction] {emoji}"))
                    );
                }
                "event_poll" => {
                    out.push_str(
                        "        if !is_button && !is_mini_app && text.trim() == \"[poll]\" {\n",
                    );
                }
                "event_schedule" => {
                    let every = field_str(event, "every").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if !is_button && !is_mini_app && text.trim().to_lowercase() == {} {{",
                        rust_string(&format!("[schedule:{every}]"))
                    );
                }
                _ => {
                    out.push_str("        if false {\n");
                }
            }
            if let Some(call) = next_call {
                let _ = writeln!(out, "            {call}(transport).await?;");
            } else {
                out.push_str("            // No blocks below this event yet.\n");
            }
            out.push_str("        }\n");
        }
        out.push_str("        Ok(())\n");
        out.push_str("    }\n\n");
        let db_snapshot = if db_enabled {
            "self.database.backup_snapshot()"
        } else {
            "serde_json::Value::Null"
        };
        let db_summary = if db_enabled {
            "let (orders, revenue, paid) = self.database.admin_summary();"
        } else {
            "let (orders, revenue, paid) = (0_i64, 0.0_f64, 0_i64);"
        };
        out.push_str("    fn sanitize_error_message(message: &str) -> String {\n");
        out.push_str("        let mut parts: Vec<String> = Vec::new();\n");
        out.push_str("        for word in message.split_whitespace() {\n");
        out.push_str("            let looks_like_token = word.len() > 20 && word.contains(':') && word.chars().any(|ch| ch.is_ascii_digit());\n");
        out.push_str("            parts.push(if looks_like_token { \"[redacted]\".to_string() } else { word.to_string() });\n");
        out.push_str("        }\n");
        out.push_str("        parts.join(\" \").chars().take(240).collect()\n    }\n\n");
        out.push_str("    pub fn record_error(&mut self, message: &str) {\n");
        out.push_str("        self.errors_count += 1;\n");
        out.push_str("        let clean = Self::sanitize_error_message(message);\n");
        out.push_str("        if !clean.is_empty() {\n            self.recent_errors.push(clean);\n            if self.recent_errors.len() > 10 {\n                let drain = self.recent_errors.len() - 10;\n                self.recent_errors.drain(0..drain);\n            }\n        }\n    }\n\n");
        out.push_str("    fn admin_recipient_list(&self, segment: &str) -> Vec<String> {\n");
        out.push_str("        let mut ids: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();\n");
        out.push_str("        let normalized = segment.trim().to_lowercase();\n");
        out.push_str("        let add_known = |ids: &mut std::collections::BTreeSet<String>, admins_only: bool| {\n            for user in self.known_users.values() {\n                if !admins_only || user.is_admin { ids.insert(user.id.to_string()); }\n            }\n        };\n");
        out.push_str("        let add_subscribers = |ids: &mut std::collections::BTreeSet<String>, prefix: &str| {\n            for key in self.tables.keys() {\n                if let Some(rest) = key.strip_prefix(prefix) { ids.insert(rest.to_string()); }\n            }\n        };\n");
        out.push_str("        if normalized.is_empty() || normalized == \"all\" { add_known(&mut ids, false); add_subscribers(&mut ids, \"subscriber:\"); }\n");
        out.push_str("        else if normalized == \"users\" { add_known(&mut ids, false); }\n");
        out.push_str("        else if normalized == \"admins\" { add_known(&mut ids, true); }\n");
        out.push_str("        else if normalized == \"subscribers\" { add_subscribers(&mut ids, \"subscriber:\"); }\n");
        out.push_str("        else if let Some(tag) = normalized.strip_prefix(\"tag:\") { add_subscribers(&mut ids, &format!(\"segment:{tag}:\")); }\n");
        out.push_str("        ids.into_iter().collect()\n    }\n\n");
        out.push_str("    pub fn admin_recipient_total(&self, segment: &str) -> usize {\n        self.admin_recipient_list(segment).len()\n    }\n\n");
        out.push_str("    pub fn admin_recipients(&self, segment: &str, offset: usize, limit: usize) -> Vec<String> {\n        let safe_limit = limit.clamp(1, 100);\n        self.admin_recipient_list(segment).into_iter().skip(offset).take(safe_limit).collect()\n    }\n\n");
        out.push_str(
            r#"    #[allow(dead_code)]
    fn analytics_hash(value: &str) -> String {
        let mut hashed: u32 = 2166136261;
        for byte in value.as_bytes() {
            hashed = (hashed ^ (*byte as u32)).wrapping_mul(16777619);
        }
        format!("{hashed:08x}")
    }

    #[allow(dead_code)]
    fn analytics_day() -> i64 {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs() as i64
            / 86400
    }

    #[allow(dead_code)]
    fn analytics_summary(&self) -> serde_json::Value {
        let day = Self::analytics_day();
        let dau_prefix = format!("analytics:dau:{day}:");
        let dau = self.tables.keys().filter(|key| key.starts_with(&dau_prefix)).count();
        let mut events = serde_json::Map::new();
        let mut funnel: Vec<serde_json::Value> = Vec::new();
        for (key, value) in &self.tables {
            if let Some(name) = key.strip_prefix("analytics:event:") {
                let count = value.parse::<f64>().ok().unwrap_or(0.0) as i64;
                events.insert(name.to_string(), serde_json::json!(count));
            } else if let Some(rest) = key.strip_prefix("analytics:funnel:") {
                if let Some((order_text, step)) = rest.split_once(':') {
                    let order = order_text.parse::<i64>().unwrap_or(0);
                    let count = value.parse::<f64>().ok().unwrap_or(0.0) as i64;
                    funnel.push(serde_json::json!({"order": order, "step": step, "count": count}));
                }
            }
        }
        let error_rate = if self.updates_count > 0 {
            ((self.errors_count as f64) * 10000.0 / (self.updates_count as f64)).round() / 100.0
        } else {
            0.0
        };
        serde_json::json!({
            "dau": dau,
            "events": events,
            "funnel": funnel,
            "errorRate": error_rate,
        })
    }

"#,
        );
        out.push_str("    pub fn admin_stats_json(&self) -> String {\n");
        let _ = writeln!(out, "        {db_summary}");
        out.push_str("        serde_json::json!({\n");
        out.push_str("            \"updates\": self.updates_count,\n            \"errors\": self.errors_count,\n            \"users\": self.known_users.len(),\n            \"subscribers\": self.tables.keys().filter(|key| key.starts_with(\"subscriber:\")).count(),\n            \"orders\": orders,\n            \"revenue\": revenue,\n            \"paid\": paid,\n            \"lastErrors\": self.recent_errors.iter().rev().take(5).cloned().collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>(),\n            \"analytics\": self.analytics_summary(),\n");
        out.push_str("        }).to_string()\n    }\n\n");
        out.push_str("    pub fn admin_backup_json(&self) -> String {\n");
        out.push_str("        let users: Vec<serde_json::Value> = self.known_users.values().map(|user| serde_json::json!({\n            \"id\": user.id, \"name\": user.name, \"username\": user.username, \"isAdmin\": user.is_admin\n        })).collect();\n");
        let _ = writeln!(
            out,
            "        serde_json::json!({{\n            \"project\": {}, \"variables\": self.variables, \"tables\": self.tables, \"users\": users, \"recentErrors\": self.recent_errors, \"database\": {db_snapshot}\n        }}).to_string()\n    }}\n\n",
            rust_string(&self.ir.name)
        );
        out.push_str(
            r#"    pub fn restore_backup_json(&mut self, raw: &str) -> bool {
        if raw.len() > 2_000_000 {
            return false;
        }
        let Ok(payload) = serde_json::from_str::<serde_json::Value>(raw) else {
            return false;
        };
        let Some(object) = payload.as_object() else {
            return false;
        };
        let Some(variables) = object.get("variables").and_then(serde_json::Value::as_object) else {
            return false;
        };
        let Some(tables) = object.get("tables").and_then(serde_json::Value::as_object) else {
            return false;
        };
        let mut next_variables = BTreeMap::new();
        for (key, value) in variables {
            if let Some(number) = value.as_f64() {
                next_variables.insert(key.chars().take(80).collect::<String>(), number);
            }
        }
        let mut next_tables = BTreeMap::new();
        for (key, value) in tables {
            let text = match value {
                serde_json::Value::String(text) => Some(text.clone()),
                serde_json::Value::Number(number) => Some(number.to_string()),
                serde_json::Value::Bool(flag) => Some(flag.to_string()),
                _ => None,
            };
            if let Some(text) = text {
                next_tables.insert(key.chars().take(120).collect::<String>(), text);
            }
        }
        self.variables = next_variables;
        self.tables = next_tables;
        true
    }

"#,
        );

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
            "    fn value_{}(&self) -> {} {{",
            self.name(&block.id),
            rust_type(output)
        );
        match block.block_type.as_str() {
            "received_message" => {
                out.push_str("        self.incoming.clone()\n");
            }
            "message_text" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        let message = {message};");
                out.push_str("        message.text\n");
            }
            "text_literal" => {
                let _ = writeln!(
                    out,
                    "        {}.to_string()",
                    rust_string(field_str(block, "value"))
                );
            }
            "number_literal" => {
                let _ = writeln!(out, "        {}", rust_number(field_number(block, "value")));
            }
            "boolean_literal" => {
                let value = if field_str(block, "value") == "true" {
                    "true"
                } else {
                    "false"
                };
                let _ = writeln!(out, "        {value}");
            }
            "text_join" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "        format!(\"{{}}{{}}\", {first}, {second})");
            }
            "math_add" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let _ = writeln!(out, "        ({first}) + ({second})");
            }
            "logic_compare_number" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let operator = match field_str(block, "operator") {
                    ">" => ">",
                    "<" => "<",
                    _ => "==",
                };
                let _ = writeln!(out, "        ({first}) {operator} ({second})");
            }
            "logic_not" => {
                let value = self.value_call_or(block, "value", SocketType::Boolean);
                let _ = writeln!(out, "        !({value})");
            }
            "number_get" => {
                let _ = writeln!(
                    out,
                    "        *self.variables.get({}).unwrap_or(&0.0)",
                    rust_string(field_str(block, "name"))
                );
            }
            "memory_recall" => {
                let key = field_str(block, "key").trim().to_lowercase();
                let fallback = field_str(block, "fallback");
                let _ = writeln!(
                    out,
                    "        self.tables.get(&format!(\"memory:{{}}:{{}}\", self.current_user.id, {})).cloned().unwrap_or_else(|| {}.to_string())",
                    rust_string(&key),
                    rust_string(fallback)
                );
            }
            "list_create" => {
                let first = self.value_call_or(block, "first", SocketType::Text);
                let second = self.value_call_or(block, "second", SocketType::Text);
                let _ = writeln!(out, "        vec![{first}, {second}]");
            }
            "list_length" => {
                let list = self.value_call_or(block, "list", SocketType::List);
                let _ = writeln!(out, "        ({list}).len() as f64");
            }
            "user_sender" => {
                out.push_str("        self.current_user.clone()\n");
            }
            "user_name" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        ({user}).name.clone()");
            }
            "user_is_admin" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        ({user}).is_admin");
            }
            "table_row" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        TableRow {{ key: {key}, value: {value} }}");
            }
            "text_contains" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let fragment = self.value_call_or(block, "fragment", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        ({text}).to_lowercase().contains(&({fragment}).to_lowercase())"
                );
            }
            "user_id" => {
                out.push_str("        self.current_user.id.to_string()\n");
            }
            "content_stats" => {
                out.push_str("        let queued = self.tables.keys().filter(|key| key.starts_with(\"queue:\")).count();\n");
                out.push_str("        let scheduled = self.tables.keys().filter(|key| key.starts_with(\"schedule:\")).count();\n");
                out.push_str("        let subscribers = self.tables.keys().filter(|key| key.starts_with(\"subscriber:\")).count();\n");
                out.push_str("        format!(\"queued={queued}, scheduled={scheduled}, subscribers={subscribers}\")\n");
            }
            "regex_matches" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let pattern = self.value_call_or(block, "pattern", SocketType::Text);
                let _ = writeln!(out, "        let regex_text = {text};");
                let _ = writeln!(out, "        let regex_pattern = {pattern};");
                out.push_str("        regex::Regex::new(&regex_pattern).map(|pattern| pattern.is_match(&regex_text)).unwrap_or(false)\n");
            }
            "text_sanitize" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let mode = field_str(block, "mode");
                let _ = writeln!(out, "        let sanitize_text = {text};");
                let _ = writeln!(out, "        let sanitize_mode = {};", rust_string(mode));
                out.push_str("        match sanitize_mode {\n");
                out.push_str("            \"lower\" => sanitize_text.to_lowercase(),\n");
                out.push_str("            \"upper\" => sanitize_text.to_uppercase(),\n");
                out.push_str("            \"digits\" => sanitize_text.chars().filter(|character| character.is_ascii_digit()).collect(),\n");
                out.push_str("            \"alnum\" => sanitize_text.chars().filter(|character| character.is_ascii_alphanumeric()).collect(),\n");
                out.push_str("            \"strip_html\" => regex::Regex::new(\"<[^>]*>\").map(|pattern| pattern.replace_all(&sanitize_text, \"\").trim().to_string()).unwrap_or_else(|_| sanitize_text.trim().to_string()),\n");
                out.push_str("            _ => sanitize_text.trim().to_string(),\n        }\n");
            }
            "text_mask" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let mode = field_str(block, "mode");
                let _ = writeln!(out, "        let mask_text = {text};");
                let _ = writeln!(out, "        let mask_mode = {};", rust_string(mode));
                out.push_str("        if mask_mode == \"email\" {\n            let trimmed = mask_text.trim();\n            if let Some(at) = trimmed.find('@') {\n                if at > 0 {\n                    let first: String = trimmed.chars().take(1).collect();\n                    return format!(\"{}***{}\", first, &trimmed[at..]);\n                }\n            }\n            let first: String = trimmed.chars().take(1).collect();\n            return format!(\"{}***\", first);\n        }\n");
                out.push_str("        let digits: String = mask_text.chars().filter(|character| character.is_ascii_digit()).collect();\n");
                out.push_str("        if mask_mode == \"phone\" {\n            if digits.len() <= 2 {\n                return if digits.is_empty() { \"***\".to_string() } else { \"*\".repeat(digits.len()) };\n            }\n            let hidden = digits.len() - 2;\n            return format!(\"{}{}\", \"*\".repeat(hidden), &digits[hidden..]);\n        }\n");
                out.push_str("        if digits.is_empty() {\n            return \"****\".to_string();\n        }\n        let visible = if digits.len() > 4 { digits[digits.len() - 4..].to_string() } else { digits[digits.len() - 1..].to_string() };\n        let hidden = digits.len().saturating_sub(visible.len());\n        format!(\"{}{}\", \"*\".repeat(hidden), visible)\n");
            }
            "analytics_count" => {
                let event = self.value_call_or(block, "event", SocketType::Text);
                let _ = writeln!(out, "        let analytics_event = {event};");
                out.push_str("        let analytics_event = analytics_event.trim();\n        let analytics_event: String = if analytics_event.is_empty() { \"event\".to_string() } else { analytics_event.chars().take(80).collect() };\n");
                out.push_str("        self.tables.get(&format!(\"analytics:event:{}\" , analytics_event))\n            .and_then(|value| value.parse::<f64>().ok())\n            .unwrap_or(0.0)\n");
            }
            "analytics_dau" => {
                out.push_str("        let dau_prefix = format!(\"analytics:dau:{}:\", Self::analytics_day());\n        self.tables.keys().filter(|key| key.starts_with(&dau_prefix)).count() as f64\n");
            }
            "analytics_error_rate" => {
                out.push_str("        if self.updates_count == 0 {\n            0.0\n        } else {\n            ((self.errors_count as f64) * 10000.0 / (self.updates_count as f64)).round() / 100.0\n        }\n");
            }
            "db_get" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        self.database.get(&{key})");
            }
            "db_count" => {
                out.push_str("        self.database.count() as f64\n");
            }
            "db_sort" => {
                let direction = field_str(block, "direction");
                let _ = writeln!(
                    out,
                    "        self.database.sort({})",
                    rust_string(direction)
                );
            }
            "db_rank" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        self.database.rank(&{key}) as f64");
            }
            "text_equals" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "        ({first}) == ({second})");
            }
            "number_to_text" => {
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "        format!(\"{{}}\", {number})");
            }
            "game_coins" => {
                out.push_str("        self.database.coins(&self.current_user.id.to_string())\n");
            }
            "game_xp" => {
                out.push_str("        self.database.xp(&self.current_user.id.to_string())\n");
            }
            "game_level" => {
                out.push_str("        self.database.level(&self.current_user.id.to_string())\n");
            }
            "game_lives" => {
                out.push_str("        self.database.lives(&self.current_user.id.to_string())\n");
            }
            "shop_purchase_ok" => {
                out.push_str("        self.last_purchase_ok\n");
            }
            "shop_inventory_count" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let _ = writeln!(
                    out,
                    "        self.database.inventory_count(&self.current_user.id.to_string(), &{item})"
                );
            }
            "shop_sales_report" => {
                out.push_str("        self.database.sales_report()\n");
            }
            "shop_receipt" => {
                out.push_str(
                    "        self.database.last_receipt(&self.current_user.id.to_string())\n",
                );
            }
            "shop_payment_status" => {
                out.push_str("        self.database.last_payment_status(&self.current_user.id.to_string())\n");
            }
            "api_response" => {
                out.push_str("        self.api_response.clone()\n");
            }
            "api_ok" => {
                out.push_str("        self.api_ok\n");
            }
            "api_status" => {
                out.push_str("        self.api_status\n");
            }
            "api_error" => {
                out.push_str("        self.api_error.clone()\n");
            }
            "rss_latest" => {
                out.push_str("        self.rss_latest.clone()\n");
            }
            "json_get" => {
                let json = self.value_call_or(block, "json", SocketType::Text);
                let path = self.value_call_or(block, "path", SocketType::Text);
                let _ = writeln!(out, "        let json_text = {json};");
                let _ = writeln!(out, "        let json_path = {path};");
                out.push_str("        let mut value = match serde_json::from_str::<serde_json::Value>(&json_text) {\n            Ok(value) => value,\n            Err(_) => return String::new(),\n        };\n");
                out.push_str("        for part in json_path.split('.') {\n            if part.is_empty() {\n                continue;\n            }\n            value = match value {\n                serde_json::Value::Array(items) => part.parse::<usize>().ok().and_then(|index| items.get(index).cloned()).unwrap_or(serde_json::Value::Null),\n                serde_json::Value::Object(map) => map.get(part).cloned().unwrap_or(serde_json::Value::Null),\n                _ => serde_json::Value::Null,\n            };\n            if value.is_null() {\n                break;\n            }\n        }\n");
                out.push_str("        match value {\n            serde_json::Value::Null => String::new(),\n            serde_json::Value::String(text) => text,\n            other => other.to_string(),\n        }\n");
            }
            "json_make" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        let key = {key};");
                let _ = writeln!(out, "        let value = {value};");
                out.push_str("        let mut map = serde_json::Map::new();\n        map.insert(key, serde_json::Value::String(value));\n        serde_json::Value::Object(map).to_string()\n");
            }
            "sprite_touching" => {
                let first = rust_string(field_str(block, "first"));
                let second = rust_string(field_str(block, "second"));
                let _ = writeln!(out, "        let first = self.sprites.get({first});");
                let _ = writeln!(out, "        let second = self.sprites.get({second});");
                out.push_str("        match (first, second) {\n            (Some(a), Some(b)) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y,\n            _ => false,\n        }\n");
            }
            "sprite_position" => {
                let name = rust_string(field_str(block, "name"));
                let axis = if field_str(block, "axis") == "y" {
                    "y"
                } else {
                    "x"
                };
                let _ = writeln!(
                    out,
                    "        self.sprites.get({name}).map(|sprite| sprite.{axis}).unwrap_or(0.0)"
                );
            }
            "scene_score" => {
                out.push_str("        self.scene_score\n");
            }
            "mini_app_score" => {
                out.push_str("        self.mini_app_score\n");
            }
            _ => {
                out.push_str("        unreachable!(\"Unsupported block\")\n");
            }
        }
        out.push_str("    }\n\n");
    }

    fn statement_call(&self, block: &IrBlock, name: &str) -> String {
        if let Some(body_id) = block.statements.get(name) {
            if self.reachable.contains(body_id.as_str())
                && self.by_id.contains_key(body_id.as_str())
            {
                return format!("self.run_{}(transport).await", self.name(body_id));
            }
        }
        "Ok::<(), BotError>(())".to_string()
    }

    fn write_statement_body(&self, block: &IrBlock, name: &str, out: &mut String, indent: &str) {
        if let Some(body_id) = block.statements.get(name) {
            if self.reachable.contains(body_id.as_str())
                && self.by_id.contains_key(body_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}self.run_{}(transport).await?;",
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
            "    async fn run_{}(&mut self, transport: &dyn Transport) -> BotResult<()> {{",
            self.name(&block.id)
        );
        out.push_str("        let _ = transport;\n");
        match block.block_type.as_str() {
            "send_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                out.push_str(
                    "        transport.send_message(&text, &SendOptions::default()).await?;\n",
                );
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
                let _ = writeln!(out, "        let text = {text};");
                let _ = writeln!(out, "        let url = {url};");
                out.push_str("        if url.starts_with(\"https://\") && url.len() > 8 && url.len() <= 2048 && !url.chars().any(char::is_whitespace) {\n");
                let _ = writeln!(
                    out,
                    "            transport.send_mini_app(&text, &url, {}).await?;",
                    rust_string(button)
                );
                out.push_str("        }\n");
                self.tail(block, out, "        ");
            }
            "send_buttons" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                let labels: Vec<&str> = ["button1", "button2"]
                    .iter()
                    .map(|field| field_str(block, field).trim())
                    .filter(|label| !label.is_empty())
                    .collect();
                if labels.is_empty() {
                    out.push_str("        let buttons: Vec<Button> = Vec::new();\n");
                } else {
                    out.push_str("        let buttons: Vec<Button> = vec![\n");
                    for label in labels {
                        let escaped = rust_string(label);
                        let _ = writeln!(
                            out,
                            "            Button {{ text: {escaped}.to_string(), payload: {escaped}.to_string() }},"
                        );
                    }
                    out.push_str("        ];\n");
                }
                out.push_str(
                    "        let options = SendOptions { buttons, ..SendOptions::default() };\n",
                );
                out.push_str("        transport.send_message(&text, &options).await?;\n");
                self.tail(block, out, "        ");
            }
            "reply_to_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let message = {message};");
                let _ = writeln!(out, "        let text = {text};");
                out.push_str("        let options = SendOptions { reply_to: Some(message.id), ..SendOptions::default() };\n");
                out.push_str("        transport.send_message(&text, &options).await?;\n");
                self.tail(block, out, "        ");
            }
            "logic_if" => {
                let condition = self.value_call_or(block, "condition", SocketType::Boolean);
                let _ = writeln!(out, "        if {condition} {{");
                if let Some(body_id) = block.statements.get("do") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "            self.run_{}(transport).await?;",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("            // No blocks inside this If yet.\n");
                    }
                } else {
                    out.push_str("            // No blocks inside this If yet.\n");
                }
                out.push_str("        }\n");
                self.tail(block, out, "        ");
            }
            "try_catch" => {
                let try_call = self.statement_call(block, "try");
                let _ = writeln!(out, "        let try_result = {try_call};");
                out.push_str("        match try_result {\n            Ok(()) => {}\n            Err(error) => {\n                self.last_error = error.to_string();\n");
                if let Some(body_id) = block.statements.get("catch") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "                self.run_{}(transport).await?;",
                            self.name(body_id)
                        );
                    }
                }
                out.push_str("            }\n        }\n");
                self.tail(block, out, "        ");
            }
            "retry_backoff" => {
                let attempts = (field_number(block, "attempts").round() as i64).clamp(1, 5);
                let base_ms = field_number(block, "base_ms").clamp(0.0, 5000.0);
                let body_call = self.statement_call(block, "do");
                out.push_str("        let mut last_retry_error: Option<BotError> = None;\n");
                let needs_attempt = attempts > 1 && base_ms > 0.0;
                let loop_var = if needs_attempt { "attempt" } else { "_attempt" };
                let _ = writeln!(out, "        for {loop_var} in 0..{attempts}u32 {{");
                out.push_str("            self.last_error.clear();\n");
                let _ = writeln!(out, "            let retry_result = {body_call};");
                out.push_str("            match retry_result {\n                Ok(()) => {\n                    last_retry_error = None;\n                    break;\n                }\n                Err(error) => {\n                    last_retry_error = Some(error);\n");
                if needs_attempt {
                    let _ = writeln!(
                        out,
                        "                    if attempt + 1 < {attempts}u32 {{\n                        tokio::time::sleep(std::time::Duration::from_secs_f64({} * (2_f64.powi(attempt as i32)) / 1000.0)).await;\n                    }}",
                        rust_number(base_ms)
                    );
                }
                out.push_str("                }\n            }\n        }\n");
                out.push_str("        if let Some(error) = last_retry_error {\n            self.last_error = error.to_string();\n            return Err(error);\n        }\n");
                self.tail(block, out, "        ");
            }
            "fallback_reply" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("        if !self.last_error.is_empty() {\n");
                let _ = writeln!(out, "            let fallback_text = {text};");
                out.push_str("            transport.send_message(&fallback_text, &SendOptions::default()).await?;\n            self.last_error.clear();\n        }\n");
                self.tail(block, out, "        ");
            }
            "dead_letter" => {
                let payload = self.value_call_or(block, "payload", SocketType::Text);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "        let dead_payload = {payload};");
                let _ = writeln!(out, "        let dead_reason = {reason};");
                out.push_str("        let dead_count = self.tables.keys().filter(|key| key.starts_with(\"dead_letter:\")).count();\n        self.tables.insert(format!(\"dead_letter:{}\", dead_count + 1), format!(\"{}|{}\", dead_payload, dead_reason));\n");
                self.tail(block, out, "        ");
            }
            "delay_ms" => {
                let ms = field_number(block, "ms").clamp(0.0, 60000.0);
                let _ = writeln!(
                    out,
                    "        tokio::time::sleep(std::time::Duration::from_secs_f64({:.3})).await;",
                    ms / 1000.0
                );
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
                let _ = writeln!(out, "        let reminder_text = {text};");
                out.push_str("        let reminder_count = self.tables.keys().filter(|key| key.starts_with(\"reminder:\")).count();\n");
                out.push_str("        let reminder_now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis() as i64;\n");
                let _ = writeln!(
                    out,
                    "        let reminder_due = reminder_now + {delay_ms}i64;"
                );
                out.push_str("        self.tables.insert(format!(\"reminder:{}\", reminder_count + 1), format!(\"{}|{}\", reminder_due, reminder_text));\n");
                self.tail(block, out, "        ");
            }
            "webapp_data_save" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        let webapp_key = {key};");
                let _ = writeln!(out, "        let webapp_value = {value};");
                out.push_str("        self.tables.insert(webapp_key, webapp_value);\n");
                self.tail(block, out, "        ");
            }
            "schedule_job" => {
                let payload = self.value_call_or(block, "payload", SocketType::Text);
                let delay_ms = field_number(block, "delay_ms").clamp(0.0, 3600000.0);
                let _ = writeln!(out, "        let job_payload = {payload};");
                out.push_str("        let job_count = self.tables.keys().filter(|key| key.starts_with(\"job:\")).count();\n");
                out.push_str("        let job_now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis() as i64;\n");
                let _ = writeln!(
                    out,
                    "        let job_due = job_now + {}i64;",
                    (delay_ms.round() as i64)
                );
                out.push_str("        self.tables.insert(format!(\"job:{}\", job_count + 1), format!(\"{}|{}\", job_due, job_payload));\n");
                self.tail(block, out, "        ");
            }
            "rate_limit" => {
                let key = field_str(block, "key").trim();
                let key = if key.is_empty() { "default" } else { key };
                let limit = (field_number(block, "limit").round() as i64).max(1);
                let window_ms = field_number(block, "window_ms").clamp(0.0, 600000.0);
                let _ = writeln!(
                    out,
                    "        let rate_key = {};",
                    rust_string(&format!("rate:{key}"))
                );
                out.push_str("        let rate_now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis() as f64;\n");
                out.push_str("        let rate_raw = self.tables.get(rate_key).cloned().unwrap_or_default();\n        let mut rate_count = 0i64;\n        let mut rate_since = rate_now;\n        if let Some((count_raw, since_raw)) = rate_raw.split_once(':') {\n            if let (Ok(count), Ok(since)) = (count_raw.parse::<i64>(), since_raw.parse::<f64>()) {\n                rate_count = count;\n                rate_since = since;\n            }\n        }\n");
                let _ = writeln!(
                    out,
                    "        if rate_now - rate_since >= {:.3} {{",
                    window_ms
                );
                out.push_str(
                    "            rate_count = 0;\n            rate_since = rate_now;\n        }\n",
                );
                let _ = writeln!(out, "        if rate_count < {limit} {{");
                out.push_str("            self.tables.insert(rate_key.to_string(), format!(\"{}:{:.3}\", rate_count + 1, rate_since));\n");
                self.write_statement_body(block, "do", out, "            ");
                out.push_str("        }\n");
                self.tail(block, out, "        ");
            }
            "debounce" => {
                let key = field_str(block, "key").trim();
                let key = if key.is_empty() { "default" } else { key };
                let window_ms = field_number(block, "window_ms").clamp(0.0, 600000.0);
                let _ = writeln!(
                    out,
                    "        let debounce_key = {};",
                    rust_string(&format!("debounce:{key}"))
                );
                out.push_str("        let debounce_now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis() as f64;\n");
                out.push_str("        let debounce_last = self.tables.get(debounce_key).and_then(|value| value.parse::<f64>().ok());\n");
                let _ = writeln!(out, "        if debounce_last.map(|last| debounce_now - last >= {:.3}).unwrap_or(true) {{", window_ms);
                out.push_str("            self.tables.insert(debounce_key.to_string(), format!(\"{:.3}\", debounce_now));\n");
                self.write_statement_body(block, "do", out, "            ");
                out.push_str("        }\n");
                self.tail(block, out, "        ");
            }
            "per_user_lock" => {
                let name = field_str(block, "name").trim();
                let name = if name.is_empty() { "default" } else { name };
                let _ = writeln!(
                    out,
                    "        let lock_key = {};",
                    rust_string(&format!("lock:{name}:"))
                        + ".to_string() + &self.current_user.id.to_string()"
                );
                let lock_call = self.statement_call(block, "do");
                out.push_str("        if !self.tables.contains_key(&lock_key) {\n            self.tables.insert(lock_key.clone(), \"1\".to_string());\n");
                let _ = writeln!(out, "            let lock_result = {lock_call};");
                out.push_str("            self.tables.remove(&lock_key);\n            lock_result?;\n        }\n");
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
                let _ = writeln!(out, "        if !({condition}) {{");
                let _ = writeln!(
                    out,
                    "            let assert_message = {}.to_string();",
                    rust_string(&message)
                );
                out.push_str("            self.last_error = assert_message.clone();\n            return Err(BotError::Config(assert_message));\n        }\n");
                self.tail(block, out, "        ");
            }
            "analytics_track" => {
                let event = self.value_call_or(block, "event", SocketType::Text);
                let _ = writeln!(out, "        let analytics_event = {event};");
                out.push_str("        let analytics_event = analytics_event.trim();\n        let analytics_event = if analytics_event.is_empty() { \"event\".to_string() } else { analytics_event.chars().take(80).collect::<String>() };\n        let analytics_key = format!(\"analytics:event:{analytics_event}\");\n        let analytics_count = self.tables.get(&analytics_key).and_then(|value| value.parse::<f64>().ok()).unwrap_or(0.0).trunc() as i64 + 1;\n        self.tables.insert(analytics_key, analytics_count.to_string());\n        let dau_key = format!(\"analytics:dau:{}:{}\", Self::analytics_day(), Self::analytics_hash(&self.current_user.id.to_string()));\n        self.tables.insert(dau_key, \"1\".to_string());\n");
                self.tail(block, out, "        ");
            }
            "analytics_funnel" => {
                let step = self.value_call_or(block, "step", SocketType::Text);
                let order = (field_number(block, "order").round() as i64).clamp(1, 50);
                let _ = writeln!(out, "        let funnel_step = {step};");
                out.push_str("        let funnel_step = funnel_step.trim();\n        let funnel_step = if funnel_step.is_empty() { \"step\".to_string() } else { funnel_step.chars().take(80).collect::<String>() };\n");
                let _ = writeln!(out, "        let funnel_key = format!(\"analytics:funnel:{order:02}:{{funnel_step}}\");");
                out.push_str("        let funnel_count = self.tables.get(&funnel_key).and_then(|value| value.parse::<f64>().ok()).unwrap_or(0.0).trunc() as i64 + 1;\n        self.tables.insert(funnel_key, funnel_count.to_string());\n");
                self.tail(block, out, "        ");
            }
            "number_set" => {
                let value = self.value_call_or(block, "value", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.variables.insert({}.to_string(), {value});",
                    rust_string(field_str(block, "name"))
                );
                self.tail(block, out, "        ");
            }
            "table_save" => {
                let row = self.value_call_or(block, "row", SocketType::Table);
                let _ = writeln!(out, "        let row = {row};");
                out.push_str("        self.tables.insert(row.key, row.value);\n");
                self.tail(block, out, "        ");
            }
            "send_media" => {
                let kind = field_str(block, "kind");
                let url = self.value_call_or(block, "url", SocketType::Text);
                let caption = self.value_call_or(block, "caption", SocketType::Text);
                let _ = writeln!(out, "        let url = {url};");
                let _ = writeln!(out, "        let caption = {caption};");
                let _ = writeln!(
                    out,
                    "        transport.send_media({}, &url, &caption).await?;",
                    rust_string(kind)
                );
                self.tail(block, out, "        ");
            }
            "send_reply_keyboard" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                let labels: Vec<&str> = ["button1", "button2", "button3"]
                    .iter()
                    .map(|field| field_str(block, field).trim())
                    .filter(|label| !label.is_empty())
                    .collect();
                if labels.is_empty() {
                    out.push_str("        let buttons: Vec<String> = Vec::new();\n");
                } else {
                    out.push_str("        let buttons: Vec<String> = vec![\n");
                    for label in labels {
                        let _ = writeln!(out, "            {}.to_string(),", rust_string(label));
                    }
                    out.push_str("        ];\n");
                }
                out.push_str("        transport.send_keyboard(&text, buttons).await?;\n");
                self.tail(block, out, "        ");
            }
            "edit_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let message = {message};");
                let _ = writeln!(out, "        let text = {text};");
                out.push_str("        transport.edit_message(&message.id, &text).await?;\n");
                self.tail(block, out, "        ");
            }
            "delete_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        let message = {message};");
                out.push_str("        transport.delete_message(&message.id).await?;\n");
                self.tail(block, out, "        ");
            }
            "pin_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        let message = {message};");
                out.push_str("        transport.pin_message(&message.id).await?;\n");
                self.tail(block, out, "        ");
            }
            "send_channel_post" => {
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let channel = {channel};");
                let _ = writeln!(out, "        let text = {text};");
                out.push_str("        transport.send_to_channel(&channel, &text).await?;\n");
                self.tail(block, out, "        ");
            }
            "subscribe_user" => {
                out.push_str("        self.tables.insert(format!(\"subscriber:{}\" , self.current_user.id), self.current_user.name.clone());\n");
                self.tail(block, out, "        ");
            }
            "broadcast_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                out.push_str("        let recipients: Vec<String> = self\n");
                out.push_str("            .tables\n");
                out.push_str("            .keys()\n");
                out.push_str("            .filter(|key| key.starts_with(\"subscriber:\"))\n");
                out.push_str("            .cloned()\n");
                out.push_str("            .collect();\n");
                out.push_str("        for key in recipients {\n");
                out.push_str("            let chat_id = key.trim_start_matches(\"subscriber:\").to_string();\n");
                out.push_str("            transport.send_to_channel(&chat_id, &text).await?;\n");
                out.push_str("        }\n");
                self.tail(block, out, "        ");
            }
            "queue_post" => {
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let channel = {channel};");
                let _ = writeln!(out, "        let text = {text};");
                out.push_str("        let mut queue_index = 1u64;\n");
                out.push_str(
                    "        while self.tables.contains_key(&format!(\"queue:{queue_index}\")) {\n",
                );
                out.push_str("            queue_index += 1;\n");
                out.push_str("        }\n");
                out.push_str("        self.tables.insert(format!(\"queue:{queue_index}\"), format!(\"{channel}\\n{text}\"));\n");
                self.tail(block, out, "        ");
            }
            "approve_post" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        let key = {key};");
                out.push_str("        if let Some(post_value) = self.tables.remove(&key) {\n");
                out.push_str(
                    "            let (channel, text) = match post_value.split_once('\\n') {\n",
                );
                out.push_str("                Some((channel, text)) => (channel.to_string(), text.to_string()),\n");
                out.push_str("                None => (post_value, String::new()),\n");
                out.push_str("            };\n");
                out.push_str("            transport.send_to_channel(&channel, &text).await?;\n");
                out.push_str("        }\n");
                self.tail(block, out, "        ");
            }
            "schedule_post" => {
                let when = field_str(block, "when");
                let channel = self.value_call_or(block, "channel", SocketType::Text);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let channel = {channel};");
                let _ = writeln!(out, "        let text = {text};");
                let _ = writeln!(
                    out,
                    "        self.tables.insert({}.to_string(), format!(\"{{channel}}\\n{{text}}\"));",
                    rust_string(&format!("schedule:{when}"))
                );
                self.tail(block, out, "        ");
            }
            "warn_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "        let user = {user};");
                let _ = writeln!(out, "        let reason = {reason};");
                out.push_str("        transport.warn_user(&user, &reason).await?;\n");
                self.tail(block, out, "        ");
            }
            "mute_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let minutes = self.value_call_or(block, "minutes", SocketType::Number);
                let _ = writeln!(out, "        let user = {user};");
                let _ = writeln!(out, "        let minutes = {minutes};");
                out.push_str("        transport.mute_user(&user, minutes).await?;\n");
                self.tail(block, out, "        ");
            }
            "ban_user" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let reason = self.value_call_or(block, "reason", SocketType::Text);
                let _ = writeln!(out, "        let user = {user};");
                let _ = writeln!(out, "        let reason = {reason};");
                out.push_str("        transport.ban_user(&user, &reason).await?;\n");
                self.tail(block, out, "        ");
            }
            "set_role" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let role = field_str(block, "role");
                let _ = writeln!(out, "        let user = {user};");
                let _ = writeln!(
                    out,
                    "        transport.set_role(&user, {}).await?;",
                    rust_string(role)
                );
                self.tail(block, out, "        ");
            }
            "db_set" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "        let key = {key};");
                let _ = writeln!(out, "        let value = {value};");
                let _ = writeln!(out, "        self.database.set(&key, &value, {number})?;");
                self.tail(block, out, "        ");
            }
            "db_update" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let number = self.value_call_or(block, "number", SocketType::Number);
                let _ = writeln!(out, "        let key = {key};");
                let _ = writeln!(out, "        let value = {value};");
                let _ = writeln!(
                    out,
                    "        self.database.update(&key, &value, {number})?;"
                );
                self.tail(block, out, "        ");
            }
            "db_delete" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let _ = writeln!(out, "        self.database.delete(&{key})?;");
                self.tail(block, out, "        ");
            }
            "db_clear" => {
                out.push_str("        self.database.clear()?;\n");
                self.tail(block, out, "        ");
            }
            "game_set_lives" => {
                let lives = self.value_call_or(block, "lives", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.database.set_lives(&self.current_user.id.to_string(), {lives})?;"
                );
                self.tail(block, out, "        ");
            }
            "game_add_xp" => {
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.database.add_xp(&self.current_user.id.to_string(), {amount})?;"
                );
                self.tail(block, out, "        ");
            }
            "game_reward_once" => {
                let claim = field_str(block, "claim");
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.database.reward_once(&self.current_user.id.to_string(), {}, {amount})?;",
                    rust_string(claim)
                );
                self.tail(block, out, "        ");
            }
            "game_daily_reward" => {
                let amount = self.value_call_or(block, "amount", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.database.daily_reward(&self.current_user.id.to_string(), {amount})?;"
                );
                self.tail(block, out, "        ");
            }
            "shop_buy" => {
                let item = field_str(block, "item");
                let price = self.value_call_or(block, "price", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.last_purchase_ok = self.database.buy(&self.current_user.id.to_string(), {}, {price})?;",
                    rust_string(item)
                );
                self.tail(block, out, "        ");
            }
            "shop_inventory_add" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let quantity = self.value_call_or(block, "quantity", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.database.inventory_add(&self.current_user.id.to_string(), &{item}, {quantity})?;"
                );
                self.tail(block, out, "        ");
            }
            "shop_inventory_remove" => {
                let item = self.value_call_or(block, "item", SocketType::Text);
                let quantity = self.value_call_or(block, "quantity", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.database.inventory_remove(&self.current_user.id.to_string(), &{item}, {quantity})?;"
                );
                self.tail(block, out, "        ");
            }
            "shop_set_payment_status" => {
                let status = field_str(block, "status");
                let _ = writeln!(
                    out,
                    "        self.database.set_payment_status(&self.current_user.id.to_string(), {})?;",
                    rust_string(status)
                );
                self.tail(block, out, "        ");
            }
            "http_get" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let _ = writeln!(out, "        let url = {url};");
                out.push_str("        self.api_call(\"GET\", &url, \"\", \"\", \"none\").await;\n");
                self.tail(block, out, "        ");
            }
            "http_post" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(out, "        let url = {url};");
                let _ = writeln!(out, "        let body = {body};");
                out.push_str(
                    "        self.api_call(\"POST\", &url, &body, \"\", \"none\").await;\n",
                );
                self.tail(block, out, "        ");
            }
            "http_request_advanced" => {
                let method = field_str(block, "method");
                let headers = field_str(block, "headers");
                let auth_env = field_str(block, "auth_env");
                let url = self.value_call_or(block, "url", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(out, "        let url = {url};");
                let _ = writeln!(out, "        let body = {body};");
                let _ = writeln!(
                    out,
                    "        self.api_call({}, &url, &body, {}, {}).await;",
                    rust_string(method),
                    rust_string(headers),
                    rust_string(auth_env)
                );
                self.tail(block, out, "        ");
            }
            "ai_chat" => {
                let model = field_str(block, "model");
                let prompt = self.value_call_or(block, "prompt", SocketType::Text);
                let _ = writeln!(out, "        let prompt = {prompt};");
                let _ = writeln!(
                    out,
                    "        let _ = self.ai_call(\"chat\", &prompt, {}, \"\").await;",
                    rust_string(model)
                );
                self.tail(block, out, "        ");
            }
            "ai_summarize" => {
                let model = field_str(block, "model");
                let max_words = rust_number(field_number(block, "max_words"));
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                let _ = writeln!(
                    out,
                    "        let _ = self.ai_call(\"summarize\", &text, {}, {}).await;",
                    rust_string(model),
                    rust_string(&max_words)
                );
                self.tail(block, out, "        ");
            }
            "ai_translate" => {
                let model = field_str(block, "model");
                let language = field_str(block, "language");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                let _ = writeln!(
                    out,
                    "        let _ = self.ai_call(\"translate\", &text, {}, {}).await;",
                    rust_string(model),
                    rust_string(language)
                );
                self.tail(block, out, "        ");
            }
            "ai_classify" => {
                let model = field_str(block, "model");
                let labels = field_str(block, "labels");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                let _ = writeln!(
                    out,
                    "        let _ = self.ai_call(\"classify\", &text, {}, {}).await;",
                    rust_string(model),
                    rust_string(labels)
                );
                self.tail(block, out, "        ");
            }
            "ai_rag_answer" => {
                let model = field_str(block, "model");
                let max_chunks = rust_number(field_number(block, "max_chunks"));
                let question = self.value_call_or(block, "question", SocketType::Text);
                let _ = writeln!(out, "        let question = {question};");
                let _ = writeln!(
                    out,
                    "        let _ = self.ai_rag_answer(&question, {}, {}).await;",
                    rust_string(&max_chunks),
                    rust_string(model)
                );
                self.tail(block, out, "        ");
            }
            "ai_moderate" => {
                let words = field_str(block, "blocked_words");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                let _ = writeln!(
                    out,
                    "        self.ai_moderate(&text, {}).await;",
                    rust_string(words)
                );
                self.tail(block, out, "        ");
            }
            "ai_intent" => {
                let intents = field_str(block, "intents");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                let _ = writeln!(
                    out,
                    "        self.ai_intent(&text, {}).await;",
                    rust_string(intents)
                );
                self.tail(block, out, "        ");
            }
            "memory_save" => {
                let key = field_str(block, "key");
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        let value = {value};");
                let _ = writeln!(
                    out,
                    "        self.memory_save({}, &value);",
                    rust_string(key)
                );
                self.tail(block, out, "        ");
            }
            "rss_fetch" => {
                let url = self.value_call_or(block, "url", SocketType::Text);
                let _ = writeln!(out, "        let url = {url};");
                out.push_str("        self.rss_fetch(&url).await;\n");
                self.tail(block, out, "        ");
            }
            "send_email" => {
                let to = self.value_call_or(block, "to", SocketType::Text);
                let subject = self.value_call_or(block, "subject", SocketType::Text);
                let body = self.value_call_or(block, "body", SocketType::Text);
                let _ = writeln!(out, "        let to = {to};");
                let _ = writeln!(out, "        let subject = {subject};");
                let _ = writeln!(out, "        let body = {body};");
                out.push_str("        self.send_email(&to, &subject, &body).await;\n");
                self.tail(block, out, "        ");
            }
            "discord_webhook" => {
                let env_name = field_str(block, "webhook_env");
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let discord_text = {text};");
                let _ = writeln!(
                    out,
                    "        let discord_url = std::env::var({}).unwrap_or_default().trim().to_string();",
                    rust_string(env_name)
                );
                out.push_str(
                    "        if discord_url.is_empty() || discord_url.contains(\"replace-me\") {\n",
                );
                let _ = writeln!(
                    out,
                    "            self.set_external_result(false, 0.0, String::new(), {}.to_string());",
                    rust_string(&format!(
                        "Discord webhook is not configured. Add {env_name} to .env."
                    ))
                );
                out.push_str("        } else {\n            let payload = serde_json::json!({\"content\": discord_text}).to_string();\n            self.api_call(\"POST\", &discord_url, &payload, \"Accept: application/json\", \"none\").await;\n        }\n");
                self.tail(block, out, "        ");
            }
            "discord_embed" => {
                let env_name = field_str(block, "webhook_env");
                let title = self.value_call_or(block, "title", SocketType::Text);
                let description = self.value_call_or(block, "description", SocketType::Text);
                let _ = writeln!(out, "        let discord_title = {title};");
                let _ = writeln!(out, "        let discord_description = {description};");
                let _ = writeln!(
                    out,
                    "        let discord_url = std::env::var({}).unwrap_or_default().trim().to_string();",
                    rust_string(env_name)
                );
                out.push_str(
                    "        if discord_url.is_empty() || discord_url.contains(\"replace-me\") {\n",
                );
                let _ = writeln!(
                    out,
                    "            self.set_external_result(false, 0.0, String::new(), {}.to_string());",
                    rust_string(&format!(
                        "Discord webhook is not configured. Add {env_name} to .env."
                    ))
                );
                out.push_str("        } else {\n            let payload = serde_json::json!({\"embeds\": [{\"title\": discord_title, \"description\": discord_description}]}).to_string();\n            self.api_call(\"POST\", &discord_url, &payload, \"Accept: application/json\", \"none\").await;\n        }\n");
                self.tail(block, out, "        ");
            }
            "scene_set_background" => {
                let color = field_str(block, "color");
                let _ = writeln!(
                    out,
                    "        self.scene_background = {}.to_string();",
                    rust_string(color)
                );
                self.tail(block, out, "        ");
            }
            "sprite_create" => {
                let name = field_str(block, "name");
                let width = rust_number(field_number(block, "width"));
                let height = rust_number(field_number(block, "height"));
                let x = self.value_call_or(block, "x", SocketType::Number);
                let y = self.value_call_or(block, "y", SocketType::Number);
                let _ = writeln!(out, "        let sprite_x = {x};");
                let _ = writeln!(out, "        let sprite_y = {y};");
                let _ = writeln!(
                    out,
                    "        self.sprites.insert({}.to_string(), Sprite {{ x: sprite_x, y: sprite_y, width: {width}, height: {height} }});",
                    rust_string(name)
                );
                self.tail(block, out, "        ");
            }
            "sprite_move" => {
                let name = field_str(block, "name");
                let dx = self.value_call_or(block, "dx", SocketType::Number);
                let dy = self.value_call_or(block, "dy", SocketType::Number);
                let _ = writeln!(out, "        let sprite_dx = {dx};");
                let _ = writeln!(out, "        let sprite_dy = {dy};");
                let _ = writeln!(
                    out,
                    "        let sprite = self.sprites.entry({}.to_string()).or_insert_with(|| Sprite {{ x: 0.0, y: 0.0, width: 16.0, height: 16.0 }});",
                    rust_string(name)
                );
                out.push_str("        sprite.x += sprite_dx;\n        sprite.y += sprite_dy;\n");
                self.tail(block, out, "        ");
            }
            "scene_add_score" => {
                let points = self.value_call_or(block, "points", SocketType::Number);
                let _ = writeln!(out, "        self.scene_score += {points};");
                self.tail(block, out, "        ");
            }
            _ => {
                self.tail(block, out, "        ");
                if block.next.is_none() {
                    out.push_str("        // Nothing to run for this block.\n");
                }
            }
        }
        out.push_str("        Ok(())\n");
        out.push_str("    }\n\n");
    }

    #[allow(clippy::redundant_locals)]
    fn main_code(&self) -> String {
        let crate_name = &self.package;
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "teloxide adapter: environment settings, polling or webhook, retries and logging.",
                "آداپتور teloxide: تنظیمات محیطی، پولینگ یا وب‌هوک، تلاش دوباره و لاگ."
            )
        );
        out.push_str(
            r##"use std::env;
"##,
        );
        out.push_str("use std::net::SocketAddr;\n");
        out.push_str(
            r##"use std::sync::Arc;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{Html, IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use log::info;
use teloxide::prelude::*;
use teloxide::types::{
    CallbackQuery, ChatId, ChatPermissions, InlineKeyboardButton, InlineKeyboardMarkup,
    InputFile, KeyboardButton, KeyboardMarkup, MessageId, MessageReactionUpdated, PollAnswer,
    ReactionType, Recipient, UserId, WebAppInfo,
};
"##,
        );
        out.push_str(
            "use teloxide::update_listeners;\nuse teloxide::update_listeners::webhooks;\n",
        );
        out.push_str("use tokio::io::{AsyncReadExt, AsyncWriteExt};\nuse tokio::sync::Mutex;\n\n");
        let _ = writeln!(
            out,
            "use {crate_name}::{{resolve_transport, BotError, BotResult, Logic, SendOptions, Transport, User}};"
        );
        out.push_str(
            r##"

struct AppState {
    logic: Mutex<Logic>,
    min_interval: Duration,
    seen_updates: Mutex<Vec<(String, Instant)>>,
}

const SEEN_UPDATE_LIMIT: usize = 4096;
const UPDATE_TTL: Duration = Duration::from_secs(86_400);

async fn is_duplicate_update(state: &AppState, key: &str) -> bool {
    if key.is_empty() {
        return false;
    }
    let mut seen = state.seen_updates.lock().await;
    let now = Instant::now();
    if seen
        .iter()
        .any(|(existing, at)| existing == key && now.duration_since(*at) < UPDATE_TTL)
    {
        return true;
    }
    seen.retain(|(_, at)| now.duration_since(*at) < UPDATE_TTL);
    seen.retain(|(existing, _)| existing != key);
    seen.push((key.to_string(), now));
    if seen.len() > SEEN_UPDATE_LIMIT {
        let overflow = seen.len() - SEEN_UPDATE_LIMIT;
        seen.drain(0..overflow);
    }
    false
}

fn recipient_from_text(chat_id: &str) -> Recipient {
    let trimmed = chat_id.trim();
    match trimmed.parse::<i64>() {
        Ok(id) => Recipient::Id(ChatId(id)),
        Err(_) => Recipient::ChannelUsername(trimmed.to_string()),
    }
}

__RUST_OPS_CODE__

__RUST_QUEUE_CODE__

struct TelegramTransport {
    bot: Bot,
    chat_id: ChatId,
    min_interval: Duration,
    incoming_message_id: Option<i32>,
    last_sent: Mutex<Option<Instant>>,
}

impl TelegramTransport {
    fn new(
        bot: Bot,
        chat_id: ChatId,
        min_interval: Duration,
        incoming_message_id: Option<i32>,
    ) -> Self {
        Self {
            bot,
            chat_id,
            min_interval,
            incoming_message_id,
            last_sent: Mutex::new(None),
        }
    }

    fn resolve_message_id(&self, message_id: &str) -> MessageId {
        match message_id.parse::<i32>() {
            Ok(value) => MessageId(value),
            Err(_) => MessageId(self.incoming_message_id.unwrap_or(0)),
        }
    }

    async fn execute_request<T, F, Fut>(&self, mut make: F) -> BotResult<T>
    where
        F: FnMut() -> Fut,
        Fut: std::future::IntoFuture<Output = Result<T, teloxide::RequestError>>,
    {
        for attempt in 0..3 {
            let last = *self.last_sent.lock().await;
            if let Some(last) = last {
                let elapsed = last.elapsed();
                if elapsed < self.min_interval {
                    tokio::time::sleep(self.min_interval - elapsed).await;
                }
            }
            match make().await {
                Ok(value) => {
                    *self.last_sent.lock().await = Some(Instant::now());
                    return Ok(value);
                }
                Err(teloxide::RequestError::RetryAfter(seconds)) if attempt < 2 => {
                    let wait = u64::from(seconds.seconds().min(30));
                    tokio::time::sleep(Duration::from_secs(wait)).await;
                }
                Err(error) => return Err(error.into()),
            }
        }
        unreachable!("request retry loop always returns")
    }
}

#[async_trait]
impl Transport for TelegramTransport {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {
        let keyboard = if options.buttons.is_empty() {
            None
        } else {
            Some(InlineKeyboardMarkup::new(vec![options
                .buttons
                .iter()
                .map(|button| {
                    InlineKeyboardButton::callback(button.text.clone(), button.payload.clone())
                })
                .collect::<Vec<_>>()]))
        };
        self.execute_request(|| {
            let mut request = self.bot.send_message(self.chat_id, text);
            if let Some(markup) = &keyboard {
                request = request.reply_markup(markup.clone());
            }
            request
        })
        .await
        .map(|_| ())
    }

    async fn send_mini_app(&self, text: &str, url: &str, button: &str) -> BotResult<()> {
        let valid_shape = url.starts_with("https://")
            && url.len() > 8
            && url.len() <= 2048
            && !url.chars().any(char::is_whitespace);
        let parsed = match url::Url::parse(url) {
            Ok(parsed) if valid_shape && parsed.scheme() == "https" => parsed,
            _ => {
                log::warn!("Mini app URL must be a public HTTPS address; message skipped.");
                return Ok(());
            }
        };
        let markup = InlineKeyboardMarkup::new(vec![vec![InlineKeyboardButton::web_app(
            button.to_string(),
            WebAppInfo { url: parsed },
        )]]);
        self.execute_request(|| {
            self.bot
                .send_message(self.chat_id, text)
                .reply_markup(markup.clone())
        })
        .await
        .map(|_| ())
    }

    async fn send_media(&self, kind: &str, url: &str, caption: &str) -> BotResult<()> {
        let parsed = url::Url::parse(url)
            .map_err(|error| BotError::Config(format!("Invalid media URL: {error}")))?;
        let input = InputFile::url(parsed);
        match kind {
            "video" => {
                self.execute_request(|| {
                    self.bot
                        .send_video(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
            "document" => {
                self.execute_request(|| {
                    self.bot
                        .send_document(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
            _ => {
                self.execute_request(|| {
                    self.bot
                        .send_photo(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
        }
    }

    async fn send_keyboard(&self, text: &str, buttons: Vec<String>) -> BotResult<()> {
        let keyboard: Vec<Vec<KeyboardButton>> = buttons
            .iter()
            .map(|label| vec![KeyboardButton::new(label.clone())])
            .collect();
        let mut markup = KeyboardMarkup::new(keyboard);
        markup.resize_keyboard = true;
        self.execute_request(|| {
            self.bot
                .send_message(self.chat_id, text)
                .reply_markup(markup.clone())
        })
        .await
        .map(|_| ())
    }

    async fn edit_message(&self, message_id: &str, text: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| {
            self.bot
                .edit_message_text(self.chat_id, target, text)
        })
        .await
        .map(|_| ())
    }

    async fn delete_message(&self, message_id: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| self.bot.delete_message(self.chat_id, target))
            .await
            .map(|_| ())
    }

    async fn pin_message(&self, message_id: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| self.bot.pin_chat_message(self.chat_id, target))
            .await
            .map(|_| ())
    }

    async fn send_to_channel(&self, chat_id: &str, text: &str) -> BotResult<()> {
        let target = recipient_from_text(chat_id);
        self.execute_request(|| self.bot.send_message(target.clone(), text))
            .await
            .map(|_| ())
    }

    async fn warn_user(&self, user: &User, reason: &str) -> BotResult<()> {
        let text = format!("Warning for {}: {}", user.name, reason);
        self.execute_request(|| self.bot.send_message(self.chat_id, text.clone()))
            .await
            .map(|_| ())
    }

    async fn mute_user(&self, user: &User, minutes: f64) -> BotResult<()> {
        self.execute_request(|| {
            let until = chrono::Utc::now()
                + chrono::Duration::minutes(minutes.max(1.0).trunc() as i64);
            self.bot
                .restrict_chat_member(
                    self.chat_id,
                    UserId(user.id as u64),
                    ChatPermissions::empty(),
                )
                .until_date(until)
        })
        .await
        .map(|_| ())
    }

    async fn ban_user(&self, user: &User, reason: &str) -> BotResult<()> {
        log::info!("Banning {}: {}", user.name, reason);
        self.execute_request(|| {
            self.bot
                .ban_chat_member(self.chat_id, UserId(user.id as u64))
        })
        .await
        .map(|_| ())
    }

    async fn set_role(&self, user: &User, role: &str) -> BotResult<()> {
        if role == "admin" {
            self.execute_request(|| {
                self.bot
                    .promote_chat_member(self.chat_id, UserId(user.id as u64))
            })
            .await
            .map(|_| ())
        } else {
            log::info!("Role for {} set to {}", user.name, role);
            Ok(())
        }
    }
}

fn load_env_file() {
    let Ok(content) = std::fs::read_to_string(".env") else {
        return;
    };
    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        let key = key.trim();
        let value = value.trim().trim_matches('"').trim_matches('\'');
        if !key.is_empty() && env::var_os(key).is_none() {
            env::set_var(key, value);
        }
    }
}

fn require_env(name: &str, placeholder: &str, message: &str) -> BotResult<String> {
    let value = env::var(name).unwrap_or_default().trim().to_string();
    if value.is_empty() || value == placeholder {
        return Err(BotError::Config(message.to_string()));
    }
    Ok(value)
}

fn build_user(from: &teloxide::types::User) -> User {
    User {
        id: from.id.0 as i64,
        name: from.full_name(),
        username: from.username.clone().unwrap_or_default(),
        is_admin: false,
    }
}

async fn handle_message(bot: Bot, message: Message, state: Arc<AppState>) -> BotResult<()> {
    let Some(from) = message.from.as_ref() else {
        return Ok(());
    };
    let mut trigger: Option<String> = None;
    let mut sender = from;
    let mut mini_app_data: Option<String> = None;
    if let Some(web_app) = message.web_app_data() {
        trigger = Some("[mini_app]".to_string());
        mini_app_data = Some(web_app.data.clone());
    } else if message.photo().is_some_and(|photos| !photos.is_empty()) {
        trigger = Some("[photo]".to_string());
    } else if message.document().is_some() {
        trigger = Some("[file]".to_string());
    } else if let Some(members) = message.new_chat_members() {
        if let Some(first) = members.first() {
            trigger = Some("[join]".to_string());
            sender = first;
        }
    } else if let Some(text) = message.text() {
        trigger = Some(text.to_string());
    }
    let Some(trigger) = trigger else {
        return Ok(());
    };
    let update_key = format!("message:{}:{}", message.chat.id.0, message.id.0);
    if is_duplicate_update(&state, &update_key).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "message"}));
        return Ok(());
    }
    let user = build_user(sender);
    let event = serde_json::json!({
        "key": format!("message:{}:{}", message.chat.id.0, message.id.0),
        "text": trigger,
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": false,
        "miniAppData": mini_app_data,
        "chatId": message.chat.id.0,
        "messageId": message.id.0,
    });
    dispatch_event(state, bot, event).await
}

async fn handle_callback(bot: Bot, query: CallbackQuery, state: Arc<AppState>) -> BotResult<()> {
    let Some(data) = query.data.clone() else {
        return Ok(());
    };
    let Some(message) = query.message.as_ref() else {
        return Ok(());
    };
    let chat_id = message.chat().id;
    let incoming_id = message.id().0;
    let user = build_user(&query.from);
    let query_id = query.id.clone();
    bot.answer_callback_query(query_id.clone()).await?;
    if is_duplicate_update(&state, &format!("callback:{}", query_id.0)).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "callback"}));
        return Ok(());
    }
    let event = serde_json::json!({
        "key": format!("callback:{}", query_id.0),
        "text": data,
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": true,
        "chatId": chat_id.0,
        "messageId": incoming_id,
    });
    dispatch_event(state, bot, event).await
}

async fn handle_reaction(
    bot: Bot,
    reaction: MessageReactionUpdated,
    state: Arc<AppState>,
) -> BotResult<()> {
    let Some(from) = reaction.user() else {
        return Ok(());
    };
    let Some(emoji) = reaction.new_reaction.iter().find_map(|item| match item {
        ReactionType::Emoji { emoji } => Some(emoji.clone()),
        _ => None,
    }) else {
        return Ok(());
    };
    let user = build_user(from);
    let chat_id = reaction.chat.id;
    let incoming_id = reaction.message_id.0;
    if is_duplicate_update(&state, &format!("reaction:{}:{}:{}", chat_id.0, incoming_id, emoji)).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "reaction"}));
        return Ok(());
    }
    let event = serde_json::json!({
        "key": format!("reaction:{}:{}:{}", chat_id.0, incoming_id, emoji),
        "text": format!("[reaction] {emoji}"),
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": false,
        "chatId": chat_id.0,
        "messageId": incoming_id,
    });
    dispatch_event(state, bot, event).await
}

async fn handle_poll_answer(
    bot: Bot,
    answer: PollAnswer,
    state: Arc<AppState>,
) -> BotResult<()> {
    let Some(from) = answer.voter.user() else {
        return Ok(());
    };
    if is_duplicate_update(&state, &format!("poll:{}:{}", answer.poll_id.0, from.id.0)).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "poll"}));
        return Ok(());
    }
    let user = build_user(from);
    let event = serde_json::json!({
        "key": format!("poll:{}:{}", answer.poll_id.0, user.id),
        "text": "[poll]",
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": false,
        "chatId": user.id,
    });
    dispatch_event(state, bot, event).await
}

#[tokio::main]
async fn main() {
    if let Err(error) = run().await {
        eprintln!("Error: {error}");
        std::process::exit(1);
    }
}

async fn run() -> BotResult<()> {
    load_env_file();
    let log_level = env::var("LOG_LEVEL").unwrap_or_else(|_| "info".to_string()).to_lowercase();
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or(log_level)).init();
"##,
        );
        let missing_token = self.runtime_text(
            "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
            "توکن TELEGRAM_BOT_TOKEN پیدا نشد. فایل .env.example را به .env کپی کن و توکن رباتت را بگذار.",
        );
        let _ = writeln!(
            out,
            "    let token = require_env(\n        \"TELEGRAM_BOT_TOKEN\",\n        \"replace-me-with-your-bot-token\",\n        {},\n    )?;",
            rust_string(&missing_token)
        );
        out.push_str(
            r##"    let min_interval = env::var("BOTFORGE_MIN_SEND_INTERVAL")
        .ok()
        .and_then(|value| value.trim().parse::<f64>().ok())
        .filter(|value| value.is_finite() && *value >= 0.0)
        .unwrap_or(0.05)
        .min(60.0);
    let state = Arc::new(AppState {
        logic: Mutex::new(Logic::new()),
        min_interval: Duration::from_secs_f64(min_interval),
        seen_updates: Mutex::new(Vec::new()),
    });
    let bot = Bot::new(&token);
    spawn_queue_workers(Arc::clone(&state), bot.clone());
"##,
        );
        let bot_name = &self.ir.name;
        let _ = writeln!(
            out,
            "    info!({});",
            rust_string(&format!("Starting bot: {bot_name}"))
        );
        for (every, seconds) in self.scheduled_intervals() {
            out.push_str("    if let Ok(admin_chat) = env::var(\"BOTFORGE_ADMIN_CHAT_ID\") {\n");
            out.push_str("        if let Ok(admin_id) = admin_chat.trim().parse::<i64>() {\n");
            out.push_str("            let schedule_state = Arc::clone(&state);\n");
            out.push_str("            let schedule_bot = bot.clone();\n");
            out.push_str("            tokio::spawn(async move {\n");
            out.push_str("                let scheduler = User {\n");
            out.push_str("                    id: 0,\n");
            out.push_str("                    name: \"Scheduler\".to_string(),\n");
            out.push_str("                    username: String::new(),\n");
            out.push_str("                    is_admin: false,\n");
            out.push_str("                };\n");
            out.push_str("                loop {\n");
            let _ = writeln!(
                out,
                "                    tokio::time::sleep(Duration::from_secs({seconds})).await;"
            );
            let trigger = format!("[schedule:{}]", every);
            let _ = writeln!(out, "                    let event = serde_json::json!({{",);
            let _ = writeln!(
                out,
                "                        \"key\": format!(\"schedule:{}:{{}}\", {}, chrono::Utc::now().timestamp() / {}),",
                every,
                rust_string(&every),
                seconds
            );
            let _ = writeln!(
                out,
                "                        \"text\": {},",
                rust_string(&trigger)
            );
            out.push_str(
                "                        \"userId\": scheduler.id,\n                        \"userName\": scheduler.name,\n                        \"username\": scheduler.username,\n                        \"isAdmin\": false,\n                        \"isButton\": false,\n                        \"chatId\": admin_id,\n                    });\n                    if let Err(error) = dispatch_event(schedule_state, schedule_bot, event).await {\n                        log_structured(\"error\", \"handler.failed\", serde_json::json!({\"event\": \"schedule\"}));\n                        log::error!(\"The scheduled handler failed: {error}\");\n                    }\n",
            );
            out.push_str("                }\n");
            out.push_str("            });\n");
            out.push_str("        }\n");
            out.push_str("    }\n");
        }
        let configured = match self.options.transport {
            TransportMode::Polling => "polling",
            TransportMode::Webhook => "webhook",
        };
        let _ = writeln!(
            out,
            "    let configured_transport = {};",
            rust_string(configured)
        );
        out.push_str(
            r##"    let transport = {
        let env_transport = env::var("BOTFORGE_TRANSPORT").ok();
        resolve_transport(configured_transport, env_transport.as_deref())
    };
    if transport == "webhook" {
        let missing_webhook = __MISSING_WEBHOOK__;
        let webhook_result: BotResult<()> = async {
            let base_url = require_env("WEBHOOK_BASE_URL", "https://example.com", missing_webhook)?;
            let path = env::var("WEBHOOK_PATH")
                .unwrap_or_else(|_| "/telegram".to_string())
                .trim()
                .to_string();
            let path = if path.is_empty() { "/telegram".to_string() } else { path };
            let port = env::var("PORT")
                .ok()
                .and_then(|value| value.trim().parse::<u16>().ok())
                .unwrap_or(8080);
            let address = SocketAddr::from(([0, 0, 0, 0], port));
            let public_url = format!("{}{}", base_url.trim_end_matches('/'), path)
                .parse::<url::Url>()
                .map_err(|error| BotError::Config(format!("Invalid WEBHOOK_BASE_URL: {error}")))?;
            let mut webhook_options = webhooks::Options::new(address, public_url).path(path);
            if let Ok(secret) = env::var("WEBHOOK_SECRET") {
                let secret = secret.trim();
                if !secret.is_empty() && secret != "replace-me-with-a-random-secret" {
                    webhook_options = webhook_options.secret_token(secret.to_string());
                }
            }
            let (listener, stop_future, app) = webhooks::axum_to_router(bot.clone(), webhook_options)
                .await
                .map_err(|error| BotError::Webhook(error.to_string()))?;
            let ops_state = OpsState { state: Arc::clone(&state), bot: bot.clone(), started: Instant::now() };
            let app = app.merge(ops_router(ops_state));
            let server_task = tokio::spawn(async move {
                match tokio::net::TcpListener::bind(address).await {
                    Ok(tcp_listener) => {
                        info!("{}", serde_json::json!({"event": "webhook.listening", "port": port}));
                        if let Err(error) = axum::serve(tcp_listener, app)
                            .with_graceful_shutdown(stop_future)
                            .await
                        {
                            log::error!("{}", serde_json::json!({"event": "webhook.server_failed", "error": error.to_string()}));
                        }
                    }
                    Err(error) => {
                        log::error!("{}", serde_json::json!({"event": "webhook.bind_failed", "error": error.to_string()}));
                    }
                }
            });
            let handler = dptree::entry()
                .branch(Update::filter_message().endpoint(handle_message))
                .branch(Update::filter_callback_query().endpoint(handle_callback))
                .branch(Update::filter_message_reaction_updated().endpoint(handle_reaction))
                .branch(Update::filter_poll_answer().endpoint(handle_poll_answer));
            let mut dispatcher = Dispatcher::builder(bot.clone(), handler)
                .dependencies(dptree::deps![Arc::clone(&state)])
                .build();
            let dispatch = dispatcher.try_dispatch_with_listener(
                listener,
                LoggingErrorHandler::with_custom_text("An error from the update listener"),
            );
            tokio::select! {
                result = dispatch => {
                    result?;
                    let _ = server_task.await;
                }
                _ = tokio::signal::ctrl_c() => {
                    log_structured("info", "bot.shutdown", serde_json::json!({"transport": "webhook"}));
                    server_task.abort();
                }
            }
            Ok(())
        }
        .await;
        if webhook_result.is_ok() {
            return Ok(());
        }
        let error = webhook_result
            .err()
            .unwrap_or_else(|| BotError::Config("webhook failed".to_string()));
        log_structured(
            "warn",
            "transport.failover",
            serde_json::json!({"from_transport": "webhook", "to_transport": "polling", "reason": error.to_string()}),
        );
    }
    let ops_port_text = env::var("BOTFORGE_ADMIN_PORT")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .or_else(|| env::var("PORT").ok().map(|value| value.trim().to_string()).filter(|value| !value.is_empty()));
    if let Some(ops_port_text) = ops_port_text {
        if let Ok(ops_port_number) = ops_port_text.parse::<u16>() {
            let ops_host = env::var("BOTFORGE_ADMIN_HOST").unwrap_or_else(|_| "127.0.0.1".to_string());
            let ops_state = OpsState { state: Arc::clone(&state), bot: bot.clone(), started: Instant::now() };
            tokio::spawn(async move { serve_ops(ops_state, &ops_host, ops_port_number).await; });
        }
    }
    log_structured("info", "bot.starting", serde_json::json!({"transport": "polling"}));
    let listener = update_listeners::polling_default(bot.clone()).await;
    let handler = dptree::entry()
        .branch(Update::filter_message().endpoint(handle_message))
        .branch(Update::filter_callback_query().endpoint(handle_callback))
        .branch(Update::filter_message_reaction_updated().endpoint(handle_reaction))
        .branch(Update::filter_poll_answer().endpoint(handle_poll_answer));
    let mut dispatcher = Dispatcher::builder(bot, handler)
        .dependencies(dptree::deps![state])
        .build();
    let dispatch = dispatcher.try_dispatch_with_listener(
        listener,
        LoggingErrorHandler::with_custom_text("An error from the update listener"),
    );
    let mut graceful = false;
    tokio::select! {
        result = dispatch => {
            result?;
        }
        _ = tokio::signal::ctrl_c() => {
            graceful = true;
        }
    }
    if graceful {
        log_structured("info", "bot.shutdown", serde_json::json!({"transport": "polling"}));
    }
"##,
        );
        let missing_webhook = self.runtime_text(
            "Missing WEBHOOK_BASE_URL. Set it in .env to run webhook mode.",
            "آدرس WEBHOOK_BASE_URL پیدا نشد. برای اجرای حالت وب‌هوک آن را در .env بگذار.",
        );
        out = out.replace("__MISSING_WEBHOOK__", &rust_string(&missing_webhook));
        out.push_str("    Ok(())\n}\n");
        let mut out = out;
        let ops_code = rust_ops_code(admin_panel_html());
        out = out.replace("__RUST_OPS_CODE__", &ops_code);
        let queue_code = rust_queue_code(&self.package);
        out = out.replace("__RUST_QUEUE_CODE__", &queue_code);
        out.push_str(RUST_QUEUE_TESTS);
        out
    }

    fn scheduled_intervals(&self) -> Vec<(String, u64)> {
        let mut values: Vec<(String, u64)> = Vec::new();
        for event in &self.events {
            if event.block_type == "event_schedule" {
                let every = field_str(event, "every").trim().to_lowercase();
                if !values.iter().any(|(existing, _)| existing == &every) {
                    let seconds = match every.as_str() {
                        "minute" => 60,
                        "day" => 86400,
                        _ => 3600,
                    };
                    values.push((every, seconds));
                }
            }
        }
        values
    }

    fn test_code(&self) -> String {
        let crate_name = &self.package;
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
        if db_enabled {
            let _ = writeln!(
                out,
                "use {crate_name}::{{BotResult, Database, Logic, SendOptions, Transport, User}};"
            );
        } else {
            let _ = writeln!(
                out,
                "use {crate_name}::{{BotResult, Logic, SendOptions, Transport, User}};"
            );
        }
        out.push_str("use async_trait::async_trait;\n");
        out.push_str("use std::sync::Mutex;\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("struct SentMessage {\n");
        out.push_str("    text: String,\n");
        out.push_str("    buttons: Vec<String>,\n");
        out.push_str("    reply_to: Option<String>,\n");
        out.push_str("}\n\n");
        out.push_str("struct FakeTelegramTransport {\n");
        out.push_str("    messages: Mutex<Vec<SentMessage>>,\n");
        out.push_str("}\n\n");
        out.push_str("impl FakeTelegramTransport {\n");
        out.push_str("    fn new() -> Self {\n");
        out.push_str("        Self { messages: Mutex::new(Vec::new()) }\n");
        out.push_str("    }\n\n");
        out.push_str("    fn messages(&self) -> Vec<SentMessage> {\n");
        out.push_str("        self.messages.lock().expect(\"transport lock\").clone()\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str("#[async_trait]\n");
        out.push_str("impl Transport for FakeTelegramTransport {\n");
        out.push_str("    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {\n");
        out.push_str(
            "        self.messages.lock().expect(\"transport lock\").push(SentMessage {\n",
        );
        out.push_str("            text: text.to_string(),\n");
        out.push_str("            buttons: options.buttons.iter().map(|button| button.text.clone()).collect(),\n");
        out.push_str("            reply_to: options.reply_to.clone(),\n");
        out.push_str("        });\n");
        out.push_str("        Ok(())\n");
        out.push_str("    }\n");
        out.push_str("    async fn send_mini_app(&self, text: &str, _url: &str, button: &str) -> BotResult<()> {\n");
        out.push_str(
            "        self.messages.lock().expect(\"transport lock\").push(SentMessage {\n",
        );
        out.push_str("            text: text.to_string(),\n");
        out.push_str("            buttons: vec![button.to_string()],\n");
        out.push_str("            reply_to: None,\n");
        out.push_str("        });\n");
        out.push_str("        Ok(())\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        let logic_expr = if db_enabled {
            "Logic::with_database(\":memory:\")"
        } else {
            "Logic::new()"
        };
        out.push_str("#[tokio::test]\n");
        out.push_str("async fn project_logic_starts() {\n");
        let _ = writeln!(out, "    let logic = {logic_expr};");
        out.push_str("    assert_eq!(logic.variables.len(), 0);\n");
        out.push_str("}\n");
        out.push_str(
            "\n#[tokio::test]\nasync fn admin_stats_backup_and_segments_work_locally() {\n",
        );
        let _ = writeln!(out, "    let mut logic = {logic_expr};");
        out.push_str("    let transport = FakeTelegramTransport::new();\n");
        out.push_str("    let user = User { id: 42, name: \"Mina\".to_string(), username: \"mina_test\".to_string(), is_admin: true };\n");
        out.push_str("    logic.handle_message(\"hello\", user, &transport, false, None).await.expect(\"handler\");\n");
        out.push_str("    logic.record_error(\"bad token 123456789:ABCDEFGHIJKLMNOPQRSTUV\");\n");
        out.push_str("    let stats: serde_json::Value = serde_json::from_str(&logic.admin_stats_json()).unwrap();\n");
        out.push_str("    assert_eq!(stats[\"updates\"], 1);\n");
        out.push_str("    assert_eq!(stats[\"users\"], 1);\n");
        out.push_str("    assert_eq!(stats[\"errors\"], 1);\n");
        out.push_str("    assert_eq!(logic.admin_recipient_total(\"users\"), 1);\n");
        out.push_str("    assert_eq!(logic.admin_recipient_total(\"admins\"), 1);\n");
        out.push_str(
            "    assert_eq!(logic.admin_recipients(\"all\", 0, 25), vec![\"42\".to_string()]);\n",
        );
        out.push_str("    let backup = logic.admin_backup_json();\n");
        out.push_str("    assert!(backup.contains(\"\\\"project\\\"\"));\n");
        out.push_str("    assert!(!backup.contains(\"ABCDEFGHIJKLMNOPQRSTUV\"));\n");
        out.push_str("    assert!(logic.restore_backup_json(&backup));\n");
        out.push_str("    assert!(!logic.restore_backup_json(\"{ nope\"));\n");
        out.push_str("    assert!(logic.restore_backup_json(r#\"{\"variables\":{\"restore_check\":3},\"tables\":{\"restore_k\":\"ok\"}}\"#));\n");
        out.push_str("    assert_eq!(logic.variables.get(\"restore_check\"), Some(&3.0));\n");
        out.push_str(
            "    assert_eq!(logic.tables.get(\"restore_k\").map(String::as_str), Some(\"ok\"));\n",
        );
        out.push_str("}\n");
        if has_mini_app_blocks(self.ir) {
            out.push_str("\n#[test]\nfn mini_app_data_is_validated() {\n");
            for (payload, expected) in [
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":42,\"duration\":15}",
                    "42.0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":0,\"duration\":5}",
                    "0.0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":-1,\"duration\":15}",
                    "0.0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":100001,\"duration\":15}",
                    "0.0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":1.5,\"duration\":15}",
                    "0.0",
                ),
                (
                    "{\"v\":2,\"game\":\"tap\",\"score\":5,\"duration\":15}",
                    "0.0",
                ),
                (
                    "{\"v\":1,\"game\":\"other\",\"score\":5,\"duration\":15}",
                    "0.0",
                ),
                (
                    "{\"v\":1,\"game\":\"tap\",\"score\":5,\"duration\":121}",
                    "0.0",
                ),
                ("not-json", "0.0"),
            ] {
                let _ = writeln!(
                    out,
                    "    assert_eq!(Logic::validate_mini_app_data({}), {expected});",
                    rust_string(payload)
                );
            }
            out.push_str(
                "    assert_eq!(Logic::validate_mini_app_data(&\"x\".repeat(3000)), 0.0);\n",
            );
            out.push_str("}\n");
        }
        if db_enabled {
            out.push_str(
                r#"
#[test]
fn database_data_store() {
    let db = Database::open(":memory:").expect("open database");
    db.set("p1", "Mina", 12.0).expect("set p1");
    db.set("p2", "Ali", 20.0).expect("set p2");
    db.update("p1", "Mina", 30.0).expect("update p1");
    assert_eq!(db.get("p1"), "Mina");
    assert_eq!(db.count(), 2);
    assert_eq!(db.sort("desc"), vec!["p1".to_string(), "p2".to_string()]);
    assert_eq!(db.rank("p1"), 1);
    assert_eq!(db.rank("p2"), 2);
    db.delete("p2").expect("delete p2");
    assert_eq!(db.count(), 1);
    db.clear().expect("clear");
    assert_eq!(db.count(), 0);
}
"#,
            );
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
                    "SELECT CAST({} AS TEXT) FROM {table} WHERE {} = {key_literal}",
                    quote_sql(&keys),
                    quote_sql(&keys)
                );
                out.push_str("\n#[test]\nfn database_migration_keeps_old_data() {\n");
                out.push_str("    let db = Database::open_unmigrated(\":memory:\").expect(\"open database\");\n");
                let _ = writeln!(
                    out,
                    "    db.migrate_until({}).expect(\"early migrations\");",
                    check.before_scripts
                );
                let _ = writeln!(
                    out,
                    "    db.execute_batch({}).expect(\"insert legacy row\");",
                    rust_string(&insert_sql)
                );
                out.push_str("    db.migrate().expect(\"finish migrations\");\n");
                let _ = writeln!(
                    out,
                    "    let value = db.fetch_text({}).expect(\"legacy row\");",
                    rust_string(&select_sql)
                );
                let _ = writeln!(out, "    assert_eq!(value, {});", rust_string(&key_value));
                let _ = writeln!(
                    out,
                    "    assert!(db.column_names({}).iter().any(|name| name == {}));",
                    rust_string(&check.table_name),
                    rust_string(&check.new_column)
                );
                out.push_str("}\n");
            }
        }
        if has_economy_blocks(self.ir) {
            out.push_str(
                r#"
#[test]
fn economy_is_atomic_and_replay_safe() {
    let db = Database::open(":memory:").expect("open database");
    assert!(db.reward_once("u1", "mission", 10.0).expect("reward"));
    assert!(!db.reward_once("u1", "mission", 10.0).expect("replay"));
    assert!(db.daily_reward("u1", 5.0).expect("daily"));
    assert!(!db.daily_reward("u1", 5.0).expect("daily replay"));
    assert_eq!(db.coins("u1"), 15.0);
    assert!(db.buy("u1", "apple", 10.0).expect("buy"));
    assert!(!db.buy("u1", "apple", 10.0).expect("double spend"));
    assert_eq!(db.coins("u1"), 5.0);
    assert_eq!(db.inventory_count("u1", "apple"), 1.0);
    db.inventory_add("u1", "key", 2.0).expect("add item");
    assert_eq!(db.inventory_count("u1", "key"), 2.0);
    assert!(db.inventory_remove("u1", "key", 1.0).expect("remove item"));
    assert!(!db.inventory_remove("u1", "key", 5.0).expect("remove too many"));
    assert_eq!(db.inventory_count("u1", "key"), 1.0);
    db.add_xp("u1", 150.0).expect("add xp");
    assert_eq!(db.level("u1"), 2.0);
    db.set_lives("u1", 2.0).expect("set lives");
    assert_eq!(db.lives("u1"), 2.0);
    assert_eq!(db.sales_report(), "orders=1, revenue=10, paid=1");
    assert!(db.last_receipt("u1").contains("apple"));
    db.set_payment_status("u1", "pending").expect("status");
    assert_eq!(db.last_payment_status("u1"), "pending");
}
"#,
            );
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
            out.push_str("\n#[tokio::test]\nasync fn external_services_fail_safely() {\n");
            out.push_str("    std::env::set_var(\"BOTFORGE_OFFLINE\", \"1\");\n");
            let _ = writeln!(out, "    let mut logic = {logic_expr};");
            out.push_str("    let transport = FakeTelegramTransport::new();\n");
            out.push_str("    let user = User {\n        id: 1,\n        name: \"Mina\".to_string(),\n        username: \"mina_test\".to_string(),\n        is_admin: false,\n    };\n");
            let _ = writeln!(
                out,
                "    logic\n        .handle_message({}, user, &transport, {}, None)\n        .await\n        .expect(\"handler\");",
                rust_string(&input_text),
                is_button
            );
            out.push_str("    let _messages = transport.messages();\n}\n");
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
                "\n#[tokio::test]\nasync fn event_{}_{}() {{",
                index + 1,
                sanitize_identifier(&event.id, "")
            );
            let _ = writeln!(out, "    let mut logic = {logic_expr};");
            if external {
                out.push_str("    std::env::set_var(\"BOTFORGE_OFFLINE\", \"1\");\n");
            }
            out.push_str("    let transport = FakeTelegramTransport::new();\n");
            out.push_str("    let user = User {\n");
            out.push_str("        id: 1,\n");
            out.push_str("        name: \"Mina\".to_string(),\n");
            out.push_str("        username: \"mina_test\".to_string(),\n");
            out.push_str("        is_admin: false,\n");
            out.push_str("    };\n");
            let data_arg = match &mini_app_data {
                Some(data) => format!("Some({})", rust_string(data)),
                None => "None".to_string(),
            };
            let _ = writeln!(
                out,
                "    logic\n        .handle_message({}, user, &transport, {}, {})\n        .await\n        .expect(\"handler\");",
                rust_string(&input_text),
                is_button,
                data_arg
            );
            if !has_dynamic {
                out.push_str("    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();\n");
                if expected_literals.is_empty() {
                    out.push_str("    assert!(texts.is_empty());\n");
                } else {
                    let expected = expected_literals
                        .iter()
                        .map(|text| format!("{}.to_string()", rust_string(text)))
                        .collect::<Vec<_>>()
                        .join(", ");
                    let _ = writeln!(out, "    assert_eq!(texts, vec![{expected}]);");
                }
            } else {
                out.push_str("    let _messages = transport.messages();\n");
            }
            out.push_str("}\n");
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

    fn cargo_toml(&self) -> String {
        let features = "\"rustls\", \"webhooks-axum\"".to_string();
        let mut out = String::new();
        out.push_str("[package]\n");
        let _ = writeln!(out, "name = \"{}\"", self.package);
        out.push_str("version = \"0.1.0\"\nedition = \"2021\"\npublish = false\n\n");
        out.push_str("[workspace]\n\n");
        out.push_str("[dependencies]\n");
        out.push_str("async-trait = \"0.1\"\n");
        out.push_str("env_logger = \"0.11\"\n");
        out.push_str("log = \"0.4\"\n");
        out.push_str("chrono = \"0.4\"\n");
        out.push_str("thiserror = \"2\"\n");
        out.push_str("tokio = { version = \"1\", features = [\"macros\", \"rt-multi-thread\", \"sync\", \"time\", \"net\", \"io-util\", \"signal\"] }\n");
        out.push_str("axum = \"0.8\"\n");
        let _ = writeln!(
            out,
            "teloxide = {{ version = \"{TELOXIDE_VERSION}\", default-features = false, features = [{features}] }}"
        );
        out.push_str("url = \"2\"\n");
        if database_enabled(self.ir) {
            out.push_str("rusqlite = { version = \"0.44\", features = [\"bundled\"] }\n");
        }
        if has_external_blocks(self.ir) {
            out.push_str("reqwest = { version = \"0.12\", default-features = false, features = [\"rustls-tls\"] }\n");
        }
        if has_regex_blocks(self.ir) {
            out.push_str("regex = \"1\"\n");
        }
        out.push_str("serde_json = \"1\"\n");
        out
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
        "target/\n.env\n*.botforge\n".to_string()
    }

    fn run_sh(&self) -> String {
        format!(
            "#!/usr/bin/env sh\nset -eu\ncargo build --release\nexec \"./target/release/{}\"\n",
            self.package
        )
    }

    fn run_bat(&self) -> String {
        format!(
            "@echo off\r\ncargo build --release\r\nif errorlevel 1 exit /b %errorlevel%\r\ntarget\\release\\{}.exe\r\n",
            self.package
        )
    }

    fn dockerfile(&self) -> String {
        let mut out = String::new();
        out.push_str("FROM rust:1.82-slim AS build\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("COPY Cargo.toml Cargo.lock ./\n");
        out.push_str("COPY src ./src\n");
        out.push_str("RUN cargo build --release --locked\n\n");
        out.push_str("FROM debian:bookworm-slim\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("RUN apt-get update \\\n    && apt-get install -y --no-install-recommends ca-certificates \\\n    && rm -rf /var/lib/apt/lists/*\n");
        let _ = writeln!(
            out,
            "COPY --from=build /app/target/release/{} /usr/local/bin/{}",
            self.package, self.package
        );
        out.push_str("COPY .env.example ./.env.example\n");
        out.push_str("ENV LOG_LEVEL=INFO\n");
        if self.options.transport == TransportMode::Webhook {
            out.push_str("EXPOSE 8080\n");
        }
        let _ = writeln!(out, "CMD [\"{}\"]", self.package);
        out
    }

    fn dockerignore(&self) -> String {
        ".env\ntarget\n.git\ntests\n*.botforge\n".to_string()
    }

    fn readme(&self, persian: bool) -> String {
        let mut out = String::new();
        let name = &self.ir.name;
        let entry = match self.options.output_mode {
            OutputMode::SingleFile => "src/lib.rs".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => format!("src/{}/logic.rs", self.package),
                FolderStructure::Flat => "src/logic.rs".to_string(),
            },
        };
        if persian {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("تولیدشده با **BotForge Studio** برای Rust و teloxide + Tokio.\n\n");
            out.push_str("## شروع سریع\n");
            out.push_str("۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را از @BotFather بگذار.\n");
            out.push_str("۲. اگر Rust نصب نیست، از [rustup.rs](https://rustup.rs) نصبش کن. در ویندوز فایل `rustup-init.exe` را اجرا کن و گزینه پیش‌فرض را بزن؛ بعد پنجره ترمینال را باز کن (PowerShell یا Command Prompt).\n");
            out.push_str(
                "۳. بیلد و اجرا:\n\n```bash\ncargo build --release\ncargo run --release\n```\n\n",
            );
            out.push_str("- لینوکس/مک: `./run.sh`\n- ویندوز (PowerShell یا CMD): `run.bat` یا `cargo run --release`\n\n");
            if self.options.transport == TransportMode::Webhook {
                out.push_str("### حالت وب‌هوک\n");
                out.push_str("در `.env` مقدارهای `WEBHOOK_BASE_URL` (آدرس HTTPS عمومی)، `WEBHOOK_PATH`، `WEBHOOK_SECRET` و `PORT` را تنظیم کن. ربات روی `PORT` (پیش‌فرض ۸۰۸۰) گوش می‌دهد و وب‌هوک را به تلگرام معرفی می‌کند.\n\n");
            }
            out.push_str("## اجرای تست‌ها (بدون توکن)\n");
            out.push_str("```bash\ncargo test\n```\n");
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
                    self.package, self.package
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
            let _ = writeln!(out, "- `{entry}` منطق ربات به‌صورت خوانا و بدون ماکرو");
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("- `miniapp/index.html` بازی HTML5 و جدول امتیاز\n");
            }
            out.push_str("- `src/main.rs` آداپتور teloxide، بارگذاری `.env` و لاگ\n");
            out.push_str("- `tests/bot.rs` تست‌های رفتاری با تلگرام فرضی\n");
            out.push_str("- `.env.example` نمونه بدون سکرت\n");
            out.push_str("- `run.sh` و `run.bat`\n");
            if self.options.docker {
                out.push_str("- `Dockerfile` و `.dockerignore`\n");
            }
            out.push_str("\nتوکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.\n");
        } else {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("Generated by **BotForge Studio** for Rust and teloxide + Tokio.\n\n");
            out.push_str("## Quick start\n");
            out.push_str("1. Copy `.env.example` to `.env` and set `TELEGRAM_BOT_TOKEN` to your bot token from @BotFather.\n");
            out.push_str("2. If Rust is not installed, get it from [rustup.rs](https://rustup.rs). On Windows run `rustup-init.exe` and accept the default, then open a new PowerShell or Command Prompt window.\n");
            out.push_str(
                "3. Build and run:\n\n```bash\ncargo build --release\ncargo run --release\n```\n\n",
            );
            out.push_str("- Linux/macOS: `./run.sh`\n- Windows (PowerShell or CMD): `run.bat` or `cargo run --release`\n\n");
            if self.options.transport == TransportMode::Webhook {
                out.push_str("### Webhook mode\n");
                out.push_str("Set `WEBHOOK_BASE_URL` (a public HTTPS URL), `WEBHOOK_PATH`, `WEBHOOK_SECRET` and `PORT` in `.env`. The bot listens on `PORT` (default 8080) and registers the webhook with Telegram.\n\n");
            }
            out.push_str("## Run the tests (no token needed)\n");
            out.push_str("```bash\ncargo test\n```\n");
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
                    self.package, self.package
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
            let _ = writeln!(out, "- `{entry}` readable bot logic without macro soup");
            if self.ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
                out.push_str("- `miniapp/index.html` HTML5 game and leaderboard\n");
            }
            out.push_str("- `src/main.rs` teloxide adapter, `.env` loader and logging\n");
            out.push_str("- `tests/bot.rs` behavior tests with a fake Telegram transport\n");
            out.push_str("- `.env.example` placeholder settings with no secrets\n");
            out.push_str("- `run.sh` and `run.bat`\n");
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
    let reexports = "pub use logic::Logic;\npub use runtime::{\n    resolve_transport, BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,\n};\n";

    match options.output_mode {
        OutputMode::SingleFile => {
            let mut lib = String::new();
            let _ = writeln!(
                lib,
                "{}",
                generator.comment(
                    "Generated by BotForge Studio. The bot logic lives in this single file.",
                    "تولیدشده با استودیو BotForge. منطق ربات در همین یک فایل است."
                )
            );
            lib.push('\n');
            lib.push_str(&generator.runtime_code());
            lib.push('\n');
            if database_enabled(ir) {
                lib.push_str(&generator.database_code(false));
                lib.push('\n');
            }
            lib.push_str(&generator.logic_code(None));
            files.insert("src/lib.rs".to_string(), lib);
        }
        OutputMode::MultiFile => match options.structure {
            FolderStructure::Package => {
                let package = &generator.package;
                let mut root = String::new();
                let _ = writeln!(
                    root,
                    "{}",
                    generator.comment("Package entry point.", "نقطه ورود پکیج.")
                );
                let _ = writeln!(root, "pub mod {package};\n");
                let _ = writeln!(root, "pub use {package}::logic::Logic;");
                if database_enabled(ir) {
                    let _ = writeln!(root, "pub use {package}::database::Database;");
                }
                let _ = writeln!(
                    root,
                    "pub use {package}::runtime::{{\n    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,\n    resolve_transport,\n}};"
                );
                files.insert("src/lib.rs".to_string(), root);
                let modules = if database_enabled(ir) {
                    "pub mod database;\npub mod logic;\npub mod runtime;\n"
                } else {
                    "pub mod logic;\npub mod runtime;\n"
                };
                files.insert(
                    format!("src/{package}/mod.rs"),
                    format!(
                        "{}{modules}",
                        generator.comment("Generated package modules.", "ماژول‌های پکیج تولیدشده.")
                            + "\n"
                    ),
                );
                files.insert(
                    format!("src/{package}/runtime.rs"),
                    generator.runtime_code(),
                );
                if database_enabled(ir) {
                    files.insert(
                        format!("src/{package}/database.rs"),
                        generator.database_code(true),
                    );
                }
                files.insert(
                    format!("src/{package}/logic.rs"),
                    generator.logic_code(Some(&format!("crate::{package}::runtime"))),
                );
            }
            FolderStructure::Flat => {
                let mut root = String::new();
                let _ = writeln!(
                    root,
                    "{}",
                    generator.comment("Library entry point.", "نقطه ورود کتابخانه.")
                );
                root.push_str("pub mod logic;\npub mod runtime;\n");
                if database_enabled(ir) {
                    root.push_str("pub mod database;\n");
                }
                root.push('\n');
                root.push_str(reexports);
                if database_enabled(ir) {
                    root.push_str("pub use database::Database;\n");
                }
                files.insert("src/lib.rs".to_string(), root);
                files.insert("src/runtime.rs".to_string(), generator.runtime_code());
                if database_enabled(ir) {
                    files.insert("src/database.rs".to_string(), generator.database_code(true));
                }
                files.insert(
                    "src/logic.rs".to_string(),
                    generator.logic_code(Some("crate::runtime")),
                );
            }
        },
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
    files.insert("src/main.rs".to_string(), generator.main_code());
    files.insert("tests/bot.rs".to_string(), generator.test_code());
    files.insert("Cargo.toml".to_string(), generator.cargo_toml());
    let (lockfile, components) = rust_lock_file(ir, &generator.package);
    files.insert("Cargo.lock".to_string(), lockfile);
    files.insert(
        "sbom.cdx.json".to_string(),
        render_sbom(&ir.name, &components),
    );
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
