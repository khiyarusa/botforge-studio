# UI beauty system — cute, gorgeous, addictive in a good way

- Design tokens first: color per block family, spacing, radius, shadow, motion curves; light/dark and playful/professional themes.
- Blocks look like toys and read like sentences: chunky shapes, soft shadows, satisfying snap animation and sound (mutable), gentle celebration on first successful run.
- Menus are pictures plus words: big cards, icons, examples; search by plain sentence in English and Persian.
- Microcopy is human: "Your bot is alive" beats "Deployment succeeded". Errors apologize, explain and offer the fix button.
- Empty states, loading states and success states are designed, never blank. Mascot/guide character appears in tutorials and help, never blocks work.
- Motion is meaningful: blocks glow when running in the simulator, data flows are visible, transitions explain where things went. Reduced-motion mode respected.
- Beauty is measured: screenshot tests, contrast checks, RTL mirroring checks and beginner usability tests are release gates.

## Stage 21 — claymorphism and Scratch-true feel
- Design tokens now use 16–28px radii (`--radius-sm/md/lg/xl`) and layered clay shadows (`--shadow-clay`), with dark-mode gradients and pastel block families preserved; `@botforge/ui` contrast tests still require WCAG AA for every family and palette pair in all themes.
- Blocks have a soft drag lift, snap-glow on highlighted connections, insertion-marker outline, connect-pop animation and magnetic alignment (pure x/y alignment plus stronger Blockly snap radii). Gentle Web Audio connection/celebrate tones are optional and off by default (`gentleSounds` in Advanced → Motion).
- Large canvases use viewport culling (sync before first paint, cached sizes, 520px margin, threshold 80 top-level stacks) so 1,000–5,000-block projects paint only nearby stacks; minimap/tidy-up remain power tools behind Advanced, while block search also finds and jumps to existing blocks by label, type, id or field text.
- Micro-interactions: button/file-card squish, first-export confetti (disabled with reduced motion), progress creatures instead of spinners in checking/generating/update controls, and a dismissible non-blocking mascot for celebrate/hint/worry reactions.
- `FirstTenMinutes` tour card overlays the editor only while active: template → rename → safe break → one-click fix → simulate `/start` → export, with skip and persisted resume (`botforge.onboarding.v1`).
- EN/FA screenshot matrix expanded to 14 screens including light/dark and onboarding (see `docs/screenshots/screenshots.json`).
