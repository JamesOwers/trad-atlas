"""Resolve calendar references and group repeated sets into unique bills."""

from collections import defaultdict
from itertools import combinations

from .models import Bill, Catalogue, Performance, require


def resolve(catalogue: Catalogue) -> list[Bill]:
    """Fold reviewed diary entries into their edition without copying the source data."""
    result = []
    for original in catalogue.live.bills:
        bill = original.model_copy(deep=True)
        if bill.calendar and bill.festival:
            name = catalogue.live.festivals[bill.festival]
            rows = [
                e
                for e in catalogue.events
                if e.festival == name and bill.start <= e.start <= bill.end
            ]
            require(bool(rows), "missing calendar edition " + bill.id)
            for row in rows:
                for source in [row.source, row.secondary]:
                    if source and source not in bill.sources:
                        bill.sources.append(source)
                for act in row.acts:
                    # A generic festival site is not evidence of a particular stage.
                    stage = row.venue if row.venue in bill.stages else None
                    day = None if row.end and row.end != row.start else row.start
                    key = f"{act}-{row.start}-{bill.stages.index(stage) if stage else 'unknown'}"
                    if key not in bill.sets:
                        bill.sets[key] = Performance(act=act, day=day, stage=stage)
        result.append(bill)
    return result


def connections(bill: Bill) -> list[tuple[str, str, float]]:
    """Return one undated contribution per pair, even across multiple sets.

    Args:
        bill: A resolved bill with edition-local stage names.

    Returns:
        Stable act IDs and the contribution before four-year decay.
    """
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
