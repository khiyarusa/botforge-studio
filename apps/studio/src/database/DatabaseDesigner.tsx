import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { DatabaseColumnType, DatabaseTable, ProjectDatabase } from "../ir/types";
import {
  DATABASE_COLUMN_TYPES,
  DATABASE_ENGINES,
  addManyToManyRelation,
  addOneToManyRelation,
  applySchemaChange,
  createDraftColumn,
  createDraftTable,
  diffSchema,
  emptyDatabase,
  parseDatabaseBackup,
  sampleRows,
  serializeDatabaseBackup,
  validateDatabase,
} from "./model";
import {
  generateSeedSql,
  migrationHistory,
  previewPendingDiff,
  rollbackLastMigration,
} from "./migration-designer";
import { previewMigrationDataLoss } from "../v5/database-pro";

interface DatabaseDesignerProps {
  projectId: string;
  database: ProjectDatabase | undefined;
  onChange: (database: ProjectDatabase) => void;
  onClose: () => void;
}

type PendingDelete =
  | { kind: "table"; tableId: string; name: string }
  | { kind: "column"; tableId: string; columnId: string; name: string };

function backupStorageKey(projectId: string): string {
  return `botforge.database-backup.v1.${projectId}`;
}

function cloneDatabase(database: ProjectDatabase): ProjectDatabase {
  return JSON.parse(JSON.stringify(database)) as ProjectDatabase;
}

