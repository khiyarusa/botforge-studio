// Bot logic generated from BotForge Studio IR. Edit it freely.
use std::collections::BTreeMap;
use crate::json_automation::runtime::{BotResult, IncomingMessage, SendOptions, Transport, User};

pub struct Logic {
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
        if !is_button && !is_mini_app && command == "/read" {
            self.run_b_read_send(transport).await?;
        }
        if !is_button && !is_mini_app && command == "/make" {
            self.run_b_make_send(transport).await?;
        }
        Ok(())
    }

    async fn run_b_read_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_read_text();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_read_text(&self) -> String {
        format!("{}{}", self.value_b_read_prefix(), self.value_b_read_value())
    }

    fn value_b_read_prefix(&self) -> String {
        "Name: ".to_string()
    }

    fn value_b_read_value(&self) -> String {
        let json_text = self.value_b_read_json();
        let json_path = self.value_b_read_path();
        let mut value = match serde_json::from_str::<serde_json::Value>(&json_text) {
            Ok(value) => value,
            Err(_) => return String::new(),
        };
        for part in json_path.split('.') {
            if part.is_empty() {
                continue;
            }
            value = match value {
                serde_json::Value::Array(items) => part.parse::<usize>().ok().and_then(|index| items.get(index).cloned()).unwrap_or(serde_json::Value::Null),
                serde_json::Value::Object(map) => map.get(part).cloned().unwrap_or(serde_json::Value::Null),
                _ => serde_json::Value::Null,
            };
            if value.is_null() {
                break;
            }
        }
        match value {
            serde_json::Value::Null => String::new(),
            serde_json::Value::String(text) => text,
            other => other.to_string(),
        }
    }

    fn value_b_read_json(&self) -> String {
        let key = self.value_b_read_key();
        let value = self.value_b_read_name();
        let mut map = serde_json::Map::new();
        map.insert(key, serde_json::Value::String(value));
        serde_json::Value::Object(map).to_string()
    }

    fn value_b_read_key(&self) -> String {
        "name".to_string()
    }

    fn value_b_read_name(&self) -> String {
        "Mina".to_string()
    }

    fn value_b_read_path(&self) -> String {
        "name".to_string()
    }

    async fn run_b_make_send(&mut self, transport: &dyn Transport) -> BotResult<()> {
        let _ = transport;
        let text = self.value_b_make_json_value();
        transport.send_message(&text, &SendOptions::default()).await?;
        Ok(())
    }

    fn value_b_make_json_value(&self) -> String {
        let key = self.value_b_make_key();
        let value = self.value_b_make_value();
        let mut map = serde_json::Map::new();
        map.insert(key, serde_json::Value::String(value));
        serde_json::Value::Object(map).to_string()
    }

    fn value_b_make_key(&self) -> String {
        "reply".to_string()
    }

    fn value_b_make_value(&self) -> String {
        "Hello from blocks".to_string()
    }

}
