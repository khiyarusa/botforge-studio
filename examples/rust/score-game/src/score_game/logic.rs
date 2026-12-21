// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;
use crate::score_game::database::Database;
use crate::score_game::runtime::{BotResult, IncomingMessage, SendOptions, Transport, User};

pub struct Logic {
    database: Database,
    #[allow(dead_code)]
    last_purchase_ok: bool,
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
        let path = std::env::var("BOTFORGE_DB_PATH").unwrap_or_else(|_| "botforge.db".to_string());
        Self::with_database(&path)
    }

    pub fn with_database(database_path: &str) -> Self {
        let database = Database::open(database_path).expect("open database");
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
            database,
            last_purchase_ok: false,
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
        if !is_button && !is_mini_app && command == "/play" {
            self.run_b_db_set(transport).await?;
        }
        if !is_mini_app && is_button && text.trim().to_lowercase() == "add 5" {
            self.run_b_db_update(transport).await?;
        }
        if !is_mini_app && is_button && text.trim().to_lowercase() == "show rank" {
            self.run_b_rank_if(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/status" {
            self.run_b_status_if(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/leaders" {
            self.run_b_sort_if(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/remove" {
            self.run_b_db_delete(transport).await?;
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
        let (orders, revenue, paid) = self.database.admin_summary();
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
            "project": "Score game", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self.recent_errors, "database": self.database.backup_snapshot()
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

    async fn run_b_db_set(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let key = self.value_b_play_key();
        let value = self.value_b_play_name();
        self.database.set(&key, &value, self.value_b_play_number())?;
        self.run_b_send_play(transport).await?;
        Ok(())
    }

    fn value_b_play_key(&self) -> String {
        self.current_user.id.to_string()
    }

    fn value_b_play_name(&self) -> String {
        (self.value_b_play_user()).name.clone()
    }

    fn value_b_play_user(&self) -> User {
        self.current_user.clone()
    }

    fn value_b_play_number(&self) -> f64 {
        10.0
    }

    async fn run_b_send_play(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_play_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_play_text(&self) -> String {
        "Score saved as 10!".to_string()
    }

    async fn run_b_db_update(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let key = self.value_b_add_key();
        let value = self.value_b_add_name();
        self.database.update(&key, &value, self.value_b_add_number())?;
        self.run_b_send_add(transport).await?;
        Ok(())
    }

    fn value_b_add_key(&self) -> String {
        self.current_user.id.to_string()
    }

    fn value_b_add_name(&self) -> String {
        (self.value_b_add_user()).name.clone()
    }

    fn value_b_add_user(&self) -> User {
        self.current_user.clone()
    }

    fn value_b_add_number(&self) -> f64 {
        15.0
    }

    async fn run_b_send_add(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_add_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_add_text(&self) -> String {
        "Score updated to 15!".to_string()
    }

    async fn run_b_rank_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_rank_compare() {
            self.run_b_rank_send(transport).await?;
        }
        Ok(())
    }

    fn value_b_rank_compare(&self) -> bool {
        (self.value_b_rank_value()) == (self.value_b_rank_one())
    }

    fn value_b_rank_value(&self) -> f64 {
        self.database.rank(&self.value_b_rank_key()) as f64
    }

    fn value_b_rank_key(&self) -> String {
        self.current_user.id.to_string()
    }

    fn value_b_rank_one(&self) -> f64 {
        1.0
    }

    async fn run_b_rank_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_rank_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_rank_text(&self) -> String {
        "You are number 1!".to_string()
    }

    async fn run_b_status_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_status_compare() {
            self.run_b_status_send(transport).await?;
        }
        Ok(())
    }

    fn value_b_status_compare(&self) -> bool {
        (self.value_b_status_count()) > (self.value_b_status_zero())
    }

    fn value_b_status_count(&self) -> f64 {
        self.database.count() as f64
    }

    fn value_b_status_zero(&self) -> f64 {
        0.0
    }

    async fn run_b_status_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_status_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_status_text(&self) -> String {
        "Scores are saved.".to_string()
    }

    async fn run_b_sort_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_sort_compare() {
            self.run_b_sort_send(transport).await?;
        }
        Ok(())
    }

    fn value_b_sort_compare(&self) -> bool {
        (self.value_b_sort_length()) > (self.value_b_sort_zero())
    }

    fn value_b_sort_length(&self) -> f64 {
        (self.value_b_sort_keys()).len() as f64
    }

    fn value_b_sort_keys(&self) -> Vec<String> {
        self.database.sort("desc")
    }

    fn value_b_sort_zero(&self) -> f64 {
        0.0
    }

    async fn run_b_sort_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_sort_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_sort_text(&self) -> String {
        "Leaderboard is ready.".to_string()
    }

    async fn run_b_db_delete(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.delete(&self.value_b_remove_key())?;
        self.run_b_send_remove(transport).await?;
        Ok(())
    }

    fn value_b_remove_key(&self) -> String {
        self.current_user.id.to_string()
    }

    async fn run_b_send_remove(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_remove_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_remove_text(&self) -> String {
        "Score removed.".to_string()
    }

}
