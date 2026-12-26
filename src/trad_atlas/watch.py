"""Compare public tour listings and host announcements without storing page content."""

import json
import re
import unicodedata
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from hashlib import sha256
from http.client import HTTPException
from pathlib import Path

from .diaries import extract, visible
from .models import Catalogue, Event
from .research import register


def _fold(text: str) -> str:
    return " ".join(
        re.findall(
            r"[a-z0-9]+",
            unicodedata.normalize("NFKD", text.casefold()).encode("ascii", "ignore").decode(),
        )
    )


_QUEENS_HALL = "https://www.thequeenshall.net/whats-on"


def _queens_hall(download: Callable[[str, int], bytes]) -> tuple[str, list[str]]:
    """Check the Folk and Roots listings for guests omitted from event titles."""
    listing = _QUEENS_HALL + "?category=616"
    html = download(listing, 12).decode("utf8", "replace")
    slugs = re.findall(
        r"""href=["'](?:https://www\.thequeenshall\.net)?/whats-on/([a-z0-9_-]+)["']""",
        html,
        re.I,
    )
    paths = [s for s in dict.fromkeys(slugs) if s not in {"archive", "other-venues"}]
    pages = [visible(html)]
    issues = [] if paths else ["check Folk and Roots links"]
    # Limit the daily requests to one page of event cards on the same host.
    for slug in paths[:12]:
        try:
            detail = visible(download(_QUEENS_HALL + "/" + slug, 12).decode("utf8", "replace"))
        except (OSError, HTTPException, ValueError):
            detail = ""
        if len(detail) < 80 or re.search(
            "access denied|just a moment|captcha challenge", detail, re.I
        ):
            issues.append("check listing " + slug)
        else:
            pages.append(detail)
    return " ".join(pages), issues


def _reason(row: list[str], saved: list[Event], previous: list[list[str]]) -> str:
    day, title, _ = row
    place = _fold(title)
    if re.search(
        r"\b(cancelled|canceled|private|postponed|withdrawn|rescheduled|tbc|livestream)\b", place
    ):
        return "status change"
    for event in saved:
        if str(event.start) <= day <= str(event.end or event.start):
            if any(
                _fold(s) and _fold(s) in place
                for s in [event.venue, event.town.split(",")[0], event.festival]
            ):
                return "saved"
            return "same day"
    for event in saved:
        if (
            abs((event.start - date.fromisoformat(day)).days) <= 7
            and _fold(event.venue)
            and _fold(event.venue) in place
        ):
            return "possible reschedule"
    for old in previous:
        if old[0] == day and old != row:
            return "changed listing"
        if (
            old[0] != day
            and old[1] == title
            and abs((date.fromisoformat(day) - date.fromisoformat(old[0])).days) <= 7
        ):
            return "possible reschedule"
    if re.search(
        r"festival|fest\b|celtic connections|garden party|skye live|winterlight|hebcelt", place
    ):
        return "festival"
    return "publish"


