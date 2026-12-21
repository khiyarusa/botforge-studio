//! Headless bridge that validates or exports a project using the exact same
//! Rust core functions as the desktop GUI (byte-identical output).

use std::env;
use std::fs;
use std::process::ExitCode;

use botforge_core::{
    generate_python_export, generate_rust_export, generate_typescript_export,
    validate_project_json, write_export_files,
};
use serde_json::Value;

fn fail(message: &str, code: u8) -> ExitCode {
    eprintln!("{message}");
    ExitCode::from(code)
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().collect();
    match args.get(1).map(String::as_str) {
        Some("validate") if args.len() == 3 => {
            let raw = match fs::read_to_string(&args[2]) {
                Ok(value) => value,
                Err(error) => return fail(&format!("could not read IR: {error}"), 2),
            };
            let report = validate_project_json(&raw);
            println!("{report}");
            match serde_json::from_str::<Value>(&report) {
                Ok(value) if value["valid"] == Value::Bool(true) => ExitCode::SUCCESS,
                _ => ExitCode::from(1),
            }
        }
        Some("export") if args.len() == 6 => {
            let ir_json = match fs::read_to_string(&args[2]) {
                Ok(value) => value,
                Err(error) => return fail(&format!("could not read IR: {error}"), 2),
            };
            let language = args[3].as_str();
            let options_json = match fs::read_to_string(&args[4]) {
                Ok(value) => value,
                Err(error) => return fail(&format!("could not read options: {error}"), 2),
            };
            let destination = &args[5];
            let response = match language {
                "python" => generate_python_export(&ir_json, &options_json),
                "typescript" => generate_typescript_export(&ir_json, &options_json),
                "rust" => generate_rust_export(&ir_json, &options_json),
                other => return fail(&format!("unsupported language: {other}"), 2),
            };
            let parsed: Value = match serde_json::from_str(&response) {
                Ok(value) => value,
                Err(_) => return fail("export response was not JSON", 1),
            };
            if parsed["ok"] != Value::Bool(true) {
                eprintln!("{response}");
                return ExitCode::from(1);
            }
            let files_json = parsed["files"].to_string();
            let written = write_export_files(destination, &files_json);
            println!("{written}");
            match serde_json::from_str::<Value>(&written) {
                Ok(value) if value["ok"] == Value::Bool(true) => ExitCode::SUCCESS,
                _ => ExitCode::from(1),
            }
        }
        _ => fail(
            "usage: botforge-core-cli validate <ir.json> | export <ir.json> <python|typescript|rust> <options.json> <out-dir>",
            2,
        ),
    }
}
