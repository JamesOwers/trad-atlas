"""Trad Atlas maintenance commands."""

from cyclopts import App

from .analytics import export
from .catalogue import load, publish, schemas
from .refresh import gigs

app = App(name="trad-atlas")
refresh = App(name="refresh")
analytics = App(name="analytics")
report = App(name="report")
for group in (refresh, analytics, report):
    app.command(group)
refresh.command(gigs)
analytics.command(export)


@app.command
def validate(*, act: str | None = None) -> None:
    """Check all public data and optionally confirm one mapped ID."""
    c = load()
    if act and act not in {a.id for a in c.acts}:
        raise ValueError("Unknown mapped act " + act)
    print(
        len(c.acts),
        "acts,",
        len(c.musicians),
        "people,",
        sum(len(x.players) for x in c.credits),
        "credit rows,",
        len(c.sources),
        "musician sources,",
        len(c.events),
        "listings",
    )


@app.command
def generate() -> None:
    """Build the schema and local web dataset from validated records."""
    publish()
    schemas()


@report.command
def coverage() -> None:
    """Show counts by act, including missing measurements."""
    c = load()
    print("id\tpeople\tlistings\tsongkick\tbandsintown")
    for a in c.acts:
        people = {p.person for row in c.credits if row.act == a.id for p in row.players}
        print(
            a.id,
            len(people),
            sum(a.id in e.acts for e in c.events),
            a.songkick.followers if a.songkick else "?",
            a.bandsintown.followers if a.bandsintown else "?",
            sep="\t",
        )


@report.command
def missing_sources() -> None:
    """List gaps for research. Required evidence failures stop validation."""
    c = load()
    for a in c.acts:
        gaps = [
            k
            for k in ("recording", "context", "songkick", "bandsintown", "gigs2026")
            if getattr(a, k) is None
        ]
        if a.origin.conflict:
            gaps.append("conflicting origin")
        if not any(group.act == a.id for group in c.credits):
            gaps.append("credits")
        if gaps:
            print(a.id, ", ".join(gaps))
    for key, s in c.sources.items():
        if s.indexed:
            print(key, "indexed text only")
