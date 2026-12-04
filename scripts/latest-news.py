"""Generate the homepage's single latest-news card from the newest NEWS article."""
from html.parser import HTMLParser
from html import escape
from pathlib import Path
import re
import sys
from datetime import date

class News(HTMLParser):
    def __init__(self):
        super().__init__()
        self.articles = []
        self.current = None
        self.field = None
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "details" and "news" in attrs.get("class", "").split():
            self.current = {"id": attrs.get("id", ""), "date": "", "time": "", "title": ""}
        elif self.current is not None:
            if tag == "time" and "date" in attrs.get("class", "").split():
                self.current["date"] = attrs.get("datetime", "")
                self.field = "time"
            elif tag == "h2":
                self.field = "title"
    def handle_data(self, data):
        if self.current is not None and self.field:
            self.current[self.field] += data
    def handle_endtag(self, tag):
        if tag in ("time", "h2"):
            self.field = None
        elif tag == "details" and self.current is not None:
            self.articles.append(self.current)
            self.current = None
            self.field = None

news, index = map(Path, sys.argv[1:])
parser = News()
parser.feed(news.read_text(encoding="utf-8"))
assert parser.articles, "No NEWS entries"
for a in parser.articles:
    assert re.fullmatch(r"[a-zA-Z0-9_-]+", a["id"]) and a["title"].strip() and a["time"].strip(), a
    date.fromisoformat(a["date"])
assert len({a["id"] for a in parser.articles}) == len(parser.articles), "Duplicate news IDs"
# max() keeps the first article on ties: put newest same-day stories first.
a = max(parser.articles, key=lambda a: date.fromisoformat(a["date"]))
card = ('<!-- LATEST_NEWS_START --><a id="latestNews" href="news.html#'
        + escape(a["id"], quote=True) + '"><span class="latest-news-meta"><span>LATEST NEWS</span><time datetime="'
        + escape(a["date"], quote=True) + '">' + escape(a["time"].strip())
        + '</time></span><strong>' + escape(a["title"].strip())
        + '</strong><span class="latest-news-more">詳しく見る ›</span></a><!-- LATEST_NEWS_END -->')
html = index.read_text(encoding="utf-8")
html, count = re.subn(r"<!-- LATEST_NEWS_START -->.*?<!-- LATEST_NEWS_END -->", lambda _: card, html, flags=re.S)
assert count == 1, "Expected exactly one latest news card"
assert html.index('class="title-art"') < html.index('id="latestNews"') < html.index('id="playerHub"')
index.write_text(html, encoding="utf-8")
print("Latest NEWS:", a["date"], a["title"])
