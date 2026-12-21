use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Instant;

use async_trait::async_trait;
use serde_json::json;
use welcome_bot::{BotResult, Logic, SendOptions, Transport, User};

struct FakeTransport {
    messages: AtomicU64,
}

#[async_trait]
impl Transport for FakeTransport {
    async fn send_message(&self, _text: &str, _options: &SendOptions) -> BotResult<()> {
        self.messages.fetch_add(1, Ordering::Relaxed);
        Ok(())
    }
    async fn send_mini_app(&self, _text: &str, _url: &str, _button: &str) -> BotResult<()> {
        Ok(())
    }
}

fn cpu_ticks() -> u64 {
    let Ok(stat) = std::fs::read_to_string("/proc/self/stat") else {
        return 0;
    };
    let Some(close) = stat.rfind(')') else {
        return 0;
    };
    let fields: Vec<&str> = stat[close + 2..].split_whitespace().collect();
    let utime = fields.get(11).and_then(|v| v.parse::<u64>().ok()).unwrap_or(0);
    let stime = fields.get(12).and_then(|v| v.parse::<u64>().ok()).unwrap_or(0);
    utime + stime
}

fn peak_rss_kb() -> u64 {
    let Ok(status) = std::fs::read_to_string("/proc/self/status") else {
        return 0;
    };
    status
        .lines()
        .find_map(|line| {
            line.strip_prefix("VmHWM:")
                .and_then(|rest| rest.split_whitespace().next())
                .and_then(|value| value.parse::<u64>().ok())
        })
        .unwrap_or(0)
}

#[tokio::main]
async fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 2 {
        eprintln!("usage: botforge-load-runner <updates>");
        std::process::exit(2);
    }
    let updates: u64 = args[1].parse().unwrap_or(0);
    let mut logic = Logic::new();
    let user = User {
        id: 1,
        name: "Mina".to_string(),
        username: "mina_test".to_string(),
        is_admin: false,
    };
    let transport = FakeTransport {
        messages: AtomicU64::new(0),
    };
    for _ in 0..50 {
        logic
            .handle_message("/start", user.clone(), &transport, false, None)
            .await
            .expect("warmup update handled");
    }
    transport.messages.store(0, Ordering::Relaxed);
    let cpu_before = cpu_ticks();
    let started = Instant::now();
    for _ in 0..updates {
        logic
            .handle_message("/start", user.clone(), &transport, false, None)
            .await
            .expect("update handled");
    }
    let elapsed_ms = started.elapsed().as_secs_f64() * 1000.0;
    let ticks = cpu_ticks().saturating_sub(cpu_before);
    let cpu_ms = ticks as f64 * 10.0;
    let output = json!({
        "backend": "rust",
        "updates": updates,
        "wallMs": (elapsed_ms * 1000.0).round() / 1000.0,
        "cpuMs": (cpu_ms * 1000.0).round() / 1000.0,
        "msPerUpdate": (elapsed_ms * 10000.0 / updates as f64).round() / 10000.0,
        "peakRssKb": peak_rss_kb(),
        "messages": transport.messages.load(Ordering::Relaxed),
    });
    println!("{output}");
}
