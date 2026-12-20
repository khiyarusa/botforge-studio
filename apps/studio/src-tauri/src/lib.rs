#[tauri::command]
fn validate_ir(ir_json: String) -> String {
    botforge_core::validate_project_json(&ir_json)
}

#[tauri::command]
fn generate_python_export(ir_json: String, options_json: String) -> String {
    botforge_core::generate_python_export(&ir_json, &options_json)
}

#[tauri::command]
fn generate_typescript_export(ir_json: String, options_json: String) -> String {
    botforge_core::generate_typescript_export(&ir_json, &options_json)
}

#[tauri::command]
fn generate_rust_export(ir_json: String, options_json: String) -> String {
    botforge_core::generate_rust_export(&ir_json, &options_json)
}

#[tauri::command]
fn write_export_files(destination: String, files_json: String) -> String {
    botforge_core::write_export_files(&destination, &files_json)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            validate_ir,
            generate_python_export,
            generate_typescript_export,
            generate_rust_export,
            write_export_files
        ])
        .run(tauri::generate_context!())
        .expect("error while running BotForge Studio");
}
