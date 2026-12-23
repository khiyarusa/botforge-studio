use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use botforge_codegen_python::{
    generate, generate_json, CommentsLanguage, ExportError, ExportFile, ExportOptions,
    FolderStructure, OutputMode, ReadmeLanguage, TransportMode,
};
use botforge_ir::{migrate_json, validate_project, IrBlock, ProjectIr, ALL_BLOCK_TYPES};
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

fn write_files(root: &Path, files: &[ExportFile]) {
    for file in files {
        let relative = Path::new(&file.path);
        assert!(!relative.is_absolute());
        assert!(!file.path.contains(".."));
        let destination = root.join(relative);
        if let Some(parent) = destination.parent() {
            fs::create_dir_all(parent).unwrap();
        }
        fs::write(destination, &file.content).unwrap();
    }
}

fn temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "botforge-codegen-{label}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn run_command(dir: &Path, program: &str, args: &[&str]) -> String {
    let output = Command::new(program)
        .args(args)
        .current_dir(dir)
        .output()
        .unwrap_or_else(|error| panic!("failed to run {program}: {error}"));
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        output.status.success(),
        "{program} {:?} failed\nstdout:\n{stdout}\nstderr:\n{stderr}",
        args
    );
    format!("{stdout}{stderr}")
}

#[test]
fn generates_single_file_project_with_readme_env_scripts_and_tests() {
    let ir = sample_ir();
    let options = ExportOptions::default();
    let files = generate(&ir, &options).expect("single file generation");
    let map = file_map(&files);

    for path in [
        "bot.py",
        "requirements.txt",
        ".env.example",
        "README.md",
        "run.sh",
        "run.bat",
        "tests/__init__.py",
        "tests/test_bot.py",
    ] {
        assert!(map.contains_key(path), "missing {path}");
    }
    assert!(!map.contains_key(".env"));
    assert!(!map.contains_key("Dockerfile"));
    assert!(file(&map, "requirements.txt").contains("aiogram==3.34.0"));
    assert!(file(&map, "bot.py").contains("class Logic"));
    assert!(file(&map, "bot.py").contains("build_aiogram_app"));
    assert!(file(&map, "bot.py").contains("start_polling"));
    assert!(file(&map, "README.md").contains("python -m unittest discover -s tests -v"));
    assert!(
        file(&map, ".env.example").contains("TELEGRAM_BOT_TOKEN=replace-me-with-your-bot-token")
    );
    assert!(file(&map, "tests/test_bot.py").contains("FakeTelegramTransport"));
    assert!(file(&map, "tests/test_bot.py").contains("\"Hello!\""));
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
        "welcome_bot/__init__.py",
        "welcome_bot/__main__.py",
        "welcome_bot/logic.py",
        "welcome_bot/main.py",
        "welcome_bot/runtime.py",
        "tests/test_bot.py",
    ] {
        assert!(package.contains_key(path), "missing {path}");
    }
    assert!(file(&package, "welcome_bot/logic.py").contains("from .runtime import"));
    assert!(file(&package, "run.sh").contains("python -m welcome_bot.main"));
    assert!(file(&package, "README.md").contains("python -m welcome_bot.main"));

    let flat_options = ExportOptions {
        output_mode: OutputMode::MultiFile,
        structure: FolderStructure::Flat,
        ..ExportOptions::default()
    };
    let flat = file_map(&generate(&ir, &flat_options).unwrap());
    for path in ["logic.py", "main.py", "runtime.py", "tests/test_bot.py"] {
        assert!(flat.contains_key(path), "missing {path}");
    }
    assert!(file(&flat, "logic.py").contains("from runtime import"));
    assert!(file(&flat, "run.sh").contains("python main.py"));
    assert!(file(&flat, "README.md").contains("python main.py"));
}

