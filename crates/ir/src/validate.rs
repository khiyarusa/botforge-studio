use serde_json::Value;
use std::collections::{BTreeMap, HashMap, HashSet};

use crate::model::{
    block_spec, BlockSpec, Diagnostic, FieldKind, IrBlock, ProjectIr, Severity, ValidationReport,
    IR_VERSION,
};

fn value_kind(value: &Value) -> &'static str {
    match value {
        Value::Null => "null",
        Value::Bool(_) => "boolean",
        Value::Number(_) => "number",
        Value::String(_) => "text",
        Value::Array(_) => "list",
        Value::Object(_) => "object",
    }
}

fn validate_fields(block: &IrBlock, spec: &BlockSpec, diagnostics: &mut Vec<Diagnostic>) {
    for field in spec.fields {
        let Some(value) = block.fields.get(field.name) else {
            diagnostics.push(
                Diagnostic::error("ir.field_missing")
                    .block_id(&block.id)
                    .field(field.name),
            );
            continue;
        };

        match field.kind {
            FieldKind::Text { max_len } => {
                let Some(text) = value.as_str() else {
                    diagnostics.push(
                        Diagnostic::error("ir.field_not_text")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected("text")
                            .found(value_kind(value)),
                    );
                    continue;
                };

                if text.trim().is_empty() {
                    diagnostics.push(
                        Diagnostic::error("ir.field_empty")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected("text"),
                    );
                    continue;
                }

                if text.chars().count() > max_len {
                    diagnostics.push(
                        Diagnostic::error("ir.field_too_long")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected(max_len.to_string())
                            .found(text.chars().count().to_string()),
                    );
                }

                if field.name == "command" && !text.starts_with('/') {
                    diagnostics.push(
                        Diagnostic::error("ir.field_invalid_command")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected("/")
                            .found(text.to_string()),
                    );
                }
            }
            FieldKind::Number { min, max } => {
                let number = match value {
                    Value::Number(number) => number.as_f64(),
                    Value::String(text) => text.trim().parse::<f64>().ok(),
                    _ => None,
                };

                let Some(number) = number.filter(|number| number.is_finite()) else {
                    diagnostics.push(
                        Diagnostic::error("ir.field_not_number")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected("number")
                            .found(value_kind(value)),
                    );
                    continue;
                };

                if number < min || number > max {
                    diagnostics.push(
                        Diagnostic::error("ir.field_out_of_range")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected(format!("{min}..{max}"))
                            .found(number.to_string()),
                    );
                }
            }
            FieldKind::Dropdown(options) => {
                let Some(text) = value.as_str() else {
                    diagnostics.push(
                        Diagnostic::error("ir.field_invalid_option")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected(options.join(" / "))
                            .found(value_kind(value)),
                    );
                    continue;
                };

                if !options.contains(&text) {
                    diagnostics.push(
                        Diagnostic::error("ir.field_invalid_option")
                            .block_id(&block.id)
                            .field(field.name)
                            .expected(options.join(" / "))
                            .found(text.to_string()),
                    );
                }
            }
        }
    }

    for field_name in block.fields.keys() {
        if !spec.fields.iter().any(|field| field.name == field_name) {
            diagnostics.push(
                Diagnostic::error("ir.unexpected_field")
                    .block_id(&block.id)
                    .field(field_name),
            );
        }
    }
}

