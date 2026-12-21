//! Deployment bundle generation: local, Docker, VPS (systemd) and PaaS templates.

use std::collections::BTreeMap;

use botforge_ir::ProjectIr;
use serde::{Deserialize, Serialize};

use crate::miniapp::has_mini_app_blocks;
use crate::services::has_external_blocks;
use crate::{ExportFile, ExportOptions, FolderStructure, OutputMode, TransportMode};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum DeployTarget {
    #[default]
    Local,
    Docker,
    Vps,
    Paas,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum PaasProvider {
    #[default]
    Render,
    Railway,
    Fly,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
pub struct DeployOptions {
    pub target: DeployTarget,
    pub provider: PaasProvider,
    pub domain: String,
    pub admin_port: u16,
    pub port: u16,
}

impl Default for DeployOptions {
    fn default() -> Self {
        Self {
            target: DeployTarget::Local,
            provider: PaasProvider::Render,
            domain: String::new(),
            admin_port: 8081,
            port: 8080,
        }
    }
}

fn slugify(value: &str) -> String {
    let mut out = String::new();
    let mut last_dash = false;
    for ch in value.chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            last_dash = false;
        } else if !last_dash && !out.is_empty() {
            out.push('-');
            last_dash = true;
        }
    }
    while out.ends_with('-') {
        out.pop();
    }
    if out.is_empty() {
        "botforge-bot".to_string()
    } else {
        out
    }
}

fn ident_slug(value: &str) -> String {
    let mut out = String::new();
    for ch in value.chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
        } else if matches!(ch, '_' | '-' | ' ') {
            out.push('_');
        }
    }
    while out.ends_with('_') {
        out.pop();
    }
    if out.is_empty() {
        "bot".to_string()
    } else {
        out
    }
}

fn python_package(ir: &ProjectIr) -> String {
    let mut slug = ident_slug(&ir.name);
    if slug.chars().next().is_some_and(|ch| ch.is_ascii_digit()) {
        slug = format!("bot_{slug}");
    }
    const KEYWORDS: &[&str] = &[
        "false", "none", "true", "and", "as", "assert", "async", "await", "break", "class",
        "continue", "def", "del", "elif", "else", "except", "finally", "for", "from", "global",
        "if", "import", "in", "is", "lambda", "nonlocal", "not", "or", "pass", "raise", "return",
        "try", "while", "with", "yield",
    ];
    if KEYWORDS.contains(&slug.as_str()) {
        slug = format!("{slug}_bot");
    }
    slug
}

fn ts_package(ir: &ProjectIr) -> String {
    let mut slug = ident_slug(&ir.name);
    if slug.chars().next().is_some_and(|ch| ch.is_ascii_digit()) {
        slug = format!("bot_{slug}");
    }
    if slug.len() <= 5 {
        format!("botforge_{slug}")
    } else {
        slug
    }
}

fn rust_package(ir: &ProjectIr) -> String {
    let mut slug = ident_slug(&ir.name);
    if slug.chars().next().is_some_and(|ch| ch.is_ascii_digit()) {
        slug = format!("bot_{slug}");
    }
    slug
}

fn language_run_command(
    ir: &ProjectIr,
    language: &str,
    options: &ExportOptions,
) -> (String, String) {
    match language {
        "python" => {
            let (build, run) = match options.output_mode {
                OutputMode::SingleFile => (String::new(), "python bot.py".to_string()),
                OutputMode::MultiFile => match options.structure {
                    FolderStructure::Package => (
                        String::new(),
                        format!("python -m {}.main", python_package(ir)),
                    ),
                    FolderStructure::Flat => (String::new(), "python main.py".to_string()),
                },
            };
            (build, run)
        }
        "typescript" => {
            let target = match options.output_mode {
                OutputMode::SingleFile => "dist/bot.js".to_string(),
                OutputMode::MultiFile => match options.structure {
                    FolderStructure::Package => format!("dist/{}/main.js", ts_package(ir)),
                    FolderStructure::Flat => "dist/main.js".to_string(),
                },
            };
            (
                "npm install --no-audit --no-fund && npm run build".to_string(),
                format!("node {target}"),
            )
        }
        _ => {
            let package = rust_package(ir);
            (
                "cargo build --release".to_string(),
                format!("./target/release/{package}"),
            )
        }
    }
}

