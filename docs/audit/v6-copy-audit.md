# v6 copy audit (stage 60 worklist for stage 65)

Plain-language and ban-list (docs/90 section 5) scan over `apps/studio/src/locales/en.json`, `fa.json`, `README.md`, `README.fa.md`. **Stage 65 status: closed** — every item below was rewritten, the About screen and creator corner were added, and `scripts/audit/check_ban_list.mjs` now enforces the list in CI. See `docs/94-copy-sweep.md` and `docs/screenshots/v6-about/`.

## Ban-list matches

| File:line | Locale/key | Text | Why flagged |
|---|---|---|---|
| `apps/studio/src/locales/en.json:4` | `app.tagline` | Snap blocks. Ship a serious bot. | /\bserious bot\b/i |
| `apps/studio/src/locales/en.json:5` | `app.homeEyebrow` | Your cozy bot workshop | /\bcozy\b/i |
| `apps/studio/src/locales/en.json:7` | `app.homeSubtitle` | Pick a big card to start. No code, no stress — just blocks. | /\bno stress\b/i |
| `apps/studio/src/locales/en.json:1911` | `community.curatedShopName` | Cozy corner shop | /\bcozy\b/i |
| `README.md:7` | README | **Snap blocks. Ship a serious bot.** BotForge Studio is an open-source Windows 10/11 studio where people with zero programming knowledge build advanced Telegram bots with cute, Scratch-like blocks — then export clean, engineered, runnable projects in **Python, TypeScript, or Rust**. | promotional / ban-list voice |

## Additional AI-marketing / brochure-voice candidates

| File:line | Key | Text | Note |
|---|---|---|---|
| `apps/studio/src/locales/en.json:4-7` | `app.tagline`, `homeEyebrow`, `homeSubtitle` | “Snap blocks. Ship a serious bot.” / “Your cozy bot workshop” / “Pick a big card to start. No code, no stress — just blocks.” | Ad-like tagline and reassurance marketing; rewrite as plain description of what the screen does. |
| `apps/studio/src/locales/en.json:1911` | `community.curatedShopName` | “Cozy corner shop” | Marketing adjective in a template name. |
| `apps/studio/src/locales/en.json` (`examples.title`, `examples.subtitle`, `cards.examplesDescription`) | `Cute examples` / `Peek at cute bots you can try` | Cute is repeated as a brand adjective instead of describing the examples. |
| `apps/studio/src/locales/fa.json` equivalents of the keys above | fa mirror | Review together with EN for tone parity in stage 65. |
| `apps/studio/src/components/HomeView.tsx:100+` | Home hero | Renders tagline + eyebrow + subtitle together; stage 65 trims to one plain line. |
| `README.md:7` | README intro | “cute, Scratch-like blocks — then export clean, engineered, runnable projects” | Brochure adjectives plus long clause; rewrite human and direct. |
| `README.fa.md` intro | README fa | Mirror rewrite with natural Persian in stage 65. |

## About screen and creator corner

- There is no About screen yet in v5; stage 65 adds it with the exact discreet creator corner `Amin · Telegram @mozrd` at the very end, nowhere else.
- Onboarding strings reviewed in `apps/studio/src/locales/*.json` (`onboarding.*`, `learning.*`): no banned phrase currently, but long helper sentences in the >18-word list (`docs/audit/v6-copy-audit.json` `longCopy`) are queued for shortening.

## Error copy baseline

- Error catalog already says what happened + next step in EN/FA (`validation.codes.*`, `editor.projectErrors.*`); stage 65 rewrites any lone “Something went wrong”-style strings and verifies the ban-list CI gate.
