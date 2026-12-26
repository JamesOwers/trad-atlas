"""Exercise coverage reporting and the artist and host registers."""

import json
from datetime import date
from pathlib import Path

import pytest

from trad_atlas.catalogue import DATA, load
from trad_atlas.diaries import extract, visible
from trad_atlas.research import register, report
from trad_atlas.stages import resolve
from trad_atlas.watch import _queens_hall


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


def test_magnetic_diary() -> None:
    """Keep the advertised German dates separate from other acts and cancellations."""
    html = (
        "<p>10. Dezember 2027 Freitag, 20:00</p>"
        "<h3>The Outside Track // Schwabmünchen - Stadthalle Schwabmünchen</h3>"
        "<a>Mehr zur Veranstaltung</a>"
        "<p>11. Dezember 2027 Other Act // Langenau - Pfleghof</p>"
        "<p>12. Dezember 2027 The Outside Track // Köln - Forum abgesagt</p>"
    )
    assert extract("magnetic", html, visible(html)) == [
        ["2027-12-10", "Stadthalle Schwabmünchen, Schwabmünchen", "Germany"]
    ]


def test_queens_hall_guests() -> None:
    """Find guest names on detail pages without following ticket links or duplicates."""
    base = "https://www.thequeenshall.net/whats-on"
    calls: list[str] = []

    def download(url: str, timeout: int) -> bytes:
        calls.append(url)
        if "?" in url:
            return (
                b'<a href="/whats-on/archive">Archive</a>'
                b'<a href="/whats-on/southside">Southside of the Tracks</a>'
                b'<a href="https://www.thequeenshall.net/whats-on/southside">More</a>'
                b'<a href="https://example.org/whats-on/tickets">Buy</a>'
                b'<a href="/whats-on/missing">Unavailable</a>'
            )
        if url.endswith("/missing"):
            raise TimeoutError
        return b"<p>Guest Siobhan Miller</p>" + b"More details " * 8

    text, issues = _queens_hall(download)
    assert "Siobhan Miller" in text
    assert issues == ["check listing missing"]
    assert calls == [base + "?category=616", base + "/southside", base + "/missing"]