fn main_dockerfile_command(ir: &ProjectIr, language: &str, options: &ExportOptions) -> String {
    match language {
        "python" => match options.output_mode {
            OutputMode::SingleFile => "[\"python\", \"bot.py\"]".to_string(),
            OutputMode::MultiFile => match options.structure {
                FolderStructure::Package => {
                    format!("[\"python\", \"-m\", \"{}.main\"]", python_package(ir))
                }
                FolderStructure::Flat => "[\"python\", \"main.py\"]".to_string(),
            },
        },
        "typescript" => {
            let target = match options.output_mode {
                OutputMode::SingleFile => "dist/bot.js".to_string(),
                OutputMode::MultiFile => match options.structure {
                    FolderStructure::Package => format!("dist/{}/main.js", ts_package(ir)),
                    FolderStructure::Flat => "dist/main.js".to_string(),
                },
            };
            format!("[\"node\", \"{target}\"]")
        }
        _ => "[\"/usr/local/bin/botforge-bot\"]".to_string(),
    }
}

fn health_port(deploy: &DeployOptions, options: &ExportOptions) -> u16 {
    if options.transport == TransportMode::Webhook {
        deploy.port
    } else {
        deploy.admin_port
    }
}

fn docker_health_command(language: &str, port: u16) -> String {
    match language {
        "python" => format!(
            "[\"CMD\", \"python\", \"-c\", \"import urllib.request; urllib.request.urlopen('http://127.0.0.1:{port}/health', timeout=3)\"]"
        ),
        "typescript" => format!(
            "[\"CMD\", \"node\", \"-e\", \"fetch('http://127.0.0.1:{port}/health').then(r=>{{if(!r.ok)process.exit(1)}}).catch(()=>process.exit(1))\"]"
        ),
        _ => format!(
            "[\"CMD\", \"curl\", \"-fsS\", \"http://127.0.0.1:{port}/health\"]"
        ),
    }
}

fn dockerfile(
    ir: &ProjectIr,
    language: &str,
    options: &ExportOptions,
    deploy: &DeployOptions,
) -> String {
    let expose = format!("EXPOSE {} {}\n", deploy.port, deploy.admin_port);
    let env = format!(
        "ENV PORT={} BOTFORGE_ADMIN_HOST=0.0.0.0 BOTFORGE_ADMIN_PORT={}\n",
        deploy.port, deploy.admin_port
    );
    let health = format!(
        "HEALTHCHECK --interval=30s --timeout=5s --retries=3 {}\n",
        docker_health_command(language, health_port(deploy, options))
    );
    let data = "RUN mkdir -p /data && chown -R botforge:botforge /data 2>/dev/null || true\nVOLUME [\"/data\"]\n";
    match language {
        "python" => {
            let mut out = String::from(
                "# Generated by BotForge Studio deployment bundle.\nFROM python:3.12-slim\nWORKDIR /app\n\
                 COPY requirements.txt ./\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\n\
                 RUN useradd -m botforge || true\n",
            );
            out.push_str(data);
            out.push_str("USER botforge\n");
            out.push_str(&env);
            out.push_str(&expose);
            out.push_str(&health);
            out.push_str("CMD ");
            out.push_str(&main_dockerfile_command(ir, language, options));
            out.push('\n');
            out
        }
        "typescript" => {
            let mut out = String::from(
                "# Generated by BotForge Studio deployment bundle.\nFROM node:22-slim\nWORKDIR /app\n\
                 COPY package.json tsconfig.json ./\nRUN npm install --no-audit --no-fund\nCOPY . .\n\
                 RUN npm run build && useradd -m botforge || true\n",
            );
            out.push_str(data);
            out.push_str("USER botforge\n");
            out.push_str(&env);
            out.push_str(&expose);
            out.push_str(&health);
            out.push_str("CMD ");
            out.push_str(&main_dockerfile_command(ir, language, options));
            out.push('\n');
            out
        }
        _ => {
            let binary = rust_package(ir);
            let mut out = String::from(
                "# Generated by BotForge Studio deployment bundle.\nFROM rust:1.82-slim AS build\nWORKDIR /src\n\
                 COPY Cargo.toml ./\nCOPY src ./src\nRUN cargo build --release\n\n\
                 FROM debian:bookworm-slim\nRUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*\n\
                 RUN useradd -m botforge || true\nWORKDIR /app\n",
            );
            out.push_str(&format!(
                "COPY --from=build /src/target/release/{binary} /usr/local/bin/botforge-bot\n"
            ));
            out.push_str(data);
            out.push_str("USER botforge\n");
            out.push_str(&env);
            out.push_str(&expose);
            out.push_str(&health);
            out.push_str("CMD [\"/usr/local/bin/botforge-bot\"]\n");
            out
        }
    }
}

