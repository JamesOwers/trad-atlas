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

def parse(name,html):
    parser=Text()
    parser.feed(html)
    text=' '.join(parser.parts)
    text=re.sub(r'[ |]+',' ',text)
    if name=='Skipinnish':
        for date,venue,town,country in re.findall(r'(\d{1,2} [A-Za-z]{3} 20\d\d) (.{1,100}?) ([^·]{1,55}?) · ([A-Za-z ]+?)(?= Buy| Sold| Tickets| More| Book| [A-Z][a-z]{2} \d|$)',text):
            yield [datetime.strptime(date,'%d %b %Y').date().isoformat(),venue+' '+town,country.strip()]
    else:
        text=re.sub(r'(\d)\s+(st|nd|rd|th)\b',r'\1\2',text)
        text=text.split(' Follow ')[0].strip()
        if not re.search(r'\d(?:st|nd|rd|th) [A-Za-z]+ 20\d\d',text):
            print('Diary format',text[:180])
        for date,description in re.findall(r'(\d{1,2}(?:st|nd|rd|th) [A-Za-z]+ 20\d\d) (.{2,140}?)(?= \d{1,2}(?:st|nd|rd|th) [A-Za-z]+ 20| ©| Copyright|$)',text):
            date=re.sub(r'(?<=\d)(st|nd|rd|th) ',' ',date)
            yield [datetime.strptime(date,'%d %B %Y').date().isoformat(),description,'']

if __name__=='__main__':
    dest=Path(os.environ['RUNNER_TEMP'])/'events.json'
    data=json.loads(dest.read_text())
    for name,url in [('Skipinnish','https://skipinnish.com/live'),('Flook','https://flook.co.uk/tour/')]:
        try:
            req=Request(url,headers={'User-Agent':'TradAtlas/1.0 (+https://github.com/JamesOwers/trad-atlas)'})
            with urlopen(req,timeout=15) as page:
                html=page.read(2000000).decode('utf8','replace')
            rows=[r for r in parse(name,html) if r[0]>=data['date']]
            print(name,len(rows),rows[:1],rows[-1:])
            if rows:
                data['tours'][name]=rows
        except Exception as e:
            print(name,str(e))
    if not data['tours'] and data['events'] is None:
        raise SystemExit('All feeds unavailable')
    dest.write_text(json.dumps(data,ensure_ascii=False))
