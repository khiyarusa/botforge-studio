//! Shared safe HTML5 Mini App generator for Telegram Web Apps.

use botforge_ir::{ProjectIr, ProjectMiniApp};

fn escape_html(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn js_color(value: &str) -> String {
    let trimmed = value.trim();
    let valid = (trimmed.len() == 4 || trimmed.len() == 7)
        && trimmed.starts_with('#')
        && trimmed[1..]
            .chars()
            .all(|character| character.is_ascii_hexdigit());
    if valid {
        trimmed.to_string()
    } else {
        "#5b3fd6".to_string()
    }
}

pub fn has_mini_app_blocks(ir: &ProjectIr) -> bool {
    ir.blocks.iter().any(|block| {
        matches!(
            block.block_type.as_str(),
            "event_mini_app" | "send_mini_app" | "mini_app_score"
        )
    })
}

pub fn render_miniapp_html(mini_app: &ProjectMiniApp) -> String {
    let title = escape_html(mini_app.title.trim());
    let heading = escape_html(mini_app.heading.trim());
    let open_button = escape_html(mini_app.open_button.trim());
    let submit_label = escape_html(mini_app.submit_label.trim());
    let accent = js_color(&mini_app.accent_color);
    let duration = mini_app.duration_seconds;
    let points = mini_app.points_per_tap;
    let leaderboard_size = mini_app.leaderboard_size;
    format!(
        r##"<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://telegram.org; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'" />
    <title>{title}</title>
    <style>
      :root {{ color-scheme: light dark; --accent: {accent}; }}
      * {{ box-sizing: border-box; }}
      body {{ margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: "Segoe UI", system-ui, sans-serif; background: #fff8f2; color: #2b2140; padding: 1rem; }}
      main {{ width: min(28rem, 100%); display: grid; gap: 0.75rem; padding: 1.25rem; border-radius: 1.25rem; background: #fff; border: 2px solid var(--accent); box-shadow: 0 12px 30px rgba(43,33,64,.14); }}
      h1 {{ margin: 0; font-size: 1.45rem; }}
      h2 {{ margin: 0.5rem 0 0; font-size: 1rem; }}
      p {{ margin: 0; color: #5e5275; }}
      .status {{ min-height: 1.4rem; font-weight: 650; color: #5e5275; }}
      canvas {{ width: 100%; height: auto; border-radius: 0.9rem; background: color-mix(in srgb, var(--accent) 12%, #fff); touch-action: manipulation; }}
      .hud {{ display: flex; justify-content: space-between; font-weight: 700; }}
      .hud strong {{ color: var(--accent); }}
      .actions {{ display: flex; gap: 0.5rem; }}
      button {{ flex: 1; min-height: 2.75rem; border-radius: 999px; border: 1px solid #eadfd7; background: #fff; color: #2b2140; font: inherit; font-weight: 750; cursor: pointer; }}
      button.primary {{ background: var(--accent); color: #fff; border-color: var(--accent); }}
      button:disabled {{ opacity: 0.5; cursor: not-allowed; }}
      ol {{ margin: 0; padding-inline-start: 1.3rem; }}
      small {{ color: #5e5275; }}
    </style>
  </head>
  <body>
    <main>
      <h1>{title}</h1>
      <p id="heading">{heading}</p>
      <p id="status" class="status" role="status"></p>
      <canvas id="game" width="320" height="220" aria-label="{open_button}"></canvas>
      <div class="hud"><span>Score <strong id="score">0</strong></span><span>Time <strong id="time">{duration}</strong></span></div>
      <div class="actions">
        <button id="start" class="primary" type="button">{open_button}</button>
        <button id="submit" type="button" disabled>{submit_label}</button>
      </div>
      <h2>Leaderboard</h2>
      <ol id="leaderboard"></ol>
      <small>Opened securely inside Telegram. Scores are validated by the bot before saving.</small>
    </main>
    <script src="https://telegram.org/js/telegram-web-app.js"></script>
    <script>
      (() => {{
        const CONFIG = {{ durationSeconds: {duration}, pointsPerTap: {points}, leaderboardSize: {leaderboard_size}, storageKey: "botforge.miniapp.leaderboard" }};
        const tg = window.Telegram && window.Telegram.WebApp;
        const inTelegram = Boolean(tg && typeof tg.initData === "string" && tg.initData.length > 0 && typeof tg.sendData === "function");
        const canvas = document.getElementById("game");
        const ctx = canvas.getContext("2d");
        const status = document.getElementById("status");
        const scoreEl = document.getElementById("score");
        const timeEl = document.getElementById("time");
        const startBtn = document.getElementById("start");
        const submitBtn = document.getElementById("submit");
        const leaderboardEl = document.getElementById("leaderboard");
        let score = 0;
        let timeLeft = CONFIG.durationSeconds;
        let running = false;
        let timer = null;
        let coin = {{ x: 160, y: 110 }};
        if (tg) {{ tg.ready(); tg.expand(); }}
        if (!inTelegram) {{
          status.textContent = "Open this mini app from inside Telegram to play and send a score.";
          startBtn.disabled = true;
        }} else {{
          status.textContent = "Tap the coin to score points!";
        }}
        function readBoard() {{
          try {{
            const raw = JSON.parse(window.localStorage.getItem(CONFIG.storageKey) || "[]");
            return Array.isArray(raw) ? raw.filter((item) => item && Number.isFinite(item.score)).slice(0, CONFIG.leaderboardSize) : [];
          }} catch {{ return []; }}
        }}
        function drawBoard() {{
          leaderboardEl.textContent = "";
          const entries = readBoard();
          if (entries.length === 0) {{
            const empty = document.createElement("li");
            empty.textContent = "No scores yet — be the first!";
            leaderboardEl.appendChild(empty);
            return;
          }}
          for (const entry of entries) {{
            const item = document.createElement("li");
            item.textContent = `${{Number(entry.score)}} points`;
            leaderboardEl.appendChild(item);
          }}
        }}
        function saveScore() {{
          const entries = readBoard();
          entries.push({{ score, at: Date.now() }});
          entries.sort((a, b) => b.score - a.score);
          try {{ window.localStorage.setItem(CONFIG.storageKey, JSON.stringify(entries.slice(0, CONFIG.leaderboardSize))); }} catch {{}}
          drawBoard();
        }}
        function draw() {{
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = "{accent}";
          ctx.beginPath();
          ctx.arc(coin.x, coin.y, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.font = "bold 20px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("+", coin.x, coin.y + 1);
        }}
        function moveCoin() {{
          coin.x = 30 + Math.random() * (canvas.width - 60);
          coin.y = 30 + Math.random() * (canvas.height - 60);
          draw();
        }}
        function updateHud() {{
          scoreEl.textContent = String(score);
          timeEl.textContent = String(timeLeft);
        }}
        function finish() {{
          running = false;
          if (timer) {{ window.clearInterval(timer); timer = null; }}
          submitBtn.disabled = !inTelegram;
          status.textContent = `Time is up! Score: ${{score}}`;
          saveScore();
        }}
        function start() {{
          if (!inTelegram || running) return;
          score = 0;
          timeLeft = CONFIG.durationSeconds;
          running = true;
          submitBtn.disabled = true;
          updateHud();
          moveCoin();
          status.textContent = "Go! Tap the coin.";
          timer = window.setInterval(() => {{
            timeLeft -= 1;
            updateHud();
            if (timeLeft <= 0) finish();
          }}, 1000);
        }}
        function hitCoin(event) {{
          if (!running) return;
          const rect = canvas.getBoundingClientRect();
          const point = event.touches && event.touches[0] ? event.touches[0] : event;
          const x = ((point.clientX - rect.left) / rect.width) * canvas.width;
          const y = ((point.clientY - rect.top) / rect.height) * canvas.height;
          if (Math.hypot(x - coin.x, y - coin.y) <= 28) {{
            score += CONFIG.pointsPerTap;
            updateHud();
            moveCoin();
          }}
        }}
        function submitScore() {{
          if (!inTelegram || !tg || typeof tg.sendData !== "function") {{
            status.textContent = "Open this mini app from inside Telegram to send a score.";
            return;
          }}
          const safeScore = Math.max(0, Math.min(100000, Math.round(Number(score) || 0)));
          tg.sendData(JSON.stringify({{ v: 1, game: "tap", score: safeScore, duration: CONFIG.durationSeconds }}));
          status.textContent = "Score sent to the bot!";
          try {{ tg.close(); }} catch {{}}
        }}
        canvas.addEventListener("click", hitCoin);
        canvas.addEventListener("touchstart", hitCoin, {{ passive: true }});
        startBtn.addEventListener("click", start);
        submitBtn.addEventListener("click", submitScore);
        drawBoard();
        draw();
        updateHud();
      }})();
    </script>
  </body>
</html>
"##,
        title = title,
        heading = heading,
        open_button = open_button,
        submit_label = submit_label,
        accent = accent,
        duration = duration,
        points = points,
        leaderboard_size = leaderboard_size,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config() -> ProjectMiniApp {
        ProjectMiniApp {
            id: "mini-game".to_string(),
            enabled: true,
            title: "Coin dash".to_string(),
            heading: "Tap the coins!".to_string(),
            accent_color: "#ff8f70".to_string(),
            duration_seconds: 15,
            points_per_tap: 2,
            open_button: "Play".to_string(),
            submit_label: "Send score".to_string(),
            leaderboard_size: 5,
        }
    }

    #[test]
    fn renders_safe_self_contained_html_game() {
        let html = render_miniapp_html(&config());
        assert!(html.contains("Content-Security-Policy"));
        assert!(html.contains("https://telegram.org/js/telegram-web-app.js"));
        assert!(html.contains("initData"));
        assert!(html.contains("tg.sendData"));
        assert!(html.contains("botforge.miniapp.leaderboard"));
        assert!(html.contains("durationSeconds: 15"));
        assert!(html.contains("pointsPerTap: 2"));
        assert!(html.contains("--accent: #ff8f70"));
        assert!(html.contains("<canvas id=\"game\""));
    }

    #[test]
    fn escapes_user_config_and_rejects_bad_colors() {
        let mut unsafe_config = config();
        unsafe_config.title = "</script><script>alert(1)</script>".to_string();
        unsafe_configaccent_invalid(&mut unsafe_config);
        let html = render_miniapp_html(&unsafe_config);
        assert!(!html.contains("</script><script>alert(1)"));
        assert!(html.contains("&lt;/script&gt;"));
        assert!(html.contains("--accent: #5b3fd6"));
    }

    fn unsafe_configaccent_invalid(config: &mut ProjectMiniApp) {
        config.accent_color = "red; background:url(x)".to_string();
    }
}