fn compose_yaml(
    ir: &ProjectIr,
    language: &str,
    options: &ExportOptions,
    deploy: &DeployOptions,
) -> String {
    let slug = slugify(&ir.name);
    let mut out = String::new();
    out.push_str("# Generated by BotForge Studio. Copy deploy/env.production.example to .env before starting.\n");
    out.push_str("services:\n");
    out.push_str("  bot:\n");
    out.push_str("    build: .\n");
    out.push_str(&format!("    image: {slug}:latest\n"));
    out.push_str("    restart: unless-stopped\n");
    out.push_str("    env_file:\n      - .env\n");
    out.push_str("    environment:\n");
    out.push_str("      BOTFORGE_ADMIN_HOST: \"0.0.0.0\"\n");
    out.push_str("      BOTFORGE_REDIS_URL: \"redis://redis:6379/0\"\n");
    out.push_str("      BOTFORGE_WORKERS: \"2\"\n");
    if options.transport == TransportMode::Webhook {
        out.push_str(&format!("      PORT: \"{}\"\n", deploy.port));
    } else {
        out.push_str(&format!(
            "      BOTFORGE_ADMIN_PORT: \"{}\"\n",
            deploy.admin_port
        ));
        out.push_str(&format!("      PORT: \"{}\"\n", deploy.admin_port));
    }
    if crate::database::database_enabled(ir) {
        out.push_str("      BOTFORGE_DB_PATH: \"/data/botforge.db\"\n");
    }
    out.push_str("    depends_on:\n      redis:\n        condition: service_healthy\n");
    out.push_str("    ports:\n");
    if options.transport == TransportMode::Webhook {
        out.push_str(&format!("      - \"{}:{}\"\n", deploy.port, deploy.port));
    } else {
        out.push_str(&format!(
            "      - \"{}:{}\"\n",
            deploy.admin_port, deploy.admin_port
        ));
    }
    if crate::database::database_enabled(ir) {
        out.push_str("    volumes:\n      - botforge-data:/data\n");
    }
    out.push_str(&format!(
        "    healthcheck:\n      test: {}\n      interval: 30s\n      timeout: 5s\n      retries: 3\n",
        docker_health_command(language, health_port(deploy, options))
    ));
    out.push_str("  redis:\n    image: redis:7-alpine\n    restart: unless-stopped\n    command: [\"redis-server\", \"--save\", \"60\", \"1\", \"--appendonly\", \"yes\"]\n    volumes:\n      - botforge-redis:/data\n    healthcheck:\n      test: [\"CMD\", \"redis-cli\", \"ping\"]\n      interval: 15s\n      timeout: 3s\n      retries: 5\n");
    out.push_str("volumes:\n  botforge-redis:\n");
    if crate::database::database_enabled(ir) {
        out.push_str("  botforge-data:\n");
    }
    out
}

fn render_yaml(ir: &ProjectIr, options: &ExportOptions, deploy: &DeployOptions) -> String {
    let slug = slugify(&ir.name);
    let mut out = String::new();
    out.push_str(
        "# Render blueprint generated by BotForge Studio. Fill secret env vars in the dashboard.\n",
    );
    out.push_str("services:\n  - type: web\n");
    out.push_str(&format!("    name: {slug}\n"));
    out.push_str(
        "    runtime: docker\n    plan: free\n    healthCheckPath: /health\n    envVars:\n",
    );
    out.push_str("      - key: TELEGRAM_BOT_TOKEN\n        sync: false\n");
    out.push_str("      - key: BOTFORGE_ADMIN_TOKEN\n        sync: false\n");
    out.push_str("      - key: BOTFORGE_ADMIN_HOST\n        value: 0.0.0.0\n");
    if options.transport == TransportMode::Webhook {
        out.push_str(&format!(
            "      - key: PORT\n        value: \"{}\"\n",
            deploy.port
        ));
        out.push_str("      - key: WEBHOOK_BASE_URL\n        sync: false\n");
        out.push_str("      - key: WEBHOOK_PATH\n        value: /telegram\n");
        out.push_str("      - key: WEBHOOK_SECRET\n        sync: false\n");
    } else {
        out.push_str(&format!(
            "      - key: PORT\n        value: \"{}\"\n",
            deploy.port
        ));
    }
    out
}

fn railway_json(ir: &ProjectIr) -> String {
    let slug = slugify(&ir.name);
    format!(
        "{{\n  \"$schema\": \"https://railway.com/railway.schema.json\",\n  \"name\": \"{slug}\",\n  \"build\": {{\n    \"builder\": \"DOCKERFILE\",\n    \"dockerfilePath\": \"Dockerfile\"\n  }},\n  \"deploy\": {{\n    \"healthcheckPath\": \"/health\",\n    \"healthcheckTimeout\": 120,\n    \"restartPolicyType\": \"ON_FAILURE\",\n    \"restartPolicyMaxRetries\": 10\n  }}\n}}\n"
    )
}

