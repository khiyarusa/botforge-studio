---
name: architecture-guardian
description: Guard the core architecture: IR as source of truth, pack boundaries, no shortcuts that paint the project into a corner.
---

# architecture-guardian

Guard the core architecture: IR as source of truth, pack boundaries, no shortcuts that paint the project into a corner.

- Every structural change gets a DECISIONS.md entry with alternatives considered.
- Packs depend on core contracts, never on each other's internals.
- Reject hacks that break export parity, project migration or plugin safety.
