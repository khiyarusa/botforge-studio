// Behavior tests generated from the project IR. They use a fake Telegram transport.
use shop_store::{BotResult, Database, Logic, SendOptions, Transport, User};
use async_trait::async_trait;
use std::sync::Mutex;

#[derive(Debug, Clone, PartialEq, Eq)]
struct SentMessage {
    text: String,
    buttons: Vec<String>,
    reply_to: Option<String>,
}

struct FakeTelegramTransport {
    messages: Mutex<Vec<SentMessage>>,
}

impl FakeTelegramTransport {
    fn new() -> Self {
        Self { messages: Mutex::new(Vec::new()) }
    }

    fn messages(&self) -> Vec<SentMessage> {
        self.messages.lock().expect("transport lock").clone()
    }
}

#[async_trait]
impl Transport for FakeTelegramTransport {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {
        self.messages.lock().expect("transport lock").push(SentMessage {
            text: text.to_string(),
            buttons: options.buttons.iter().map(|button| button.text.clone()).collect(),
            reply_to: options.reply_to.clone(),
        });
        Ok(())
    }
    async fn send_mini_app(&self, text: &str, _url: &str, button: &str) -> BotResult<()> {
        self.messages.lock().expect("transport lock").push(SentMessage {
            text: text.to_string(),
            buttons: vec![button.to_string()],
            reply_to: None,
        });
        Ok(())
    }
}

#[tokio::test]
async fn project_logic_starts() {
    let logic = Logic::with_database(":memory:");
    assert_eq!(logic.variables.len(), 0);
}

#[tokio::test]
async fn admin_stats_backup_and_segments_work_locally() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User { id: 42, name: "Mina".to_string(), username: "mina_test".to_string(), is_admin: true };
    logic.handle_message("hello", user, &transport, false, None).await.expect("handler");
    logic.record_error("bad token 123456789:ABCDEFGHIJKLMNOPQRSTUV");
    let stats: serde_json::Value = serde_json::from_str(&logic.admin_stats_json()).unwrap();
    assert_eq!(stats["updates"], 1);
    assert_eq!(stats["users"], 1);
    assert_eq!(stats["errors"], 1);
    assert_eq!(logic.admin_recipient_total("users"), 1);
    assert_eq!(logic.admin_recipient_total("admins"), 1);
    assert_eq!(logic.admin_recipients("all", 0, 25), vec!["42".to_string()]);
    let backup = logic.admin_backup_json();
    assert!(backup.contains("\"project\""));
    assert!(!backup.contains("ABCDEFGHIJKLMNOPQRSTUV"));
    assert!(logic.restore_backup_json(&backup));
    assert!(!logic.restore_backup_json("{ nope"));
    assert!(logic.restore_backup_json(r#"{"variables":{"restore_check":3},"tables":{"restore_k":"ok"}}"#));
    assert_eq!(logic.variables.get("restore_check"), Some(&3.0));
    assert_eq!(logic.tables.get("restore_k").map(String::as_str), Some("ok"));
}

#[test]
fn database_data_store() {
    let db = Database::open(":memory:").expect("open database");
    db.set("p1", "Mina", 12.0).expect("set p1");
    db.set("p2", "Ali", 20.0).expect("set p2");
    db.update("p1", "Mina", 30.0).expect("update p1");
    assert_eq!(db.get("p1"), "Mina");
    assert_eq!(db.count(), 2);
    assert_eq!(db.sort("desc"), vec!["p1".to_string(), "p2".to_string()]);
    assert_eq!(db.rank("p1"), 1);
    assert_eq!(db.rank("p2"), 2);
    db.delete("p2").expect("delete p2");
    assert_eq!(db.count(), 1);
    db.clear().expect("clear");
    assert_eq!(db.count(), 0);
}

#[test]
fn economy_is_atomic_and_replay_safe() {
    let db = Database::open(":memory:").expect("open database");
    assert!(db.reward_once("u1", "mission", 10.0).expect("reward"));
    assert!(!db.reward_once("u1", "mission", 10.0).expect("replay"));
    assert!(db.daily_reward("u1", 5.0).expect("daily"));
    assert!(!db.daily_reward("u1", 5.0).expect("daily replay"));
    assert_eq!(db.coins("u1"), 15.0);
    assert!(db.buy("u1", "apple", 10.0).expect("buy"));
    assert!(!db.buy("u1", "apple", 10.0).expect("double spend"));
    assert_eq!(db.coins("u1"), 5.0);
    assert_eq!(db.inventory_count("u1", "apple"), 1.0);
    db.inventory_add("u1", "key", 2.0).expect("add item");
    assert_eq!(db.inventory_count("u1", "key"), 2.0);
    assert!(db.inventory_remove("u1", "key", 1.0).expect("remove item"));
    assert!(!db.inventory_remove("u1", "key", 5.0).expect("remove too many"));
    assert_eq!(db.inventory_count("u1", "key"), 1.0);
    db.add_xp("u1", 150.0).expect("add xp");
    assert_eq!(db.level("u1"), 2.0);
    db.set_lives("u1", 2.0).expect("set lives");
    assert_eq!(db.lives("u1"), 2.0);
    assert_eq!(db.sales_report(), "orders=1, revenue=10, paid=1");
    assert!(db.last_receipt("u1").contains("apple"));
    db.set_payment_status("u1", "pending").expect("status");
    assert_eq!(db.last_payment_status("u1"), "pending");
}

#[tokio::test]
async fn event_1_evt_daily() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/daily", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Daily 100 coins added (once per day).".to_string()]);
}

#[tokio::test]
async fn event_2_evt_mission() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/mission", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Mission reward: 20 coins (once).".to_string()]);
}

#[tokio::test]
async fn event_3_evt_shop() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/shop", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Choose an item:".to_string()]);
}

#[tokio::test]
async fn event_4_evt_apple() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("Apple (10)", user, &transport, true, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_5_evt_potion() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("Potion (25)", user, &transport, true, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_6_evt_use() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/use", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Used one Apple from your bag.".to_string()]);
}

#[tokio::test]
async fn event_7_evt_bag() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/bag", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_8_evt_pay() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/pay", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Payment status updated to paid.".to_string()]);
}

#[tokio::test]
async fn event_9_evt_status() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/status", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_10_evt_sales() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/sales", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}
