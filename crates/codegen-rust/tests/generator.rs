use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use botforge_codegen_rust::{
    generate, generate_json, CommentsLanguage, ExportError, ExportFile, ExportOptions,
    FolderStructure, OutputMode, ReadmeLanguage, TransportMode,
};
use botforge_ir::migrate_json;
use serde_json::Value;

const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");
const INVALID_WRONG_TYPE: &str = include_str!("../../../fixtures/ir/invalid-wrong-type.json");

fn sample_ir() -> botforge_ir::ProjectIr {
    migrate_json(VALID_WELCOME).expect("welcome fixture")
}

fn file_map(files: &[ExportFile]) -> BTreeMap<String, String> {
    files
        .iter()
        .map(|file| (file.path.clone(), file.content.clone()))
        .collect()
}

fn file<'a>(files: &'a BTreeMap<String, String>, path: &str) -> &'a str {
    files
        .get(path)
        .unwrap_or_else(|| panic!("missing generated file {path}"))
}

fn read_tree(root: &Path) -> BTreeMap<String, String> {
    fn walk(root: &Path, current: &Path, files: &mut BTreeMap<String, String>) {
        for entry in fs::read_dir(current).unwrap() {
            let entry = entry.unwrap();
            let path = entry.path();
            if path.file_name().is_some_and(|name| name == "target") {
                continue;
            }
            if path.is_dir() {
                walk(root, &path, files);
            } else {
                let relative = path
                    .strip_prefix(root)
                    .unwrap()
                    .to_string_lossy()
                    .replace('\\', "/");
                files.insert(relative, fs::read_to_string(&path).unwrap());
            }
        }
    }
    let mut files = BTreeMap::new();
    walk(root, root, &mut files);
    files
}

