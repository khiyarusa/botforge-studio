pub mod model;
pub mod validate;

pub use model::{
    block_spec, migrate_json, migrate_value_to_latest, BlockSpec, ColumnReference, DatabaseColumn,
    DatabaseMigration, DatabaseRelation, DatabaseTable, Diagnostic, FieldKind, FieldSpec, IrBlock,
    MigrationError, MigrationOp, ProjectDatabase, ProjectIr, ProjectMiniApp, Severity, SocketType,
    ValidationReport, ALL_BLOCK_TYPES, IR_VERSION,
};
pub use validate::{validate_json, validate_project};

/// Returns the crate contract version.
pub const fn contract_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exposes_package_version() {
        assert_eq!(contract_version(), "1.0.0");
    }
}
