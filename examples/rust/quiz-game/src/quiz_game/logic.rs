// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;
use crate::quiz_game::database::Database;
use crate::quiz_game::runtime::{BotResult, Button, IncomingMessage, SendOptions, Transport, User};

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
        if !is_button && !is_mini_app && command == "/start" {
            self.run_b_send_question(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/quiz" {
            self.run_b_send_question2(transport).await?;
        }
        if !is_mini_app && is_button && text.trim().to_lowercase() == "4" {
            self.run_b_reward_once(transport).await?;
        }
        if !is_mini_app && is_button && text.trim().to_lowercase() == "5" {
            self.run_b_send_wrong(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/daily" {
            self.run_b_daily_reward(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/hit" {
            self.run_b_lose_life(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/restore" {
            self.run_b_restore_lives(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/status" {
            self.run_b_send_status(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/rank" {
            self.run_b_save_score(transport).await?;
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
            "project": "Quiz game", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self.recent_errors, "database": self.database.backup_snapshot()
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

    async fn run_b_send_question(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_question_text();
        let buttons: Vec<Button> = vec![
            Button { text: "4".to_string(), payload: "4".to_string() },
            Button { text: "5".to_string(), payload: "5".to_string() },
        ];
        let options = SendOptions { buttons, ..SendOptions::default() };
        transport.send_message(&text, &options).await?;
        Ok(())
    }

    fn value_b_question_text(&self) -> String {
        "Quick quiz: What is 2 + 2?".to_string()
    }

    async fn run_b_send_question2(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_question2_text();
        let buttons: Vec<Button> = vec![
            Button { text: "4".to_string(), payload: "4".to_string() },
            Button { text: "5".to_string(), payload: "5".to_string() },
        ];
        let options = SendOptions { buttons, ..SendOptions::default() };
        transport.send_message(&text, &options).await?;
        Ok(())
    }

    fn value_b_question2_text(&self) -> String {
        "Another quiz: 2 + 2 = ?".to_string()
    }

    async fn run_b_reward_once(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.reward_once(&self.current_user.id.to_string(), "quiz_plus", self.value_b_reward_amount())?;
        self.run_b_add_xp(transport).await?;
        Ok(())
    }

    fn value_b_reward_amount(&self) -> f64 {
        10.0
    }

    async fn run_b_add_xp(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.add_xp(&self.current_user.id.to_string(), self.value_b_xp_amount())?;
        self.run_b_send_right(transport).await?;
        Ok(())
    }

    fn value_b_xp_amount(&self) -> f64 {
        50.0
    }

    async fn run_b_send_right(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_right_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_right_text(&self) -> String {
        "Correct! You earned 10 coins and 50 XP.".to_string()
    }

    async fn run_b_send_wrong(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_wrong_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_wrong_text(&self) -> String {
        "Not quite. Try /quiz again!".to_string()
    }

    async fn run_b_daily_reward(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.daily_reward(&self.current_user.id.to_string(), self.value_b_daily_amount())?;
        self.run_b_send_daily(transport).await?;
        Ok(())
    }

    fn value_b_daily_amount(&self) -> f64 {
        20.0
    }

    async fn run_b_send_daily(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_daily_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_daily_text(&self) -> String {
        "Daily 20 coins added (once per day).".to_string()
    }

    async fn run_b_lose_life(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.set_lives(&self.current_user.id.to_string(), self.value_b_life_sum())?;
        self.run_b_send_hit(transport).await?;
        Ok(())
    }

    fn value_b_life_sum(&self) -> f64 {
        (self.value_b_lives_now()) + (self.value_b_minus_one())
    }

    fn value_b_lives_now(&self) -> f64 {
        self.database.lives(&self.current_user.id.to_string())
    }

    fn value_b_minus_one(&self) -> f64 {
        -1.0
    }

    async fn run_b_send_hit(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_hit_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_hit_text(&self) -> String {
        format!("{}{}", self.value_b_lives_label(), self.value_b_lives_text())
    }

    fn value_b_lives_label(&self) -> String {
        "Lives left: ".to_string()
    }

    fn value_b_lives_text(&self) -> String {
        format!("{}", self.value_b_lives_after())
    }

    fn value_b_lives_after(&self) -> f64 {
        self.database.lives(&self.current_user.id.to_string())
    }

    async fn run_b_restore_lives(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.set_lives(&self.current_user.id.to_string(), self.value_b_three_lives())?;
        Ok(())
    }

    fn value_b_three_lives(&self) -> f64 {
        3.0
    }

    async fn run_b_send_status(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_status_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_status_text(&self) -> String {
        format!("{}{}", self.value_b_coins_label(), self.value_b_coins_text())
    }

    fn value_b_coins_label(&self) -> String {
        "Coins: ".to_string()
    }

    fn value_b_coins_text(&self) -> String {
        format!("{}", self.value_b_coins_now())
    }

    fn value_b_coins_now(&self) -> f64 {
        self.database.coins(&self.current_user.id.to_string())
    }

    async fn run_b_save_score(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let key = self.value_b_rank_key();
        let value = self.value_b_rank_name();
        self.database.set(&key, &value, self.value_b_rank_xp())?;
        self.run_b_send_rank(transport).await?;
        Ok(())
    }

    fn value_b_rank_key(&self) -> String {
        self.current_user.id.to_string()
    }

    fn value_b_rank_name(&self) -> String {
        (self.value_b_rank_user()).name.clone()
    }

    fn value_b_rank_user(&self) -> User {
        self.current_user.clone()
    }

    fn value_b_rank_xp(&self) -> f64 {
        self.database.xp(&self.current_user.id.to_string())
    }

    async fn run_b_send_rank(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_rank_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_rank_text(&self) -> String {
        format!("{}{}", self.value_b_rank_label(), self.value_b_rank_number_text())
    }

    fn value_b_rank_label(&self) -> String {
        "Your rank: ".to_string()
    }

    fn value_b_rank_number_text(&self) -> String {
        format!("{}", self.value_b_rank_value())
    }

    fn value_b_rank_value(&self) -> f64 {
        self.database.rank(&self.value_b_rank_key_2()) as f64
    }

    fn value_b_rank_key_2(&self) -> String {
        self.current_user.id.to_string()
    }

}
