// Behavior tests generated from the project IR. They use a fake Telegram transport.
use conformance_bot::{BotResult, Logic, SendOptions, Transport, User};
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
async fn event_1_c001_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c001", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 001".to_string()]);
}

#[tokio::test]
async fn event_2_c002_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c002", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_3_c003_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c003", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_4_c004_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c004", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 004".to_string()]);
}

#[tokio::test]
async fn event_5_c005_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c005", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_6_c006_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c006", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_7_c007_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c007", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_8_c008_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c008", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_9_c009_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c009", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 009".to_string()]);
}

#[tokio::test]
async fn event_10_c010_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c010", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_11_c011_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c011", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_12_c012_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c012", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 012".to_string()]);
}

#[tokio::test]
async fn event_13_c013_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c013", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_14_c014_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c014", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_15_c015_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c015", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_16_c016_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c016", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_17_c017_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c017", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 017".to_string()]);
}

#[tokio::test]
async fn event_18_c018_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c018", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_19_c019_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c019", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_20_c020_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c020", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 020".to_string()]);
}

#[tokio::test]
async fn event_21_c021_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c021", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_22_c022_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c022", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_23_c023_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c023", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_24_c024_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c024", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_25_c025_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c025", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 025".to_string()]);
}

#[tokio::test]
async fn event_26_c026_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c026", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_27_c027_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c027", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_28_c028_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c028", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 028".to_string()]);
}

#[tokio::test]
async fn event_29_c029_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c029", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_30_c030_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c030", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_31_c031_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c031", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_32_c032_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c032", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_33_c033_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c033", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 033".to_string()]);
}

#[tokio::test]
async fn event_34_c034_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c034", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_35_c035_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c035", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_36_c036_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c036", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 036".to_string()]);
}

#[tokio::test]
async fn event_37_c037_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c037", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_38_c038_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c038", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_39_c039_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c039", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_40_c040_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c040", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_41_c041_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c041", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 041".to_string()]);
}

#[tokio::test]
async fn event_42_c042_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c042", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_43_c043_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c043", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_44_c044_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c044", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 044".to_string()]);
}

#[tokio::test]
async fn event_45_c045_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c045", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_46_c046_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c046", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_47_c047_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c047", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_48_c048_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c048", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_49_c049_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c049", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 049".to_string()]);
}

#[tokio::test]
async fn event_50_c050_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c050", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_51_c051_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c051", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_52_c052_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c052", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 052".to_string()]);
}

#[tokio::test]
async fn event_53_c053_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c053", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_54_c054_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c054", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_55_c055_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c055", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_56_c056_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c056", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_57_c057_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c057", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 057".to_string()]);
}

#[tokio::test]
async fn event_58_c058_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c058", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_59_c059_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c059", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_60_c060_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c060", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 060".to_string()]);
}

#[tokio::test]
async fn event_61_c061_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c061", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_62_c062_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c062", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_63_c063_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c063", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_64_c064_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c064", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_65_c065_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c065", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 065".to_string()]);
}

#[tokio::test]
async fn event_66_c066_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c066", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_67_c067_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c067", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_68_c068_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c068", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 068".to_string()]);
}

#[tokio::test]
async fn event_69_c069_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c069", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_70_c070_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c070", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_71_c071_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c071", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_72_c072_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c072", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_73_c073_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c073", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 073".to_string()]);
}

#[tokio::test]
async fn event_74_c074_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c074", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_75_c075_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c075", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_76_c076_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c076", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 076".to_string()]);
}

#[tokio::test]
async fn event_77_c077_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c077", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_78_c078_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c078", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_79_c079_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c079", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_80_c080_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c080", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_81_c081_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c081", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 081".to_string()]);
}

#[tokio::test]
async fn event_82_c082_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c082", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_83_c083_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c083", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_84_c084_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c084", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 084".to_string()]);
}

#[tokio::test]
async fn event_85_c085_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c085", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_86_c086_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c086", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_87_c087_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c087", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_88_c088_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c088", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_89_c089_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c089", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 089".to_string()]);
}

#[tokio::test]
async fn event_90_c090_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c090", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_91_c091_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c091", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_92_c092_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c092", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 092".to_string()]);
}

#[tokio::test]
async fn event_93_c093_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c093", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_94_c094_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c094", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_95_c095_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c095", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_96_c096_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c096", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_97_c097_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c097", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 097".to_string()]);
}

#[tokio::test]
async fn event_98_c098_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c098", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_99_c099_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c099", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_100_c100_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c100", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 100".to_string()]);
}

#[tokio::test]
async fn event_101_c101_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c101", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_102_c102_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c102", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_103_c103_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c103", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_104_c104_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c104", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_105_c105_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c105", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 105".to_string()]);
}

#[tokio::test]
async fn event_106_c106_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c106", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_107_c107_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c107", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_108_c108_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c108", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 108".to_string()]);
}

#[tokio::test]
async fn event_109_c109_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c109", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_110_c110_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c110", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_111_c111_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c111", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_112_c112_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c112", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_113_c113_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c113", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 113".to_string()]);
}

#[tokio::test]
async fn event_114_c114_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c114", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_115_c115_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c115", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_116_c116_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c116", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 116".to_string()]);
}

#[tokio::test]
async fn event_117_c117_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c117", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_118_c118_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c118", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_119_c119_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c119", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_120_c120_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c120", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_121_c121_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c121", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 121".to_string()]);
}

