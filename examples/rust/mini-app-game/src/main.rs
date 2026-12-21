// teloxide adapter: environment settings, polling or webhook, retries and logging.
use std::env;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{Html, IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use log::info;
use teloxide::prelude::*;
use teloxide::types::{
    CallbackQuery, ChatId, ChatPermissions, InlineKeyboardButton, InlineKeyboardMarkup,
    InputFile, KeyboardButton, KeyboardMarkup, MessageId, MessageReactionUpdated, PollAnswer,
    ReactionType, Recipient, UserId, WebAppInfo,
};
use teloxide::update_listeners;
use teloxide::update_listeners::webhooks;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::sync::Mutex;

use coin_dash_mini_app::{resolve_transport, BotError, BotResult, Logic, SendOptions, Transport, User};


struct AppState {
    logic: Mutex<Logic>,
    min_interval: Duration,
    seen_updates: Mutex<Vec<(String, Instant)>>,
}

const SEEN_UPDATE_LIMIT: usize = 4096;
const UPDATE_TTL: Duration = Duration::from_secs(86_400);

async fn is_duplicate_update(state: &AppState, key: &str) -> bool {
    if key.is_empty() {
        return false;
    }
    let mut seen = state.seen_updates.lock().await;
    let now = Instant::now();
    if seen
        .iter()
        .any(|(existing, at)| existing == key && now.duration_since(*at) < UPDATE_TTL)
    {
        return true;
    }
    seen.retain(|(_, at)| now.duration_since(*at) < UPDATE_TTL);
    seen.retain(|(existing, _)| existing != key);
    seen.push((key.to_string(), now));
    if seen.len() > SEEN_UPDATE_LIMIT {
        let overflow = seen.len() - SEEN_UPDATE_LIMIT;
        seen.drain(0..overflow);
    }
    false
}

fn recipient_from_text(chat_id: &str) -> Recipient {
    let trimmed = chat_id.trim();
    match trimmed.parse::<i64>() {
        Ok(id) => Recipient::Id(ChatId(id)),
        Err(_) => Recipient::ChannelUsername(trimmed.to_string()),
    }
}

#[derive(Clone)]
struct OpsState {
    state: Arc<AppState>,
    bot: Bot,
    started: Instant,
}

const ADMIN_PANEL_HTML: &str = r####"<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'" />
    <title>BotForge Admin</title>
    <style>
      :root { color-scheme: light dark; }
      * { box-sizing: border-box; }
      body { margin: 0; padding: 1.25rem; font-family: "Segoe UI", system-ui, sans-serif; background: #faf5f0; color: #2b2140; }
      main { max-width: 48rem; margin: 0 auto; display: grid; gap: 1rem; }
      section { padding: 1rem; border: 1px solid #e6d9d0; border-radius: 1rem; background: #fff; display: grid; gap: 0.65rem; }
      h1, h2 { margin: 0; }
      label { display: grid; gap: 0.25rem; font-weight: 650; font-size: 0.9rem; }
      input, select, textarea, button { font: inherit; border-radius: 0.65rem; border: 1px solid #d9cbc2; padding: 0.5rem 0.65rem; }
      button { cursor: pointer; font-weight: 700; background: #5b3fd6; color: #fff; border-color: #5b3fd6; }
      button.secondary { background: #fff; color: #2b2140; border-color: #d9cbc2; }
      .row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: end; }
      .row > label { flex: 1; min-width: 9rem; }
      pre { margin: 0; padding: 0.75rem; overflow: auto; border-radius: 0.65rem; background: #f4eee8; font-size: 0.82rem; }
      .analytics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: 0.5rem; }
      .metric { padding: 0.65rem; border-radius: 0.65rem; background: #f4eee8; }
      .metric strong { display: block; font-size: 1.25rem; }
      .bar { height: 0.55rem; border-radius: 999px; background: #5b3fd6; margin-top: 0.25rem; }
      p { margin: 0; color: #5e5275; font-size: 0.88rem; }
      .status { font-weight: 650; min-height: 1.3rem; }
    </style>
  </head>
  <body>
    <main>
      <h1>BotForge Admin</h1>
      <p>Read-only stats, segmented broadcasts and backups. The admin token from <code>BOTFORGE_ADMIN_TOKEN</code> stays only in this page's memory and is sent as a Bearer header.</p>
      <section>
        <label>Admin token <input id="token" type="password" autocomplete="off" placeholder="BOTFORGE_ADMIN_TOKEN" /></label>
        <div class="row">
          <button id="refresh" type="button">Refresh stats</button>
          <button id="backup" type="button" class="secondary">Download backup JSON</button>
          <label>Restore backup JSON <input id="restoreFile" type="file" accept="application/json" /></label>
          <button id="restore" type="button" class="secondary">Restore bot data</button>
        </div>
        <p id="status" class="status" role="status"></p>
        <pre id="stats">{}</pre>
      </section>
      <section>
        <h2>Analytics</h2>
        <p>Privacy-friendly DAU uses one-way hashed user ids; no message content is stored. Events and funnel steps are aggregated in local tables.</p>
        <div id="analytics" class="analytics-grid"><p>Refresh stats to load analytics.</p></div>
      </section>
      <section>
        <h2>Segmented broadcast</h2>
        <p>Segment examples: <code>all</code>, <code>users</code>, <code>admins</code>, <code>subscribers</code>, <code>tag:vip</code>. Messages are paced by the bot transport and sent in resumable slices.</p>
        <div class="row">
          <label>Segment <input id="segment" value="all" /></label>
          <label>Offset <input id="offset" type="number" min="0" value="0" /></label>
          <label>Limit <input id="limit" type="number" min="1" max="100" value="25" /></label>
        </div>
        <label>Message <textarea id="message" rows="3" maxlength="4096" placeholder="Short announcement..."></textarea></label>
        <div class="row">
          <button id="broadcast" type="button">Send broadcast slice</button>
        </div>
      </section>
    </main>
    <script>
      (() => {
        const tokenInput = document.getElementById("token");
        const statusEl = document.getElementById("status");
        const statsEl = document.getElementById("stats");
        const messageEl = document.getElementById("message");
        const segmentEl = document.getElementById("segment");
        const offsetEl = document.getElementById("offset");
        const limitEl = document.getElementById("limit");
        const analyticsEl = document.getElementById("analytics");
        const restoreFileEl = document.getElementById("restoreFile");
        const headers = (json) => {
          const headers = { Authorization: "Bearer " + tokenInput.value.trim() };
          if (json) headers["Content-Type"] = "application/json";
          return headers;
        };
        const show = (text) => { statusEl.textContent = text; };
        function metric(label, value, detail) {
          const box = document.createElement("div");
          box.className = "metric";
          const caption = document.createElement("span");
          caption.textContent = label;
          const strong = document.createElement("strong");
          strong.textContent = String(value);
          box.appendChild(caption);
          box.appendChild(strong);
          if (detail) {
            const small = document.createElement("small");
            small.textContent = detail;
            box.appendChild(small);
          }
          return box;
        }
        function renderAnalytics(analytics) {
          analyticsEl.textContent = "";
          if (!analytics) {
            const empty = document.createElement("p");
            empty.textContent = "No analytics data yet.";
            analyticsEl.appendChild(empty);
            return;
          }
          analyticsEl.appendChild(metric("DAU today", analytics.dau ?? 0, "hashed active users"));
          analyticsEl.appendChild(metric("Error rate", (analytics.errorRate ?? 0) + "%", "errors / updates"));
          const events = analytics.events || {};
          for (const [name, count] of Object.entries(events).sort((a, b) => b[1] - a[1]).slice(0, 8)) {
            analyticsEl.appendChild(metric("Event: " + name, count));
          }
          const funnel = Array.isArray(analytics.funnel) ? analytics.funnel : [];
          for (const item of funnel) {
            analyticsEl.appendChild(metric(item.order + ". " + item.step, item.count, "funnel step"));
          }
        }
        async function refresh() {
          try {
            const response = await fetch("/admin/api/stats", { headers: headers(false) });
            const payload = await response.json();
            if (!response.ok) { show("Request failed: " + (payload.error || response.status)); return; }
            statsEl.textContent = JSON.stringify(payload, null, 2);
            renderAnalytics(payload.analytics);
            show("Stats updated.");
          } catch (error) { show("Could not reach the bot admin API."); }
        }
        async function backup() {
          try {
            const response = await fetch("/admin/api/backup", { headers: headers(false) });
            if (!response.ok) { show("Backup failed: " + response.status); return; }
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "botforge-backup.json";
            link.click();
            URL.revokeObjectURL(url);
            show("Backup downloaded.");
          } catch (error) { show("Could not download backup."); }
        }
        async function restore() {
          const file = restoreFileEl.files && restoreFileEl.files[0];
          if (!file) { show("Choose a backup JSON file first."); return; }
          try {
            const raw = await file.text();
            const response = await fetch("/admin/api/restore", {
              method: "POST",
              headers: headers(true),
              body: raw,
            });
            const payload = await response.json();
            if (!response.ok) { show("Restore failed: " + (payload.error || response.status)); return; }
            show("Bot data restored.");
            await refresh();
          } catch (error) { show("Could not restore the backup."); }
        }
        async function broadcast() {
          const text = messageEl.value.trim();
          if (!text) { show("Write a message first."); return; }
          try {
            const response = await fetch("/admin/api/broadcast", {
              method: "POST",
              headers: headers(true),
              body: JSON.stringify({
                text,
                segment: segmentEl.value.trim() || "all",
                offset: Math.max(0, Number(offsetEl.value) || 0),
                limit: Math.max(1, Math.min(100, Number(limitEl.value) || 25)),
              }),
            });
            const payload = await response.json();
            if (!response.ok) { show("Broadcast failed: " + (payload.error || response.status)); return; }
            show("Sent " + payload.sent + " of " + payload.total + " (failed: " + payload.failed + ").");
            if (typeof payload.nextOffset === "number") offsetEl.value = String(payload.nextOffset);
          } catch (error) { show("Could not send broadcast."); }
        }
        document.getElementById("refresh").addEventListener("click", refresh);
        document.getElementById("backup").addEventListener("click", backup);
        document.getElementById("restore").addEventListener("click", restore);
        document.getElementById("broadcast").addEventListener("click", broadcast);
      })();
    </script>
  </body>
</html>
"####;

fn log_structured(level: &str, event: &str, fields: serde_json::Value) {
    let payload = serde_json::json!({
        "ts": chrono::Utc::now().to_rfc3339(),
        "level": level,
        "event": event,
        "fields": fields
    });
    match level {
        "error" => log::error!("{}", payload),
        "warn" => log::warn!("{}", payload),
        _ => log::info!("{}", payload),
    }
}

fn ops_authorized(headers: &HeaderMap) -> bool {
    let token = env::var("BOTFORGE_ADMIN_TOKEN").unwrap_or_default().trim().to_string();
    if token.is_empty() || token == "replace-me-with-a-long-random-token" {
        return false;
    }
    let expected = format!("Bearer {token}");
    headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value == expected)
}

fn forbidden_response() -> Response {
    (
        StatusCode::FORBIDDEN,
        Json(serde_json::json!({"ok": false, "error": "forbidden"})),
    )
        .into_response()
}

async fn ops_health(State(ops): State<OpsState>) -> Response {
    Json(serde_json::json!({
        "ok": true,
        "service": "botforge-bot",
        "uptimeSeconds": ops.started.elapsed().as_secs()
    }))
    .into_response()
}

async fn ops_admin_page() -> Response {
    Html(ADMIN_PANEL_HTML).into_response()
}

async fn ops_metrics(State(ops): State<OpsState>, headers: HeaderMap) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let logic = ops.state.logic.lock().await;
    let stats: serde_json::Value =
        serde_json::from_str(&logic.admin_stats_json()).unwrap_or_else(|_| serde_json::json!({}));
    drop(logic);
    let number = |key: &str| stats.get(key).and_then(serde_json::Value::as_f64).unwrap_or(0.0);
    let body = format!(
        "# HELP botforge_updates_total Handled updates\n# TYPE botforge_updates_total counter\nbotforge_updates_total {}\nbotforge_errors_total {}\nbotforge_known_users {}\nbotforge_subscribers {}\nbotforge_orders_total {}\nbotforge_uptime_seconds {}\n",
        number("updates") as u64,
        number("errors") as u64,
        number("users") as u64,
        number("subscribers") as u64,
        number("orders") as u64,
        ops.started.elapsed().as_secs()
    );
    (
        [("content-type", "text/plain; version=0.0.4; charset=utf-8")],
        body,
    )
        .into_response()
}

async fn ops_stats(State(ops): State<OpsState>, headers: HeaderMap) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let logic = ops.state.logic.lock().await;
    let stats: serde_json::Value =
        serde_json::from_str(&logic.admin_stats_json()).unwrap_or_else(|_| serde_json::json!({}));
    drop(logic);
    let mut object = serde_json::Map::new();
    object.insert("ok".to_string(), serde_json::json!(true));
    object.insert(
        "uptimeSeconds".to_string(),
        serde_json::json!(ops.started.elapsed().as_secs()),
    );
    if let serde_json::Value::Object(map) = stats {
        for (key, value) in map {
            object.insert(key, value);
        }
    }
    Json(serde_json::Value::Object(object)).into_response()
}

async fn ops_backup(State(ops): State<OpsState>, headers: HeaderMap) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let logic = ops.state.logic.lock().await;
    let body = logic.admin_backup_json();
    drop(logic);
    ([("content-type", "application/json; charset=utf-8")], body).into_response()
}

async fn ops_restore(
    State(ops): State<OpsState>,
    headers: HeaderMap,
    Json(payload): Json<serde_json::Value>,
) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let raw = payload.to_string();
    let mut logic = ops.state.logic.lock().await;
    if logic.restore_backup_json(&raw) {
        Json(serde_json::json!({"ok": true})).into_response()
    } else {
        (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({"ok": false, "error": "invalid-backup"})),
        )
            .into_response()
    }
}

async fn ops_broadcast(
    State(ops): State<OpsState>,
    headers: HeaderMap,
    Json(payload): Json<serde_json::Value>,
) -> Response {
    if !ops_authorized(&headers) {
        return forbidden_response();
    }
    let text = payload
        .get("text")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    if text.is_empty() || text.len() > 4096 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({"ok": false, "error": "invalid-text"})),
        )
            .into_response();
    }
    let segment = payload
        .get("segment")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("all")
        .trim()
        .to_lowercase();
    let segment = if segment.is_empty() { "all".to_string() } else { segment };
    let offset = payload
        .get("offset")
        .and_then(serde_json::Value::as_u64)
        .unwrap_or(0) as usize;
    let limit = payload
        .get("limit")
        .and_then(serde_json::Value::as_u64)
        .unwrap_or(25)
        .clamp(1, 100) as usize;
    let (total, recipients) = {
        let logic = ops.state.logic.lock().await;
        (
            logic.admin_recipient_total(&segment),
            logic.admin_recipients(&segment, offset, limit),
        )
    };
    let mut sent = 0usize;
    let mut failed = 0usize;
    for (index, chat_id) in recipients.iter().enumerate() {
        match ops
            .bot
            .send_message(recipient_from_text(chat_id), text.clone())
            .await
        {
            Ok(_) => sent += 1,
            Err(_) => failed += 1,
        }
        if index + 1 < recipients.len() {
            tokio::time::sleep(ops.state.min_interval).await;
        }
    }
    log_structured(
        "info",
        "admin.broadcast",
        serde_json::json!({"segment": segment, "total": total, "sent": sent, "failed": failed}),
    );
    let next_offset = if offset + recipients.len() < total {
        serde_json::json!(offset + recipients.len())
    } else {
        serde_json::Value::Null
    };
    Json(serde_json::json!({
        "ok": true,
        "segment": segment,
        "total": total,
        "sent": sent,
        "failed": failed,
        "nextOffset": next_offset
    }))
    .into_response()
}

