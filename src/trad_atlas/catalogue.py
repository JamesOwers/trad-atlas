"""Assemble canonical files and generate the public data contract."""

import json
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
    raw = dict(
        acts=records("acts"),
        musicians=records("musicians"),
        events=events,
        credits=read(root / "credits.json"),
        sources=read(root / "sources/catalogue.json"),
        live=read(root / "live.json"),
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
    catalogue.live.bills = resolve(catalogue)
    pairs = {b.id: connections(b) for b in catalogue.live.bills}
    path.write_text(
        "import type { Catalogue } from './catalogue';\nexport const data: Catalogue = "
        + catalogue.model_dump_json(exclude_unset=True)
        + ";\nexport const pairs: Record<string, [string, string, number][]> = "
        + json.dumps(pairs)
        + ";\n"
    )
