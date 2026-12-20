//! Shared contracts and services for BotForge Studio's Rust core.

use std::fs;
use std::path::{Component, Path, PathBuf};

use botforge_codegen_python::ExportFile;
use botforge_ir::validate_json;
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
    botforge_codegen_python::generate_json(ir_json, options_json)
}

/// Generates a TypeScript/grammY export from IR JSON and option JSON.
pub fn generate_typescript_export(ir_json: &str, options_json: &str) -> String {
    botforge_codegen_typescript::generate_json(ir_json, options_json)
}

/// Generates a Rust/teloxide export from IR JSON and option JSON.
pub fn generate_rust_export(ir_json: &str, options_json: &str) -> String {
    botforge_codegen_rust::generate_json(ir_json, options_json)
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
        let target = folder.join(relative);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|_| "destination-create-failed".to_string())?;
        }
        fs::write(&target, &file.content).map_err(|_| "write-failed".to_string())?;
    }

    Ok((files.len(), folder))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");
    const INVALID_WRONG_TYPE: &str = include_str!("../../../fixtures/ir/invalid-wrong-type.json");

    #[test]
    fn exposes_package_version() {
        assert_eq!(contract_version(), "1.0.0");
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
}
