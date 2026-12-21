use botforge_ir::{migrate_json, migrate_value_to_latest, IR_VERSION};
use serde_json::Value;

const V0_LEGACY: &str = include_str!("../../../fixtures/ir/v0-legacy.json");
const V0_EXPECTED: &str = include_str!("../../../fixtures/ir/v0-legacy.expected.json");
const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");

#[test]
fn v0_legacy_ir_migrates_to_golden_expected_file() {
    let migrated = migrate_json(V0_LEGACY).expect("v0 legacy fixture should migrate");
    let migrated_value = serde_json::to_value(&migrated).unwrap();
    let expected: Value = serde_json::from_str(V0_EXPECTED).unwrap();
    assert_eq!(migrated_value, expected);
    assert_eq!(migrated.ir_version, IR_VERSION);
    let report = botforge_ir::validate_project(&migrated);
    assert!(report.valid, "{:?}", report.diagnostics);
}

#[test]
fn every_past_ir_version_migrates_forward_and_current_version_round_trips() {
    let v0_value: Value = serde_json::from_str(V0_LEGACY).unwrap();
    let migrated_v0 = migrate_value_to_latest(v0_value).unwrap();
    let expected: Value = serde_json::from_str(V0_EXPECTED).unwrap();
    assert_eq!(migrated_v0, expected);

    let v1_value: Value = serde_json::from_str(VALID_WELCOME).unwrap();
    let migrated_v1 = migrate_value_to_latest(v1_value.clone()).unwrap();
    assert_eq!(migrated_v1, v1_value);
    assert!(migrate_json(VALID_WELCOME).is_ok());
}

#[test]
fn future_and_invalid_ir_versions_return_structured_error_codes() {
    let future = serde_json::json!({"irVersion": 99, "projectId": "p", "name": "P", "blocks": []});
    let error = migrate_value_to_latest(future).unwrap_err();
    assert_eq!(error.code(), "ir.unsupported_version");
    let missing = serde_json::json!({"projectId": "p", "name": "P", "blocks": []});
    assert_eq!(
        migrate_value_to_latest(missing).unwrap_err().code(),
        "ir.invalid_version"
    );
    assert_eq!(
        migrate_json("{ nope").unwrap_err().code(),
        "ir.invalid_json"
    );
}
