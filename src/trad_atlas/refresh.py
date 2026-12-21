"""Build the public event-data cache. Saved historical records are never edited here."""

import json
import time
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .catalogue import load
from .tours import parse


def download(url: str, timeout: int) -> bytes:
    request = Request(
        url, headers={"User-Agent": "TradAtlas/1.0 ( https://github.com/JamesOwers/trad-atlas )"}
    )
    with urlopen(request, timeout=timeout) as response:
        return response.read(2_000_000 if "skipinnish.com" in url else 10_000_000)


def public_event(event: dict) -> dict:
    result = {
        k: event[k] for k in ("id", "name", "type", "time", "cancelled", "life-span") if k in event
    }
    relations = []
    for r in event.get("relations", []):
        reduced = {}
        for key in ("artist", "place", "area"):
            obj = r.get(key)
            if not obj:
                continue
            item = {"name": obj["name"]}
            if key == "artist" and "disambiguation" in obj:
                item["disambiguation"] = obj["disambiguation"]
            if key == "place":
                item["area"] = {k: v for k, v in (obj.get("area") or {}).items() if k == "name"}
            reduced[key] = item
        if reduced:
            relations.append(reduced)
    result["relations"] = relations
    return result


def musicbrainz(today: str, names: list[str]) -> list[dict] | None:
    terms = " OR ".join(f'artist:"{name}"' for name in names)
    query = f"({terms}) AND begin:[{today} TO 2999-12-31]"
    url = "https://musicbrainz.org/ws/2/event/?" + urlencode(
        dict(query=query, fmt="json", limit=100)
    )
    for delay in (0, 6, 18, 35):
        time.sleep(delay)
        try:
            events = json.loads(download(url, 18))["events"]
            if not isinstance(events, list):
                raise ValueError("Unexpected data")
            return [public_event(e) for e in events]
        except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
            print("MusicBrainz", type(exc).__name__)
    return None


def gigs(*, output: Path | None = None, dry_run: bool = False) -> None:
    """Refresh public gigs. Specify --output PATH or --dry-run."""
    if not dry_run and output is None:
        raise ValueError("Supply --output or --dry-run")
    today = datetime.now(UTC).date().isoformat()
    events = musicbrainz(today, [a.name for a in load().acts if not a.inactive])
    print("MusicBrainz", len(events) if events is not None else "unavailable")
    tours = {}
    try:
        html = download("https://skipinnish.com/live", 15).decode("utf8", "replace")
        rows = [r for r in parse(html) if r[0] >= today]
        print("Skipinnish", len(rows))
        if rows:
            tours["Skipinnish"] = rows
    except (OSError, ValueError) as exc:
        print("Skipinnish", type(exc).__name__)
    if events is None and not tours:
        raise RuntimeError("All feeds unavailable")
    if not dry_run and output is not None:
        temp = output.with_suffix(".json.tmp")
        temp.write_text(
            json.dumps(dict(date=today, events=events, tours=tours), ensure_ascii=False)
        )
        temp.replace(output)
