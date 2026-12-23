use std::collections::BTreeMap;

use botforge_export_common::ExportOptions;
use botforge_ir::{migrate_json, ProjectIr};
use serde_json::Value;

const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");
const GOLDEN: &str = include_str!("../../../fixtures/golden/codegen-hashes.json");

fn fnv1a64(bytes: &[u8]) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{hash:016x}")
}

fn hash_files(files: &BTreeMap<String, String>) -> (usize, String) {
    let mut chunks: Vec<u8> = Vec::new();
    for (path, content) in files {
        chunks.extend_from_slice(path.as_bytes());
        chunks.push(0);
        chunks.extend_from_slice(content.as_bytes());
        chunks.push(0);
    }
    (files.len(), fnv1a64(&chunks))
}

fn generate_maps(language: &str, ir: &ProjectIr) -> BTreeMap<String, String> {
    let options = ExportOptions::default();
    let files = match language {
        "python" => botforge_codegen_python::generate(ir, &options),
        "typescript" => botforge_codegen_typescript::generate(ir, &options),
        "rust" => botforge_codegen_rust::generate(ir, &options),
        other => panic!("unsupported language {other}"),
    }
    .expect("golden export");
    files
        .into_iter()
        .map(|file| (file.path, file.content))
        .collect()
}

#[test]
fn deterministic_codegen_matches_golden_hashes_for_all_three_languages() {
    let ir = migrate_json(VALID_WELCOME).expect("welcome fixture");
    let golden: Value = serde_json::from_str(GOLDEN).expect("golden json");
    for language in ["python", "typescript", "rust"] {
        let first = generate_maps(language, &ir);
        let second = generate_maps(language, &ir);
        assert_eq!(
            first, second,
            "{language} export must be byte-identical on repeat"
        );
        let (count, hash) = hash_files(&first);
        assert_eq!(
            golden["hashes"][language]["files"].as_u64(),
            Some(count as u64),
            "{language} file count drifted"
        );
        assert_eq!(
            golden["hashes"][language]["fnv1a64"].as_str(),
            Some(hash.as_str()),
            "{language} golden hash drifted; review generated output"
        );
        for (path, content) in &first {
            assert!(
                !content.contains("2026-12-") && !content.contains("Generated at:"),
                "{language}/{path} must not embed export timestamps"
            );
        }
    }
}
