# The complete guide — learn inside the app

- Layer 1, in-app: interactive lessons, guided highlights, playable examples, challenges, badges, "explain this" on every block/error/setting.
- Layer 2, built-in help: searchable offline manual in English and Persian, with screenshots and short animations, versioned with the app.
- Layer 3, public docs site: full reference for every block, template gallery, cookbook recipes ("build a shop", "guard a group", "run a quiz"), API/export reference and migration guides.
- Every block ships with: plain description, example, common mistakes, related blocks and a mini-lesson. No undocumented block may merge.
- Learning paths by goal and by age/confidence; progress syncs optionally; teachers can assign projects and see progress later.
- Guide quality is tested like code: broken links, stale screenshots and untranslated strings fail CI.

## Stage 21 — First 10 minutes tour
- The home page has a **First 10 minutes** card. A first click creates a real Welcome template project and starts a six-step tour: pick template → rename → break safely → fix → simulate `/start` → export.
- Break safely empties the welcome menu text; Project check explains the `ir.field_empty` error in plain EN/FA and the mascot shows a gentle worried reaction. **Fix it for me** restores the original text with one click and live validation returns to “Everything looks good!”.
- The simulator's tour button sends `/start` and runs the steps immediately so a beginner sees “Welcome! Pick an option.” with buttons; the export step opens the export dialog and marks the tour complete.
- Progress is stored in `botforge.onboarding.v1` after every step. Leaving and reopening the app shows **Continue your tour — step N of 6** on the home card and resumes the exact step/project. **Skip tour** ends it cleanly without deleting the project; the project is a normal editable bot afterwards.
- Safety: the tour never touches a real token, chat or writable export folder; everything runs against the template and local simulator. `docs/usability/stage-21-usability.md` documents the automated beginner walkthrough.

## Stage 22 — live quests and contextual coaching
- The Learn page now has a **Mini quests** map above the six-lesson path: XP level bar, earned/locked badge shelf (Hello Star, Button Builder, Tiny Shopkeeper) and quest cards with start/continue/replay state.
- Starting a quest creates a real project (Welcome, blank or Mini shop), pauses any active lesson, and opens the quest coach over the editor. Info steps point at the exact glowing UI; wait steps watch the real simulator or canvas and only advance on the right action. Wrong commands/blocks show a gentle adaptation message (“You tried …; send /start instead”) without losing progress, and **Do it for me** performs the real action with one click.
- The **Example gallery** in Examples now has 22 complete bots with Try and Remix actions and an attached guided tour for every bot. Remix creates a fresh project copy and starts the same tour; completion awards 10 XP and marks the card as “Tour complete”.
- Contextual hints live on the mascot: blank projects offer **Add a start block**, missing sockets offer **Add a text/number/… block** and connect it automatically, empty/invalid fields offer **Auto-fix** (for example restoring `/start`), wrong-type connections offer a compatible helper block, and warnings offer **Show me** to jump to the block. Hints clear automatically when the project becomes healthy.
