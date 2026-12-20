---
name: codegen-parity
description: Keep Python, TypeScript and Rust exports behaviorally identical from one IR.
---

# codegen-parity

Keep Python, TypeScript and Rust exports behaviorally identical from one IR.

- Shared behavioral scenarios run against all three exports with a mock Bot API.
- Compatibility gaps go in the capability matrix, never silent.
- Generated code must pass its own format/lint/type/test commands.
