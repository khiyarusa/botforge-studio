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
