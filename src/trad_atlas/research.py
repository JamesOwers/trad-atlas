"""Track recurring research sources separately from the evidence on each bill."""

import json
from datetime import date
from pathlib import Path
from typing import Literal

from .catalogue import DATA, unique
from .models import ID, URL, Bill, Catalogue, Record, Text, require
from .refresh import horizon
from .stages import resolve


class Source(Record):
    """One starting point for the next review."""

    reviewed: date
    source: URL
    daily: Literal[
        "manual",
        "monitor",
        "structured",
        "magnetic",
        "skipinnish",
        "flook",
        "trail",
        "admiral",
        "miller",
        "dlu",
        "peatbog",
    ]


class Diary(Source):
    """Act source and optional concert archive links."""

    archive: URL | None = None
    calendar: URL | None = None


class Venue(Source):
    """Recurring venue with explicitly matched bill spellings."""

    aliases: list[Text]


class Register(Record):
    """Editorial research targets outside the public catalogue."""

    acts: dict[ID, Diary]
    festivals: dict[ID, Source]
    venues: dict[Text, Venue]


def venue_key(name: str) -> str:
    """Match known spellings without grouping venues by town alone."""
    return name.removesuffix(", UK").removesuffix(", Ireland").replace("’", "'").casefold()


def register(catalogue: Catalogue, path: Path = DATA / "research.json") -> Register:
    """Reject stale identities, duplicate venue spellings and duplicate JSON keys."""
    raw = path.read_text(encoding="utf8")
    json.loads(raw, object_pairs_hook=unique)
    book = Register.model_validate_json(raw)
    require(book.festivals.keys() == catalogue.live.festivals.keys(), "festival register mismatch")
    known = (
        {a.id for a in catalogue.acts}
        | catalogue.live.related.keys()
        | catalogue.reference.relatedActs.keys()
    )
    require(book.acts.keys() == known - set(catalogue.live.off_map), "act register mismatch")
    for key, source in (book.festivals | book.venues).items():
        require(source.daily in ("manual", "monitor"), "host cannot supply act diary " + key)
    eligible = {a.id for a in catalogue.acts if not a.inactive}
    for key, source in book.acts.items():
        require(
            source.daily in ("manual", "monitor") or key in eligible,
            "inactive or related diary " + key,
        )
    aliases = [venue_key(s) for name, v in book.venues.items() for s in [name, *v.aliases]]
    require(len(aliases) == len(set(aliases)), "duplicate venue alias")
    return book


def report(catalogue: Catalogue, day: date) -> str:
    """Summarise saved bills, with a rolling twelve-month calendar and source links."""
    book = register(catalogue)
    names = (
        {a.id: a.name for a in catalogue.acts}
        | catalogue.live.related
        | catalogue.reference.relatedActs
    )
    inactive = {a.id for a in catalogue.acts if a.inactive}
    end = date.fromisoformat(horizon(day.isoformat()))
    years = range(day.year - 4, day.year + 1)
    rows = [
        f"# Live coverage on {day}",
        "",
        f"Completed bills by start year and saved bookings in progress or due through {end}. Each act counts once per bill. Host totals count bills with at least one matched act. A zero means no record here. The live feed is separate.",
        "",
        "Source links show the daily check. Manual sources need individual research. Monitor checks flag changes for review. Other labels identify tour parsers. The review date records a research pass. Some sites only provide background or individual listings. Venue totals cover standalone bills under known names. Festival totals use reviewed editions. Neither implies a complete programme.",
        "",
        "Vulfpeck and The Fearless Flyers are outside this search. Inactive acts are marked for historical research only. Review the calendar again after 30 days.",
        "",
    ]

    def section(title: str) -> None:
        rows.extend(
            [
                f"## {title}",
                "",
                "| Name | "
                + " | ".join(map(str, years))
                + " | Upcoming | Next start | Reviewed | Sources |",
                "|---|" + "---:|" * 6 + "---|---|---|",
            ]
        )

    def row(name: str, source: Source, bills: list[Bill], history_only: bool = False) -> None:
        past = [b.start.year for b in bills if b.end < day]
        future = sorted(b.start for b in bills if b.end >= day and b.start <= end)
        values = [str(past.count(y)) for y in years]
        links = [f"[{source.daily}]({source.source})"]
        if isinstance(source, Diary):
            if source.archive:
                links.append(f"[History]({source.archive})")
            if source.calendar:
                links.append(f"[Diary]({source.calendar})")
        review = str(source.reviewed)
        if not history_only and (day - source.reviewed).days >= 30:
            review += " due"
        rows.append(
            "| "
            + " | ".join(
                [
                    name,
                    *values,
                    "History only" if history_only else str(len(future)),
                    str(future[0]) if future else "—",
                    review,
                    " · ".join(links),
                ]
            )
            + " |"
        )

    records = [
        (b, {p.act for p in b.sets.values() if p.status in ("performed", "billed")})
        for b in resolve(catalogue)
    ]
    section("Acts")
    for key in sorted(book.acts, key=lambda k: names[k].casefold()):
        row(names[key], book.acts[key], [b for b, acts in records if key in acts], key in inactive)
    section("Festivals")
    for key, source in sorted(
        book.festivals.items(), key=lambda item: catalogue.live.festivals[item[0]]
    ):
        row(
            catalogue.live.festivals[key],
            source,
            [b for b, acts in records if acts and b.festival == key],
        )
    section("Venues")
    for name, v in sorted(book.venues.items()):
        aliases = {venue_key(s) for s in [name, *v.aliases]}
        row(
            name,
            v,
            [
                b
                for b, acts in records
                if acts
                and not b.festival
                and not b.listing_festival
                and venue_key(b.venue) in aliases
            ],
        )
    return "\n".join(rows)
