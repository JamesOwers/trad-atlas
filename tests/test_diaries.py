"""Regression cases for registered source formats and daily state transitions."""

import json

import pytest

from trad_atlas.catalogue import load
from trad_atlas.diaries import extract, visible
from trad_atlas.watch import scan


@pytest.mark.parametrize(
    ("method", "text"),
    [
        ("admiral", "Fri, Jan 22, 2027 7:00 PM Hall Tickets"),
        ("miller", "22 Jan Fri 2027 Hall Glasgow, Scotland Tickets"),
        ("trail", "Trail West Live at Hall Fri 22 Jan 2027 7:00 PM"),
        ("dlu", "Tour 2027 Hall Sydney, NSW 22 January 2027 tickets"),
        ("peatbog", "Upcoming shows 2027 Jan 22 – Hall Get tickets"),
        ("flook", "22nd January 2027 Hall GLASGOW Follow Twitter"),
        ("skipinnish", "22 Jan 2027 Hall · Scotland Tickets"),
    ],
)
def test_layout(method: str, text: str) -> None:
    """Each source must supply an explicit year and venue."""
    assert extract(method, text, visible(text))[0][0] == "2027-01-22"
    assert extract(method, "", "") == []


def _run(
    day: str, events: list[tuple[str, str, str]], old: dict, programme: str = "Talisk"
) -> tuple[dict, dict]:
    def download(url: str, timeout: int) -> bytes:
        if "skyelive.co.uk" in url:
            return ("Programme " * 12 + programme).encode()
        if "imarband.com" not in url:
            raise OSError()
        entries = [
            dict(startDate=d, eventStatus=status, location=dict(name=venue))
            | {"@type": "MusicEvent"}
            for d, venue, status in events
        ]
        return (
            '<script type="application/ld+json">' + json.dumps({"@graph": entries}) + "</script>"
        ).encode()

    return scan(load(), day, "2027-12-22", download, old)


def test_changes() -> None:
    """Protect dates across failures and keep withdrawals out of the archive."""
    scheduled = "EventScheduled"
    show = ("2027-10-09", "Example Hall", scheduled)
    rows = [
        show,
        show,
        ("2027-04-21", "Matt Molloy’s Westport", scheduled),
        ("2027-04-23", "Matt Molloy’s Westport", scheduled),
        ("2027-12-23", "Beyond", scheduled),
        ("2027-12-22", "Last Day", scheduled),
    ]
    feed, state = _run("2026-12-22", rows, {})
    assert [r[1] for r in feed["tours"]["Ímar"]] == ["Example Hall", "Last Day"]
    assert "2027-04-23 possible reschedule" in state["sources"]["9115129-imar"]["review"]
    source = state["sources"]["9115129-imar"]
    source["held"].append(next(r for r in source["rows"] if r[0] == "2027-04-21"))
    _, reviewed = _run("2026-12-23", rows, state)
    assert [r[0] for r in reviewed["sources"]["9115129-imar"]["held"]] == ["2027-04-23"]
    assert "8564714-talisk" in state["sources"]["skye-live"]["mentions"]
    stale, failed = _run("2026-12-23", [], state)
    assert stale["stale"] == ["Ímar"] and stale["tours"] == feed["tours"]
    assert not _run("2026-12-26", [], failed)[0]["tours"]
    feed, removed = _run("2026-12-23", [(*show[:2], "EventCancelled")], state, "Skipinnish")
    assert not feed["tours"]
    assert "programme changed" in removed["sources"]["skye-live"]["review"]
    assert "2027-10-09 status change" in removed["sources"]["9115129-imar"]["review"]
    assert not _run("2027-10-10", [], removed)[1]["history"]


def test_rollover() -> None:
    """Retain one elapsed observation and never silently publish a moved date."""
    show = ("2027-10-09", "Example Hall", "EventScheduled")
    _, first = _run("2027-10-09", [show], {})
    _, second = _run("2027-10-10", [], first)
    assert len(second["history"]) == 1
    assert _run("2027-10-11", [], second)[1]["history"] == second["history"]
    moved = [("2027-10-12", *show[1:])]
    feed, held = _run("2027-10-09", moved, first)
    assert not feed["tours"]
    assert not _run("2027-10-10", moved, held)[0]["tours"]
