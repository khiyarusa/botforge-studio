// Tiny runtime contracts for v6 module boundaries. Costs almost nothing and
// turns violated preconditions into clear, local failures in tests/dev.
export class ContractError extends Error {
  constructor(kind: "requires" | "ensures", message: string) {
    super(`Contract ${kind}: ${message}`);
    this.name = "ContractError";
  }
}

/**
 * requires: `condition` is true for a valid caller.
 * ensures: throws ContractError naming the failed precondition when false.
 */
export function requires(condition: boolean, message: string): asserts condition {
  if (!condition) throw new ContractError("requires", message);
}

/**
 * requires: call inside a function whose postcondition you are checking.
 * ensures: throws ContractError naming the failed postcondition when false.
 */
export function ensures(condition: boolean, message: string): void {
  if (!condition) throw new ContractError("ensures", message);
}
