//! Shared detection and environment-name helpers for external service blocks.

use std::collections::BTreeSet;

use botforge_ir::{IrBlock, ProjectIr};
use serde_json::Value;

pub const EXTERNAL_BLOCKS: &[&str] = &[
    "http_get",
    "http_post",
    "http_request_advanced",
    "rss_fetch",
    "send_email",
    "ai_chat",
    "ai_summarize",
    "ai_translate",
    "ai_classify",
    "ai_rag_answer",
    "ai_moderate",
    "ai_intent",
    "memory_save",
    "memory_recall",
    "discord_webhook",
    "discord_embed",
];

pub fn is_external_block(block_type: &str) -> bool {
    EXTERNAL_BLOCKS.contains(&block_type)
}

pub fn has_external_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| is_external_block(&block.block_type))
}

pub fn has_ai_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| block.block_type.starts_with("ai_"))
}

pub fn has_email_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| block.block_type == "send_email")
}

pub fn has_rss_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| block.block_type == "rss_fetch")
}

pub fn has_discord_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| block.block_type == "discord_webhook" || block.block_type == "discord_embed")
}

pub fn has_scene_blocks(ir: &ProjectIr) -> bool {
    ir.blocks.iter().any(|block| {
        matches!(
            block.block_type.as_str(),
            "scene_set_background"
                | "sprite_create"
                | "sprite_move"
                | "sprite_touching"
                | "sprite_position"
                | "scene_add_score"
                | "scene_score"
        )
    })
}

pub fn has_json_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| block.block_type == "json_get" || block.block_type == "json_make")
}

pub fn external_env_names(ir: &ProjectIr) -> Vec<String> {
    let mut names: BTreeSet<String> = BTreeSet::new();
    for block in &ir.blocks {
        collect_auth_env(block, &mut names);
    }
    names.into_iter().collect()
}

fn collect_auth_env(block: &IrBlock, names: &mut BTreeSet<String>) {
    for field_name in ["auth_env", "webhook_env"] {
        if let Some(value) = block.fields.get(field_name).and_then(Value::as_str) {
            let trimmed = value.trim();
            if !trimmed.is_empty() && trimmed != "none" {
                names.insert(trimmed.to_string());
            }
        }
    }
}

/// Blocks that use the try/catch error channel (`last_error`).
pub fn has_error_blocks(ir: &ProjectIr) -> bool {
    ir.blocks.iter().any(|block| {
        matches!(
            block.block_type.as_str(),
            "try_catch" | "retry_backoff" | "fallback_reply" | "assert_condition"
        )
    })
}

/// Blocks that need an async sleep in the generated runtime.
pub fn has_sleep_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| matches!(block.block_type.as_str(), "retry_backoff" | "delay_ms"))
}

/// Blocks that read wall-clock milliseconds (rate limit, debounce, jobs).
pub fn has_timing_blocks(ir: &ProjectIr) -> bool {
    ir.blocks.iter().any(|block| {
        matches!(
            block.block_type.as_str(),
            "rate_limit" | "debounce" | "schedule_job"
        )
    })
}

/// Blocks that need regular expressions in generated code.
pub fn has_regex_blocks(ir: &ProjectIr) -> bool {
    ir.blocks
        .iter()
        .any(|block| matches!(block.block_type.as_str(), "regex_matches" | "text_sanitize"))
}

/// Blocks that store or inspect dead-letter jobs.
pub fn has_reliability_blocks(ir: &ProjectIr) -> bool {
    has_error_blocks(ir)
        || has_sleep_blocks(ir)
        || has_timing_blocks(ir)
        || has_regex_blocks(ir)
        || ir.blocks.iter().any(|block| {
            matches!(
                block.block_type.as_str(),
                "dead_letter" | "per_user_lock" | "text_mask"
            )
        })
}

/// Analytics + privacy-preserving dashboard blocks.
pub fn has_analytics_blocks(ir: &ProjectIr) -> bool {
    ir.blocks.iter().any(|block| {
        matches!(
            block.block_type.as_str(),
            "analytics_track"
                | "analytics_funnel"
                | "analytics_count"
                | "analytics_dau"
                | "analytics_error_rate"
        )
    })
}