fn ops_router(ops: OpsState) -> Router {
    Router::new()
        .route("/health", get(ops_health))
        .route("/admin", get(ops_admin_page))
        .route("/metrics", get(ops_metrics))
        .route("/admin/api/stats", get(ops_stats))
        .route("/admin/api/backup", get(ops_backup).post(ops_backup))
        .route("/admin/api/broadcast", post(ops_broadcast))
        .route("/admin/api/restore", post(ops_restore))
        .with_state(ops)
}

#[allow(dead_code)]
async fn serve_ops(ops: OpsState, host: &str, port: u16) {
    let address = format!("{host}:{port}");
    let listener = match tokio::net::TcpListener::bind(&address).await {
        Ok(listener) => listener,
        Err(error) => {
            log_structured(
                "error",
                "admin.bind_failed",
                serde_json::json!({"host": host, "port": port, "error": error.to_string()}),
            );
            return;
        }
    };
    log_structured(
        "info",
        "admin.listening",
        serde_json::json!({"host": host, "port": port}),
    );
    if let Err(error) = axum::serve(listener, ops_router(ops)).await {
        log_structured(
            "error",
            "admin.server_failed",
            serde_json::json!({"error": error.to_string()}),
        );
    }
}


#[derive(Clone)]
struct RedisTarget {
    host: String,
    port: u16,
    password: String,
    db: u32,
}

