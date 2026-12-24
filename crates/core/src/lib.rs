//! Shared contracts and services for BotForge Studio's Rust core.

use std::fs;
use std::path::{Component, Path, PathBuf};

use std::collections::{BTreeMap, HashMap};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};

use botforge_codegen_python::ExportFile;
use botforge_export_common::deploy::{append_deploy_files, DeployOptions};
use botforge_export_common::{ExportOptions, ExportResponse};
use botforge_ir::{migrate_json, validate_json, validate_project};
use serde_json::json;

/// Returns the crate contract version.
pub const fn contract_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

/// Validates versioned IR JSON and returns the serialized validation report.
///
/// The function never panics on user input: JSON, migration and format errors
/// are converted into structured diagnostics by `botforge_ir::validate_json`.
pub fn validate_project_json(ir_json: &str) -> String {
    let report = validate_json(ir_json);
    serde_json::to_string(&report).unwrap_or_else(|_| {
        r#"{"valid":false,"diagnostics":[{"code":"ir.internal_error","severity":"error"}]}"#
            .to_string()
    })
}

/// Generates a Python/aiogram export from IR JSON and option JSON.
///
/// The generator validates the IR before producing any code, so a broken
/// project never reaches export. The response is a JSON object with either
/// files or structured validation diagnostics.
pub fn generate_python_export(ir_json: &str, options_json: &str) -> String {
    cached_generate("python", ir_json, options_json, || {
        botforge_codegen_python::generate_json(ir_json, options_json)
    })
}

/// Generates a TypeScript/grammY export from IR JSON and option JSON.
pub fn generate_typescript_export(ir_json: &str, options_json: &str) -> String {
    cached_generate("typescript", ir_json, options_json, || {
        botforge_codegen_typescript::generate_json(ir_json, options_json)
    })
}

/// Generates a Rust/teloxide export from IR JSON and option JSON.
pub fn generate_rust_export(ir_json: &str, options_json: &str) -> String {
    cached_generate("rust", ir_json, options_json, || {
        botforge_codegen_rust::generate_json(ir_json, options_json)
    })
}

struct ExportCache {
    entries: Mutex<HashMap<String, String>>,
    hits: AtomicU64,
    misses: AtomicU64,
}

fn export_cache() -> &'static ExportCache {
    static CACHE: OnceLock<ExportCache> = OnceLock::new();
    CACHE.get_or_init(|| ExportCache {
        entries: Mutex::new(HashMap::new()),
        hits: AtomicU64::new(0),
        misses: AtomicU64::new(0),
    })
}

/// Clears the content-hash export cache (used by tests and benchmarks).
pub fn clear_export_cache() {
    let cache = export_cache();
    if let Ok(mut entries) = cache.entries.lock() {
        entries.clear();
    }
    cache.hits.store(0, Ordering::Relaxed);
    cache.misses.store(0, Ordering::Relaxed);
}

/// Returns `(hits, misses)` for the in-process incremental export cache.
pub fn export_cache_counters() -> (u64, u64) {
    let cache = export_cache();
    (
        cache.hits.load(Ordering::Relaxed),
        cache.misses.load(Ordering::Relaxed),
    )
}

fn cached_generate<F>(language: &str, ir_json: &str, options_json: &str, generate: F) -> String
where
    F: FnOnce() -> String,
{
    let key = format!("{language}\0{options_json}\0{ir_json}");
    let cache = export_cache();
    if let Ok(entries) = cache.entries.lock() {
        if let Some(cached) = entries.get(&key) {
            cache.hits.fetch_add(1, Ordering::Relaxed);
            return cached.clone();
        }
    }
    cache.misses.fetch_add(1, Ordering::Relaxed);
    let result = generate();
    if let Ok(mut entries) = cache.entries.lock() {
        if entries.len() >= 32 {
            entries.clear();
        }
        entries.insert(key, result.clone());
    }
    result
}

