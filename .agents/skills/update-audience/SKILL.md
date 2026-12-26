---
name: update-audience
description: Refresh sourced popularity and activity snapshots.
---

## Inputs

Act IDs and dated Songkick or Bandsintown profiles.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Confirm the correct profile by repertoire, location and official links. Keep the atlas ID independent.
2. Edit the corresponding provider in data/acts/<id>.json. Preserve Songkick integer followers and Bandsintown display rounding. Date only verified values and keep unknowns null. Keep historical listing counts and inactive status separate.
3. Review snapshot wording in web/about.html and map coverage assertions.
4. Verify that each About entry displays its own provider date and original count. Keep follower snapshots separate from daily calendar checks and avoid a single hard-coded date range in the map footer.

## Output

A PR showing old and new figures, dates, links and coverage.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Switch providers and check logarithmic sizing, the largest audience, unknown figures and grey acts.

## Human review

Ask for review if identity, measurement or collection period is unclear.
