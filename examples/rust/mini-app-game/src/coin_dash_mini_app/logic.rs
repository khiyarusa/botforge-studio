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
