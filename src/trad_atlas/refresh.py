"""Build the public event-data cache. Saved historical records are never edited here."""

import json
import sys
import time
from datetime import UTC, datetime
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from cyclopts import App

from .catalogue import load
from .tours import parse

app = App(name="refresh", help="Update the public event cache.")


def download(url: str, timeout: int) -> bytes:
    """Read a bounded public response.

    Args:
        url: Public feed URL.
        timeout: Socket timeout in seconds.

    Returns:
        Response bytes up to the feed size limit.
    """
    request = Request(
        url, headers={"User-Agent": "TradAtlas/1.0 ( https://github.com/JamesOwers/trad-atlas )"}
    )
    with urlopen(request, timeout=timeout) as response:
        return response.read(2_000_000 if "skipinnish.com" in url else 10_000_000)


def public_event(event: dict) -> dict:
    """Select the event fields used by the public map.

    Args:
        event: A MusicBrainz event with optional relations.

    Returns:
        Public metadata with only artist, area and place relations.

    Examples:
        >>> public_event({"id": "concert", "unused": 1})
        {'id': 'concert', 'relations': []}
    """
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
    """Query active acts together to limit requests to the community service.

    Args:
        today: Earliest event date in ISO format.
        names: Active act names.

    Returns:
        Public events, or None if every attempt failed.
    """
    terms = " OR ".join(f'artist:"{name}"' for name in names)
    query = f"({terms}) AND begin:[{today} TO 2999-12-31]"
    url = "https://musicbrainz.org/ws/2/event/?" + urlencode(
        dict(query=query, fmt="json", limit=100)
    )
    # Allow one more attempt after the observed four consecutive 503s.
    retry_after = 0
    for attempt, delay in enumerate((0, 6, 18, 35, 60), start=1):
        if delay:
            time.sleep(max(delay, retry_after))
        retry_after = 0
        try:
            events = json.loads(download(url, 18))["events"]
            if not isinstance(events, list):
                raise ValueError("Unexpected data")
            return [public_event(e) for e in events]
        except HTTPError as exc:
            print(f"MusicBrainz attempt {attempt}: HTTP {exc.code}", file=sys.stderr)
            if exc.code < 500 and exc.code not in (408, 429):
                break
            header = exc.headers.get("Retry-After", "")
            if header.isdecimal():
                retry_after = int(header)
                if retry_after > 60:
                    break  # Defer to the next refresh instead of retrying too soon.
        except (OSError, HTTPException, ValueError, TypeError, KeyError, AttributeError) as exc:
            print(f"MusicBrainz attempt {attempt}: {type(exc).__name__}", file=sys.stderr)
    return None


@app.command
def gigs(*, output: Path | None = None, dry_run: bool = False) -> None:
    """Refresh public gigs from MusicBrainz and official tour diaries.

    Args:
        output: Destination JSON file. Required unless running a dry run.
        dry_run: Fetch and check feeds without writing even if a path is supplied.

    Raises:
        ValueError: No destination was supplied for a write.
        RuntimeError: All feeds failed. The previous cache is preserved.
    """
    if not dry_run and output is None:
        raise ValueError("Supply --output or --dry-run")
    today = datetime.now(UTC).date().isoformat()
    events = musicbrainz(today, [a.name for a in load().acts if not a.inactive])
    print("MusicBrainz", len(events) if events is not None else "unavailable", file=sys.stderr)
    tours = {}
    try:
        html = download("https://skipinnish.com/live", 15).decode("utf8", "replace")
        rows = [r for r in parse(html) if r[0] >= today]
        print("Skipinnish", len(rows), file=sys.stderr)
        if rows:
            tours["Skipinnish"] = rows
    except (OSError, HTTPException, ValueError) as exc:
        print("Skipinnish", type(exc).__name__, file=sys.stderr)
    if events is None and not tours:
        raise RuntimeError("All feeds unavailable")
    if not dry_run and output is not None:
        temp = output.with_suffix(".json.tmp")
        temp.write_text(
            json.dumps(dict(date=today, events=events, tours=tours), ensure_ascii=False)
        )
        temp.replace(output)
