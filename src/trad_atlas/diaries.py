"""Read dated public listings from reviewed first-party tour formats."""

import json
import re
from datetime import date, datetime
from html import unescape

from .tours import _Text, parse


def visible(html: str) -> str:
    """Reduce a diary to its visible words without following embedded links."""
    parser = _Text()
    parser.feed(html)
    return " ".join(s for s in parser.parts if s != "|")


def _date(value: str) -> str:
    value = re.sub(r"(?<=\d)(st|nd|rd|th)\b", "", value, flags=re.I)
    for fmt in ("%d %B %Y", "%d %b %Y"):
        try:
            return datetime.strptime(value, fmt).date().isoformat()
        except ValueError:
            pass
    raise ValueError("unexpected diary date")


def _structured(html: str) -> list[list[str]]:
    results = []
    for raw in re.findall(
        r"""<script\b[^>]*type=["']application/ld\+json["'][^>]*>(.*?)</script>""",
        html,
        re.I | re.S,
    ):
        try:
            data = json.loads(raw)
        except ValueError:
            continue
        items = data if isinstance(data, list) else [data]
        for obj in items:
            if not isinstance(obj, dict):
                continue
            if isinstance(obj.get("@graph"), list):
                items.extend(obj["@graph"])
            if obj.get("@type") not in ("MusicEvent", "Event"):
                continue
            start = date.fromisoformat(obj["startDate"].split("T")[0]).isoformat()
            status = obj.get("eventStatus", "EventScheduled").split("/")[-1]
            venue = obj.get("location") or {}
            address = venue.get("address", {})
            if isinstance(address, str):
                place = address
                country = (
                    address.split(", ")[-1]
                    if ", " in address and venue.get("name") != "Celtic Connections"
                    else ""
                )
            else:
                place = address.get("addressLocality", "")
                country = address.get("addressCountry", "")
                if isinstance(country, dict):
                    country = country.get("name", "")
            name = venue.get("name", "")
            if not name:
                continue
            title = unescape(" ".join(filter(None, [name, place])))
            event_name = unescape(obj.get("name", ""))
            if (
                re.search(r"festival|fest\b|celtic connections|hogmanay", event_name, re.I)
                and event_name not in title
            ):
                title = event_name + " · " + title
            if status != "EventScheduled" or "OnlineEventAttendanceMode" in obj.get(
                "eventAttendanceMode", ""
            ):
                title = "Withdrawn or changed " + title
            if country and title.endswith(", " + country):
                title = title.removesuffix(", " + country)
            results.append([start, title, country])
    return results


def extract(method: str, html: str, text: str) -> list[list[str]]:
    """Parse one registered diary. Reject unfamiliar layouts rather than guessing dates."""
    if method == "skipinnish":
        return list(parse(html))
    if method == "structured":
        return _structured(html)
    if method == "magnetic":
        # The German agency also lists other artists. Only accept this band's headings.
        months = (
            "Januar Februar März April Mai Juni Juli August September Oktober November Dezember"
        )
        dates = re.split(r"\b(\d{1,2})\. (" + months.replace(" ", "|") + r") (20\d\d)\b", text)
        numbers: dict[str, int] = {name: n for n, name in enumerate(months.split(), 1)}
        shows = []
        for i in range(1, len(dates), 4):
            day, month, year, block = dates[i : i + 4]
            match = re.search(
                r"The Outside Track\s*//\s*(.{1,80}?) - (.{1,120}?)(?= Mehr zur Veranstaltung|$)",
                block,
            )
            if match and not re.search(r"abgesagt|verschoben|cancelled", block, re.I):
                start = date(int(year), numbers[month], int(day))
                town, venue = match.groups()
                shows.append([start.isoformat(), f"{venue.strip()}, {town}", "Germany"])
        return shows
    if method == "flook":
        return [
            [_date(d), v.strip(), ""]
            for d, v in re.findall(
                r"(\d{1,2}\w{2} [A-Za-z]+ 20\d\d) (.{2,150}?)(?= \d{1,2}\w{2} [A-Za-z]+ 20\d\d| Follow Twitter|$)",
                text,
            )
        ]
    if method == "trail":
        return [
            [_date(d), v.strip(), "Scotland"]
            for v, d in re.findall(
                r"Trail West Live at (.{2,100}?) [A-Za-z]{3} (\d{1,2} [A-Za-z]{3} 20\d\d) ", text
            )
        ]
    if method == "admiral":
        return [
            [_date(f"{d} {m} {y}"), v, ""]
            for m, d, y, v in re.findall(
                r"([A-Za-z]{3}) (\d{1,2}), (20\d\d) \d{1,2}:\d\d [AP]M (.{2,120}?) Tickets", text
            )
        ]
    if method == "miller":
        return [
            [_date(f"{d} {m} {y}"), v, c]
            for d, m, y, v, c in re.findall(
                r"(\d{1,2}) ([A-Za-z]{3}) [A-Za-z]{3} (20\d\d) (.{2,135}?), ([A-Za-z ]{2,30}?) Tickets",
                text,
            )
        ]
    if method == "dlu":
        return [
            [_date(d), v, "Australia"]
            for v, d in re.findall(
                r"(?:tickets|tour 20\d\d) ([^0-9]{2,120}?, (?:NSW|VIC|ACT|QLD|SA|WA|NT|TAS)) (\d{1,2} [a-z]+ 20\d\d)(?= tickets)",
                text,
                re.I,
            )
        ]
    if method == "peatbog":
        results = []
        for year, section in re.findall(
            r"(20\d\d) (.*?)(?= 20\d\d |$)", text.partition("Upcoming shows ")[2]
        ):
            for m, d, v in re.findall(
                r"([A-Za-z]{3}) (\d{1,2}) – (.{2,135}?) (?:Get tickets|Ticket link)", section
            ):
                results.append([_date(f"{d} {m} {year}"), v, ""])
        return results
    raise ValueError("unknown diary")