fn validate_connections(
    block: &IrBlock,
    spec: &BlockSpec,
    by_id: &HashMap<&str, &IrBlock>,
    diagnostics: &mut Vec<Diagnostic>,
) {
    for (input_name, socket) in spec.inputs {
        let Some(target_id) = block.inputs.get(*input_name) else {
            diagnostics.push(
                Diagnostic::error("ir.missing_input")
                    .block_id(&block.id)
                    .input(input_name)
                    .expected(socket.as_str()),
            );
            continue;
        };

        let Some(target) = by_id.get(target_id.as_str()) else {
            diagnostics.push(
                Diagnostic::error("ir.missing_block")
                    .block_id(&block.id)
                    .input(input_name)
                    .expected("block")
                    .found(target_id.clone()),
            );
            continue;
        };

        let Some(target_spec) = block_spec(&target.block_type) else {
            continue;
        };

        match target_spec.output {
            Some(output) if output == *socket => {}
            Some(output) => diagnostics.push(
                Diagnostic::error("ir.wrong_input_type")
                    .block_id(&block.id)
                    .input(input_name)
                    .expected(socket.as_str())
                    .found(output.as_str()),
            ),
            None => diagnostics.push(
                Diagnostic::error("ir.wrong_input_type")
                    .block_id(&block.id)
                    .input(input_name)
                    .expected(socket.as_str())
                    .found("none"),
            ),
        }
    }

    for input_name in block.inputs.keys() {
        if !spec.inputs.iter().any(|(name, _)| name == input_name) {
            diagnostics.push(
                Diagnostic::error("ir.unexpected_input")
                    .block_id(&block.id)
                    .input(input_name),
            );
        }
    }

    for (statement_name, target_id) in &block.statements {
        if !spec.statements.contains(&statement_name.as_str()) {
            diagnostics.push(
                Diagnostic::error("ir.unexpected_statement")
                    .block_id(&block.id)
                    .input(statement_name),
            );
            continue;
        }

        let Some(target) = by_id.get(target_id.as_str()) else {
            diagnostics.push(
                Diagnostic::error("ir.missing_block")
                    .block_id(&block.id)
                    .input(statement_name)
                    .expected("block")
                    .found(target_id.clone()),
            );
            continue;
        };

        if let Some(target_spec) = block_spec(&target.block_type) {
            if !target_spec.previous_statement {
                diagnostics.push(
                    Diagnostic::error("ir.invalid_statement_target")
                        .block_id(&block.id)
                        .input(statement_name)
                        .expected("statement")
                        .found(target.block_type.clone()),
                );
            }
        }
    }

    if let Some(next_id) = &block.next {
        if !spec.next_statement {
            diagnostics.push(
                Diagnostic::error("ir.next_not_allowed")
                    .block_id(&block.id)
                    .found(next_id.clone()),
            );
        } else if let Some(target) = by_id.get(next_id.as_str()) {
            if let Some(target_spec) = block_spec(&target.block_type) {
                if !target_spec.previous_statement {
                    diagnostics.push(
                        Diagnostic::error("ir.invalid_next_target")
                            .block_id(&block.id)
                            .expected("statement")
                            .found(target.block_type.clone()),
                    );
                }
            }
        } else {
            diagnostics.push(
                Diagnostic::error("ir.missing_block")
                    .block_id(&block.id)
                    .expected("block")
                    .found(next_id.clone()),
            );
        }
    }
}

fn outgoing(block: &IrBlock) -> Vec<&str> {
    let mut edges: Vec<&str> = Vec::new();
    for target in block.inputs.values() {
        edges.push(target.as_str());
    }
    for target in block.statements.values() {
        edges.push(target.as_str());
    }
    if let Some(next) = &block.next {
        edges.push(next.as_str());
    }
    edges
}

fn detect_cycles(
    blocks: &[&IrBlock],
    by_id: &HashMap<&str, &IrBlock>,
    diagnostics: &mut Vec<Diagnostic>,
) {
    let mut state: HashMap<&str, u8> = HashMap::new();
    let mut reported: HashSet<&str> = HashSet::new();

    fn visit<'a>(
        id: &'a str,
        by_id: &HashMap<&str, &'a IrBlock>,
        state: &mut HashMap<&'a str, u8>,
        reported: &mut HashSet<&'a str>,
        diagnostics: &mut Vec<Diagnostic>,
    ) {
        state.insert(id, 1);
        if let Some(block) = by_id.get(id) {
            for target in outgoing(block) {
                if !by_id.contains_key(target) {
                    continue;
                }
                let target_state = state.get(target).copied().unwrap_or(0);
                if target_state == 1 {
                    if reported.insert(target) {
                        diagnostics.push(Diagnostic::error("ir.cycle").block_id(target));
                    }
                } else if target_state == 0 {
                    visit(target, by_id, state, reported, diagnostics);
                }
            }
        }
        state.insert(id, 2);
    }

    for block in blocks {
        if state.get(block.id.as_str()).copied().unwrap_or(0) == 0 {
            visit(
                block.id.as_str(),
                by_id,
                &mut state,
                &mut reported,
                diagnostics,
            );
        }
    }
}

