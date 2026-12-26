---
name: review-sound-placement
description: Review the two editorial sound coordinates.
---

## Inputs

Act ID, recordings across the repertoire and comparison acts.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Listen to representative tracks. Record links and separate evidence from interpretation. If playback is unavailable, identify the release notes or credits used, flag the estimate for listening review and do not claim to have heard the tracks.
2. Compare tune-led to song-led on vocals and acoustic through electric to electronic on electronics. Amplification alone does not establish synthesiser use. The axes do not measure genre.
3. Check neighbours using original-coordinate Euclidean distance. If approved, edit editorial fields in data/acts/<id>.json and explain any movement.

## Output

A placement recommendation or focused PR with recording links and before/after neighbours.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Check labels, zoom and links at narrow and wide widths.

## Human review

Ask for editorial review if eras differ substantially or listening evidence is insufficient.
