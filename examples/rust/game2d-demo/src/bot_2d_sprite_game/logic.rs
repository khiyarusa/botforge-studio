// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;

#[derive(Clone)]
struct Sprite {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}
use crate::bot_2d_sprite_game::runtime::{BotResult, IncomingMessage, SendOptions, Transport, User};

pub struct Logic {
    #[allow(dead_code)]
    scene_background: String,
    #[allow(dead_code)]
    sprites: BTreeMap<String, Sprite>,
    #[allow(dead_code)]
    scene_score: f64,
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
            scene_background: "#fff8f2".to_string(),
            sprites: BTreeMap::new(),
            scene_score: 0.0,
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
            self.run_b_scene_bg(transport).await?;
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
            "project": "2D sprite game", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self.recent_errors, "database": serde_json::Value::Null
        }).to_string()
    }


    async fn run_b_scene_bg(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.scene_background = "#10162a".to_string();
        self.run_b_create_hero(transport).await?;
        Ok(())
    }

    async fn run_b_create_hero(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let sprite_x = self.value_b_hero_x();
        let sprite_y = self.value_b_hero_y();
        self.sprites.insert("hero".to_string(), Sprite { x: sprite_x, y: sprite_y, width: 10.0, height: 10.0 });
        self.run_b_create_coin(transport).await?;
        Ok(())
    }

    fn value_b_hero_x(&self) -> f64 {
        0.0
    }

    fn value_b_hero_y(&self) -> f64 {
        0.0
    }

    async fn run_b_create_coin(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let sprite_x = self.value_b_coin_x();
        let sprite_y = self.value_b_coin_y();
        self.sprites.insert("coin".to_string(), Sprite { x: sprite_x, y: sprite_y, width: 10.0, height: 10.0 });
        self.run_b_move_hero(transport).await?;
        Ok(())
    }

    fn value_b_coin_x(&self) -> f64 {
        8.0
    }

    fn value_b_coin_y(&self) -> f64 {
        0.0
    }

    async fn run_b_move_hero(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let sprite_dx = self.value_b_move_dx();
        let sprite_dy = self.value_b_move_dy();
        let sprite = self.sprites.entry("hero".to_string()).or_insert_with(|| Sprite { x: 0.0, y: 0.0, width: 16.0, height: 16.0 });
        sprite.x += sprite_dx;
        sprite.y += sprite_dy;
        self.run_b_touch_if(transport).await?;
        Ok(())
    }

    fn value_b_move_dx(&self) -> f64 {
        10.0
    }

    fn value_b_move_dy(&self) -> f64 {
        0.0
    }

    async fn run_b_touch_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_touch_cond() {
            self.run_b_add_score(transport).await?;
        }
        self.run_b_status_send(transport).await?;
        Ok(())
    }

    fn value_b_touch_cond(&self) -> bool {
        let first = self.sprites.get("hero");
        let second = self.sprites.get("coin");
        match (first, second) {
            (Some(a), Some(b)) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y,
            _ => false,
        }
    }

    async fn run_b_add_score(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.scene_score += self.value_b_score_points();
        self.run_b_score_send(transport).await?;
        Ok(())
    }

    fn value_b_score_points(&self) -> f64 {
        1.0
    }

    async fn run_b_score_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_score_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_score_text(&self) -> String {
        format!("{}{}", self.value_b_score_prefix(), self.value_b_score_number())
    }

    fn value_b_score_prefix(&self) -> String {
        "Score: ".to_string()
    }

    fn value_b_score_number(&self) -> String {
        format!("{}", self.value_b_score_value())
    }

    fn value_b_score_value(&self) -> f64 {
        self.scene_score
    }

    async fn run_b_status_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_status_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_status_text(&self) -> String {
        format!("{}{}", self.value_b_status_prefix(), self.value_b_status_number())
    }

    fn value_b_status_prefix(&self) -> String {
        "Hero x: ".to_string()
    }

    fn value_b_status_number(&self) -> String {
        format!("{}", self.value_b_hero_pos())
    }

    fn value_b_hero_pos(&self) -> f64 {
        self.sprites.get("hero").map(|sprite| sprite.x).unwrap_or(0.0)
    }

}