fn fly_toml(ir: &ProjectIr, options: &ExportOptions, deploy: &DeployOptions) -> String {
    let slug = slugify(&ir.name);
    let _ = options;
    let internal_port = deploy.port;
    let mut out = String::new();
    out.push_str(
        "# Fly.io config generated by BotForge Studio. Set secrets with `fly secrets set`.\n",
    );
    out.push_str(&format!("app = \"{slug}\"\nprimary_region = \"fra\"\n\n[build]\n  dockerfile = \"Dockerfile\"\n\n[env]\n"));
    out.push_str("  BOTFORGE_ADMIN_HOST = \"0.0.0.0\"\n");
    out.push_str(&format!("  PORT = \"{}\"\n", deploy.port));
    if options.transport == TransportMode::Webhook {
        out.push_str("  WEBHOOK_PATH = \"/telegram\"\n");
        out.push_str("  WEBHOOK_BASE_URL = \"https://REPLACE-WITH-YOUR-FLY-DOMAIN\"\n");
    } else {
        out.push_str("  BOTFORGE_ADMIN_PORT = \"\"\n");
    }
    out.push_str(&format!(
        "\n[http_service]\n  internal_port = {internal_port}\n  force_https = true\n  auto_stop_machines = \"off\"\n  auto_start_machines = true\n  min_machines_running = 1\n\n[[http_service.checks]]\n  interval = \"15s\"\n  timeout = \"5s\"\n  grace_period = \"10s\"\n  method = \"GET\"\n  path = \"/health\"\n"
    ));
    out
}

fn systemd_unit(ir: &ProjectIr, language: &str, options: &ExportOptions) -> String {
    let (_, run) = language_run_command(ir, language, options);
    let exec = match language {
        "python" => format!("/opt/botforge-bot/.venv/bin/{run}"),
        "typescript" => run.replace("node ", "/usr/bin/node "),
        _ => run.replace("./", "/opt/botforge-bot/"),
    };
    let exec_pre = match language {
        "typescript" => "ExecStartPre=/usr/bin/npm run build\n",
        _ => "",
    };
    format!(
        "[Unit]\nDescription=BotForge bot ({name})\nAfter=network-online.target\nWants=network-online.target\n\n[Service]\nType=simple\nUser=botforge\nGroup=botforge\nWorkingDirectory=/opt/botforge-bot\nEnvironmentFile=/opt/botforge-bot/.env\n{exec_pre}ExecStart={exec}\nRestart=always\nRestartSec=3\nNoNewPrivileges=true\nPrivateTmp=true\n\n[Install]\nWantedBy=multi-user.target\n",
        name = ir.name.replace(['\n', '\r'], " ")
    )
}

fn vps_install_script(ir: &ProjectIr, language: &str, options: &ExportOptions) -> String {
    let (build, _) = language_run_command(ir, language, options);
    let build_block = match language {
        "python" => {
            "python3 -m venv .venv\n. .venv/bin/activate\npip install -r requirements.txt\n"
                .to_string()
        }
        "typescript" => "npm install --no-audit --no-fund\nnpm run build\n".to_string(),
        _ => "cargo build --release\n".to_string(),
    };
    let _ = build;
    format!(
        "#!/usr/bin/env sh\n# Generated by BotForge Studio. Run on your VPS from the exported project folder as root.\nset -eu\nid botforge >/dev/null 2>&1 || useradd --system --home /opt/botforge-bot --shell /usr/sbin/nologin botforge\nmkdir -p /opt/botforge-bot\ncp -R . /opt/botforge-bot/\ncd /opt/botforge-bot\n{build_block}chown -R botforge:botforge /opt/botforge-bot\nif [ ! -f .env ]; then echo 'Copy deploy/env.production.example to .env and fill real values, then rerun or start the service.'; fi\ncp deploy/vps/botforge.service /etc/systemd/system/botforge-{slug}.service\nsystemctl daemon-reload\nsystemctl enable botforge-{slug}\n# After creating /opt/botforge-bot/.env: systemctl restart botforge-{slug}\n",
        slug = slugify(&ir.name)
    )
}

