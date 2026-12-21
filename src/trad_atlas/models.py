"""Public records. Null is distinct from zero or a claim of inactivity."""

from datetime import date
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

ID = Annotated[str, Field(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
Text = Annotated[str, Field(pattern=r"\S")]
URL = Annotated[str, Field(pattern=r"^https://[^/\s]+[^\s]*$")]
Count = Annotated[int, Field(ge=0)]
Score = Annotated[float, Field(ge=0, le=100)]
Point = tuple[Annotated[float, Field(ge=-90, le=90)], Annotated[float, Field(ge=-180, le=180)]]


def valid_date(value: str) -> str:
    date.fromisoformat(value + "2000-01-01"[len(value) :])
    return value


Partial = Annotated[str, Field(pattern=r"^\d{4}(-\d\d(-\d\d)?)?$"), AfterValidator(valid_date)]
Refs = Annotated[list[ID], Field(min_length=1)]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Source(Record):
    url: URL
    checked: date
    indexed: bool = False


class Origin(Record):
    regions: Annotated[list[Count], Field(min_length=1)]
    points: Annotated[list[Point | Text], Field(min_length=1)]
    label: Text
    source: URL
    conflict: URL | None


class Context(Record):
    search: Text
    label: Text
    source: URL


class Editorial(Record):
    electronics: Score
    vocals: Score
    note: Text


class Songkick(Record):
    slug: Text
    followers: Count
    checked: date


class Bandsintown(Record):
    slug: Text
    followers: Annotated[str, Field(pattern=r"^[0-9,]+(\.\d+)?K?$")]
    checked: date


class Act(Record):
    id: ID
    name: Text
    order: Count
    editorial: Editorial
    recording: URL | None
    origin: Origin
    context: Context | None
    songkick: Songkick | None
    bandsintown: Bandsintown | None
    gigs2026: Count | None
    inactive: Text | None


class Fact(Record):
    order: Count
    field: Literal[
        "origin",
        "education",
        "tradition",
        "birthplace",
        "alias",
        "musicbrainz",
        "wikidata",
        "spotify",
    ]
    value: Text
    sources: Refs


class Musician(Record):
    id: Annotated[str, Field(pattern=r"^m-[a-z0-9]+(-[a-z0-9]+)*$")]
    name: Text
    order: Count
    facts: list[Fact]


class Player(Record):
    person: ID
    instruments: list[ID]
    roles: list[
        Literal[
            "production",
            "remix",
            "composition",
            "songwriting",
            "step-dance",
            "mixing",
            "arrangement",
            "sound-design",
            "mastering",
            "dj",
        ]
    ]


class Credit(Record):
    act: ID
    type: Literal[
        "member",
        "solo",
        "former",
        "historical",
        "snapshot",
        "touring",
        "live",
        "guest",
        "recording",
    ]
    scope: Text
    start: Partial | None
    end: Partial | None
    at: Partial | None
    sources: Refs
    players: Annotated[list[Player], Field(min_length=1)]


class Event(Record):
    start: date
    end: date | None
    acts: Refs
    town: Text
    country: Text
    venue: str
    festival: str
    notes: str
    source: URL
    secondary: URL | None


class Reference(Record):
    regions: list[Text]
    towns: dict[str, Point]
    venues: dict[str, Point]
    relatedActs: dict[str, Text]
    instruments: list[ID]


def require(ok: bool, description: str) -> None:
    if not ok:
        raise ValueError(description)


class Catalogue(Record):
    acts: list[Act]
    musicians: list[Musician]
    events: list[Event]
    credits: list[Credit]
    sources: dict[str, Source]
    reference: Reference

    @model_validator(mode="after")
    def validate_links(self) -> Self:
        ref = self.reference
        acts = {a.id: a for a in self.acts}
        people = {p.id for p in self.musicians}
        all_acts = set(acts) | set(ref.relatedActs)
        require(
            len(all_acts | people) == len(self.acts) + len(self.musicians) + len(ref.relatedActs),
            "duplicate ID",
        )
        require(len({a.name for a in self.acts}) == len(acts), "ambiguous act name")
        for records in [self.acts, self.musicians]:
            require(len({r.order for r in records}) == len(records), "duplicate sort order")
        for a in self.acts:
            require(all(i < len(ref.regions) for i in a.origin.regions), a.id + " region")
            require(
                all(not isinstance(p, str) or p in ref.towns for p in a.origin.points),
                a.id + " unknown town",
            )
        for event in self.events:
            require(
                set(event.acts) <= acts.keys() and len(set(event.acts)) == len(event.acts),
                str(event.start) + " unknown or duplicate act",
            )
            require(event.end is None or event.start <= event.end, "event ends before start")
            require(event.town in ref.towns, "missing coordinates " + event.town)
        require(
            len({e.model_dump_json() for e in self.events}) == len(self.events), "duplicate event"
        )
        seen = set()
        for c in self.credits:
            require(
                c.act in all_acts and set(c.sources) <= self.sources.keys(),
                c.act + " unknown act or source",
            )
            if c.type in ("member", "solo"):
                require(
                    not c.end and not (c.act in acts and acts[c.act].inactive),
                    c.act + " inactive roster",
                )
            if c.start and c.end:
                n = min(len(c.start), len(c.end))
                require(c.start[:n] <= c.end[:n], c.act + " reversed dates")
            for player in c.players:
                require(
                    player.person in people and set(player.instruments) <= set(ref.instruments),
                    player.person + " unknown person or instrument",
                )
                key = (c.act, c.type, c.scope, c.start, c.end, c.at, player.person)
                require(key not in seen, "duplicate credit " + str(key))
                seen.add(key)
        external = set()
        for p in self.musicians:
            for f in p.facts:
                require(set(f.sources) <= self.sources.keys(), p.id + " unknown fact source")
                if f.field in ("musicbrainz", "wikidata", "spotify"):
                    require((f.field, f.value) not in external, "duplicate external identity")
                    external.add((f.field, f.value))
        return self
