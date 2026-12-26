---
name: review-pr
description: Review architecture, provenance, privacy and deployment risk.
---

## Inputs

PR diff, linked issue, base revision and CI results.

## Steps

1. From the repository root run `uv run --locked just setup` with uv, Git and Node 24. Check scope, dependency direction, data equivalence, generated changes and source claims. Inspect IDs, historical observations and unknowns.
2. Review opt-out, host gating, third-party requests, secrets, event-data failure behaviour and Pages rollback.
3. Run checks from a clean checkout. Exercise mobile, desktop, keyboard and deep links. Verify changelog relevance and issue closing lines.
4. For catalogue changes, compare the reports, source dates and daily checks with the PR claims. Check that About explains what is automatic and what needs review. After an authorised merge, verify deployment and refresh separately, then follow the affected public links.

## Output

Findings by severity with file references, reproductions, test results and residual risks.

## Validation

Run `uv run --locked just check` and `uv run --locked just test` with Chrome or CHROMIUM_PATH. Run `uv run --locked just build` and compare with CI at the reviewed head SHA.

## Human review

Leave the PR open for human review. Escalate evidence loss, privacy risks, unexplained regressions and deployment changes.
