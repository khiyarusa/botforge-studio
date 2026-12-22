use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use botforge_codegen_typescript::{
    generate, generate_json, CommentsLanguage, ExportError, ExportFile, ExportOptions,
    FolderStructure, OutputMode, ReadmeLanguage, TransportMode,
};
use botforge_ir::{migrate_json, ProjectIr};
use serde_json::Value;

const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");
const INVALID_WRONG_TYPE: &str = include_str!("../../../fixtures/ir/invalid-wrong-type.json");

fn sample_ir() -> ProjectIr {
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
            if path
                .file_name()
                .is_some_and(|name| name == "node_modules" || name == "dist")
            {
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
fn generates_single_file_typescript_project() {
    let files = generate(&sample_ir(), &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    for path in [
        "bot.ts",
        "package.json",
        "tsconfig.json",
        ".env.example",
        ".gitignore",
        "README.md",
        "run.sh",
        "run.bat",
        "tests/bot.test.ts",
    ] {
        assert!(map.contains_key(path), "missing {path}");
    }
    assert!(!map.contains_key(".env"));
    assert!(!map.contains_key("Dockerfile"));
    assert!(file(&map, "package.json").contains("\"grammy\": \"1.48.0\""));
    assert!(file(&map, "package.json").contains("node dist/bot.js"));
    assert!(file(&map, "tsconfig.json").contains("\"strict\": true"));
    assert!(file(&map, "tsconfig.json").contains("\"noUncheckedIndexedAccess\": true"));
    assert!(file(&map, "bot.ts").contains("export class Logic"));
    assert!(file(&map, "bot.ts").contains("export function buildBot"));
    assert!(file(&map, "bot.ts").contains("bot.start()"));
    assert!(file(&map, "tests/bot.test.ts").contains("FakeTelegramTransport"));
    assert!(file(&map, "tests/bot.test.ts").contains("\"Hello!\""));
    assert!(file(&map, "README.md").contains("npm run typecheck"));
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
        "welcome_bot/index.ts",
        "welcome_bot/logic.ts",
        "welcome_bot/main.ts",
        "welcome_bot/runtime.ts",
        "tests/bot.test.ts",
    ] {
        assert!(package.contains_key(path), "missing {path}");
    }
    assert!(file(&package, "welcome_bot/logic.ts").contains("from \"./runtime.js\""));
    assert!(file(&package, "package.json").contains("node dist/welcome_bot/main.js"));

    let flat_options = ExportOptions {
        output_mode: OutputMode::MultiFile,
        structure: FolderStructure::Flat,
        ..ExportOptions::default()
    };
    let flat = file_map(&generate(&ir, &flat_options).unwrap());
    for path in ["logic.ts", "main.ts", "runtime.ts", "tests/bot.test.ts"] {
        assert!(flat.contains_key(path), "missing {path}");
    }
    assert!(file(&flat, "main.ts").contains("from \"./logic.js\""));
    assert!(file(&flat, "package.json").contains("node dist/main.js"));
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
    assert!(file(&files, "Dockerfile").contains("EXPOSE 8080"));
    assert!(file(&files, "Dockerfile").contains("FROM node:22-slim AS build"));
    assert!(file(&files, ".dockerignore").contains(".env"));
    assert!(file(&files, "bot.ts").contains("webhookCallback"));
    assert!(file(&files, "bot.ts").contains("setWebhook"));
    assert!(file(&files, "bot.ts").contains("آداپتور grammY"));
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
    assert!(html.contains("pointsPerTap: 1"));
    assert!(html.contains("botforge.miniapp.leaderboard"));
    assert!(!html.contains("TELEGRAM_BOT_TOKEN"));
    let code = file(&files, "bot.ts");
    assert!(code.contains("web_app_data"));
    assert!(code.contains("validateMiniAppData"));
    assert!(code.contains("sendMiniApp"));
    assert!(code.contains("webApp("));
    assert!(code.contains("isMiniApp"));
    assert!(
        code.contains("miniapp") || code.contains("Mini app URL must be a public HTTPS address")
    );
    assert!(file(&files, "README.md").contains("Mini app game"));
    assert!(file(&files, "README.fa.md").contains("مینی‌اپ بازی"));
    let tests = file(&files, "tests/bot.test.ts");
    assert!(tests.contains("mini app data is validated strictly"));
    assert!(tests.contains("miniAppData"));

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
    let code = file(&files, "bot.ts");
    for marker in [
        "ADMIN_PANEL_HTML",
        "handleOpsRequest",
        "/health",
        "/metrics",
        "/admin",
        "/admin/api/stats",
        "/admin/api/broadcast",
        "/admin/api/backup",
        "logStructured",
        "adminStatsJson",
        "adminBackupJson",
        "adminRecipientTotal",
        "recordError",
    ] {
        assert!(code.contains(marker), "missing {marker}");
    }
    assert!(file(&files, ".env.example").contains("BOTFORGE_ADMIN_TOKEN=replace-me"));
    assert!(file(&files, "tests/bot.test.ts").contains("admin stats, backup and segments"));
}

#[test]
fn committed_examples_match_generator() {
    let ir = sample_ir();
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../examples/typescript");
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
    assert!(conformance.contains_key("package-lock.json"));
    assert!(conformance.contains_key("sbom.cdx.json"));
    assert!(file(&conformance, "package-lock.json").contains("lockfileVersion\": 3"));
    assert!(file(&conformance, "sbom.cdx.json").contains("pkg:npm/grammy@1.48.0"));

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
fn stage_24_logic_blocks_generate_in_typescript() {
    let fixture = include_str!("../../../fixtures/ir/stage24-logic.json");
    let ir = migrate_json(fixture).expect("stage 24 fixture");
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.ts");
    for needle in [
        "private lastError = \"\";",
        "catch (error)",
        "new Promise((resolve) => setTimeout",
        "new RegExp(regexPattern)",
        "dead_letter:",
        "job:",
        "rateKey",
        "debounceKey",
        "lockKey",
        "throw new Error(assertMessage)",
        "sanitizeText.replace(/<[^>]*>/g",
        "const maskMode =",
    ] {
        assert!(
            code.contains(needle),
            "missing {needle} in generated TypeScript"
        );
    }
    assert!(file(&map, "tests/bot.test.ts").contains("FakeTelegramTransport"));
}

#[test]
fn stage_25_runtime_hardening_and_supply_chain_are_generated() {
    let files = generate(&sample_ir(), &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.ts");
    for needle in [
        "export function resolveTransport",
        "export function isDuplicateUpdate",
        "transport.failover",
        "bot.shutdown",
        "BOTFORGE_TRANSPORT",
        "update.duplicate",
        "webhookCallback",
    ] {
        assert!(
            code.contains(needle),
            "missing {needle} in generated TypeScript"
        );
    }
    assert!(file(&map, "package.json").contains("\"grammy\": \"1.48.0\""));
    assert!(file(&map, "package-lock.json").contains("lockfileVersion\": 3"));
    assert!(file(&map, "sbom.cdx.json").contains("pkg:npm/grammy@1.48.0"));
}

#[test]
fn stage_26_analytics_mysql_and_restore_generate_in_typescript() {
    let ir = migrate_json(include_str!("../../../fixtures/ir/stage26-analytics.json")).unwrap();
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.ts");
    for needle in [
        "analyticsSummary",
        "analytics:event:",
        "analytics:funnel:",
        "analytics:dau:",
        "restoreBackupJson",
        "errorRate",
    ] {
        assert!(
            code.contains(needle),
            "missing {needle} in analytics TypeScript"
        );
    }
    let mysql = migrate_json(include_str!("../../../fixtures/ir/stage26-mysql.json")).unwrap();
    let mysql_files = file_map(&generate(&mysql, &ExportOptions::default()).unwrap());
    let migration = file(&mysql_files, "migrations/0002_mig_2.sql");
    assert!(migration.contains("AUTO_INCREMENT PRIMARY KEY"));
    assert!(migration.contains("ENGINE=InnoDB"));
    assert!(file(&mysql_files, "seeds/seed.sql").contains("Mina O''Neil"));
}

#[test]
fn stage_31_ai_memory_and_cost_cap_generate_in_typescript() {
    let ir = migrate_json(include_str!("../../../fixtures/ir/stage31-ai.json")).unwrap();
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.ts");
    for needle in [
        "aiRagAnswer",
        "aiModerate",
        "aiIntent",
        "memorySave",
        "memory:",
        "BOTFORGE_AI_MAX_CALLS",
        "AI call cap reached",
        "this.tables[\"memory:\"",
    ] {
        assert!(
            code.contains(needle),
            "missing {needle} in stage31 TypeScript"
        );
    }
}
