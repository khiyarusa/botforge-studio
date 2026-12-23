use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;

pub const IR_VERSION: u32 = 5;

fn default_database_engine() -> String {
    "sqlite".to_string()
}

fn default_schema_version() -> u32 {
    1
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProjectDatabase {
    #[serde(default = "default_database_engine")]
    pub engine: String,
    #[serde(default = "default_schema_version")]
    pub schema_version: u32,
    #[serde(default)]
    pub tables: Vec<DatabaseTable>,
    #[serde(default)]
    pub relations: Vec<DatabaseRelation>,
    #[serde(default)]
    pub migrations: Vec<DatabaseMigration>,
    #[serde(default)]
    pub sample_data: BTreeMap<String, Vec<BTreeMap<String, String>>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseTable {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub columns: Vec<DatabaseColumn>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseColumn {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    #[serde(default)]
    pub primary_key: bool,
    #[serde(default)]
    pub unique: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub references: Option<ColumnReference>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ColumnReference {
    pub table: String,
    pub column: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseRelation {
    pub id: String,
    pub kind: String,
    pub from_table: String,
    pub to_table: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub junction_table: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseMigration {
    pub id: String,
    pub version: u32,
    pub created_at: String,
    pub description: String,
    #[serde(default)]
    pub ops: Vec<MigrationOp>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rollback: Option<Vec<MigrationOp>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rollback_safe: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum MigrationOp {
    CreateTable {
        table: DatabaseTable,
    },
    AddColumn {
        table_name: String,
        column: DatabaseColumn,
    },
    RenameColumn {
        table_name: String,
        from: String,
        to: String,
    },
    RenameTable {
        from: String,
        to: String,
    },
    DropColumn {
        table_name: String,
        column_name: String,
    },
    DropTable {
        table_name: String,
    },
}

fn default_true() -> bool {
    true
}

fn default_miniapp_id() -> String {
    "mini-game".to_string()
}

fn default_miniapp_title() -> String {
    "Coin dash".to_string()
}

fn default_miniapp_heading() -> String {
    "Tap the coins before time runs out!".to_string()
}

fn default_miniapp_accent() -> String {
    "#5b3fd6".to_string()
}

fn default_miniapp_duration() -> u32 {
    15
}

fn default_miniapp_points() -> u32 {
    1
}

fn default_miniapp_open_button() -> String {
    "Open mini app".to_string()
}

fn default_miniapp_submit_label() -> String {
    "Send my score".to_string()
}

fn default_miniapp_leaderboard() -> u32 {
    5
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectMiniApp {
    #[serde(default = "default_miniapp_id")]
    pub id: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default = "default_miniapp_title")]
    pub title: String,
    #[serde(default = "default_miniapp_heading")]
    pub heading: String,
    #[serde(default = "default_miniapp_accent")]
    pub accent_color: String,
    #[serde(default = "default_miniapp_duration")]
    pub duration_seconds: u32,
    #[serde(default = "default_miniapp_points")]
    pub points_per_tap: u32,
    #[serde(default = "default_miniapp_open_button")]
    pub open_button: String,
    #[serde(default = "default_miniapp_submit_label")]
    pub submit_label: String,
    #[serde(default = "default_miniapp_leaderboard")]
    pub leaderboard_size: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectIr {
    pub ir_version: u32,
    pub project_id: String,
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub database: Option<ProjectDatabase>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mini_app: Option<ProjectMiniApp>,
    pub blocks: Vec<IrBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct IrBlock {
    pub id: String,
    #[serde(rename = "type")]
    pub block_type: String,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub fields: BTreeMap<String, Value>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub inputs: BTreeMap<String, String>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub statements: BTreeMap<String, String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub next: Option<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    Error,
    Warning,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Diagnostic {
    pub code: String,
    pub severity: Severity,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub block_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub input: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub field: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expected: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub found: Option<String>,
}

impl Diagnostic {
    pub fn error(code: &str) -> Self {
        Self {
            code: code.to_string(),
            severity: Severity::Error,
            block_id: None,
            input: None,
            field: None,
            expected: None,
            found: None,
        }
    }

    pub fn warning(code: &str) -> Self {
        Self {
            severity: Severity::Warning,
            ..Self::error(code)
        }
    }

    pub fn block_id(mut self, id: &str) -> Self {
        self.block_id = Some(id.to_string());
        self
    }

    pub fn input(mut self, input: &str) -> Self {
        self.input = Some(input.to_string());
        self
    }

    pub fn field(mut self, field: &str) -> Self {
        self.field = Some(field.to_string());
        self
    }

    pub fn expected(mut self, expected: impl Into<String>) -> Self {
        self.expected = Some(expected.into());
        self
    }

    pub fn found(mut self, found: impl Into<String>) -> Self {
        self.found = Some(found.into());
        self
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ValidationReport {
    pub valid: bool,
    pub diagnostics: Vec<Diagnostic>,
}

impl ValidationReport {
    pub fn new(diagnostics: Vec<Diagnostic>) -> Self {
        let valid = !diagnostics
            .iter()
            .any(|diagnostic| diagnostic.severity == Severity::Error);
        Self { valid, diagnostics }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SocketType {
    Text,
    Number,
    Boolean,
    User,
    Message,
    List,
    Table,
}

impl SocketType {
    pub fn as_str(self) -> &'static str {
        match self {
            SocketType::Text => "text",
            SocketType::Number => "number",
            SocketType::Boolean => "boolean",
            SocketType::User => "user",
            SocketType::Message => "message",
            SocketType::List => "list",
            SocketType::Table => "table",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum FieldKind {
    Text { max_len: usize },
    Number { min: f64, max: f64 },
    Dropdown(&'static [&'static str]),
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct FieldSpec {
    pub name: &'static str,
    pub kind: FieldKind,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct BlockSpec {
    pub type_name: &'static str,
    pub output: Option<SocketType>,
    pub previous_statement: bool,
    pub next_statement: bool,
    pub inputs: &'static [(&'static str, SocketType)],
    pub statements: &'static [&'static str],
    pub fields: &'static [FieldSpec],
    pub is_event: bool,
}

pub const ALL_BLOCK_TYPES: &[&str] = &[
    "ai_chat",
    "ai_classify",
    "ai_rag_answer",
    "ai_moderate",
    "ai_intent",
    "memory_save",
    "memory_recall",
    "ai_summarize",
    "ai_translate",
    "analytics_count",
    "analytics_dau",
    "analytics_error_rate",
    "analytics_funnel",
    "analytics_track",
    "api_error",
    "api_ok",
    "api_response",
    "api_status",
    "approve_post",
    "assert_condition",
    "ban_user",
    "boolean_literal",
    "broadcast_message",
    "content_stats",
    "db_clear",
    "db_count",
    "db_delete",
    "db_get",
    "db_rank",
    "db_set",
    "db_sort",
    "db_update",
    "dead_letter",
    "debounce",
    "delay_ms",
    "delete_message",
    "discord_embed",
    "discord_webhook",
    "edit_message",
    "event_button",
    "event_command",
    "event_file",
    "event_join",
    "event_message",
    "event_mini_app",
    "event_photo",
    "event_poll",
    "event_reaction",
    "event_schedule",
    "fallback_reply",
    "game_add_xp",
    "game_coins",
    "game_daily_reward",
    "game_level",
    "game_lives",
    "game_reward_once",
    "game_set_lives",
    "game_xp",
    "http_get",
    "http_post",
    "http_request_advanced",
    "json_get",
    "json_make",
    "list_create",
    "list_length",
    "logic_compare_number",
    "logic_if",
    "logic_not",
    "math_add",
    "message_text",
    "mini_app_score",
    "mute_user",
    "number_get",
    "number_literal",
    "number_set",
    "number_to_text",
    "per_user_lock",
    "pin_message",
    "queue_post",
    "rate_limit",
    "received_message",
    "regex_matches",
    "reply_to_message",
    "retry_backoff",
    "rss_fetch",
    "rss_latest",
    "scene_add_score",
    "scene_score",
    "scene_set_background",
    "schedule_job",
    "schedule_post",
    "schedule_reminder",
    "send_buttons",
    "send_channel_post",
    "send_email",
    "send_media",
    "send_message",
    "send_mini_app",
    "send_reply_keyboard",
    "set_role",
    "shop_buy",
    "shop_inventory_add",
    "shop_inventory_count",
    "shop_inventory_remove",
    "shop_payment_status",
    "shop_purchase_ok",
    "shop_receipt",
    "shop_sales_report",
    "shop_set_payment_status",
    "sprite_create",
    "sprite_move",
    "sprite_position",
    "sprite_touching",
    "subscribe_user",
    "table_row",
    "table_save",
    "text_contains",
    "text_equals",
    "text_join",
    "text_literal",
    "text_mask",
    "text_sanitize",
    "try_catch",
    "user_id",
    "user_is_admin",
    "user_name",
    "user_sender",
    "warn_user",
    "webapp_data_save",
];

const COMPARE_OPTIONS: &[&str] = &[">", "<", "="];
const BOOLEAN_OPTIONS: &[&str] = &["true", "false"];
const MEDIA_KIND_OPTIONS: &[&str] = &["photo", "video", "document"];
const SCHEDULE_OPTIONS: &[&str] = &["minute", "hour", "day"];
const ROLE_OPTIONS: &[&str] = &["member", "admin"];
const SORT_OPTIONS: &[&str] = &["asc", "desc"];
const PAYMENT_STATUS_OPTIONS: &[&str] = &["pending", "paid", "failed"];
const HTTP_METHOD_OPTIONS: &[&str] = &["GET", "POST", "PUT", "PATCH", "DELETE"];
const SPRITE_AXIS_OPTIONS: &[&str] = &["x", "y"];
const SANITIZE_OPTIONS: &[&str] = &["trim", "lower", "upper", "digits", "alnum", "strip_html"];
const MASK_OPTIONS: &[&str] = &["email", "phone", "card"];

pub fn block_spec(block_type: &str) -> Option<BlockSpec> {
    let spec = match block_type {
        "event_command" => BlockSpec {
            type_name: "event_command",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "command",
                kind: FieldKind::Text { max_len: 64 },
            }],
            is_event: true,
        },
        "event_message" => BlockSpec {
            type_name: "event_message",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: true,
        },
        "event_button" => BlockSpec {
            type_name: "event_button",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "payload",
                kind: FieldKind::Text { max_len: 64 },
            }],
            is_event: true,
        },
        "send_message" => BlockSpec {
            type_name: "send_message",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "send_buttons" => BlockSpec {
            type_name: "send_buttons",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "button1",
                    kind: FieldKind::Text { max_len: 40 },
                },
                FieldSpec {
                    name: "button2",
                    kind: FieldKind::Text { max_len: 40 },
                },
            ],
            is_event: false,
        },
        "reply_to_message" => BlockSpec {
            type_name: "reply_to_message",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("message", SocketType::Message), ("text", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "received_message" => BlockSpec {
            type_name: "received_message",
            output: Some(SocketType::Message),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "message_text" => BlockSpec {
            type_name: "message_text",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("message", SocketType::Message)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "logic_if" => BlockSpec {
            type_name: "logic_if",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("condition", SocketType::Boolean)],
            statements: &["do"],
            fields: &[],
            is_event: false,
        },
        "logic_compare_number" => BlockSpec {
            type_name: "logic_compare_number",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[("a", SocketType::Number), ("b", SocketType::Number)],
            statements: &[],
            fields: &[FieldSpec {
                name: "operator",
                kind: FieldKind::Dropdown(COMPARE_OPTIONS),
            }],
            is_event: false,
        },
        "logic_not" => BlockSpec {
            type_name: "logic_not",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[("value", SocketType::Boolean)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "boolean_literal" => BlockSpec {
            type_name: "boolean_literal",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "value",
                kind: FieldKind::Dropdown(BOOLEAN_OPTIONS),
            }],
            is_event: false,
        },
        "text_literal" => BlockSpec {
            type_name: "text_literal",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "value",
                kind: FieldKind::Text { max_len: 120 },
            }],
            is_event: false,
        },
        "number_literal" => BlockSpec {
            type_name: "number_literal",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "value",
                kind: FieldKind::Number {
                    min: -1_000_000.0,
                    max: 1_000_000.0,
                },
            }],
            is_event: false,
        },
        "text_join" => BlockSpec {
            type_name: "text_join",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("a", SocketType::Text), ("b", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "math_add" => BlockSpec {
            type_name: "math_add",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[("a", SocketType::Number), ("b", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "number_set" => BlockSpec {
            type_name: "number_set",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("value", SocketType::Number)],
            statements: &[],
            fields: &[FieldSpec {
                name: "name",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "number_get" => BlockSpec {
            type_name: "number_get",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "name",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "list_create" => BlockSpec {
            type_name: "list_create",
            output: Some(SocketType::List),
            previous_statement: false,
            next_statement: false,
            inputs: &[("first", SocketType::Text), ("second", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "list_length" => BlockSpec {
            type_name: "list_length",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[("list", SocketType::List)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "user_sender" => BlockSpec {
            type_name: "user_sender",
            output: Some(SocketType::User),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "user_name" => BlockSpec {
            type_name: "user_name",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("user", SocketType::User)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "user_is_admin" => BlockSpec {
            type_name: "user_is_admin",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[("user", SocketType::User)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "table_row" => BlockSpec {
            type_name: "table_row",
            output: Some(SocketType::Table),
            previous_statement: false,
            next_statement: false,
            inputs: &[("key", SocketType::Text), ("value", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "table_save" => BlockSpec {
            type_name: "table_save",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("row", SocketType::Table)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "event_photo" => BlockSpec {
            type_name: "event_photo",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: true,
        },
        "event_file" => BlockSpec {
            type_name: "event_file",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: true,
        },
        "event_join" => BlockSpec {
            type_name: "event_join",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: true,
        },
        "event_reaction" => BlockSpec {
            type_name: "event_reaction",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "emoji",
                kind: FieldKind::Text { max_len: 16 },
            }],
            is_event: true,
        },
        "event_poll" => BlockSpec {
            type_name: "event_poll",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: true,
        },
        "event_schedule" => BlockSpec {
            type_name: "event_schedule",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "every",
                kind: FieldKind::Dropdown(SCHEDULE_OPTIONS),
            }],
            is_event: true,
        },
        "send_media" => BlockSpec {
            type_name: "send_media",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("url", SocketType::Text), ("caption", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "kind",
                kind: FieldKind::Dropdown(MEDIA_KIND_OPTIONS),
            }],
            is_event: false,
        },
        "send_reply_keyboard" => BlockSpec {
            type_name: "send_reply_keyboard",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "button1",
                    kind: FieldKind::Text { max_len: 40 },
                },
                FieldSpec {
                    name: "button2",
                    kind: FieldKind::Text { max_len: 40 },
                },
                FieldSpec {
                    name: "button3",
                    kind: FieldKind::Text { max_len: 40 },
                },
            ],
            is_event: false,
        },
        "edit_message" => BlockSpec {
            type_name: "edit_message",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("message", SocketType::Message), ("text", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "delete_message" => BlockSpec {
            type_name: "delete_message",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("message", SocketType::Message)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "pin_message" => BlockSpec {
            type_name: "pin_message",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("message", SocketType::Message)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "send_channel_post" => BlockSpec {
            type_name: "send_channel_post",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("channel", SocketType::Text), ("text", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "subscribe_user" => BlockSpec {
            type_name: "subscribe_user",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "broadcast_message" => BlockSpec {
            type_name: "broadcast_message",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "queue_post" => BlockSpec {
            type_name: "queue_post",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("channel", SocketType::Text), ("text", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "approve_post" => BlockSpec {
            type_name: "approve_post",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("key", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "schedule_post" => BlockSpec {
            type_name: "schedule_post",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("channel", SocketType::Text), ("text", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "when",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "content_stats" => BlockSpec {
            type_name: "content_stats",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "warn_user" => BlockSpec {
            type_name: "warn_user",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("user", SocketType::User), ("reason", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "mute_user" => BlockSpec {
            type_name: "mute_user",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("user", SocketType::User), ("minutes", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "ban_user" => BlockSpec {
            type_name: "ban_user",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("user", SocketType::User), ("reason", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "set_role" => BlockSpec {
            type_name: "set_role",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("user", SocketType::User)],
            statements: &[],
            fields: &[FieldSpec {
                name: "role",
                kind: FieldKind::Dropdown(ROLE_OPTIONS),
            }],
            is_event: false,
        },
        "text_contains" => BlockSpec {
            type_name: "text_contains",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[("text", SocketType::Text), ("fragment", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "user_id" => BlockSpec {
            type_name: "user_id",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "db_set" => BlockSpec {
            type_name: "db_set",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[
                ("key", SocketType::Text),
                ("value", SocketType::Text),
                ("number", SocketType::Number),
            ],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "db_update" => BlockSpec {
            type_name: "db_update",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[
                ("key", SocketType::Text),
                ("value", SocketType::Text),
                ("number", SocketType::Number),
            ],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "db_get" => BlockSpec {
            type_name: "db_get",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("key", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "db_delete" => BlockSpec {
            type_name: "db_delete",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("key", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "db_clear" => BlockSpec {
            type_name: "db_clear",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "db_count" => BlockSpec {
            type_name: "db_count",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "db_sort" => BlockSpec {
            type_name: "db_sort",
            output: Some(SocketType::List),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "direction",
                kind: FieldKind::Dropdown(SORT_OPTIONS),
            }],
            is_event: false,
        },
        "db_rank" => BlockSpec {
            type_name: "db_rank",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[("key", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "text_equals" => BlockSpec {
            type_name: "text_equals",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[("a", SocketType::Text), ("b", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "number_to_text" => BlockSpec {
            type_name: "number_to_text",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("number", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "game_coins" => BlockSpec {
            type_name: "game_coins",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "game_xp" => BlockSpec {
            type_name: "game_xp",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "game_level" => BlockSpec {
            type_name: "game_level",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "game_lives" => BlockSpec {
            type_name: "game_lives",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "game_set_lives" => BlockSpec {
            type_name: "game_set_lives",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("lives", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "game_add_xp" => BlockSpec {
            type_name: "game_add_xp",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("amount", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "game_reward_once" => BlockSpec {
            type_name: "game_reward_once",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("amount", SocketType::Number)],
            statements: &[],
            fields: &[FieldSpec {
                name: "claim",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "game_daily_reward" => BlockSpec {
            type_name: "game_daily_reward",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("amount", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_buy" => BlockSpec {
            type_name: "shop_buy",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("price", SocketType::Number)],
            statements: &[],
            fields: &[FieldSpec {
                name: "item",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "shop_purchase_ok" => BlockSpec {
            type_name: "shop_purchase_ok",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_inventory_count" => BlockSpec {
            type_name: "shop_inventory_count",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[("item", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_inventory_add" => BlockSpec {
            type_name: "shop_inventory_add",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("item", SocketType::Text), ("quantity", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_inventory_remove" => BlockSpec {
            type_name: "shop_inventory_remove",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("item", SocketType::Text), ("quantity", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_sales_report" => BlockSpec {
            type_name: "shop_sales_report",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_receipt" => BlockSpec {
            type_name: "shop_receipt",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_payment_status" => BlockSpec {
            type_name: "shop_payment_status",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "shop_set_payment_status" => BlockSpec {
            type_name: "shop_set_payment_status",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "status",
                kind: FieldKind::Dropdown(PAYMENT_STATUS_OPTIONS),
            }],
            is_event: false,
        },
        "http_get" => BlockSpec {
            type_name: "http_get",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("url", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "http_post" => BlockSpec {
            type_name: "http_post",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("url", SocketType::Text), ("body", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "http_request_advanced" => BlockSpec {
            type_name: "http_request_advanced",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("url", SocketType::Text), ("body", SocketType::Text)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "method",
                    kind: FieldKind::Dropdown(HTTP_METHOD_OPTIONS),
                },
                FieldSpec {
                    name: "headers",
                    kind: FieldKind::Text { max_len: 500 },
                },
                FieldSpec {
                    name: "auth_env",
                    kind: FieldKind::Text { max_len: 64 },
                },
            ],
            is_event: false,
        },
        "api_response" => BlockSpec {
            type_name: "api_response",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "api_ok" => BlockSpec {
            type_name: "api_ok",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "api_status" => BlockSpec {
            type_name: "api_status",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "api_error" => BlockSpec {
            type_name: "api_error",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "ai_chat" => BlockSpec {
            type_name: "ai_chat",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("prompt", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "model",
                kind: FieldKind::Text { max_len: 80 },
            }],
            is_event: false,
        },
        "ai_summarize" => BlockSpec {
            type_name: "ai_summarize",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "model",
                    kind: FieldKind::Text { max_len: 80 },
                },
                FieldSpec {
                    name: "max_words",
                    kind: FieldKind::Number {
                        min: 1.0,
                        max: 1000.0,
                    },
                },
            ],
            is_event: false,
        },
        "ai_translate" => BlockSpec {
            type_name: "ai_translate",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "model",
                    kind: FieldKind::Text { max_len: 80 },
                },
                FieldSpec {
                    name: "language",
                    kind: FieldKind::Text { max_len: 40 },
                },
            ],
            is_event: false,
        },
        "ai_classify" => BlockSpec {
            type_name: "ai_classify",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "model",
                    kind: FieldKind::Text { max_len: 80 },
                },
                FieldSpec {
                    name: "labels",
                    kind: FieldKind::Text { max_len: 200 },
                },
            ],
            is_event: false,
        },
        "ai_rag_answer" => BlockSpec {
            type_name: "ai_rag_answer",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("question", SocketType::Text)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "model",
                    kind: FieldKind::Text { max_len: 80 },
                },
                FieldSpec {
                    name: "max_chunks",
                    kind: FieldKind::Number {
                        min: 1.0,
                        max: 10.0,
                    },
                },
            ],
            is_event: false,
        },
        "ai_moderate" => BlockSpec {
            type_name: "ai_moderate",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "blocked_words",
                kind: FieldKind::Text { max_len: 300 },
            }],
            is_event: false,
        },
        "ai_intent" => BlockSpec {
            type_name: "ai_intent",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "intents",
                kind: FieldKind::Text { max_len: 200 },
            }],
            is_event: false,
        },
        "memory_save" => BlockSpec {
            type_name: "memory_save",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("value", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "key",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "memory_recall" => BlockSpec {
            type_name: "memory_recall",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "key",
                    kind: FieldKind::Text { max_len: 40 },
                },
                FieldSpec {
                    name: "fallback",
                    kind: FieldKind::Text { max_len: 80 },
                },
            ],
            is_event: false,
        },
        "rss_fetch" => BlockSpec {
            type_name: "rss_fetch",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("url", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "rss_latest" => BlockSpec {
            type_name: "rss_latest",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "send_email" => BlockSpec {
            type_name: "send_email",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[
                ("to", SocketType::Text),
                ("subject", SocketType::Text),
                ("body", SocketType::Text),
            ],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "discord_webhook" => BlockSpec {
            type_name: "discord_webhook",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "webhook_env",
                kind: FieldKind::Text { max_len: 64 },
            }],
            is_event: false,
        },
        "discord_embed" => BlockSpec {
            type_name: "discord_embed",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[
                ("title", SocketType::Text),
                ("description", SocketType::Text),
            ],
            statements: &[],
            fields: &[FieldSpec {
                name: "webhook_env",
                kind: FieldKind::Text { max_len: 64 },
            }],
            is_event: false,
        },
        "json_get" => BlockSpec {
            type_name: "json_get",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("json", SocketType::Text), ("path", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "json_make" => BlockSpec {
            type_name: "json_make",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("key", SocketType::Text), ("value", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "scene_set_background" => BlockSpec {
            type_name: "scene_set_background",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "color",
                kind: FieldKind::Text { max_len: 24 },
            }],
            is_event: false,
        },
        "sprite_create" => BlockSpec {
            type_name: "sprite_create",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("x", SocketType::Number), ("y", SocketType::Number)],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "name",
                    kind: FieldKind::Text { max_len: 32 },
                },
                FieldSpec {
                    name: "width",
                    kind: FieldKind::Number {
                        min: 1.0,
                        max: 500.0,
                    },
                },
                FieldSpec {
                    name: "height",
                    kind: FieldKind::Number {
                        min: 1.0,
                        max: 500.0,
                    },
                },
            ],
            is_event: false,
        },
        "sprite_move" => BlockSpec {
            type_name: "sprite_move",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("dx", SocketType::Number), ("dy", SocketType::Number)],
            statements: &[],
            fields: &[FieldSpec {
                name: "name",
                kind: FieldKind::Text { max_len: 32 },
            }],
            is_event: false,
        },
        "sprite_touching" => BlockSpec {
            type_name: "sprite_touching",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "first",
                    kind: FieldKind::Text { max_len: 32 },
                },
                FieldSpec {
                    name: "second",
                    kind: FieldKind::Text { max_len: 32 },
                },
            ],
            is_event: false,
        },
        "sprite_position" => BlockSpec {
            type_name: "sprite_position",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[
                FieldSpec {
                    name: "name",
                    kind: FieldKind::Text { max_len: 32 },
                },
                FieldSpec {
                    name: "axis",
                    kind: FieldKind::Dropdown(SPRITE_AXIS_OPTIONS),
                },
            ],
            is_event: false,
        },
        "scene_add_score" => BlockSpec {
            type_name: "scene_add_score",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("points", SocketType::Number)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "scene_score" => BlockSpec {
            type_name: "scene_score",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "send_mini_app" => BlockSpec {
            type_name: "send_mini_app",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text), ("url", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "button",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "event_mini_app" => BlockSpec {
            type_name: "event_mini_app",
            output: None,
            previous_statement: false,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: true,
        },
        "mini_app_score" => BlockSpec {
            type_name: "mini_app_score",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "try_catch" => BlockSpec {
            type_name: "try_catch",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &["try", "catch"],
            fields: &[],
            is_event: false,
        },
        "retry_backoff" => BlockSpec {
            type_name: "retry_backoff",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &["do"],
            fields: &[
                FieldSpec {
                    name: "attempts",
                    kind: FieldKind::Number { min: 1.0, max: 5.0 },
                },
                FieldSpec {
                    name: "base_ms",
                    kind: FieldKind::Number {
                        min: 0.0,
                        max: 5000.0,
                    },
                },
            ],
            is_event: false,
        },
        "fallback_reply" => BlockSpec {
            type_name: "fallback_reply",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "dead_letter" => BlockSpec {
            type_name: "dead_letter",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("payload", SocketType::Text), ("reason", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "delay_ms" => BlockSpec {
            type_name: "delay_ms",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &[],
            fields: &[FieldSpec {
                name: "ms",
                kind: FieldKind::Number {
                    min: 0.0,
                    max: 60000.0,
                },
            }],
            is_event: false,
        },
        "rate_limit" => BlockSpec {
            type_name: "rate_limit",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &["do"],
            fields: &[
                FieldSpec {
                    name: "key",
                    kind: FieldKind::Text { max_len: 40 },
                },
                FieldSpec {
                    name: "limit",
                    kind: FieldKind::Number {
                        min: 1.0,
                        max: 1000.0,
                    },
                },
                FieldSpec {
                    name: "window_ms",
                    kind: FieldKind::Number {
                        min: 0.0,
                        max: 600000.0,
                    },
                },
            ],
            is_event: false,
        },
        "debounce" => BlockSpec {
            type_name: "debounce",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &["do"],
            fields: &[
                FieldSpec {
                    name: "key",
                    kind: FieldKind::Text { max_len: 40 },
                },
                FieldSpec {
                    name: "window_ms",
                    kind: FieldKind::Number {
                        min: 0.0,
                        max: 600000.0,
                    },
                },
            ],
            is_event: false,
        },
        "per_user_lock" => BlockSpec {
            type_name: "per_user_lock",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[],
            statements: &["do"],
            fields: &[FieldSpec {
                name: "name",
                kind: FieldKind::Text { max_len: 40 },
            }],
            is_event: false,
        },
        "assert_condition" => BlockSpec {
            type_name: "assert_condition",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("condition", SocketType::Boolean)],
            statements: &[],
            fields: &[FieldSpec {
                name: "label",
                kind: FieldKind::Text { max_len: 80 },
            }],
            is_event: false,
        },
        "regex_matches" => BlockSpec {
            type_name: "regex_matches",
            output: Some(SocketType::Boolean),
            previous_statement: false,
            next_statement: false,
            inputs: &[("text", SocketType::Text), ("pattern", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "text_sanitize" => BlockSpec {
            type_name: "text_sanitize",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "mode",
                kind: FieldKind::Dropdown(SANITIZE_OPTIONS),
            }],
            is_event: false,
        },
        "text_mask" => BlockSpec {
            type_name: "text_mask",
            output: Some(SocketType::Text),
            previous_statement: false,
            next_statement: false,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "mode",
                kind: FieldKind::Dropdown(MASK_OPTIONS),
            }],
            is_event: false,
        },
        "schedule_reminder" => BlockSpec {
            type_name: "schedule_reminder",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("text", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "when",
                kind: FieldKind::Dropdown(SCHEDULE_OPTIONS),
            }],
            is_event: false,
        },
        "webapp_data_save" => BlockSpec {
            type_name: "webapp_data_save",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("key", SocketType::Text), ("value", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "schedule_job" => BlockSpec {
            type_name: "schedule_job",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("payload", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "delay_ms",
                kind: FieldKind::Number {
                    min: 0.0,
                    max: 3600000.0,
                },
            }],
            is_event: false,
        },
        "analytics_track" => BlockSpec {
            type_name: "analytics_track",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("event", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "analytics_funnel" => BlockSpec {
            type_name: "analytics_funnel",
            output: None,
            previous_statement: true,
            next_statement: true,
            inputs: &[("step", SocketType::Text)],
            statements: &[],
            fields: &[FieldSpec {
                name: "order",
                kind: FieldKind::Number {
                    min: 1.0,
                    max: 50.0,
                },
            }],
            is_event: false,
        },
        "analytics_count" => BlockSpec {
            type_name: "analytics_count",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[("event", SocketType::Text)],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "analytics_dau" => BlockSpec {
            type_name: "analytics_dau",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        "analytics_error_rate" => BlockSpec {
            type_name: "analytics_error_rate",
            output: Some(SocketType::Number),
            previous_statement: false,
            next_statement: false,
            inputs: &[],
            statements: &[],
            fields: &[],
            is_event: false,
        },
        _ => return None,
    };
    Some(spec)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum MigrationError {
    InvalidJson,
    NotAnObject,
    InvalidVersion,
    UnsupportedVersion(u32),
    InvalidFormat(String),
}

impl MigrationError {
    pub fn code(&self) -> &'static str {
        match self {
            MigrationError::InvalidJson => "ir.invalid_json",
            MigrationError::NotAnObject => "ir.invalid_format",
            MigrationError::InvalidVersion => "ir.invalid_version",
            MigrationError::UnsupportedVersion(_) => "ir.unsupported_version",
            MigrationError::InvalidFormat(_) => "ir.invalid_format",
        }
    }
}

pub fn migrate_value_to_latest(value: Value) -> Result<Value, MigrationError> {
    let mut object = match value {
        Value::Object(object) => object,
        _ => return Err(MigrationError::NotAnObject),
    };

    let version = object
        .get("irVersion")
        .and_then(Value::as_u64)
        .ok_or(MigrationError::InvalidVersion)?;

    if version > u64::from(IR_VERSION) {
        return Err(MigrationError::UnsupportedVersion(version as u32));
    }

    if version == 0 {
        migrate_v0_to_v1(&mut object)?;
    } else if version < u64::from(IR_VERSION) {
        // v1-v4 migrate forward to v5 without dropping unknown fields.
        object.insert("irVersion".to_string(), Value::from(IR_VERSION));
    } else if version != u64::from(IR_VERSION) {
        return Err(MigrationError::InvalidVersion);
    }

    Ok(Value::Object(object))
}

fn migrate_v0_to_v1(object: &mut serde_json::Map<String, Value>) -> Result<(), MigrationError> {
    object.insert("irVersion".to_string(), Value::from(IR_VERSION));

    let blocks = object
        .get_mut("blocks")
        .and_then(Value::as_array_mut)
        .ok_or_else(|| MigrationError::InvalidFormat("blocks must be an array".to_string()))?;

    for block in blocks.iter_mut() {
        let block_object = block
            .as_object_mut()
            .ok_or_else(|| MigrationError::InvalidFormat("block must be an object".to_string()))?;

        if let Some(Value::Object(connections)) = block_object.remove("connections") {
            if let Some(next) = connections.get("next").cloned() {
                block_object.insert("next".to_string(), next);
            }
            if let Some(inputs) = connections.get("inputs").cloned() {
                block_object.insert("inputs".to_string(), inputs);
            }
            if let Some(statements) = connections.get("statements").cloned() {
                block_object.insert("statements".to_string(), statements);
            }
        }
    }

    Ok(())
}

pub fn migrate_json(raw: &str) -> Result<ProjectIr, MigrationError> {
    let value: Value = serde_json::from_str(raw).map_err(|_| MigrationError::InvalidJson)?;
    let migrated = migrate_value_to_latest(value)?;
    serde_json::from_value::<ProjectIr>(migrated)
        .map_err(|error| MigrationError::InvalidFormat(error.to_string()))
}