#[test]
fn supports_webhook_docker_persian_readme_and_comments() {
    let ir = sample_ir();
    let options = ExportOptions {
        transport: TransportMode::Webhook,
        docker: true,
        readme_language: ReadmeLanguage::Both,
        comments_language: CommentsLanguage::Fa,
        ..ExportOptions::default()
    };
    let files = file_map(&generate(&ir, &options).unwrap());

    assert!(files.contains_key("Dockerfile"));
    assert!(files.contains_key(".dockerignore"));
    assert!(file(&files, ".dockerignore").contains(".env"));
    assert!(file(&files, "Dockerfile").contains("EXPOSE 8080"));
    assert!(file(&files, ".env.example").contains("WEBHOOK_BASE_URL=https://example.com"));
    assert!(file(&files, "bot.py").contains("set_webhook"));
    assert!(file(&files, "bot.py").contains("SimpleRequestHandler"));
    assert!(file(&files, "bot.py").contains("آداپتور aiogram 3"));
    assert!(file(&files, "README.md").contains("Quick start"));
    assert!(file(&files, "README.md").contains("Webhook mode"));
    assert!(file(&files, "README.fa.md").contains("شروع سریع"));

    let fa_only = ExportOptions {
        readme_language: ReadmeLanguage::Fa,
        ..ExportOptions::default()
    };
    let fa_files = file_map(&generate(&ir, &fa_only).unwrap());
    assert!(file(&fa_files, "README.md").contains("شروع سریع"));
    assert!(!fa_files.contains_key("README.fa.md"));
}

