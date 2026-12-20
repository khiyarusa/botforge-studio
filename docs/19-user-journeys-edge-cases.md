# User journeys and edge cases — think of every move

Every stage must be tested against these journeys. A feature is not done until its failure paths are as friendly as its success path.

## First minutes
- First launch: language choice (English default, Persian one tap), theme, font size; skippable, changeable later, never a wall of forms.
- Empty state teaches: one big "Make my first bot" path, templates, and a 60-second interactive taste. No blank canvas paralysis.
- Returning user: recent projects, autosave recovery, "continue where you left off", update notes in plain language.

## Building
- Dragging the wrong block: it refuses kindly, shows why and suggests the right block.
- Huge projects: 5,000+ blocks stay smooth; search, minimap, collapse, groups, bookmarks and "find where this variable is used".
- Accidents: undo/redo everywhere, version history, deleted-block trash, crash and power-loss recovery, corrupted project file repair with a clear report.
- Mixed Persian/English/emoji/code text: bidi-safe editing, no reversed punctuation, correct numbers and dates.
- Copy-paste between projects, duplicate bots, rename safely, refactor variables/functions with preview.

## Testing and export
- Simulator covers: new user, banned user, admin, group, channel, payment success/failure, flood limits, Telegram downtime, slow network, huge files, long texts, empty inputs, spam attacks.
- Wrong or revoked token: detected before export, explained simply, never printed in logs.
- Export to a folder without permission, full disk, antivirus interference, missing Python/Node/Rust: each has a guided fix, not a stack trace.
- Generated bot under load: queue backpressure, graceful degradation, restart without losing state or double-sending.

## Living with the bot
- Updates to studio, packs and Bot API never break old projects; migrations are previewed and reversible.
- Backup/restore, moving to a new PC, sharing a project without secrets, handing over to a programmer.
- Accessibility: keyboard-only building, screen-reader labels, high contrast, reduced motion, large text.
- Offline: everything except deployment and AI works offline; sync is optional and conflict-safe.
