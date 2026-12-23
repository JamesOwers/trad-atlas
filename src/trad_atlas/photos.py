"""Check reviewed Commons thumbnails independently of site builds."""

from collections.abc import Callable
from http.client import HTTPException
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from .models import Catalogue

AGENT = "TradAtlas/1.0 (https://github.com/JamesOwers/trad-atlas/issues/69)"


def probe(url: str) -> str:
    """Read only the start of a thumbnail. Keep transport failures separate from removals."""
    request = Request(url, headers={"User-Agent": AGENT})
    try:
        with urlopen(request, timeout=8) as response:
            prefix = response.read(12)
            if response.headers.get_content_type().startswith("image/") and (
                prefix.startswith((b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n")) or prefix[8:] == b"WEBP"
            ):
                return "ok"
            return "unexpected content"
    except HTTPError as error:
        return f"HTTP {error.code}"
    except (OSError, HTTPException):
        return "connection error"


def report(catalogue: Catalogue, check: Callable[[str], str] = probe) -> str:
    """Summarise coverage and retry missing files after the first pass."""
    records = [*catalogue.musicians, *catalogue.acts]
    lines = [
        "## Portrait review",
        *[
            f"{sum(bool(r.portrait) for r in entries)} of {len(entries)} {label} have photos."
            for label, entries in [("musicians", catalogue.musicians), ("acts", catalogue.acts)]
        ],
    ]
    failures = []
    results: dict[str, str] = {}
    for record in records:
        photo = record.portrait
        if photo is None:
            continue
        if photo.image not in results:
            results[photo.image] = check(photo.image)
        result = results[photo.image]
        if result != "ok":
            failures.append((record.id, photo, result))
        if result == "HTTP 429":
            lines.append("Host rate limit reached. Remaining photos were not checked.")
            break

    missing = {"HTTP 404", "HTTP 410", "unexpected content"}
    for identity, photo, result in failures:
        label = "Retry later"
        if result in missing and "HTTP 429" not in results.values():
            result = check(photo.image)
            if result == "ok":
                continue
            if result in missing:
                label = "Review file and related sources"
        lines.append(
            f"- {label} ({result}) [{identity}]({photo.source}) · [image]({photo.image}) · checked {photo.checked}"
        )
    return "\n".join(lines)
