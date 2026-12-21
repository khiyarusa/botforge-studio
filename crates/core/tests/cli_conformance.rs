use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

use botforge_core::{
    generate_python_export, generate_rust_export, generate_typescript_export, validate_project_json,
};
use serde_json::Value;

type ExportGenerator = fn(&str, &str) -> String;

fn fixture(relative: &str) -> String {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures");
    fs::read_to_string(root.join(relative)).unwrap()
}

fn temp_dir(label: &str) -> PathBuf {
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let dir = std::env::temp_dir().join(format!("botforge-cli-{label}-{stamp}"));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn files_from_response(raw: &str) -> BTreeMap<String, String> {
    let value: Value = serde_json::from_str(raw).unwrap();
    assert_eq!(value["ok"], Value::Bool(true), "{raw}");
    value["files"]
        .as_array()
        .unwrap()
        .iter()
        .map(|file| {
            (
                file["path"].as_str().unwrap().to_string(),
                file["content"].as_str().unwrap().to_string(),
            )
        })
        .collect()
}

fn collect_files(root: &Path, current: &Path, output: &mut BTreeMap<String, String>) {
    for entry in fs::read_dir(current).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            collect_files(root, &path, output);
        } else {
            let relative = path
                .strip_prefix(root)
                .unwrap()
                .to_string_lossy()
                .replace('\\', "/");
            output.insert(relative, fs::read_to_string(&path).unwrap());
        }
    }
}

#[test]
fn core_cli_validates_like_gui_core() {
    let dir = temp_dir("validate");
    let ir_path = dir.join("welcome.json");
    fs::write(&ir_path, fixture("ir/valid-welcome.json")).unwrap();
    let output = Command::new(env!("CARGO_BIN_EXE_botforge-core-cli"))
        .args(["validate", ir_path.to_str().unwrap()])
        .output()
        .unwrap();
    assert!(output.status.success());
    let cli: Value = serde_json::from_slice(&output.stdout).unwrap();
    let gui: Value =
        serde_json::from_str(&validate_project_json(&fixture("ir/valid-welcome.json"))).unwrap();
    assert_eq!(cli, gui);
    fs::remove_dir_all(dir).unwrap();
}

#[test]
fn core_cli_export_is_byte_identical_to_gui_core_for_all_languages() {
    let welcome = fixture("ir/valid-welcome.json");
    let dir = temp_dir("export");
    let ir_path = dir.join("welcome.json");
    let options_path = dir.join("options.json");
    fs::write(&ir_path, &welcome).unwrap();
    fs::write(&options_path, "{}").unwrap();
    let generators: [(&str, ExportGenerator); 3] = [
        ("python", generate_python_export),
        ("typescript", generate_typescript_export),
        ("rust", generate_rust_export),
    ];
    for (language, generator) in generators {
        let out_dir = dir.join(format!("out-{language}"));
        let output = Command::new(env!("CARGO_BIN_EXE_botforge-core-cli"))
            .args([
                "export",
                ir_path.to_str().unwrap(),
                language,
                options_path.to_str().unwrap(),
                out_dir.to_str().unwrap(),
            ])
            .output()
            .unwrap();
        assert!(
            output.status.success(),
            "{language} CLI failed: {}",
            String::from_utf8_lossy(&output.stderr)
        );
        let written: Value = serde_json::from_slice(&output.stdout).unwrap();
        assert_eq!(written["ok"], Value::Bool(true));
        let expected = files_from_response(&generator(&welcome, "{}"));
        let mut actual = BTreeMap::new();
        collect_files(&out_dir, &out_dir, &mut actual);
        assert_eq!(actual.len(), expected.len(), "{language} file count");
        assert_eq!(
            actual, expected,
            "{language} CLI bytes differ from GUI core"
        );
    }
    fs::remove_dir_all(dir).unwrap();
}
