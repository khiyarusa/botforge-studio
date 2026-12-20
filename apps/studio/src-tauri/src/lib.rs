#[tauri::command]
fn validate_ir(ir_json: String) -> String {
    botforge_core::validate_project_json(&ir_json)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![validate_ir])
        .run(tauri::generate_context!())
        .expect("error while running BotForge Studio");
}
