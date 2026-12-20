//! Rust (teloxide) generator for BotForge Studio.
//!
//! Generates a standalone Cargo project from the versioned IR. The generated
//! project separates the pure bot logic (`Logic` + `Transport` trait) from the
//! teloxide adapter, uses typed errors (`BotError`), reads settings from `.env`
//! and ships behavior tests that never contact Telegram.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::fmt::Write as _;

use botforge_export_common::generate_response;
use botforge_ir::{block_spec, validate_project, IrBlock, ProjectIr, SocketType, IR_VERSION};
use serde_json::Value;

pub use botforge_export_common::{
    CommentsLanguage, ExportError, ExportFile, ExportOptions, FolderStructure, OutputMode,
    ReadmeLanguage, TransportMode,
};

pub const TELOXIDE_VERSION: &str = "0.17.0";

pub fn supports_block(block_type: &str) -> bool {
    matches!(
        block_type,
        "event_command"
            | "event_message"
            | "event_button"
            | "send_message"
            | "send_buttons"
            | "reply_to_message"
            | "received_message"
            | "message_text"
            | "logic_if"
            | "logic_compare_number"
            | "logic_not"
            | "boolean_literal"
            | "text_literal"
            | "number_literal"
            | "text_join"
            | "math_add"
            | "number_set"
            | "number_get"
            | "list_create"
            | "list_length"
            | "user_sender"
            | "user_name"
            | "user_is_admin"
            | "table_row"
            | "table_save"
    )
}

struct Generator<'a> {
    ir: &'a ProjectIr,
    options: &'a ExportOptions,
    by_id: HashMap<&'a str, &'a IrBlock>,
    names: HashMap<&'a str, String>,
    reachable: HashSet<&'a str>,
    events: Vec<&'a IrBlock>,
    package: String,
}

