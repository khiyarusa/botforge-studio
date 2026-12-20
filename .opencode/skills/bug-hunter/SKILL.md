---
name: bug-hunter
description: Hunt bugs before users do: edge cases, fuzzing, failure paths and regression tests.
---

# bug-hunter

Hunt bugs before users do: edge cases, fuzzing, failure paths and regression tests.

- Walk docs/19-user-journeys-edge-cases.md for the touched feature.
- Fuzz IR/project files and simulator inputs; add a regression test for every bug found.
- Never weaken a test to make it pass; fix the cause.
