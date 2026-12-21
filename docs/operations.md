# Architecture and operations

## Ownership

Python owns validation, offline ingestion, reporting and export. Run from the repository root in the uv project. Pydantic models define one aggregate JSON Schema for the assembled catalogue. File names match stable IDs or event start years. Loaders reject duplicate keys, bad links, dates, coordinates and missing required evidence. The order field preserves original display and tie breaking. The browser derives provider links, counts and positions from this catalogue. Origin conflicts and editorial assessments are distinct from sourced facts. Never infer a verification date from a file timestamp.

The generation command reads canonical JSON and writes the committed schema plus ignored web/src/generated/data.ts. The npm generator translates tuple syntax and key patterns for TypeScript and writes committed catalogue.ts. Regex validation stays in Python. On intentional contract changes run `uv run --locked just generate`, inspect both generated changes and stage them before validation. Hooks compare regenerated files against the index.

Vite serves eight HTML entries. The musician and shared-stage views share a network controller. stages.ts builds historical edges from exported bill contributions and applies decay in the browser. web/src/data.ts adapts records for the browser. Maps own view state, camera and graph routines. Profiles consume the shared credit index. common.ts owns filters and calendars, shows.ts owns live lookups and fallback, analytics.ts owns opt-out and the event allowlist. Test-only window access is removed from production. Leaflet 1.9.4 is installed via npm and bundled with its CSS.

## Direct commands

```sh
uv sync --locked
npm ci --prefix web
uv run --locked trad-atlas validate --act 8564714-talisk
uv run --locked trad-atlas generate
npm --prefix web run generate
git diff --exit-code -- data/schemas/catalogue.json web/src/generated/catalogue.ts
uv run --locked ruff check src tests
uv run --locked ruff format --check src tests
uv run --locked ty check
npm --prefix web run typecheck
npm --prefix web run lint
npm --prefix web run format
uv run --locked pytest
npm --prefix web test
npm --prefix web run browser
npm --prefix web run build
npm --prefix web run dev
```

Run `uv run --locked trad-atlas report coverage` and `uv run --locked trad-atlas report missing-sources` to inspect incomplete evidence. A missing profile is not a zero. To exercise the refresh without writing anything use `uv run --locked trad-atlas refresh gigs --dry-run`. For an inspectable file use `--output /tmp/atlas-events.json` instead. Only the refresh workflow pushes events.json on event-data. Preserve date (UTC), events (array or null) and tours (act name to date, title and country triples). A valid empty event array is distinct from an outage. Total failure stops publication. Existing saved listings remain independent of this supplementary cache.

## Migration comparison

Use a trusted copy of the last unbundled site. This check deliberately executes the old browser scripts. CI pins that revision for the migration PR only. Subsequent feature work may legitimately change the baseline.

```sh
export ATLAS_BASELINE="$(mktemp -d)"
git archive 4e4c8a032ae68409243f417055907ab1d59809be | tar -x -C "$ATLAS_BASELINE"
npm --prefix web test
npm --prefix web run visual
```

The comparison covers effective act metadata and provider figures, listening notes, origins, places, saved rows and the complete archive including evidence. Baseline totals are 62 acts, 243 people, 359 credit rows, 115 musician sources and 228 listings. Browser comparisons use a fixed date and stubbed feeds and tiles on both builds at widths 390 and 1280. A change in page size or at least 0.1% of pixels differing by more than eight channel levels fails review. Interaction tests also cover width 355, keyboard, touch, history, network layout, audience sizing and privacy.

## Pages cutover and rollback

1. Keep the current branch deployment during review. Inspect the PR checks. Record the previous main SHA and deployment source. For this migration it was main at the repository root.
2. Immediately before merging the approved change select **Settings → Pages → Build and deployment → Source → GitHub Actions**. Coordinate with the maintainer so a root build cannot publish a tree without index.html. Squash merge with the PR description.
3. Check atlas views runs tests on main, uploads only web/dist with base /trad-atlas/ and deploys through github-pages. Retry via Run workflow on main if necessary. Verify /trad-atlas/#8564714-talisk, map.html, network.html, musicians.html#m-adam-rhodes, guide.html, changelog.html and about.html#privacy. Confirm the daily workflow and public cache still work.
4. If the cutover fails, keep the previous successful deployment while preparing a revert PR for the squash commit. After restoring the root site, switch Pages back to **Deploy from a branch → main → / (root)**. Verify the same links. Leave event-data untouched. If a cache update itself needs reverting, restore the known-good events.json with a new commit on event-data and investigate before the next refresh.