#[tokio::test]
async fn event_122_c122_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c122", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_123_c123_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c123", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_124_c124_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c124", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 124".to_string()]);
}

#[tokio::test]
async fn event_125_c125_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c125", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_126_c126_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c126", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_127_c127_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c127", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_128_c128_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c128", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_129_c129_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c129", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 129".to_string()]);
}

#[tokio::test]
async fn event_130_c130_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c130", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_131_c131_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c131", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_132_c132_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c132", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 132".to_string()]);
}

#[tokio::test]
async fn event_133_c133_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c133", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_134_c134_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c134", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_135_c135_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c135", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_136_c136_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c136", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_137_c137_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c137", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 137".to_string()]);
}

#[tokio::test]
async fn event_138_c138_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c138", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_139_c139_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c139", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_140_c140_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c140", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 140".to_string()]);
}

#[tokio::test]
async fn event_141_c141_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c141", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_142_c142_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c142", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_143_c143_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c143", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_144_c144_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c144", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_145_c145_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c145", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 145".to_string()]);
}

#[tokio::test]
async fn event_146_c146_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c146", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_147_c147_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c147", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_148_c148_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c148", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 148".to_string()]);
}

#[tokio::test]
async fn event_149_c149_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c149", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_150_c150_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c150", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_151_c151_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c151", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_152_c152_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c152", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_153_c153_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c153", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 153".to_string()]);
}

#[tokio::test]
async fn event_154_c154_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c154", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_155_c155_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c155", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_156_c156_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c156", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 156".to_string()]);
}

#[tokio::test]
async fn event_157_c157_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c157", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_158_c158_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c158", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_159_c159_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c159", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_160_c160_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c160", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_161_c161_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c161", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 161".to_string()]);
}

#[tokio::test]
async fn event_162_c162_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c162", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_163_c163_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c163", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_164_c164_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c164", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 164".to_string()]);
}

#[tokio::test]
async fn event_165_c165_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c165", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_166_c166_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c166", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_167_c167_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c167", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_168_c168_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c168", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_169_c169_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c169", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 169".to_string()]);
}

#[tokio::test]
async fn event_170_c170_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c170", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_171_c171_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c171", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_172_c172_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c172", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 172".to_string()]);
}

#[tokio::test]
async fn event_173_c173_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c173", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_174_c174_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c174", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_175_c175_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c175", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_176_c176_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c176", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_177_c177_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c177", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 177".to_string()]);
}

#[tokio::test]
async fn event_178_c178_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c178", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_179_c179_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c179", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_180_c180_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c180", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 180".to_string()]);
}

#[tokio::test]
async fn event_181_c181_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c181", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_182_c182_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c182", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_183_c183_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c183", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_184_c184_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c184", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_185_c185_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c185", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 185".to_string()]);
}

#[tokio::test]
async fn event_186_c186_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c186", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_187_c187_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c187", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_188_c188_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c188", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 188".to_string()]);
}

#[tokio::test]
async fn event_189_c189_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c189", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_190_c190_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c190", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_191_c191_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c191", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_192_c192_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c192", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_193_c193_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c193", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 193".to_string()]);
}

#[tokio::test]
async fn event_194_c194_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c194", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_195_c195_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c195", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_196_c196_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c196", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 196".to_string()]);
}

#[tokio::test]
async fn event_197_c197_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c197", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_198_c198_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c198", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_199_c199_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c199", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_200_c200_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c200", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_201_c201_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c201", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 201".to_string()]);
}

#[tokio::test]
async fn event_202_c202_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c202", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_203_c203_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c203", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_204_c204_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c204", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 204".to_string()]);
}

#[tokio::test]
async fn event_205_c205_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c205", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_206_c206_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c206", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_207_c207_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c207", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_208_c208_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c208", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_209_c209_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c209", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 209".to_string()]);
}

#[tokio::test]
async fn event_210_c210_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c210", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_211_c211_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c211", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_212_c212_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c212", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 212".to_string()]);
}

#[tokio::test]
async fn event_213_c213_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c213", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_214_c214_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c214", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_215_c215_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c215", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_216_c216_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c216", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_217_c217_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c217", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 217".to_string()]);
}

#[tokio::test]
async fn event_218_c218_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c218", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_219_c219_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c219", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_220_c220_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c220", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 220".to_string()]);
}

#[tokio::test]
async fn event_221_c221_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c221", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_222_c222_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c222", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_223_c223_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c223", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_224_c224_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c224", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_225_c225_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c225", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 225".to_string()]);
}

#[tokio::test]
async fn event_226_c226_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c226", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_227_c227_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c227", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_228_c228_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c228", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 228".to_string()]);
}

#[tokio::test]
async fn event_229_c229_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c229", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_230_c230_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c230", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_231_c231_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c231", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_232_c232_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c232", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_233_c233_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c233", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Reply 233".to_string()]);
}

#[tokio::test]
async fn event_234_c234_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c234", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_235_c235_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c235", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_236_c236_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c236", user, &transport, false, None)
        .await
        .expect("handler");
    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();
    assert_eq!(texts, vec!["Table 236".to_string()]);
}

#[tokio::test]
async fn event_237_c237_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c237", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_238_c238_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c238", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_239_c239_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c239", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}

#[tokio::test]
async fn event_240_c240_evt() {
    let mut logic = Logic::new();
    let transport = FakeTelegramTransport::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    logic
        .handle_message("/c240", user, &transport, false, None)
        .await
        .expect("handler");
    let _messages = transport.messages();
}
