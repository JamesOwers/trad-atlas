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
