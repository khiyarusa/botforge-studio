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
