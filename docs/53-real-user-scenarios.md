# Stage 48 — Bug Fixing Sweep II + Real-User Scenarios

## What shipped
- **10 scripted zero-knowledge scenarios** in `quality/v4-real-user-scenarios.test.ts`, validated IR + end-to-end simulator/scenario runner:
  1. welcome bot menu buttons, 2. shop daily/shop/buy/bag, 3. quiz question/answer/reward, 4. channel queue/stats, 5. group rules/join guard, 6. booking times/book, 7. assistant offline-safe ask, 8. score game play/add/rank, 9. feedback message thanks, 10. poll `/start` + `[poll]` scenario pass.
- **Audit closure:** all P1/P2 items V4-01..V4-08 closed in stages 41–47; P3 V4-09 (icon-only theme toggle) and V4-10 (snap cue) fixed in stage 46. No open P0/P1/P2 items.
- **Accessibility pass:** EN/FA locale parity (0 errors, 86 community strings each), plain-language audit ok, axe pages cover home/settings/editor/keyboard/quests/export/deploy/community (CI), reduced-motion rules tested in stages 42/46/47.
- **Fresh-install CI:** Windows workflow performs clean silent NSIS install, first-bot/export smoke (headless CLI release smoke), drag/usability/quest walkthroughs, and now clean silent uninstall verification + app data cleanup.
- **Regression:** new scenario test 10/10; existing suites unchanged.

## Verification
- `vitest run src/quality/v4-real-user-scenarios.test.ts` 10/10 green.
- `node scripts/i18n/check_locales.mjs` ok; `node scripts/audit/plain_language.mjs` ok.
- Windows install/uninstall steps added to `.github/workflows/windows-build.yml`.
