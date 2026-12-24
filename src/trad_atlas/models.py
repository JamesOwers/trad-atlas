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
    """Check the calendar date without inventing finer precision.

    Args:
        value: Year, year and month, or complete ISO date.

    Returns:
        The original date with its supplied precision.

    Examples:
        >>> valid_date("2024-02")
        '2024-02'
    """
    date.fromisoformat(value + "2000-01-01"[len(value) :])
    return value


Partial = Annotated[str, Field(pattern=r"^\d{4}(-\d\d(-\d\d)?)?$"), AfterValidator(valid_date)]
Refs = Annotated[list[ID], Field(min_length=1)]


class Record(BaseModel):
    """Reject unknown fields and implicit type coercion in public records."""

    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Source(Record):
    """Identify the evidence reviewed for a claim."""

    url: URL
    checked: date
    indexed: bool = False


class Origin(Record):
    """Distinguish a sourced location from a disputed alternative."""

    regions: Annotated[list[Count], Field(min_length=1)]
    points: Annotated[list[Point | Text], Field(min_length=1)]
    label: Text
    source: URL
    conflict: URL | None


class Context(Record):
    """Connect a listening suggestion to its supporting source."""

    search: Text
    label: Text
    source: URL


class Editorial(Record):
    """Keep subjective sound coordinates separate from measured data."""

    electronics: Score
    vocals: Score
    note: Text


class Songkick(Record):
    """Record a dated Songkick follower count."""

    slug: Text
    followers: Count
    checked: date


class Bandsintown(Record):
    """Preserve the original rounded Bandsintown display value."""

    slug: Text
    followers: Annotated[str, Field(pattern=r"^[0-9,]+(\.\d+)?K?$")]
    checked: date


class PhotoCrop(Record):
    """Frame one musician in a 500 px Commons thumbnail."""

    left: Count
    top: Count
    size: Annotated[int, Field(gt=0, le=500)]
    subject: Text

    @model_validator(mode="after")
    def check_width(self) -> Self:
        """Ensure the square fits the requested thumbnail width."""
        if self.left + self.size > 500:
            raise ValueError("Crop extends beyond the thumbnail")
        return self


class Portrait(Record):
    """Identify a reviewed external photograph and its reuse terms."""

    image: Annotated[
        str, Field(pattern=r"^https://upload\.wikimedia\.org/wikipedia/commons/thumb/[^?#\s]+$")
    ]
    source: Annotated[str, Field(pattern=r"^https://commons\.wikimedia\.org/wiki/File:[^?#\s]+$")]
    creator: Text
    licence: Literal[
        "CC0",
        "CC BY-SA 2.0",
        "CC BY 2.0",
        "CC BY 3.0",
        "CC BY-SA 3.0",
        "CC BY-SA 4.0",
        "Public domain",
    ]
    checked: date
    crop: PhotoCrop | None = None


class Act(Record):
    """Represent one mapped project under its permanent ID."""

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
    portrait: Portrait | None = None


class Fact(Record):
    """Associate an individual biographical claim with its evidence."""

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
    """Identify a person independently of their acts and aliases."""

    id: Annotated[str, Field(pattern=r"^m-[a-z0-9]+(-[a-z0-9]+)*$")]
    name: Text
    order: Count
    facts: list[Fact]
    portrait: Portrait | None = None


class Player(Record):
    """Record the instruments and roles credited for one observation."""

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
    """Group players with the same source, scope and date precision."""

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
    """Preserve a sourced gig or festival in its starting year."""

    start: date
    end: date | None
    acts: list[ID]
    town: Text
    country: Text
    venue: str
    festival: str
    notes: str
    source: URL
    secondary: URL | None


class Reference(Record):
    """Index shared geography, instruments and research-only acts."""

    regions: list[Text]
    towns: dict[str, Point]
    venues: dict[str, Point]
    relatedActs: dict[ID, Text]
    instruments: list[ID]


def require(ok: bool, description: str) -> None:
    """Enforce a catalogue invariant during validation.

    Args:
        ok: Whether the invariant holds.
        description: Error explaining the offending record.
    """
    if not ok:
        raise ValueError(description)


class Performance(Record):
    """A sourced appearance, with stage names scoped to this edition."""

    act: ID
    day: date | None = None
    stage: Text | None = None
    role: Literal["headline", "support", "bill"] = "bill"
    status: Literal["billed", "performed", "cancelled", "unconfirmed"] = "billed"


class Bill(Record):
    """One independently ticketed gig or one complete festival edition."""

    id: ID
    festival: ID | None = None
    venue: Text
    start: date
    end: date
    checked: date | None
    listing_festival: Text | None = None
    sources: Annotated[list[URL], Field(min_length=1)]
    sets: dict[ID, Performance]
    calendar: bool = False
    stages: list[Text] = Field(default_factory=list)

    @property
    def days(self) -> int:
        """Count inclusive calendar days."""
        return (self.end - self.start).days + 1


