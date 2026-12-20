use std::collections::{BTreeMap, HashMap, HashSet};
use std::fmt::Write as _;

use botforge_ir::{
    block_spec, validate_project, Diagnostic, IrBlock, ProjectIr, SocketType, IR_VERSION,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;

pub const AIOGRAM_VERSION: &str = "3.34.0";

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
    InvalidIrJson(String),
    InvalidOptions(String),
}

struct Generator<'a> {
    ir: &'a ProjectIr,
    options: &'a ExportOptions,
    by_id: HashMap<&'a str, &'a IrBlock>,
    names: HashMap<&'a str, String>,
    reachable: HashSet<&'a str>,
    events: Vec<&'a IrBlock>,
    package: String,
    slug: String,
}

fn py_string(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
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

fn format_number(value: f64) -> String {
    if !value.is_finite() {
        return "0".to_string();
    }
    if value.fract() == 0.0 && value.abs() < 1_000_000_000_000_000.0 {
        format!("{}", value as i64)
    } else {
        let mut text = format!("{value}");
        if !text.contains('.') && !text.contains('e') {
            text.push_str(".0");
        }
        text
    }
}

fn py_type(socket: SocketType) -> &'static str {
    match socket {
        SocketType::Text => "str",
        SocketType::Number => "int | float",
        SocketType::Boolean => "bool",
        SocketType::User => "User",
        SocketType::Message => "IncomingMessage",
        SocketType::List => "list[str]",
        SocketType::Table => "TableRow",
    }
}

fn default_for(socket: SocketType) -> &'static str {
    match socket {
        SocketType::Text => "\"\"",
        SocketType::Number => "0",
        SocketType::Boolean => "False",
        SocketType::User => "None",
        SocketType::Message => "None",
        SocketType::List => "[]",
        SocketType::Table => "None",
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
        format!("{prefix}bot")
    } else {
        result
    }
}

fn is_python_keyword(value: &str) -> bool {
    matches!(
        value,
        "False"
            | "None"
            | "True"
            | "and"
            | "as"
            | "assert"
            | "async"
            | "await"
            | "break"
            | "class"
            | "continue"
            | "def"
            | "del"
            | "elif"
            | "else"
            | "except"
            | "finally"
            | "for"
            | "from"
            | "global"
            | "if"
            | "import"
            | "in"
            | "is"
            | "lambda"
            | "nonlocal"
            | "not"
            | "or"
            | "pass"
            | "raise"
            | "return"
            | "try"
            | "while"
            | "with"
            | "yield"
    )
}

fn python_module_name(name: &str) -> String {
    let mut slug = sanitize_identifier(name, "");
    if slug.starts_with(|character: char| character.is_ascii_digit()) {
        slug = format!("bot_{slug}");
    }
    if is_python_keyword(&slug) {
        slug = format!("{slug}_bot");
    }
    slug
}

