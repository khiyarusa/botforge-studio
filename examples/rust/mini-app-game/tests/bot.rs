// Behavior tests generated from the project IR. They use a fake Telegram transport.
use coin_dash_mini_app::{BotResult, Logic, SendOptions, Transport, User};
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
    let logic = Logic::new();
    assert_eq!(logic.variables.len(), 0);
}

#[tokio::test]
async fn admin_stats_backup_and_segments_work_locally() {
    let mut logic = Logic::new();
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
fn mini_app_data_is_validated() {
    assert_eq!(Logic::validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":42,\"duration\":15}"), 42.0);
    assert_eq!(Logic::validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":0,\"duration\":5}"), 0.0);
    assert_eq!(Logic::validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":-1,\"duration\":15}"), 0.0);
    assert_eq!(Logic::validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":100001,\"duration\":15}"), 0.0);
    assert_eq!(Logic::validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":1.5,\"duration\":15}"), 0.0);
    assert_eq!(Logic::validate_mini_app_data("{\"v\":2,\"game\":\"tap\",\"score\":5,\"duration\":15}"), 0.0);
    assert_eq!(Logic::validate_mini_app_data("{\"v\":1,\"game\":\"other\",\"score\":5,\"duration\":15}"), 0.0);
    assert_eq!(Logic::validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":5,\"duration\":121}"), 0.0);
    assert_eq!(Logic::validate_mini_app_data("not-json"), 0.0);
    assert_eq!(Logic::validate_mini_app_data(&"x".repeat(3000)), 0.0);
}

#[tokio::test]
async fn event_1_evt_play() {
    let mut logic = Logic::new();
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
    assert_eq!(texts, vec!["Tap the coin inside Telegram and send your score!".to_string()]);
}

#[tokio::test]
async fn event_2_evt_mini_app() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("[mini_app]", user, &transport, false, Some("{\"v\":1,\"game\":\"tap\",\"score\":7,\"duration\":15}"))
        .await
        .expect("handler");
    let _messages = transport.messages();
}
