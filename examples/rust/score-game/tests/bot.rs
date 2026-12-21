// Behavior tests generated from the project IR. They use a fake Telegram transport.
use score_game::{BotResult, Database, Logic, SendOptions, Transport, User};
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
fn database_migration_keeps_old_data() {
    let db = Database::open_unmigrated(":memory:").expect("open database");
    db.migrate_until(2).expect("early migrations");
    db.execute_batch("INSERT INTO \"players\" (\"id\", \"name\", \"score\") VALUES ('legacy', 'name', 7)").expect("insert legacy row");
    db.migrate().expect("finish migrations");
    let value = db.fetch_text("SELECT CAST(\"id\" AS TEXT) FROM \"players\" WHERE \"id\" = 'legacy'").expect("legacy row");
    assert_eq!(value, "legacy");
    assert!(db.column_names("players").iter().any(|name| name == "note"));
}

#[tokio::test]
async fn event_1_evt_play() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/play", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Score saved as 10!".to_string()]);
}

#[tokio::test]
async fn event_2_evt_add() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("Add 5", user, &transport, true, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Score updated to 15!".to_string()]);
}

#[tokio::test]
async fn event_3_evt_rank() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("Show rank", user, &transport, true, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_4_evt_status() {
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
async fn event_5_evt_sort() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/leaders", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_6_evt_remove() {
    let mut logic = Logic::with_database(":memory:");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/remove", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Score removed.".to_string()]);
}
