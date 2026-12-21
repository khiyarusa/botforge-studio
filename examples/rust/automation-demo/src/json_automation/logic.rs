// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;
use crate::json_automation::runtime::{BotResult, IncomingMessage, SendOptions, Transport, User};

pub struct Logic {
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
        if !is_button && !is_mini_app && command == "/read" {
            self.run_b_read_send(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/make" {
            self.run_b_make_send(transport).await?;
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
        }).to_string()
    }

    pub fn admin_backup_json(&self) -> String {
        let users: Vec<serde_json::Value> = self.known_users.values().map(|user| serde_json::json!({
            "id": user.id, "name": user.name, "username": user.username, "isAdmin": user.is_admin
        })).collect();
        serde_json::json!({
            "project": "JSON automation", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self.recent_errors, "database": serde_json::Value::Null
        }).to_string()
    }


    async fn run_b_read_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_read_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_read_text(&self) -> String {
        format!("{}{}", self.value_b_read_prefix(), self.value_b_read_value())
    }

    fn value_b_read_prefix(&self) -> String {
        "Name: ".to_string()
    }

    fn value_b_read_value(&self) -> String {
        let json_text = self.value_b_read_json();
        let json_path = self.value_b_read_path();
        let mut value = match serde_json::from_str::<serde_json::Value>(&json_text) {
            Ok(value) => value,
            Err(_) => return String::new(),
        };
        for part in json_path.split('.') {
            if part.is_empty() {
                continue;
            }
            value = match value {
                serde_json::Value::Array(items) => part.parse::<usize>().ok().and_then(|index| items.get(index).cloned()).unwrap_or(serde_json::Value::Null),
                serde_json::Value::Object(map) => map.get(part).cloned().unwrap_or(serde_json::Value::Null),
                _ => serde_json::Value::Null,
            };
            if value.is_null() {
                break;
            }
        }
        match value {
            serde_json::Value::Null => String::new(),
            serde_json::Value::String(text) => text,
            other => other.to_string(),
        }
    }

    fn value_b_read_json(&self) -> String {
        let key = self.value_b_read_key();
        let value = self.value_b_read_name();
        let mut map = serde_json::Map::new();
        map.insert(key, serde_json::Value::String(value));
        serde_json::Value::Object(map).to_string()
    }

    fn value_b_read_key(&self) -> String {
        "name".to_string()
    }

    fn value_b_read_name(&self) -> String {
        "Mina".to_string()
    }

    fn value_b_read_path(&self) -> String {
        "name".to_string()
    }

    async fn run_b_make_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_make_json_value();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_make_json_value(&self) -> String {
        let key = self.value_b_make_key();
        let value = self.value_b_make_value();
        let mut map = serde_json::Map::new();
        map.insert(key, serde_json::Value::String(value));
        serde_json::Value::Object(map).to_string()
    }

    fn value_b_make_key(&self) -> String {
        "reply".to_string()
    }

    fn value_b_make_value(&self) -> String {
        "Hello from blocks".to_string()
    }

}
