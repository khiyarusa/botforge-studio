//! Shared export options, file map and request/response bridge for generators.

pub mod database;
pub mod deploy;
pub mod miniapp;
pub mod ops;
pub mod services;
pub mod supply_chain;

use botforge_ir::{migrate_json, validate_project, Diagnostic, ProjectIr};
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum OutputMode {
    #[default]
    SingleFile,
    MultiFile,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum FolderStructure {
    #[default]
    Package,
    Flat,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum TransportMode {
    #[default]
    Polling,
    Webhook,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum ReadmeLanguage {
    #[default]
    En,
    Fa,
    Both,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum CommentsLanguage {
    #[default]
    En,
    Fa,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
pub struct ExportOptions {
    pub output_mode: OutputMode,
    pub structure: FolderStructure,
    pub transport: TransportMode,
    pub docker: bool,
    pub readme_language: ReadmeLanguage,
    pub comments_language: CommentsLanguage,
}

impl Default for ExportOptions {
    fn default() -> Self {
        Self {
            output_mode: OutputMode::SingleFile,
            structure: FolderStructure::Package,
            transport: TransportMode::Polling,
            docker: false,
            readme_language: ReadmeLanguage::En,
            comments_language: CommentsLanguage::En,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ExportFile {
    pub path: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ExportResponse {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub files: Option<Vec<ExportFile>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub diagnostics: Option<Vec<Diagnostic>>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum ExportError {
    InvalidIr(botforge_ir::ValidationReport),
    InvalidOptions(String),
}

/// Runs the shared JSON request bridge for any language generator.
///
/// Migrates the IR, validates options, validates the project before producing
/// files and always returns a structured JSON response.
pub fn generate_response<F>(ir_json: &str, options_json: &str, generate: F) -> String
where
    F: FnOnce(&ProjectIr, &ExportOptions) -> Result<Vec<ExportFile>, ExportError>,
{
    let response = match migrate_json(ir_json) {
        Ok(ir) => match serde_json::from_str::<ExportOptions>(options_json) {
            Ok(options) => {
                let precheck = validate_project(&ir);
                if !precheck.valid {
                    ExportResponse {
                        ok: false,
                        files: None,
                        error: Some("invalid-ir".to_string()),
                        diagnostics: Some(precheck.diagnostics),
                    }
                } else {
                    match generate(&ir, &options) {
                        Ok(files) => ExportResponse {
                            ok: true,
                            files: Some(files),
                            error: None,
                            diagnostics: None,
                        },
                        Err(ExportError::InvalidIr(report)) => ExportResponse {
                            ok: false,
                            files: None,
                            error: Some("invalid-ir".to_string()),
                            diagnostics: Some(report.diagnostics),
                        },
                        Err(ExportError::InvalidOptions(message)) => ExportResponse {
                            ok: false,
                            files: None,
                            error: Some(message),
                            diagnostics: None,
                        },
                    }
                }
            }
            Err(_) => ExportResponse {
                ok: false,
                files: None,
                error: Some("invalid-options".to_string()),
                diagnostics: None,
            },
        },
        Err(error) => ExportResponse {
            ok: false,
            files: None,
            error: Some(error.code().to_string()),
            diagnostics: None,
        },
    };

    serde_json::to_string(&response)
        .unwrap_or_else(|_| r#"{"ok":false,"error":"invalid-ir"}"#.to_string())
}

pub fn response_value(response: &ExportResponse) -> Value {
    serde_json::to_value(response).unwrap_or(Value::Null)
}
