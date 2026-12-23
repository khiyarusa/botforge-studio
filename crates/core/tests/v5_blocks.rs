use botforge_export_common::ExportOptions;
use botforge_ir::{migrate_json, validate_project};

const POWER_IR: &str = include_str!("../../../fixtures/ir/v5-block-power.json");

#[test]
fn new_power_blocks_validate_and_generate_in_all_three_languages() {
    let ir = migrate_json(POWER_IR).expect("power fixture");
    let report = validate_project(&ir);
    assert!(report.valid, "{:?}", report.diagnostics);
    let options = ExportOptions::default();
    let python = botforge_codegen_python::generate(&ir, &options).expect("python");
    let typescript = botforge_codegen_typescript::generate(&ir, &options).expect("typescript");
    let rust = botforge_codegen_rust::generate(&ir, &options).expect("rust");
    for (label, files) in [
        ("python", &python),
        ("typescript", &typescript),
        ("rust", &rust),
    ] {
        let combined = files
            .iter()
            .map(|file| file.content.as_str())
            .collect::<Vec<_>>()
            .join("\n");
        assert!(
            combined.contains("reminder"),
            "{label} missing reminder code"
        );
        assert!(
            combined.contains("webapp"),
            "{label} missing webapp data code"
        );
    }
}
