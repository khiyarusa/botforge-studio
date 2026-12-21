import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectIr } from "../ir/types";
import {
  addComment,
  deleteComment,
  loadComments,
  setCommentResolved,
  type BlockComment,
} from "../collab/comments";
import { addSnapshot, diffSnapshots, loadHistory, type ProjectSnapshot } from "../collab/history";

interface HistoryDialogProps {
  projectId: string;
  ir: ProjectIr;
  getCurrentSnapshot: () => {
    ir: ProjectIr;
    workspace: Record<string, unknown>;
  };
  onRestore: (workspace: Record<string, unknown>) => void;
  onClose: () => void;
}

export function HistoryDialog({
  projectId,
  ir,
  getCurrentSnapshot,
  onRestore,
  onClose,
}: HistoryDialogProps) {
  const { t, date, number } = useI18n();
  const [tab, setTab] = useState<"history" | "comments">("history");
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>(() => loadHistory(projectId));
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const history = loadHistory(projectId);
    return history[history.length - 1]?.id ?? null;
  });
  const [restorePendingId, setRestorePendingId] = useState<string | null>(null);
  const [comments, setComments] = useState<BlockComment[]>(() => loadComments(projectId));
  const [commentBlockId, setCommentBlockId] = useState<string>(() => ir.blocks[0]?.id ?? "");
  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentText, setCommentText] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const blockNames = t.blocks as unknown as Record<string, { name: string }>;

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!ir.blocks.some((block) => block.id === commentBlockId)) {
      setCommentBlockId(ir.blocks[0]?.id ?? "");
    }
  }, [commentBlockId, ir.blocks]);

  const selected =
    snapshots.find((snapshot) => snapshot.id === selectedId) ?? snapshots.at(-1) ?? null;
  const diff = selected ? diffSnapshots(selected.ir, ir) : null;

  function handleSaveVersion() {
    const current = getCurrentSnapshot();
    const result = addSnapshot(projectId, {
      label: t.collab.manualLabel,
      ir: current.ir,
      workspace: current.workspace,
    });
    setSnapshots(result.snapshots);
    setSelectedId(result.snapshot.id);
    setStatus(t.collab.savedVersion);
  }

  function handleConfirmRestore(snapshot: ProjectSnapshot) {
    const current = getCurrentSnapshot();
    addSnapshot(projectId, {
      label: t.collab.beforeRestoreLabel,
      ir: current.ir,
      workspace: current.workspace,
    });
    onRestore(snapshot.workspace);
    setSnapshots(loadHistory(projectId));
    setRestorePendingId(null);
    setStatus(t.collab.restored);
  }

  function handleAddComment() {
    setCommentError(null);
    setStatus(null);
    const block = ir.blocks.find((item) => item.id === commentBlockId);
    if (!block) {
      setCommentError(t.collab.commentEmpty);
      return;
    }
    const result = addComment(projectId, {
      blockId: block.id,
      blockType: block.type,
      author: commentAuthor,
      text: commentText,
    });
    if (result.error || !result.comment) {
      setCommentError(t.collab.commentEmpty);
      return;
    }
    setComments(result.comments);
    setCommentText("");
    setStatus(t.collab.commentAdded);
  }

  function changeLabel(change: string): string {
    const labels = t.collab.changeLabels as unknown as Record<string, string>;
    return labels[change] ?? change;
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="advanced-panel history-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
        aria-describedby="history-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="history-title">{t.collab.historyTitle}</h2>
            <p id="history-subtitle" className="panel-subtitle">
              {t.collab.historySubtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.collab.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body history-body">
          <div className="segmented history-tabs" role="tablist" aria-label={t.collab.historyTitle}>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "history"}
              className={`segment${tab === "history" ? " active" : ""}`}
              onClick={() => setTab("history")}
            >
              {t.collab.tabHistory}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "comments"}
              className={`segment${tab === "comments" ? " active" : ""}`}
              onClick={() => setTab("comments")}
            >
              {t.collab.tabComments}
            </button>
          </div>

          {tab === "history" ? (
            <>
              <div className="pack-dialog-actions">
                <button type="button" className="primary-button" onClick={handleSaveVersion}>
                  <Icon name="save" size={17} />
                  <span>{t.collab.saveVersion}</span>
                </button>
              </div>
              {snapshots.length === 0 ? (
                <p className="side-empty">{t.collab.emptyHistory}</p>
              ) : (
                <div className="history-layout">
                  <ul className="history-list" aria-label={t.collab.tabHistory}>
                    {[...snapshots].reverse().map((snapshot) => (
                      <li key={snapshot.id}>
                        <button
                          type="button"
                          className={`history-item${selected?.id === snapshot.id ? " active" : ""}`}
                          onClick={() => {
                            setSelectedId(snapshot.id);
                            setRestorePendingId(null);
                          }}
                        >
                          <strong>{snapshot.label}</strong>
                          <small>
                            {date(snapshot.createdAt)} ·{" "}
                            {interpolate(t.collab.blockCount, {
                              count: number(snapshot.ir.blocks.length),
                            })}
                          </small>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {selected && diff ? (
                    <div className="history-diff">
                      <h3>{t.collab.diffTitle}</h3>
                      <p className="field-hint">
                        {selected.label} · {date(selected.createdAt)}
                      </p>
                      {diff.added.length === 0 &&
                      diff.removed.length === 0 &&
                      diff.changed.length === 0 ? (
                        <p>{t.collab.noChanges}</p>
                      ) : (
                        <div className="diff-groups">
                          {diff.added.length > 0 ? (
                            <div className="diff-group diff-added">
                              <strong>{t.collab.added}</strong>
                              <ul>
                                {diff.added.map((block) => (
                                  <li key={block.id}>
                                    + {blockNames[block.type]?.name ?? block.type} ({block.id})
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                          {diff.removed.length > 0 ? (
                            <div className="diff-group diff-removed">
                              <strong>{t.collab.removed}</strong>
                              <ul>
                                {diff.removed.map((block) => (
                                  <li key={block.id}>
                                    − {blockNames[block.type]?.name ?? block.type} ({block.id})
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                          {diff.changed.length > 0 ? (
                            <div className="diff-group diff-changed">
                              <strong>{t.collab.changed}</strong>
                              <ul>
                                {diff.changed.map((item) => (
                                  <li key={item.id}>
                                    ~ {blockNames[item.type]?.name ?? item.type} ({item.id}):{" "}
                                    {item.changes.map(changeLabel).join(", ")}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      )}
                      {restorePendingId === selected.id ? (
                        <div className="editor-alert editor-alert-warning" role="alert">
                          <div>
                            <p>{t.collab.restoreConfirm}</p>
                            <div className="pack-dialog-actions">
                              <button
                                type="button"
                                className="primary-button"
                                onClick={() => handleConfirmRestore(selected)}
                              >
                                {t.collab.confirmRestore}
                              </button>
                              <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setRestorePendingId(null)}
                              >
                                {t.collab.cancel}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setRestorePendingId(selected.id)}
                        >
                          {t.collab.restore}
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </>
          ) : (
            <div className="comments-layout">
              <div className="field">
                <label htmlFor="comment-block">{t.collab.commentBlockLabel}</label>
                <select
                  id="comment-block"
                  value={commentBlockId}
                  onChange={(event) => setCommentBlockId(event.target.value)}
                >
                  {ir.blocks.map((block) => (
                    <option key={block.id} value={block.id}>
                      {blockNames[block.type]?.name ?? block.type} · {block.id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="comment-author">{t.collab.commentAuthorLabel}</label>
                <input
                  id="comment-author"
                  value={commentAuthor}
                  onChange={(event) => setCommentAuthor(event.target.value)}
                  maxLength={40}
                />
              </div>
              <div className="field">
                <label htmlFor="comment-text">{t.collab.commentTextLabel}</label>
                <textarea
                  id="comment-text"
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  placeholder={t.collab.commentPlaceholder}
                  rows={3}
                />
              </div>
              <button type="button" className="primary-button" onClick={handleAddComment}>
                <Icon name="sparkles" size={17} />
                <span>{t.collab.addComment}</span>
              </button>
              {commentError ? <p role="alert">{commentError}</p> : null}
              {comments.length === 0 ? (
                <p className="side-empty">{t.collab.emptyComments}</p>
              ) : (
                <ul className="comment-list">
                  {[...comments].reverse().map((comment) => (
                    <li
                      key={comment.id}
                      className={`comment-item${comment.resolved ? " resolved" : ""}`}
                    >
                      <div>
                        <strong>{comment.author}</strong>
                        <small>
                          {blockNames[comment.blockType]?.name ?? comment.blockType} ·{" "}
                          {date(comment.createdAt)}
                          {comment.resolved ? ` · ${t.collab.resolved}` : ""}
                        </small>
                      </div>
                      <p>{comment.text}</p>
                      <div className="pack-dialog-actions">
                        <button
                          type="button"
                          className="text-button"
                          onClick={() =>
                            setComments(
                              setCommentResolved(projectId, comment.id, !comment.resolved),
                            )
                          }
                        >
                          {comment.resolved ? t.collab.reopen : t.collab.resolve}
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setComments(deleteComment(projectId, comment.id))}
                        >
                          {t.collab.delete}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {status ? (
            <div className="editor-alert editor-alert-info" role="status">
              <p>{status}</p>
            </div>
          ) : null}
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.collab.close}
          </button>
        </div>
      </div>
    </div>
  );
}
