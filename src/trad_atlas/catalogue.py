"""Assemble canonical files and generate the public data contract."""

import json
from itertools import batched
from pathlib import Path

from .models import Catalogue, require
from .stages import connections, resolve

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
WEB = ROOT / "web"


def unique(pairs: list[tuple[str, object]]) -> dict[str, object]:
    """Reject repeated JSON keys before a dict can silently discard a value.

    Args:
        pairs: JSON object entries in source order.

    Returns:
        The object with unique keys.
    """
    d = dict(pairs)
    require(len(d) == len(pairs), "duplicate JSON key")
    return d


def load(root: Path = DATA) -> Catalogue:
    """Load and validate the public catalogue.

    Args:
        root: Directory containing canonical JSON files.

    Returns:
        Validated records in display order.
    """

    def read(path: Path) -> object:
        return json.loads(path.read_text(encoding="utf8"), object_pairs_hook=unique)

    def records(folder: str) -> list[dict]:
        items = []
        for file in sorted((root / folder).glob("*.json")):
            item = read(file)
            if not isinstance(item, dict):
                raise ValueError(f"Expected a record in {file}")
            require(item["id"] == file.stem, "ID mismatch " + str(file))
            items.append(item)
        return sorted(items, key=lambda r: r["order"])

    events = []
    for file in sorted((root / "events").glob("*.json")):
        rows = read(file)
        if not isinstance(rows, list):
            raise ValueError(f"Expected listings in {file}")
        require(all(r["start"][:4] == file.stem for r in rows), "wrong event year")
        events.extend(rows)
    live = read(root / "live.json")
    if not isinstance(live, dict):
        raise ValueError("Expected live archive")
    for file in sorted((root / "gigs").glob("*.json")):
        gigs = read(file)
        if not isinstance(gigs, list):
            raise ValueError(f"Expected bills in {file}")
        require(
            all(b["start"][:4] == file.stem and not b.get("festival") for b in gigs),
            "wrong gig year or type",
        )
        live["bills"].extend(gigs)
    raw = dict(
        acts=records("acts"),
        listening=read(root / "listening.json"),
        musicians=records("musicians"),
        events=events,
        credits=read(root / "credits.json"),
        sources=read(root / "sources/catalogue.json"),
        live=live,
        reference=read(root / "reference.json"),
    )
    return Catalogue.model_validate_json(json.dumps(raw))


def schemas() -> None:
    """Write the Pydantic catalogue schema for TypeScript generation."""
    schema = Catalogue.model_json_schema()
    (DATA / "schemas/catalogue.json").write_text(
        json.dumps(schema, indent=2, ensure_ascii=False) + "\n"
    )


def publish() -> None:
    """Write the validated browser dataset without filling absent optional fields."""
    path = WEB / "src/generated/data.ts"
    path.parent.mkdir(exist_ok=True, parents=True)
    catalogue = load()
    bills = resolve(catalogue)
    catalogue.live.bills = []
    pairs = {b.id: connections(b) for b in bills}
    # Keep each literal small enough for TypeScript to check every bill.
    batches = "".join(
        "data.live.bills.push("
        + ",".join(b.model_dump_json(exclude_unset=True) for b in group)
        + ");\n"
        for group in batched(bills, 100)
    )
    path.write_text(
        "import type { Catalogue } from './catalogue';\nexport const data: Catalogue = "
        + catalogue.model_dump_json(exclude_unset=True)
        + ";\n"
        + batches
        + "export const pairs: Record<string, [string, string, number][]> = "
        + json.dumps(pairs)
        + ";\n"
    )