fn redis_target() -> Option<RedisTarget> {
    let raw = env::var("BOTFORGE_REDIS_URL").unwrap_or_default();
    let raw = raw.trim();
    if raw.is_empty() {
        return None;
    }
    let parsed = url::Url::parse(raw).ok()?;
    if parsed.scheme() != "redis" {
        return None;
    }
    let host = parsed.host_str().unwrap_or("127.0.0.1").to_string();
    let port = parsed.port().unwrap_or(6379);
    let password = parsed.password().unwrap_or("").to_string();
    let db = parsed.path().trim_matches('/').parse::<u32>().unwrap_or(0);
    Some(RedisTarget { host, port, password, db })
}

#[derive(Debug, Clone)]
#[allow(dead_code)]
enum Resp {
    Simple(String),
    Int(i64),
    Bulk(Option<String>),
    Array(Vec<Resp>),
    Nil,
}

fn resp_encode(parts: &[&str]) -> Vec<u8> {
    let mut out = format!("*{}\r\n", parts.len()).into_bytes();
    for part in parts {
        out.extend_from_slice(format!("${}\r\n", part.len()).as_bytes());
        out.extend_from_slice(part.as_bytes());
        out.extend_from_slice(b"\r\n");
    }
    out
}

fn resp_line(data: &[u8], offset: usize) -> Option<(String, usize)> {
    if offset >= data.len() {
        return None;
    }
    let position = data[offset..].windows(2).position(|window| window == b"\r\n")?;
    let end = offset + position;
    let line = String::from_utf8_lossy(&data[offset..end]).to_string();
    Some((line, end + 2))
}

