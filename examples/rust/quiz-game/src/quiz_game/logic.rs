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
