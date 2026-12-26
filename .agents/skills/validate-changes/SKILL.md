---
name: validate-changes
description: Choose and run checks for an atlas change.
---

## Inputs

Diff, acceptance criteria, supported URLs and expected data changes.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Run `uv run --locked pre-commit run --all-files` for contracts, typing, lint and formatting. Inspect generated drift.
2. Run `uv run --locked just test` with Chrome or CHROMIUM_PATH and `uv run --locked just build`. Review coverage and evidence for data changes.
3. In `uv run --locked just dev` exercise phone and desktop selection, zoom, filters, calendar links, keyboard, back navigation, network branches and Undo. Check opt-out and location redaction.
4. Check same-day entries share one dated section. Follow the new links from What’s new, verify About counts against the generated catalogue and check provider dates. After an authorised release, check the deployed pages and affected feeds separately.

## Output

Report commands, browser widths, expected differences, failures and untested paths.

## Validation

Inspect web/dist for private inputs and verify the /trad-atlas/ base path. Use the migration comparison only against a trusted legacy checkout.

## Human review

Report unresolved regressions and request review before deployment.