fn parse_resp(data: &[u8], offset: usize) -> Result<Option<(Resp, usize)>, String> {
    if offset >= data.len() {
        return Ok(None);
    }
    let kind = data[offset];
    let Some((line, next)) = resp_line(data, offset + 1) else {
        return Ok(None);
    };
    match kind {
        b'+' => Ok(Some((Resp::Simple(line), next))),
        b':' => Ok(Some((
            Resp::Int(line.parse().map_err(|_| "resp-int".to_string())?),
            next,
        ))),
        b'-' => Err("redis-error".to_string()),
        b'$' => {
            let length: i64 = line.parse().map_err(|_| "resp-length".to_string())?;
            if length < 0 {
                return Ok(Some((Resp::Bulk(None), next)));
            }
            let length = length as usize;
            let end = next + length;
            if end + 2 > data.len() {
                return Ok(None);
            }
            Ok(Some((
                Resp::Bulk(Some(String::from_utf8_lossy(&data[next..end]).to_string())),
                end + 2,
            )))
        }
        b'*' => {
            let count: i64 = line.parse().map_err(|_| "resp-count".to_string())?;
            if count < 0 {
                return Ok(Some((Resp::Nil, next)));
            }
            let mut items = Vec::new();
            let mut cursor = next;
            for _ in 0..count {
                match parse_resp(data, cursor)? {
                    Some((item, next_cursor)) => {
                        items.push(item);
                        cursor = next_cursor;
                    }
                    None => return Ok(None),
                }
            }
            Ok(Some((Resp::Array(items), cursor)))
        }
        _ => Err("resp-kind".to_string()),
    }
}

async fn redis_command(parts: &[&str]) -> Result<Option<Resp>, String> {
    let Some(target) = redis_target() else {
        return Ok(None);
    };
    let mut command_strings: Vec<Vec<String>> = Vec::new();
    if !target.password.is_empty() {
        command_strings.push(vec!["AUTH".to_string(), target.password.clone()]);
    }
    if target.db > 0 {
        command_strings.push(vec!["SELECT".to_string(), target.db.to_string()]);
    }
    command_strings.push(parts.iter().map(|part| part.to_string()).collect());
    let payload: Vec<u8> = command_strings
        .iter()
        .flat_map(|command| {
            let refs: Vec<&str> = command.iter().map(String::as_str).collect();
            resp_encode(&refs)
        })
        .collect();
    let operation = async move {
        let mut stream = tokio::net::TcpStream::connect((target.host.as_str(), target.port))
            .await
            .map_err(|error| error.to_string())?;
        stream
            .write_all(&payload)
            .await
            .map_err(|error| error.to_string())?;
        stream.flush().await.ok();
        let mut data: Vec<u8> = Vec::new();
        let mut chunk = [0_u8; 4096];
        for _attempt in 0..20 {
            let read = stream.read(&mut chunk).await.map_err(|error| error.to_string())?;
            if read == 0 {
                return Err("redis-closed".to_string());
            }
            data.extend_from_slice(&chunk[..read]);
            let mut cursor = 0usize;
            let mut completed = 0usize;
            let mut last = Resp::Nil;
            for _command in &command_strings {
                match parse_resp(&data, cursor)? {
                    Some((value, next_cursor)) => {
                        last = value;
                        cursor = next_cursor;
                        completed += 1;
                    }
                    None => break,
                }
            }
            if completed == command_strings.len() {
                return Ok(Some(last));
            }
        }
        Err("redis-incomplete".to_string())
    };
    tokio::time::timeout(Duration::from_secs(2), operation)
        .await
        .map_err(|_| "timeout".to_string())?
}

async fn queue_enqueue(queue: &str, event: &serde_json::Value) -> Result<bool, String> {
    if redis_target().is_none() {
        return Ok(false);
    }
    let event_key = event.get("key").and_then(serde_json::Value::as_str).unwrap_or("");
    let seen_key = format!("{queue}:seen:{event_key}");
    let claim = redis_command(&["SET", &seen_key, "1", "NX", "EX", "86400"]).await?;
    let is_new = matches!(claim, Some(Resp::Simple(ref value)) if value.eq_ignore_ascii_case("OK"));
    if !is_new {
        return Ok(true);
    }
    let max_depth = env::var("BOTFORGE_QUEUE_MAX")
        .ok()
        .and_then(|value| value.trim().parse::<usize>().ok())
        .filter(|value| *value >= 1)
        .unwrap_or(10_000);
    let depth = match redis_command(&["LLEN", queue]).await? {
        Some(Resp::Int(value)) if value >= 0 => value as usize,
        Some(Resp::Bulk(Some(text))) => text.parse::<usize>().unwrap_or(0),
        _ => {
            let _ = redis_command(&["DEL", &seen_key]).await;
            return Ok(false);
        }
    };
    if depth >= max_depth {
        let _ = redis_command(&["DEL", &seen_key]).await;
        log_structured(
            "warn",
            "queue.backpressure",
            serde_json::json!({"depth": depth, "max_depth": max_depth}),
        );
        return Ok(false);
    }
    let payload = serde_json::to_string(event).map_err(|error| error.to_string())?;
    match redis_command(&["RPUSH", queue, &payload]).await {
        Ok(Some(_)) => Ok(true),
        Ok(None) => Ok(false),
        Err(error) => {
            let _ = redis_command(&["DEL", &seen_key]).await;
            Err(error)
        }
    }
}

