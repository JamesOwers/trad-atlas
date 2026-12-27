"""Exercise durable gig review signals independently of GitHub."""

from unittest.mock import patch

from trad_atlas import review_queue as queue


def test_changed_flags() -> None:
    """Ignore cosmetic refreshes and repeated holds but retain new programme evidence."""
    source = {"review": ["programme changed"], "digest": "old"}
    before = {"venue": source}
    assert not queue.changes(before, {"venue": {**source, "checked": "2026-12-27"}})
    assert not queue.changes(before, {"venue": {"review": []}})
    assert queue.changes(before, {"venue": {**source, "digest": "new"}})
    assert queue.changes({}, {"act": {"review": ["removed"], "rows": [["private title"]]}}) == [
        "- act — removed"
    ]


def test_transient_flag() -> None:
    """Recover a flag that vanished before the next successful issue update."""
    first, second = "1" * 40, "2" * 40
    commits = f"{second}\n{first}\n{queue.INITIAL}"
    snapshots = [{}, {"hall": {"review": ["act mentions"]}}, {}]
    with (
        patch.object(queue, "_run", side_effect=["owner/repo", "", commits]),
        patch.object(queue, "_snapshot", side_effect=snapshots),
        patch.object(queue.subprocess, "run") as send,
    ):
        queue.main()
        send.assert_called_once()
        body = send.call_args.kwargs["input"]
        assert f"/{first}/watch.json" in body
        assert f"<!-- atlas-gigs {second} -->" in body
    with (
        patch.object(queue, "_run", side_effect=["owner/repo", body, commits]),
        patch.object(queue.subprocess, "run") as send,
    ):
        queue.main()
        send.assert_not_called()
