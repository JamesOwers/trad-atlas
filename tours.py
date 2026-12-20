"""Read public tour diaries. Keep only dated event descriptions and source links."""
import json, os, re
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False
    def handle_starttag(self, tag, attrs):
        if tag in ('style','script','noscript','svg'):
            self.skip = True
        if tag in ('li','article','h3','p','br','time'):
            self.parts.append('|')
    def handle_endtag(self, tag):
        if tag in ('style','script','noscript','svg'):
            self.skip = False
        if tag in ('li','article','h3','p','time'):
            self.parts.append('|')
    def handle_data(self, text):
        if not self.skip and text.strip():
            self.parts.append(' '.join(text.split()))

def parse(html):
    parser=Text()
    parser.feed(html)
    text=' '.join(parser.parts)
    text=re.sub(r'[ |]+',' ',text)
    pattern=r'(\d{1,2} [A-Za-z]{3} 20\d\d) ([^·]{1,155}?) · ([A-Za-z ]+?)(?= Buy| Sold| Tickets| More| Book| [A-Z][a-z]{2} \d|$)'
    for date,venue,country in re.findall(pattern,text):
        yield [datetime.strptime(date,'%d %b %Y').date().isoformat(),venue.strip(),country.strip()]

if __name__=='__main__':
    dest=Path(os.environ['RUNNER_TEMP'])/'events.json'
    data=json.loads(dest.read_text())
    for name,url in [('Skipinnish','https://skipinnish.com/live')]:
        try:
            req=Request(url,headers={'User-Agent':'TradAtlas/1.0 (+https://github.com/JamesOwers/trad-atlas)'})
            with urlopen(req,timeout=15) as page:
                html=page.read(2000000).decode('utf8','replace')
            rows=[r for r in parse(html) if r[0]>=data['date']]
            print(name,len(rows),rows[:1],rows[-1:])
            if rows:
                data['tours'][name]=rows
        except Exception as e:
            print(name,str(e))
    if not data['tours'] and data['events'] is None:
        raise SystemExit('All feeds unavailable')
    dest.write_text(json.dumps(data,ensure_ascii=False))
