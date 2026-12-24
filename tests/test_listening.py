"""Protect recording identity, attribution and editorial evidence."""

import json

import pytest

from trad_atlas.catalogue import load
from trad_atlas.models import Catalogue


def test_shared_recording() -> None:
    """A single recording may be picked by both credited acts."""
    data = load().model_dump(mode="json")
    bloom = next(t for t in data["listening"]["tracks"] if t["id"] == "elephant-sessions-bloom")
    assert [c["act"] for c in bloom["credits"]] == ["10180239-valtos", "5502348-elephant-sessions"]
    data["listening"]["tracks"] = [bloom]
    bloom["picks"].append(dict(bloom["picks"][0], act="10180239-valtos"))
    Catalogue.model_validate_json(json.dumps(data))


def test_namesake() -> None:
    """Reject a track by a different MAL even if its display name matches."""
    data = load().model_dump(mode="json")
    track = next(t for t in data["listening"]["tracks"] if t["id"] == "mal-connadh")
    assert track["credits"][0]["act"] == "mal-harp"
    track["credits"][0]["spotify"] = "X" * 22
    with pytest.raises(ValueError, match="Spotify act mismatch"):
        Catalogue.model_validate_json(json.dumps(data))


@pytest.mark.parametrize(
    "problem", ["id", "spotify", "credit", "pick", "slot", "evidence", "duration", "source", "link"]
)
def test_bad_recording(problem: str) -> None:
    """Reject duplicates, broken links and incomplete curation before shipping."""
    data = load().model_dump(mode="json")
    a, b = data["listening"]["tracks"][:2]
    if problem in ("id", "spotify"):
        a[problem] = b[problem]
    elif problem == "credit":
        a["credits"][0]["act"] = "unknown"
    elif problem == "pick":
        a["picks"][0]["act"] = "other"
    elif problem == "slot":
        a["picks"][0]["slot"] = "deeper"
    elif problem == "evidence":
        del b["picks"][0]["evidence"]
    elif problem == "duration":
        a["duration_ms"] = 0
    elif problem == "source":
        del a["source"]
    else:
        a["spotify"] = None
    with pytest.raises(ValueError):
        Catalogue.model_validate_json(json.dumps(data))


def test_verified_alternative() -> None:
    """Permit direct alternative recordings but reject search pages."""
    data = load().model_dump(mode="json")
    track = data["listening"]["tracks"][0]
    track.update(spotify=None, alternative="https://example.bandcamp.com/track/one")
    Catalogue.model_validate_json(json.dumps(data))
    track.update(alternative="https://example.bandcamp.com/search?q=one")
    with pytest.raises(ValueError):
        Catalogue.model_validate_json(json.dumps(data))


def test_video_ids() -> None:
    """Keep arbitrary URLs and duplicate videos out of generated queues."""
    data = load().model_dump(mode="json")
    a, b = data["listening"]["tracks"][:2]
    for invalid in ("bad&url=test", b["youtube"]):
        a["youtube"] = invalid
        with pytest.raises(ValueError):
            Catalogue.model_validate_json(json.dumps(data))
