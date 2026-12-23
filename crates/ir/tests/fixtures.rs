use botforge_ir::{
    block_spec, migrate_json, migrate_value_to_latest, validate_json, validate_project, Diagnostic,
    IrBlock, MigrationError, ProjectIr, Severity, ALL_BLOCK_TYPES, IR_VERSION,
};
use serde_json::{json, Value};
use std::collections::BTreeMap;

const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");
const INVALID_WRONG_TYPE: &str = include_str!("../../../fixtures/ir/invalid-wrong-type.json");
const INVALID_MISSING_INPUT: &str = include_str!("../../../fixtures/ir/invalid-missing-input.json");
const V0_LEGACY: &str = include_str!("../../../fixtures/ir/v0-legacy.json");
const V0_EXPECTED: &str = include_str!("../../../fixtures/ir/v0-legacy.expected.json");
const BLOCK_TYPES: &str = include_str!("../../../fixtures/ir/block-types.json");

fn has_code(report: &botforge_ir::ValidationReport, code: &str) -> bool {
    report
        .diagnostics
        .iter()
        .any(|diagnostic| diagnostic.code == code)
}

#[test]
fn accepts_valid_fixture() {
    let report = validate_json(VALID_WELCOME);
    assert!(report.valid, "{:?}", report.diagnostics);
    assert!(report.diagnostics.is_empty(), "{:?}", report.diagnostics);
}

#[test]
fn schema_covers_fixture_block_types() {
    let fixture_types: Vec<String> =
        serde_json::from_str(BLOCK_TYPES).expect("valid block type list");
    let mut expected: Vec<String> = ALL_BLOCK_TYPES.iter().map(|s| s.to_string()).collect();
    expected.sort();
    let mut actual = fixture_types;
    actual.sort();
    assert_eq!(actual, expected);
    for block_type in actual {
        assert!(block_spec(&block_type).is_some(), "missing {block_type}");
    }
}

#[test]
fn rejects_wrong_socket_type_with_structured_details() {
    let report = validate_json(INVALID_WRONG_TYPE);
    assert!(!report.valid);
    let diagnostic = report
        .diagnostics
        .iter()
        .find(|diagnostic| diagnostic.code == "ir.wrong_input_type")
        .expect("wrong input type diagnostic");
    assert_eq!(diagnostic.severity, Severity::Error);
    assert_eq!(diagnostic.block_id.as_deref(), Some("send-1"));
    assert_eq!(diagnostic.input.as_deref(), Some("text"));
    assert_eq!(diagnostic.expected.as_deref(), Some("text"));
    assert_eq!(diagnostic.found.as_deref(), Some("number"));
}

#[test]
fn rejects_missing_required_input() {
    let report = validate_json(INVALID_MISSING_INPUT);
    assert!(!report.valid);
    let diagnostic = report
        .diagnostics
        .iter()
        .find(|diagnostic| diagnostic.code == "ir.missing_input")
        .expect("missing input diagnostic");
    assert_eq!(diagnostic.block_id.as_deref(), Some("send-1"));
    assert_eq!(diagnostic.input.as_deref(), Some("text"));
    assert_eq!(diagnostic.expected.as_deref(), Some("text"));
}

#[test]
fn migrates_v0_legacy_json_to_latest_fixture() {
    let migrated: ProjectIr = migrate_json(V0_LEGACY).expect("migrates v0");
    let expected: ProjectIr = serde_json::from_str(V0_EXPECTED).expect("expected fixture");
    assert_eq!(migrated, expected);
    assert_eq!(migrated.ir_version, IR_VERSION);
    assert!(validate_project(&migrated).valid);

    let value: Value = serde_json::from_str(V0_LEGACY).unwrap();
    let migrated_value = migrate_value_to_latest(value).expect("value migration");
    assert_eq!(migrated_value["irVersion"], json!(5));
}

#[test]
fn rejects_future_ir_version() {
    let future = json!({
        "irVersion": 99,
        "projectId": "p",
        "name": "Future",
        "blocks": []
    });
    let error = migrate_value_to_latest(future.clone()).unwrap_err();
    assert_eq!(error, MigrationError::UnsupportedVersion(99));
    let report = validate_json(&future.to_string());
    assert!(!report.valid);
    assert!(has_code(&report, "ir.unsupported_version"));
}