fn is_env_name(value: &str) -> bool {
    let mut characters = value.chars();
    let Some(first) = characters.next() else {
        return false;
    };
    if !(first.is_ascii_uppercase() || first == '_') {
        return false;
    }
    characters.all(|character| {
        character.is_ascii_uppercase() || character.is_ascii_digit() || character == '_'
    })
}

fn validate_secrets(block: &IrBlock, diagnostics: &mut Vec<Diagnostic>) {
    for field_name in ["auth_env", "webhook_env"] {
        if let Some(value) = block.fields.get(field_name).and_then(Value::as_str) {
            let trimmed = value.trim();
            if trimmed != "none" && !is_env_name(trimmed) {
                diagnostics.push(
                    Diagnostic::error("ir.invalid_env_name")
                        .block_id(&block.id)
                        .field(field_name)
                        .expected("ENV_VAR_NAME or none")
                        .found(trimmed.to_string()),
                );
            }
        }
    }
    if let Some(value) = block.fields.get("headers").and_then(Value::as_str) {
        let lower = value.to_ascii_lowercase();
        let secret_header = [
            "authorization:",
            "x-api-key:",
            "api-key:",
            "x-auth-token:",
            "token:",
            "secret:",
            "bearer ",
        ]
        .iter()
        .any(|needle| lower.contains(needle));
        if secret_header {
            diagnostics.push(
                Diagnostic::error("ir.secret_in_block")
                    .block_id(&block.id)
                    .field("headers")
                    .expected("share the env variable name in auth_env instead"),
            );
        }
    }
}

