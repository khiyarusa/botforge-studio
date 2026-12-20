import {
  connectionProblemForChecks,
  socketCheck,
  socketFromCheck,
  type ConnectionProblem,
} from "@botforge/blocks";
import type * as BlocklyTypes from "blockly/core";

import { Blockly } from "./blockly-runtime";

function isValueConnection(connection: BlocklyTypes.Connection): boolean {
  return (
    connection.type === Blockly.ConnectionType.INPUT_VALUE ||
    connection.type === Blockly.ConnectionType.OUTPUT_VALUE
  );
}

function checkToSocket(connection: BlocklyTypes.Connection) {
  const checks = connection.getCheck();
  if (!checks || checks.length === 0) {
    return null;
  }
  for (const check of checks) {
    const socket = socketFromCheck(check);
    if (socket) {
      return socket;
    }
  }
  return null;
}

export class BotForgeConnectionChecker extends Blockly.ConnectionChecker {
  private lastIssue: ConnectionProblem | null = null;

  clearLastIssue(): void {
    this.lastIssue = null;
  }

  takeLastIssue(): ConnectionProblem | null {
    const issue = this.lastIssue;
    this.lastIssue = null;
    return issue;
  }

  private classify(
    first: BlocklyTypes.Connection | null,
    second: BlocklyTypes.Connection | null,
    reasonCode: number,
  ): ConnectionProblem {
    if (!first || !second) {
      return { kind: "unknown" };
    }

    if (first.getSourceBlock() === second.getSourceBlock()) {
      return { kind: "self" };
    }

    if (reasonCode === Blockly.Connection.REASON_SELF_CONNECTION) {
      return { kind: "self" };
    }

    if (
      reasonCode === Blockly.Connection.REASON_WRONG_TYPE ||
      reasonCode === Blockly.Connection.REASON_PREVIOUS_AND_OUTPUT
    ) {
      return { kind: "wrong-shape" };
    }

    if (reasonCode === Blockly.Connection.REASON_CHECKS_FAILED) {
      if (isValueConnection(first) && isValueConnection(second)) {
        const input = first.type === Blockly.ConnectionType.INPUT_VALUE ? first : second;
        const output = first.type === Blockly.ConnectionType.OUTPUT_VALUE ? first : second;
        const wanted = checkToSocket(input);
        const offered = checkToSocket(output);

        if (wanted && offered) {
          const problem = connectionProblemForChecks(socketCheck(offered), socketCheck(wanted));
          if (problem) {
            return problem;
          }
        }
      }
      return { kind: "wrong-shape" };
    }

    if (reasonCode === Blockly.Connection.REASON_DRAG_CHECKS_FAILED) {
      const occupied = [first, second].some((connection) => {
        if (!connection.isConnected()) {
          return false;
        }
        const target = connection.targetBlock();
        return Boolean(target && !target.isInsertionMarker() && !target.isShadow());
      });
      return occupied ? { kind: "occupied" } : { kind: "unknown" };
    }

    return { kind: "unknown" };
  }

  override canConnectWithReason(
    a: BlocklyTypes.Connection | null,
    b: BlocklyTypes.Connection | null,
    isDragging: boolean,
    opt_distance?: number,
  ): number {
    const reason = super.canConnectWithReason(a, b, isDragging, opt_distance);

    if (isDragging && reason !== Blockly.Connection.CAN_CONNECT && a && b) {
      this.lastIssue = this.classify(a, b, reason);
    }

    return reason;
  }
}