#[test]
fn generates_single_file_rust_project() {
    let files = generate(&sample_ir(), &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    for path in [
        "src/lib.rs",
        "src/main.rs",
        "tests/bot.rs",
        "Cargo.toml",
        ".env.example",
        ".gitignore",
        "README.md",
        "run.sh",
        "run.bat",
    ] {
        assert!(map.contains_key(path), "missing {path}");
    }
    assert!(!map.contains_key(".env"));
    assert!(!map.contains_key("Dockerfile"));
    assert!(file(&map, "Cargo.toml").contains("teloxide = { version = \"0.17.0\""));
    assert!(file(&map, "Cargo.toml").contains("default-features = false"));
    assert!(file(&map, "Cargo.toml").contains("features = [\"rustls\", \"webhooks-axum\"]"));
    assert!(file(&map, "Cargo.toml").contains("[workspace]"));
    assert!(file(&map, "src/lib.rs").contains("pub struct Logic"));
    assert!(file(&map, "src/lib.rs").contains("pub enum BotError"));
    assert!(file(&map, "src/lib.rs").contains("pub trait Transport"));
    assert!(file(&map, "src/main.rs").contains("polling_default"));
    assert!(file(&map, "src/main.rs").contains("env_logger"));
    assert!(file(&map, "tests/bot.rs").contains("FakeTelegramTransport"));
    assert!(file(&map, "tests/bot.rs").contains("\"Hello!\""));
    assert!(file(&map, "README.md").contains("cargo test"));
    assert!(file(&map, "README.md").contains("rustup.rs"));
    assert!(file(&map, "run.bat").contains("target\\release\\welcome_bot.exe"));
}

#[test]
fn generates_multi_file_package_and_flat_projects() {
    let ir = sample_ir();
    let package_options = ExportOptions {
        output_mode: OutputMode::MultiFile,
        structure: FolderStructure::Package,
        ..ExportOptions::default()
    };
    let package = file_map(&generate(&ir, &package_options).unwrap());
    for path in [
        "src/lib.rs",
        "src/main.rs",
        "src/welcome_bot/mod.rs",
        "src/welcome_bot/logic.rs",
        "src/welcome_bot/runtime.rs",
        "tests/bot.rs",
    ] {
        assert!(package.contains_key(path), "missing {path}");
    }
    assert!(
        file(&package, "src/welcome_bot/logic.rs").contains("use crate::welcome_bot::runtime::")
    );
    assert!(file(&package, "src/lib.rs").contains("pub use welcome_bot::logic::Logic;"));

    let flat_options = ExportOptions {
        output_mode: OutputMode::MultiFile,
        structure: FolderStructure::Flat,
        ..ExportOptions::default()
    };
    let flat = file_map(&generate(&ir, &flat_options).unwrap());
    for path in [
        "src/lib.rs",
        "src/main.rs",
        "src/logic.rs",
        "src/runtime.rs",
        "tests/bot.rs",
    ] {
        assert!(flat.contains_key(path), "missing {path}");
    }
    assert!(file(&flat, "src/logic.rs").contains("use crate::runtime::"));
    assert!(file(&flat, "src/lib.rs").contains("pub use logic::Logic;"));
}

#[test]
fn supports_webhook_docker_bilingual_readme_and_persian_comments() {
    let options = ExportOptions {
        transport: TransportMode::Webhook,
        docker: true,
        readme_language: ReadmeLanguage::Both,
        comments_language: CommentsLanguage::Fa,
        ..ExportOptions::default()
    };
    let files = file_map(&generate(&sample_ir(), &options).unwrap());
    assert!(file(&files, "Cargo.toml").contains("webhooks-axum"));
    assert!(file(&files, "Cargo.toml").contains("url = \"2\""));
    assert!(file(&files, "src/main.rs").contains("webhooks::axum"));
    assert!(file(&files, "src/main.rs").contains("secret_token"));
    assert!(file(&files, "src/main.rs").contains("آداپتور teloxide"));
    assert!(file(&files, "Dockerfile").contains("EXPOSE 8080"));
    assert!(file(&files, "Dockerfile").contains("FROM rust:1.82-slim AS build"));
    assert!(file(&files, ".dockerignore").contains(".env"));
    assert!(file(&files, "README.md").contains("Webhook mode"));
    assert!(file(&files, "README.fa.md").contains("شروع سریع"));
    assert!(file(&files, ".env.example").contains("WEBHOOK_BASE_URL=https://example.com"));
}

#[test]
fn blocks_invalid_ir_and_reports_diagnostics() {
    let invalid = migrate_json(INVALID_WRONG_TYPE).unwrap();
    match generate(&invalid, &ExportOptions::default()).unwrap_err() {
        ExportError::InvalidIr(report) => {
            assert!(!report.valid);
            assert!(report
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "ir.wrong_input_type"));
        }
        other => panic!("unexpected error: {other:?}"),
    }
    let response: Value = serde_json::from_str(&generate_json(
        INVALID_WRONG_TYPE,
        &serde_json::to_string(&ExportOptions::default()).unwrap(),
    ))
    .unwrap();
    assert_eq!(response["ok"], Value::Bool(false));
    assert_eq!(response["error"], "invalid-ir");
}

#[test]
fn generates_mini_app_game_and_validated_handlers() {
    let raw = include_str!("../../../fixtures/templates/mini-app-game.json");
    let ir = migrate_json(raw).unwrap();
    let options = ExportOptions {
        readme_language: ReadmeLanguage::Both,
        ..ExportOptions::default()
    };
    let files = file_map(&generate(&ir, &options).unwrap());
    let html = file(&files, "miniapp/index.html");
    assert!(html.contains("Content-Security-Policy"));
    assert!(html.contains("https://telegram.org/js/telegram-web-app.js"));
    assert!(html.contains("tg.sendData"));
    assert!(html.contains("durationSeconds: 15"));
    assert!(html.contains("botforge.miniapp.leaderboard"));
    assert!(!html.contains("TELEGRAM_BOT_TOKEN"));
    let logic = file(&files, "src/lib.rs");
    assert!(logic.contains("validate_mini_app_data"));
    assert!(logic.contains("is_mini_app"));
    assert!(logic.contains("send_mini_app"));
    let adapter = file(&files, "src/main.rs");
    assert!(adapter.contains("web_app_data"));
    assert!(adapter.contains("WebAppInfo"));
    assert!(adapter.contains("send_mini_app"));
    assert!(file(&files, "Cargo.toml").contains("serde_json = \"1\""));
    assert!(file(&files, "README.md").contains("Mini app game"));
    assert!(file(&files, "README.fa.md").contains("مینی‌اپ بازی"));
    let tests = file(&files, "tests/bot.rs");
    assert!(tests.contains("fn mini_app_data_is_validated"));
    assert!(tests.contains("Some("));

    let disabled = raw.replace("\"enabled\": true", "\"enabled\": false");
    let disabled_ir = migrate_json(&disabled).unwrap();
    let disabled_files = file_map(&generate(&disabled_ir, &ExportOptions::default()).unwrap());
    assert!(!disabled_files.contains_key("miniapp/index.html"));

    let broken = raw.replace("\"#ff7a59\"", "\"red\"");
    let broken_ir = migrate_json(&broken).unwrap();
    assert!(matches!(
        generate(&broken_ir, &ExportOptions::default()).unwrap_err(),
        ExportError::InvalidIr(_)
    ));
}