#[test]
fn refuses_broken_ir_before_generating_code() {
    let invalid = migrate_json(INVALID_WRONG_TYPE).expect("fixture parses");
    let error = generate(&invalid, &ExportOptions::default()).unwrap_err();
    match error {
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
    assert!(response["diagnostics"]
        .as_array()
        .unwrap()
        .iter()
        .any(|diagnostic| diagnostic["code"] == "ir.wrong_input_type"));

    let invalid_options = generate_json(VALID_WELCOME, "{ nope");
    let parsed: Value = serde_json::from_str(&invalid_options).unwrap();
    assert_eq!(parsed["error"], "invalid-options");
}

#[test]
fn generated_projects_compile_and_pass_behavior_tests() {
    let ir = sample_ir();
    let variants = [
        ("single", ExportOptions::default()),
        (
            "multi-package",
            ExportOptions {
                output_mode: OutputMode::MultiFile,
                structure: FolderStructure::Package,
                ..ExportOptions::default()
            },
        ),
        (
            "multi-flat",
            ExportOptions {
                output_mode: OutputMode::MultiFile,
                structure: FolderStructure::Flat,
                ..ExportOptions::default()
            },
        ),
        (
            "webhook-docker-fa",
            ExportOptions {
                transport: TransportMode::Webhook,
                docker: true,
                readme_language: ReadmeLanguage::Both,
                comments_language: CommentsLanguage::Fa,
                ..ExportOptions::default()
            },
        ),
    ];

    for (label, options) in variants {
        let files = generate(&ir, &options).unwrap();
        let dir = temp_dir(label);
        write_files(&dir, &files);
        let python_files: Vec<String> = files
            .iter()
            .filter(|file| file.path.ends_with(".py"))
            .map(|file| file.path.clone())
            .collect();
        let args = std::iter::once("-m")
            .chain(std::iter::once("py_compile"))
            .chain(python_files.iter().map(String::as_str))
            .collect::<Vec<_>>();
        run_command(&dir, "python3", &args);
        run_command(
            &dir,
            "python3",
            &["-m", "unittest", "discover", "-s", "tests", "-v"],
        );
        for file in &files {
            assert!(!file.content.contains("ghp_"));
            assert!(!file.content.contains("sk-live-"));
            assert!(!file.content.contains("AKIA"));
            assert!(!file.content.contains("-----BEGIN PRIVATE KEY"));
        }
        fs::remove_dir_all(dir).unwrap();
    }
}

fn read_tree(root: &Path) -> BTreeMap<String, String> {
    fn walk(root: &Path, current: &Path, files: &mut BTreeMap<String, String>) {
        for entry in fs::read_dir(current).unwrap() {
            let entry = entry.unwrap();
            let path = entry.path();
            if path.file_name().is_some_and(|name| name == "__pycache__") {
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
    let code = file(&files, "bot.py");
    assert!(code.contains("web_app_data"));
    assert!(code.contains("WebAppInfo"));
    assert!(code.contains("validate_mini_app_data"));
    assert!(code.contains("send_mini_app"));
    assert!(code.contains("is_mini_app"));
    assert!(file(&files, "README.md").contains("Mini app game"));
    assert!(file(&files, "README.fa.md").contains("مینی‌اپ بازی"));
    let tests = file(&files, "tests/test_bot.py");
    assert!(tests.contains("test_mini_app_data_is_validated"));
    assert!(tests.contains("mini_app_data"));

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
    let code = file(&files, "bot.py");
    for marker in [
        "_ADMIN_PANEL_HTML",
        "_ops_health",
        "/health",
        "/metrics",
        "/admin",
        "/admin/api/stats",
        "/admin/api/broadcast",
        "/admin/api/backup",
        "_log_structured",
        "admin_stats_json",
        "admin_backup_json",
        "admin_recipient_total",
        "record_error",
    ] {
        assert!(code.contains(marker), "missing {marker}");
    }
    assert!(file(&files, ".env.example").contains("BOTFORGE_ADMIN_TOKEN=replace-me"));
    assert!(file(&files, "tests/test_bot.py").contains("test_admin_stats_backup_and_segments"));
}

#[test]
fn committed_examples_match_generator() {
    let ir = sample_ir();
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../examples/python");
    let single_options = ExportOptions {
        readme_language: ReadmeLanguage::Both,
        ..ExportOptions::default()
    };
    let single_expected = file_map(&generate(&ir, &single_options).unwrap());
    assert_eq!(read_tree(&root.join("welcome-single")), single_expected);

    let conformance_ir =
        migrate_json(include_str!("../../../fixtures/ir/conformance-suite.json")).unwrap();
    let conformance_files = file_map(&generate(&conformance_ir, &single_options).unwrap());
    assert_eq!(read_tree(&root.join("conformance")), conformance_files);
    for path in ["requirements.lock", "sbom.cdx.json"] {
        assert!(conformance_files.contains_key(path), "missing {path}");
    }
    assert!(file(&conformance_files, "requirements.lock").contains("aiogram==3.34.0"));
    assert!(file(&conformance_files, "sbom.cdx.json").contains("\"bomFormat\": \"CycloneDX\""));
    assert!(!conformance_files.contains_key("Dockerfile"));

    let multi_options = ExportOptions {
        output_mode: OutputMode::MultiFile,
        structure: FolderStructure::Package,
        docker: true,
        readme_language: ReadmeLanguage::Both,
        ..ExportOptions::default()
    };
    let multi_expected = file_map(&generate(&ir, &multi_options).unwrap());
    assert_eq!(read_tree(&root.join("welcome-multi")), multi_expected);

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
fn generated_logic_handles_buttons_variables_tables_and_conditions() {
    let blocks = vec![
        IrBlock {
            id: "evt-menu".into(),
            block_type: "event_command".into(),
            fields: BTreeMap::from([("command".into(), Value::from("/menu"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: Some("menu".into()),
        },
        IrBlock {
            id: "menu".into(),
            block_type: "send_buttons".into(),
            fields: BTreeMap::from([
                ("button1".into(), Value::from("Yes")),
                ("button2".into(), Value::from("No")),
            ]),
            inputs: BTreeMap::from([("text".into(), "menu-text".into())]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "menu-text".into(),
            block_type: "text_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from("Pick one"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "evt-yes".into(),
            block_type: "event_button".into(),
            fields: BTreeMap::from([("payload".into(), Value::from("Yes"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: Some("picked".into()),
        },
        IrBlock {
            id: "picked".into(),
            block_type: "send_message".into(),
            fields: BTreeMap::new(),
            inputs: BTreeMap::from([("text".into(), "picked-text".into())]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "picked-text".into(),
            block_type: "text_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from("Picked"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "evt-score".into(),
            block_type: "event_command".into(),
            fields: BTreeMap::from([("command".into(), Value::from("/score"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: Some("set-score".into()),
        },
        IrBlock {
            id: "set-score".into(),
            block_type: "number_set".into(),
            fields: BTreeMap::from([("name".into(), Value::from("score"))]),
            inputs: BTreeMap::from([("value".into(), "sum".into())]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "sum".into(),
            block_type: "math_add".into(),
            fields: BTreeMap::new(),
            inputs: BTreeMap::from([("a".into(), "two".into()), ("b".into(), "three".into())]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "two".into(),
            block_type: "number_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from(2))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "three".into(),
            block_type: "number_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from(3))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "evt-check".into(),
            block_type: "event_command".into(),
            fields: BTreeMap::from([("command".into(), Value::from("/check"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: Some("if-block".into()),
        },
        IrBlock {
            id: "if-block".into(),
            block_type: "logic_if".into(),
            fields: BTreeMap::new(),
            inputs: BTreeMap::from([("condition".into(), "compare".into())]),
            statements: BTreeMap::from([("do".into(), "ok-send".into())]),
            next: None,
        },
        IrBlock {
            id: "compare".into(),
            block_type: "logic_compare_number".into(),
            fields: BTreeMap::from([("operator".into(), Value::from(">"))]),
            inputs: BTreeMap::from([
                ("a".into(), "get-score".into()),
                ("b".into(), "zero".into()),
            ]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "get-score".into(),
            block_type: "number_get".into(),
            fields: BTreeMap::from([("name".into(), Value::from("score"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "zero".into(),
            block_type: "number_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from(0))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "ok-send".into(),
            block_type: "send_message".into(),
            fields: BTreeMap::new(),
            inputs: BTreeMap::from([("text".into(), "ok-text".into())]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "ok-text".into(),
            block_type: "text_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from("Positive"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "evt-save".into(),
            block_type: "event_command".into(),
            fields: BTreeMap::from([("command".into(), Value::from("/save"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: Some("save-row".into()),
        },
        IrBlock {
            id: "save-row".into(),
            block_type: "table_save".into(),
            fields: BTreeMap::new(),
            inputs: BTreeMap::from([("row".into(), "row".into())]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "row".into(),
            block_type: "table_row".into(),
            fields: BTreeMap::new(),
            inputs: BTreeMap::from([
                ("key".into(), "row-key".into()),
                ("value".into(), "row-value".into()),
            ]),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "row-key".into(),
            block_type: "text_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from("color"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
        IrBlock {
            id: "row-value".into(),
            block_type: "text_literal".into(),
            fields: BTreeMap::from([("value".into(), Value::from("blue"))]),
            inputs: BTreeMap::new(),
            statements: BTreeMap::new(),
            next: None,
        },
    ];
    let ir = ProjectIr {
        ir_version: 5,
        project_id: "behavior".into(),
        name: "Behavior bot".into(),
        database: None,
        mini_app: None,
        blocks,
    };
    assert!(
        validate_project(&ir).valid,
        "{:?}",
        validate_project(&ir).diagnostics
    );

    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let dir = temp_dir("behavior");
    write_files(&dir, &files);
    let script = r#"
import asyncio
import sys
sys.path.insert(0, ".")
import bot as app

class FakeTransport:
    def __init__(self):
        self.messages = []
    async def send_message(self, text, buttons=None, reply_to=None):
        self.messages.append({"text": text, "buttons": [b.text for b in (buttons or [])]})

async def main():
    logic = app.Logic()
    user = app.User(id=1, name="Mina", username="mina_test")
    transport = FakeTransport()
    await logic.handle_message("/menu", user, transport)
    assert transport.messages[0] == {"text": "Pick one", "buttons": ["Yes", "No"]}, transport.messages
    await logic.handle_message("Yes", user, transport, is_button=True)
    assert transport.messages[-1]["text"] == "Picked", transport.messages
    await logic.handle_message("/score", user, transport)
    assert logic.variables["score"] == 5, logic.variables
    await logic.handle_message("/check", user, transport)
    assert transport.messages[-1]["text"] == "Positive", transport.messages
    await logic.handle_message("/save", user, transport)
    assert logic.tables == {"color": "blue"}, logic.tables

asyncio.run(main())
"#;
    let script_path = dir.join("check_behavior.py");
    fs::write(&script_path, script).unwrap();
    run_command(&dir, "python3", &["check_behavior.py"]);
    run_command(
        &dir,
        "python3",
        &["-m", "unittest", "discover", "-s", "tests", "-v"],
    );
    fs::remove_dir_all(dir).unwrap();
}

#[test]
fn supports_every_catalog_block_type() {
    for block_type in ALL_BLOCK_TYPES {
        assert!(
            botforge_codegen_python::supports_block(block_type),
            "missing {block_type}"
        );
    }
}

#[test]
fn stage_24_logic_blocks_generate_and_run_in_python() {
    let fixture = include_str!("../../../fixtures/ir/stage24-logic.json");
    let ir = migrate_json(fixture).expect("stage 24 fixture");
    assert!(
        validate_project(&ir).valid,
        "{:?}",
        validate_project(&ir).diagnostics
    );
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.py");
    for needle in [
        "def _run_b_try",
        "def _run_b_retry",
        "self._last_error",
        "asyncio.sleep",
        "dead_letter:",
        "job:",
        "rate:demo",
        "debounce:tap",
        "lock:pay:",
        "RuntimeError",
        "re.search(pattern, text)",
        "def _value_b_sanitized",
        "def _value_b_masked",
    ] {
        assert!(
            code.contains(needle),
            "missing {needle} in generated Python"
        );
    }
    let dir = temp_dir("stage24");
    write_files(&dir, &files);
    let script = r#"
import asyncio
import sys
sys.path.insert(0, ".")
import bot as app

class FakeTransport:
    def __init__(self):
        self.messages = []
    async def send_message(self, text, buttons=None, reply_to=None):
        self.messages.append({"text": text, "buttons": [b.text for b in (buttons or [])]})
    async def send_media(self, kind, url, caption):
        self.messages.append({"text": caption, "buttons": []})
    async def send_keyboard(self, text, buttons):
        self.messages.append({"text": text, "buttons": list(buttons)})
    async def edit_message(self, message_id, text):
        self.messages.append({"text": text, "buttons": []})
    async def delete_message(self, message_id):
        pass
    async def pin_message(self, message_id):
        pass
    async def send_to_channel(self, chat_id, text):
        self.messages.append({"text": f"[{chat_id}] {text}", "buttons": []})
    async def send_mini_app(self, text, url, button):
        self.messages.append({"text": text, "buttons": [button]})
    async def warn_user(self, user, reason):
        pass
    async def mute_user(self, user, minutes):
        pass
    async def ban_user(self, user, reason):
        pass
    async def set_role(self, user, role):
        pass

async def main():
    logic = app.Logic()
    user = app.User(id=7, name="Mina", username="mina_test")
    transport = FakeTransport()
    await logic.handle_message("/logic", user, transport)
    assert [message["text"] for message in transport.messages] == ["Sorry, try again.", "Finished."], transport.messages
    assert logic.tables["dead_letter:1"] == "order-42|order check failed", logic.tables
    transport.messages.clear()
    await logic.handle_message("/retry", user, transport)
    assert logic.variables["tries"] == 2, logic.variables
    assert transport.messages[-1]["text"] == "Recovered!", transport.messages
    transport.messages.clear()
    await logic.handle_message("/async", user, transport)
    assert [message["text"] for message in transport.messages] == ["Allowed", "Debounced", "Locked", "Async done"], transport.messages
    assert any(key.startswith("job:1") and value.endswith("|digest") for key, value in logic.tables.items()), logic.tables
    assert not any(key.startswith("lock:pay:") for key in logic.tables), logic.tables
    transport.messages.clear()
    await logic.handle_message("/validation", user, transport)
    assert transport.messages[-1]["text"] == "m***@example.com|Hi", transport.messages

asyncio.run(main())
"#;
    let script_path = dir.join("check_stage24.py");
    fs::write(&script_path, script).unwrap();
    run_command(&dir, "python3", &["check_stage24.py"]);
    run_command(
        &dir,
        "python3",
        &["-m", "unittest", "discover", "-s", "tests", "-v"],
    );
    fs::remove_dir_all(dir).unwrap();
}

#[test]
fn stage_25_runtime_hardening_and_supply_chain_are_generated() {
    let files = generate(&sample_ir(), &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.py");
    for needle in [
        "def resolve_transport",
        "def _is_duplicate_update",
        "async def _run_polling",
        "transport.failover",
        "bot.shutdown",
        "BOTFORGE_TRANSPORT",
        "update.duplicate",
        "BOTFORGE_QUEUE_MAX",
        "queue.backpressure",
    ] {
        assert!(
            code.contains(needle),
            "missing {needle} in generated Python"
        );
    }
    assert_eq!(file(&map, "requirements.txt"), "aiogram==3.34.0\n");
    assert!(file(&map, "requirements.lock").contains("aiohttp=="));
    assert!(file(&map, "sbom.cdx.json").contains("pkg:pypi/aiogram@3.34.0"));
}

#[test]
fn stage_26_analytics_mysql_seed_and_restore_generate_and_run() {
    let analytics_fixture = include_str!("../../../fixtures/ir/stage26-analytics.json");
    let analytics_ir = migrate_json(analytics_fixture).expect("analytics fixture");
    assert!(validate_project(&analytics_ir).valid);
    let files = generate(&analytics_ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.py");
    for needle in [
        "def _analytics_summary",
        "analytics:event:",
        "analytics:funnel:",
        "analytics:dau:",
        "def _analytics_hash",
        "errorRate",
        "def restore_backup_json",
    ] {
        assert!(
            code.contains(needle),
            "missing {needle} in analytics Python"
        );
    }
    let dir = temp_dir("stage26-analytics");
    write_files(&dir, &files);
    let script = r#"
import asyncio
import json
import sys
sys.path.insert(0, ".")
import bot as app

class FakeTransport:
    def __init__(self): self.messages = []
    async def send_message(self, text, buttons=None, reply_to=None): self.messages.append(text)
    async def send_media(self, *args): pass
    async def send_keyboard(self, *args): pass
    async def edit_message(self, *args): pass
    async def delete_message(self, *args): pass
    async def pin_message(self, *args): pass
    async def send_to_channel(self, *args): pass
    async def send_mini_app(self, *args): pass
    async def warn_user(self, *args): pass
    async def mute_user(self, *args): pass
    async def ban_user(self, *args): pass
    async def set_role(self, *args): pass

async def main():
    logic = app.Logic()
    user = app.User(id=1001, name="Mina", username="mina_test")
    transport = FakeTransport()
    await logic.handle_message("/track", user, transport)
    await logic.handle_message("/track", user, transport)
    assert transport.messages == ["Count:1", "Count:2"], transport.messages
    assert logic.tables["analytics:event:order_paid"] == "2"
    assert logic.tables["analytics:funnel:01:start"] == "2"
    assert logic.tables["analytics:funnel:02:pay"] == "2"
    assert not any("1001" in key for key in logic.tables if key.startswith("analytics:"))
    transport.messages.clear()
    await logic.handle_message("/stats", user, transport)
    assert transport.messages == ["Rate:0"], transport.messages
    stats = json.loads(logic.admin_stats_json())
    assert stats["analytics"]["events"]["order_paid"] == 2
    assert stats["analytics"]["funnel"][0]["step"] == "start"
    assert stats["analytics"]["dau"] >= 1
    backup = logic.admin_backup_json()
    assert logic.restore_backup_json(backup)
    assert logic.restore_backup_json(json.dumps({"variables": {"x": 2}, "tables": {"t": "v"}}))
    assert logic.variables["x"] == 2 and logic.tables["t"] == "v"
    assert not logic.restore_backup_json("not-json")

asyncio.run(main())
"#;
    std::fs::write(dir.join("check_stage26.py"), script).unwrap();
    run_command(&dir, "python3", &["check_stage26.py"]);
    run_command(
        &dir,
        "python3",
        &["-m", "unittest", "discover", "-s", "tests", "-v"],
    );
    fs::remove_dir_all(dir).unwrap();

    let mysql_fixture = include_str!("../../../fixtures/ir/stage26-mysql.json");
    let mysql_ir = migrate_json(mysql_fixture).expect("mysql fixture");
    assert!(validate_project(&mysql_ir).valid);
    let mysql_files = generate(&mysql_ir, &ExportOptions::default()).unwrap();
    let mysql_map = file_map(&mysql_files);
    let migration = file(&mysql_map, "migrations/0002_mig_2.sql");
    assert!(migration.contains("AUTO_INCREMENT PRIMARY KEY"));
    assert!(migration.contains("ENGINE=InnoDB"));
    assert!(migration.contains("DATETIME"));
    assert!(file(&mysql_map, "seeds/seed.sql").contains("INSERT INTO `players`"));
    assert!(file(&mysql_map, "seeds/seed.sql").contains("Mina O''Neil"));
}

#[test]
fn stage_31_ai_blocks_memory_and_cost_cap_generate_and_run() {
    let ir =
        migrate_json(include_str!("../../../fixtures/ir/stage31-ai.json")).expect("ai fixture");
    assert!(validate_project(&ir).valid);
    let files = generate(&ir, &ExportOptions::default()).unwrap();
    let map = file_map(&files);
    let code = file(&map, "bot.py");
    for needle in [
        "def _ai_rag_answer",
        "def _ai_moderate",
        "def _ai_intent",
        "def _memory_save",
        "BOTFORGE_AI_MAX_CALLS",
        "AI call cap reached",
        "return self.tables.get(\"memory:\"",
    ] {
        assert!(code.contains(needle), "missing {needle} in stage31 Python");
    }
    let dir = temp_dir("stage31-ai");
    write_files(&dir, &files);
    let script = r#"
import asyncio
import json
import os
import sys
sys.path.insert(0, ".")
import bot as app

class FakeTransport:
    def __init__(self): self.messages = []
    async def send_message(self, text, buttons=None, reply_to=None): self.messages.append(text)
    async def send_media(self, *args): pass
    async def send_keyboard(self, *args): pass
    async def edit_message(self, *args): pass
    async def delete_message(self, *args): pass
    async def pin_message(self, *args): pass
    async def send_to_channel(self, *args): pass
    async def send_mini_app(self, *args): pass
    async def warn_user(self, *args): pass
    async def mute_user(self, *args): pass
    async def ban_user(self, *args): pass
    async def set_role(self, *args): pass

async def main():
    logic = app.Logic()
    user = app.User(id=1001, name="Mina", username="mina")
    transport = FakeTransport()
    await logic.handle_message("/hello", user, transport)
    assert transport.messages == ["Hi friend"], transport.messages
    await logic.handle_message("/remember", user, transport)
    assert transport.messages == ["Hi friend", "Saved"], transport.messages
    assert logic.tables["memory:1001:name"] == "Mina"
    await logic.handle_message("/hello", user, transport)
    assert transport.messages[-1] == "Hi Mina"
    await logic.handle_message("/intent", user, transport)
    assert transport.messages[-1] == "greeting"
    await logic.handle_message("/moderate", user, transport)
    assert transport.messages[-1] == "block"
    logic.tables["rag:shipping"] = "Shipping takes 2 days."
    await logic.handle_message("/rag", user, transport)
    assert transport.messages[-1] == "Shipping takes 2 days.", transport.messages[-1]
    assert not any("api_key" in key for key in logic.tables)

    # Cost cap: fake key + mocked HTTP allow exactly one AI call.
    os.environ["BOTFORGE_AI_API_KEY"] = "test-key"
    os.environ["BOTFORGE_AI_MAX_CALLS"] = "1"
    async def fake_http(self, method, url, body="", headers_text="", bearer_env="none"):
        return True, 200, json.dumps({"choices": [{"message": {"content": "mocked answer"}}]}), ""
    logic._external_http = fake_http.__get__(logic, app.Logic)
    logic._ai_calls = 0
    first = await logic._ai_call("chat", "hello", "gpt-4o-mini")
    assert first == "mocked answer", first
    second = await logic._ai_call("chat", "again", "gpt-4o-mini")
    assert second == ""
    assert "cap reached" in logic._api_error
    os.environ.pop("BOTFORGE_AI_MAX_CALLS", None)
    os.environ.pop("BOTFORGE_AI_API_KEY", None)

asyncio.run(main())
"#;
    std::fs::write(dir.join("check_stage31.py"), script).unwrap();
    run_command(&dir, "python3", &["check_stage31.py"]);
    fs::remove_dir_all(dir).unwrap();
}