fn deploy_readme(
    ir: &ProjectIr,
    language: &str,
    options: &ExportOptions,
    deploy: &DeployOptions,
) -> String {
    let (build, run) = language_run_command(ir, language, options);
    let target = match deploy.target {
        DeployTarget::Local => "local",
        DeployTarget::Docker => "Docker",
        DeployTarget::Vps => "VPS (systemd)",
        DeployTarget::Paas => match deploy.provider {
            PaasProvider::Render => "PaaS · Render",
            PaasProvider::Railway => "PaaS · Railway",
            PaasProvider::Fly => "PaaS · Fly.io",
        },
    };
    let health_port = health_port(deploy, options);
    let domain = if deploy.domain.trim().is_empty() {
        "https://your-bot-domain.example".to_string()
    } else {
        deploy.domain.trim().trim_end_matches('/').to_string()
    };
    let mut out = String::new();
    out.push_str(&format!(
        "# Deploy guide — {}\n\nGenerated by BotForge Studio for **{target}** ({language}).\n\n",
        ir.name
    ));
    out.push_str("## Safety first\n\n- Secrets stay only in your own `.env` or PaaS secret settings. Never commit `.env` or put `TELEGRAM_BOT_TOKEN` in a project file, export, mini app or log.\n- `deploy/env.production.example` contains placeholders only.\n- Set a long random `BOTFORGE_ADMIN_TOKEN` to enable `/metrics`, `/admin` and `/admin/api/*`. Leave it empty to disable those endpoints (only `/health` stays public).\n\n");
    out.push_str("## Steps\n\n1. Copy `deploy/env.production.example` to `.env` (or add the same keys to your host's secret manager).\n2. Fill `TELEGRAM_BOT_TOKEN` from @BotFather and `BOTFORGE_ADMIN_TOKEN` with a long random value.\n");
    if options.transport == TransportMode::Webhook {
        out.push_str(&format!("3. Set `WEBHOOK_BASE_URL={domain}` and a random `WEBHOOK_SECRET`; the bot registers the webhook automatically on startup.\n"));
    } else {
        out.push_str("3. Polling mode needs no public URL; for a public health/admin endpoint expose the admin port.\n");
    }
    out.push_str("4. Start the bot with the command for your target below.\n5. Open the health check and admin panel (admin token required):\n");
    out.push_str(&format!("   - Health: `{domain}/health` (local container: `http://127.0.0.1:{health_port}/health`)\n"));
    out.push_str(&format!(
        "   - Admin panel: `{domain}/admin` (local: `http://127.0.0.1:{health_port}/admin`)\n"
    ));
    out.push_str("   - Metrics (Bearer admin token): `/metrics`; Stats: `/admin/api/stats`; Backup: `/admin/api/backup`; Broadcast: POST `/admin/api/broadcast` with `{text, segment, offset, limit}`.\n\n");
    out.push_str("## Commands\n\n");
    if !build.is_empty() {
        out.push_str(&format!("```bash\n{build}\n```\n\n"));
    }
    match deploy.target {
        DeployTarget::Local => {
            out.push_str("```bash\n./deploy/local/start.sh\n# or on Windows:\ndeploy\\local\\start.bat\n```\n\n");
            out.push_str(&format!("Run manually: `{run}`\n\n"));
        }
        DeployTarget::Docker => {
            out.push_str("```bash\ncp deploy/env.production.example .env\ndocker compose up -d --build\ndocker compose ps\ndocker compose logs -f bot\n```\n\n");
        }
        DeployTarget::Vps => {
            out.push_str("```bash\n# Upload/export the project folder to your VPS, then as root:\nsh deploy/vps/install.sh\n# create /opt/botforge-bot/.env first, then:\nsystemctl restart botforge-<slug>\nsystemctl status botforge-<slug>\n```\n\n");
            out.push_str("Use `deploy/vps/Caddyfile.example` with Caddy (or another HTTPS reverse proxy) for automatic TLS before registering a webhook.\n\n");
        }
        DeployTarget::Paas => {
            match deploy.provider {
                PaasProvider::Render => out.push_str("1. Push this folder to a Git repository.\n2. In Render choose **New → Blueprint** and pick `render.yaml`, then fill secret env vars in the dashboard.\n3. Set health check path `/health` (already in the blueprint).\n\n"),
                PaasProvider::Railway => out.push_str("1. Push this folder to a Git repository.\n2. In Railway choose **New Project → Deploy from repo**; `railway.json` selects the Dockerfile and `/health`.\n3. Add secret env vars in Variables, then deploy and copy the public domain into `WEBHOOK_BASE_URL` when using webhook mode.\n\n"),
                PaasProvider::Fly => out.push_str("1. Install `flyctl` and run `fly launch --no-deploy` in this folder (accept `fly.toml`).\n2. Set secrets: `fly secrets set TELEGRAM_BOT_TOKEN=... BOTFORGE_ADMIN_TOKEN=... WEBHOOK_SECRET=...`.\n3. Update `WEBHOOK_BASE_URL` to your `https://<app>.fly.dev` domain, then `fly deploy`.\n4. Health checks use `/health` on port `8080`.\n\n"),
            }
        }
    }
    out.push_str("## Observability & admin\n\n- Structured JSON logs with event names and safe fields (no secrets) are written to stdout/stderr.\n- `/health` returns `{\"ok\":true,...}`; `/metrics` returns Prometheus text counters; `/admin` serves the web admin panel.\n- Admin API: stats (users, subscribers, orders, revenue, errors, uptime), segmented broadcast (`all`, `users`, `admins`, `subscribers`, `tag:<tag>`) with paced resumable slices (`offset`, `limit`), and backup JSON download.\n- `deploy/backup.sh` downloads a backup JSON using `BOTFORGE_ADMIN_URL` and `BOTFORGE_ADMIN_TOKEN` environment variables (no secret is stored in the script).\n\n");
    out.push_str("## راهنمای فارسی\n\n- توکن ربات و توکن ادمین را فقط در `.env` یا بخش Secrets میزبان بگذار؛ هرگز در پروژه، خروجی، مینی‌اپ یا لاگ ذخیره نشوند.\n- آدرس `/health` سلامت ربات را برمی‌گرداند و `/metrics` شمارنده‌های Prometheus و `/admin` پنل مدیریت وب (نیازمند `BOTFORGE_ADMIN_TOKEN`) را می‌دهد.\n- پشتیبان‌گیری از طریق دکمه «Download backup JSON» در پنل ادمین یا اسکریپت `deploy/backup.sh` انجام می‌شود؛ پیام همگانی بخش‌بندی‌شده با `all/users/admins/subscribers/tag:<tag>` و ارسال تدریجی قابل ادامه است.\n");
    if has_mini_app_blocks(ir) || ir.mini_app.as_ref().is_some_and(|mini| mini.enabled) {
        out.push_str("\n## Mini app hosting\n\nHost the `miniapp/` folder on a public HTTPS address (for example GitHub Pages or Cloudflare Pages) and put that URL in the **Open mini app** block. Never put your bot token in it.\n");
    }
    if has_external_blocks(ir) {
        out.push_str("\n## External service secrets\n\nAdd the service env vars listed in `.env.example` to your environment/secrets too. `BOTFORGE_OFFLINE=1` disables outbound calls for tests.\n");
    }
    out
}