impl<'a> Generator<'a> {
    fn new(ir: &'a ProjectIr, options: &'a ExportOptions) -> Self {
        let by_id: HashMap<&str, &IrBlock> = ir
            .blocks
            .iter()
            .map(|block| (block.id.as_str(), block))
            .collect();

        let mut used_names: HashSet<String> = HashSet::new();
        let mut names = HashMap::new();
        for block in &ir.blocks {
            let base = sanitize_identifier(&block.id, "b_");
            let mut candidate = base.clone();
            let mut counter = 2;
            while !used_names.insert(candidate.clone()) {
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

        let slug = python_module_name(&ir.name);
        let package = python_module_name(&ir.name);
        Self {
            ir,
            options,
            by_id,
            names,
            reachable,
            events,
            package,
            slug,
        }
    }

    fn comment(&self, english: &str, persian: &str) -> String {
        match self.options.comments_language {
            CommentsLanguage::En => format!("# {english}"),
            CommentsLanguage::Fa => format!("# {persian}"),
        }
    }

    fn runtime_text(&self, english: &str, persian: &str) -> String {
        match self.options.comments_language {
            CommentsLanguage::En => english.to_string(),
            CommentsLanguage::Fa => persian.to_string(),
        }
    }

    fn name(&self, id: &str) -> &str {
        self.names
            .get(id)
            .map(String::as_str)
            .unwrap_or("b_missing")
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

    fn value_call(&self, block: &IrBlock, input: &str) -> Option<String> {
        self.input_target(block, input)
            .map(|target| format!("self._value_{}()", self.name(&target.id)))
    }

    fn value_call_or(&self, block: &IrBlock, input: &str, socket: SocketType) -> String {
        self.value_call(block, input)
            .unwrap_or_else(|| default_for(socket).to_string())
    }

    fn tail(&self, block: &IrBlock, out: &mut String, indent: &str) {
        if let Some(next_id) = &block.next {
            if self.reachable.contains(next_id.as_str())
                && self.by_id.contains_key(next_id.as_str())
            {
                let _ = writeln!(
                    out,
                    "{indent}await self._run_{}(transport)",
                    self.name(next_id)
                );
            }
        }
    }

    fn runtime_code(&self) -> String {
        let mut out = String::new();
        out.push_str("from __future__ import annotations\n\n");
        out.push_str("from dataclasses import dataclass\n");
        out.push_str("from typing import Protocol, Sequence\n\n\n");
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Small data types shared by the generated bot logic.",
                "تایپ‌های داده کوچک مشترک برای منطق ربات تولیدشده."
            )
        );
        out.push_str("@dataclass\nclass User:\n    id: int\n    name: str\n    username: str = \"\"\n    is_admin: bool = False\n\n\n");
        out.push_str("@dataclass\nclass Button:\n    text: str\n    payload: str\n\n\n");
        out.push_str("@dataclass\nclass TableRow:\n    key: str\n    value: str\n\n\n");
        out.push_str("@dataclass\nclass IncomingMessage:\n    id: str\n    text: str\n    sender: User\n\n\n");
        out.push_str(
            "class Transport(Protocol):\n    async def send_message(\n        self,\n        text: str,\n        buttons: Sequence[Button] | None = None,\n        reply_to: str | None = None,\n    ) -> None: ...\n",
        );
        out
    }

    fn logic_code(&self, runtime_import: Option<&str>) -> String {
        let mut out = String::new();
        if let Some(import) = runtime_import {
            let _ = writeln!(out, "{import}\n");
        }
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Bot logic generated from BotForge Studio IR. Edit it freely.",
                "منطق ربات تولیدشده از IR استودیو BotForge. آزادانه ویرایشش کن."
            )
        );
        out.push_str("class Logic:\n");
        out.push_str("    def __init__(self) -> None:\n");
        out.push_str("        self.variables: dict[str, int | float] = {}\n");
        out.push_str("        self.tables: dict[str, str] = {}\n");
        out.push_str("        self._current_user = User(id=0, name=\"\")\n");
        out.push_str("        self._incoming = IncomingMessage(id=\"\", text=\"\", sender=self._current_user)\n");
        out.push_str("        self._message_counter = 0\n\n");
        out.push_str("    async def handle_message(\n        self,\n        text: str,\n        user: User,\n        transport: Transport,\n        *,\n        is_button: bool = False,\n    ) -> None:\n");
        out.push_str("        self._message_counter += 1\n");
        out.push_str("        self._current_user = user\n");
        out.push_str("        self._incoming = IncomingMessage(\n            id=f\"msg-{self._message_counter}\",\n            text=text,\n            sender=user,\n        )\n");
        out.push_str("        stripped = text.strip()\n");
        out.push_str("        command = stripped.split()[0] if stripped else \"\"\n");

        if self.events.is_empty() {
            let _ = writeln!(
                out,
                "        {}",
                self.comment(
                    "No event blocks in this project yet.",
                    "هنوز هیچ بلوک رویدادی در این پروژه نیست."
                )
            );
            out.push_str("        return\n");
        }

        for event in &self.events {
            let next_call = event.next.as_deref().and_then(|next_id| {
                if self.reachable.contains(next_id) && self.by_id.contains_key(next_id) {
                    Some(format!("self._run_{}", self.name(next_id)))
                } else {
                    None
                }
            });
            match event.block_type.as_str() {
                "event_command" => {
                    let command = field_str(event, "command");
                    let _ = writeln!(
                        out,
                        "        if (not is_button) and command == {}:",
                        py_string(command)
                    );
                }
                "event_message" => {
                    out.push_str("        if not is_button:\n");
                }
                "event_button" => {
                    let payload = field_str(event, "payload").trim().to_lowercase();
                    let _ = writeln!(
                        out,
                        "        if is_button and text.strip().casefold() == {}.casefold():",
                        py_string(&payload)
                    );
                }
                _ => {
                    out.push_str("        if False:\n");
                }
            }
            if let Some(call) = next_call {
                let _ = writeln!(out, "            await {call}(transport)");
            } else {
                out.push_str("            pass\n");
            }
        }
        out.push('\n');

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

