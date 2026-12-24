# BotForge Studio v6 — Mega Plan (stages 60–69)

Owner order (2026-12-24, Amin): a huge professional update in the same
direction as the Pythonia v6 feedback, adapted to BotForge's own identity.
BotForge Studio is the owner's most important project. The repository
`khiyarusa/botforge-studio` is PRIVATE: never change its visibility, never
delete it, never mirror it to a public place. Baseline verified 2026-12-24:
v5.0.0 complete, stages 00–59 done, HEAD `d2a410b`
("docs(stage59): record v5.0.0 release…"). v6 builds on v5; nothing that
works for a beginner may regress.

Muse writes documentation and supervises only. The building agent on app-01
does all programming. Thinking level: High, always. Model:
`tokenrouter-free/deepseek-v4.1-flash-1214-free#high` when selectable.

---

## 1. What the owner actually asked for (verbatim intent, no reinterpretation)

1. **The block canvas is nearly the whole screen**, VSCode-like: a slim top
   bar, a slim sidebar on the **right**, contextual tips/help living in that
   right sidebar, floating/collapsible panels for everything else. The canvas
   must be **≥ 85% of the editing area** in the default editing state, and
   this must be measured, not eyeballed.
2. **Lively, dynamic, animated UI** at least at the Pythonia v6 level — but
   **not a copy of Pythonia**. BotForge gets its own visual identity: its own
   motion language, its own shapes, its own colours, its own mascot moments.
   If a screenshot could be mistaken for Pythonia, it fails.
3. **Spacious, tidy, beginner-clear.** A beginner's brain must not hang.
   Any screen a beginner meets first offers **at most 3 choices**. Advanced
   power stays one deliberate click away, never in the face.
4. **Discreet creator corner**: `Amin · Telegram @mozrd` at the very end of
   About, small and quiet. Nowhere else. No banners, no splash credit.
5. **Kill the vertical-letter text bug class** — text rendering one letter
   per line — everywhere it can occur, and prove it with regression
   screenshot tests in fa/en, RTL/LTR, at several widths and zoom levels.
6. **Remove AI-sounding marketing text everywhere.** Human, natural, plain
   copy in fa and en. If a sentence sounds like an advertisement or a
   generated brochure, rewrite it the way a person would say it.
7. **Exhaustive professional execution**: deep thinking before code,
   Rattle-style `requires`/`ensures` contracts, property-based tests,
   Rust/fast paths where they genuinely help, weak-system optimisation,
   accessibility including reduced motion, and the visual DatabaseDesigner
   must stay verified end to end (exported bot includes database +
   migrations, no hand-written SQL needed).

## 2. Non-negotiable rules (every stage, no exceptions)

- **Stage done = pushed commit(s) on GitHub + green CI on HEAD + evidence
  recorded in `PROGRESS.md`.** The agent's own claim, a document, or green CI
  alone never counts. Record commit SHAs and CI run URLs per stage.
- One stage at a time, in order 60 → 69. Never merge, skip, or rush stages.
  Small steps, short reasoning, frequent commits inside a stage are fine;
  the stage gate is the evidence above.
- Verify GitHub auth before building (`gh auth status`, `git remote -v`,
  a test push of the stage-60 docs acknowledgement if needed). If push
  fails, fix auth first; do not pile up local-only work.
- Red CI: read the failure log in the same run, fix first, push the fix,
  and only then continue. Never start the next stage on red CI.
- Stuck on one bug > 20 minutes: write down what was tried in `BUGLOG.md`,
  move to the next independent task in the stage, come back later. Never
  loop silently, never burn an hour thinking without acting.
- Beginner path first: max 3 choices, plain fa/en, no jargon, human error
  messages that say what happened and what to do next.
- Never break existing projects: `.botforge` files from v1–v5 open in v6;
  migrations keep a backup; exports stay deterministic; undo always works.
- No literal secrets in code, blocks, docs, logs, or screenshots. No
  telemetry. Core flows work offline.
- Heavy builds on GitHub Actions. The app-01 server is weak (2 GB RAM);
  keep local builds light, prefer targeted tests locally, full matrix in CI.
- Weak-system budget is a feature: every stage states its perf impact and
  the CI budget checks from v5 keep passing (tighten, never loosen silently).
- Accessibility is not a final polish step: keyboard path, visible focus,
  contrast, reduced motion, and screen-reader labels ship with each UI change.
