"""Protect catalogue evidence, public cache publication and private exports."""

import io
import json
import shutil
from datetime import date
from email.message import Message
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request

import pytest
import skills_ref

from trad_atlas import analytics, refresh
from trad_atlas.catalogue import DATA, ROOT, load
from trad_atlas.cli import app
from trad_atlas.models import Catalogue


def test_add_act_dry_run(tmp_path: Path) -> None:
    """Promote a real research ID in a throwaway fixture using synthetic values."""
    shutil.copytree(DATA, tmp_path / "data")
    root = tmp_path / "data"
    baseline = load(root)
    reference = baseline.reference
    key, name = next(iter(reference.relatedActs.items()))
    before = [c for c in baseline.credits if c.act == key]
    assert before
    act = baseline.acts[0].model_dump(mode="json")
    act.update(
        id=key,
        name=name,
        order=max(a.order for a in baseline.acts) + 1,
        context=None,
        recording=None,
        inactive=None,
        bandsintown=None,
        songkick=None,
        gigs2026=None,
    )
    act["origin"].update(
        source="https://example.org/fixture", label="Synthetic test", conflict=None
    )
    act["editorial"]["note"] = "Fixture"
    file = root / "acts" / f"{key}.json"
    file.write_text(json.dumps(act))
    with pytest.raises(ValueError, match="duplicate ID"):
        load(root)
    del reference.relatedActs[key]
    (root / "reference.json").write_text(reference.model_dump_json())
    assert [c for c in load(root).credits if c.act == key] == before


@pytest.mark.parametrize(
    "section,key,value",
    [
        ("credits", "sources", []),
        ("credits", "sources", ["unknown"]),
        ("credits", "at", "2026-02-29"),
        ("events", "acts", ["unknown"]),
        ("events", "source", ""),
        ("acts", "id", "bad id"),
    ],
)
def test_bad_data(section: str, key: str, value: object) -> None:
    """Reject invalid dates, identities and missing evidence before publication."""
    d = load().model_dump(mode="json")
    d[section][0][key] = value
    with pytest.raises(ValueError):
        Catalogue.model_validate_json(json.dumps(d))


def test_pending_festival() -> None:
    """A festival can precede its line-up, but a gig needs a performer."""
    data = load().model_dump(mode="json")
    pending = next(e for e in data["events"] if not e["acts"])
    assert pending["festival"] == "FyneFest"
    pending["festival"] = ""
    with pytest.raises(ValueError, match="only festivals"):
        Catalogue.model_validate_json(json.dumps(data))


def test_musicbrainz_busy(monkeypatch: pytest.MonkeyPatch) -> None:
    """Recover from four 503s and distinguish an empty response from an outage."""
    delays = []
    monkeypatch.setattr(refresh.time, "sleep", delays.append)
    headers = Message()
    headers["Retry-After"] = "12"

    def busy(url: str, timeout: int) -> bytes:
        if len(delays) < 4:
            raise HTTPError(url, 503, "Busy", headers, None)
        return b'{"events":[]}'

    monkeypatch.setattr(refresh, "download", busy)
    assert refresh.musicbrainz("2026-12-21", ["Talisk"]) == []
    assert delays == [12, 18, 35, 60]

    delays.clear()
    headers.replace_header("Retry-After", "300")
    assert refresh.musicbrainz("2026-12-21", ["Talisk"]) is None
    assert delays == []


def test_cache(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """Keep the last usable cache on failure and exercise the CLI dry run."""
    output = tmp_path / "events.json"
    output.write_text("previous")

    def unavailable(url: str, timeout: int) -> bytes:
        raise OSError()

    delays = []
    monkeypatch.setattr(refresh.time, "sleep", delays.append)
    monkeypatch.setattr(refresh, "download", unavailable)
    with pytest.raises(RuntimeError, match="All feeds"):
        refresh.gigs(output=output)
    assert delays == [6, 18, 35, 60] and output.read_text() == "previous"

    def mock(url: str, timeout: int) -> bytes:
        if "skipinnish" in url:
            return "<p>11 Mar 2099 Hall · Scotland Buy</p>".encode()
        return b'{"events":[{"name":"Test","id":"test","private":1,"relations":[{"artist":{"name":"Talisk","junk":1}}]}]}'

    monkeypatch.setattr(refresh, "download", mock)
    app(["refresh", "gigs", "--dry-run", "--output", str(output)], result_action="return_value")
    assert output.read_text() == "previous"
    assert not capsys.readouterr().out
    app(["refresh", "gigs", "--output", str(output)], result_action="return_value")
    cache = json.loads(output.read_text())
    assert cache["events"] == [
        dict(name="Test", id="test", relations=[dict(artist=dict(name="Talisk"))])
    ]
    assert cache["tours"] == {"Skipinnish": [["2099-03-11", "Hall", "Scotland"]]}
    monkeypatch.setattr(refresh, "musicbrainz", lambda today, names: None)
    refresh.gigs(output=output)
    assert json.loads(output.read_text())["events"] is None


def test_private_export(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """Keep credentials off redirects and output, and escape spreadsheet formulas."""

    def fake(request: Request, timeout: int) -> io.BytesIO:
        assert "Authorization" not in request.headers
        assert request.unredirected_hdrs["Authorization"] == "Bearer test-token"
        return io.BytesIO(
            b'{"hits":[{"path_id":3,"event":true,"path":"=bad","stats":[{"day":"2026-12-20","daily":3}]}],"more":false}'
        )

    monkeypatch.setattr(analytics, "urlopen", fake)
    day = date(2026, 12, 20)
    assert list(analytics.daily_counts(day, day, "test-token")) == [
        ("2026-12-20", "event", "'=bad", 3)
    ]

    monkeypatch.setattr(analytics, "getpass", lambda prompt: "test-token")
    app(["analytics", "export", str(day), str(day)])
    assert capsys.readouterr().out.splitlines() == [
        "day,type,path,daily_count",
        "2026-12-20,event,'=bad,3",
    ]


def test_skills() -> None:
    """Verify that all promised workflows are discoverable by an Agent Skills client."""
    expected: set[str] = set(
        "add-act discover-related-acts research-musicians refresh-gigs update-audience publish-changelog validate-changes create-feature-issue review-sound-placement audit-data-quality review-pr".split()
    )
    root = ROOT / ".agents/skills"
    assert expected <= {p.name for p in root.iterdir()}
    for directory in root.iterdir():
        if directory.is_dir():
            errors = skills_ref.validate(directory)
            assert not errors, (directory, errors)