async fn queue_pop(queue: &str) -> Result<Option<String>, String> {
    match redis_command(&["LPOP", queue]).await? {
        Some(Resp::Bulk(Some(text))) => Ok(Some(text)),
        _ => Ok(None),
    }
}

async fn process_event(state: Arc<AppState>, bot: Bot, event: serde_json::Value) -> BotResult<()> {
    let text = event.get("text").and_then(serde_json::Value::as_str).unwrap_or("");
    let user = User {
        id: event.get("userId").and_then(serde_json::Value::as_i64).unwrap_or(0),
        name: event
            .get("userName")
            .and_then(serde_json::Value::as_str)
            .unwrap_or("")
            .to_string(),
        username: event
            .get("username")
            .and_then(serde_json::Value::as_str)
            .unwrap_or("")
            .to_string(),
        is_admin: event
            .get("isAdmin")
            .and_then(serde_json::Value::as_bool)
            .unwrap_or(false),
    };
    let chat_id = match event.get("chatId") {
        Some(serde_json::Value::Number(number)) => number.as_i64().unwrap_or(user.id),
        Some(serde_json::Value::String(text)) => text.parse::<i64>().unwrap_or(user.id),
        _ => user.id,
    };
    let message_id = event
        .get("messageId")
        .and_then(serde_json::Value::as_i64)
        .map(|value| value as i32);
    let is_button = event
        .get("isButton")
        .and_then(serde_json::Value::as_bool)
        .unwrap_or(false);
    let mini_app_data = event
        .get("miniAppData")
        .and_then(serde_json::Value::as_str)
        .map(|value| value.to_string());
    let transport = TelegramTransport::new(bot, ChatId(chat_id), state.min_interval, message_id);
    let mut logic = state.logic.lock().await;
    let result = logic
        .handle_message(text, user, &transport, is_button, mini_app_data.as_deref())
        .await;
    if let Err(error) = &result {
        logic.record_error(&error.to_string());
        log_structured(
            "error",
            "handler.failed",
            serde_json::json!({"event": if is_button { "callback" } else { "message" }}),
        );
    }
    result
}

async fn dispatch_event(state: Arc<AppState>, bot: Bot, event: serde_json::Value) -> BotResult<()> {
    if redis_target().is_some() {
        match queue_enqueue("botforge:coin_dash_mini_app:updates", &event).await {
            Ok(true) => return Ok(()),
            Ok(false) => {}
            Err(error) => {
                log_structured("warn", "queue.enqueue_failed", serde_json::json!({"error": error}));
            }
        }
    }
    process_event(state, bot, event).await
}

fn spawn_queue_workers(state: Arc<AppState>, bot: Bot) {
    if redis_target().is_none() {
        return;
    }
    let workers = env::var("BOTFORGE_WORKERS")
        .ok()
        .and_then(|value| value.trim().parse::<usize>().ok())
        .unwrap_or(1)
        .clamp(1, 32);
    for _index in 0..workers {
        let worker_state = Arc::clone(&state);
        let worker_bot = bot.clone();
        tokio::spawn(async move {
            loop {
                match queue_pop("botforge:coin_dash_mini_app:updates").await {
                    Ok(Some(raw)) => match serde_json::from_str::<serde_json::Value>(&raw) {
                        Ok(event) => {
                            if let Err(error) = process_event(Arc::clone(&worker_state), worker_bot.clone(), event).await {
                                log_structured(
                                    "error",
                                    "queue.process_failed",
                                    serde_json::json!({"error": error.to_string()}),
                                );
                            }
                        }
                        Err(_) => {
                            log_structured("warn", "queue.invalid_payload", serde_json::json!({}));
                        }
                    },
                    Ok(None) => tokio::time::sleep(Duration::from_millis(150)).await,
                    Err(error) => {
                        log_structured("warn", "queue.pop_failed", serde_json::json!({"error": error}));
                        tokio::time::sleep(Duration::from_millis(500)).await;
                    }
                }
            }
        });
    }
    log_structured(
        "info",
        "queue.worker_started",
        serde_json::json!({"backend": "redis", "workers": workers}),
    );
}


struct TelegramTransport {
    bot: Bot,
    chat_id: ChatId,
    min_interval: Duration,
    incoming_message_id: Option<i32>,
    last_sent: Mutex<Option<Instant>>,
}

impl TelegramTransport {
    fn new(
        bot: Bot,
        chat_id: ChatId,
        min_interval: Duration,
        incoming_message_id: Option<i32>,
    ) -> Self {
        Self {
            bot,
            chat_id,
            min_interval,
            incoming_message_id,
            last_sent: Mutex::new(None),
        }
    }

    fn resolve_message_id(&self, message_id: &str) -> MessageId {
        match message_id.parse::<i32>() {
            Ok(value) => MessageId(value),
            Err(_) => MessageId(self.incoming_message_id.unwrap_or(0)),
        }
    }

