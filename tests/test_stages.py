"""Verify scoring against actual festival programmes and controlled changes."""

import json

import pytest

from trad_atlas.catalogue import load
from trad_atlas.models import Catalogue, Performance
from trad_atlas.stages import connections, resolve


def test_stages() -> None:
    """One bonus across different days, no extra credit for repeats or cancellations."""
    bills = {b.id: b for b in resolve(load())}
    b = bills["hebcelt-2026"]
    b.sets["repeat"] = b.sets["fara"]
    b.sets["cancelled"] = Performance(act="beinn-lee", stage="Main Stage", status="cancelled")
    b.sets["unknown"] = Performance(act="unverified", status="unconfirmed")
    scores = {(a, c): w for a, c, w in connections(b)}
    assert scores["fara", "related-sian"] == 1.25
    assert scores["beinn-lee", "fara"] == 0.25
    assert len(scores) == 36
    assert connections(bills["birnam-talisk-2026-05-14"])[0][2] == 1
    assert connections(bills["fynefest-2027"]) == []
    assert "copper-dogs" in bills["fynefest-2026"].sets


def test_concert_in_edition() -> None:
    """Festival shows contribute once, with the stage bonus, regardless of source count."""
    b = next(b for b in resolve(load()) if b.id == "celtic-2027")
    assert b.days == 18
    assert [
        w for a, c, w in connections(b) if (a, c) == ("42898-peatbog-faeries", "session-a9")
    ] == [1 + 1 / 18]


def test_invalid_bills() -> None:
    """Never accept duplicate editions or names without stable IDs."""
    d = load().model_dump(mode="json")
    bill = d["live"]["bills"][0]
    d["live"]["bills"].append(dict(bill, id="another-source"))
    with pytest.raises(ValueError, match="duplicate bill"):
        Catalogue.model_validate_json(json.dumps(d))
    d["live"]["bills"].pop()
    bill["sets"]["new"] = {"act": "unknown"}
    with pytest.raises(ValueError, match="unknown live act"):
        Catalogue.model_validate_json(json.dumps(d))


def test_calendar_merge() -> None:
    """Match the archive without duplicating sets or losing distinct timed shows."""
    catalogue = load()
    row = next(e for e in catalogue.events if e.festival == "FyneFest" and e.acts)
    catalogue.events.append(row.model_copy(update={"source": "https://example.org/festival"}))
    bills = resolve(catalogue)
    fyne = next(b for b in bills if b.id == "fynefest-2026")
    assert len(fyne.sets) == 1
    assert fyne.sets["copper-dogs"].status == "performed"
    assert "https://example.org/festival" in fyne.sources
    assert (
        len(
            [
                b
                for b in bills
                if b.venue.startswith("Blue Note Los Angeles") and str(b.start) == "2027-01-19"
            ]
        )
        == 2
    )
    assert len([b for b in bills if b.listing_festival == "Moonshine Music Fest"]) == 1
    assert all(not connections(b) for b in bills if b.listing_festival)


def test_verified_history() -> None:
    """Retain the shared stage across days without awarding it to other stages."""
    bills = {b.id: b for b in resolve(load())}
    assert "tiree-2023" not in bills
    weights = {(a, b): w for a, b, w in connections(bills["hebcelt-2023"])}
    assert weights["10377732-kinnaris-q", "8564714-talisk"] == 1.25
    assert weights["8564714-talisk", "kim-carnie"] == 0.25


def test_gig_country_suffix() -> None:
    """A saved UK calendar date can corroborate an archive bill."""
    c = load()
    bill = next(b for b in c.live.bills if b.venue == "Kings Place, London, UK")
    row = next(e for e in c.events if e.venue == "Kings Place" and not e.festival)
    c.events = [
        row.model_copy(
            update={"start": bill.start, "end": None, "acts": [p.act for p in bill.sets.values()]}
        )
    ]
    c.live.bills = [bill]
    merged = resolve(c)
    assert len(merged) == 1
    assert row.source in merged[0].sources
