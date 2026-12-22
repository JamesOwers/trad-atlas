"""Exercise coverage reporting and the artist and host registers."""

import json
from datetime import date
from pathlib import Path

import pytest

from trad_atlas.catalogue import DATA, load
from trad_atlas.research import register, report
from trad_atlas.stages import resolve


def test_register(tmp_path: Path) -> None:
    """Detect missing festival and act sources and ambiguous venue aliases."""
    catalogue = load()
    book = register(catalogue)
    assert "related-vulfpeck" not in book.acts
    assert "kim-carnie" in book.acts
    path = tmp_path / "sources.json"
    for key, message in [("acts", "act"), ("festivals", "festival")]:
        data = json.loads((DATA / "research.json").read_text())
        data[key].popitem()
        path.write_text(json.dumps(data))
        with pytest.raises(ValueError, match=message + " register mismatch"):
            register(catalogue, path)
    data = json.loads((DATA / "research.json").read_text())
    data["venues"]["Kings Place, London"]["aliases"].append("Kings Place, London, UK")
    path.write_text(json.dumps(data))
    with pytest.raises(ValueError, match="duplicate venue alias"):
        register(catalogue, path)


def test_report() -> None:
    """An edition counts once and only moves into history after its closing day."""
    catalogue = load()
    catalogue.events = [e for e in catalogue.events if e.festival == "Heartland Festival"]
    catalogue.live.bills = [b for b in catalogue.live.bills if b.id == "heartland-2027"]
    assert len(resolve(catalogue)) == 1
    assert "| Heartland Festival | 0 | 0 | 0 | 0 | 0 | 1 |" in report(catalogue, date(2027, 6, 27))
    after = report(catalogue, date(2027, 6, 28))
    assert "| Heartland Festival | 0 | 0 | 0 | 0 | 1 | 0 |" in after
    assert "2026-12-21 due" in after
    assert "| Vulfpeck |" not in after