class LiveArchive(Record):
    """Stable identities are independent of sound-map placement."""

    festivals: dict[ID, Text]
    related: dict[ID, Text]
    off_map: list[ID]
    bills: list[Bill]

    def validate_bills(self, acts: set[str], reserved: set[str]) -> None:
        """Check references and prevent repeated bills from inflating scores."""
        require(not (reserved & self.related.keys()), "duplicate related ID")
        require(
            not ((reserved | self.related.keys()) & self.festivals.keys()), "duplicate festival ID"
        )
        require(set(self.off_map) <= acts, "unknown off-map act")
        require(len(set(self.festivals.values())) == len(self.festivals), "duplicate festival")
        require(len({b.id for b in self.bills}) == len(self.bills), "duplicate bill ID")
        keys = set()
        for bill in self.bills:
            require(
                bill.checked is not None and not bill.listing_festival, "unreviewed archive bill"
            )
            require(bill.days > 0, "reversed bill dates")
            if bill.festival:
                require(bill.festival in self.festivals, "unknown festival")
                key = (bill.festival, bill.start.year)
            else:
                require(bool(bill.sets) and not bill.calendar, "missing gig bill")
                key = (
                    bill.venue.casefold(),
                    bill.start,
                    tuple(sorted(p.act for p in bill.sets.values())),
                )
            require(key not in keys, "duplicate bill")
            keys.add(key)
            for appearance in bill.sets.values():
                require(
                    appearance.act in acts or appearance.act in self.related, "unknown live act"
                )
                if appearance.day:
                    require(bill.start <= appearance.day <= bill.end, "set outside bill")
                if appearance.status == "performed":
                    require(
                        bill.checked is not None and (appearance.day or bill.end) <= bill.checked,
                        "future performance",
                    )


SpotifyID = Annotated[str, Field(pattern=r"^[a-zA-Z0-9]{22}$")]
Alternative = Annotated[
    str,
    Field(
        pattern=r"^https://([a-z0-9-]+\.bandcamp\.com/track/|music\.apple\.com/[a-z]{2}/song/)\S+$"
    ),
]


class ListeningProfile(Record):
    """Pin the provider identity separately from individual track credits."""

    spotify: SpotifyID | None
    evidence: URL


class TrackCredit(Record):
    """Credit either a catalogue act or a named guest."""

    act: ID | None = None
    guest: Text | None = None
    spotify: SpotifyID | None = None


class Pick(Record):
    """Explain one recommendation on one of the credited profiles."""

    act: ID
    slot: Literal["start", "favourite", "deeper"]
    note: Text
    evidence: URL | None = None


class Track(Record):
    """Store one version of a recording independently of its recommendations."""

    id: ID
    title: Text
    album: Text
    duration_ms: Annotated[int, Field(gt=0)]
    spotify: SpotifyID | None
    youtube: Annotated[str, Field(pattern=r"^[a-zA-Z0-9_-]{11}$")] | None = None
    alternative: Alternative | None = None
    credits: Annotated[list[TrackCredit], Field(min_length=1)]
    checked: date
    source: URL
    picks: list[Pick]


class Listening(Record):
    """Keep identity, recording and profile selection checks together."""

    profiles: dict[ID, ListeningProfile]
    tracks: list[Track]

    def validate_tracks(self, acts: set[str]) -> None:
        """Check stable IDs, provider identities, evidence and editorial slots."""
        require(set(self.profiles) <= acts, "unknown listening profile")
        artists = [p.spotify for p in self.profiles.values() if p.spotify]
        require(len(artists) == len(set(artists)), "duplicate Spotify act")
        seen: set[str] = set()
        slots: set[tuple[str, str]] = set()
        for track in self.tracks:
            require(bool(track.spotify or track.alternative), "missing listening link")
            for key in (track.id, track.spotify, track.alternative, track.youtube):
                if key:
                    require(key not in seen, "duplicate recording " + key)
                    seen.add(key)
            credited: set[str] = set()
            for credit in track.credits:
                require(bool(credit.act) != bool(credit.guest), "ambiguous credit")
                if credit.act:
                    require(credit.act in self.profiles, "unknown recording act")
                    require(credit.act not in credited, "duplicate recording credit")
                    credited.add(credit.act)
                    if track.spotify or credit.spotify:
                        require(
                            bool(credit.spotify)
                            and credit.spotify == self.profiles[credit.act].spotify,
                            "Spotify act mismatch " + track.id,
                        )
            require(bool(credited), "missing recording act")
            require(len({p.act for p in track.picks}) == len(track.picks), "repeated profile pick")
            for pick in track.picks:
                require(pick.act in credited, "uncredited recommendation")
                key_slot = (pick.act, pick.slot)
                require(key_slot not in slots, "duplicate listening slot")
                slots.add(key_slot)
                require(
                    pick.slot != "favourite" or bool(pick.evidence), "missing popularity evidence"
                )


class Catalogue(Record):
    """Validate relationships across the assembled public records."""

    acts: list[Act]
    musicians: list[Musician]
    events: list[Event]
    credits: list[Credit]
    sources: dict[ID, Source]
    reference: Reference
    live: LiveArchive
    listening: Listening

    @model_validator(mode="after")
    def validate_links(self) -> Self:
        """Reject broken identities, source references and inconsistent observations."""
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
        self.listening.validate_tracks(set(acts))
        self.live.validate_bills(all_acts, all_acts | people)
        for event in self.events:
            require(
                bool(event.acts or event.festival.strip()), "only festivals can await a line-up"
            )
            require(
                set(event.acts) <= (acts.keys() | self.live.related.keys())
                and len(set(event.acts)) == len(event.acts),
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
