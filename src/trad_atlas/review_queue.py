"""Append new gig flags to the rolling issue without modifying the human review checklist."""

import json
import re
import subprocess

INITIAL = "48947f46d9e246245fad8f276ad182e61864008f"
ISSUE = "107"


def _run(*args: str) -> str:
    return subprocess.check_output(args, text=True).strip()


def _snapshot(sha: str) -> dict:
    return json.loads(_run("git", "show", f"{sha}:watch.json"))["sources"]


def changes(previous: dict, current: dict) -> list[str]:
    """Return changed review items, ignoring polling dates and unchanged held rows."""
    rows = []
    for key, item in current.items():
        flags = item.get("review", [])
        if not flags:
            continue
        old = previous.get(key, {})
        fields = ("review", "url", "digest", "mentions", "held", "rows")
        if all(item.get(k) == old.get(k) for k in fields):
            continue
        # Never quote downloaded titles, URLs or raw HTML in an Actions comment.
        label = re.sub(r"[^\w .,’'&()-]", " ", key)
        reason = re.sub(r"[^\w .,’'&()-]", " ", ", ".join(flags))[:150]
        rows.append(f"- {label} — {reason}")
    return rows


def main() -> None:
    """Replay snapshots after the last bot receipt and post a single digest when needed."""
    repo = _run("gh", "repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner")
    comments = _run(
        "gh",
        "api",
        "--paginate",
        f"repos/{repo}/issues/{ISSUE}/comments?per_page=100",
        "--jq",
        '.[] | select(.user.login == "github-actions[bot]") | .body',
    )
    receipts = re.findall(r"^<!-- atlas-gigs ([0-9a-f]{40}) -->$", comments, re.M)
    last = receipts[-1] if receipts else INITIAL
    commits = _run("git", "rev-list", "--first-parent", "HEAD").splitlines()
    # Fail visibly on rewritten history rather than advancing over a gap.
    pending = list(reversed(commits[: commits.index(last)]))
    if not pending:
        return
    previous = _snapshot(last)
    entries: dict[str, str] = {}
    for sha in pending:
        current = _snapshot(sha)
        for line in changes(previous, current):
            entries[line] = sha
        previous = current
    if not entries:
        return
    lines = ["### New gig flags", "", "Check the linked snapshots before changing listings.", ""]
    for line, sha in entries.items():
        lines.append(f"{line} · [snapshot](https://github.com/{repo}/blob/{sha}/watch.json)")
    lines.append(f"\n<!-- atlas-gigs {pending[-1]} -->")
    subprocess.run(
        ["gh", "issue", "comment", ISSUE, "--repo", repo, "--body-file", "-"],
        input="\n".join(lines),
        text=True,
        check=True,
    )


if __name__ == "__main__":
    main()
