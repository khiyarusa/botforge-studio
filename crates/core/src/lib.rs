//! Shared contracts and services for BotForge Studio's Rust core.

use botforge_ir::validate_json;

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

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");

    #[test]
    fn exposes_package_version() {
        assert_eq!(contract_version(), "0.1.0");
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
}
