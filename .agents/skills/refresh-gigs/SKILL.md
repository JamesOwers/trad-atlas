---
name: refresh-gigs
description: Review saved listings or diagnose the daily public cache.
---

## Inputs

Act IDs, date horizon, festival programmes and official diaries.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Check official bills, venue, date, cancellations and status. Distinguish festival spans from sets. Confirm namesakes and shared bills.
2. Deduplicate by act, date and venue or festival. In data/events/<year>.json retain past rows, source links, country and notes. Use start year and verified area or venue pins. Keep the agreed horizon.
3. Run `uv run --locked trad-atlas refresh gigs --dry-run`. Inspect counts. Check retries, partial success and total failure. Never replace a cache after total failure or commit raw responses.

## Output

A listing PR or diagnostic report separating curated data from the event-data cache.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Verify date filters, map pins, calendar exports and offline fallback.

## Human review

Escalate conflicting dates or feed format changes. Leave publication to the scheduled workflow.
