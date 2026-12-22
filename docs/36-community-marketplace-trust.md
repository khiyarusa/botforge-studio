# Stage 28 — Community & Marketplace Trust

Stage 28 makes sharing safe and accountable: templates and plugins are scanned
and can be signed, permission disclosure is mandatory before use/install,
reviews and ratings have anti-spam limits, reports feed a local moderation
queue, remixes keep lineage credit, licenses are explained in plain language,
and showcase submissions export to GitHub in one click.

## 1. Signing, malware scanning and trust gates

- **Template signatures:** `TemplatePackage` supports optional
  `signature: { algorithm: "ECDSA-P256-SHA256", keyId, value }` signed over the
  canonical JSON payload without `signature` (`canonicalTemplatePayload`).
  `verifyTemplateSignature` uses WebCrypto ECDSA P-256 against trusted keys
  (`DEFAULT_TRUSTED_PLUGIN_KEYS`, including `botforge-sample` and
  `botforge-community`). The committed signed fixture
  `fixtures/community/signed-template.json` verifies as `valid`; tampered,
  malformed, unknown-key and unsigned packages are handled distinctly
  (`invalid` blocks, `unknown-key`/`unsigned` require explicit trust). The
  private signing key is never committed.
- **Plugin install policy:** `verifyPluginInstallPolicy` (`packs/registry.ts`)
  scans raw JSON, validates the manifest, verifies the ECDSA signature for v2
  and blocks invalid signatures, unsupported checks and malware. Unsigned or
  unknown-key plugins return `needsTrust: true` and cannot install without an
  explicit checkbox — PackManagerDialog now always shows permission disclosure
  and requires `I reviewed the scan and trust this unsigned item.` for unsigned
  packages. Shared community plugins use the same trust dialog.
- **Malware scanning:** `community/model.ts` adds `malware` patterns
  (`powershell -enc`, `cmd /c`, `rm -rf /`, `curl|wget … | sh`, `child_process`,
  `os.system`, `subprocess.Popen/run/call`, `eval(atob/base64)`,
  `Invoke-Expression`, `mimikatz`, `nc -e`, `base64 -d | sh`) and
  `obfuscated` patterns (long hex/percent escapes and long base64 blobs) on top
  of the existing secret/script/unsafe-URL checks. Findings carry plain EN/FA
  messages (`community.errorCodes`).
- **Permission disclosure:** `templatePermissions(ir)` derives plain permission
  codes (`messages`, `network`, `payments`, `storage`, `admin`, `ai`,
  `automation`) from block families. Before a template is used, imported,
  shared/published or a plugin is installed, the trust dialog shows the scan
  result, signature status, permissions list, remix lineage and a required
  trust checkbox for unsigned packages. Unsigned/unscanned items can never be
  added, published, installed or used silently.

## 2. Ratings, reviews, reports and moderation

- **Reviews (`community/trust.ts`):** author 2–40 chars, text 4–280 chars,
  1–5 stars; links, secrets, scripts and banned spam words are rejected
  (`unsafe`); one review per item per device per 24 hours
  (`rate-limited`); identical text is rejected (`duplicate`); max 20 visible
  reviews per item (`limit`); blocked items reject reviews (`blocked`). Reviews
  are stored in `botforge.community.reviews.v1`, hidden reviews are excluded
  from display and moderated items hide their reviews.
- **Ratings anti-spam:** `rateItemWithLimit` + `checkRatingBurst` limit star
  taps to 3 per item per minute (`rating-rate-limited`) while keeping the
  deterministic `rateItem` math (`rate log` in
  `botforge.community.rate-limit.v1`).
- **Reports and moderation queue:** any card has a **Report** button with
  reasons `spam | unsafe | stolen | broken | other` and optional 200-char note.
  Reports are deduplicated per item+reason while pending, capped at 100 pending
  and persisted in `botforge.community.moderation.v1`. The **Moderation queue**
  lists pending reports with **Dismiss**, **Hide item** and **Block item**;
  resolutions are stored with timestamps, hide removes the item + its reviews
  from the gallery, block additionally records the item in
  `botforge.community.blocked.v1`. Runbook: `docs/moderation-runbook.md`.
- **Moderation runbook committed:** `docs/moderation-runbook.md` documents
  triage, evidence handling, actions, appeals, escalation and periodic review.

## 3. Remix lineage and license picker

- **Lineage:** templates can carry `lineage: { parentId, parentName,
  parentAuthor, parentVersion, parentLicense }` (validated and scanned). When a
  project created from a community template is shared again,
  `lineageForSource` attaches the parent credit automatically; cards, trust
  dialog, share preview and shared package show **Remix of <name> by <author>
  (<license>)**. Lineage is included in local storage and GitHub showcase
  exports.
- **License picker:** the share form offers MIT OR Apache-2.0, MIT, Apache-2.0
  and CC BY 4.0 with plain-language EN/FA summaries (`LICENSE_OPTIONS`). The
  chosen license is stored in the package and verified by validator length
  rules (2–40 chars for compatibility).

## 4. Showcase: featured bots, monthly challenge, GitHub export

- **Featured this month:** `featuredTemplates()` deterministically rotates three
  curated bots each month with a monthly-challenge pick badge; a spotlight
  section renders them with trust-aware use buttons. The monthly challenge card
  remains in the showcase section (`monthlyChallengeKey`).
- **One-click GitHub export:** `buildGitHubShowcaseExport(pkg)` builds a safe
  ZIP (`fflate`) with `template.json`, `README.md`, `LICENSE.txt` and
  `submission.json` (format `botforge.showcase.v1`, no secrets) plus a
  pre-filled GitHub issue URL (`labels=community-showcase`). The share preview
  **Export to GitHub** button downloads the ZIP and opens the issue link; tests
  assert the ZIP signature, filenames, lineage credit and encoded URL.

## 5. Evidence & gates

- **Tests:** new `community/trust.test.ts` (9 tests: signatures, malware,
  permissions, lineage, plugin policy, reviews/anti-spam, ratings bursts,
  reports/moderation, showcase export) and `community/trust-ui.test.tsx`
  (6 tests: official trust dialog, signed import/use, unsigned trust gate +
  rate-limited reviews, report/moderation block, license/lineage/GitHub export,
  signed plugin install); updated `CommunityView.test.tsx` and
  `packs-ui.test.tsx` to prove no silent unsigned install. TS total **315**
  (302 studio in 79 files + 8 UI + 4 blocks); Rust unchanged **77**.
- **a11y:** axe-core now scans community gallery and trust dialog EN/FA — **17
  screens, 0 serious/critical** (`docs/bench/a11y-report.json`); caught and
  fixed visible-label/accessible-name mismatches on community buttons
  (BL-022).
- **Screenshots:** **52 PNGs** in `docs/screenshots/` — new
  `en-community`, `en-community-trust`, `fa-community`, `fa-community-trust`
  with RTL and Persian text checks.
- **Budgets:** 5 chunks, entry 150,980 B gzip, total JS 487,690 B gzip, CSS
  22,661 B gzip, largest raw 829,304 B — all under stage 19 budgets.
- **CI:** existing Linux + Windows workflows cover the new unit/UI tests,
  axe community scans and 52 screenshots; no secrets or private keys committed.
