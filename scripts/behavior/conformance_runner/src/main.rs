//! Runs the shared behavior scenario against the generated Rust example.
//! Prints JSON matching scripts/behavior/run_python_scenario.py.

use std::env;
use std::fs;
use std::sync::Mutex;

use async_trait::async_trait;
use serde_json::{json, Value};
use conformance_bot::{BotResult, Logic, SendOptions, Transport, User};

struct SentMessage {
    text: String,
    buttons: Vec<String>,
}

struct FakeTelegramTransport {
    messages: Mutex<Vec<SentMessage>>,
}

impl FakeTelegramTransport {
    fn new() -> Self {
        Self {
            messages: Mutex::new(Vec::new()),
        }
    }

    fn take_messages(&self) -> Vec<SentMessage> {
        std::mem::take(&mut *self.messages.lock().expect("transport lock"))
    }
}

#[async_trait]
impl Transport for FakeTelegramTransport {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {
        self.messages
            .lock()
            .expect("transport lock")
            .push(SentMessage {
                text: text.to_string(),
                buttons: options
                    .buttons
                    .iter()
                    .map(|button| button.text.clone())
                    .collect(),
            });
        Ok(())
    }
}

async fn run(scenario_path: &str) -> Result<Value, String> {
    let scenario_text = fs::read_to_string(scenario_path)
        .map_err(|error| format!("could not read scenario: {error}"))?;
    let scenario: Value = serde_json::from_str(&scenario_text)
        .map_err(|error| format!("invalid scenario JSON: {error}"))?;
    let steps = scenario
        .get("steps")
        .and_then(Value::as_array)
        .ok_or_else(|| "scenario has no steps array".to_string())?;

    let mut logic = Logic::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    let mut results = Vec::new();

    for step in steps {
        let input = step
            .get("input")
            .and_then(Value::as_str)
            .ok_or_else(|| "scenario step is missing input".to_string())?;
        let transport = FakeTelegramTransport::new();
        logic
            .handle_message(input, user.clone(), &transport, false, None)
            .await
            .map_err(|error| format!("handler failed for {input}: {error}"))?;
        let messages = transport.take_messages();
        let replies: Vec<String> = messages
            .iter()
            .map(|message| message.text.clone())
            .collect();
        let buttons: Vec<Vec<String>> = messages
            .iter()
            .map(|message| message.buttons.clone())
            .collect();
        if let Some(expected) = step.get("expect").and_then(Value::as_str) {
            let lower = expected.to_lowercase();
            if !replies
                .iter()
                .any(|reply| reply.to_lowercase().contains(&lower))
            {
                return Err(format!(
                    "Rust scenario expectation failed for {input}: expected {expected}, got {replies:?}"
                ));
            }
        }
        results.push(json!({
            "input": input,
            "replies": replies,
            "buttons": buttons,
            "variables": &logic.variables,
            "tables": &logic.tables,
        }));
    }

    Ok(Value::Array(results))
}

#[tokio::main]
async fn main() {
    let args: Vec<String> = env::args().collect();
    if args.len() != 2 {
        eprintln!("usage: botforge-parity-runner <scenario-json>");
        std::process::exit(2);
    }
    match run(&args[1]).await {
        Ok(results) => {
            println!("{}", serde_json::to_string(&results).unwrap_or_default());
        }
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(1);
        }
    }
}
