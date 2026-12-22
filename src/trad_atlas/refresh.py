"""Build the public event-data cache. Saved historical records are never edited here."""

import json
import sys
import time
from datetime import UTC, date, datetime
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from cyclopts import App

from .catalogue import load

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


def horizon(today: str) -> str:
    """Return the inclusive twelve-month anniversary, clamping leap day.

    Args:
        today: Run date in ISO format.

    Returns:
        Final search date in ISO format.

    Examples:
        >>> horizon("2028-02-29")
        '2029-02-28'
        >>> horizon("2026-12-21")
        '2027-12-21'
    """
    start = date.fromisoformat(today)
    try:
        return start.replace(year=start.year + 1).isoformat()
    except ValueError:
        return start.replace(year=start.year + 1, day=28).isoformat()


def musicbrainz(today: str, names: list[str]) -> list[dict] | None:
    """Fetch all pages for active acts through the inclusive calendar anniversary.

    Args:
        today: Earliest event date in ISO format.
        names: Active act names.

    Returns:
        Unique public events or None if a complete feed could not be fetched.
    """
    terms = " OR ".join(f'artist:"{name}"' for name in names)
    cutoff = horizon(today)
    query = f"({terms}) AND begin:[{today} TO {cutoff}]"
    results: dict[str, dict] = {}
    offset = 0
    while True:
        url = "https://musicbrainz.org/ws/2/event/?" + urlencode(
            dict(query=query, fmt="json", limit=100, offset=offset)
        )
        page = _page(url)
        if page is None:
            return None
        events, count = page
        for event in events:
            start = (event.get("life-span") or {}).get("begin") or ""
            if not isinstance(start, str) or len(start) != 10:
                continue
            try:
                date.fromisoformat(start)
            except ValueError:
                continue
            if today <= start <= cutoff:
                results[event["id"]] = event
        offset += len(events)
        if offset >= count:
            return list(results.values())
        if not events:
            return None
        time.sleep(1.1)


def _page(url: str) -> tuple[list[dict], int] | None:
    # Allow one more attempt after the observed four consecutive 503s.
    retry_after = 0
    for attempt, delay in enumerate((0, 6, 18, 35, 60), start=1):
        if delay:
            time.sleep(max(delay, retry_after))
        retry_after = 0
        try:
            payload = json.loads(download(url, 18))
            events = payload["events"]
            if not isinstance(events, list):
                raise ValueError("Unexpected data")
            if any(
                not isinstance(e.get("id"), str)
                or not e["id"]
                or not isinstance(e.get("life-span", {}), dict)
                for e in events
            ):
                raise ValueError("Malformed event")
            return [public_event(e) for e in events], int(payload.get("count", len(events)))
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
def gigs(
    *,
    output: Path | None = None,
    dry_run: bool = False,
    state: Path | None = None,
    summary: Path | None = None,
) -> None:
    """Refresh public gigs from MusicBrainz and official tour diaries.

    Args:
        output: Destination JSON file. Required unless running a dry run.
        state: Persistent source status and history JSON.
        summary: Optional job summary file.
        dry_run: Fetch and check feeds without writing even if a path is supplied.

    Raises:
        ValueError: No destination was supplied for a write.
        RuntimeError: All feeds failed. The previous cache is preserved.
    """
    if not dry_run and output is None:
        raise ValueError("Supply --output or --dry-run")
    today = datetime.now(UTC).date().isoformat()
    from . import watch

    catalogue = load()
    previous = json.loads(state.read_text()) if state and state.exists() else {}
    events = musicbrainz(today, [a.name for a in catalogue.acts if not a.inactive])
    feed, snapshot = watch.scan(catalogue, today, horizon(today), download, previous)
    print(
        "MusicBrainz",
        len(events) if events is not None else "unavailable",
        "diaries",
        len(feed["tours"]),
        file=sys.stderr,
    )
    if events is not None:
        snapshot["musicbrainz"] = {"checked": today, "events": events}
    elif "musicbrainz" in previous:
        mb = previous["musicbrainz"]
        snapshot["musicbrainz"] = mb
        if (date.fromisoformat(today) - date.fromisoformat(mb["checked"])).days <= 3:
            feed["stale"].append("MusicBrainz")
            feed["events"] = [
                event for event in mb["events"] if event["life-span"]["begin"] >= today
            ]
    snapshot["musicbrainz_available"] = events is not None
    if summary and not dry_run:
        watch.summary(snapshot, summary)
    if events is None and not any(
        "rows" in s and not s.get("error") for s in snapshot["sources"].values()
    ):
        raise RuntimeError("All feeds unavailable")
    if not dry_run and output is not None:
        for path, data in [(output, {"date": today, "events": events, **feed}), (state, snapshot)]:
            if path:
                temp = path.with_suffix(".json.tmp")
                temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
                temp.replace(path)
