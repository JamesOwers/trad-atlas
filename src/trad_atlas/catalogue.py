import json
from pathlib import Path

from .models import Catalogue, require

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
WEB = ROOT / "web"


def unique(pairs: list[tuple[str, object]]) -> dict[str, object]:
    d = dict(pairs)
    require(len(d) == len(pairs), "duplicate JSON key")
    return d


def load(root: Path = DATA) -> Catalogue:
    def read(path: Path):
        return json.loads(path.read_text(encoding="utf8"), object_pairs_hook=unique)

    def records(folder: str):
        items = []
        for file in sorted((root / folder).glob("*.json")):
            item = read(file)
            require(item["id"] == file.stem, "ID mismatch " + str(file))
            items.append(item)
        return sorted(items, key=lambda r: r["order"])

    events = []
    for file in sorted((root / "events").glob("*.json")):
        rows = read(file)
        require(all(r["start"][:4] == file.stem for r in rows), "wrong event year")
        events.extend(rows)
    raw = dict(
        acts=records("acts"),
        musicians=records("musicians"),
        events=events,
        credits=read(root / "credits.json"),
        sources=read(root / "sources/catalogue.json"),
        reference=read(root / "reference.json"),
    )
    return Catalogue.model_validate_json(json.dumps(raw))


def schemas() -> None:
    schema = Catalogue.model_json_schema()
    (DATA / "schemas/catalogue.json").write_text(
        json.dumps(schema, indent=2, ensure_ascii=False) + "\n"
    )


def publish() -> None:
    path = WEB / "src/generated/data.ts"
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(
        "import type { Catalogue } from './catalogue';\nexport const data: Catalogue = "
        + load().model_dump_json(exclude_unset=True)
        + "\n"
    )