fn rust_string(value: &str) -> String {
    let mut out = String::from("\"");
    for character in value.chars() {
        match character {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => {
                let _ = write!(out, "\\u{{{:x}}}", c as u32);
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn field_str<'a>(block: &'a IrBlock, name: &str) -> &'a str {
    block.fields.get(name).and_then(Value::as_str).unwrap_or("")
}

fn field_number(block: &IrBlock, name: &str) -> f64 {
    match block.fields.get(name) {
        Some(Value::Number(number)) => number.as_f64().unwrap_or(0.0),
        Some(Value::String(text)) => text.trim().parse::<f64>().unwrap_or(0.0),
        _ => 0.0,
    }
}

fn rust_number(value: f64) -> String {
    if !value.is_finite() {
        return "0.0".to_string();
    }
    if value.fract() == 0.0 && value.abs() < 1_000_000_000_000_000.0 {
        return format!("{}.0", value as i64);
    }
    let text = format!("{value}");
    if text.contains('.') || text.contains('e') || text.contains('E') {
        text
    } else {
        format!("{text}.0")
    }
}

fn sanitize_identifier(value: &str, prefix: &str) -> String {
    let mut result = String::from(prefix);
    for character in value.chars() {
        if character.is_ascii_alphanumeric() {
            result.push(character.to_ascii_lowercase());
        } else if character == '_' || character == '-' || character == ' ' {
            result.push('_');
        }
    }
    while result.ends_with('_') {
        result.pop();
    }
    if result.len() <= prefix.len() {
        format!("{prefix}block")
    } else {
        result
    }
}

fn is_reserved(value: &str) -> bool {
    matches!(
        value,
        "as" | "break"
            | "const"
            | "continue"
            | "crate"
            | "else"
            | "enum"
            | "extern"
            | "false"
            | "fn"
            | "for"
            | "if"
            | "impl"
            | "in"
            | "let"
            | "loop"
            | "match"
            | "mod"
            | "move"
            | "mut"
            | "pub"
            | "ref"
            | "return"
            | "self"
            | "Self"
            | "static"
            | "struct"
            | "super"
            | "trait"
            | "true"
            | "type"
            | "unsafe"
            | "use"
            | "where"
            | "while"
            | "async"
            | "await"
            | "dyn"
            | "abstract"
            | "become"
            | "box"
            | "do"
            | "final"
            | "macro"
            | "override"
            | "priv"
            | "typeof"
            | "unsized"
            | "virtual"
            | "yield"
            | "try"
    )
}

fn package_name(name: &str) -> String {
    let mut slug = sanitize_identifier(name, "");
    if slug == "block" && name.trim().is_empty() {
        slug = "botforge_bot".to_string();
    }
    if slug.chars().next().is_some_and(|c| c.is_ascii_digit()) {
        slug = format!("bot_{slug}");
    }
    if is_reserved(&slug) {
        slug = format!("{slug}_bot");
    }
    slug
}

fn rust_type(socket: SocketType) -> &'static str {
    match socket {
        SocketType::Text => "String",
        SocketType::Number => "f64",
        SocketType::Boolean => "bool",
        SocketType::User => "User",
        SocketType::Message => "IncomingMessage",
        SocketType::List => "Vec<String>",
        SocketType::Table => "TableRow",
    }
}

impl<'a> Generator<'a> {
    fn new(ir: &'a ProjectIr, options: &'a ExportOptions) -> Self {
        let by_id: HashMap<&str, &IrBlock> = ir
            .blocks
            .iter()
            .map(|block| (block.id.as_str(), block))
            .collect();

        let mut used: HashSet<String> = HashSet::new();
        let mut names = HashMap::new();
        for block in &ir.blocks {
            let base = sanitize_identifier(&block.id, "b_");
            let mut candidate = base.clone();
            let mut counter = 2;
            while !used.insert(candidate.clone()) {
                candidate = format!("{base}_{counter}");
                counter += 1;
            }
            names.insert(block.id.as_str(), candidate);
        }

        let mut referenced: HashSet<&str> = HashSet::new();
        for block in &ir.blocks {
            for target in block.inputs.values() {
                referenced.insert(target.as_str());
            }
            for target in block.statements.values() {
                referenced.insert(target.as_str());
            }
            if let Some(next) = &block.next {
                referenced.insert(next.as_str());
            }
        }
        let events: Vec<&IrBlock> = ir
            .blocks
            .iter()
            .filter(|block| {
                !referenced.contains(block.id.as_str())
                    && block_spec(&block.block_type)
                        .map(|spec| spec.is_event)
                        .unwrap_or(false)
            })
            .collect();

        let mut reachable: HashSet<&str> = HashSet::new();
        let mut stack: Vec<&str> = events.iter().map(|block| block.id.as_str()).collect();
        while let Some(id) = stack.pop() {
            if !reachable.insert(id) {
                continue;
            }
            if let Some(block) = by_id.get(id) {
                for target in block.inputs.values() {
                    stack.push(target.as_str());
                }
                for target in block.statements.values() {
                    stack.push(target.as_str());
                }
                if let Some(next) = &block.next {
                    stack.push(next.as_str());
                }
            }
        }

        let package = package_name(&ir.name);
        Self {
            ir,
            options,
            by_id,
            names,
            reachable,
            events,
            package,
        }
    }

    fn comment(&self, english: &str, persian: &str) -> String {
        match self.options.comments_language {
            CommentsLanguage::En => format!("// {english}"),
            CommentsLanguage::Fa => format!("// {persian}"),
        }
    }

    fn runtime_text(&self, english: &str, persian: &str) -> String {
        match self.options.comments_language {
            CommentsLanguage::En => english.to_string(),
            CommentsLanguage::Fa => persian.to_string(),
        }
    }

    fn name(&self, id: &str) -> &str {
        self.names.get(id).map(String::as_str).unwrap_or("b_block")
    }

    fn reachable_has(&self, block_type: &str) -> bool {
        self.ir.blocks.iter().any(|block| {
            block.block_type == block_type && self.reachable.contains(block.id.as_str())
        })
    }

    fn input_target(&self, block: &IrBlock, input: &str) -> Option<&'a IrBlock> {
        let target_id = block.inputs.get(input)?;
        let target = self.by_id.get(target_id.as_str())?;
        if !self.reachable.contains(target.id.as_str())
            || block_spec(&target.block_type)
                .and_then(|spec| spec.output)
                .is_none()
        {
            return None;
        }
        Some(*target)
    }

    fn value_call_or(&self, block: &IrBlock, input: &str, socket: SocketType) -> String {
        if let Some(target) = self.input_target(block, input) {
            return format!("self.value_{}()", self.name(&target.id));
        }
        match socket {
            SocketType::Text => "String::new()".to_string(),
            SocketType::Number => "0.0".to_string(),
            SocketType::Boolean => "false".to_string(),
            SocketType::User => "self.current_user.clone()".to_string(),
            SocketType::Message => "self.incoming.clone()".to_string(),
            SocketType::List => "Vec::new()".to_string(),
            SocketType::Table => {
                "TableRow { key: String::new(), value: String::new() }".to_string()
            }
        }
    }

    fn tail(&self, block: &IrBlock, out: &mut String, indent: &str) {
        if let Some(next_id) = &block.next {
            if self.reachable.contains(next_id.as_str())
                && self.by_id.contains_key(next_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}self.run_{}(transport).await?;",
                    self.name(next_id)
                );
            }
        }
    }

    fn runtime_code(&self) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Shared data types, transport contract and typed errors for the generated bot.",
                "تایپ‌های داده مشترک، قرارداد ترابری و خطاهای تایپ‌دار برای ربات تولیدشده."
            )
        );
        out.push_str("use async_trait::async_trait;\n");
        out.push_str("use thiserror::Error;\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct User {\n    pub id: i64,\n    pub name: String,\n    pub username: String,\n    pub is_admin: bool,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct Button {\n    pub text: String,\n    pub payload: String,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct TableRow {\n    pub key: String,\n    pub value: String,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("pub struct IncomingMessage {\n    pub id: String,\n    pub text: String,\n    pub sender: User,\n}\n\n");
        out.push_str("#[derive(Debug, Clone, Default, PartialEq, Eq)]\n");
        out.push_str("pub struct SendOptions {\n    pub buttons: Vec<Button>,\n    pub reply_to: Option<String>,\n}\n\n");
        out.push_str("#[async_trait]\n");
        out.push_str("pub trait Transport: Send + Sync {\n");
        out.push_str("    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()>;\n");
        out.push_str("}\n\n");
        out.push_str("#[derive(Debug, Error)]\n");
        out.push_str("pub enum BotError {\n");
        out.push_str("    #[error(\"configuration error: {0}\")]\n");
        out.push_str("    Config(String),\n");
        out.push_str("    #[error(\"telegram request failed: {0}\")]\n");
        out.push_str("    Telegram(#[from] teloxide::RequestError),\n");
        out.push_str("    #[error(\"webhook setup failed: {0}\")]\n");
        out.push_str("    Webhook(String),\n");
        out.push_str("}\n\n");
        out.push_str("pub type BotResult<T> = Result<T, BotError>;\n");
        out
    }

    fn logic_import_names(&self) -> Vec<&'static str> {
        let mut names = vec!["BotResult", "IncomingMessage", "Transport", "User"];
        if self.reachable_has("send_buttons") {
            names.push("Button");
        }
        if self.reachable_has("table_row") {
            names.push("TableRow");
        }
        if self.reachable_has("send_message")
            || self.reachable_has("send_buttons")
            || self.reachable_has("reply_to_message")
        {
            names.push("SendOptions");
        }
        names.sort_unstable();
        names
    }

    fn logic_code(&self, runtime_import: Option<&str>) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Bot logic generated from BotForge Studio IR. Edit it freely.",
                "منطق ربات تولیدشده از IR استودیو BotForge. آزادانه ویرایشش کن."
            )
        );
        out.push_str("use std::collections::BTreeMap;\n");
        if let Some(path) = runtime_import {
            let names = self.logic_import_names().join(", ");
            let _ = writeln!(out, "use {path}::{{{names}}};");
        }
        out.push('\n');
        out.push_str("pub struct Logic {\n");
        out.push_str("    pub variables: BTreeMap<String, f64>,\n");
        out.push_str("    pub tables: BTreeMap<String, String>,\n");
        out.push_str("    current_user: User,\n");
        out.push_str("    incoming: IncomingMessage,\n");
        out.push_str("    message_counter: u64,\n");
        out.push_str("}\n\n");
        out.push_str("impl Default for Logic {\n    fn default() -> Self {\n        Self::new()\n    }\n}\n\n");
        out.push_str("impl Logic {\n");
        out.push_str("    pub fn new() -> Self {\n");
        out.push_str("        let current_user = User {\n");
        out.push_str("            id: 0,\n");
        out.push_str("            name: String::new(),\n");
        out.push_str("            username: String::new(),\n");
        out.push_str("            is_admin: false,\n");
        out.push_str("        };\n");
        out.push_str("        let incoming = IncomingMessage {\n");
        out.push_str("            id: String::new(),\n");
        out.push_str("            text: String::new(),\n");
        out.push_str("            sender: current_user.clone(),\n");
        out.push_str("        };\n");
        out.push_str("        Self {\n");
        out.push_str("            variables: BTreeMap::new(),\n");
        out.push_str("            tables: BTreeMap::new(),\n");
        out.push_str("            current_user,\n");
        out.push_str("            incoming,\n");
        out.push_str("            message_counter: 0,\n");
        out.push_str("        }\n");
        out.push_str("    }\n\n");
        out.push_str("    pub async fn handle_message(\n");
        out.push_str("        &mut self,\n");
        out.push_str("        text: &str,\n");
        out.push_str("        user: User,\n");
        out.push_str("        transport: &dyn Transport,\n");
        out.push_str("        is_button: bool,\n");
        out.push_str("    ) -> BotResult<()> {\n");
        out.push_str("        self.message_counter += 1;\n");
        out.push_str("        self.current_user = user.clone();\n");
        out.push_str("        self.incoming = IncomingMessage {\n");
        out.push_str("            id: format!(\"msg-{}\", self.message_counter),\n");
        out.push_str("            text: text.to_string(),\n");
        out.push_str("            sender: user,\n");
        out.push_str("        };\n");
        let uses_command = self
            .events
            .iter()
            .any(|event| event.block_type == "event_command");
        if uses_command {
            out.push_str("        let stripped = text.trim();\n");
            out.push_str(
                "        let command = stripped.split_whitespace().next().unwrap_or(\"\");\n",
            );
        }
        for event in &self.events {
            let next_call = event.next.as_deref().and_then(|next_id| {
                if self.reachable.contains(next_id) && self.by_id.contains_key(next_id) {
                    Some(format!("self.run_{}", self.name(next_id)))
                } else {
                    None
                }
            });
            match event.block_type.as_str() {
                "event_command" => {
                    let _ = writeln!(
                        out,
                        "        if !is_button && command == {} {{",
                        rust_string(field_str(event, "command"))
                    );
                }
                "event_message" => {
                    out.push_str("        if !is_button {\n");
                }
                "event_button" => {
                    let payload = field_str(event, "payload").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if is_button && text.trim().to_lowercase() == {} {{",
                        rust_string(&payload)
                    );
                }
                _ => {
                    out.push_str("        if false {\n");
                }
            }
            if let Some(call) = next_call {
                let _ = writeln!(out, "            {call}(transport).await?;");
            } else {
                out.push_str("            // No blocks below this event yet.\n");
            }
            out.push_str("        }\n");
        }
        out.push_str("        Ok(())\n");
        out.push_str("    }\n\n");

        for block in &self.ir.blocks {
            if !self.reachable.contains(block.id.as_str()) {
                continue;
            }
            let Some(spec) = block_spec(&block.block_type) else {
                continue;
            };
            if spec.is_event {
                continue;
            }
            if let Some(output) = spec.output {
                self.write_value_method(block, output, &mut out);
            } else {
                self.write_run_method(block, &mut out);
            }
        }
        out.push_str("}\n");
        out
    }

    fn write_value_method(&self, block: &IrBlock, output: SocketType, out: &mut String) {
        let _ = writeln!(
            out,
            "    fn value_{}(&self) -> {} {{",
            self.name(&block.id),
            rust_type(output)
        );
        match block.block_type.as_str() {
            "received_message" => {
                out.push_str("        self.incoming.clone()\n");
            }
            "message_text" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        let message = {message};");
                out.push_str("        message.text\n");
            }
            "text_literal" => {
                let _ = writeln!(
                    out,
                    "        {}.to_string()",
                    rust_string(field_str(block, "value"))
                );
            }
            "number_literal" => {
                let _ = writeln!(out, "        {}", rust_number(field_number(block, "value")));
            }
            "boolean_literal" => {
                let value = if field_str(block, "value") == "true" {
                    "true"
                } else {
                    "false"
                };
                let _ = writeln!(out, "        {value}");
            }
            "text_join" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "        format!(\"{{}}{{}}\", {first}, {second})");
            }
            "math_add" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let _ = writeln!(out, "        ({first}) + ({second})");
            }
            "logic_compare_number" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let operator = match field_str(block, "operator") {
                    ">" => ">",
                    "<" => "<",
                    _ => "==",
                };
                let _ = writeln!(out, "        ({first}) {operator} ({second})");
            }
            "logic_not" => {
                let value = self.value_call_or(block, "value", SocketType::Boolean);
                let _ = writeln!(out, "        !({value})");
            }
            "number_get" => {
                let _ = writeln!(
                    out,
                    "        *self.variables.get({}).unwrap_or(&0.0)",
                    rust_string(field_str(block, "name"))
                );
            }
            "list_create" => {
                let first = self.value_call_or(block, "first", SocketType::Text);
                let second = self.value_call_or(block, "second", SocketType::Text);
                let _ = writeln!(out, "        vec![{first}, {second}]");
            }
            "list_length" => {
                let list = self.value_call_or(block, "list", SocketType::List);
                let _ = writeln!(out, "        ({list}).len() as f64");
            }
            "user_sender" => {
                out.push_str("        self.current_user.clone()\n");
            }
            "user_name" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        ({user}).name.clone()");
            }
            "user_is_admin" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        ({user}).is_admin");
            }
            "table_row" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        TableRow {{ key: {key}, value: {value} }}");
            }
            _ => {
                out.push_str("        unreachable!(\"Unsupported block\")\n");
            }
        }
        out.push_str("    }\n\n");
    }

    fn write_run_method(&self, block: &IrBlock, out: &mut String) {
        let _ = writeln!(
            out,
            "    async fn run_{}(&mut self, transport: &dyn Transport) -> BotResult<()> {{",
            self.name(&block.id)
        );
        match block.block_type.as_str() {
            "send_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                out.push_str(
                    "        transport.send_message(&text, &SendOptions::default()).await?;\n",
                );
                self.tail(block, out, "        ");
            }
            "send_buttons" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let text = {text};");
                out.push_str("        let mut buttons: Vec<Button> = Vec::new();\n");
                for field in ["button1", "button2"] {
                    let label = field_str(block, field).trim();
                    if !label.is_empty() {
                        let escaped = rust_string(label);
                        let _ = writeln!(
                            out,
                            "        buttons.push(Button {{ text: {escaped}.to_string(), payload: {escaped}.to_string() }});"
                        );
                    }
                }
                out.push_str(
                    "        let options = SendOptions { buttons, ..SendOptions::default() };\n",
                );
                out.push_str("        transport.send_message(&text, &options).await?;\n");
                self.tail(block, out, "        ");
            }
            "reply_to_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        let message = {message};");
                let _ = writeln!(out, "        let text = {text};");
                out.push_str("        let options = SendOptions { reply_to: Some(message.id), ..SendOptions::default() };\n");
                out.push_str("        transport.send_message(&text, &options).await?;\n");
                self.tail(block, out, "        ");
            }
            "logic_if" => {
                let condition = self.value_call_or(block, "condition", SocketType::Boolean);
                let _ = writeln!(out, "        if {condition} {{");
                if let Some(body_id) = block.statements.get("do") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "            self.run_{}(transport).await?;",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("            // No blocks inside this If yet.\n");
                    }
                } else {
                    out.push_str("            // No blocks inside this If yet.\n");
                }
                out.push_str("        }\n");
                self.tail(block, out, "        ");
            }
            "number_set" => {
                let value = self.value_call_or(block, "value", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.variables.insert({}.to_string(), {value});",
                    rust_string(field_str(block, "name"))
                );
                self.tail(block, out, "        ");
            }
            "table_save" => {
                let row = self.value_call_or(block, "row", SocketType::Table);
                let _ = writeln!(out, "        let row = {row};");
                out.push_str("        self.tables.insert(row.key, row.value);\n");
                self.tail(block, out, "        ");
            }
            _ => {
                self.tail(block, out, "        ");
                if block.next.is_none() {
                    out.push_str("        // Nothing to run for this block.\n");
                }
            }
        }
        out.push_str("        Ok(())\n");
        out.push_str("    }\n\n");
    }

    fn main_code(&self) -> String {
        let crate_name = &self.package;
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "teloxide adapter: environment settings, polling or webhook, retries and logging.",
                "آداپتور teloxide: تنظیمات محیطی، پولینگ یا وب‌هوک، تلاش دوباره و لاگ."
            )
        );
        out.push_str("use std::env;\n");
        if self.options.transport == TransportMode::Webhook {
            out.push_str("use std::net::SocketAddr;\n");
        }
        out.push_str("use std::sync::Arc;\n");
        out.push_str("use std::time::{Duration, Instant};\n\n");
        out.push_str("use async_trait::async_trait;\n");
        out.push_str("use log::info;\n");
        out.push_str("use teloxide::prelude::*;\n");
        out.push_str("use teloxide::types::{CallbackQuery, ChatId, InlineKeyboardButton, InlineKeyboardMarkup};\n");
        match self.options.transport {
            TransportMode::Polling => {
                out.push_str("use teloxide::update_listeners;\n");
            }
            TransportMode::Webhook => {
                out.push_str("use teloxide::update_listeners::webhooks;\n");
            }
        }
        out.push_str("use tokio::sync::Mutex;\n\n");
        let _ = writeln!(
            out,
            "use {crate_name}::{{BotError, BotResult, Logic, SendOptions, Transport, User}};"
        );
        out.push_str("\nstruct AppState {\n");
        out.push_str("    logic: Mutex<Logic>,\n");
        out.push_str("    min_interval: Duration,\n");
        out.push_str("}\n\n");
        out.push_str("struct TelegramTransport {\n");
        out.push_str("    bot: Bot,\n");
        out.push_str("    chat_id: ChatId,\n");
        out.push_str("    min_interval: Duration,\n");
        out.push_str("    last_sent: Mutex<Option<Instant>>,\n");
        out.push_str("}\n\n");
        out.push_str("impl TelegramTransport {\n");
        out.push_str("    fn new(bot: Bot, chat_id: ChatId, min_interval: Duration) -> Self {\n");
        out.push_str("        Self {\n");
        out.push_str("            bot,\n");
        out.push_str("            chat_id,\n");
        out.push_str("            min_interval,\n");
        out.push_str("            last_sent: Mutex::new(None),\n");
        out.push_str("        }\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str("#[async_trait]\n");
        out.push_str("impl Transport for TelegramTransport {\n");
        out.push_str("    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {\n");
        out.push_str("        for attempt in 0..3 {\n");
        out.push_str("            let last = *self.last_sent.lock().await;\n");
        out.push_str("            if let Some(last) = last {\n");
        out.push_str("                let elapsed = last.elapsed();\n");
        out.push_str("                if elapsed < self.min_interval {\n");
        out.push_str(
            "                    tokio::time::sleep(self.min_interval - elapsed).await;\n",
        );
        out.push_str("                }\n");
        out.push_str("            }\n");
        out.push_str("            let mut request = self.bot.send_message(self.chat_id, text);\n");
        out.push_str("            if !options.buttons.is_empty() {\n");
        out.push_str("                let buttons: Vec<InlineKeyboardButton> = options\n");
        out.push_str("                    .buttons\n");
        out.push_str("                    .iter()\n");
        out.push_str("                    .map(|button| InlineKeyboardButton::callback(button.text.clone(), button.payload.clone()))\n");
        out.push_str("                    .collect();\n");
        out.push_str("                request = request.reply_markup(InlineKeyboardMarkup::new(vec![buttons]));\n");
        out.push_str("            }\n");
        out.push_str("            match request.await {\n");
        out.push_str("                Ok(_) => {\n");
        out.push_str("                    *self.last_sent.lock().await = Some(Instant::now());\n");
        out.push_str("                    return Ok(());\n");
        out.push_str("                }\n");
        out.push_str("                Err(teloxide::RequestError::RetryAfter(seconds)) if attempt < 2 => {\n");
        out.push_str("                    let wait = u64::from(seconds.seconds().min(30));\n");
        out.push_str("                    tokio::time::sleep(Duration::from_secs(wait)).await;\n");
        out.push_str("                }\n");
        out.push_str("                Err(error) => return Err(error.into()),\n");
        out.push_str("            }\n");
        out.push_str("        }\n");
        out.push_str("        unreachable!(\"send retry loop always returns\")\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str("fn load_env_file() {\n");
        out.push_str("    let Ok(content) = std::fs::read_to_string(\".env\") else {\n");
        out.push_str("        return;\n");
        out.push_str("    };\n");
        out.push_str("    for raw_line in content.lines() {\n");
        out.push_str("        let line = raw_line.trim();\n");
        out.push_str("        if line.is_empty() || line.starts_with('#') {\n");
        out.push_str("            continue;\n");
        out.push_str("        }\n");
        out.push_str("        let Some((key, value)) = line.split_once('=') else {\n");
        out.push_str("            continue;\n");
        out.push_str("        };\n");
        out.push_str("        let key = key.trim();\n");
        out.push_str("        let value = value.trim().trim_matches('\"').trim_matches('\\'');\n");
        out.push_str("        if !key.is_empty() && env::var_os(key).is_none() {\n");
        out.push_str("            env::set_var(key, value);\n");
        out.push_str("        }\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str(
            "fn require_env(name: &str, placeholder: &str, message: &str) -> BotResult<String> {\n",
        );
        out.push_str("    let value = env::var(name).unwrap_or_default().trim().to_string();\n");
        out.push_str("    if value.is_empty() || value == placeholder {\n");
        out.push_str("        return Err(BotError::Config(message.to_string()));\n");
        out.push_str("    }\n");
        out.push_str("    Ok(value)\n");
        out.push_str("}\n\n");
        out.push_str("fn build_user(from: &teloxide::types::User) -> User {\n");
        out.push_str("    User {\n");
        out.push_str("        id: from.id.0 as i64,\n");
        out.push_str("        name: from.full_name(),\n");
        out.push_str("        username: from.username.clone().unwrap_or_default(),\n");
        out.push_str("        is_admin: false,\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str("async fn handle_message(bot: Bot, message: Message, state: Arc<AppState>) -> BotResult<()> {\n");
        out.push_str("    let Some(text) = message.text() else {\n");
        out.push_str("        return Ok(());\n");
        out.push_str("    };\n");
        out.push_str("    let text = text.to_string();\n");
        out.push_str("    let Some(from) = message.from.as_ref() else {\n");
        out.push_str("        return Ok(());\n");
        out.push_str("    };\n");
        out.push_str("    let user = build_user(from);\n");
        out.push_str("    let transport = TelegramTransport::new(bot, message.chat.id, state.min_interval);\n");
        out.push_str("    let mut logic = state.logic.lock().await;\n");
        out.push_str("    logic.handle_message(&text, user, &transport, false).await\n");
        out.push_str("}\n\n");
        out.push_str("async fn handle_callback(bot: Bot, query: CallbackQuery, state: Arc<AppState>) -> BotResult<()> {\n");
        out.push_str("    let Some(data) = query.data.clone() else {\n");
        out.push_str("        return Ok(());\n");
        out.push_str("    };\n");
        out.push_str("    let Some(message) = query.message.as_ref() else {\n");
        out.push_str("        return Ok(());\n");
        out.push_str("    };\n");
        out.push_str("    let chat_id = message.chat().id;\n");
        out.push_str("    let user = build_user(&query.from);\n");
        out.push_str("    bot.answer_callback_query(query.id.clone()).await?;\n");
        out.push_str(
            "    let transport = TelegramTransport::new(bot, chat_id, state.min_interval);\n",
        );
        out.push_str("    let mut logic = state.logic.lock().await;\n");
        out.push_str("    logic.handle_message(&data, user, &transport, true).await\n");
        out.push_str("}\n\n");
        out.push_str("#[tokio::main]\n");
        out.push_str("async fn main() {\n");
        out.push_str("    if let Err(error) = run().await {\n");
        out.push_str("        eprintln!(\"Error: {error}\");\n");
        out.push_str("        std::process::exit(1);\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str("async fn run() -> BotResult<()> {\n");
        out.push_str("    load_env_file();\n");
        out.push_str("    let log_level = env::var(\"LOG_LEVEL\").unwrap_or_else(|_| \"info\".to_string()).to_lowercase();\n");
        out.push_str("    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or(log_level)).init();\n");
        let missing_token = self.runtime_text(
            "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
            "توکن TELEGRAM_BOT_TOKEN پیدا نشد. فایل .env.example را به .env کپی کن و توکن رباتت را بگذار.",
        );
        let _ = writeln!(
            out,
            "    let token = require_env(\n        \"TELEGRAM_BOT_TOKEN\",\n        \"replace-me-with-your-bot-token\",\n        {},\n    )?;",
            rust_string(&missing_token)
        );
        out.push_str("    let min_interval = env::var(\"BOTFORGE_MIN_SEND_INTERVAL\")\n");
        out.push_str("        .ok()\n");
        out.push_str("        .and_then(|value| value.trim().parse::<f64>().ok())\n");
        out.push_str("        .filter(|value| value.is_finite() && *value >= 0.0)\n");
        out.push_str("        .unwrap_or(0.05)\n");
        out.push_str("        .min(60.0);\n");
        out.push_str("    let state = Arc::new(AppState {\n");
        out.push_str("        logic: Mutex::new(Logic::new()),\n");
        out.push_str("        min_interval: Duration::from_secs_f64(min_interval),\n");
        out.push_str("    });\n");
        out.push_str("    let bot = Bot::new(&token);\n");
        out.push_str("    let handler = dptree::entry()\n");
        out.push_str("        .branch(Update::filter_message().endpoint(handle_message))\n");
        out.push_str(
            "        .branch(Update::filter_callback_query().endpoint(handle_callback));\n",
        );
        let bot_name = &self.ir.name;
        let _ = writeln!(
            out,
            "    info!({});",
            rust_string(&format!("Starting bot: {bot_name}"))
        );
        match self.options.transport {
            TransportMode::Polling => {
                out.push_str(
                    "    let listener = update_listeners::polling_default(bot.clone()).await;\n",
                );
                out.push_str("    let mut dispatcher = Dispatcher::builder(bot, handler)\n");
                out.push_str("        .dependencies(dptree::deps![state])\n");
                out.push_str("        .build();\n");
                out.push_str("    dispatcher\n");
                out.push_str("        .try_dispatch_with_listener(\n");
                out.push_str("            listener,\n");
                out.push_str("            LoggingErrorHandler::with_custom_text(\"An error from the update listener\"),\n");
                out.push_str("        )\n");
                out.push_str("        .await?;\n");
            }
            TransportMode::Webhook => {
                let missing_webhook = self.runtime_text(
                    "Missing WEBHOOK_BASE_URL. Set it in .env to run webhook mode.",
                    "آدرس WEBHOOK_BASE_URL پیدا نشد. برای اجرای حالت وب‌هوک آن را در .env بگذار.",
                );
                let _ = writeln!(
                    out,
                    "    let base_url = require_env(\n        \"WEBHOOK_BASE_URL\",\n        \"https://example.com\",\n        {},\n    )?;",
                    rust_string(&missing_webhook)
                );
                out.push_str("    let path = env::var(\"WEBHOOK_PATH\")\n");
                out.push_str("        .unwrap_or_else(|_| \"/telegram\".to_string())\n");
                out.push_str("        .trim()\n");
                out.push_str("        .to_string();\n");
                out.push_str("    let path = if path.is_empty() { \"/telegram\".to_string() } else { path };\n");
                out.push_str("    let port = env::var(\"PORT\")\n");
                out.push_str("        .ok()\n");
                out.push_str("        .and_then(|value| value.trim().parse::<u16>().ok())\n");
                out.push_str("        .unwrap_or(8080);\n");
                out.push_str("    let address = SocketAddr::from(([0, 0, 0, 0], port));\n");
                out.push_str("    let public_url = format!(\"{}{}\", base_url.trim_end_matches('/'), path)\n");
                out.push_str("        .parse::<url::Url>()\n");
                out.push_str("        .map_err(|error| BotError::Config(format!(\"Invalid WEBHOOK_BASE_URL: {error}\")))?;\n");
                out.push_str("    let mut webhook_options = webhooks::Options::new(address, public_url).path(path);\n");
                out.push_str("    if let Ok(secret) = env::var(\"WEBHOOK_SECRET\") {\n");
                out.push_str("        let secret = secret.trim();\n");
                out.push_str("        if !secret.is_empty() && secret != \"replace-me-with-a-random-secret\" {\n");
                out.push_str("            webhook_options = webhook_options.secret_token(secret.to_string());\n");
                out.push_str("        }\n");
                out.push_str("    }\n");
                out.push_str("    let listener = webhooks::axum(bot.clone(), webhook_options)\n");
                out.push_str("        .await\n");
                out.push_str("        .map_err(|error| BotError::Webhook(error.to_string()))?;\n");
                out.push_str("    let mut dispatcher = Dispatcher::builder(bot, handler)\n");
                out.push_str("        .dependencies(dptree::deps![state])\n");
                out.push_str("        .build();\n");
                out.push_str("    info!(\"Webhook listening on port {port}\");\n");
                out.push_str("    dispatcher\n");
                out.push_str("        .try_dispatch_with_listener(\n");
                out.push_str("            listener,\n");
                out.push_str("            LoggingErrorHandler::with_custom_text(\"An error from the update listener\"),\n");
                out.push_str("        )\n");
                out.push_str("        .await?;\n");
            }
        }
        out.push_str("    Ok(())\n");
        out.push_str("}\n");
        out
    }

    fn test_code(&self) -> String {
        let crate_name = &self.package;
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Behavior tests generated from the project IR. They use a fake Telegram transport.",
                "تست‌های رفتاری تولیدشده از IR پروژه. آن‌ها از ترابری فرضی تلگرام استفاده می‌کنند."
            )
        );
        let _ = writeln!(
            out,
            "use {crate_name}::{{BotResult, Logic, SendOptions, Transport, User}};"
        );
        out.push_str("use async_trait::async_trait;\n");
        out.push_str("use std::sync::Mutex;\n\n");
        out.push_str("#[derive(Debug, Clone, PartialEq, Eq)]\n");
        out.push_str("struct SentMessage {\n");
        out.push_str("    text: String,\n");
        out.push_str("    buttons: Vec<String>,\n");
        out.push_str("    reply_to: Option<String>,\n");
        out.push_str("}\n\n");
        out.push_str("struct FakeTelegramTransport {\n");
        out.push_str("    messages: Mutex<Vec<SentMessage>>,\n");
        out.push_str("}\n\n");
        out.push_str("impl FakeTelegramTransport {\n");
        out.push_str("    fn new() -> Self {\n");
        out.push_str("        Self { messages: Mutex::new(Vec::new()) }\n");
        out.push_str("    }\n\n");
        out.push_str("    fn messages(&self) -> Vec<SentMessage> {\n");
        out.push_str("        self.messages.lock().expect(\"transport lock\").clone()\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str("#[async_trait]\n");
        out.push_str("impl Transport for FakeTelegramTransport {\n");
        out.push_str("    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {\n");
        out.push_str(
            "        self.messages.lock().expect(\"transport lock\").push(SentMessage {\n",
        );
        out.push_str("            text: text.to_string(),\n");
        out.push_str("            buttons: options.buttons.iter().map(|button| button.text.clone()).collect(),\n");
        out.push_str("            reply_to: options.reply_to.clone(),\n");
        out.push_str("        });\n");
        out.push_str("        Ok(())\n");
        out.push_str("    }\n");
        out.push_str("}\n\n");
        out.push_str("#[tokio::test]\n");
        out.push_str("async fn project_logic_starts() {\n");
        out.push_str("    let logic = Logic::new();\n");
        out.push_str("    assert_eq!(logic.variables.len(), 0);\n");
        out.push_str("}\n");
        for (index, event) in self.events.iter().enumerate() {
            let (input_text, is_button) = match event.block_type.as_str() {
                "event_command" => (field_str(event, "command").to_string(), false),
                "event_message" => ("hello".to_string(), false),
                "event_button" => (field_str(event, "payload").to_string(), true),
                _ => ("hello".to_string(), false),
            };
            let (expected_literals, has_dynamic) = self.expected_messages(event);
            let _ = writeln!(
                out,
                "\n#[tokio::test]\nasync fn event_{}_{}() {{",
                index + 1,
                sanitize_identifier(&event.id, "")
            );
            out.push_str("    let mut logic = Logic::new();\n");
            out.push_str("    let transport = FakeTelegramTransport::new();\n");
            out.push_str("    let user = User {\n");
            out.push_str("        id: 1,\n");
            out.push_str("        name: \"Mina\".to_string(),\n");
            out.push_str("        username: \"mina_test\".to_string(),\n");
            out.push_str("        is_admin: false,\n");
            out.push_str("    };\n");
            let _ = writeln!(
                out,
                "    logic\n        .handle_message({}, user, &transport, {})\n        .await\n        .expect(\"handler\");",
                rust_string(&input_text),
                is_button
            );
            if !has_dynamic {
                let expected = expected_literals
                    .iter()
                    .map(|text| format!("{}.to_string()", rust_string(text)))
                    .collect::<Vec<_>>()
                    .join(", ");
                let _ = writeln!(
                    out,
                    "    let texts: Vec<String> = transport.messages().into_iter().map(|message| message.text).collect();\n    assert_eq!(texts, vec![{expected}]);"
                );
            } else {
                out.push_str("    let _messages = transport.messages();\n");
            }
            out.push_str("}\n");
        }
        out
    }

    fn expected_messages(&self, event: &IrBlock) -> (Vec<String>, bool) {
        let mut messages = Vec::new();
        let mut has_dynamic = false;
        let mut visited = HashSet::new();
        let mut current = event.next.as_deref();
        while let Some(current_id) = current {
            if !visited.insert(current_id) {
                has_dynamic = true;
                break;
            }
            let Some(block) = self.by_id.get(current_id).copied() else {
                break;
            };
            match block.block_type.as_str() {
                "send_message" | "send_buttons" => {
                    if let Some(text) = self.literal_text(block, "text") {
                        messages.push(text);
                    } else {
                        has_dynamic = true;
                    }
                }
                "reply_to_message" => {
                    if let Some(text) = self.literal_text(block, "text") {
                        messages.push(text);
                    } else {
                        has_dynamic = true;
                    }
                }
                "logic_if" => {
                    has_dynamic = true;
                }
                "number_set" | "table_save" => {}
                _ => {
                    has_dynamic = true;
                }
            }
            current = block.next.as_deref();
        }
        (messages, has_dynamic)
    }

    fn literal_text(&self, block: &IrBlock, input: &str) -> Option<String> {
        let target = self.input_target(block, input)?;
        self.literal_text_value(target)
    }

    fn literal_text_value(&self, block: &IrBlock) -> Option<String> {
        match block.block_type.as_str() {
            "text_literal" => Some(field_str(block, "value").to_string()),
            "text_join" => {
                let first = self.literal_text_value(self.input_target(block, "a")?)?;
                let second = self.literal_text_value(self.input_target(block, "b")?)?;
                Some(format!("{first}{second}"))
            }
            _ => None,
        }
    }

    fn cargo_toml(&self) -> String {
        let features = match self.options.transport {
            TransportMode::Polling => "\"rustls\"".to_string(),
            TransportMode::Webhook => "\"rustls\", \"webhooks-axum\"".to_string(),
        };
        let mut out = String::new();
        out.push_str("[package]\n");
        let _ = writeln!(out, "name = \"{}\"", self.package);
        out.push_str("version = \"0.1.0\"\nedition = \"2021\"\npublish = false\n\n");
        out.push_str("[workspace]\n\n");
        out.push_str("[dependencies]\n");
        out.push_str("async-trait = \"0.1\"\n");
        out.push_str("env_logger = \"0.11\"\n");
        out.push_str("log = \"0.4\"\n");
        out.push_str("thiserror = \"2\"\n");
        out.push_str("tokio = { version = \"1\", features = [\"macros\", \"rt-multi-thread\", \"sync\", \"time\"] }\n");
        let _ = writeln!(
            out,
            "teloxide = {{ version = \"{TELOXIDE_VERSION}\", default-features = false, features = [{features}] }}"
        );
        if self.options.transport == TransportMode::Webhook {
            out.push_str("url = \"2\"\n");
        }
        out
    }

    fn env_example(&self) -> String {
        let mut out = String::new();
        out.push_str("# Copy this file to .env and fill in your own values.\n");
        out.push_str("# Never commit .env or real tokens.\n");
        out.push_str("TELEGRAM_BOT_TOKEN=replace-me-with-your-bot-token\n");
        out.push_str("LOG_LEVEL=INFO\n");
        out.push_str("BOTFORGE_MIN_SEND_INTERVAL=0.05\n");
        if self.options.transport == TransportMode::Webhook {
            out.push_str("WEBHOOK_BASE_URL=https://example.com\n");
            out.push_str("WEBHOOK_PATH=/telegram\n");
            out.push_str("WEBHOOK_SECRET=replace-me-with-a-random-secret\n");
            out.push_str("PORT=8080\n");
        }
        out
    }

    fn gitignore(&self) -> String {
        "target/\n.env\n*.botforge\n".to_string()
    }

    fn run_sh(&self) -> String {
        format!(
            "#!/usr/bin/env sh\nset -eu\ncargo build --release\nexec \"./target/release/{}\"\n",
            self.package
        )
    }

    fn run_bat(&self) -> String {
        format!(
            "@echo off\r\ncargo build --release\r\nif errorlevel 1 exit /b %errorlevel%\r\ntarget\\release\\{}.exe\r\n",
            self.package
        )
    }

    fn dockerfile(&self) -> String {
        let mut out = String::new();
        out.push_str("FROM rust:1.82-slim AS build\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("COPY Cargo.toml ./\n");
        out.push_str("COPY src ./src\n");
        out.push_str("RUN cargo build --release\n\n");
        out.push_str("FROM debian:bookworm-slim\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("RUN apt-get update \\\n    && apt-get install -y --no-install-recommends ca-certificates \\\n    && rm -rf /var/lib/apt/lists/*\n");
        let _ = writeln!(
            out,
            "COPY --from=build /app/target/release/{} /usr/local/bin/{}",
            self.package, self.package
        );
        out.push_str("COPY .env.example ./.env.example\n");
        out.push_str("ENV LOG_LEVEL=INFO\n");
        if self.options.transport == TransportMode::Webhook {
            out.push_str("EXPOSE 8080\n");
        }
        let _ = writeln!(out, "CMD [\"{}\"]", self.package);
        out
    }

    fn dockerignore(&self) -> String {
        ".env\ntarget\n.git\ntests\n*.botforge\n".to_string()
    }

    fn readme(&self, persian: bool) -> String {
        let mut out = String::new();
        let name = &self.ir.name;
        let entry = match self.options.output_mode {
            OutputMode::SingleFile => "src/lib.rs".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => format!("src/{}/logic.rs", self.package),
                FolderStructure::Flat => "src/logic.rs".to_string(),
            },
        };
        if persian {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("تولیدشده با **BotForge Studio** برای Rust و teloxide + Tokio.\n\n");
            out.push_str("## شروع سریع\n");
            out.push_str("۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را از @BotFather بگذار.\n");
            out.push_str("۲. اگر Rust نصب نیست، از [rustup.rs](https://rustup.rs) نصبش کن. در ویندوز فایل `rustup-init.exe` را اجرا کن و گزینه پیش‌فرض را بزن؛ بعد پنجره ترمینال را باز کن (PowerShell یا Command Prompt).\n");
            out.push_str(
                "۳. بیلد و اجرا:\n\n```bash\ncargo build --release\ncargo run --release\n```\n\n",
            );
            out.push_str("- لینوکس/مک: `./run.sh`\n- ویندوز (PowerShell یا CMD): `run.bat` یا `cargo run --release`\n\n");
            if self.options.transport == TransportMode::Webhook {
                out.push_str("### حالت وب‌هوک\n");
                out.push_str("در `.env` مقدارهای `WEBHOOK_BASE_URL` (آدرس HTTPS عمومی)، `WEBHOOK_PATH`، `WEBHOOK_SECRET` و `PORT` را تنظیم کن. ربات روی `PORT` (پیش‌فرض ۸۰۸۰) گوش می‌دهد و وب‌هوک را به تلگرام معرفی می‌کند.\n\n");
            }
            out.push_str("## اجرای تست‌ها (بدون توکن)\n");
            out.push_str("```bash\ncargo test\n```\n");
            out.push_str(
                "تست‌ها از ترابری فرضی تلگرام استفاده می‌کنند و هرگز به تلگرام وصل نمی‌شوند.\n\n",
            );
            if self.options.docker {
                out.push_str("## داکر\n");
                let _ = writeln!(
                    out,
                    "```bash\ndocker build -t {} .\ndocker run --env-file .env {}",
                    self.package, self.package
                );
                if self.options.transport == TransportMode::Webhook {
                    out.push_str(" -p 8080:8080");
                }
                out.push_str("```\n\n");
            }
            out.push_str("## فایل‌های پروژه\n");
            let _ = writeln!(out, "- `{entry}` منطق ربات به‌صورت خوانا و بدون ماکرو");
            out.push_str("- `src/main.rs` آداپتور teloxide، بارگذاری `.env` و لاگ\n");
            out.push_str("- `tests/bot.rs` تست‌های رفتاری با تلگرام فرضی\n");
            out.push_str("- `.env.example` نمونه بدون سکرت\n");
            out.push_str("- `run.sh` و `run.bat`\n");
            if self.options.docker {
                out.push_str("- `Dockerfile` و `.dockerignore`\n");
            }
            out.push_str("\nتوکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.\n");
        } else {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("Generated by **BotForge Studio** for Rust and teloxide + Tokio.\n\n");
            out.push_str("## Quick start\n");
            out.push_str("1. Copy `.env.example` to `.env` and set `TELEGRAM_BOT_TOKEN` to your bot token from @BotFather.\n");
            out.push_str("2. If Rust is not installed, get it from [rustup.rs](https://rustup.rs). On Windows run `rustup-init.exe` and accept the default, then open a new PowerShell or Command Prompt window.\n");
            out.push_str(
                "3. Build and run:\n\n```bash\ncargo build --release\ncargo run --release\n```\n\n",
            );
            out.push_str("- Linux/macOS: `./run.sh`\n- Windows (PowerShell or CMD): `run.bat` or `cargo run --release`\n\n");
            if self.options.transport == TransportMode::Webhook {
                out.push_str("### Webhook mode\n");
                out.push_str("Set `WEBHOOK_BASE_URL` (a public HTTPS URL), `WEBHOOK_PATH`, `WEBHOOK_SECRET` and `PORT` in `.env`. The bot listens on `PORT` (default 8080) and registers the webhook with Telegram.\n\n");
            }
            out.push_str("## Run the tests (no token needed)\n");
            out.push_str("```bash\ncargo test\n```\n");
            out.push_str("The tests use a fake Telegram transport and never contact Telegram.\n\n");
            if self.options.docker {
                out.push_str("## Docker\n");
                let _ = writeln!(
                    out,
                    "```bash\ndocker build -t {} .\ndocker run --env-file .env {}",
                    self.package, self.package
                );
                if self.options.transport == TransportMode::Webhook {
                    out.push_str(" -p 8080:8080");
                }
                out.push_str("```\n\n");
            }
            out.push_str("## Project files\n");
            let _ = writeln!(out, "- `{entry}` readable bot logic without macro soup");
            out.push_str("- `src/main.rs` teloxide adapter, `.env` loader and logging\n");
            out.push_str("- `tests/bot.rs` behavior tests with a fake Telegram transport\n");
            out.push_str("- `.env.example` placeholder settings with no secrets\n");
            out.push_str("- `run.sh` and `run.bat`\n");
            if self.options.docker {
                out.push_str("- `Dockerfile` and `.dockerignore`\n");
            }
            out.push_str(
                "\nSecrets stay only in your own `.env` and are never written into the project.\n",
            );
        }
        out
    }
}

fn export_project(ir: &ProjectIr, options: &ExportOptions) -> Result<Vec<ExportFile>, ExportError> {
    let report = validate_project(ir);
    if !report.valid {
        return Err(ExportError::InvalidIr(report));
    }
    for block in &ir.blocks {
        if !supports_block(&block.block_type) {
            return Err(ExportError::InvalidOptions(format!(
                "unsupported-block:{}",
                block.block_type
            )));
        }
    }

    let generator = Generator::new(ir, options);
    let mut files: BTreeMap<String, String> = BTreeMap::new();
    let reexports = "pub use logic::Logic;\npub use runtime::{\n    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,\n};\n";

    match options.output_mode {
        OutputMode::SingleFile => {
            let mut lib = String::new();
            let _ = writeln!(
                lib,
                "{}",
                generator.comment(
                    "Generated by BotForge Studio. The bot logic lives in this single file.",
                    "تولیدشده با استودیو BotForge. منطق ربات در همین یک فایل است."
                )
            );
            lib.push('\n');
            lib.push_str(&generator.runtime_code());
            lib.push('\n');
            lib.push_str(&generator.logic_code(None));
            files.insert("src/lib.rs".to_string(), lib);
        }
        OutputMode::MultiFile => match options.structure {
            FolderStructure::Package => {
                let package = &generator.package;
                let mut root = String::new();
                let _ = writeln!(
                    root,
                    "{}",
                    generator.comment("Package entry point.", "نقطه ورود پکیج.")
                );
                let _ = writeln!(root, "pub mod {package};\n");
                let _ = writeln!(root, "pub use {package}::logic::Logic;");
                let _ = writeln!(
                    root,
                    "pub use {package}::runtime::{{\n    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,\n}};"
                );
                files.insert("src/lib.rs".to_string(), root);
                files.insert(
                    format!("src/{package}/mod.rs"),
                    format!(
                        "{}pub mod logic;\npub mod runtime;\n",
                        generator.comment("Generated package modules.", "ماژول‌های پکیج تولیدشده.")
                            + "\n"
                    ),
                );
                files.insert(
                    format!("src/{package}/runtime.rs"),
                    generator.runtime_code(),
                );
                files.insert(
                    format!("src/{package}/logic.rs"),
                    generator.logic_code(Some(&format!("crate::{package}::runtime"))),
                );
            }
            FolderStructure::Flat => {
                let mut root = String::new();
                let _ = writeln!(
                    root,
                    "{}",
                    generator.comment("Library entry point.", "نقطه ورود کتابخانه.")
                );
                root.push_str("pub mod logic;\npub mod runtime;\n\n");
                root.push_str(reexports);
                files.insert("src/lib.rs".to_string(), root);
                files.insert("src/runtime.rs".to_string(), generator.runtime_code());
                files.insert(
                    "src/logic.rs".to_string(),
                    generator.logic_code(Some("crate::runtime")),
                );
            }
        },
    }

    files.insert("src/main.rs".to_string(), generator.main_code());
    files.insert("tests/bot.rs".to_string(), generator.test_code());
    files.insert("Cargo.toml".to_string(), generator.cargo_toml());
    files.insert(".env.example".to_string(), generator.env_example());
    files.insert(".gitignore".to_string(), generator.gitignore());
    files.insert("run.sh".to_string(), generator.run_sh());
    files.insert("run.bat".to_string(), generator.run_bat());
    if options.docker {
        files.insert("Dockerfile".to_string(), generator.dockerfile());
        files.insert(".dockerignore".to_string(), generator.dockerignore());
    }
    match options.readme_language {
        ReadmeLanguage::En => {
            files.insert("README.md".to_string(), generator.readme(false));
        }
        ReadmeLanguage::Fa => {
            files.insert("README.md".to_string(), generator.readme(true));
        }
        ReadmeLanguage::Both => {
            files.insert("README.md".to_string(), generator.readme(false));
            files.insert("README.fa.md".to_string(), generator.readme(true));
        }
    }

    Ok(files
        .into_iter()
        .map(|(path, content)| ExportFile { path, content })
        .collect())
}

pub fn generate(ir: &ProjectIr, options: &ExportOptions) -> Result<Vec<ExportFile>, ExportError> {
    if ir.ir_version != IR_VERSION {
        return Err(ExportError::InvalidIr(validate_project(ir)));
    }
    export_project(ir, options)
}

pub fn generate_json(ir_json: &str, options_json: &str) -> String {
    generate_response(ir_json, options_json, generate)
}

pub fn contract_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg(test)]
mod tests {
    use super::*;
    use botforge_ir::ALL_BLOCK_TYPES;

    #[test]
    fn exposes_package_version() {
        assert_eq!(contract_version(), "0.1.0");
    }

    #[test]
    fn supports_every_catalog_block_type() {
        for block_type in ALL_BLOCK_TYPES {
            assert!(supports_block(block_type), "missing {block_type}");
        }
    }
}
