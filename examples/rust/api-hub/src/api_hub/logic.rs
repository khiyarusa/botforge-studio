// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;
use std::time::{Duration, Instant};
use crate::api_hub::runtime::{BotResult, IncomingMessage, SendOptions, Transport, User};

pub struct Logic {
    #[allow(dead_code)]
    ai_calls: u32,
    #[allow(dead_code)]
    api_ok: bool,
    #[allow(dead_code)]
    api_status: f64,
    #[allow(dead_code)]
    api_response: String,
    #[allow(dead_code)]
    api_error: String,
    #[allow(dead_code)]
    rss_latest: String,
    #[allow(dead_code)]
    last_external_at: Option<Instant>,
    pub variables: BTreeMap<String, f64>,
    pub tables: BTreeMap<String, String>,
    current_user: User,
    incoming: IncomingMessage,
    message_counter: u64,
    updates_count: u64,
    errors_count: u64,
    recent_errors: Vec<String>,
    known_users: BTreeMap<i64, User>,
}

impl Default for Logic {
    fn default() -> Self {
        Self::new()
    }
}

impl Logic {
    pub fn new() -> Self {
        let current_user = User {
            id: 0,
            name: String::new(),
            username: String::new(),
            is_admin: false,
        };
        let incoming = IncomingMessage {
            id: String::new(),
            text: String::new(),
            sender: current_user.clone(),
        };
        Self {
            ai_calls: 0,
            api_ok: false,
            api_status: 0.0,
            api_response: String::new(),
            api_error: String::new(),
            rss_latest: String::new(),
            last_external_at: None,
            variables: BTreeMap::new(),
            tables: BTreeMap::new(),
            current_user,
            incoming,
            message_counter: 0,
            updates_count: 0,
            errors_count: 0,
            recent_errors: Vec::new(),
            known_users: BTreeMap::new(),
        }
    }

    #[allow(dead_code)]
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

