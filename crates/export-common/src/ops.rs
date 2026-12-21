//! Shared embeddable admin panel for generated bots.

/// Returns a tiny self-contained admin panel served at `/admin`.
///
/// The page never embeds a token. The operator types the token from
/// `BOTFORGE_ADMIN_TOKEN` into memory; requests send it as a Bearer header.
pub fn admin_panel_html() -> &'static str {
    r##"<!doctype html>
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
"##
}
