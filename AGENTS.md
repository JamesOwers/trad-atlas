# Working on Trad Atlas

Read README.md for bootstrap and checks and docs/development.md for coding, Cyclopts and testing standards. Run from the repository root with uv and Node 24. Start with `uv run --locked just setup`. Use `uv run --locked just check`, `uv run --locked just test` and `uv run --locked just build` before review.

Python in src/trad_atlas owns the contract. Edit canonical records in data/, never generated browser assets. Preserve IDs, claim-level sources, original date precision and disagreements. Keep unknowns explicit. Keep private analytics and raw inputs out of Git. Protect public deep links and browser opt-out. Read docs/maintaining.md for editorial rules and docs/operations.md for generation and deployment.

Use the matching .agents/skills/<name>/SKILL.md before each task. For catalogue work choose add-act, discover-related-acts, research-musicians, review-sound-placement, update-audience, curate-listening, refresh-gigs or audit-data-quality. For planning and release use create-feature-issue, publish-changelog, validate-changes and review-pr. Each is usable as a standalone checklist.

For new acts, start with add-act and follow its linked checks for credits, listening picks and live coverage. Keep the release note and any changes to About or Quick start in the same PR. Use the public site’s own coverage calculations for current totals.

Agree unresolved product decisions first. Use one focused PR per change, include verification and "Closes #number" for completed issues, and leave it open for human review unless explicitly authorised to merge. Squash with the PR description. No direct pushes to main.
