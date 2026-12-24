# BotForge Motion & Identity System (v6 stage 63)

Motion in BotForge answers one question: **what just changed?**
It is never ambient decoration, never a delay, and never a prerequisite for
state to update. If an animation is interrupted or disabled, the final state
appears immediately.

## Principles

1. **Motion = change.** Blocks settle when placed, wires draw when connected,
   the Run button pulses once when the bot becomes ready, and a small spark
   appears at the block that actually worked in the simulator.
2. **Short and interruptible.** UI chrome stays at or below **240 ms**
   (`MAX_CHROME_MOTION_MS` in `apps/studio/src/v6/motion.ts`). Every class
   cleanup is timer-guarded and cancellable; interrupting a run always lands
   in a terminal state with no class left behind.
3. **Compositor-friendly.** New animations use `transform`, `opacity` and
   short `filter`/drop-shadow only; no layout reads/writes in animation frames
   and no dependency was added for motion.
4. **Quiet where reading matters.** No motion on body copy, error messages,
   validation text, sidebar help text while reading, or the editor canvas
   background. Motion never blocks input or steals focus.
5. **Two ways to turn it off.** The OS `prefers-reduced-motion: reduce` media
   query and the in-app **Motion** setting (`on` / `reduced` / `off`) both
   disable travel, springs and canvas animation classes. State changes remain
   instantly visible.
6. **Once, not looping.** Home entrance stagger runs once per visit. The Run
   pulse fires once on the ready transition. Panels slide/fade only when
   opened. Only a single gentle glow on a valid target may repeat while a drag
   is happening, and it stops when the drag ends.

## Durations, easings and springs

| Token | Value | Use |
|---|---:|---|
| `--motion-fast` | 140 ms | Hover/press chrome, drag dim transitions |
| `--motion-base` | 220 ms | Panel content, wire draw, home entry |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances and fades |
| `--ease-bounce` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Short spring settle only |
| `MOTION_DURATIONS.blockLandMs` | 240 ms | Block land spring-settle |
| `MOTION_DURATIONS.wireDrawMs` | 220 ms | Wire draw-on-connect |
| `MOTION_DURATIONS.targetGlowMs` | 180 ms | Valid-target glow while dragging |
| `MOTION_DURATIONS.runPulseMs` | 240 ms | One Run-ready pulse |
| `MOTION_DURATIONS.sparkMs` | 240 ms | Success spark at executed block |
| `MOTION_DURATIONS.panelMs` | 200 ms | Floating panel slide/fade |
| `MOTION_DURATIONS.helpFadeMs` | 180 ms | Sidebar help crossfade |
| `MOTION_DURATIONS.homeStepMs` | 45 ms | Home entrance stagger step |
| `MOTION_DURATIONS.highlightGlideMs` | 220 ms | Tutorial highlight glide-in |

## Implemented moments

- **Block land spring-settle** — `botforge-block-land` on the created SVG root.
- **Wire draw-on-connect** — `botforge-just-connected` now draws connection
  paths (`v6-wire-draw`) in addition to the short cluster pop.
- **Valid-target glow / dim-invalid** — while dragging, non-dragged blocks
  and idle connection paths dim to 76% / 30% opacity; the highlighted valid
  target stays bright with a 180 ms glow pulse.
- **Run-ready single pulse** — `botforge-run-ready-pulse` fires once when the
  project first becomes valid with at least one block.
- **Success spark** — simulator actions with `ok: true` dispatch the block id
  and a small `botforge-success-spark` plays on that block (never full-screen
  confetti).
- **Panel slide/fade + sidebar help crossfade** — floating panels and palette
  enter with a 200 ms slide/fade; help content crossfades on selection change.
- **Home entrance stagger** — primary CTA + two choices enter once with a
  0/45/90 ms stagger.
- **Tutorial highlight glide** — `tour-highlight` settles onto its target
  with a 220 ms glide before the gentle outline pulse.

## Reduced motion and the state machine

`apps/studio/src/v6/motion.ts` defines the total settings state machine:

- `normalizeMotionSetting(value, legacyReduceMotion)` maps any persisted value
  to `on | reduced | off`; legacy `reduceMotion: true` migrates to `reduced`.
- `effectiveMotion(setting, osPrefersReducedMotion)` maps OS reduce to
  `reduced`, while explicit `off` stays `off`.
- `beginMotion / advanceMotion / interruptMotion / finishMotion` model an
  animation run; `interruptMotion` and `finishMotion` are terminal and always
  release the class. Property tests cover 500 random timings.
- `playMotionClass` is a no-op when motion is not fully on and always removes
  the class on timeout or cancel.

`App` writes `data-motion` and `data-reduced-motion` on `<html>`. CSS disables
the new animations under `data-reduced-motion="true"`, `data-motion="reduced"`,
`data-motion="off"` and `@media (prefers-reduced-motion: reduce)`.

## BotForge identity — deliberately not Pythonia

| Area | BotForge v6 identity | Deliberately different from Pythonia v6 |
|---|---|---|
| Palette | Warm paper `#fff8f2` / deep plum `#171224`, violet primary `#5b3fd6`, coral accent `#ff8f70`, plus the existing pastel block-family colours | No cool blue-purple gradient canvas or neon glass surfaces; colour belongs to block families and clay surfaces |
| Shapes | Soft clay corners (`0.8–1rem`), pill actions, tactile inset-top highlight + bottom clay edge shadows | No sharp glass cards or generic rounded-rectangle dashboard look |
| Icons & mascot | Rounded-stroke custom icon family plus the BotForge mascot/creature | No borrowed Pythonia shapes or asset set |
| Layout | VSCode-like slim 44 px top bar, 48 px physical-right contextual rail, floating collapsible panels, measured ≥85% editing canvas | Canvas-first studio shell, not a marketing landing/dashboard layout |
| Motion | Settle, draw, spark: block lands, wire draws, one Run pulse, small spark at the block that worked | No ambient full-screen particle/confetti show as the signature moment; motion stays tied to editor state changes |
| Copy | Plain human fa/en, no brochure voice | No slogan-led marketing voice |

Screenshot evidence lives in `docs/screenshots/v6-motion/` and the existing
v6 shell/panel folders.
