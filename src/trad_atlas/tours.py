"""Read public tour diaries. Keep only dated event descriptions and source links."""

import re
from datetime import datetime
from html.parser import HTMLParser


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts: list[str] = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script", "noscript", "svg"):
            self.skip = True
        if tag in ("li", "article", "h3", "p", "br", "time"):
            self.parts.append("|")

    def handle_endtag(self, tag):
        if tag in ("style", "script", "noscript", "svg"):
            self.skip = False
        if tag in ("li", "article", "h3", "p", "time"):
            self.parts.append("|")

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.parts.append(" ".join(data.split()))


def parse(html: str):
    parser = Text()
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
