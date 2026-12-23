# Stage 46 — UX Polish & Tidy Design System

## What shipped
- **Labels beside icons:** Header theme toggle now shows a visible Light/Dark label (EN/FA) while keeping its descriptive accessible name; min 44px targets for header/icon buttons.
- **Magnetic snap feel:** `magneticFeedback` + `SNAP_SETTLE_CLASS` add a spring settle animation on snapped blocks with reduced-motion opt-out; audio remains optional and off by default (`gentleSounds: false`).
- **Design tokens single source of truth:** `spacingScale`, `radiusScale`, `shadowScale` exported from `@botforge/ui` and verified against `tokens.css`; themes light/dark/high-contrast and motion tokens covered by `design-system.test.ts`.
- **Screenshot review pack:** `docs/review/v4/` with curated EN/FA light/dark key screens and review checklist for the owner.
- **RTL & touch checks:** Persian labels verified in Header test; stage 41 mode simplification preserved.

## Verification
- `Stage46DesignPolish.test.tsx` 3/3 green (visible labels, Persian, magnetic cue + reduced motion CSS).
- `canvas-feel.test.ts` green; `packages/ui` design-system test 2/2 green.
- `tsc --noEmit`, prettier, eslint clean on changed files.