#[test]
fn reports_json_and_format_errors() {
    let invalid_json = validate_json("{ nope");
    assert!(!invalid_json.valid);
    assert!(has_code(&invalid_json, "ir.invalid_json"));

    let wrong_shape = validate_json(r#"{"irVersion":1,"blocks":"oops"}"#);
    assert!(!wrong_shape.valid);
    assert!(has_code(&wrong_shape, "ir.invalid_format"));
}

#[test]
fn detects_duplicate_ids_unknown_types_and_multiple_parents() {
    let project = ProjectIr {
        ir_version: 5,
        project_id: "p".to_string(),
        name: "Broken".to_string(),
        database: None,
        mini_app: None,
        blocks: vec![
            IrBlock {
                id: "evt".to_string(),
                block_type: "event_command".to_string(),
                fields: BTreeMap::from([("command".to_string(), json!("/start"))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: Some("send".to_string()),
            },
            IrBlock {
                id: "send".to_string(),
                block_type: "send_message".to_string(),
                fields: BTreeMap::new(),
                inputs: BTreeMap::from([("text".to_string(), "txt".to_string())]),
                statements: BTreeMap::new(),
                next: None,
            },
            IrBlock {
                id: "send".to_string(),
                block_type: "send_message".to_string(),
                fields: BTreeMap::new(),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: None,
            },
            IrBlock {
                id: "txt".to_string(),
                block_type: "text_literal".to_string(),
                fields: BTreeMap::from([("value".to_string(), json!("Hi"))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: None,
            },
            IrBlock {
                id: "ghost".to_string(),
                block_type: "made_up_block".to_string(),
                fields: BTreeMap::new(),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: None,
            },
        ],
    };
    let report = validate_project(&project);
    assert!(!report.valid);
    assert!(has_code(&report, "ir.duplicate_id"));
    assert!(has_code(&report, "ir.unknown_type"));
}

#[test]
fn reports_cycles_and_invalid_fields() {
    let project = ProjectIr {
        ir_version: 5,
        project_id: "p".to_string(),
        name: "Cycle".to_string(),
        database: None,
        mini_app: None,
        blocks: vec![
            IrBlock {
                id: "evt".to_string(),
                block_type: "event_command".to_string(),
                fields: BTreeMap::from([("command".to_string(), json!("start"))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: Some("a".to_string()),
            },
            IrBlock {
                id: "a".to_string(),
                block_type: "send_message".to_string(),
                fields: BTreeMap::new(),
                inputs: BTreeMap::from([("text".to_string(), "txt".to_string())]),
                statements: BTreeMap::new(),
                next: Some("a".to_string()),
            },
            IrBlock {
                id: "txt".to_string(),
                block_type: "text_literal".to_string(),
                fields: BTreeMap::from([("value".to_string(), json!(""))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: None,
            },
        ],
    };
    let report = validate_project(&project);
    assert!(!report.valid);
    assert!(has_code(&report, "ir.field_invalid_command"));
    assert!(has_code(&report, "ir.field_empty"));
    assert!(has_code(&report, "ir.cycle"));
    assert!(has_code(&report, "ir.multiple_parents"));
}

#[test]
fn emits_friendly_warnings_for_missing_event_and_disconnected_stack() {
    let project = ProjectIr {
        ir_version: 5,
        project_id: "p".to_string(),
        name: "Warnings".to_string(),
        database: None,
        mini_app: None,
        blocks: vec![
            IrBlock {
                id: "send".to_string(),
                block_type: "send_message".to_string(),
                fields: BTreeMap::new(),
                inputs: BTreeMap::from([("text".to_string(), "txt".to_string())]),
                statements: BTreeMap::new(),
                next: None,
            },
            IrBlock {
                id: "txt".to_string(),
                block_type: "text_literal".to_string(),
                fields: BTreeMap::from([("value".to_string(), json!("Hi"))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: None,
            },
        ],
    };
    let report = validate_project(&project);
    assert!(report.valid);
    assert!(has_code(&report, "ir.missing_event"));
    let disconnected = report
        .diagnostics
        .iter()
        .find(|diagnostic| diagnostic.code == "ir.disconnected_stack")
        .expect("disconnected stack warning");
    assert_eq!(disconnected.block_id.as_deref(), Some("send"));
    assert_eq!(disconnected.severity, Severity::Warning);
}

#[test]
fn validates_statement_inputs_and_next_targets() {
    let project = ProjectIr {
        ir_version: 5,
        project_id: "p".to_string(),
        name: "Statements".to_string(),
        database: None,
        mini_app: None,
        blocks: vec![
            IrBlock {
                id: "evt".to_string(),
                block_type: "event_command".to_string(),
                fields: BTreeMap::from([("command".to_string(), json!("/start"))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: Some("cond".to_string()),
            },
            IrBlock {
                id: "cond".to_string(),
                block_type: "logic_if".to_string(),
                fields: BTreeMap::new(),
                inputs: BTreeMap::from([("condition".to_string(), "lit".to_string())]),
                statements: BTreeMap::from([("do".to_string(), "num".to_string())]),
                next: None,
            },
            IrBlock {
                id: "lit".to_string(),
                block_type: "boolean_literal".to_string(),
                fields: BTreeMap::from([("value".to_string(), json!("true"))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: None,
            },
            IrBlock {
                id: "num".to_string(),
                block_type: "number_literal".to_string(),
                fields: BTreeMap::from([("value".to_string(), json!(3))]),
                inputs: BTreeMap::new(),
                statements: BTreeMap::new(),
                next: None,
            },
        ],
    };
    let report = validate_project(&project);
    assert!(has_code(&report, "ir.invalid_statement_target"));
    assert!(!report.valid);
}

#[test]
fn serializes_diagnostics_in_camel_case() {
    let diagnostic = Diagnostic::error("ir.missing_input")
        .block_id("b1")
        .input("text")
        .expected("text");
    let value = serde_json::to_value(diagnostic).unwrap();
    assert_eq!(value["blockId"], json!("b1"));
    assert_eq!(value["expected"], json!("text"));
}