    async fn execute_request<T, F, Fut>(&self, mut make: F) -> BotResult<T>
    where
        F: FnMut() -> Fut,
        Fut: std::future::IntoFuture<Output = Result<T, teloxide::RequestError>>,
    {
        for attempt in 0..3 {
            let last = *self.last_sent.lock().await;
            if let Some(last) = last {
                let elapsed = last.elapsed();
                if elapsed < self.min_interval {
                    tokio::time::sleep(self.min_interval - elapsed).await;
                }
            }
            match make().await {
                Ok(value) => {
                    *self.last_sent.lock().await = Some(Instant::now());
                    return Ok(value);
                }
                Err(teloxide::RequestError::RetryAfter(seconds)) if attempt < 2 => {
                    let wait = u64::from(seconds.seconds().min(30));
                    tokio::time::sleep(Duration::from_secs(wait)).await;
                }
                Err(error) => return Err(error.into()),
            }
        }
        unreachable!("request retry loop always returns")
    }
}

#[async_trait]
impl Transport for TelegramTransport {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {
        let keyboard = if options.buttons.is_empty() {
            None
        } else {
            Some(InlineKeyboardMarkup::new(vec![options
                .buttons
                .iter()
                .map(|button| {
                    InlineKeyboardButton::callback(button.text.clone(), button.payload.clone())
                })
                .collect::<Vec<_>>()]))
        };
        self.execute_request(|| {
            let mut request = self.bot.send_message(self.chat_id, text);
            if let Some(markup) = &keyboard {
                request = request.reply_markup(markup.clone());
            }
            request
        })
        .await
        .map(|_| ())
    }

    async fn send_mini_app(&self, text: &str, url: &str, button: &str) -> BotResult<()> {
        let valid_shape = url.starts_with("https://")
            && url.len() > 8
            && url.len() <= 2048
            && !url.chars().any(char::is_whitespace);
        let parsed = match url::Url::parse(url) {
            Ok(parsed) if valid_shape && parsed.scheme() == "https" => parsed,
            _ => {
                log::warn!("Mini app URL must be a public HTTPS address; message skipped.");
                return Ok(());
            }
        };
        let markup = InlineKeyboardMarkup::new(vec![vec![InlineKeyboardButton::web_app(
            button.to_string(),
            WebAppInfo { url: parsed },
        )]]);
        self.execute_request(|| {
            self.bot
                .send_message(self.chat_id, text)
                .reply_markup(markup.clone())
        })
        .await
        .map(|_| ())
    }

    async fn send_media(&self, kind: &str, url: &str, caption: &str) -> BotResult<()> {
        let parsed = url::Url::parse(url)
            .map_err(|error| BotError::Config(format!("Invalid media URL: {error}")))?;
        let input = InputFile::url(parsed);
        match kind {
            "video" => {
                self.execute_request(|| {
                    self.bot
                        .send_video(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
            "document" => {
                self.execute_request(|| {
                    self.bot
                        .send_document(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
            _ => {
                self.execute_request(|| {
                    self.bot
                        .send_photo(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
        }
    }

    async fn send_keyboard(&self, text: &str, buttons: Vec<String>) -> BotResult<()> {
        let keyboard: Vec<Vec<KeyboardButton>> = buttons
            .iter()
            .map(|label| vec![KeyboardButton::new(label.clone())])
            .collect();
        let mut markup = KeyboardMarkup::new(keyboard);
        markup.resize_keyboard = true;
        self.execute_request(|| {
            self.bot
                .send_message(self.chat_id, text)
                .reply_markup(markup.clone())
        })
        .await
        .map(|_| ())
    }

    async fn edit_message(&self, message_id: &str, text: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| {
            self.bot
                .edit_message_text(self.chat_id, target, text)
        })
        .await
        .map(|_| ())
    }

    async fn delete_message(&self, message_id: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| self.bot.delete_message(self.chat_id, target))
            .await
            .map(|_| ())
    }

    async fn pin_message(&self, message_id: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| self.bot.pin_chat_message(self.chat_id, target))
            .await
            .map(|_| ())
    }

    async fn send_to_channel(&self, chat_id: &str, text: &str) -> BotResult<()> {
        let target = recipient_from_text(chat_id);
        self.execute_request(|| self.bot.send_message(target.clone(), text))
            .await
            .map(|_| ())
    }

    async fn warn_user(&self, user: &User, reason: &str) -> BotResult<()> {
        let text = format!("Warning for {}: {}", user.name, reason);
        self.execute_request(|| self.bot.send_message(self.chat_id, text.clone()))
            .await
            .map(|_| ())
    }

    async fn mute_user(&self, user: &User, minutes: f64) -> BotResult<()> {
        self.execute_request(|| {
            let until = chrono::Utc::now()
                + chrono::Duration::minutes(minutes.max(1.0).trunc() as i64);
            self.bot
                .restrict_chat_member(
                    self.chat_id,
                    UserId(user.id as u64),
                    ChatPermissions::empty(),
                )
                .until_date(until)
        })
        .await
        .map(|_| ())
    }

    async fn ban_user(&self, user: &User, reason: &str) -> BotResult<()> {
        log::info!("Banning {}: {}", user.name, reason);
        self.execute_request(|| {
            self.bot
                .ban_chat_member(self.chat_id, UserId(user.id as u64))
        })
        .await
        .map(|_| ())
    }

    async fn set_role(&self, user: &User, role: &str) -> BotResult<()> {
        if role == "admin" {
            self.execute_request(|| {
                self.bot
                    .promote_chat_member(self.chat_id, UserId(user.id as u64))
            })
            .await
            .map(|_| ())
        } else {
            log::info!("Role for {} set to {}", user.name, role);
            Ok(())
        }
    }
}

fn load_env_file() {
    let Ok(content) = std::fs::read_to_string(".env") else {
        return;
    };
    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        let key = key.trim();
        let value = value.trim().trim_matches('"').trim_matches('\'');
        if !key.is_empty() && env::var_os(key).is_none() {
            env::set_var(key, value);
        }
    }
}

fn require_env(name: &str, placeholder: &str, message: &str) -> BotResult<String> {
    let value = env::var(name).unwrap_or_default().trim().to_string();
    if value.is_empty() || value == placeholder {
        return Err(BotError::Config(message.to_string()));
    }
    Ok(value)
}

fn build_user(from: &teloxide::types::User) -> User {
    User {
        id: from.id.0 as i64,
        name: from.full_name(),
        username: from.username.clone().unwrap_or_default(),
        is_admin: false,
    }
}

async fn handle_message(bot: Bot, message: Message, state: Arc<AppState>) -> BotResult<()> {
    let Some(from) = message.from.as_ref() else {
        return Ok(());
    };
    let mut trigger: Option<String> = None;
    let mut sender = from;
    let mut mini_app_data: Option<String> = None;
    if let Some(web_app) = message.web_app_data() {
        trigger = Some("[mini_app]".to_string());
        mini_app_data = Some(web_app.data.clone());
    } else if message.photo().is_some_and(|photos| !photos.is_empty()) {
        trigger = Some("[photo]".to_string());
    } else if message.document().is_some() {
        trigger = Some("[file]".to_string());
    } else if let Some(members) = message.new_chat_members() {
        if let Some(first) = members.first() {
            trigger = Some("[join]".to_string());
            sender = first;
        }
    } else if let Some(text) = message.text() {
        trigger = Some(text.to_string());
    }
    let Some(trigger) = trigger else {
        return Ok(());
    };
    let update_key = format!("message:{}:{}", message.chat.id.0, message.id.0);
    if is_duplicate_update(&state, &update_key).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "message"}));
        return Ok(());
    }
    let user = build_user(sender);
    let event = serde_json::json!({
        "key": format!("message:{}:{}", message.chat.id.0, message.id.0),
        "text": trigger,
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": false,
        "miniAppData": mini_app_data,
        "chatId": message.chat.id.0,
        "messageId": message.id.0,
    });
    dispatch_event(state, bot, event).await
}

async fn handle_callback(bot: Bot, query: CallbackQuery, state: Arc<AppState>) -> BotResult<()> {
    let Some(data) = query.data.clone() else {
        return Ok(());
    };
    let Some(message) = query.message.as_ref() else {
        return Ok(());
    };
    let chat_id = message.chat().id;
    let incoming_id = message.id().0;
    let user = build_user(&query.from);
    let query_id = query.id.clone();
    bot.answer_callback_query(query_id.clone()).await?;
    if is_duplicate_update(&state, &format!("callback:{}", query_id.0)).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "callback"}));
        return Ok(());
    }
    let event = serde_json::json!({
        "key": format!("callback:{}", query_id.0),
        "text": data,
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": true,
        "chatId": chat_id.0,
        "messageId": incoming_id,
    });
    dispatch_event(state, bot, event).await
}