- fa (RTL) and en (LTR) are both first-class in every screenshot test.
  A layout that only works in one direction is not done.

## 3. The v6 shell, specified precisely

### 3.1 Layout regions (editing state, default)

- **Slim top bar** (target ≤ 44 px tall): project name (editable inline),
  save state (quiet dot + word), Run/Preview primary action, Export,
  undo/redo, and one overflow menu. Nothing else earns a permanent slot.
  No marketing text, no version bragging, no row of mystery icons.
- **Block canvas**: everything else. Measured canvas share of the editing
  viewport ≥ 85% at 1280×800, 1440×900, 1920×1080, and 1024×768, in fa and
  en, light and dark. The measurement is an automated test (stage 60 builds
  the harness, stage 61 makes it pass, it stays in CI forever).
- **Slim right sidebar** (collapsed rail ≈ 48 px; expanded panel ≤ 300 px,
  overlaying or pushing only when the user pinned it): contextual help for
  whatever is selected or hovered — what this block does, one tiny example,
  the one most common mistake, and a "show me" that highlights it on canvas.
  Also: tips for the current step, tutorial progress, and validation
  problems in plain words with click-to-jump. In RTL the sidebar stays on
  the physical right per owner order; verify it does not flip sides in fa,
  and that its inner content is correctly RTL.
- **Floating/collapsible panels**: block palette, inspector/properties,
  simulator/debugger, database designer, export/deploy, search. Each panel:
  opens from the rail or a keyboard shortcut, floats above the canvas with
  a soft shadow, can be pinned, collapsed to the rail, resized within sane
  limits, and remembers its state per project. Esc closes the topmost
  panel and returns focus to the canvas. Panels never permanently shrink
  the canvas below the 85% line in the default state.
- **Bottom strip** only when needed (simulator output, problems count):
  collapsible, ≤ 28 px when collapsed, never a permanent second toolbar.

### 3.2 Canvas behaviour

- Pan (space-drag / middle-drag / two-finger), zoom (ctrl-wheel, pinch,
  keyboard), zoom-to-fit, zoom-to-selection, minimap that appears on hover
  or while panning and otherwise stays out of the way.
- Blocks snap with a soft magnetic feel; connections highlight valid
  targets and dim invalid ones; dropping a block in empty space offers at
  most 3 sensible next actions.
- Large projects stay smooth: viewport culling / virtualisation so 1,000+
  blocks pan at 60 fps on a weak laptop (measure with the stage-67 bench;
  if the current renderer cannot, the Rust/fast path work in stage 67 is
  where that gets fixed, not by hoping).
- Empty canvas is an invitation, not a void: one sentence, one button
  ("Add your first block" / «اولین بلوکت رو اضافه کن»), and the 3 starter
  intents. No wall of template cards.

### 3.3 BotForge identity (not Pythonia)

- Own palette anchored in the existing block-family colours, own corner
  radius scale, own shadow language, own icon set (extend, don't replace
  with a generic library look).
- Own motion language: blocks land with a short spring settle; wires draw
  themselves when connected; the Run button pulses once when the bot is
  ready; success is a small confetti-free "spark" at the block that worked.
  Motion is information, not decoration: every animation answers "what just
  changed?" Animations ≤ 240 ms for UI chrome, interruptible, and fully
  disabled under `prefers-reduced-motion` / the in-app reduced-motion toggle
  (state changes still visible instantly, just without travel).
- Mascot/empty-state art is BotForge's own; no borrowed Pythonia shapes,
  gradients, or layout patterns. Stage 63 includes a side-by-side identity
  check note in PROGRESS (what is deliberately different and why).

## 4. The vertical-letter bug class — treat it as a class, not an instance

Symptom: text wraps after every letter, producing a vertical column of
single characters. Known usual causes to hunt systematically:

- A flex/grid child with `min-width: 0` missing, or `width: min-content`
  on a text container squeezed by siblings.
- `word-break: break-all` / `overflow-wrap: anywhere` applied too broadly.
- Fixed narrow widths (rail, badge, chip) containing long fa/en strings.
- RTL + logical properties mixing (`margin-left` vs `margin-inline-start`)
  collapsing a box in one direction only.
- Font loading fallback measuring text before Vazirmatn/Inter arrives,
  then caching a wrong width (Blockly fields, canvas labels).
