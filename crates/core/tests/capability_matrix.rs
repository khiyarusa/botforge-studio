use botforge_core::{generate_python_export, generate_rust_export, generate_typescript_export};
use botforge_ir::ALL_BLOCK_TYPES;
use serde_json::Value;

const CONFORMANCE: &str = include_str!("../../../fixtures/ir/conformance-suite.json");
const STAGE_24: &str = include_str!("../../../fixtures/ir/stage24-logic.json");
const STAGE_26: &str = include_str!("../../../fixtures/ir/stage26-analytics.json");
const STAGE_31: &str = include_str!("../../../fixtures/ir/stage31-ai.json");
const STAGE_32: &str = include_str!("../../../fixtures/ir/stage32-commerce.json");
const STAGE_34: &str = include_str!("../../../fixtures/ir/stage34-channels.json");
const STAGE_26_MYSQL: &str = include_str!("../../../fixtures/ir/stage26-mysql.json");

type ExportGenerator = fn(&str, &str) -> String;

#[test]
fn capability_matrix_has_no_silent_feature_drops_across_all_three_exports() {
    let generators: [(&str, ExportGenerator); 3] = [
        ("python", generate_python_export),
        ("typescript", generate_typescript_export),
        ("rust", generate_rust_export),
    ];
    for (language, generator) in generators {
        for fixture in [
            CONFORMANCE,
            STAGE_24,
            STAGE_26,
            STAGE_26_MYSQL,
            STAGE_31,
            STAGE_32,
            STAGE_34,
        ] {
            let raw = generator(fixture, "{}");
            let response: Value = serde_json::from_str(&raw).expect("structured export response");
            assert_eq!(response["ok"], Value::Bool(true), "{language}: {raw}");
            let files = response["files"].as_array().expect("export files");
            let combined = files
                .iter()
                .filter_map(|file| file["content"].as_str())
                .collect::<Vec<_>>()
                .join("\n");
            for marker in [
                "Unsupported block",
                "raise NotImplementedError",
                "unreachable!(\"Unsupported block\")",
            ] {
                assert!(
                    !combined.contains(marker),
                    "{language} export contains silent drop marker {marker}"
                );
            }
        }
    }
    assert!(!ALL_BLOCK_TYPES.is_empty());
    for block_type in ALL_BLOCK_TYPES {
        assert!(
            botforge_codegen_python::supports_block(block_type),
            "python missing {block_type}"
        );
        assert!(
            botforge_codegen_typescript::supports_block(block_type),
            "typescript missing {block_type}"
        );
        assert!(
            botforge_codegen_rust::supports_block(block_type),
            "rust missing {block_type}"
        );
    }
}
