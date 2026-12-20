use std::env;
use std::fs;
use std::path::Path;
use std::process::ExitCode;

use botforge_codegen_typescript::{generate, ExportOptions};
use botforge_ir::migrate_json;

fn main() -> ExitCode {
    let args: Vec<String> = env::args().collect();
    if args.len() != 4 {
        eprintln!("usage: botforge-typescript-export <ir.json> <options.json> <output-dir>");
        return ExitCode::from(2);
    }

    let ir_json = match fs::read_to_string(&args[1]) {
        Ok(text) => text,
        Err(error) => {
            eprintln!("could not read IR: {error}");
            return ExitCode::from(2);
        }
    };
    let options_json = match fs::read_to_string(&args[2]) {
        Ok(text) => text,
        Err(error) => {
            eprintln!("could not read options: {error}");
            return ExitCode::from(2);
        }
    };
    let ir = match migrate_json(&ir_json) {
        Ok(ir) => ir,
        Err(error) => {
            eprintln!("invalid IR: {error:?}");
            return ExitCode::from(1);
        }
    };
    let options: ExportOptions = match serde_json::from_str(&options_json) {
        Ok(options) => options,
        Err(error) => {
            eprintln!("invalid options: {error}");
            return ExitCode::from(2);
        }
    };
    let files = match generate(&ir, &options) {
        Ok(files) => files,
        Err(error) => {
            eprintln!("export failed: {error:?}");
            return ExitCode::from(1);
        }
    };

    let output = Path::new(&args[3]);
    for file in &files {
        let destination = output.join(&file.path);
        if let Some(parent) = destination.parent() {
            if let Err(error) = fs::create_dir_all(parent) {
                eprintln!("could not create {}: {error}", parent.display());
                return ExitCode::from(2);
            }
        }
        if let Err(error) = fs::write(&destination, &file.content) {
            eprintln!("could not write {}: {error}", destination.display());
            return ExitCode::from(2);
        }
    }

    println!("{}", serde_json::to_string(&files).unwrap_or_default());
    ExitCode::SUCCESS
}