/// Generates a complete deployment bundle: the normal language export plus
/// target-specific local/Docker/VPS/PaaS files and the observability guide.
pub fn generate_deploy_bundle(
    ir_json: &str,
    language: &str,
    options_json: &str,
    deploy_json: &str,
) -> String {
    let response = (|| {
        let ir = match migrate_json(ir_json) {
            Ok(ir) => ir,
            Err(error) => {
                return ExportResponse {
                    ok: false,
                    files: None,
                    error: Some(error.code().to_string()),
                    diagnostics: None,
                };
            }
        };
        let options: ExportOptions = match serde_json::from_str(options_json) {
            Ok(options) => options,
            Err(_) => {
                return ExportResponse {
                    ok: false,
                    files: None,
                    error: Some("invalid-options".to_string()),
                    diagnostics: None,
                };
            }
        };
        let deploy: DeployOptions = match serde_json::from_str(deploy_json) {
            Ok(deploy) => deploy,
            Err(_) => {
                return ExportResponse {
                    ok: false,
                    files: None,
                    error: Some("invalid-deploy-options".to_string()),
                    diagnostics: None,
                };
            }
        };
        let report = validate_project(&ir);
        if !report.valid {
            return ExportResponse {
                ok: false,
                files: None,
                error: Some("invalid-ir".to_string()),
                diagnostics: Some(report.diagnostics),
            };
        }
        let generated = match language {
            "python" => botforge_codegen_python::generate(&ir, &options),
            "typescript" => botforge_codegen_typescript::generate(&ir, &options),
            "rust" => botforge_codegen_rust::generate(&ir, &options),
            _ => {
                return ExportResponse {
                    ok: false,
                    files: None,
                    error: Some("unsupported-language".to_string()),
                    diagnostics: None,
                };
            }
        };
        let mut files: BTreeMap<String, String> = match generated {
            Ok(files) => files
                .into_iter()
                .map(|file| (file.path, file.content))
                .collect(),
            Err(botforge_export_common::ExportError::InvalidIr(report)) => {
                return ExportResponse {
                    ok: false,
                    files: None,
                    error: Some("invalid-ir".to_string()),
                    diagnostics: Some(report.diagnostics),
                };
            }
            Err(botforge_export_common::ExportError::InvalidOptions(message)) => {
                return ExportResponse {
                    ok: false,
                    files: None,
                    error: Some(message),
                    diagnostics: None,
                };
            }
        };
        append_deploy_files(&mut files, &ir, language, &options, &deploy);
        let files = files
            .into_iter()
            .map(|(path, content)| ExportFile { path, content })
            .collect();
        ExportResponse {
            ok: true,
            files: Some(files),
            error: None,
            diagnostics: None,
        }
    })();
    serde_json::to_string(&response)
        .unwrap_or_else(|_| r#"{"ok":false,"error":"invalid-ir"}"#.to_string())
}

/// Writes generated export files into an empty (or new) folder.
///
/// Refuses path traversal, absolute paths and non-empty folders so a user
/// never accidentally overwrites existing work.
pub fn write_export_files(destination: &str, files_json: &str) -> String {
    match write_export_files_inner(destination, files_json) {
        Ok((count, folder)) => json!({
            "ok": true,
            "count": count,
            "folder": folder.display().to_string(),
        })
        .to_string(),
        Err(error) => json!({ "ok": false, "error": error }).to_string(),
    }
}

fn write_export_files_inner(
    destination: &str,
    files_json: &str,
) -> Result<(usize, PathBuf), String> {
    let destination = destination.trim();
    if destination.is_empty() {
        return Err("empty-destination".to_string());
    }

    let folder = PathBuf::from(destination);
    if folder.exists() {
        if !folder.is_dir() {
            return Err("destination-not-a-folder".to_string());
        }
        let has_entries = fs::read_dir(&folder)
            .map_err(|_| "destination-unreadable".to_string())?
            .next()
            .is_some();
        if has_entries {
            return Err("destination-not-empty".to_string());
        }
    } else {
        fs::create_dir_all(&folder).map_err(|_| "destination-create-failed".to_string())?;
    }

    let files: Vec<ExportFile> =
        serde_json::from_str(files_json).map_err(|_| "invalid-files".to_string())?;
    if files.is_empty() {
        return Err("empty-files".to_string());
    }

    for file in &files {
        let relative = Path::new(&file.path);
        if file.path.trim().is_empty()
            || relative.is_absolute()
            || file.path.contains('\\')
            || relative
                .components()
                .any(|component| !matches!(component, Component::Normal(_)))
        {
            return Err("invalid-path".to_string());
        }
    }

    let pid = std::process::id();
    for (index, file) in files.iter().enumerate() {
        let relative = Path::new(&file.path);
        let target = folder.join(relative);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|_| "destination-create-failed".to_string())?;
        }
        let temp_name = format!(
            ".{}.botforge-tmp-{pid}-{index}",
            target
                .file_name()
                .and_then(|name| name.to_str())
                .unwrap_or("file")
        );
        let temp = target.with_file_name(temp_name);
        if fs::write(&temp, &file.content).is_err() {
            let _ = fs::remove_file(&temp);
            return Err("write-failed".to_string());
        }
        if fs::rename(&temp, &target).is_err() {
            let _ = fs::remove_file(&temp);
            return Err("write-failed".to_string());
        }
    }

    Ok((files.len(), folder))
}

