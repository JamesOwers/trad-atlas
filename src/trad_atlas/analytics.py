"""Export daily aggregate counts from the private Trad Atlas dashboard."""

import csv
import json
import sys
from collections.abc import Iterator
from datetime import date
from getpass import getpass
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from cyclopts import App

app = App(name="analytics", help="Export private dashboard statistics.")
type DailyCount = tuple[str, str, str, int]

ENDPOINT = "https://jamesowers.goatcounter.com/api/v0/stats/hits"


def daily_counts(start: date, end: date, token: str) -> Iterator[DailyCount]:
    """Fetch aggregate counts, guarding against repeated pages and spreadsheet formulas.

    Args:
        start: First UTC day.
        end: Last UTC day.
        token: Read-only dashboard credential, sent only to the original endpoint.

    Yields:
        Day, category, spreadsheet-safe path and daily count.
    """
    seen: set[str] = set()
    while True:
        query = urlencode(
            dict(
                start=f"{start}T00:00:00Z",
                end=f"{end}T23:59:59Z",
                group="day",
                limit=100,
                exclude_paths=",".join(sorted(seen)),
            )
        )
        request = Request(
            f"{ENDPOINT}?{query}",
            headers={"Content-Type": "application/json", "User-Agent": "TradAtlas/1.0"},
        )
        request.add_unredirected_header("Authorization", "Bearer " + token)
        with urlopen(request, timeout=30) as response:
            page = json.load(response)
        hits = page["hits"] or []
        for hit in hits:
            key = str(hit["path_id"])
            if key in seen:
                raise ValueError("Duplicate statistics page")
            seen.add(key)
            path = hit["path"]
            # Public counters can receive untrusted paths. Avoid spreadsheet formulas.
            if not path.startswith(
                (
                    "/",
                    "act/",
                    "filter/",
                    "map/",
                    "gig/",
                    "festival/",
                    "listen/",
                    "calendar/",
                    "listing/",
                    "tour/",
                    "share/",
                    "near-me",
                )
            ):
                path = "'" + path
            for day in hit["stats"] or []:
                if start <= date.fromisoformat(day["day"]) <= end:
                    yield day["day"], "event" if hit["event"] else "page", path, int(day["daily"])
        if not page["more"]:
            return
        if not hits:
            raise ValueError("No progress while paging statistics")


def _write_csv(rows: list[DailyCount] | None) -> None:
    if rows is None:
        return
    writer = csv.writer(sys.stdout)
    writer.writerow(("day", "type", "path", "daily_count"))
    writer.writerows(rows)


@app.command(result_action=_write_csv)
def export(start: date, end: date) -> list[DailyCount]:
    """Export daily aggregates as CSV. Enter the read-only token at the prompt.

    Args:
        start: First UTC day to include (YYYY-MM-DD).
        end: Last UTC day to include (YYYY-MM-DD).

    Returns:
        Sorted daily counts for the inclusive date range.

    Raises:
        ValueError: The date range is reversed or pagination stalls.
    """
    if end < start:
        raise ValueError("End must be on or after start")
    return sorted(daily_counts(start, end, getpass("GoatCounter stats token: ")))
