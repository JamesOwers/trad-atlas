---
name: publish-changelog
description: Describe visitor-facing changes and new acts.
---

## Inputs

Merged PR references or the current feature diff and intended release date.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Check changes against the PR. Exclude routine feed updates and internal refactors.
2. Edit web/changelog.html in newest-first order using an ISO section ID, matching datetime and UK display date. Combine updates on the same day.
3. Use exact act names with ./#id links for additions. Describe something a listener can try. Update web/guide.html examples if controls changed.
4. Check About for changed methods, sources, availability, privacy and limitations. Check Quick start against the current controls. Use live catalogue figures for current coverage and retain historical release counts in their dated entries. Verify every ID in shared mixes and links into the musician and shared-stage views.

## Output

An entry in the same feature PR with supporting links.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Follow every new link and check mobile wrapping and date order.

## Human review

Resolve any mismatch between the claimed release and the merged behaviour before publishing.