fn env_production_example(
    ir: &ProjectIr,
    options: &ExportOptions,
    deploy: &DeployOptions,
) -> String {
    let mut out = String::new();
    out.push_str("# Copy this file to .env and fill real values. Never commit .env.\n");
    out.push_str("TELEGRAM_BOT_TOKEN=replace-me-with-your-bot-token\n");
    out.push_str("LOG_LEVEL=INFO\n");
    out.push_str("BOTFORGE_LOG_FORMAT=json\n");
    out.push_str("BOTFORGE_MIN_SEND_INTERVAL=0.05\n");
    out.push_str("# Set a long random token to enable /metrics, /admin and /admin/api/*.\n");
    out.push_str("BOTFORGE_ADMIN_TOKEN=replace-me-with-a-long-random-token\n");
    out.push_str(
        "# Optional Redis queue for horizontal workers (for example redis://redis:6379/0).\n",
    );
    out.push_str("BOTFORGE_REDIS_URL=\n");
    out.push_str("BOTFORGE_WORKERS=1\n");
    out.push_str("BOTFORGE_ADMIN_HOST=0.0.0.0\n");
    out.push_str(&format!("PORT={}\n", deploy.port));
    if options.transport == TransportMode::Webhook {
        let domain = if deploy.domain.trim().is_empty() {
            "https://your-bot-domain.example".to_string()
        } else {
            deploy.domain.trim().trim_end_matches('/').to_string()
        };
        out.push_str(&format!("WEBHOOK_BASE_URL={domain}\n"));
        out.push_str("WEBHOOK_PATH=/telegram\n");
        out.push_str("WEBHOOK_SECRET=replace-me-with-a-random-secret\n");
    } else {
        out.push_str(&format!("BOTFORGE_ADMIN_PORT={}\n", deploy.admin_port));
    }
    if crate::database::database_enabled(ir) {
        out.push_str("BOTFORGE_DB_PATH=/data/botforge.db\n");
    }
    if has_external_blocks(ir) {
        out.push_str("BOTFORGE_OFFLINE=0\n");
        out.push_str("BOTFORGE_EXTERNAL_MIN_INTERVAL=0.25\n");
    }
    out
}

fn manifest_json(
    ir: &ProjectIr,
    language: &str,
    options: &ExportOptions,
    deploy: &DeployOptions,
) -> String {
    let target = match deploy.target {
        DeployTarget::Local => "local",
        DeployTarget::Docker => "docker",
        DeployTarget::Vps => "vps",
        DeployTarget::Paas => "paas",
    };
    let provider = match deploy.provider {
        PaasProvider::Render => "render",
        PaasProvider::Railway => "railway",
        PaasProvider::Fly => "fly",
    };
    serde_json::json!({
        "project": ir.name,
        "slug": slugify(&ir.name),
        "language": language,
        "target": target,
        "provider": provider,
        "transport": if options.transport == TransportMode::Webhook { "webhook" } else { "polling" },
        "healthPath": "/health",
        "metricsPath": "/metrics",
        "adminPath": "/admin",
        "adminApiPath": "/admin/api/stats",
        "backupPath": "/admin/api/backup",
        "broadcastPath": "/admin/api/broadcast",
        "healthPort": health_port(deploy, options),
        "adminPort": deploy.admin_port,
        "port": deploy.port,
        "envExample": "deploy/env.production.example",
        "deployGuide": "DEPLOY.md",
        "observability": {
            "structuredLogs": true,
            "metrics": "prometheus-text",
            "adminPanel": true,
            "errorReporting": "structured-log-and-admin-recent-errors",
            "backup": "admin-json-download"
        }
    })
    .to_string()
        + "\n"
}