- `writing-mode` / `text-orientation` leaking from an icon or badge style.
- Zoom/scaling transforms (canvas zoom, Tauri window scale factor) making
  a container report a near-zero width for one frame and sticking.

Rules that prevent the whole class:

- Text containers get `min-width: 0` inside flex, `overflow-wrap: break-word`
  (never `break-all` on prose), and a sane `min-inline-size` floor for
  labels, chips, and sidebar text. One shared utility class set in
  `packages/ui`; no per-component improvisation.
- No fixed pixel width on any element containing user or locale text;
  use `max-width` + wrapping, or truncation with ellipsis + tooltip where
  truncation is truly intended (and then it must truncate, not wrap
  vertically).
- A lint/stylelint rule (or CI grep gate if stylelint is absent) forbidding
  `word-break: break-all` and `writing-mode: vertical-*` outside an
  explicit allowlist with a comment.
- Regression screenshot tests (stage 64): every main screen × fa/en ×
  light/dark × widths {1024, 1280, 1440} × text scale {100%, 125%} with
  long-string fixtures (longest fa label, longest en label, a long project
  name, a long block label). Plus a DOM assertion helper: no visible text
  node whose rendered height implies > 3 lines for a short label, and no
  element whose width < 2ch while containing > 4 characters of prose.
  Screenshots are reviewed artifacts in CI, diffs fail the build.

## 5. Copy rules (human, plain, no AI-marketing voice)

- Ban list (fa + en equivalents): "revolutionary", "seamless", "powerful
  yet simple", "unlock", "supercharge", "effortless", "cutting-edge",
  «انقلابی», «بی‌نظیر», «قدرتمند و در عین حال ساده», «تجربه‌ای متفاوت»,
  and any sentence that could appear in an ad. A CI grep gate enforces the
  list over locale files and README/About strings (allowlist only for
  changelog history, with justification).
- Every string answers one of: what is this, what happens if I click,
  what went wrong and how do I fix it. Short sentences. Concrete verbs.
- fa copy is natural spoken-leaning Persian, not translated-from-English
  formalese; en copy is plain and warm. Both reviewed as a pair; neither
  is the "original" the other must mirror word for word, but meaning and
  tone match, and locale key parity tests keep passing.
- Errors: say what happened, why (if known), and the next step. Never
  "Something went wrong." alone, never blame the user, never show a stack
  trace to a beginner (details behind a "details" disclosure).

## 6. Contracts and property-based tests (Rattle-style)

For every core boundary touched in v6, write the contract next to the code
and a property test that tries to break it:

- Format: `requires:` (preconditions the caller must guarantee) and
  `ensures:` (postconditions the function guarantees) in doc comments, plus
  runtime debug assertions where cheap. Rust: `debug_assert!` + doc
  contracts; TypeScript: a tiny `contract.ts` helper (`requires(cond, msg)`)
  used at module boundaries, stripped/no-op in release if it costs anything.
