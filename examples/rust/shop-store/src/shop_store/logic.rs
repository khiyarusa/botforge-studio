// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;
use crate::shop_store::database::Database;
use crate::shop_store::runtime::{BotResult, Button, IncomingMessage, SendOptions, Transport, User};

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
        if !is_button && !is_mini_app && command == "/daily" {
            self.run_b_daily_reward(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/mission" {
            self.run_b_mission_reward(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/shop" {
            self.run_b_send_shop(transport).await?;
        }
        if !is_mini_app && is_button && text.trim().to_lowercase() == "apple (10)" {
            self.run_b_buy_apple(transport).await?;
        }
        if !is_mini_app && is_button && text.trim().to_lowercase() == "potion (25)" {
            self.run_b_buy_potion(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/use" {
            self.run_b_use_apple(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/bag" {
            self.run_b_send_bag(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/pay" {
            self.run_b_set_paid(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/status" {
            self.run_b_send_status(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/sales" {
            self.run_b_send_sales(transport).await?;
        }
        Ok(())
    }

    async fn run_b_daily_reward(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.daily_reward(&self.current_user.id.to_string(), self.value_b_daily_amount())?;
        self.run_b_send_daily(transport).await?;
        Ok(())
    }

    fn value_b_daily_amount(&self) -> f64 {
        100.0
    }

    async fn run_b_send_daily(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_daily_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_daily_text(&self) -> String {
        "Daily 100 coins added (once per day).".to_string()
    }

    async fn run_b_mission_reward(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.reward_once(&self.current_user.id.to_string(), "shop_mission_1", self.value_b_mission_amount())?;
        self.run_b_send_mission(transport).await?;
        Ok(())
    }

    fn value_b_mission_amount(&self) -> f64 {
        20.0
    }

    async fn run_b_send_mission(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_mission_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_mission_text(&self) -> String {
        "Mission reward: 20 coins (once).".to_string()
    }

    async fn run_b_send_shop(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_shop_text();
        let buttons: Vec<Button> = vec![
            Button { text: "Apple (10)".to_string(), payload: "Apple (10)".to_string() },
            Button { text: "Potion (25)".to_string(), payload: "Potion (25)".to_string() },
        ];
        let options = SendOptions { buttons, ..SendOptions::default() };
        transport.send_message(&text, &options).await?;
        Ok(())
    }

    fn value_b_shop_text(&self) -> String {
        "Choose an item:".to_string()
    }

    async fn run_b_buy_apple(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.last_purchase_ok = self.database.buy(&self.current_user.id.to_string(), "Apple", self.value_b_apple_price())?;
        self.run_b_apple_ok_if(transport).await?;
        Ok(())
    }

    fn value_b_apple_price(&self) -> f64 {
        10.0
    }

    async fn run_b_apple_ok_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_apple_ok() {
            self.run_b_send_apple_receipt(transport).await?;
        }
        self.run_b_apple_fail_if(transport).await?;
        Ok(())
    }

    fn value_b_apple_ok(&self) -> bool {
        self.last_purchase_ok
    }

    async fn run_b_send_apple_receipt(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_apple_receipt();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_apple_receipt(&self) -> String {
        self.database.last_receipt(&self.current_user.id.to_string())
    }

    async fn run_b_apple_fail_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_apple_not_ok() {
            self.run_b_send_apple_fail(transport).await?;
        }
        Ok(())
    }

    fn value_b_apple_not_ok(&self) -> bool {
        !(self.value_b_apple_ok_2())
    }

    fn value_b_apple_ok_2(&self) -> bool {
        self.last_purchase_ok
    }

    async fn run_b_send_apple_fail(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_apple_fail();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_apple_fail(&self) -> String {
        "Not enough coins for Apple.".to_string()
    }

    async fn run_b_buy_potion(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.last_purchase_ok = self.database.buy(&self.current_user.id.to_string(), "Potion", self.value_b_potion_price())?;
        self.run_b_potion_ok_if(transport).await?;
        Ok(())
    }

    fn value_b_potion_price(&self) -> f64 {
        25.0
    }

    async fn run_b_potion_ok_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_potion_ok() {
            self.run_b_send_potion_receipt(transport).await?;
        }
        self.run_b_potion_fail_if(transport).await?;
        Ok(())
    }

    fn value_b_potion_ok(&self) -> bool {
        self.last_purchase_ok
    }

    async fn run_b_send_potion_receipt(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_potion_receipt();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_potion_receipt(&self) -> String {
        self.database.last_receipt(&self.current_user.id.to_string())
    }

    async fn run_b_potion_fail_if(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        if self.value_b_potion_not_ok() {
            self.run_b_send_potion_fail(transport).await?;
        }
        Ok(())
    }

    fn value_b_potion_not_ok(&self) -> bool {
        !(self.value_b_potion_ok_2())
    }

    fn value_b_potion_ok_2(&self) -> bool {
        self.last_purchase_ok
    }

    async fn run_b_send_potion_fail(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_potion_fail();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_potion_fail(&self) -> String {
        "Not enough coins for Potion.".to_string()
    }

    async fn run_b_use_apple(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.inventory_remove(&self.current_user.id.to_string(), &self.value_b_use_item(), self.value_b_use_quantity())?;
        self.run_b_send_use(transport).await?;
        Ok(())
    }

    fn value_b_use_item(&self) -> String {
        "Apple".to_string()
    }

    fn value_b_use_quantity(&self) -> f64 {
        1.0
    }

    async fn run_b_send_use(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_use_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_use_text(&self) -> String {
        "Used one Apple from your bag.".to_string()
    }

    async fn run_b_send_bag(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_bag_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_bag_text(&self) -> String {
        format!("{}{}", self.value_b_bag_label(), self.value_b_bag_count_text())
    }

    fn value_b_bag_label(&self) -> String {
        "Apples in bag: ".to_string()
    }

    fn value_b_bag_count_text(&self) -> String {
        format!("{}", self.value_b_bag_count())
    }

    fn value_b_bag_count(&self) -> f64 {
        self.database.inventory_count(&self.current_user.id.to_string(), &self.value_b_bag_item())
    }

    fn value_b_bag_item(&self) -> String {
        "Apple".to_string()
    }

    async fn run_b_set_paid(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        self.database.set_payment_status(&self.current_user.id.to_string(), "paid")?;
        self.run_b_send_pay(transport).await?;
        Ok(())
    }

    async fn run_b_send_pay(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_pay_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_pay_text(&self) -> String {
        "Payment status updated to paid.".to_string()
    }

    async fn run_b_send_status(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_status_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_status_text(&self) -> String {
        format!("{}{}", self.value_b_status_label(), self.value_b_status_value_text())
    }

    fn value_b_status_label(&self) -> String {
        "Payment: ".to_string()
    }

    fn value_b_status_value_text(&self) -> String {
        self.database.last_payment_status(&self.current_user.id.to_string())
    }

    async fn run_b_send_sales(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_sales_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_sales_text(&self) -> String {
        self.database.sales_report()
    }

}
