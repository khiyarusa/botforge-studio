# Restore Drill — Projects, Bot Data and Encrypted Backups

Goal: prove that backups can be restored after a wipe, with the right
passphrase, and that wrong passphrases/corrupt files fail safely.

## Automated drill (CI)

```bash
node scripts/audit/restore_drill.mjs
```

The script decrypts `fixtures/backup/restore-drill.backup.json` with the
documented drill passphrase (`botforge-restore-drill`), validates the restored
project document (`format = botforge-project`, IR blocks), verifies that a
wrong passphrase is rejected, and prints:

```json
{
  "ok": true,
  "encrypted": true,
  "kdf": "PBKDF2-SHA256",
  "iterations": 120000,
  "restoredProjects": [
    { "id": "welcome-tests", "name": "Welcome test bot", "blocks": 3 }
  ],
  "wrongPassphraseRejected": true
}
```

Regenerate the fixture from a project file with:

```bash
node scripts/audit/restore_drill.mjs --generate
```

The CI docs job runs this drill on every push (`Automated encrypted restore drill`).

## Studio drill

1. Open a project → toolbar **Backup center** (save icon) or **Advanced → Backup center**.
2. Enter a passphrase (4+ chars) and press **Create project backup** — the
   encrypted `botforge.backup.v1` JSON is downloaded and filled into the editor.
3. Press **Run restore drill** — verifies collect → encrypt → decrypt → parse
   without modifying live projects.
4. To restore for real: paste/load the backup JSON, choose **Merge** or
   **Replace all projects**, enter the passphrase if encrypted, press
   **Restore projects**. A status message lists restored project names.

## Bot data restore drill

1. In the deployed bot, keep `BOTFORGE_ADMIN_TOKEN` in the environment.
2. Open Backup center → Bot data backup: enter base URL + admin token (kept in
   memory), press **Download bot backup** (`GET /admin/api/backup`).
3. Optionally encrypt the stored JSON in the editor, then press **Restore bot
   data** (`POST /admin/api/restore`) to restore variables and tables; the bot
   validates shape and ignores invalid entries.
4. Generated bot tests assert backup → restore round-trip, invalid JSON
   rejection and custom restore data across Python/TypeScript/Rust.

## Failure cases covered by tests

- Wrong passphrase → clear `wrong-passphrase` error, no project changes.
- Encrypted backup without passphrase → `passphrase-required`.
- Invalid format/JSON or corrupted project document → `invalid-format` /
  `invalid-payload`, no partial restore.
- Replace mode removes documents for projects absent from the backup and keeps
  restored projects; merge mode keeps existing unmentioned projects.
- Scheduled backups retain the newest 3 envelopes locally and never store
  passphrases or admin tokens.