def scan(
    catalogue: Catalogue,
    today: str,
    cutoff: str,
    download: Callable[[str, int], bytes],
    previous: dict,
) -> tuple[dict, dict]:
    """Build a compact public feed and a separate audit trail from the previous run."""
    book = register(catalogue)
    names = {
        a.id: a.name for a in catalogue.acts if not a.inactive and a.id in book.acts
    } | catalogue.live.related
    patterns = {
        key: re.compile(r"\b" + re.escape(_fold(name)) + r"\b") for key, name in names.items()
    }
    jobs = {
        k: v
        for group in (book.acts, book.festivals, book.venues)
        for k, v in group.items()
        if v.daily != "manual"
    }

    def read(key: str) -> dict:
        source = jobs[key]
        try:
            html = download(source.source, 12).decode("utf8", "replace")
            text = visible(html)
            if source.daily == "monitor":
                if len(text) < 80 or re.search(
                    "just a moment|verify you are human|captcha challenge|access denied", text, re.I
                ):
                    return {"error": "no readable programme"}
                issues: list[str] = []
                if source.source == _QUEENS_HALL:
                    extra, issues = _queens_hall(download)
                    text += " " + extra
                folded = _fold(text)
                acts = (
                    [k for k, p in patterns.items() if p.search(folded)]
                    if key not in book.acts
                    else []
                )
                dates = re.findall(
                    r"\b20\d\d\b|\b\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\bcancelled\b|\bpostponed\b",
                    folded,
                )
                digest = sha256(json.dumps([acts, dates]).encode()).hexdigest()
                return {"mentions": acts, "digest": digest, "dates": len(dates), "issues": issues}
            rows = extract(source.daily, html, text)
            if not rows:
                return {"error": "empty diary or layout change"}
            return {
                "rows": [
                    r
                    for r in rows
                    if today <= r[0] <= cutoff and 0 < len(r[1]) <= 200 and len(r[2]) < 80
                ]
            }
        except (
            AssertionError,
            OSError,
            HTTPException,
            ValueError,
            AttributeError,
            KeyError,
            TypeError,
            RecursionError,
        ) as exc:
            return {"error": type(exc).__name__}

    feed: dict = {"tours": {}, "sources": {}, "stale": []}
    state: dict = {"date": today, "sources": {}, "history": previous.get("history", [])}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for key, result in zip(jobs, pool.map(read, jobs), strict=True):
            source = jobs[key]
            old = previous.get("sources", {}).get(key, {})
            if old.get("url") != source.source:
                old = {}
            review = []
            if "error" in result:
                result = {**old, **result}
                review.append(result["error"])
            else:
                result["checked"] = today
            result["url"] = source.source
            result["review"] = review
            state["sources"][key] = result
            if source.daily == "monitor":
                review.extend(result.pop("issues", []))
                if result.get("digest") != old.get("digest") and (old or result.get("mentions")):
                    review.append("programme changed" if old else "act mentions")
                continue
            name = names[key]
            prior = old.get("rows", [])
            for row in prior:
                if row[0] < today and row in old.get("published", []) and not old.get("error"):
                    state["history"].append(
                        dict(act=key, listing=row, source=source.source, checked=old["checked"])
                    )
            rows = [r for r in result.get("rows", []) if r[0] >= today]
            result["rows"] = rows
            saved = [e for e in catalogue.events if key in e.acts]
            approved = []
            result["held"] = []
            for item in old.get("held", []):
                if item in rows and _reason(item, saved, prior) != "saved":
                    result["held"].append(item)
            for row in rows:
                reason = _reason(row, saved, prior)
                if (
                    reason in ("changed listing", "possible reschedule")
                    and row not in result["held"]
                ):
                    result["held"].append(row)
                if reason == "publish" and row in result["held"]:
                    reason = "unresolved change"
                if reason == "publish" and any(
                    other != row and other[0] == row[0] for other in rows
                ):
                    reason = "multiple listings"
                if reason == "publish" and row not in approved:
                    approved.append(row)
                elif reason not in ("saved", "publish"):
                    review.append(row[0] + " " + reason)
            for row in prior:
                if row[0] >= today and row not in rows:
                    review.append(row[0] + " removed")
            if result.get("error"):
                approved = [r for r in approved if r in old.get("published", [])]
                if (
                    date.fromisoformat(today) - date.fromisoformat(old.get("checked", today))
                ).days > 3:
                    approved = []
                if approved:
                    feed["stale"].append(name)
            result["added"] = [r[0] for r in approved if r not in old.get("published", [])]
            result["published"] = approved
            if approved:
                feed["tours"][name] = approved
                feed["sources"][name] = source.source
    return feed, state


def summary(state: dict, path: Path) -> None:
    """Append only registered labels, stable IDs and controlled status messages."""
    with path.open("a", encoding="utf8") as f:
        print("\n## Daily source review\n", file=f)
        if not state.get("musicbrainz_available"):
            print("MusicBrainz unavailable on this run.", file=f)
        sources = state["sources"]
        failed = sum("error" in s for s in sources.values())
        print(
            f"{len(sources)} sources, {failed} failures. Check [evidence and held listings](https://github.com/JamesOwers/trad-atlas/blob/event-data/watch.json).\n",
            file=f,
        )
        for key, s in state["sources"].items():
            if s["review"] or s.get("published"):
                notes = ", ".join(s["review"])
                if s.get("added"):
                    notes += " added " + ", ".join(s["added"])
                if s.get("mentions"):
                    notes += " " + ", ".join(s["mentions"])
                print(f"- [{key}]({s['url']}) {len(s.get('published', []))} live {notes}", file=f)