export function DatabaseDesigner({
  projectId,
  database,
  onChange,
  onClose,
}: DatabaseDesignerProps) {
  const { t, locale } = useI18n();
  const [draft, setDraft] = useState<ProjectDatabase>(() =>
    cloneDatabase(database ?? emptyDatabase()),
  );
  const [message, setMessage] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [oneFrom, setOneFrom] = useState(() => database?.tables[0]?.id ?? "");
  const [oneTo, setOneTo] = useState(
    () => database?.tables[1]?.id ?? database?.tables[0]?.id ?? "",
  );
  const [manyFirst, setManyFirst] = useState(() => database?.tables[0]?.id ?? "");
  const [manySecond, setManySecond] = useState(() => database?.tables[1]?.id ?? "");
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (draft.tables.length === 0) {
      return;
    }
    const ids = draft.tables.map((table) => table.id);
    const nextOneFrom = ids.includes(oneFrom) ? oneFrom : ids[0]!;
    if (nextOneFrom !== oneFrom) {
      setOneFrom(nextOneFrom);
    }
    if (!ids.includes(oneTo) || (ids.length > 1 && oneTo === nextOneFrom)) {
      setOneTo(ids.find((id) => id !== nextOneFrom) ?? nextOneFrom);
    }
    const nextManyFirst = ids.includes(manyFirst) ? manyFirst : ids[0]!;
    if (nextManyFirst !== manyFirst) {
      setManyFirst(nextManyFirst);
    }
    if (!ids.includes(manySecond) || (ids.length > 1 && manySecond === nextManyFirst)) {
      setManySecond(ids.find((id) => id !== nextManyFirst) ?? nextManyFirst);
    }
  }, [draft.tables, oneFrom, oneTo, manyFirst, manySecond]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function updateDraft(updater: (current: ProjectDatabase) => ProjectDatabase) {
    setDraft((current) => updater(current));
    setMessage(null);
  }

  function updateTable(tableId: string, updater: (table: DatabaseTable) => DatabaseTable) {
    updateDraft((current) => ({
      ...current,
      tables: current.tables.map((table) => (table.id === tableId ? updater(table) : table)),
    }));
  }

  function addTable() {
    updateDraft((current) => ({
      ...current,
      tables: [...current.tables, createDraftTable(current.tables)],
    }));
  }

  function addColumn(tableId: string) {
    updateTable(tableId, (table) => ({
      ...table,
      columns: [...table.columns, createDraftColumn(table.columns)],
    }));
  }

  function confirmDelete() {
    if (!pendingDelete) {
      return;
    }
    if (pendingDelete.kind === "table") {
      const table = draft.tables.find((item) => item.id === pendingDelete.tableId);
      updateDraft((current) => ({
        ...current,
        tables: current.tables.filter((item) => item.id !== pendingDelete.tableId),
        relations: current.relations.filter(
          (relation) =>
            relation.fromTable !== table?.name &&
            relation.toTable !== table?.name &&
            relation.junctionTable !== table?.name,
        ),
      }));
    } else {
      updateTable(pendingDelete.tableId, (table) => ({
        ...table,
        columns: table.columns.filter((column) => column.id !== pendingDelete.columnId),
      }));
    }
    setPendingDelete(null);
  }

  function apply() {
    const result = applySchemaChange(
      database ?? emptyDatabase(),
      {
        tables: draft.tables,
        relations: draft.relations,
        engine: draft.engine,
        sampleData: draft.sampleData,
      },
      "Database designer update",
    );
    setDraft(cloneDatabase(result.database));
    onChange(result.database);
    setMessage(t.database.applied);
  }

  function addOneToMany() {
    if (!oneFrom || !oneTo) {
      return;
    }
    const result = addOneToManyRelation(draft, oneFrom, oneTo);
    setDraft(cloneDatabase(result.database));
    setMessage(null);
  }

  function addManyToMany() {
    if (!manyFirst || !manySecond) {
      return;
    }
    const result = addManyToManyRelation(draft, manyFirst, manySecond);
    setDraft(cloneDatabase(result.database));
    setMessage(null);
  }

  function setSampleValue(tableName: string, rowIndex: number, columnName: string, value: string) {
    updateDraft((current) => {
      const rows = [...(current.sampleData[tableName] ?? [])];
      rows[rowIndex] = { ...(rows[rowIndex] ?? {}), [columnName]: value };
      return { ...current, sampleData: { ...current.sampleData, [tableName]: rows } };
    });
  }

  function addSampleRow(table: DatabaseTable) {
    updateDraft((current) => {
      const rows = [...(current.sampleData[table.name] ?? []), {}];
      return { ...current, sampleData: { ...current.sampleData, [table.name]: rows } };
    });
  }

  function removeSampleRow(tableName: string, rowIndex: number) {
    updateDraft((current) => ({
      ...current,
      sampleData: {
        ...current.sampleData,
        [tableName]: (current.sampleData[tableName] ?? []).filter(
          (_row, index) => index !== rowIndex,
        ),
      },
    }));
  }

  function backup() {
    try {
      window.localStorage.setItem(backupStorageKey(projectId), serializeDatabaseBackup(draft));
      setMessage(t.database.backupSaved);
    } catch {
      setMessage(t.database.invalidBackup);
    }
  }

  function restore() {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(backupStorageKey(projectId));
    } catch {
      raw = null;
    }
    if (raw === null) {
      setMessage(t.database.restoreMissing);
      return;
    }
    const restored = parseDatabaseBackup(raw);
    if (!restored) {
      setMessage(t.database.invalidBackup);
      return;
    }
    setDraft(cloneDatabase(restored));
    onChange(restored);
    setMessage(t.database.restored);
  }

  function rollbackLatest() {
    const result = rollbackLastMigration(draft);
    if (result.rolledBack) {
      setDraft(cloneDatabase(result.database));
      onChange(result.database);
      setMessage(t.database.rolledBack);
      return;
    }
    setMessage(
      result.reason === "unsafe" ? t.database.rollbackUnsafe : t.database.rollbackNoMigration,
    );
  }

  async function copySeedSql() {
    try {
      await navigator.clipboard.writeText(seedSql);
      setMessage(t.database.sqlCopied);
    } catch {
      setMessage(t.database.seedSql);
    }
  }

  const issues = validateDatabase(draft);
  const issueCodes = t.database.issueCodes as unknown as Record<string, string>;
  const applied = database ?? emptyDatabase();
  const pendingOps = diffSchema(applied.tables, draft.tables);
  const pending = previewPendingDiff(applied.tables, draft.tables, pendingOps);
  const pendingLoss = previewMigrationDataLoss(applied, pending.ops);
  const history = migrationHistory(draft);
  const seedSql = generateSeedSql(draft);
  const lastRollbackSafe = history[0]?.safe ?? false;

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel database-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="database-title"
        aria-describedby="database-subtitle"
        ref={dialogRef}
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="database-title">{t.database.title}</h2>
            <p id="database-subtitle" className="panel-subtitle">
              {t.database.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.database.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body database-body">
          <div className="database-topbar">
            <div className="settings-field">
              <label htmlFor="database-engine">{t.database.engine}</label>
              <select
                id="database-engine"
                value={draft.engine}
                onChange={(event) =>
                  updateDraft((current) => ({
                    ...current,
                    engine: event.target.value as ProjectDatabase["engine"],
                  }))
                }
              >
                {DATABASE_ENGINES.map((engine) => (
                  <option key={engine} value={engine}>
                    {engine === "sqlite"
                      ? t.database.sqlite
                      : engine === "mysql"
                        ? t.database.mysql
                        : t.database.postgres}
                  </option>
                ))}
              </select>
            </div>
            <div className="database-topbar-actions">
              <span className="database-version">
                {t.database.schemaVersion}: {draft.schemaVersion}
              </span>
              <button type="button" className="secondary-button" onClick={backup}>
                <Icon name="save" size={17} />
                <span>{t.database.backup}</span>
              </button>
              <button type="button" className="secondary-button" onClick={restore}>
                <Icon name="folder" size={17} />
                <span>{t.database.restore}</span>
              </button>
              <button type="button" className="primary-button" onClick={apply}>
                <Icon name="check" size={17} />
                <span>{t.database.apply}</span>
              </button>
            </div>
          </div>

          {message ? (
            <div className="editor-alert editor-alert-info" role="status">
              <div>
                <p>{message}</p>
              </div>
            </div>
          ) : null}

          <section className="database-issues" aria-label={t.database.issuesTitle}>
            <h3>{t.database.issuesTitle}</h3>
            {issues.length === 0 ? (
              <p className="field-hint">{t.database.issuesClean}</p>
            ) : (
              <ul className="database-issue-list">
                {issues.map((issue, index) => (
                  <li key={`${issue.code}-${issue.detail ?? ""}-${index}`}>
                    {issueCodes[issue.code] ?? issue.code}
                    {issue.detail ? ` (${issue.detail})` : ""}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="database-tables-title">
            <div className="database-section-header">
              <h3 id="database-tables-title">{t.database.columns}</h3>
              <button type="button" className="secondary-button" onClick={addTable}>
                <Icon name="new" size={17} />
                <span>{t.database.addTable}</span>
              </button>
            </div>

            {draft.tables.length === 0 ? (
              <p className="side-empty">{t.database.noTables}</p>
            ) : (
              <div className="erd-canvas">
                {draft.tables.map((table) => (
                  <article key={table.id} className="erd-table" aria-label={table.name}>
                    <div className="erd-table-header">
                      <label className="visually-hidden" htmlFor={`table-name-${table.id}`}>
                        {t.database.tableName}
                      </label>
                      <input
                        id={`table-name-${table.id}`}
                        type="text"
                        value={table.name}
                        dir="ltr"
                        onChange={(event) =>
                          updateTable(table.id, (current) => ({
                            ...current,
                            name: event.target.value,
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="text-button danger-text"
                        onClick={() =>
                          setPendingDelete({
                            kind: "table",
                            tableId: table.id,
                            name: table.name,
                          })
                        }
                      >
                        {t.database.removeTable}
                      </button>
                    </div>

                    <div className="erd-columns">
                      {table.columns.map((column) => (
                        <div key={column.id} className="erd-column">
                          <label className="visually-hidden" htmlFor={`column-name-${column.id}`}>
                            {t.database.columnName}
                          </label>
                          <input
                            id={`column-name-${column.id}`}
                            type="text"
                            value={column.name}
                            dir="ltr"
                            aria-label={t.database.columnName}
                            onChange={(event) =>
                              updateTable(table.id, (current) => ({
                                ...current,
                                columns: current.columns.map((item) =>
                                  item.id === column.id
                                    ? { ...item, name: event.target.value }
                                    : item,
                                ),
                              }))
                            }
                          />
                          <select
                            value={column.type}
                            aria-label={t.database.columnType}
                            onChange={(event) =>
                              updateTable(table.id, (current) => ({
                                ...current,
                                columns: current.columns.map((item) =>
                                  item.id === column.id
                                    ? { ...item, type: event.target.value as DatabaseColumnType }
                                    : item,
                                ),
                              }))
                            }
                          >
                            {DATABASE_COLUMN_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                          <label className="erd-key-toggle">
                            <input
                              type="checkbox"
                              checked={column.primaryKey === true}
                              onChange={(event) =>
                                updateTable(table.id, (current) => ({
                                  ...current,
                                  columns: current.columns.map((item) =>
                                    item.id === column.id
                                      ? { ...item, primaryKey: event.target.checked }
                                      : item,
                                  ),
                                }))
                              }
                            />
                            <span>{t.database.primaryKey}</span>
                          </label>
                          <label className="erd-key-toggle">
                            <input
                              type="checkbox"
                              checked={column.unique === true}
                              onChange={(event) =>
                                updateTable(table.id, (current) => ({
                                  ...current,
                                  columns: current.columns.map((item) =>
                                    item.id === column.id
                                      ? { ...item, unique: event.target.checked }
                                      : item,
                                  ),
                                }))
                              }
                            />
                            <span>{t.database.unique}</span>
                          </label>
                          {column.references ? (
                            <span className="erd-reference" dir="ltr">
                              → {column.references.table}.{column.references.column}
                            </span>
                          ) : null}
                          <button
                            type="button"
                            className="icon-button small-icon-button"
                            aria-label={`${t.database.removeColumn} ${column.name}`}
                            onClick={() =>
                              setPendingDelete({
                                kind: "column",
                                tableId: table.id,
                                columnId: column.id,
                                name: column.name,
                              })
                            }
                          >
                            <Icon name="close" size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => addColumn(table.id)}
                    >
                      <Icon name="new" size={15} />
                      <span>{t.database.addColumn}</span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="database-relations" aria-labelledby="database-relations-title">
            <h3 id="database-relations-title">{t.database.relations}</h3>
            <p className="field-hint">{t.database.relationsHint}</p>
            {draft.tables.length >= 2 ? (
              <div className="relation-builders">
                <div className="relation-builder">
                  <label htmlFor="one-from">{t.database.oneSide}</label>
                  <select
                    id="one-from"
                    value={oneFrom}
                    onChange={(event) => setOneFrom(event.target.value)}
                  >
                    {draft.tables.map((table) => (
                      <option key={table.id} value={table.id}>
                        {table.name}
                      </option>
                    ))}
                  </select>
                  <label htmlFor="one-to">{t.database.manySide}</label>
                  <select
                    id="one-to"
                    value={oneTo}
                    onChange={(event) => setOneTo(event.target.value)}
                  >
                    {draft.tables.map((table) => (
                      <option key={table.id} value={table.id}>
                        {table.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="secondary-button" onClick={addOneToMany}>
                    {t.database.addOneToMany}
                  </button>
                </div>
                <div className="relation-builder">
                  <label htmlFor="many-first">{t.database.firstSide}</label>
                  <select
                    id="many-first"
                    value={manyFirst}
                    onChange={(event) => setManyFirst(event.target.value)}
                  >
                    {draft.tables.map((table) => (
                      <option key={table.id} value={table.id}>
                        {table.name}
                      </option>
                    ))}
                  </select>
                  <label htmlFor="many-second">{t.database.secondSide}</label>
                  <select
                    id="many-second"
                    value={manySecond}
                    onChange={(event) => setManySecond(event.target.value)}
                  >
                    {draft.tables.map((table) => (
                      <option key={table.id} value={table.id}>
                        {table.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="secondary-button" onClick={addManyToMany}>
                    {t.database.addManyToMany}
                  </button>
                </div>
              </div>
            ) : null}
            {draft.relations.length > 0 ? (
              <ul className="relation-list">
                {draft.relations.map((relation) => (
                  <li key={relation.id}>
                    <strong>
                      {relation.kind === "one_to_many"
                        ? t.database.oneToMany
                        : t.database.manyToMany}
                    </strong>
                    <span dir="ltr">
                      {relation.kind === "one_to_many"
                        ? `${relation.fromTable} → ${relation.toTable}`
                        : `${relation.fromTable} ↔ ${relation.toTable} (${relation.junctionTable ?? ""})`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="database-sample" aria-labelledby="database-sample-title">
            <h3 id="database-sample-title">{t.database.sampleData}</h3>
            {draft.tables.map((table) => {
              const rows = sampleRows(draft, table.name);
              return (
                <div key={table.id} className="sample-table-block">
                  <div className="database-section-header">
                    <strong dir="ltr">{table.name}</strong>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => addSampleRow(table)}
                    >
                      <Icon name="new" size={15} />
                      <span>{t.database.addSampleRow}</span>
                    </button>
                  </div>
                  {rows.length > 0 ? (
                    <div className="sample-rows">
                      {rows.map((row, rowIndex) => (
                        <div key={`${table.id}-row-${rowIndex}`} className="sample-row">
                          {table.columns.map((column) => (
                            <label key={column.id}>
                              <span dir="ltr">{column.name}</span>
                              <input
                                type="text"
                                value={row[column.name] ?? ""}
                                dir="ltr"
                                onChange={(event) =>
                                  setSampleValue(
                                    table.name,
                                    rowIndex,
                                    column.name,
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                          ))}
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => removeSampleRow(table.name, rowIndex)}
                          >
                            {t.database.remove}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {rows.length > 0 ? (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        updateDraft((current) => ({
                          ...current,
                          sampleData: { ...current.sampleData, [table.name]: [] },
                        }))
                      }
                    >
                      {t.database.clearSample}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </section>

          <section className="database-migrations" aria-labelledby="database-migrations-title">
            <div className="database-section-header">
              <h3 id="database-migrations-title">{t.database.migrations}</h3>
              <button
                type="button"
                className="secondary-button"
                onClick={rollbackLatest}
                disabled={draft.migrations.length === 0}
              >
                {t.database.rollbackLast}
              </button>
            </div>
            <div className="migration-designer" data-testid="migration-designer">
              <h4>{t.database.migrationDesigner}</h4>
              <p className="field-hint">{t.database.migrationDesignerHint}</p>
              <div className="migration-pending">
                <strong>{t.database.pendingChanges}</strong>
                {pending.ops.length === 0 ? (
                  <p className="field-hint">{t.database.noPendingChanges}</p>
                ) : (
                  <>
                    <ul>
                      {pending.changes.map((change, index) => (
                        <li key={`${change}-${index}`} dir="ltr">
                          {change}
                        </li>
                      ))}
                    </ul>
                    <p
                      className={pending.analysis.safe ? "migration-safe" : "migration-destructive"}
                      role="status"
                    >
                      {pending.analysis.safe
                        ? t.database.safeMigration
                        : t.database.destructiveMigration}
                    </p>
                    {pendingLoss.warnings.length > 0 ? (
                      <ul className="migration-data-loss">
                        {pendingLoss.warnings.map((warning, index) => (
                          <li
                            key={index}
                            className={pendingLoss.destructive ? "migration-destructive" : ""}
                          >
                            {locale === "fa" ? warning.fa : warning.en}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                )}
              </div>
              <div className="migration-history">
                {history.length === 0 ? (
                  <p className="field-hint">{t.database.noMigrations}</p>
                ) : (
                  <ol className="migration-list">
                    {history.map((item) => (
                      <li key={item.version}>
                        <strong>
                          v{item.version} · {item.description}
                        </strong>
                        <span>{item.changes.join(", ")}</span>
                        <span className={item.safe ? "migration-safe" : "migration-destructive"}>
                          {item.safe ? t.database.rollbackSafe : t.database.rollbackUnsafeBadge}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                <p className="field-hint">
                  {lastRollbackSafe ? t.database.rollbackReady : t.database.rollbackNoMigration}
                </p>
              </div>
              <div className="migration-seed">
                <strong>{t.database.seedSql}</strong>
                {seedSql.length === 0 ? (
                  <p className="field-hint">{t.database.seedSqlEmpty}</p>
                ) : (
                  <>
                    <pre dir="ltr">{seedSql}</pre>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => void copySeedSql()}
                    >
                      {t.database.copySql}
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>
        </div>

        {pendingDelete ? (
          <div className="dialog-backdrop database-warning-backdrop">
            <div
              className="advanced-panel danger-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="database-delete-title"
              aria-describedby="database-delete-text"
            >
              <div className="advanced-panel-header">
                <div>
                  <h2 id="database-delete-title">{t.database.deleteWarningTitle}</h2>
                  <p className="panel-subtitle" id="database-delete-text">
                    {interpolate(t.database.deleteWarningText, { name: pendingDelete.name })}
                  </p>
                </div>
              </div>
              <div className="advanced-panel-body danger-dialog-actions">
                <div className="alert-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setPendingDelete(null)}
                  >
                    {t.database.cancel}
                  </button>
                  <button type="button" className="danger-button" onClick={confirmDelete}>
                    {t.database.deleteConfirm}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
