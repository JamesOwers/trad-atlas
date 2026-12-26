---
name: research-musicians
description: Add or correct musician identities and sourced observations.
---

## Inputs

Act ID, musician names and source URLs.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Check aliases, solo projects and namesakes. Allocate a distinct m- ID only for a verified person.
2. Put public biography facts and their source keys in data/musicians/<id>.json. Record exact URLs and review dates in data/sources/catalogue.json. Separate newly checked references from older ones.
3. In data/credits.json group only observations with shared scope, source, type and dates. Keep instruments and roles specific to each player. Separate historical, former, touring, live, guest and recording work. Keep distinct stints.
4. Use YYYY, YYYY-MM or YYYY-MM-DD. Use at for observations and start/end for boundaries. Keep disputed bounds null and explain conflicts in scope. Do not infer departure or continuity.
5. Link a solo act to the same m- identity used by its bands. For a composition credit, name the tune and release in scope, set the composition role and leave instruments empty unless performance is documented. Check All credits and Membership only separately.

## Output

A PR with evidence per observation and a list of unresolved leads.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Verify profile links, namesakes, timelines and network paths.

## Human review

Stop on ambiguous identity or unsupported membership. Request a human evidence review.