#[test]
fn generates_observability_admin_panel_and_metrics() {
    let files = file_map(&generate(&sample_ir(), &ExportOptions::default()).unwrap());
    let logic = file(&files, "src/lib.rs");
    for marker in [
        "admin_stats_json",
        "admin_backup_json",
        "admin_recipient_total",
        "admin_recipients",
        "record_error",
    ] {
        assert!(logic.contains(marker), "missing {marker}");
    }
    let adapter = file(&files, "src/main.rs");
    for marker in [
        "ADMIN_PANEL_HTML",
        "ops_router",
        "/health",
        "/metrics",
        "/admin",
        "/admin/api/stats",
        "/admin/api/broadcast",
        "/admin/api/backup",
        "log_structured",
    ] {
        assert!(adapter.contains(marker), "missing {marker}");
    }
    assert!(file(&files, "Cargo.toml").contains("axum = \"0.8\""));
    assert!(file(&files, "Cargo.toml").contains("serde_json = \"1\""));
    assert!(file(&files, ".env.example").contains("BOTFORGE_ADMIN_TOKEN=replace-me"));
    assert!(file(&files, "tests/bot.rs").contains("admin_stats_backup_and_segments_work_locally"));
}

#[test]
fn committed_examples_match_generator() {
    let ir = sample_ir();
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../examples/rust");
    let single_options = ExportOptions {
        readme_language: ReadmeLanguage::Both,
        ..ExportOptions::default()
    };
    assert_eq!(
        read_tree(&root.join("welcome-single")),
        file_map(&generate(&ir, &single_options).unwrap())
    );
    let conformance_ir =
        migrate_json(include_str!("../../../fixtures/ir/conformance-suite.json")).unwrap();
    let conformance = file_map(&generate(&conformance_ir, &single_options).unwrap());
    assert_eq!(read_tree(&root.join("conformance")), conformance);
    assert!(conformance.contains_key("Cargo.lock"));
    assert!(conformance.contains_key("sbom.cdx.json"));
    assert!(file(&conformance, "Cargo.lock").contains("name = \"conformance_bot\""));
    assert!(file(&conformance, "sbom.cdx.json").contains("pkg:cargo/teloxide@0.17.0"));

    let multi_options = ExportOptions {
        output_mode: OutputMode::MultiFile,
        structure: FolderStructure::Package,
        docker: true,
        readme_language: ReadmeLanguage::Both,
        ..ExportOptions::default()
    };
    assert_eq!(
        read_tree(&root.join("welcome-multi")),
        file_map(&generate(&ir, &multi_options).unwrap())
    );

    let score_ir =
        migrate_json(include_str!("../../../fixtures/templates/score-game.json")).unwrap();
    let score_options = ExportOptions {
        output_mode: OutputMode::MultiFile,
        structure: FolderStructure::Package,
        docker: false,
        readme_language: ReadmeLanguage::Both,
        ..ExportOptions::default()
    };
    assert_eq!(
        read_tree(&root.join("score-game")),
        file_map(&generate(&score_ir, &score_options).unwrap())
    );

    for (name, template) in [
        (
            "quiz-game",
            include_str!("../../../fixtures/templates/quiz-game.json"),
        ),
        (
            "shop-store",
            include_str!("../../../fixtures/templates/shop-store.json"),
        ),
        (
            "ai-assistant",
            include_str!("../../../fixtures/templates/ai-assistant.json"),
        ),
        (
            "api-hub",
            include_str!("../../../fixtures/templates/api-hub.json"),
        ),
        (
            "discord-alerts",
            include_str!("../../../fixtures/templates/discord-alerts.json"),
        ),
        (
            "automation-demo",
            include_str!("../../../fixtures/templates/automation-demo.json"),
        ),
        (
            "game2d-demo",
            include_str!("../../../fixtures/templates/game2d-demo.json"),
        ),
        (
            "mini-app-game",
            include_str!("../../../fixtures/templates/mini-app-game.json"),
        ),
    ] {
        let template_ir = migrate_json(template).unwrap();
        assert_eq!(
            read_tree(&root.join(name)),
            file_map(&generate(&template_ir, &score_options).unwrap())
        );
    }
}