async fn handle_reaction(
    bot: Bot,
    reaction: MessageReactionUpdated,
    state: Arc<AppState>,
) -> BotResult<()> {
    let Some(from) = reaction.user() else {
        return Ok(());
    };
    let Some(emoji) = reaction.new_reaction.iter().find_map(|item| match item {
        ReactionType::Emoji { emoji } => Some(emoji.clone()),
        _ => None,
    }) else {
        return Ok(());
    };
    let user = build_user(from);
    let chat_id = reaction.chat.id;
    let incoming_id = reaction.message_id.0;
    if is_duplicate_update(&state, &format!("reaction:{}:{}:{}", chat_id.0, incoming_id, emoji)).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "reaction"}));
        return Ok(());
    }
    let event = serde_json::json!({
        "key": format!("reaction:{}:{}:{}", chat_id.0, incoming_id, emoji),
        "text": format!("[reaction] {emoji}"),
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": false,
        "chatId": chat_id.0,
        "messageId": incoming_id,
    });
    dispatch_event(state, bot, event).await
}

async fn handle_poll_answer(
    bot: Bot,
    answer: PollAnswer,
    state: Arc<AppState>,
) -> BotResult<()> {
    let Some(from) = answer.voter.user() else {
        return Ok(());
    };
    if is_duplicate_update(&state, &format!("poll:{}:{}", answer.poll_id.0, from.id.0)).await {
        log_structured("info", "update.duplicate", serde_json::json!({"kind": "poll"}));
        return Ok(());
    }
    let user = build_user(from);
    let event = serde_json::json!({
        "key": format!("poll:{}:{}", answer.poll_id.0, user.id),
        "text": "[poll]",
        "userId": user.id,
        "userName": user.name,
        "username": user.username,
        "isAdmin": user.is_admin,
        "isButton": false,
        "chatId": user.id,
    });
    dispatch_event(state, bot, event).await
}

#[tokio::main]
async fn main() {
    if let Err(error) = run().await {
        eprintln!("Error: {error}");
        std::process::exit(1);
    }
}