- Property tests: Rust `proptest` for IR/codegen/layout math; TypeScript
  `fast-check` for UI state machines, panel layout, text-measurement
  helpers, and migration. Properties to cover at minimum:
  - Layout: for any viewport ≥ 1024×640 and any panel state in the default
    set, canvas share ≥ 85% (or the state is explicitly user-pinned and
    labelled as such).
  - Text: for any string from the locale corpus and any container width in
    the supported set, no vertical-letter rendering (via the DOM helper).
  - IR/codegen: parse∘print round-trip, deterministic export (same input →
    byte-identical output), migration v(n)→v6 preserves block count and
    connections.
  - Undo/redo: any sequence of edits undone fully returns to the initial
    document; redo reapplies exactly.
  - DatabaseDesigner: any schema built visually exports a bot whose
    migrations create exactly those tables/columns (verified by running
    the exported bot's migration in CI against a temp DB).
- Shrinking must stay enabled; a failing property test is a bug report with
  a minimal case — fix the code, keep the seed in the regression corpus.

## 7. Performance and weak systems

- Budgets (CI-enforced, measured on the CI runner class used in v5, recorded
  in BENCHMARKS.md): cold start to interactive home, open a 500-block
  project, pan/zoom frame time with 1,000 blocks, export time for the
  largest example, installer size, idle RAM. Stage 60 records the v5
  baseline; v6 must not regress any budget by > 10% and should improve
  canvas frame time and start time; stage 67 does the deep work.
- Rust where it pays: IR validation, codegen, layout/measure hot paths,
  file IO/journal. Do not rewrite working TS for fashion; profile first,
  move the hot spot, keep the contract identical, prove with the bench.
- No new heavy dependency without a written justification in DECISIONS.md
  (size, licence, why stdlib/existing deps cannot do it).

## 8. Accessibility

- Full keyboard path for: open project, add block, connect, edit fields,
  run simulator, export, open/close every panel, jump to a problem.
  Visible focus everywhere; focus order follows the visual order in both
  RTL and LTR; Esc layering predictable.
- Contrast AA minimum for text (AAA where the palette allows), colour is
  never the only signal (icons/labels accompany block family colours and
  validation states).
- Reduced motion honoured globally (OS setting + in-app toggle), including
  canvas animations and tutorial highlights.
- Screen reader: canvas has a list/tree alternative view of blocks
  (existing a11y work must not regress), panels are labelled regions,
  sidebar help is reachable and announced politely on selection change.

## 9. Stages

- **Stage 60** — Truth audit & measurement harness: screenshot every main
  screen fa/en, hunt the vertical-letter class, audit copy, record perf
  baseline, build canvas-share + text-layout test harnesses.
  `docs/stages/stage-60.md`
- **Stage 61** — Full-screen canvas shell: slim top bar, slim right rail,
  canvas ≥ 85% measured, VSCode-like chrome, fa/en both correct.
  `docs/stages/stage-61.md`
- **Stage 62** — Floating/collapsible panels + contextual right sidebar
  (help, tips, problems, tutorial step), palette & inspector redesign.
  `docs/stages/stage-62.md`
- **Stage 63** — BotForge motion & identity system: lively animated UI,
  own identity, reduced-motion complete, identity-vs-Pythonia check.
  `docs/stages/stage-63.md`
- **Stage 64** — Vertical-letter bug class eradication: root-cause fixes,
  style guards, screenshot regression suite fa/en RTL/LTR.
  `docs/stages/stage-64.md`
- **Stage 65** — Human plain copy sweep fa/en, ban-list CI gate, creator
  corner in About, error-message rewrite.
  `docs/stages/stage-65.md`
- **Stage 66** — Beginner flow (max 3 choices everywhere), tutorials in the
  sidebar, DatabaseDesigner visual re-verification end to end.
  `docs/stages/stage-66.md`
- **Stage 67** — Rust/fast paths + weak-system performance: profiling,
  virtualisation, budgets tightened and CI-enforced.
  `docs/stages/stage-67.md`
- **Stage 68** — Contracts & property tests hardening, a11y deep pass,
  security/privacy sweep, full bug sweep.
  `docs/stages/stage-68.md`
- **Stage 69** — Release 6.0.0: real-artifact verification, screenshots,
  installer, checksums, honest notes, migration guide.
  `docs/stages/stage-69.md`

Auto-continue protocol: `docs/91-auto-continue-v6.md`.
Master prompt for the building agent: `prompts/master-prompt-v6.md`.
New agent skills for v6 live in `.opencode/skills/` (canvas-layout-guardian,
text-layout-regression, human-copy-editor, motion-identity,
contract-property-tester, visual-qa-screenshots) — use them in their stages.

## 10. Acceptance for v6 as a whole

- Canvas ≥ 85% of the editing area by automated measurement, fa + en.
- A beginner opens the app and sees ≤ 3 choices; first working bot
  unaided in ≤ 3 minutes in fa and en (timed walkthrough recorded).
- Zero vertical-letter rendering in the full screenshot matrix; the DOM
  text-layout guard runs in CI.
- No AI-marketing copy remains (ban-list gate green; human spot-check of
  home, editor, About, errors, README fa/en recorded in PROGRESS).
- Creator corner exactly `Amin · Telegram @mozrd`, small, end of About.
- DatabaseDesigner: build a schema visually, export, run migrations,
  bot works — evidence in CI + PROGRESS, no hand-written SQL.
- Perf budgets met or improved vs v5 baseline; reduced-motion and
  keyboard-only walkthroughs pass; property tests green.
- Release 6.0.0 published in the private repo with installer, checksums,
  fa/en notes, migration guide; signing limitations stated honestly if
  still unsigned. Every stage pushed + CI green + PROGRESS evidence.
