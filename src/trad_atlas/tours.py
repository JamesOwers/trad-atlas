"""Read public tour diaries. Keep only dated event descriptions and source links."""

import re
from collections.abc import Iterator
from datetime import datetime
from html.parser import HTMLParser


class _Text(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.skip = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("style", "script", "noscript", "svg"):
            self.skip = True
        if tag in ("li", "article", "h3", "p", "br", "time"):
            self.parts.append("|")

    def handle_endtag(self, tag: str) -> None:
        if tag in ("style", "script", "noscript", "svg"):
            self.skip = False
        if tag in ("li", "article", "h3", "p", "time"):
            self.parts.append("|")

    def handle_data(self, data: str) -> None:
        if not self.skip and data.strip():
            self.parts.append(" ".join(data.split()))


def parse(html: str) -> Iterator[list[str]]:
    """Extract listings from the tour diary's visible text.

    Args:
        html: Skipinnish tour page content.

    Yields:
        ISO date, venue description and country in event-cache order.

    Examples:
        >>> list(parse("<p>11 Mar 2027 Hall · Scotland Buy</p>"))
        [['2027-03-11', 'Hall', 'Scotland']]
    """
    parser = _Text()
    parser.feed(html)
    text = " ".join(parser.parts)
    text = re.sub(r"[ |]+", " ", text)
    pattern = r"(\d{1,2} [A-Za-z]{3} 20\d\d) ([^·]{1,155}?) · ([A-Za-z ]+?)(?= Buy| Sold| Tickets| More| Book| [A-Z][a-z]{2} \d|$)"
    for date, venue, country in re.findall(pattern, text):
        yield [
            datetime.strptime(date, "%d %b %Y").date().isoformat(),
            venue.strip(),
            country.strip(),
        ]