        out
    }

    fn write_value_method(&self, block: &IrBlock, output: SocketType, out: &mut String) {
        let _ = writeln!(
            out,
            "    def _value_{}(self) -> {}:",
            self.name(&block.id),
            py_type(output)
        );
        match block.block_type.as_str() {
            "received_message" => {
                out.push_str("        return self._incoming\n\n");
            }
            "message_text" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let _ = writeln!(out, "        message = {message}");
                out.push_str("        return message.text if message is not None else \"\"\n\n");
            }
            "text_literal" => {
                let _ = writeln!(
                    out,
                    "        return {}",
                    py_string(field_str(block, "value"))
                );
                out.push('\n');
            }
            "number_literal" => {
                let _ = writeln!(
                    out,
                    "        return {}",
                    format_number(field_number(block, "value"))
                );
                out.push('\n');
            }
            "boolean_literal" => {
                let value = if field_str(block, "value") == "true" {
                    "True"
                } else {
                    "False"
                };
                let _ = writeln!(out, "        return {value}");
                out.push('\n');
            }
            "text_join" => {
                let first = self.value_call_or(block, "a", SocketType::Text);
                let second = self.value_call_or(block, "b", SocketType::Text);
                let _ = writeln!(out, "        return str({first}) + str({second})");
                out.push('\n');
            }
            "math_add" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let _ = writeln!(out, "        return ({first}) + ({second})");
                out.push('\n');
            }
            "logic_compare_number" => {
                let first = self.value_call_or(block, "a", SocketType::Number);
                let second = self.value_call_or(block, "b", SocketType::Number);
                let operator = match field_str(block, "operator") {
                    ">" => ">",
                    "<" => "<",
                    _ => "==",
                };
                let _ = writeln!(out, "        return ({first}) {operator} ({second})");
                out.push('\n');
            }
            "logic_not" => {
                let value = self.value_call_or(block, "value", SocketType::Boolean);
                let _ = writeln!(out, "        return not ({value})");
                out.push('\n');
            }
            "number_get" => {
                let _ = writeln!(
                    out,
                    "        return self.variables.get({}, 0)",
                    py_string(field_str(block, "name"))
                );
                out.push('\n');
            }
            "list_create" => {
                let first = self.value_call_or(block, "first", SocketType::Text);
                let second = self.value_call_or(block, "second", SocketType::Text);
                let _ = writeln!(out, "        return [{first}, {second}]");
                out.push('\n');
            }
            "list_length" => {
                let list = self.value_call_or(block, "list", SocketType::List);
                let _ = writeln!(out, "        return len({list})");
                out.push('\n');
            }
            "user_sender" => {
                out.push_str("        return self._current_user\n\n");
            }
            "user_name" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        user = {user}");
                out.push_str("        return user.name if user is not None else \"\"\n\n");
            }
            "user_is_admin" => {
                let user = self.value_call_or(block, "user", SocketType::User);
                let _ = writeln!(out, "        user = {user}");
                out.push_str("        return bool(user is not None and user.is_admin)\n\n");
            }
            "table_row" => {
                let key = self.value_call_or(block, "key", SocketType::Text);
                let value = self.value_call_or(block, "value", SocketType::Text);
                let _ = writeln!(out, "        return TableRow(key={key}, value={value})");
                out.push('\n');
            }
            _ => {
                out.push_str("        raise NotImplementedError\n\n");
            }
        }
    }

    fn write_run_method(&self, block: &IrBlock, out: &mut String) {
        let _ = writeln!(
            out,
            "    async def _run_{}(self, transport: Transport) -> None:",
            self.name(&block.id)
        );
        match block.block_type.as_str() {
            "send_message" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        await transport.send_message({text})");
                self.tail(block, out, "        ");
            }
            "send_buttons" => {
                let text = self.value_call_or(block, "text", SocketType::Text);
                out.push_str("        buttons = [\n");
                for field in ["button1", "button2"] {
                    let label = field_str(block, field).trim();
                    if !label.is_empty() {
                        let escaped = py_string(label);
                        let _ = writeln!(
                            out,
                            "            Button(text={escaped}, payload={escaped}),"
                        );
                    }
                }
                out.push_str("        ]\n");
                let _ = writeln!(
                    out,
                    "        await transport.send_message({text}, buttons=buttons)"
                );
                self.tail(block, out, "        ");
            }
            "reply_to_message" => {
                let message = self.value_call_or(block, "message", SocketType::Message);
                let text = self.value_call_or(block, "text", SocketType::Text);
                let _ = writeln!(out, "        message = {message}");
                out.push_str("        reply_id = message.id if message is not None else None\n");
                let _ = writeln!(
                    out,
                    "        await transport.send_message({text}, reply_to=reply_id)"
                );
                self.tail(block, out, "        ");
            }
            "logic_if" => {
                let condition = self.value_call_or(block, "condition", SocketType::Boolean);
                let _ = writeln!(out, "        if {condition}:");
                if let Some(body_id) = block.statements.get("do") {
                    if self.reachable.contains(body_id.as_str())
                        && self.by_id.contains_key(body_id.as_str())
                    {
                        let _ = writeln!(
                            out,
                            "            await self._run_{}(transport)",
                            self.name(body_id)
                        );
                    } else {
                        out.push_str("            pass\n");
                    }
                } else {
                    out.push_str("            pass\n");
                }
                self.tail(block, out, "        ");
            }
            "number_set" => {
                let value = self.value_call_or(block, "value", SocketType::Number);
                let _ = writeln!(
                    out,
                    "        self.variables[{}] = {value}",
                    py_string(field_str(block, "name"))
                );
                self.tail(block, out, "        ");
            }
            "table_save" => {
                let row = self.value_call_or(block, "row", SocketType::Table);
                let _ = writeln!(out, "        row = {row}");
                out.push_str(
                    "        if row is not None:\n            self.tables[row.key] = row.value\n",
                );
                self.tail(block, out, "        ");
            }
            _ => {
                self.tail(block, out, "        ");
                if block.next.is_none() {
                    out.push_str("        pass\n");
                }
            }
        }
        out.push('\n');
    }

    fn adapter_code(&self) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "aiogram 3 adapter: polling or webhook, retries and rate guidance.",
                "آداپتور aiogram 3: پولینگ یا وب‌هوک، تلاش دوباره و رعایت محدودیت سرعت."
            )
        );
        out.push_str("def _load_env_file(path: str = \".env\") -> None:\n");
        out.push_str("    if not os.path.exists(path):\n        return\n");
        out.push_str("    with open(path, \"r\", encoding=\"utf-8\") as handle:\n");
        out.push_str("        for raw_line in handle:\n");
        out.push_str("            line = raw_line.strip()\n");
        out.push_str("            if not line or line.startswith(\"#\") or \"=\" not in line:\n                continue\n");
        out.push_str("            key, value = line.split(\"=\", 1)\n");
        out.push_str("            os.environ.setdefault(key.strip(), value.strip().strip('\"').strip(\"'\"))\n\n\n");
        out.push_str("def build_aiogram_app(token: str):\n");
        out.push_str("    from aiogram import Bot, Dispatcher\n");
        out.push_str("    from aiogram.exceptions import TelegramAPIError, TelegramRetryAfter\n");
        out.push_str("    from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message as TelegramMessage\n\n");
        out.push_str("    bot = Bot(token=token)\n");
        out.push_str("    dispatcher = Dispatcher()\n");
        out.push_str("    logic = Logic()\n");
        out.push_str("    min_interval = float(os.environ.get(\"BOTFORGE_MIN_SEND_INTERVAL\", \"0.05\"))\n\n");
        out.push_str("    class AiogramTransport:\n");
        out.push_str("        def __init__(self, chat_id: int) -> None:\n");
        out.push_str("            self.chat_id = chat_id\n");
        out.push_str("            self._lock = asyncio.Lock()\n");
        out.push_str("            self._last_sent = 0.0\n\n");
        out.push_str("        async def send_message(self, text, buttons=None, reply_to=None):\n");
        out.push_str("            markup = None\n");
        out.push_str("            if buttons:\n");
        out.push_str("                markup = InlineKeyboardMarkup(\n");
        out.push_str("                    inline_keyboard=[[InlineKeyboardButton(text=button.text, callback_data=button.payload) for button in buttons]]\n");
        out.push_str("                )\n");
        out.push_str("            loop = asyncio.get_running_loop()\n");
        out.push_str("            async with self._lock:\n");
        out.push_str("                for _attempt in range(3):\n");
        out.push_str(
            "                    delay = min_interval - (loop.time() - self._last_sent)\n",
        );
        out.push_str("                    if delay > 0:\n                        await asyncio.sleep(delay)\n");
        out.push_str("                    try:\n");
        out.push_str("                        await bot.send_message(self.chat_id, text, reply_markup=markup)\n");
        out.push_str("                        self._last_sent = loop.time()\n");
        out.push_str("                        return\n");
        out.push_str("                    except TelegramRetryAfter as error:\n");
        out.push_str(
            "                        await asyncio.sleep(min(float(error.retry_after), 30.0))\n",
        );
        out.push_str("                    except TelegramAPIError:\n");
        out.push_str(
            "                        logging.exception(\"Telegram could not send a message.\")\n",
        );
        out.push_str("                        return\n\n");
        out.push_str("    @dispatcher.message()\n");
        out.push_str("    async def handle_message(message: TelegramMessage) -> None:\n");
        out.push_str(
            "        if message.text is None or message.from_user is None:\n            return\n",
        );
        out.push_str("        user = User(\n            id=message.from_user.id,\n            name=message.from_user.full_name,\n            username=message.from_user.username or \"\",\n            is_admin=False,\n        )\n");
        out.push_str("        try:\n");
        out.push_str("            await logic.handle_message(message.text, user, AiogramTransport(message.chat.id))\n");
        out.push_str("        except Exception:\n");
        out.push_str("            logging.exception(\"The bot handler failed.\")\n\n");
        out.push_str("    @dispatcher.callback_query()\n");
        out.push_str("    async def handle_callback(callback: CallbackQuery) -> None:\n");
        out.push_str("        if callback.data is None or callback.from_user is None or callback.message is None:\n            return\n");
        out.push_str("        await callback.answer()\n");
        out.push_str("        user = User(\n            id=callback.from_user.id,\n            name=callback.from_user.full_name,\n            username=callback.from_user.username or \"\",\n            is_admin=False,\n        )\n");
        out.push_str("        try:\n");
        out.push_str("            await logic.handle_message(callback.data, user, AiogramTransport(callback.message.chat.id), is_button=True)\n");
        out.push_str("        except Exception:\n");
        out.push_str("            logging.exception(\"The bot handler failed.\")\n\n");
        out.push_str("    return bot, dispatcher\n\n\n");
        out.push_str("async def run_bot() -> None:\n");
        out.push_str("    _load_env_file()\n");
        out.push_str("    logging.basicConfig(level=os.environ.get(\"LOG_LEVEL\", \"INFO\"))\n");
        out.push_str("    token = os.environ.get(\"TELEGRAM_BOT_TOKEN\", \"\").strip()\n");
        out.push_str("    if not token or token == \"replace-me-with-your-bot-token\":\n");
        let missing_token = self.runtime_text(
            "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
            "توکن TELEGRAM_BOT_TOKEN پیدا نشد. فایل .env.example را به .env کپی کن و توکن رباتت را بگذار.",
        );
        let _ = writeln!(
            out,
            "        raise SystemExit({})",
            py_string(&missing_token)
        );
        out.push_str("    bot, dispatcher = build_aiogram_app(token)\n");
        match self.options.transport {
            TransportMode::Polling => {
                out.push_str("    await dispatcher.start_polling(bot)\n\n\n");
            }
            TransportMode::Webhook => {
                out.push_str("    from aiohttp import web\n");
                out.push_str("    from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application\n\n");
                out.push_str("    base_url = os.environ.get(\"WEBHOOK_BASE_URL\", \"\").strip()\n");
                out.push_str("    if not base_url or base_url == \"https://example.com\":\n");
                let missing_webhook = self.runtime_text(
                    "Missing WEBHOOK_BASE_URL. Set it in .env to run webhook mode.",
                    "آدرس WEBHOOK_BASE_URL پیدا نشد. برای اجرای حالت وب‌هوک آن را در .env بگذار.",
                );
                let _ = writeln!(
                    out,
                    "        raise SystemExit({})",
                    py_string(&missing_webhook)
                );
                out.push_str("    path = os.environ.get(\"WEBHOOK_PATH\", \"/telegram\").strip() or \"/telegram\"\n");
                out.push_str("    secret = os.environ.get(\"WEBHOOK_SECRET\", \"\").strip()\n");
                out.push_str("    app = web.Application()\n");
                out.push_str("    handler = SimpleRequestHandler(dispatcher=dispatcher, bot=bot, secret_token=secret or None)\n");
                out.push_str("    handler.register(app, path=path)\n");
                out.push_str("    setup_application(app, dispatcher, bot=bot)\n");
                out.push_str("    await bot.set_webhook(f\"{base_url.rstrip('/')}{path}\", secret_token=secret or None)\n");
                out.push_str("    runner = web.AppRunner(app)\n");
                out.push_str("    await runner.setup()\n");
                out.push_str("    site = web.TCPSite(runner, \"0.0.0.0\", int(os.environ.get(\"PORT\", \"8080\")))\n");
                out.push_str("    await site.start()\n");
                out.push_str("    await asyncio.Event().wait()\n\n\n");
            }
        }
        out
    }

    fn entry_guard(&self) -> String {
        "if __name__ == \"__main__\":\n    asyncio.run(run_bot())\n".to_string()
    }

    fn single_bot_code(&self) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Generated by BotForge Studio. This single-file bot needs no coding to run.",
                "تولیدشده با استودیو BotForge. این ربات تک‌فایلی برای اجرا به کدنویسی نیاز ندارد."
            )
        );
        out.push_str("from __future__ import annotations\n\n");
        out.push_str("import asyncio\nimport logging\nimport os\n");
        out.push_str(
            "from dataclasses import dataclass\nfrom typing import Protocol, Sequence\n\n\n",
        );
        out.push_str(&self.runtime_code_without_imports());
        out.push('\n');
        out.push_str(&self.logic_code(None));
        out.push('\n');
        out.push_str(&self.adapter_code());
        out.push_str(&self.entry_guard());
        out
    }

    fn runtime_code_without_imports(&self) -> String {
        let full = self.runtime_code();
        full.lines()
            .skip_while(|line| {
                *line == "from __future__ import annotations"
                    || *line == "from dataclasses import dataclass"
                    || *line == "from typing import Protocol, Sequence"
                    || line.trim().is_empty()
            })
            .collect::<Vec<_>>()
            .join("\n")
            + "\n"
    }

    fn test_code(&self, import_mode: TestImport) -> String {
        let mut out = String::new();
        let _ = writeln!(
            out,
            "{}",
            self.comment(
                "Behavior tests generated from the project IR. They use a fake Telegram transport.",
                "تست‌های رفتاری تولیدشده از IR پروژه. آن‌ها از ترابری فرضی تلگرام استفاده می‌کنند."
            )
        );
        out.push_str("import sys\nimport unittest\nfrom pathlib import Path\n\n");
        out.push_str("ROOT = Path(__file__).resolve().parents[1]\n");
        out.push_str("if str(ROOT) not in sys.path:\n    sys.path.insert(0, str(ROOT))\n\n");
        match import_mode {
            TestImport::SingleFile => {
                out.push_str("import bot as app\n");
            }
            TestImport::Package => {
                let _ = writeln!(out, "from {}.logic import Logic", self.package);
                let _ = writeln!(out, "from {}.runtime import User", self.package);
            }
            TestImport::Flat => {
                out.push_str("from logic import Logic\n");
                out.push_str("from runtime import User\n");
            }
        }
        out.push_str("\n\nclass FakeTelegramTransport:\n");
        out.push_str("    def __init__(self) -> None:\n        self.messages = []\n\n");
        out.push_str(
            "    async def send_message(self, text, buttons=None, reply_to=None) -> None:\n",
        );
        out.push_str("        self.messages.append(\n            {\n                \"text\": text,\n                \"buttons\": [button.text for button in (buttons or [])],\n                \"reply_to\": reply_to,\n            }\n        )\n\n\n");
        out.push_str("class BotLogicTests(unittest.IsolatedAsyncioTestCase):\n");
        let logic_expr = match import_mode {
            TestImport::SingleFile => "app.Logic()",
            TestImport::Package | TestImport::Flat => "Logic()",
        };
        let user_expr = match import_mode {
            TestImport::SingleFile => "app.User(id=1, name=\"Mina\", username=\"mina_test\")",
            TestImport::Package | TestImport::Flat => {
                "User(id=1, name=\"Mina\", username=\"mina_test\")"
            }
        };
        out.push_str("    def test_project_logic_starts(self) -> None:\n");
        let _ = writeln!(out, "        logic = {logic_expr}");
        out.push_str("        self.assertIsNotNone(logic)\n");

        for (index, event) in self.events.iter().enumerate() {
            let (input_text, is_button) = match event.block_type.as_str() {
                "event_command" => {
                    let command = field_str(event, "command");
                    (command.to_string(), false)
                }
                "event_message" => ("hello".to_string(), false),
                "event_button" => (field_str(event, "payload").to_string(), true),
                _ => ("hello".to_string(), false),
            };
            let (expected_literals, has_dynamic) = self.expected_messages(event);
            let _ = writeln!(
                out,
                "\n    async def test_event_{}_{}(self) -> None:",
                index + 1,
                sanitize_identifier(&event.id, "")
            );
            let _ = writeln!(out, "        logic = {logic_expr}");
            out.push_str("        transport = FakeTelegramTransport()\n");
            let call = if is_button {
                format!(
                    "await logic.handle_message({}, {user_expr}, transport, is_button=True)",
                    py_string(&input_text)
                )
            } else {
                format!(
                    "await logic.handle_message({}, {user_expr}, transport)",
                    py_string(&input_text)
                )
            };
            let _ = writeln!(out, "        {call}");
            if !has_dynamic {
                let expected = expected_literals
                    .iter()
                    .map(|text| py_string(text))
                    .collect::<Vec<_>>()
                    .join(", ");
                let _ = writeln!(
                    out,
                    "        self.assertEqual([message[\"text\"] for message in transport.messages], [{expected}])"
                );
            } else {
                out.push_str("        self.assertIsInstance(transport.messages, list)\n");
            }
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
                "send_message" => {
                    if let Some(text) = self.literal_text(block, "text") {
                        messages.push(text);
                    } else {
                        has_dynamic = true;
                    }
                }
                "send_buttons" => {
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

    fn run_sh(&self) -> String {
        match self.options.output_mode {
            OutputMode::SingleFile => "#!/usr/bin/env sh\nset -eu\npython bot.py\n".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => {
                    format!(
                        "#!/usr/bin/env sh\nset -eu\npython -m {}.main\n",
                        self.package
                    )
                }
                FolderStructure::Flat => "#!/usr/bin/env sh\nset -eu\npython main.py\n".to_string(),
            },
        }
    }

    fn run_bat(&self) -> String {
        match self.options.output_mode {
            OutputMode::SingleFile => "@echo off\r\npython bot.py\r\n".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => {
                    format!("@echo off\r\npython -m {}.main\r\n", self.package)
                }
                FolderStructure::Flat => "@echo off\r\npython main.py\r\n".to_string(),
            },
        }
    }

    fn dockerfile(&self) -> String {
        let mut out = String::new();
        out.push_str("FROM python:3.12-slim\n\n");
        out.push_str("WORKDIR /app\n");
        out.push_str("ENV PYTHONDONTWRITEBYTECODE=1 \\\n    PYTHONUNBUFFERED=1\n\n");
        out.push_str("COPY requirements.txt ./\n");
        out.push_str("RUN pip install --no-cache-dir -r requirements.txt\n\n");
        out.push_str("COPY . .\n\n");
        if self.options.transport == TransportMode::Webhook {
            out.push_str("EXPOSE 8080\n\n");
        }
        let command = match self.options.output_mode {
            OutputMode::SingleFile => "\"python\", \"bot.py\"".to_string(),
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => {
                    format!("\"python\", \"-m\", \"{}.main\"", self.package)
                }
                FolderStructure::Flat => "\"python\", \"main.py\"".to_string(),
            },
        };
        let _ = writeln!(out, "CMD [{command}]");
        out
    }

    fn dockerignore(&self) -> String {
        ".env\n.venv\n__pycache__/\n*.pyc\n.git\ntests/\n*.botforge\n".to_string()
    }

    fn main_files(&self, files: &mut BTreeMap<String, String>) {
        let test_import = match self.options.output_mode {
            OutputMode::SingleFile => TestImport::SingleFile,
            OutputMode::MultiFile => match self.options.structure {
                FolderStructure::Package => TestImport::Package,
                FolderStructure::Flat => TestImport::Flat,
            },
        };
        files.insert("tests/test_bot.py".to_string(), self.test_code(test_import));
        files.insert("tests/__init__.py".to_string(), String::new());
    }
}

