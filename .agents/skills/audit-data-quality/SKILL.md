---
name: audit-data-quality
description: Find coverage gaps, conflicts and weak evidence.
---

## Inputs

Scope, baseline counts and any disputed claims.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Run `uv run --locked trad-atlas validate`, then `uv run --locked trad-atlas report coverage` and `uv run --locked trad-atlas report missing-sources`.
2. Inspect source dates, indexed text, conflicting origins, partial identities and empty values. Check external claims against direct URLs.
3. Separate structural errors from editorial uncertainty. Rank follow-ups by impact, link evidence and avoid inferred replacements.

## Output

A report by stable ID with evidence, severity, missing information and proposed next steps.

## Validation

Reconcile totals with data/credits.json and the visible profile and source directory. Spot-check historical entries.

## Human review

Seek review before resolving conflicts or publishing follow-up issues.