#[test]
fn stage_24_logic_blocks_generate_in_rust() {
    let fixture = include_str!("../../../fixtures/ir/stage24-logic.json");
    let ir = migrate_json(fixture).expect("stage 24 fixture");
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "src/lib.rs");
    for needle in [
        "last_error: String",
        "BotError::Config",
        "tokio::time::sleep",
        "regex::Regex::new",
        "dead_letter:",
        "job:",
        "rate_key",
        "debounce_key",
        "lock_key",
        "last_retry_error",
        "mask_mode",
        "sanitize_mode",
    ] {
        assert!(code.contains(needle), "missing {needle} in generated Rust");
    }
    assert!(file(&map, "Cargo.toml").contains("regex = \"1\""));
    assert!(file(&map, "tests/bot.rs").contains("FakeTelegramTransport"));
}

#[test]
fn stage_25_runtime_hardening_and_supply_chain_are_generated() {
    let files = generate(&sample_ir(), &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "src/main.rs");
    for needle in [
        "resolve_transport",
        "is_duplicate_update",
        "transport.failover",
        "bot.shutdown",
        "BOTFORGE_TRANSPORT",
        "update.duplicate",
        "tokio::signal::ctrl_c",
    ] {
        assert!(code.contains(needle), "missing {needle} in generated Rust");
    }
    assert!(file(&map, "Cargo.lock").contains("name = \"welcome_bot\""));
    assert!(file(&map, "sbom.cdx.json").contains("pkg:cargo/tokio@"));
}

#[test]
fn stage_26_analytics_mysql_and_restore_generate_in_rust() {
    let ir = migrate_json(include_str!("../../../fixtures/ir/stage26-analytics.json")).unwrap();
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "src/lib.rs");
    for needle in [
        "analytics_summary",
        "analytics:event:",
        "analytics:funnel:",
        "analytics:dau:",
        "restore_backup_json",
        "errorRate",
    ] {
        assert!(code.contains(needle), "missing {needle} in analytics Rust");
    }
    let mysql = migrate_json(include_str!("../../../fixtures/ir/stage26-mysql.json")).unwrap();
    let mysql_files = file_map(&generate(&mysql, &ExportOptions::default()).unwrap());
    let migration = file(&mysql_files, "migrations/0002_mig_2.sql");
    assert!(migration.contains("AUTO_INCREMENT PRIMARY KEY"));
    assert!(migration.contains("ENGINE=InnoDB"));
    assert!(file(&mysql_files, "seeds/seed.sql").contains("Mina O''Neil"));
}

#[test]
fn stage_31_ai_memory_and_cost_cap_generate_in_rust() {
    let ir = migrate_json(include_str!("../../../fixtures/ir/stage31-ai.json")).unwrap();
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "src/lib.rs");
    for needle in [
        "ai_rag_answer",
        "ai_moderate",
        "ai_intent",
        "memory_save",
        "memory:",
        "BOTFORGE_AI_MAX_CALLS",
        "AI call cap reached",
        "self.tables.get(&format!(\"memory:",
    ] {
        assert!(code.contains(needle), "missing {needle} in stage31 Rust");
    }
}
