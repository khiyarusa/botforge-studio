// Behavior tests generated from the project IR. They use a fake Telegram transport.
use ai_assistant::{BotResult, Logic, SendOptions, Transport, User};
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

#[tokio::test]
async fn external_services_fail_safely() {
    std::env::set_var("BOTFORGE_OFFLINE", "1");
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/ask", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_1_evt_start() {
    let mut logic = Logic::new();
    std::env::set_var("BOTFORGE_OFFLINE", "1");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/start", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["AI assistant ready. Try /ask, /summary, /translate or /classify.".to_string()]);
}

#[tokio::test]
async fn event_2_evt_ask() {
    let mut logic = Logic::new();
    std::env::set_var("BOTFORGE_OFFLINE", "1");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/ask", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_3_evt_summary() {
    let mut logic = Logic::new();
    std::env::set_var("BOTFORGE_OFFLINE", "1");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/summary", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_4_evt_translate() {
    let mut logic = Logic::new();
    std::env::set_var("BOTFORGE_OFFLINE", "1");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/translate", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_5_evt_classify() {
    let mut logic = Logic::new();
    std::env::set_var("BOTFORGE_OFFLINE", "1");
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/classify", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}
