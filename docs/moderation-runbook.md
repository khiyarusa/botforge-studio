# Community Moderation Runbook

This runbook explains how BotForge Studio handles reports for shared templates
and plugins. The moderation queue is local-first (`localStorage` key
`botforge.community.moderation.v1`); the same rules apply when a maintainer
reviews GitHub showcase submissions.

## Where reports come from

1. **In-app Report button:** every community card (curated, local template and
   local plugin) has **Report**. Users choose a reason (`spam`, `unsafe`,
   `stolen`, `broken`, `other`) and may add a short note (max 200 chars). Notes
   with links or secrets are rejected.
2. **GitHub showcase issues:** `Export to GitHub` opens a prefilled issue with
   label `community-showcase` and attaches a ZIP that contains only
   `template.json`, `README.md`, `LICENSE.txt` and `submission.json`.
3. **Maintainer observation:** suspicious packages discovered during review.

## Intake and triage (within 48 hours)

- Open **Community gallery → Reviews and moderation → Moderation queue**.
- Check the report reason, item, note and scan status. Duplicate pending reports
  for the same item+reason are merged automatically; queue cap is 100 pending.
- Reproduce safely: import the JSON in a clean local profile; never run unknown
  scripts, never paste tokens or open private URLs. The scanner blocks secrets,
  scripts, malware commands, obfuscated payloads and dangerous blocks before
  import.
- Classify severity:
  - **P0 — immediate block:** malware, phishing/credential theft, secret
    exposure, dangerous admin abuse. Use **Block item**, then remove local
    storage entries and notify maintainers privately.
  - **P1 — hide pending fix:** stolen content, broken/misleading template,
    repeated spam. Use **Hide item** while contacting the author.
  - **P2 — dismiss or advice:** unclear report, feature request, subjective
    rating. Use **Dismiss** and reply kindly.

## Actions

| Action | Effect | Storage |
| --- | --- | --- |
| **Dismiss** | Marks report `dismissed`; item stays visible | moderation queue |
| **Hide item** | Marks report `hidden`; item and its reviews are hidden from the gallery | moderation queue + hidden review status |
| **Block item** | Marks report `blocked`, hides item/reviews and records item in blocked list | moderation queue + `botforge.community.blocked.v1` |

Every action stores `resolvedAt` and shows a plain status message EN/FA.

## Evidence and confidentiality

- Keep only item id, name, reason, short note and timestamps. Never copy user
  tokens, private chats, phone numbers or secrets into reports, issues or
  commits.
- Reports and moderation notes are local; when escalating a GitHub issue,
  summarize the risk without personal data.
- Use `docs/09-security-privacy.md` for handling secrets: rotate immediately if
  a token was ever exposed, then block the package.

## Appeals and re-review

- An author may open a GitHub issue with the package id, fixed version and
  explanation. Re-run the scanner and signature verification; if clean, a
  maintainer can clear the local blocked entry (`botforge.community.blocked.v1`)
  and publish a new version. Version bumps are required for re-submission.
- Stolen-content claims require a link to the original and license evidence.
  If unclear, keep the item hidden until resolved.

## Weekly and release review

- Review pending reports before every release (checklist item in
  `docs/24-release-checklist.md`).
- Verify limits still hold: 24-hour review cooldown, duplicate/unsafe review
  rejection, 3 ratings/minute burst limit, 20 visible reviews/item, 100 pending
  reports cap.
- Confirm `scripts/a11y/axe_checks.mjs` still scans the community gallery and
  trust dialog, and that signed/unsigned trust tests are green.
- Record recurring abuse patterns and scanner gaps in `BUGLOG.md` and
  `DECISIONS.md`; add regression tests before changing rules.
