---
name: curate-listening
description: Verify profile recordings and check that shared mixes and service links still work.
---

## Inputs

Stable act IDs, candidate releases, collaborator credits and direct provider links.

## Steps

1. From the repository root run `uv run --locked just setup` with Git, uv and Node 24. Read “Checking listening picks” in docs/maintaining.md. Run `uv run --locked trad-atlas report listening` to identify gaps.
2. Match the artist to release credits and an independent source. Keep the act-level recording link in data/acts. In data/listening.json record profile evidence, exact title, release, duration in milliseconds, checked date, source and all billed credits. Preserve existing track IDs because shared links use them. Reuse a recording across collaborations.
3. Use start for a first listen and deeper for a contrasting choice. Only assign favourite with a dated public ranking source for that recording. Leave unsupported slots open. Explain what to listen for without implying playback you did not verify.
4. Verify Spotify artist and track IDs independently. If a track lacks a verified Spotify match, use null and a direct Bandcamp or Apple Music song URL in alternative. Leave uncertain YouTube matches empty. Check the version and artist for each video. Store links and metadata only.
5. Compare the listening report before and after. Check the profile and Track sources, an ordered shared mix, a collaboration and a track without Spotify. Verify Spotify copy skips unmatched tracks and YouTube keeps matched order across groups of 50. Distinguish verified links from tested playback.

## Output

Report added recordings, evidence, open slots, unavailable services and affected shared links. Update visitor guidance when behaviour changes.

## Validation

Run `uv run --locked just check` and `uv run --locked just test`. Follow a shared link after reload on phone and desktop.

## Human review

Keep disputed versions or namesakes out of published picks until resolved.
