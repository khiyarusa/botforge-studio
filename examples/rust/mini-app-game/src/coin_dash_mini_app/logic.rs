// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;
use crate::coin_dash_mini_app::runtime::{BotResult, IncomingMessage, SendOptions, Transport, User};

pub struct Logic {
    #[allow(dead_code)]
    mini_app_score: f64,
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
            mini_app_score: 0.0,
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

    pub fn validate_mini_app_data(raw: &str) -> f64 {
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
        self.mini_app_score = mini_app_data
            .map(Self::validate_mini_app_data)
            .unwrap_or(0.0);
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
        if !is_button && !is_mini_app && command == "/play" {
            self.run_b_send_mini_app(transport).await?;
        }
        if !is_button && is_mini_app {
            self.run_b_send_score(transport).await?;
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
            "project": "Coin dash mini app", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self.recent_errors, "database": serde_json::Value::Null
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

    async fn run_b_send_mini_app(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_play_intro();
        let url = self.value_b_play_url();
        if url.starts_with("https://") && url.len() > 8 && url.len() <= 2048 && !url.chars().any(char::is_whitespace) {
            transport.send_mini_app(&text, &url, "Play Coin dash").await?;
        }
        Ok(())
    }

    fn value_b_play_intro(&self) -> String {
        "Tap the coin inside Telegram and send your score!".to_string()
    }

    fn value_b_play_url(&self) -> String {
        "https://example.com/botforge-miniapp/index.html".to_string()
    }

    async fn run_b_send_score(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_score_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_score_text(&self) -> String {
        format!("{}{}", self.value_b_score_prefix(), self.value_b_score_value())
    }

    fn value_b_score_prefix(&self) -> String {
        "Score received: ".to_string()
    }

    fn value_b_score_value(&self) -> String {
        format!("{}", self.value_b_score_number())
    }

    fn value_b_score_number(&self) -> f64 {
        self.mini_app_score
    }

}