    pub async fn handle_message(
        &mut self,
        text: &str,
        user: User,
        transport: &dyn Transport,
        is_button: bool,
        mini_app_data: Option<&str>,
    ) -> BotResult<()> {
        let is_mini_app = mini_app_data.is_some();
        let _ = is_mini_app;
        self.message_counter += 1;
        self.updates_count += 1;
        if user.id != 0 {
            self.known_users.insert(user.id, user.clone());
            if self.known_users.len() > 5000 {
                if let Some(oldest) = self.known_users.keys().next().copied() {
                    self.known_users.remove(&oldest);
                }
            }
        }
        self.current_user = user.clone();
        self.incoming = IncomingMessage {
            id: format!("msg-{}", self.message_counter),
            text: text.to_string(),
            sender: user,
        };
        let stripped = text.trim();
        let command = stripped.split_whitespace().next().unwrap_or("");
        if !is_button && !is_mini_app && command == "/start" {
            self.run_b_start_send(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/weather" {
            self.run_b_weather_get(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/notify" {
            self.run_b_notify_advanced(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/news" {
            self.run_b_news_fetch(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/subscribe" {
            self.run_b_subscribe_email(transport).await?;
        }
        Ok(())
    }

    fn sanitize_error_message(message: &str) -> String {
        let mut parts: Vec<String> = Vec::new();
        for word in message.split_whitespace() {
            let looks_like_token = word.len() > 20 && word.contains(':') && word.chars().any(|ch| ch.is_ascii_digit());
            parts.push(if looks_like_token { "[redacted]".to_string() } else { word.to_string() });
        }
        parts.join(" ").chars().take(240).collect()
    }

    pub fn record_error(&mut self, message: &str) {
        self.errors_count += 1;
        let clean = Self::sanitize_error_message(message);
        if !clean.is_empty() {
            self.recent_errors.push(clean);
            if self.recent_errors.len() > 10 {
                let drain = self.recent_errors.len() - 10;
                self.recent_errors.drain(0..drain);
            }
        }
    }

    fn admin_recipient_list(&self, segment: &str) -> Vec<String> {
        let mut ids: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();
        let normalized = segment.trim().to_lowercase();
        let add_known = |ids: &mut std::collections::BTreeSet<String>, admins_only: bool| {
            for user in self.known_users.values() {
                if !admins_only || user.is_admin { ids.insert(user.id.to_string()); }
            }
        };
        let add_subscribers = |ids: &mut std::collections::BTreeSet<String>, prefix: &str| {
            for key in self.tables.keys() {
                if let Some(rest) = key.strip_prefix(prefix) { ids.insert(rest.to_string()); }
            }
        };
        if normalized.is_empty() || normalized == "all" { add_known(&mut ids, false); add_subscribers(&mut ids, "subscriber:"); }
        else if normalized == "users" { add_known(&mut ids, false); }
        else if normalized == "admins" { add_known(&mut ids, true); }
        else if normalized == "subscribers" { add_subscribers(&mut ids, "subscriber:"); }
        else if let Some(tag) = normalized.strip_prefix("tag:") { add_subscribers(&mut ids, &format!("segment:{tag}:")); }
        ids.into_iter().collect()
    }

    pub fn admin_recipient_total(&self, segment: &str) -> usize {
        self.admin_recipient_list(segment).len()
    }

    pub fn admin_recipients(&self, segment: &str, offset: usize, limit: usize) -> Vec<String> {
        let safe_limit = limit.clamp(1, 100);
        self.admin_recipient_list(segment).into_iter().skip(offset).take(safe_limit).collect()
    }

    #[allow(dead_code)]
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

    pub fn admin_stats_json(&self) -> String {
        let (orders, revenue, paid) = (0_i64, 0.0_f64, 0_i64);
        serde_json::json!({
            "updates": self.updates_count,
            "errors": self.errors_count,
            "users": self.known_users.len(),
            "subscribers": self.tables.keys().filter(|key| key.starts_with("subscriber:")).count(),
            "orders": orders,
            "revenue": revenue,
            "paid": paid,
            "lastErrors": self.recent_errors.iter().rev().take(5).cloned().collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>(),
            "analytics": self.analytics_summary(),
        }).to_string()
    }

    pub fn admin_backup_json(&self) -> String {
        let users: Vec<serde_json::Value> = self.known_users.values().map(|user| serde_json::json!({
            "id": user.id, "name": user.name, "username": user.username, "isAdmin": user.is_admin
        })).collect();
        serde_json::json!({
            "project": "API hub", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self.recent_errors, "database": serde_json::Value::Null
        }).to_string()
    }


    pub fn restore_backup_json(&mut self, raw: &str) -> bool {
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

    async fn run_b_start_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_start_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_start_text(&self) -> String {
        "Service hub ready. Try /weather, /notify, /news or /subscribe.".to_string()
    }

    async fn run_b_weather_get(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let url = self.value_b_weather_url();
        self.api_call("GET", &url, "", "", "none").await;
        self.run_b_weather_ok_if(transport).await?;
        Ok(())
    }

    fn value_b_weather_url(&self) -> String {
        "https://api.open-meteo.com/v1/forecast?latitude=35.6892&longitude=51.3890&current_weather=true".to_string()
    }

    fn value_b_weather_fail_prefix(&self) -> String {
        "Weather service is unavailable. ".to_string()
    }

    async fn run_b_weather_ok_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_weather_ok() {
            self.run_b_weather_send_ok(transport).await?;
        }
        self.run_b_weather_fail_if(transport).await?;
        Ok(())
    }

    fn value_b_weather_ok(&self) -> bool {
        self.api_ok
    }

    async fn run_b_weather_send_ok(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_weather_reply();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_weather_reply(&self) -> String {
        self.api_response.clone()
    }

    async fn run_b_weather_fail_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_weather_fail_not() {
            self.run_b_weather_send_fail(transport).await?;
        }
        Ok(())
    }

    fn value_b_weather_fail_not(&self) -> bool {
        !(self.value_b_weather_ok_2())
    }

    fn value_b_weather_ok_2(&self) -> bool {
        self.api_ok
    }

    async fn run_b_weather_send_fail(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_weather_fail_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_weather_fail_text(&self) -> String {
        format!("{}{}", self.value_b_weather_fail_prefix(), self.value_b_weather_error())
    }

    fn value_b_weather_error(&self) -> String {
        self.api_error.clone()
    }

    fn value_b_notify_in(&self) -> IncomingMessage {
        self.incoming.clone()
    }

    fn value_b_notify_body(&self) -> String {
        let message = self.value_b_notify_in();
        message.text
    }

    async fn run_b_notify_advanced(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let url = self.value_b_notify_url();
        let body = self.value_b_notify_body();
        self.api_call("POST", &url, &body, "Content-Type: application/json", "WEBHOOK_SECRET").await;
        self.run_b_notify_ok_if(transport).await?;
        Ok(())
    }

    fn value_b_notify_url(&self) -> String {
        "https://example.com/webhook".to_string()
    }

    fn value_b_notify_fail_prefix(&self) -> String {
        "Webhook could not be sent. ".to_string()
    }

    async fn run_b_notify_ok_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_notify_ok() {
            self.run_b_notify_send_ok(transport).await?;
        }
        self.run_b_notify_fail_if(transport).await?;
        Ok(())
    }

    fn value_b_notify_ok(&self) -> bool {
        self.api_ok
    }

    async fn run_b_notify_send_ok(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_notify_reply();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_notify_reply(&self) -> String {
        self.api_response.clone()
    }

    async fn run_b_notify_fail_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_notify_fail_not() {
            self.run_b_notify_send_fail(transport).await?;
        }
        Ok(())
    }

    fn value_b_notify_fail_not(&self) -> bool {
        !(self.value_b_notify_ok_2())
    }

    fn value_b_notify_ok_2(&self) -> bool {
        self.api_ok
    }

    async fn run_b_notify_send_fail(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_notify_fail_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_notify_fail_text(&self) -> String {
        format!("{}{}", self.value_b_notify_fail_prefix(), self.value_b_notify_error())
    }

    fn value_b_notify_error(&self) -> String {
        self.api_error.clone()
    }

    async fn run_b_news_fetch(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let url = self.value_b_news_url();
        self.rss_fetch(&url).await;
        self.run_b_news_ok_if(transport).await?;
        Ok(())
    }

    fn value_b_news_url(&self) -> String {
        "https://feeds.bbci.co.uk/news/rss.xml".to_string()
    }

    async fn run_b_news_ok_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_news_ok() {
            self.run_b_news_send_ok(transport).await?;
        }
        self.run_b_news_fail_if(transport).await?;
        Ok(())
    }

    fn value_b_news_ok(&self) -> bool {
        self.api_ok
    }

    async fn run_b_news_send_ok(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_news_title();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_news_title(&self) -> String {
        self.rss_latest.clone()
    }

    async fn run_b_news_fail_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_news_fail_not() {
            self.run_b_news_send_fail(transport).await?;
        }
        Ok(())
    }

    fn value_b_news_fail_not(&self) -> bool {
        !(self.value_b_news_ok_2())
    }

    fn value_b_news_ok_2(&self) -> bool {
        self.api_ok
    }

    async fn run_b_news_send_fail(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_news_fail_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_news_fail_text(&self) -> String {
        format!("{}{}", self.value_b_news_fail_prefix(), self.value_b_news_error())
    }

    fn value_b_news_fail_prefix(&self) -> String {
        "News feed is unavailable. ".to_string()
    }

    fn value_b_news_error(&self) -> String {
        self.api_error.clone()
    }

    fn value_b_subscribe_in(&self) -> IncomingMessage {
        self.incoming.clone()
    }

    fn value_b_subscribe_body(&self) -> String {
        let message = self.value_b_subscribe_in();
        message.text
    }

    async fn run_b_subscribe_email(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let to = self.value_b_subscribe_to();
        let subject = self.value_b_subscribe_subject();
        let body = self.value_b_subscribe_body();
        self.send_email(&to, &subject, &body).await;
        self.run_b_subscribe_ok_if(transport).await?;
        Ok(())
    }

    fn value_b_subscribe_to(&self) -> String {
        "admin@example.com".to_string()
    }

    fn value_b_subscribe_subject(&self) -> String {
        "New subscriber".to_string()
    }

    async fn run_b_subscribe_ok_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_subscribe_ok() {
            self.run_b_subscribe_send_ok(transport).await?;
        }
        self.run_b_subscribe_fail_if(transport).await?;
        Ok(())
    }

    fn value_b_subscribe_ok(&self) -> bool {
        self.api_ok
    }

    async fn run_b_subscribe_send_ok(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_subscribe_ok_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_subscribe_ok_text(&self) -> String {
        "Email sent.".to_string()
    }

    async fn run_b_subscribe_fail_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_subscribe_fail_not() {
            self.run_b_subscribe_send_fail(transport).await?;
        }
        Ok(())
    }

    fn value_b_subscribe_fail_not(&self) -> bool {
        !(self.value_b_subscribe_ok_2())
    }

    fn value_b_subscribe_ok_2(&self) -> bool {
        self.api_ok
    }

    async fn run_b_subscribe_send_fail(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_subscribe_fail_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_subscribe_fail_text(&self) -> String {
        format!("{}{}", self.value_b_subscribe_fail_prefix(), self.value_b_subscribe_error())
    }

    fn value_b_subscribe_fail_prefix(&self) -> String {
        "Email could not be sent. ".to_string()
    }

    fn value_b_subscribe_error(&self) -> String {
        self.api_error.clone()
    }

}
