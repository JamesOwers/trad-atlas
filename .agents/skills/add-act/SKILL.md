---
name: add-act
description: Research and promote a band or solo project onto both atlas maps.
---

## Inputs

Candidate name, listening examples, public sources and any linked issue.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Search data/acts, data/musicians and both related-act lists (data/reference.json and data/live.json) and data/research.json for names, aliases and existing IDs. Verify identity with official credits and a second distinguishing detail. Keep person and act IDs distinct.
2. Reuse a related ID on promotion and remove the old entry from the list that owns it (reference.relatedActs or live.related). Keep every credit, bill, listening link and research record. For a solo project, connect the act to the existing musician with a sourced solo credit. Otherwise choose a permanent lowercase hyphenated ID. Use an existing act file for field names and assign the next unused order.
3. Use representative recordings. Distinguish what you heard from what credits or reviews support. Compare neighbours on vocal emphasis and electronics, write a short editorial note and verify recording and search links. Cite the formation place, or qualify the best supported alternative. Set region indices and check pin coordinates. Ireland covers the island.
4. Follow [update-audience](../update-audience/SKILL.md) and [research-musicians](../research-musicians/SKILL.md). Check provider identities independently. Separate guests, composers and touring players from members. Follow [curate-listening](../curate-listening/SKILL.md) for individual picks and mix links.
5. Follow [refresh-gigs](../refresh-gigs/SKILL.md). For each new active act, search at least the preceding 12 months and the next 12 months, register a recurring source and check the daily result. Keep older evidence. Record coverage gaps and any checks that require manual review.
6. Add an exact ./#id link to web/changelog.html. Update relevant coverage assertions and counts. Run `uv run --locked trad-atlas validate --act ID` with the chosen ID.

## Output

A focused PR with sources, listening rationale, unresolved gaps and before/after counts. Report sourced past bills, upcoming listings, the search interval, listening coverage and the daily method separately for each act.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Open both maps via `uv run --locked just dev`. Verify origin, nearest neighbours, network links, sources and listening links on phone and desktop. Exercise promotion without publishing via `uv run --locked pytest -k add_act_dry_run`.

## Human review

Leave ambiguous candidates as research leads. Ask a human to review identity, placement and evidence before merging.
