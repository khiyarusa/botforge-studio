//! TypeScript (grammY) generator for BotForge Studio.
//!
//! Stage 00 only establishes the crate boundary. Code generation is
//! implemented in stage 05.

/// Returns the crate contract version.
pub const fn contract_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exposes_package_version() {
        assert_eq!(contract_version(), "0.1.0");
    }
}