async fn run() -> BotResult<()> {
    load_env_file();
    let log_level = env::var("LOG_LEVEL").unwrap_or_else(|_| "info".to_string()).to_lowercase();
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or(log_level)).init();
    let token = require_env(
        "TELEGRAM_BOT_TOKEN",
        "replace-me-with-your-bot-token",
        "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
    )?;
    let min_interval = env::var("BOTFORGE_MIN_SEND_INTERVAL")
        .ok()
        .and_then(|value| value.trim().parse::<f64>().ok())
        .filter(|value| value.is_finite() && *value >= 0.0)
        .unwrap_or(0.05)
        .min(60.0);
    let state = Arc::new(AppState {
        logic: Mutex::new(Logic::new()),
        min_interval: Duration::from_secs_f64(min_interval),
        seen_updates: Mutex::new(Vec::new()),
    });
    let bot = Bot::new(&token);
    spawn_queue_workers(Arc::clone(&state), bot.clone());
    info!("Starting bot: Coin dash mini app");
    let configured_transport = "polling";
    let transport = {
        let env_transport = env::var("BOTFORGE_TRANSPORT").ok();
        resolve_transport(configured_transport, env_transport.as_deref())
    };
    if transport == "webhook" {
        let missing_webhook = "Missing WEBHOOK_BASE_URL. Set it in .env to run webhook mode.";
        let webhook_result: BotResult<()> = async {
            let base_url = require_env("WEBHOOK_BASE_URL", "https://example.com", missing_webhook)?;
            let path = env::var("WEBHOOK_PATH")
                .unwrap_or_else(|_| "/telegram".to_string())
                .trim()
                .to_string();
            let path = if path.is_empty() { "/telegram".to_string() } else { path };
            let port = env::var("PORT")
                .ok()
                .and_then(|value| value.trim().parse::<u16>().ok())
                .unwrap_or(8080);
            let address = SocketAddr::from(([0, 0, 0, 0], port));
            let public_url = format!("{}{}", base_url.trim_end_matches('/'), path)
                .parse::<url::Url>()
                .map_err(|error| BotError::Config(format!("Invalid WEBHOOK_BASE_URL: {error}")))?;
            let mut webhook_options = webhooks::Options::new(address, public_url).path(path);
            if let Ok(secret) = env::var("WEBHOOK_SECRET") {
                let secret = secret.trim();
                if !secret.is_empty() && secret != "replace-me-with-a-random-secret" {
                    webhook_options = webhook_options.secret_token(secret.to_string());
                }
            }
            let (listener, stop_future, app) = webhooks::axum_to_router(bot.clone(), webhook_options)
                .await
                .map_err(|error| BotError::Webhook(error.to_string()))?;
            let ops_state = OpsState { state: Arc::clone(&state), bot: bot.clone(), started: Instant::now() };
            let app = app.merge(ops_router(ops_state));
            let server_task = tokio::spawn(async move {
                match tokio::net::TcpListener::bind(address).await {
                    Ok(tcp_listener) => {
                        info!("{}", serde_json::json!({"event": "webhook.listening", "port": port}));
                        if let Err(error) = axum::serve(tcp_listener, app)
                            .with_graceful_shutdown(stop_future)
                            .await
                        {
                            log::error!("{}", serde_json::json!({"event": "webhook.server_failed", "error": error.to_string()}));
                        }
                    }
                    Err(error) => {
                        log::error!("{}", serde_json::json!({"event": "webhook.bind_failed", "error": error.to_string()}));
                    }
                }
            });
            let handler = dptree::entry()
                .branch(Update::filter_message().endpoint(handle_message))
                .branch(Update::filter_callback_query().endpoint(handle_callback))
                .branch(Update::filter_message_reaction_updated().endpoint(handle_reaction))
                .branch(Update::filter_poll_answer().endpoint(handle_poll_answer));
            let mut dispatcher = Dispatcher::builder(bot.clone(), handler)
                .dependencies(dptree::deps![Arc::clone(&state)])
                .build();
            let dispatch = dispatcher.try_dispatch_with_listener(
                listener,
                LoggingErrorHandler::with_custom_text("An error from the update listener"),
            );
            tokio::select! {
                result = dispatch => {
                    result?;
                    let _ = server_task.await;
                }
                _ = tokio::signal::ctrl_c() => {
                    log_structured("info", "bot.shutdown", serde_json::json!({"transport": "webhook"}));
                    server_task.abort();
                }
            }
            Ok(())
        }
        .await;
        if webhook_result.is_ok() {
            return Ok(());
        }
        let error = webhook_result
            .err()
            .unwrap_or_else(|| BotError::Config("webhook failed".to_string()));
        log_structured(
            "warn",
            "transport.failover",
            serde_json::json!({"from_transport": "webhook", "to_transport": "polling", "reason": error.to_string()}),
        );
    }
    let ops_port_text = env::var("BOTFORGE_ADMIN_PORT")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .or_else(|| env::var("PORT").ok().map(|value| value.trim().to_string()).filter(|value| !value.is_empty()));
    if let Some(ops_port_text) = ops_port_text {
        if let Ok(ops_port_number) = ops_port_text.parse::<u16>() {
            let ops_host = env::var("BOTFORGE_ADMIN_HOST").unwrap_or_else(|_| "127.0.0.1".to_string());
            let ops_state = OpsState { state: Arc::clone(&state), bot: bot.clone(), started: Instant::now() };
            tokio::spawn(async move { serve_ops(ops_state, &ops_host, ops_port_number).await; });
        }
    }
    log_structured("info", "bot.starting", serde_json::json!({"transport": "polling"}));
    let listener = update_listeners::polling_default(bot.clone()).await;
    let handler = dptree::entry()
        .branch(Update::filter_message().endpoint(handle_message))
        .branch(Update::filter_callback_query().endpoint(handle_callback))
        .branch(Update::filter_message_reaction_updated().endpoint(handle_reaction))
        .branch(Update::filter_poll_answer().endpoint(handle_poll_answer));
    let mut dispatcher = Dispatcher::builder(bot, handler)
        .dependencies(dptree::deps![state])
        .build();
    let dispatch = dispatcher.try_dispatch_with_listener(
        listener,
        LoggingErrorHandler::with_custom_text("An error from the update listener"),
    );
    let mut graceful = false;
    tokio::select! {
        result = dispatch => {
            result?;
        }
        _ = tokio::signal::ctrl_c() => {
            graceful = true;
        }
    }
    if graceful {
        log_structured("info", "bot.shutdown", serde_json::json!({"transport": "polling"}));
    }
    Ok(())
}

#[cfg(test)]
mod queue_tests {
    use super::*;

    #[test]
    fn resp_roundtrip_and_parse() {
        let encoded = resp_encode(&["SET", "key", "1"]);
        assert!(encoded.starts_with(b"*3\r\n"));
        let (value, used) = parse_resp(b"+OK\r\n", 0).unwrap().unwrap();
        assert!(matches!(value, Resp::Simple(ref text) if text == "OK"));
        assert_eq!(used, 5);
        let (value, _) = parse_resp(b"$5\r\nhello\r\n", 0).unwrap().unwrap();
        assert!(matches!(value, Resp::Bulk(Some(ref text)) if text == "hello"));
        assert!(parse_resp(b"$3\r\nab", 0).unwrap().is_none());
    }
}
