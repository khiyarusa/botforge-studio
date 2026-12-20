//! Shared SQL schema and migration generation for database-aware exports.

use botforge_ir::{
    DatabaseColumn, DatabaseMigration, DatabaseTable, MigrationOp, ProjectDatabase, ProjectIr,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SqlEngine {
    Sqlite,
    Postgres,
}

impl SqlEngine {
    pub fn as_str(self) -> &'static str {
        match self {
            SqlEngine::Sqlite => "sqlite",
            SqlEngine::Postgres => "postgres",
        }
    }

    pub fn sql_type(self, kind: &str) -> &'static str {
        match (self, kind) {
            (SqlEngine::Sqlite, "integer") => "INTEGER",
            (SqlEngine::Sqlite, "real") => "REAL",
            (SqlEngine::Sqlite, "boolean") => "BOOLEAN",
            (SqlEngine::Sqlite, "datetime") => "TEXT",
            (SqlEngine::Postgres, "integer") => "INTEGER",
            (SqlEngine::Postgres, "real") => "DOUBLE PRECISION",
            (SqlEngine::Postgres, "boolean") => "BOOLEAN",
            (SqlEngine::Postgres, "datetime") => "TIMESTAMP",
            _ => "TEXT",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationScript {
    pub id: String,
    pub file_name: String,
    pub description: String,
    pub sql: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DatabasePlan {
    pub engine: SqlEngine,
    pub migrations: Vec<MigrationScript>,
}

pub fn database_enabled(ir: &ProjectIr) -> bool {
    ir.database.is_some()
        || ir
            .blocks
            .iter()
            .any(|block| block.block_type.starts_with("db_"))
}

fn quote(identifier: &str) -> String {
    format!("\"{}\"", identifier.replace('"', "\"\""))
}

fn slugify(value: &str) -> String {
    let mut result = String::new();
    let mut last_underscore = false;
    for character in value.chars() {
        if character.is_ascii_alphanumeric() {
            result.push(character.to_ascii_lowercase());
            last_underscore = false;
        } else if !last_underscore && !result.is_empty() {
            result.push('_');
            last_underscore = true;
        }
    }
    while result.ends_with('_') {
        result.pop();
    }
    if result.is_empty() {
        "migration".to_string()
    } else {
        result
    }
}

fn column_definition(
    engine: SqlEngine,
    column: &DatabaseColumn,
    allow_constraints: bool,
) -> String {
    let mut definition = format!("{} {}", quote(&column.name), engine.sql_type(&column.kind));
    if allow_constraints && column.primary_key {
        definition.push_str(" PRIMARY KEY");
    }
    if allow_constraints && column.unique && !column.primary_key {
        definition.push_str(" UNIQUE");
    }
    if let Some(reference) = &column.references {
        definition.push_str(&format!(
            " REFERENCES {}({})",
            quote(&reference.table),
            quote(&reference.column)
        ));
    }
    definition
}

fn create_table_sql(engine: SqlEngine, table: &DatabaseTable) -> String {
    let columns: Vec<String> = table
        .columns
        .iter()
        .map(|column| format!("    {}", column_definition(engine, column, true)))
        .collect();
    if columns.is_empty() {
        format!(
            "CREATE TABLE IF NOT EXISTS {} (\"id\" TEXT PRIMARY KEY);",
            quote(&table.name)
        )
    } else {
        format!(
            "CREATE TABLE IF NOT EXISTS {} (\n{}\n);",
            quote(&table.name),
            columns.join(",\n")
        )
    }
}

fn op_sql(engine: SqlEngine, op: &MigrationOp) -> Option<String> {
    match op {
        MigrationOp::CreateTable { table } => Some(create_table_sql(engine, table)),
        MigrationOp::AddColumn { table_name, column } => Some(format!(
            "ALTER TABLE {} ADD COLUMN {};",
            quote(table_name),
            column_definition(engine, column, false)
        )),
        MigrationOp::RenameColumn {
            table_name,
            from,
            to,
        } => Some(format!(
            "ALTER TABLE {} RENAME COLUMN {} TO {};",
            quote(table_name),
            quote(from),
            quote(to)
        )),
        MigrationOp::RenameTable { from, to } => Some(format!(
            "ALTER TABLE {} RENAME TO {};",
            quote(from),
            quote(to)
        )),
        MigrationOp::DropColumn {
            table_name,
            column_name,
        } => Some(format!(
            "ALTER TABLE {} DROP COLUMN {};",
            quote(table_name),
            quote(column_name)
        )),
        MigrationOp::DropTable { table_name } => {
            Some(format!("DROP TABLE IF EXISTS {};", quote(table_name)))
        }
    }
}

fn migration_sql(engine: SqlEngine, migration: &DatabaseMigration) -> String {
    let mut statements: Vec<String> = migration
        .ops
        .iter()
        .filter_map(|op| op_sql(engine, op))
        .collect();
    if statements.is_empty() {
        statements.push(format!(
            "-- {}: no schema changes in this migration.",
            migration.description.replace('\n', " ")
        ));
    }
    format!("{}\n", statements.join("\n"))
}

pub fn database_plan(ir: &ProjectIr) -> Option<DatabasePlan> {
    if !database_enabled(ir) {
        return None;
    }
    let database = ir.database.clone().unwrap_or_default();
    let engine = if database.engine.eq_ignore_ascii_case("postgres")
        || database.engine.eq_ignore_ascii_case("postgresql")
    {
        SqlEngine::Postgres
    } else {
        SqlEngine::Sqlite
    };
    let mut migrations = vec![MigrationScript {
        id: "0000_data_items".to_string(),
        file_name: "0000_data_items.sql".to_string(),
        description: "Core data store for data blocks".to_string(),
        sql: "CREATE TABLE IF NOT EXISTS \"data_items\" (\n    \"key\" TEXT PRIMARY KEY,\n    \"value\" TEXT NOT NULL DEFAULT '',\n    \"number\" REAL NOT NULL DEFAULT 0\n);\n".to_string(),
    }];
    if database.migrations.is_empty() && !database.tables.is_empty() {
        let mut statements = Vec::new();
        for table in &database.tables {
            statements.push(create_table_sql(engine, table));
        }
        migrations.push(MigrationScript {
            id: "0001_initial".to_string(),
            file_name: "0001_initial.sql".to_string(),
            description: "Initial schema".to_string(),
            sql: format!("{}\n", statements.join("\n")),
        });
    } else {
        let mut sorted = database.migrations.clone();
        sorted.sort_by_key(|migration| migration.version);
        for migration in sorted {
            let slug = slugify(&migration.id);
            let file_name =
                format!("{:04}_{} .sql", migration.version, slug).replace(" .sql", ".sql");
            migrations.push(MigrationScript {
                id: format!("{:04}_{}", migration.version, slug),
                file_name,
                description: migration.description.clone(),
                sql: migration_sql(engine, &migration),
            });
        }
    }
    Some(DatabasePlan { engine, migrations })
}

pub fn migration_scripts_json(plan: &DatabasePlan) -> serde_json::Value {
    serde_json::json!(plan
        .migrations
        .iter()
        .map(|migration| serde_json::json!({
            "id": migration.id,
            "description": migration.description,
            "sql": migration.sql,
        }))
        .collect::<Vec<_>>())
}

#[cfg(test)]
mod tests {
    use super::*;
    use botforge_ir::ProjectDatabase;

    #[test]
    fn builds_sqlite_and_postgres_migrations_from_ops() {
        let table = DatabaseTable {
            id: "t1".to_string(),
            name: "players".to_string(),
            columns: vec![
                DatabaseColumn {
                    id: "c1".to_string(),
                    name: "id".to_string(),
                    kind: "text".to_string(),
                    primary_key: true,
                    unique: false,
                    references: None,
                },
                DatabaseColumn {
                    id: "c2".to_string(),
                    name: "score".to_string(),
                    kind: "real".to_string(),
                    primary_key: false,
                    unique: false,
                    references: None,
                },
            ],
        };
        let ir = ProjectIr {
            ir_version: 1,
            project_id: "p".to_string(),
            name: "Db".to_string(),
            database: Some(ProjectDatabase {
                engine: "postgres".to_string(),
                schema_version: 2,
                tables: vec![table.clone()],
                relations: vec![],
                migrations: vec![
                    DatabaseMigration {
                        id: "mig-1".to_string(),
                        version: 1,
                        created_at: "now".to_string(),
                        description: "create".to_string(),
                        ops: vec![MigrationOp::CreateTable { table }],
                    },
                    DatabaseMigration {
                        id: "mig-2".to_string(),
                        version: 2,
                        created_at: "now".to_string(),
                        description: "add".to_string(),
                        ops: vec![MigrationOp::AddColumn {
                            table_name: "players".to_string(),
                            column: DatabaseColumn {
                                id: "c3".to_string(),
                                name: "note".to_string(),
                                kind: "text".to_string(),
                                primary_key: false,
                                unique: false,
                                references: None,
                            },
                        }],
                    },
                ],
                sample_data: Default::default(),
            }),
            blocks: vec![],
        };
        let plan = database_plan(&ir).unwrap();
        assert_eq!(plan.engine, SqlEngine::Postgres);
        assert_eq!(plan.migrations.len(), 3);
        assert!(plan.migrations[1].sql.contains("DOUBLE PRECISION"));
        assert!(plan.migrations[2]
            .sql
            .contains("ALTER TABLE \"players\" ADD COLUMN \"note\" TEXT;"));
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct MigrationPreservationCheck {
    /// Number of migration scripts to apply before inserting legacy data.
    pub before_scripts: usize,
    pub table_name: String,
    pub columns: Vec<DatabaseColumn>,
    pub new_column: String,
    pub key_column: String,
    pub key_value: String,
}

/// Finds a safe "change table without losing data" check for generated tests:
/// apply the migrations before an ADD COLUMN migration, insert a row, finish
/// migrating, and verify the row and the new column still exist.
pub fn migration_preservation_check(ir: &ProjectIr) -> Option<MigrationPreservationCheck> {
    let database: ProjectDatabase = ir.database.clone()?;
    let mut migrations = database.migrations.clone();
    migrations.sort_by_key(|migration| migration.version);
    for (index, migration) in migrations.iter().enumerate() {
        for op in &migration.ops {
            let MigrationOp::AddColumn { table_name, column } = op else {
                continue;
            };
            let mut created: Option<DatabaseTable> = None;
            for earlier in migrations.iter().take(index) {
                for earlier_op in &earlier.ops {
                    if let MigrationOp::CreateTable { table } = earlier_op {
                        if table.name.as_str() == table_name.as_str() {
                            created = Some(table.clone());
                        }
                    }
                }
            }
            let Some(table) = created else {
                continue;
            };
            if table.columns.iter().any(|item| item.name == column.name) {
                continue;
            }
            let key_column = table
                .columns
                .iter()
                .find(|item| item.primary_key)
                .or_else(|| table.columns.first())
                .map(|item| item.name.clone())?;
            let key_value = table
                .columns
                .iter()
                .find(|item| item.name == key_column)
                .map(|item| {
                    if item.kind == "integer" || item.kind == "real" {
                        "7".to_string()
                    } else {
                        "legacy".to_string()
                    }
                })
                .unwrap_or_else(|| "legacy".to_string());
            return Some(MigrationPreservationCheck {
                before_scripts: index + 1,
                table_name: table_name.clone(),
                columns: table.columns.clone(),
                new_column: column.name.clone(),
                key_column,
                key_value,
            });
        }
    }
    None
}
