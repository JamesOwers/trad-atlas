---
name: add-act
description: Research and promote a band or solo project onto both atlas maps.
---

## Inputs

Candidate name, listening examples, public sources and the feature issue.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Search data/acts, data/musicians and data/reference.json for names, aliases and existing relatedActs. Verify identity with official credits and a second distinguishing detail. Keep person and act IDs distinct.
2. Reuse a related ID on promotion and remove only its relatedActs entry. Keep all existing credits. Otherwise choose a permanent lowercase hyphenated ID. Use an existing act file for field names and assign the next unused order.
3. Listen to representative recordings. Compare neighbours on vocal emphasis and electronics, write a short editorial note and verify recording and search links. Cite the formation place, or qualify the best supported alternative. Set region indices and check pin coordinates. Ireland covers the island.
4. Check Songkick and Bandsintown independently. Preserve display rounding and observation dates. Search official gigs, venue and festival bills. Save dated rows in data/events by start year. Leave missing counts null.
5. Set the act’s source and daily check in data/research.json. Test extraction and review coverage as described in docs/maintaining.md. Research personnel through biographies and credits. Add verified people, credit groups and dated references to data/musicians, data/credits.json and data/sources/catalogue.json. Separate guests from members.
6. Add an exact ./#id link to web/changelog.html. Update relevant coverage assertions and counts. Run `uv run --locked trad-atlas validate --act ID` with the chosen ID.

## Output

A focused PR with sources, listening rationale, unresolved gaps and before/after counts.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Open both maps via `uv run --locked just dev`. Verify origin, nearest neighbours, network links, sources and listening links on phone and desktop. Exercise promotion without publishing via `uv run --locked pytest -k add_act_dry_run`.

## Human review

Leave ambiguous candidates as research leads. Ask a human to review identity, placement and evidence before merging.