#[derive(Clone, Copy)]
enum TestImport {
    SingleFile,
    Package,
    Flat,
}

impl Generator<'_> {
    fn readme(&self, persian: bool) -> String {
        let mut out = String::new();
        let name = &self.ir.name;
        if persian {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("تولیدشده با **BotForge Studio** برای Python 3 و aiogram 3.\n\n");
            out.push_str("## شروع سریع\n");
            out.push_str("۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را با توکن رباتت از @BotFather بگذار.\n");
            out.push_str("۲. وابستگی‌ها را نصب کن:\n\n```bash\npython -m venv .venv\n. .venv/bin/activate\n# Windows: .venv\\Scripts\\activate\npip install -r requirements.txt\n```\n\n");
            out.push_str("۳. ربات را اجرا کن:\n");
            match self.options.output_mode {
                OutputMode::SingleFile => {
                    out.push_str("- لینوکس/مک: `./run.sh` یا `python bot.py`\n- ویندوز: `run.bat` یا `python bot.py`\n\n");
                }
                OutputMode::MultiFile => match self.options.structure {
                    FolderStructure::Package => {
                        let _ =
                            writeln!(out, "- `python -m {}.main` (یا `./run.sh`)\n", self.package);
                    }
                    FolderStructure::Flat => {
                        out.push_str("- `python main.py` (یا `./run.sh`)\n");
                    }
                },
            }
            if self.options.transport == TransportMode::Webhook {
                out.push_str("\n### حالت وب‌هوک\n");
                out.push_str("در `.env` مقدارهای `WEBHOOK_BASE_URL` (آدرس HTTPS عمومی)، `WEBHOOK_PATH`، `WEBHOOK_SECRET` و `PORT` را تنظیم کن.\n");
                out.push_str("ربات روی پورت `PORT` (پیش‌فرض ۸۰۸۰) گوش می‌دهد و وب‌هوک را به تلگرام معرفی می‌کند.\n\n");
            }
            out.push_str("## اجرای تست‌ها (بدون توکن)\n");
            out.push_str("```bash\npython -m unittest discover -s tests -v\n```\n");
            out.push_str(
                "تست‌ها از ترابری فرضی تلگرام استفاده می‌کنند و هرگز به تلگرام وصل نمی‌شوند.\n\n",
            );
            if self.options.docker {
                out.push_str("## داکر\n");
                let _ = writeln!(
                    out,
                    "```bash\ndocker build -t {} .\ndocker run --env-file .env {}",
                    self.slug, self.slug
                );
                if self.options.transport == TransportMode::Webhook {
                    out.push_str(" -p 8080:8080");
                }
                out.push_str("```\n\n");
            }
            out.push_str("## فایل‌های پروژه\n");
            out.push_str("- `tests/` تست‌های رفتاری با تلگرام فرضی\n");
            out.push_str("- `.env.example` نمونه تنظیمات بدون سکرت\n");
            out.push_str("- `run.sh` و `run.bat` اسکریپت اجرا\n");
            if self.options.docker {
                out.push_str("- `Dockerfile` و `.dockerignore`\n");
            }
            out.push_str(
                "\nتوکن و کلید فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.\n",
            );
            out.push_str("برای تغییر رفتار ربات، بلوک‌ها را در BotForge Studio ویرایش کن و دوباره خروجی بگیر.\n");
        } else {
            let _ = writeln!(out, "# {name}\n");
            out.push_str("Generated by **BotForge Studio** for Python 3 and aiogram 3.\n\n");
            out.push_str("## Quick start\n");
            out.push_str("1. Copy `.env.example` to `.env` and set `TELEGRAM_BOT_TOKEN` to your bot token from @BotFather.\n");
            out.push_str("2. Install dependencies:\n\n```bash\npython -m venv .venv\n. .venv/bin/activate\n# Windows: .venv\\Scripts\\activate\npip install -r requirements.txt\n```\n\n");
            out.push_str("3. Run the bot:\n");
            match self.options.output_mode {
                OutputMode::SingleFile => {
                    out.push_str("- Linux/macOS: `./run.sh` or `python bot.py`\n- Windows: `run.bat` or `python bot.py`\n\n");
                }
                OutputMode::MultiFile => match self.options.structure {
                    FolderStructure::Package => {
                        let _ =
                            writeln!(out, "- `python -m {}.main` (or `./run.sh`)\n", self.package);
                    }
                    FolderStructure::Flat => {
                        out.push_str("- `python main.py` (or `./run.sh`)\n");
                    }
                },
            }
            if self.options.transport == TransportMode::Webhook {
                out.push_str("\n### Webhook mode\n");
                out.push_str("Set `WEBHOOK_BASE_URL` (a public HTTPS URL), `WEBHOOK_PATH`, `WEBHOOK_SECRET` and `PORT` in `.env`.\n");
                out.push_str("The bot listens on `PORT` (default 8080) and registers the webhook with Telegram.\n\n");
            }
            out.push_str("## Run the tests (no token needed)\n");
            out.push_str("```bash\npython -m unittest discover -s tests -v\n```\n");
            out.push_str("The tests use a fake Telegram transport and never contact Telegram.\n\n");
            if self.options.docker {
                out.push_str("## Docker\n");
                let _ = writeln!(
                    out,
                    "```bash\ndocker build -t {} .\ndocker run --env-file .env {}",
                    self.slug, self.slug
                );
                if self.options.transport == TransportMode::Webhook {
                    out.push_str(" -p 8080:8080");
                }
                out.push_str("```\n\n");
            }
            out.push_str("## Project files\n");
            out.push_str("- `tests/` behavior tests with a fake Telegram transport\n");
            out.push_str("- `.env.example` placeholder settings with no secrets\n");
            out.push_str("- `run.sh` and `run.bat` run scripts\n");
            if self.options.docker {
                out.push_str("- `Dockerfile` and `.dockerignore`\n");
            }
            out.push_str(
                "\nSecrets stay only in your own `.env` and are never written into the project.\n",
            );
            out.push_str(
                "To change the bot, edit its blocks in BotForge Studio and export again.\n",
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

    let generator = Generator::new(ir, options);
    let mut files: BTreeMap<String, String> = BTreeMap::new();

    match options.output_mode {
        OutputMode::SingleFile => {
            files.insert("bot.py".to_string(), generator.single_bot_code());
        }
        OutputMode::MultiFile => {
            match options.structure {
                FolderStructure::Package => {
                    let package = &generator.package;
                    files.insert(
                        format!("{package}/__init__.py"),
                        format!(
                            "# {} generated bot package by BotForge Studio.\n",
                            ir.name.replace(['\n', '\r'], " ")
                        ),
                    );
                    files.insert(format!("{package}/runtime.py"), generator.runtime_code());
                    files.insert(
                    format!("{package}/logic.py"),
                    generator.logic_code(Some(
                        "from .runtime import Button, IncomingMessage, TableRow, Transport, User",
                    )),
                );
                    let mut main = String::new();
                    main.push_str("from __future__ import annotations\n\n");
                    main.push_str("import asyncio\nimport logging\nimport os\n\n");
                    main.push_str("from .logic import Logic\n");
                    main.push_str("from .runtime import Button, IncomingMessage, TableRow, Transport, User\n\n");
                    main.push_str(&generator.adapter_code());
                    main.push_str(&generator.entry_guard());
                    files.insert(format!("{package}/main.py"), main);
                    files.insert(
                    format!("{package}/__main__.py"),
                    "from .main import run_bot\n\nif __name__ == \"__main__\":\n    import asyncio\n\n    asyncio.run(run_bot())\n".to_string(),
                );
                }
                FolderStructure::Flat => {
                    files.insert("runtime.py".to_string(), generator.runtime_code());
                    files.insert(
                    "logic.py".to_string(),
                    generator.logic_code(Some(
                        "from runtime import Button, IncomingMessage, TableRow, Transport, User",
                    )),
                );
                    let mut main = String::new();
                    main.push_str("from __future__ import annotations\n\n");
                    main.push_str("import asyncio\nimport logging\nimport os\n\n");
                    main.push_str("from logic import Logic\n");
                    main.push_str("from runtime import Button, IncomingMessage, TableRow, Transport, User\n\n");
                    main.push_str(&generator.adapter_code());
                    main.push_str(&generator.entry_guard());
                    files.insert("main.py".to_string(), main);
                }
            }
        }
    }

    files.insert(
        "requirements.txt".to_string(),
        format!("aiogram=={AIOGRAM_VERSION}\n"),
    );
    files.insert(".env.example".to_string(), generator.env_example());
    files.insert("run.sh".to_string(), generator.run_sh());
    files.insert("run.bat".to_string(), generator.run_bat());
    if options.docker {
        files.insert("Dockerfile".to_string(), generator.dockerfile());
        files.insert(".dockerignore".to_string(), generator.dockerignore());
    }
    generator.main_files(&mut files);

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
    let response = match botforge_ir::migrate_json(ir_json) {
        Ok(ir) => match serde_json::from_str::<ExportOptions>(options_json) {
            Ok(options) => match generate(&ir, &options) {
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
                Err(ExportError::InvalidIrJson(message)) => ExportResponse {
                    ok: false,
                    files: None,
                    error: Some(message),
                    diagnostics: None,
                },
                Err(ExportError::InvalidOptions(message)) => ExportResponse {
                    ok: false,
                    files: None,
                    error: Some(message),
                    diagnostics: None,
                },
            },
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

pub fn contract_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}
