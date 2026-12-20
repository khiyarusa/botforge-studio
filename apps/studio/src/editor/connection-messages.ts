import type { ConnectionProblem } from "@botforge/blocks";

import { interpolate, type Messages } from "../i18n";

export interface ConnectionIssueMessage {
  title: string;
  message: string;
}

export function describeConnectionIssue(
  issue: ConnectionProblem,
  messages: Messages,
): ConnectionIssueMessage {
  const sockets = messages.sockets as unknown as Record<string, string>;
  const title = messages.editor.connectionErrorTitle;

  switch (issue.kind) {
    case "wrong-type": {
      const wanted = sockets[issue.wanted] ?? issue.wanted;
      const offered = sockets[issue.offered] ?? issue.offered;
      return {
        title,
        message: interpolate(messages.editor.connectionWrongType, { wanted, offered }),
      };
    }
    case "wrong-shape":
      return { title, message: messages.editor.connectionWrongShape };
    case "occupied":
      return { title, message: messages.editor.connectionOccupied };
    case "self":
      return { title, message: messages.editor.connectionSelf };
    case "unknown":
    default:
      return { title, message: messages.editor.connectionUnknown };
  }
}
