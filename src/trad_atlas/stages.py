"""Resolve calendar references and group repeated sets into unique bills."""

import re
from collections import defaultdict
from hashlib import sha256
from itertools import combinations

from .models import Bill, Catalogue, Event, Performance, require


def _key(row: Event) -> tuple[str, ...]:
    """Preserve separately timed shows and avoid inferring support from a shared venue."""
    location = (row.country.casefold(), row.town.casefold())
    if row.festival:
        return (*location, row.festival.casefold(), str(row.start.year))
    clock = re.search(r"\b\d{1,2}:\d{2}\b", row.notes)
    return (
        *location,
        row.venue.casefold(),
        row.start.isoformat(),
        clock[0] if clock else "",
        *sorted(row.acts),
    )


def _merge(bill: Bill, row: Event) -> None:
    for source in [row.source, row.secondary]:
        if source and source not in bill.sources:
            bill.sources.append(source)
    for act in row.acts:
        stage = row.venue if row.venue in bill.stages else None
        day = None if row.end and row.end != row.start else row.start
        existing = [p for p in bill.sets.values() if p.act == act]
        # Reviewed withdrawals and set details take precedence over a calendar listing.
        if any(
            (p.day in (None, day) or day is None) and (p.stage in (None, stage) or stage is None)
            for p in existing
        ):
            continue
        key = f"{act}-{row.start}-{bill.stages.index(stage) if stage else 'unknown'}"
        bill.sets[key] = Performance(act=act, day=day, stage=stage)


def resolve(catalogue: Catalogue) -> list[Bill]:
    """Combine reviewed history and calendar rows into one chronological bill list.

    Festival dates in a diary can describe just one set. Only full editions with
    reviewed dates can contribute a festival score.
    """
    archive = [b.model_copy(deep=True) for b in catalogue.live.bills]
    festivals = catalogue.live.festivals
    matched = set()
    listings: dict[tuple[str, ...], Bill] = {}
    for row in catalogue.events:
        if row.festival:
            candidates = [
                b
                for b in archive
                if b.festival
                and festivals[b.festival] == row.festival
                and b.start <= row.start <= b.end
            ]
        else:
            country = (
                "UK"
                if row.country in {"Scotland", "Wales", "England", "Northern Ireland"}
                else row.country
            )
            place = row.venue + ", " + row.town
            venues = {s.casefold() for s in (row.venue, place, place + ", " + country)}
            candidates = [
                b
                for b in archive
                if not b.festival
                and b.start == row.start
                and b.venue.casefold() in venues
                and set(row.acts) <= {p.act for p in b.sets.values()}
            ]
        require(len(candidates) <= 1, "ambiguous bill " + row.venue)
        if candidates:
            bill = candidates[0]
            matched.add(bill.id)
        else:
            key = _key(row)
            if key not in listings:
                digest = sha256(repr(key).encode()).hexdigest()[:20]
                listings[key] = Bill(
                    id="diary-" + digest,
                    venue=", ".join(dict.fromkeys(filter(None, [row.venue, row.town]))),
                    start=row.start,
                    end=row.end or row.start,
                    checked=None,
                    sources=[row.source],
                    sets={},
                    listing_festival=row.festival or None,
                )
            bill = listings[key]
            bill.start = min(bill.start, row.start)
            bill.end = max(bill.end, row.end or row.start)
        _merge(bill, row)
    for bill in archive:
        require(not bill.calendar or bill.id in matched, "missing calendar edition " + bill.id)
    return sorted([*archive, *listings.values()], key=lambda b: b.start)


def connections(bill: Bill) -> list[tuple[str, str, float]]:
    """Return one undated contribution per pair, even across multiple sets.

    Args:
        bill: A resolved bill with edition-local stage names.

    Returns:
        Stable act IDs and the contribution before four-year decay.
    """
    if bill.listing_festival:
        return []
    stages: dict[str, set[str]] = defaultdict(set)
    for p in bill.sets.values():
        if p.status in ("billed", "performed"):
            names = stages[p.act]
            if p.stage:
                names.add(p.stage)
    return [
        (a, b, 1 / bill.days + bool(stages[a] & stages[b]) if bill.festival else 1.0)
        for a, b in combinations(sorted(stages), 2)
    ]