/// Adds deployment files to a generated project file map.
pub fn append_deploy_files(
    files: &mut BTreeMap<String, String>,
    ir: &ProjectIr,
    language: &str,
    options: &ExportOptions,
    deploy: &DeployOptions,
) {
    let (_, run) = language_run_command(ir, language, options);
    files.insert(
        "DEPLOY.md".to_string(),
        deploy_readme(ir, language, options, deploy),
    );
    files.insert(
        "deploy/env.production.example".to_string(),
        env_production_example(ir, options, deploy),
    );
    files.insert(
        "deploy/manifest.json".to_string(),
        manifest_json(ir, language, options, deploy),
    );
    files.insert(
        "deploy/backup.sh".to_string(),
        "#!/usr/bin/env sh\nset -eu\n: \"${BOTFORGE_ADMIN_URL:?Set BOTFORGE_ADMIN_URL like https://bot.example.com}\"\n: \"${BOTFORGE_ADMIN_TOKEN:?Set BOTFORGE_ADMIN_TOKEN from your .env}\"\ncurl -fsS -H \"Authorization: Bearer $BOTFORGE_ADMIN_TOKEN\" \"$BOTFORGE_ADMIN_URL/admin/api/backup\" -o \"botforge-backup-$(date +%Y%m%d-%H%M%S).json\"\necho \"Backup saved.\"\n".to_string(),
    );
    match deploy.target {
        DeployTarget::Local => {
            files.insert(
                "deploy/local/start.sh".to_string(),
                format!(
                    "#!/usr/bin/env sh\nset -eu\nif [ ! -f .env ]; then echo 'Copy deploy/env.production.example to .env and fill it first.'; exit 1; fi\n{run}\n"
                ),
            );
            files.insert(
                "deploy/local/start.bat".to_string(),
                format!(
                    "@echo off\r\nif not exist .env (\r\necho Copy deploy\\env.production.example to .env and fill it first.\r\nexit /b 1\r\n)\r\n{run}\r\n"
                ),
            );
        }
        DeployTarget::Docker => {
            files.insert(
                "Dockerfile".to_string(),
                dockerfile(ir, language, options, deploy),
            );
            files.insert(
                ".dockerignore".to_string(),
                ".env\n.env.*\n!.env.example\nnode_modules\ndist\ntarget\n.git\n*.db\n".to_string(),
            );
            files.insert(
                "docker-compose.yml".to_string(),
                compose_yaml(ir, language, options, deploy),
            );
        }
        DeployTarget::Vps => {
            files.insert(
                "deploy/vps/botforge.service".to_string(),
                systemd_unit(ir, language, options),
            );
            files.insert(
                "deploy/vps/install.sh".to_string(),
                vps_install_script(ir, language, options),
            );
            files.insert(
                "deploy/vps/Caddyfile.example".to_string(),
                "# Example Caddy config for automatic HTTPS. Replace your-bot-domain.example.\nyour-bot-domain.example {\n  reverse_proxy 127.0.0.1:8080\n}\n".to_string(),
            );
        }
        DeployTarget::Paas => {
            files.insert(
                "Dockerfile".to_string(),
                dockerfile(ir, language, options, deploy),
            );
            files.insert(
                ".dockerignore".to_string(),
                ".env\n.env.*\n!.env.example\nnode_modules\ndist\ntarget\n.git\n*.db\n".to_string(),
            );
            match deploy.provider {
                PaasProvider::Render => {
                    files.insert("render.yaml".to_string(), render_yaml(ir, options, deploy));
                }
                PaasProvider::Railway => {
                    files.insert("railway.json".to_string(), railway_json(ir));
                }
                PaasProvider::Fly => {
                    files.insert("fly.toml".to_string(), fly_toml(ir, options, deploy));
                }
            }
        }
    }
}

