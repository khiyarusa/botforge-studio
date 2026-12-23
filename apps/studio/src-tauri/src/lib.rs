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
fn generate_deploy_bundle(
    ir_json: String,
    language: String,
    options_json: String,
    deploy_json: String,
) -> String {
    botforge_core::generate_deploy_bundle(&ir_json, &language, &options_json, &deploy_json)
}

#[tauri::command]
fn write_export_files(destination: String, files_json: String) -> String {
    botforge_core::write_export_files(&destination, &files_json)
}

#[tauri::command]
fn run_export_runtime_check(language: String) -> String {
    botforge_core::run_export_runtime_check(&language)
}

#[cfg(any(target_os = "windows", target_os = "macos"))]
const COPILOT_SERVICE: &str = "BotForge Studio Copilot";
#[cfg(any(target_os = "windows", target_os = "macos"))]
const COPILOT_USER: &str = "openai-compatible-api-key";

#[tauri::command]
fn copilot_keychain_available() -> bool {
    cfg!(any(target_os = "windows", target_os = "macos"))
}

#[tauri::command]
fn copilot_save_key(secret: String) -> Result<(), String> {
    let trimmed = secret.trim();
    if trimmed.is_empty() {
        return Err("empty-key".to_string());
    }
    if trimmed.len() > 512 {
        return Err("key-too-long".to_string());
    }
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        let entry = keyring::Entry::new(COPILOT_SERVICE, COPILOT_USER)
            .map_err(|_| "keychain-unavailable".to_string())?;
        entry
            .set_password(trimmed)
            .map_err(|_| "keychain-failed".to_string())
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = trimmed;
        Err("keychain-unavailable".to_string())
    }
}

#[tauri::command]
fn copilot_load_key() -> Result<String, String> {
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        let entry = keyring::Entry::new(COPILOT_SERVICE, COPILOT_USER)
            .map_err(|_| "keychain-unavailable".to_string())?;
        entry
            .get_password()
            .map_err(|_| "keychain-missing".to_string())
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        Err("keychain-unavailable".to_string())
    }
}

#[tauri::command]
fn copilot_has_key() -> bool {
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        copilot_load_key()
            .map(|key| !key.trim().is_empty())
            .unwrap_or(false)
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        false
    }
}

#[tauri::command]
fn copilot_delete_key() -> Result<(), String> {
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        let entry = keyring::Entry::new(COPILOT_SERVICE, COPILOT_USER)
            .map_err(|_| "keychain-unavailable".to_string())?;
        let _ = entry.delete_credential();
        Ok(())
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        Err("keychain-unavailable".to_string())
    }
}

#[cfg(any(target_os = "windows", target_os = "macos"))]
const BOT_SECRET_SERVICE: &str = "BotForge Studio Bots";

fn bot_secret_account(project_id: &str, profile_id: &str) -> Result<String, String> {
    fn valid_segment(value: &str) -> bool {
        !value.is_empty()
            && value.len() <= 80
            && value.chars().all(|character| {
                character.is_ascii_alphanumeric() || character == '_' || character == '-'
            })
    }
    if !valid_segment(project_id) || !valid_segment(profile_id) {
        return Err("invalid-id".to_string());
    }
    Ok(format!("{project_id}:{profile_id}"))
}

#[tauri::command]
fn bot_secret_available() -> bool {
    cfg!(any(target_os = "windows", target_os = "macos"))
}

#[tauri::command]
fn bot_secret_save(project_id: String, profile_id: String, secret: String) -> Result<(), String> {
    let trimmed = secret.trim();
    if trimmed.is_empty() {
        return Err("empty-secret".to_string());
    }
    if trimmed.len() > 2048 {
        return Err("secret-too-long".to_string());
    }
    let account = bot_secret_account(&project_id, &profile_id)?;
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        let entry = keyring::Entry::new(BOT_SECRET_SERVICE, &account)
            .map_err(|_| "keychain-unavailable".to_string())?;
        entry
            .set_password(trimmed)
            .map_err(|_| "keychain-failed".to_string())
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = (account, trimmed);
        Err("keychain-unavailable".to_string())
    }
}

#[tauri::command]
fn bot_secret_load(project_id: String, profile_id: String) -> Result<String, String> {
    let account = bot_secret_account(&project_id, &profile_id)?;
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        let entry = keyring::Entry::new(BOT_SECRET_SERVICE, &account)
            .map_err(|_| "keychain-unavailable".to_string())?;
        entry
            .get_password()
            .map_err(|_| "keychain-missing".to_string())
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = account;
        Err("keychain-unavailable".to_string())
    }
}

#[tauri::command]
fn bot_secret_has(project_id: String, profile_id: String) -> bool {
    bot_secret_load(project_id, profile_id)
        .map(|secret| !secret.trim().is_empty())
        .unwrap_or(false)
}

#[tauri::command]
fn bot_secret_delete(project_id: String, profile_id: String) -> Result<(), String> {
    let account = bot_secret_account(&project_id, &profile_id)?;
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        let entry = keyring::Entry::new(BOT_SECRET_SERVICE, &account)
            .map_err(|_| "keychain-unavailable".to_string())?;
        let _ = entry.delete_credential();
        Ok(())
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = account;
        Err("keychain-unavailable".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            validate_ir,
            generate_python_export,
            generate_typescript_export,
            generate_rust_export,
            generate_deploy_bundle,
            write_export_files,
            run_export_runtime_check,
            copilot_keychain_available,
            copilot_save_key,
            copilot_load_key,
            copilot_has_key,
            copilot_delete_key,
            bot_secret_available,
            bot_secret_save,
            bot_secret_load,
            bot_secret_has,
            bot_secret_delete
        ])
        .run(tauri::generate_context!())
        .expect("error while running BotForge Studio");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bot_secret_account_rejects_bad_ids() {
        assert_eq!(
            bot_secret_account("project-1", "bot_2").as_deref(),
            Ok("project-1:bot_2")
        );
        assert!(bot_secret_account("", "bot").is_err());
        assert!(bot_secret_account("project", "../bad").is_err());
    }
}
