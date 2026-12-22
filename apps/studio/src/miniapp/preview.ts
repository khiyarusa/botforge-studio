import type { ProjectMiniApp } from "../ir/types";

import { isValidMiniAppColor } from "./model";
import {
  miniAppThemeCss,
  normalizeMiniAppDevice,
  normalizeMiniAppTheme,
  type MiniAppDeviceId,
  type MiniAppThemeId,
} from "./pro";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function boundedNumber(value: number, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Renders a fully offline, sandboxed preview of the mini app designer. It never
 * loads remote scripts and never receives a bot token; real score submission
 * only happens in the exported Telegram Web App HTML.
 */
export function renderMiniAppPreviewHtml(
  miniApp: ProjectMiniApp,
  options: { theme?: MiniAppThemeId | string; device?: MiniAppDeviceId | string } = {},
): string {
  const themeId = normalizeMiniAppTheme(options.theme);
  const device = normalizeMiniAppDevice(options.device);
  const title = escapeHtml(miniApp.title.trim() || "Mini app");
  const heading = escapeHtml(miniApp.heading.trim() || "");
  const openButton = escapeHtml(miniApp.openButton.trim() || "Open mini app");
  const submitLabel = escapeHtml(miniApp.submitLabel.trim() || "Send my score");
  const accent = isValidMiniAppColor(miniApp.accentColor) ? miniApp.accentColor.trim() : "#5b3fd6";
  const duration = boundedNumber(miniApp.durationSeconds, 15, 5, 120);
  const points = boundedNumber(miniApp.pointsPerTap, 1, 1, 100);
  const leaderboardSize = boundedNumber(miniApp.leaderboardSize, 5, 1, 20);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'" />
    <title>${title}</title>
    <style>
      ${miniAppThemeCss(themeId, accent)}
      * { box-sizing: border-box; }
      body { margin: 0; padding: 1rem; display: grid; place-items: center; min-height: 100vh; background: var(--bg); color: var(--text); font-family: "Segoe UI", system-ui, sans-serif; }
      main { width: min(26rem, 100%); display: grid; gap: 0.65rem; padding: 1rem; border: 2px solid var(--accent); border-radius: 1rem; background: var(--surface); }
      h1 { margin: 0; font-size: 1.3rem; }
      p { margin: 0; color: var(--muted); font-size: 0.9rem; }
      .status { min-height: 1.2rem; font-weight: 700; color: var(--accent); font-size: 0.82rem; }
      canvas { width: 100%; height: auto; border-radius: 0.75rem; background: color-mix(in srgb, var(--accent) 12%, #fff); cursor: pointer; touch-action: manipulation; }
      .hud { display: flex; justify-content: space-between; font-weight: 700; font-size: 0.9rem; }
      .actions { display: flex; gap: 0.5rem; }
      button { flex: 1; min-height: 2.5rem; border-radius: 999px; border: 1px solid #eadfd7; background: #fff; color: #2b2140; font: inherit; font-weight: 700; cursor: pointer; }
      button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
      button:disabled { opacity: 0.5; cursor: not-allowed; }
      ol { margin: 0; padding-inline-start: 1.2rem; font-size: 0.85rem; color: var(--muted); }
      small { color: var(--muted); }
    </style>
  </head>
  <body data-device="${device}" data-theme="${themeId}">
    <main>
      <h1>${title}</h1>
      <p>${heading}</p>
      <p id="status" class="status" role="status">Preview only — open inside Telegram to submit scores.</p>
      <canvas id="game" width="280" height="170" aria-label="${openButton}"></canvas>
      <div class="hud"><span>Score <strong id="score">0</strong></span><span>Time <strong id="time">${duration}</strong></span></div>
      <div class="actions">
        <button id="start" class="primary" type="button">${openButton}</button>
        <button id="submit" type="button" disabled>${submitLabel}</button>
      </div>
      <ol id="leaderboard"><li>No scores yet — be the first!</li></ol>
      <small>${leaderboardSize} leaderboard spots · preview runs offline with no bot token.</small>
    </main>
    <script>
      (() => {
        const CONFIG = { durationSeconds: ${duration}, pointsPerTap: ${points}, leaderboardSize: ${leaderboardSize} };
        const canvas = document.getElementById("game");
        const ctx = canvas.getContext("2d");
        const status = document.getElementById("status");
        const scoreEl = document.getElementById("score");
        const timeEl = document.getElementById("time");
        const startBtn = document.getElementById("start");
        let score = 0;
        let running = false;
        let timer = null;
        let coin = { x: 140, y: 85 };
        function draw() {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = ${JSON.stringify(accent)};
          ctx.beginPath();
          ctx.arc(coin.x, coin.y, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.font = "bold 18px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("+", coin.x, coin.y + 1);
        }
        function moveCoin() {
          coin.x = 30 + Math.random() * (canvas.width - 60);
          coin.y = 30 + Math.random() * (canvas.height - 60);
          draw();
        }
        function finish() {
          running = false;
          if (timer) { window.clearInterval(timer); timer = null; }
          timeEl.textContent = "0";
          status.textContent = "Preview score: " + score + ". Inside Telegram this sends to your bot.";
        }
        startBtn.addEventListener("click", () => {
          if (running) return;
          score = 0;
          let timeLeft = CONFIG.durationSeconds;
          running = true;
          scoreEl.textContent = "0";
          timeEl.textContent = String(timeLeft);
          status.textContent = "Go! Tap the coin.";
          moveCoin();
          if (timer) window.clearInterval(timer);
          timer = window.setInterval(() => {
            timeLeft -= 1;
            timeEl.textContent = String(Math.max(0, timeLeft));
            if (timeLeft <= 0) finish();
          }, 1000);
        });
        canvas.addEventListener("click", (event) => {
          if (!running) return;
          const rect = canvas.getBoundingClientRect();
          const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
          const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
          if (Math.hypot(x - coin.x, y - coin.y) <= 26) {
            score += CONFIG.pointsPerTap;
            scoreEl.textContent = String(score);
            moveCoin();
          }
        });
        draw();
      })();
    </script>
  </body>
</html>
`;
}