/// Checks that the runtime for an exported bot is installed so the desktop app
/// can offer one-click running without showing a terminal to the user.
pub fn run_export_runtime_check(language: &str) -> String {
    let candidates: &[&str] = match language {
        "python" => &["python3", "python"],
        "typescript" => &["node", "npm"],
        "rust" => &["cargo"],
        _ => return json!({"ok": false, "error": "unknown-language"}).to_string(),
    };
    for candidate in candidates {
        if let Ok(output) = std::process::Command::new(candidate)
            .arg("--version")
            .output()
        {
            if output.status.success() {
                let version = String::from_utf8_lossy(&output.stdout).trim().to_string();
                return json!({
                    "ok": true,
                    "runtime": candidate,
                    "version": version,
                })
                .to_string();
            }
        }
    }
    json!({
        "ok": false,
        "error": "runtime-missing",
        "runtime": candidates.first().copied().unwrap_or(""),
        "missing": candidates,
    })
    .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runtime_check_reports_unknown_language() {
        let report: Value = serde_json::from_str(&run_export_runtime_check("cobol")).unwrap();
        assert_eq!(report["ok"], Value::Bool(false));
        assert_eq!(report["error"], "unknown-language");
    }
    use serde_json::Value;

    const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");
    const INVALID_WRONG_TYPE: &str = include_str!("../../../fixtures/ir/invalid-wrong-type.json");

    #[test]
    fn exposes_package_version() {
        assert_eq!(contract_version(), "6.0.0");
    }

    #[test]
    fn returns_valid_report_for_fixture() {
        let report: Value = serde_json::from_str(&validate_project_json(VALID_WELCOME)).unwrap();
        assert_eq!(report["valid"], Value::Bool(true));
        assert_eq!(report["diagnostics"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn returns_structured_error_for_broken_json() {
        let report: Value = serde_json::from_str(&validate_project_json("{ nope")).unwrap();
        assert_eq!(report["valid"], Value::Bool(false));
        assert_eq!(report["diagnostics"][0]["code"], "ir.invalid_json");
    }

    #[test]
    fn python_export_returns_files_or_blocks_invalid_ir() {
        let ok: Value = serde_json::from_str(&generate_python_export(VALID_WELCOME, "{}")).unwrap();
        assert_eq!(ok["ok"], Value::Bool(true));
        let files = ok["files"].as_array().unwrap();
        assert!(files.iter().any(|file| file["path"] == "bot.py"));

        let invalid: Value =
            serde_json::from_str(&generate_python_export(INVALID_WRONG_TYPE, "{}")).unwrap();
        assert_eq!(invalid["ok"], Value::Bool(false));
        assert_eq!(invalid["error"], "invalid-ir");
        assert!(!invalid["diagnostics"].as_array().unwrap().is_empty());

        let ts: Value =
            serde_json::from_str(&generate_typescript_export(VALID_WELCOME, "{}")).unwrap();
        assert_eq!(ts["ok"], Value::Bool(true));
        assert!(ts["files"]
            .as_array()
            .unwrap()
            .iter()
            .any(|file| file["path"] == "bot.ts"));

        let rust: Value = serde_json::from_str(&generate_rust_export(VALID_WELCOME, "{}")).unwrap();
        assert_eq!(rust["ok"], Value::Bool(true));
        assert!(rust["files"]
            .as_array()
            .unwrap()
            .iter()
            .any(|file| file["path"] == "src/lib.rs"));
    }

    #[test]
    fn every_ready_template_validates_and_exports_in_all_three_languages() {
        let templates_dir =
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/templates");
        let mut template_files: Vec<_> = std::fs::read_dir(&templates_dir)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| {
                path.extension()
                    .is_some_and(|extension| extension == "json")
            })
            .collect();
        template_files.sort();
        assert!(template_files.len() >= 6);
        for path in template_files {
            let raw = std::fs::read_to_string(&path).unwrap();
            let report: Value = serde_json::from_str(&validate_project_json(&raw)).unwrap();
            assert_eq!(
                report["valid"],
                Value::Bool(true),
                "template {} is invalid: {}",
                path.display(),
                report
            );
            for (language, generator) in [
                ("python", generate_python_export as fn(&str, &str) -> String),
                ("typescript", generate_typescript_export),
                ("rust", generate_rust_export),
            ] {
                let response: Value = serde_json::from_str(&generator(&raw, "{}")).unwrap();
                assert_eq!(
                    response["ok"],
                    Value::Bool(true),
                    "{language} failed for template {}: {}",
                    path.display(),
                    response
                );
                assert!(response["files"].as_array().unwrap().len() >= 8);
            }
        }
    }

    #[test]
    fn postgres_templates_emit_postgres_migrations_in_all_three_languages() {
        let raw = include_str!("../../../fixtures/templates/score-game.json")
            .replace("\"engine\": \"sqlite\"", "\"engine\": \"postgres\"");
        for (language, generator) in [
            ("python", generate_python_export as fn(&str, &str) -> String),
            ("typescript", generate_typescript_export),
            ("rust", generate_rust_export),
        ] {
            let response: Value = serde_json::from_str(&generator(&raw, "{}")).unwrap();
            assert_eq!(response["ok"], Value::Bool(true), "{language}: {response}");
            let files = response["files"].as_array().unwrap();
            let first_migration = files
                .iter()
                .find(|file| file["path"] == "migrations/0001_mig_1.sql")
                .unwrap_or_else(|| panic!("missing migration for {language}"));
            let sql = first_migration["content"].as_str().unwrap();
            assert!(sql.contains("DOUBLE PRECISION"), "{language}: {sql}");
        }
    }

    #[test]
    fn writes_export_to_empty_folder_and_refuses_overwrites() {
        let root = std::env::temp_dir().join(format!(
            "botforge-core-export-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let destination = root.join("out");
        let files = serde_json::to_string(&vec![ExportFile {
            path: "bot.py".to_string(),
            content: "print('hi')\n".to_string(),
        }])
        .unwrap();

        let written: Value =
            serde_json::from_str(&write_export_files(destination.to_str().unwrap(), &files))
                .unwrap();
        assert_eq!(written["ok"], Value::Bool(true));
        assert_eq!(
            fs::read_to_string(destination.join("bot.py")).unwrap(),
            "print('hi')\n"
        );
        let leftovers: Vec<_> = fs::read_dir(&destination)
            .unwrap()
            .filter_map(Result::ok)
            .filter(|entry| entry.file_name().to_string_lossy().contains("botforge-tmp"))
            .collect();
        assert!(
            leftovers.is_empty(),
            "atomic writes must not leave temp files"
        );

        let second: Value =
            serde_json::from_str(&write_export_files(destination.to_str().unwrap(), &files))
                .unwrap();
        assert_eq!(second["ok"], Value::Bool(false));
        assert_eq!(second["error"], "destination-not-empty");

        let traversal = serde_json::to_string(&vec![ExportFile {
            path: "../escape.py".to_string(),
            content: "nope".to_string(),
        }])
        .unwrap();
        let traversal_destination = root.join("safe");
        let rejected: Value = serde_json::from_str(&write_export_files(
            traversal_destination.to_str().unwrap(),
            &traversal,
        ))
        .unwrap();
        assert_eq!(rejected["ok"], Value::Bool(false));
        assert_eq!(rejected["error"], "invalid-path");
        assert!(!root.join("escape.py").exists());

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn deploy_bundle_includes_target_files_and_rejects_invalid_inputs() {
        for (language, expected) in [
            ("python", "bot.py"),
            ("typescript", "main.ts"),
            ("rust", "src/lib.rs"),
        ] {
            let response: Value = serde_json::from_str(&generate_deploy_bundle(
                VALID_WELCOME,
                language,
                r#"{"outputMode":"multi_file","structure":"package","transport":"webhook","docker":false,"readmeLanguage":"both","commentsLanguage":"en"}"#,
                r#"{"target":"paas","provider":"fly","domain":"https://bot.example.com","adminPort":8081,"port":8080}"#,
            ))
            .unwrap();
            assert_eq!(response["ok"], Value::Bool(true), "{language}: {response}");
            let files = response["files"].as_array().unwrap();
            let paths: Vec<&str> = files
                .iter()
                .filter_map(|file| file["path"].as_str())
                .collect();
            assert!(
                paths.iter().any(|path| path.contains(expected)),
                "{language}"
            );
            for expected_path in [
                "DEPLOY.md",
                "Dockerfile",
                "fly.toml",
                "deploy/manifest.json",
                "deploy/env.production.example",
                "deploy/backup.sh",
            ] {
                assert!(
                    paths.contains(&expected_path),
                    "{language} missing {expected_path}"
                );
            }
            let env_file = files
                .iter()
                .find(|file| file["path"] == "deploy/env.production.example")
                .unwrap();
            let content = env_file["content"].as_str().unwrap();
            assert!(content.contains("TELEGRAM_BOT_TOKEN=replace-me"));
            assert!(content.contains("BOTFORGE_ADMIN_TOKEN=replace-me"));
            assert!(!content.contains("ghp_"));
        }
        let bad: Value =
            serde_json::from_str(&generate_deploy_bundle(VALID_WELCOME, "cobol", "{}", "{}"))
                .unwrap();
        assert_eq!(bad["ok"], Value::Bool(false));
        assert_eq!(bad["error"], "unsupported-language");
    }

    #[test]
    fn incremental_export_cache_hits_unchanged_projects_and_invalidates_on_change() {
        use std::cell::Cell;
        let calls = Cell::new(0);
        let ir = "unique-cache-ir";
        let first = cached_generate("cache-test-lang", ir, "options-a", || {
            calls.set(calls.get() + 1);
            "exported-a".to_string()
        });
        let second = cached_generate("cache-test-lang", ir, "options-a", || {
            calls.set(calls.get() + 1);
            "should-not-run".to_string()
        });
        assert_eq!(first, second);
        assert_eq!(calls.get(), 1);
        let changed = cached_generate("cache-test-lang", ir, "options-b", || {
            calls.set(calls.get() + 1);
            "exported-b".to_string()
        });
        assert_eq!(changed, "exported-b");
        assert_eq!(calls.get(), 2);
        clear_export_cache();
        let after_clear = cached_generate("cache-test-lang", ir, "options-a", || {
            calls.set(calls.get() + 1);
            "exported-a-again".to_string()
        });
        assert_eq!(after_clear, "exported-a-again");
        assert_eq!(calls.get(), 3);
        let a = generate_python_export(VALID_WELCOME, "{}");
        let b = generate_python_export(VALID_WELCOME, "{}");
        assert_eq!(a, b);
    }

    #[test]
    fn sdk_v2_sample_plugin_expansion_validates_and_exports_in_all_languages() {
        let expanded = include_str!("../../../fixtures/ir/sdk-v2-expanded.json");
        let report: Value = serde_json::from_str(&validate_project_json(expanded)).unwrap();
        assert_eq!(report["valid"], Value::Bool(true), "{report}");
        for generator in [
            generate_python_export as fn(&str, &str) -> String,
            generate_typescript_export,
            generate_rust_export,
        ] {
            let response: Value = serde_json::from_str(&generator(expanded, "{}")).unwrap();
            assert_eq!(response["ok"], Value::Bool(true), "{response}");
            let files = response["files"].as_array().unwrap();
            assert!(files.iter().any(|file| {
                let content = file["content"].as_str().unwrap_or("");
                content.contains("Hello SDK") && content.contains("https://example.com")
            }));
        }
    }

    #[test]
    fn property_random_programs_export_consistently_and_never_panic() {
        for index in 0..20_u64 {
            let command = format!("/p{}", (index * 37) % 997);
            let message = format!("Property hello {}", index * 13);
            let ir = serde_json::json!({
                "irVersion": 1,
                "projectId": format!("prop-{index}"),
                "name": format!("Property {index}"),
                "blocks": [
                    {"id": "evt", "type": "event_command", "fields": {"command": command}, "next": "send"},
                    {"id": "send", "type": "send_message", "inputs": {"text": "text"}},
                    {"id": "text", "type": "text_literal", "fields": {"value": message}}
                ]
            })
            .to_string();
            let report: Value = serde_json::from_str(&validate_project_json(&ir)).unwrap();
            assert_eq!(report["valid"], Value::Bool(true), "{index}: {report}");
            for generator in [
                generate_python_export as fn(&str, &str) -> String,
                generate_typescript_export,
                generate_rust_export,
            ] {
                let response: Value = serde_json::from_str(&generator(&ir, "{}")).unwrap();
                assert_eq!(response["ok"], Value::Bool(true), "{index}: {response}");
                let files = response["files"].as_array().unwrap();
                assert!(files
                    .iter()
                    .any(|file| file["content"].as_str().unwrap_or("").contains(&message)));
            }
            let invalid = ir.replace("\"event_command\"", "\"broken_block\"");
            for generator in [
                generate_python_export as fn(&str, &str) -> String,
                generate_typescript_export,
                generate_rust_export,
            ] {
                let response: Value = serde_json::from_str(&generator(&invalid, "{}")).unwrap();
                assert_eq!(response["ok"], Value::Bool(false));
                assert!(response["diagnostics"].is_array());
            }
        }
    }
}