pub fn deployment_files(
    ir: &ProjectIr,
    language: &str,
    options: &ExportOptions,
    deploy: &DeployOptions,
) -> Vec<ExportFile> {
    let mut files = BTreeMap::new();
    append_deploy_files(&mut files, ir, language, options, deploy);
    files
        .into_iter()
        .map(|(path, content)| ExportFile { path, content })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use botforge_ir::migrate_json;

    const WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");
    const SHOP: &str = include_str!("../../../fixtures/templates/shop-store.json");

    fn map(files: Vec<ExportFile>) -> BTreeMap<String, String> {
        files
            .into_iter()
            .map(|file| (file.path, file.content))
            .collect()
    }

    #[test]
    fn generates_docker_bundle_with_healthcheck_and_placeholders() {
        let ir = migrate_json(WELCOME).unwrap();
        let options = ExportOptions {
            transport: TransportMode::Webhook,
            ..ExportOptions::default()
        };
        let deploy = DeployOptions {
            target: DeployTarget::Docker,
            domain: "https://bot.example.com".to_string(),
            ..DeployOptions::default()
        };
        let files = map(deployment_files(&ir, "python", &options, &deploy));
        let dockerfile = &files["Dockerfile"];
        assert!(dockerfile.contains("HEALTHCHECK"));
        assert!(dockerfile.contains(":8080/health"));
        assert!(dockerfile.contains("EXPOSE 8080 8081"));
        assert!(dockerfile.contains("USER botforge"));
        assert!(!dockerfile.contains("TELEGRAM_BOT_TOKEN="));
        let env = &files["deploy/env.production.example"];
        assert!(env.contains("TELEGRAM_BOT_TOKEN=replace-me"));
        assert!(env.contains("BOTFORGE_ADMIN_TOKEN=replace-me"));
        assert!(env.contains("WEBHOOK_BASE_URL=https://bot.example.com"));
        let compose = &files["docker-compose.yml"];
        assert!(compose.contains("env_file"));
        assert!(compose.contains("healthcheck"));
        assert!(compose.contains("redis:7-alpine"));
        assert!(compose.contains("BOTFORGE_REDIS_URL"));
        assert!(files["deploy/manifest.json"].contains("\"healthPath\":\"/health\""));
        assert!(files["DEPLOY.md"].contains("Safety first"));
        assert!(files["DEPLOY.md"].contains("راهنمای فارسی"));
    }

    #[test]
    fn generates_polling_health_port_and_paas_templates() {
        let ir = migrate_json(WELCOME).unwrap();
        let options = ExportOptions::default();
        for (provider, expected_file, marker) in [
            (
                PaasProvider::Render,
                "render.yaml",
                "healthCheckPath: /health",
            ),
            (PaasProvider::Railway, "railway.json", "healthcheckPath"),
            (PaasProvider::Fly, "fly.toml", "path = \"/health\""),
        ] {
            let deploy = DeployOptions {
                target: DeployTarget::Paas,
                provider,
                admin_port: 9091,
                ..DeployOptions::default()
            };
            let files = map(deployment_files(&ir, "typescript", &options, &deploy));
            assert!(files["Dockerfile"].contains(":9091/health"));
            assert!(files[expected_file].contains(marker));
            assert!(files["Dockerfile"].contains("\"node\""));
            assert!(files["Dockerfile"].contains("dist/bot.js"));
            assert!(!files.contains_key("render.yaml") || provider == PaasProvider::Render);
            assert!(!files["Dockerfile"].contains("replace-me-with-your-bot-token"));
        }
    }

    #[test]
    fn generates_vps_systemd_local_scripts_and_database_volume() {
        let ir = migrate_json(SHOP).unwrap();
        let options = ExportOptions::default();
        let vps = map(deployment_files(
            &ir,
            "rust",
            &options,
            &DeployOptions {
                target: DeployTarget::Vps,
                ..DeployOptions::default()
            },
        ));
        assert!(vps["deploy/vps/botforge.service"].contains("[Service]"));
        assert!(vps["deploy/vps/botforge.service"].contains("WantedBy=multi-user.target"));
        assert!(vps["deploy/vps/botforge.service"]
            .contains("ExecStart=/opt/botforge-bot/target/release/"));
        assert!(vps["deploy/vps/install.sh"].contains("systemctl enable"));
        assert!(vps["deploy/vps/Caddyfile.example"].contains("reverse_proxy"));
        assert!(vps["deploy/env.production.example"].contains("BOTFORGE_DB_PATH=/data/botforge.db"));

        let local = map(deployment_files(
            &ir,
            "python",
            &options,
            &DeployOptions {
                target: DeployTarget::Local,
                ..DeployOptions::default()
            },
        ));
        assert!(local["deploy/local/start.sh"].contains("python"));
        assert!(local["deploy/local/start.bat"].contains("@echo off"));
        assert!(local["deploy/backup.sh"].contains("/admin/api/backup"));
        assert!(!local["deploy/backup.sh"].contains("ghp_"));
    }
}
