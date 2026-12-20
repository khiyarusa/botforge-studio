//! Versioned project IR for BotForge Studio.
//!
//! Stage 00 only establishes the crate boundary. The versioned IR schema,
//! migrations and validator are implemented in stage 03.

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
