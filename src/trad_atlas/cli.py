"""Maintain the public catalogue and its derived files."""

import csv
import sys
from datetime import date, datetime
from zoneinfo import ZoneInfo

from cyclopts import App

from . import analytics, refresh, research
from .catalogue import load, publish, schemas
from .spotify import spotify

app = App(name="trad-atlas", help=__doc__, result_action="print_non_none_return_zero")
app.command(refresh.app)
app.command(analytics.app)
app.command(spotify)
report = App(name="report", help="Inspect catalogue coverage and research gaps.")
app.command(report)


@app.command
def validate(*, act: str | None = None) -> str:
    """Check the public catalogue and summarise its contents.

    Args:
        act: Stable ID to look up after validating the entire catalogue.

    Returns:
        Counts of acts, people, credit rows, musician sources and listings.

    Raises:
        ValueError: The data is invalid or the requested ID is absent.
    """
    catalogue = load()
    research.register(catalogue)
    if act is not None and not any(a.id == act for a in catalogue.acts):
        raise ValueError(f"Unknown mapped act {act}")
    credits = sum(len(group.players) for group in catalogue.credits)
    return (
        f"{len(catalogue.acts)} acts, {len(catalogue.musicians)} people, "
        f"{credits} credit rows, {len(catalogue.sources)} musician sources, "
        f"{len(catalogue.events)} listings"
    )


@app.command
def generate() -> None:
    """Build the schema and local web dataset from validated records."""
    publish()
    schemas()


type CoverageRow = tuple[str, int, int, int | None, str | None]


def _write_coverage(rows: list[CoverageRow] | None) -> None:
    if rows is None:
        return
    writer = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n")
    writer.writerow(("id", "people", "listings", "songkick", "bandsintown"))
    for row in rows:
        writer.writerow("?" if value is None else value for value in row)


@report.command(result_action=_write_coverage)
def coverage() -> list[CoverageRow]:
    """List coverage per act as TSV with a question mark for unknown counts.

    Returns:
        Act IDs, unique people, saved listings and both audience measurements.
    """
    catalogue = load()
    rows = []
    for act in catalogue.acts:
        people = {
            p.person for group in catalogue.credits if group.act == act.id for p in group.players
        }
        rows.append(
            (
                act.id,
                len(people),
                sum(act.id in event.acts for event in catalogue.events),
                act.songkick.followers if act.songkick else None,
                act.bandsintown.followers if act.bandsintown else None,
            )
        )
    return rows


def _write_gaps(gaps: dict[str, list[str]] | None) -> None:
    if gaps is None:
        return
    for key, reasons in gaps.items():
        print(key, ", ".join(reasons))


@report.command(result_action=_write_gaps)
def missing_sources() -> dict[str, list[str]]:
    """List research gaps after checking required evidence.

    Returns:
        Missing measurements, conflicts and indexed sources by ID.
    """
    catalogue = load()
    results = {}
    credited = {group.act for group in catalogue.credits}
    for act in catalogue.acts:
        gaps = [
            key
            for key in ("recording", "context", "songkick", "bandsintown")
            if getattr(act, key) is None
        ]
        if act.origin.conflict:
            gaps.append("conflicting origin")
        if act.id not in credited:
            gaps.append("credits")
        if gaps:
            results[act.id] = gaps
    for key, source in catalogue.sources.items():
        if source.indexed:
            results.setdefault(key, []).append("indexed text only")
    return results


@report.command
def listening() -> str:
    """Summarise verified listening picks and list gaps by mapped act."""
    catalogue = load()
    tracks = catalogue.listening.tracks
    mapped = {act.id for act in catalogue.acts} - set(catalogue.live.off_map)
    slots = ("start", "favourite", "deeper")
    filled = {(p.act, p.slot) for track in tracks for p in track.picks if p.act in mapped}
    lines = [
        f"{len(tracks)} recordings, {sum(bool(t.spotify) for t in tracks)} on Spotify, "
        f"{len(filled)}/{len(mapped) * len(slots)} picks"
    ]
    for act in sorted(mapped):
        missing = [slot for slot in slots if (act, slot) not in filled]
        if missing:
            lines.append(act + "  " + ", ".join(missing))
    return "\n".join(lines)


@report.command
def stages() -> str:
    """List covered bills and counts before date and profile filtering."""
    from .stages import connections, resolve

    rows = ["bill\tacts\tpairs\tsources"]
    for bill in resolve(load()):
        acts = {p.act for p in bill.sets.values() if p.status in ("performed", "billed")}
        rows.append(f"{bill.id}\t{len(acts)}\t{len(connections(bill))}\t{len(bill.sources)}")
    return "\n".join(rows)


@report.command(result_action=print)
def live_coverage(*, as_of: str | None = None) -> str:
    """List past and upcoming bills by act, festival and venue.

    Args:
        as_of: Optional ISO date for a reproducible report, defaulting to today in Scotland.

    Returns:
        Markdown tables with links for the next review.
    """
    day = date.fromisoformat(as_of) if as_of else datetime.now(ZoneInfo("Europe/London")).date()
    return research.report(load(), day)


@report.command(result_action=print)
def portraits() -> str:
    """Check public thumbnails and list source pages needing review."""
    from .photos import report as photo_report

    return photo_report(load())


@report.command(result_action=print)
def portrait_gaps() -> str:
    """List musicians and acts missing photos with Commons search links."""
    from urllib.parse import quote

    data = load()
    acts = {a.id: a.name for a in data.acts} | data.reference.relatedActs
    rows = ["id\tname\tacts\tsearch"]
    search = "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search="
    for act in data.acts:
        if not act.portrait:
            rows.append(f"{act.id}\t{act.name}\t-\t{search}{quote(act.name)}")
    for person in data.musicians:
        if person.portrait:
            continue
        groups = {
            acts[c.act] for c in data.credits if any(p.person == person.id for p in c.players)
        }
        rows.append(
            f"{person.id}\t{person.name}\t{', '.join(sorted(groups))}\t{search}{quote(person.name)}"
        )
    return "\n".join(rows)
