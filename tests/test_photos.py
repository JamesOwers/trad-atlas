"""Verify the read-only photo audit with deterministic responses."""

from trad_atlas.catalogue import load
from trad_atlas.photos import report


def test_review() -> None:
    """Retry removed images and distinguish outages without editing the catalogue."""
    data = load()
    first, second, third = [p for p in data.musicians if p.portrait][:3]
    assert first.portrait and second.portrait and third.portrait
    results = {
        first.portrait.image: iter(["HTTP 404", "HTTP 410"]),
        second.portrait.image: iter(["HTTP 503"]),
        third.portrait.image: iter(["HTTP 404", "ok"]),
    }
    summary = report(data, lambda url: next(results[url]) if url in results else "ok")
    assert f"Review file and related sources (HTTP 410) [{first.id}]" in summary
    assert f"Retry later (HTTP 503) [{second.id}]" in summary
    assert third.id not in summary
    assert "rate limit reached" in report(data, lambda _: "HTTP 429")
    assert data == load()
