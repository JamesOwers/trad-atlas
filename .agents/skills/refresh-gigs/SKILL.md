---
name: refresh-gigs
description: Review saved listings or diagnose the daily public cache.
---

## Inputs

Act IDs, date horizon, festival programmes and official diaries.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Check official bills, venue, date, cancellations and status. Distinguish festival spans from sets. Confirm namesakes and shared bills.
2. Run `uv run --locked trad-atlas report live-coverage`. For each new active act, work from the calendar anniversary one year ago through yesterday, then today through the next anniversary inclusive. Include festivals still running. For a wider archive audit follow the five-calendar-year guidance in docs/maintaining.md. Search official diaries, promoters, venues and festivals alongside Songkick history and Bandsintown. A solo billing needs its own evidence even when a band member shares the name.
3. Check data/events, data/gigs and data/live.json before adding anything. Save standalone historical bills in data/gigs/<start-year>.json, calendar listings in data/events/<start-year>.json and reviewed festival editions in data/live.json. Retain elapsed calendar rows. Match date, room, town, aliases and separate showtimes. Keep billed and confirmed performances distinct. Do not copy an edition’s whole date range onto a single set. Check pins against data/reference.json.
4. In data/research.json set reviewed to the research date, source to a recurring page and daily to the appropriate method. Keep archive and calendar links where verified. An individual ticket page belongs on its event. Active mapped acts already participate in MusicBrainz discovery. A supported diary parser can add listings. A monitor flags changes for review. Manual sources need follow-up. Archive and calendar links alone do not enable imports.
5. Test new formats in src/trad_atlas/diaries.py with fixtures for adjacent shows, changed or cancelled listings and unrelated acts. Register the method in src/trad_atlas/research.py. Run `uv run --locked trad-atlas refresh gigs --dry-run`. Check the source results, including missing or duplicate dates, rather than relying on the job exit code.
6. Regenerate `uv run --locked trad-atlas report live-coverage > docs/coverage.md`. Compare resolved bills with the previous report. Explain changes, empty periods and unavailable sources. Keep older sourced history. Leave gigs2026 alone when updating activity.
7. After an authorised merge, inspect the refresh workflow and that act’s entry in watch.json on event-data. Check the URL, date, errors, held changes, stale data and elapsed history. Compare parsed rows with saved listings and events.json. A fully matched diary may publish zero extra dates. Review the evidence before promoting historical rows. Never commit raw responses or replace a failed feed by hand.

## Output

A listing PR or diagnostic report separating curated data from the event-data cache.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Verify date filters, map pins, calendar exports and offline fallback.

## Human review

Escalate conflicting dates or feed format changes. Leave publication to the scheduled workflow.
