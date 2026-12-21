export const COMMENTS_STORAGE_PREFIX = "botforge.block-comments.v1.";
export const MAX_COMMENT_LENGTH = 500;

export interface BlockComment {
  id: string;
  blockId: string;
  blockType: string;
  author: string;
  text: string;
  createdAt: string;
  resolved: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function storageKey(projectId: string): string {
  return `${COMMENTS_STORAGE_PREFIX}${projectId}`;
}

function normalizeComment(raw: unknown): BlockComment | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    typeof raw.id !== "string" ||
    typeof raw.blockId !== "string" ||
    typeof raw.blockType !== "string" ||
    typeof raw.author !== "string" ||
    typeof raw.text !== "string" ||
    typeof raw.createdAt !== "string" ||
    typeof raw.resolved !== "boolean"
  ) {
    return null;
  }
  return {
    id: raw.id,
    blockId: raw.blockId,
    blockType: raw.blockType,
    author: raw.author,
    text: raw.text,
    createdAt: raw.createdAt,
    resolved: raw.resolved,
  };
}

export function loadComments(projectId: string): BlockComment[] {
  try {
    if (typeof window === "undefined") {
      return [];
    }
    const raw = window.localStorage.getItem(storageKey(projectId));
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map(normalizeComment).filter((item): item is BlockComment => item !== null);
  } catch {
    return [];
  }
}

export function saveComments(projectId: string, comments: readonly BlockComment[]): boolean {
  try {
    if (typeof window === "undefined") {
      return false;
    }
    window.localStorage.setItem(storageKey(projectId), JSON.stringify(comments));
    return true;
  } catch {
    return false;
  }
}

export function addComment(
  projectId: string,
  input: { blockId: string; blockType: string; author: string; text: string },
  now: Date = new Date(),
): { comments: BlockComment[]; comment?: BlockComment; error?: string } {
  const text = input.text.trim();
  if (input.blockId.trim().length === 0) {
    return { comments: loadComments(projectId), error: "empty-block" };
  }
  if (text.length === 0) {
    return { comments: loadComments(projectId), error: "empty-text" };
  }
  if (text.length > MAX_COMMENT_LENGTH) {
    return { comments: loadComments(projectId), error: "too-long" };
  }
  const existing = loadComments(projectId);
  const comment: BlockComment = {
    id: `comment-${now.getTime()}-${existing.length + 1}`,
    blockId: input.blockId,
    blockType: input.blockType,
    author: input.author.trim().slice(0, 40) || "Maker",
    text,
    createdAt: now.toISOString(),
    resolved: false,
  };
  const comments = [...existing, comment];
  saveComments(projectId, comments);
  return { comments, comment };
}

export function setCommentResolved(
  projectId: string,
  commentId: string,
  resolved: boolean,
): BlockComment[] {
  const comments = loadComments(projectId).map((comment) =>
    comment.id === commentId ? { ...comment, resolved } : comment,
  );
  saveComments(projectId, comments);
  return comments;
}

export function deleteComment(projectId: string, commentId: string): BlockComment[] {
  const comments = loadComments(projectId).filter((comment) => comment.id !== commentId);
  saveComments(projectId, comments);
  return comments;
}