pub fn validate_project(ir: &ProjectIr) -> ValidationReport {
    let mut diagnostics: Vec<Diagnostic> = Vec::new();

    if ir.ir_version != IR_VERSION {
        diagnostics.push(
            Diagnostic::error("ir.unsupported_version")
                .expected(IR_VERSION.to_string())
                .found(ir.ir_version.to_string()),
        );
        return ValidationReport::new(diagnostics);
    }

    if ir.project_id.trim().is_empty() {
        diagnostics.push(
            Diagnostic::error("ir.invalid_project_field")
                .field("projectId")
                .expected("text"),
        );
    }

    if ir.name.trim().is_empty() {
        diagnostics.push(
            Diagnostic::error("ir.invalid_project_field")
                .field("name")
                .expected("text"),
        );
    }

    if let Some(mini_app) = &ir.mini_app {
        let text_fields = [
            ("title", &mini_app.title, 120),
            ("heading", &mini_app.heading, 200),
            ("openButton", &mini_app.open_button, 40),
            ("submitLabel", &mini_app.submit_label, 40),
        ];
        for (field, value, max_len) in text_fields {
            if value.trim().is_empty() {
                diagnostics.push(
                    Diagnostic::error("ir.field_empty")
                        .field(field)
                        .expected("text"),
                );
            } else if value.chars().count() > max_len {
                diagnostics.push(
                    Diagnostic::error("ir.field_too_long")
                        .field(field)
                        .expected(max_len.to_string())
                        .found(value.chars().count().to_string()),
                );
            }
        }
        let color = mini_app.accent_color.trim();
        let valid_color = (color.len() == 4 || color.len() == 7)
            && color.starts_with('#')
            && color[1..].chars().all(|c| c.is_ascii_hexdigit());
        if !valid_color {
            diagnostics.push(
                Diagnostic::error("ir.field_invalid_option")
                    .field("accentColor")
                    .expected("#RRGGBB")
                    .found(color.to_string()),
            );
        }
        if !(5..=120).contains(&mini_app.duration_seconds) {
            diagnostics.push(
                Diagnostic::error("ir.field_out_of_range")
                    .field("durationSeconds")
                    .expected("5..120")
                    .found(mini_app.duration_seconds.to_string()),
            );
        }
        if !(1..=100).contains(&mini_app.points_per_tap) {
            diagnostics.push(
                Diagnostic::error("ir.field_out_of_range")
                    .field("pointsPerTap")
                    .expected("1..100")
                    .found(mini_app.points_per_tap.to_string()),
            );
        }
        if !(1..=20).contains(&mini_app.leaderboard_size) {
            diagnostics.push(
                Diagnostic::error("ir.field_out_of_range")
                    .field("leaderboardSize")
                    .expected("1..20")
                    .found(mini_app.leaderboard_size.to_string()),
            );
        }
    }

    let mut seen_ids: HashSet<&str> = HashSet::new();
    let mut unique_blocks: Vec<&IrBlock> = Vec::new();
    let mut by_id: HashMap<&str, &IrBlock> = HashMap::new();

    for block in &ir.blocks {
        if block.id.trim().is_empty() {
            diagnostics.push(Diagnostic::error("ir.empty_block_id").expected("id"));
            continue;
        }
        if !seen_ids.insert(block.id.as_str()) {
            diagnostics.push(
                Diagnostic::error("ir.duplicate_id")
                    .block_id(&block.id)
                    .expected("unique id"),
            );
            continue;
        }
        by_id.insert(block.id.as_str(), block);
        unique_blocks.push(block);
    }

    for block in &unique_blocks {
        let Some(spec) = block_spec(&block.block_type) else {
            diagnostics.push(
                Diagnostic::error("ir.unknown_type")
                    .block_id(&block.id)
                    .found(block.block_type.clone()),
            );
            continue;
        };

        validate_fields(block, &spec, &mut diagnostics);
        validate_secrets(block, &mut diagnostics);
        validate_connections(block, &spec, &by_id, &mut diagnostics);
    }

    // A block can have at most one parent connection.
    let mut parents: BTreeMap<&str, usize> = BTreeMap::new();
    for block in &unique_blocks {
        for target in outgoing(block) {
            if by_id.contains_key(target) {
                *parents.entry(target).or_insert(0) += 1;
            }
        }
    }
    for (target, count) in &parents {
        if *count > 1 {
            diagnostics.push(
                Diagnostic::error("ir.multiple_parents")
                    .block_id(target)
                    .expected("1")
                    .found(count.to_string()),
            );
        }
    }

    detect_cycles(&unique_blocks, &by_id, &mut diagnostics);

    let has_event = unique_blocks.iter().any(|block| {
        block_spec(&block.block_type)
            .map(|spec| spec.is_event)
            .unwrap_or(false)
    });

    if !has_event {
        diagnostics.push(Diagnostic::warning("ir.missing_event"));
    }

    for block in &unique_blocks {
        let referenced = parents.get(block.id.as_str()).copied().unwrap_or(0) > 0;
        if !referenced {
            if let Some(spec) = block_spec(&block.block_type) {
                if !spec.is_event {
                    diagnostics
                        .push(Diagnostic::warning("ir.disconnected_stack").block_id(&block.id));
                }
            }
        }
    }

    let errored = diagnostics
        .iter()
        .any(|diagnostic| diagnostic.severity == Severity::Error);
    if !errored && diagnostics.is_empty() {
        // Keep explicit empty-report behavior readable for future rules.
    }

    ValidationReport::new(diagnostics)
}

pub fn validate_json(raw: &str) -> ValidationReport {
    let value: Value = match serde_json::from_str(raw) {
        Ok(value) => value,
        Err(_) => {
            return ValidationReport::new(vec![Diagnostic::error("ir.invalid_json")]);
        }
    };

    let migrated = match crate::model::migrate_value_to_latest(value) {
        Ok(value) => value,
        Err(error) => {
            let mut diagnostic = Diagnostic::error(error.code());
            if let crate::model::MigrationError::UnsupportedVersion(version) = error {
                diagnostic = diagnostic
                    .expected(IR_VERSION.to_string())
                    .found(version.to_string());
            }
            return ValidationReport::new(vec![diagnostic]);
        }
    };

    let project: ProjectIr = match serde_json::from_value(migrated) {
        Ok(project) => project,
        Err(_) => {
            return ValidationReport::new(vec![Diagnostic::error("ir.invalid_format")]);
        }
    };

    validate_project(&project)
}
