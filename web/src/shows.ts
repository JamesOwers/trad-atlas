import { carry } from './navigation';
import { listings, inactiveActs, position, Band, Row } from './data';
import { node, get, element } from './dom';
import { today, upcoming, addMonths, onDayChange } from './dates';
import { calendars } from './common';
interface Relation {
  artist?: { name: string; disambiguation?: string };
  place?: { name: string; area?: { name: string } };
  area?: { name: string };
}
interface LiveEvent {
  name: string;
  id: string;
  type?: string;
  time?: string;
  cancelled?: boolean;
  relations?: Relation[];
  'life-span'?: { begin?: string; end?: string };
}
export interface Feed {
  date: string;
  events: LiveEvent[] | null;
  sources?: Record<string, string>;
  stale?: string[];
  tours?: Record<string, [string, string, string][]>;
}

export const songkick = (b: Band) =>
  'https://www.songkick.com/' +
  (b.sk ? 'artists/' + b.sk : 'search?type=artists&query=' + encodeURIComponent(b.name));
export const shortDate = (d: string) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
export const fold = (s: string) =>
  (s || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const cache = new Map<Band, { time: number; results: Row[]; notice: string }>();
let current: Band,
  expanded: boolean,
  timer: ReturnType<typeof setTimeout>,
  nextRequest = 0,
  extra: Row[] = [],
  notice = '';
export function fromMusicBrainz(events: LiveEvent[], b: Band) {
  const result: Row[] = [];
  const first = today(),
    last = addMonths(first, 12);
  for (const event of events) {
    const rel = event.relations || [],
      span = event['life-span'] || {};
    const start = span.begin,
      end = span.end || start;
    if (
      !start ||
      !end ||
      !/^\d{4}-\d\d-\d\d$/.test(start) ||
      !/^\d{4}-\d\d-\d\d$/.test(end) ||
      end < first ||
      start > last ||
      event.cancelled ||
      /cancelled|canceled/i.test(event.name)
    )
      continue;
    if (
      !rel.some(
        (r) =>
          r.artist &&
          fold(r.artist.name) === fold(b.name) &&
          (b.name !== 'Copper Dogs' || /oban|argyll/i.test(r.artist.disambiguation + ' ' + event.name)) &&
          (b.name !== 'Sian' ||
            /gaelic|gàidhlig|cormack|ceitlin/i.test(r.artist.disambiguation + ' ' + event.name)) &&
          (b.name !== 'RANT' ||
            /fiddle|scottish folk|chamber.folk/i.test(r.artist.disambiguation + ' ' + event.name)) &&
          (b.name !== 'LUSA' ||
            /innes strachan|niteworks|scottish|skye/i.test(r.artist.disambiguation + ' ' + event.name)) &&
          (b.name !== 'Shunya' ||
            /alan keary|manchester|irish violin/i.test(r.artist.disambiguation + ' ' + event.name)) &&
          (b.name !== 'FARA' ||
            /orkney|orcadian|scottish folk/i.test(r.artist.disambiguation + ' ' + event.name)) &&
          (b.name !== 'MAL' ||
            /malachy arnold|scottish harp/i.test(r.artist.disambiguation + ' ' + event.name)),
      )
    )
      continue;
    const place = rel.find((r) => r.place)?.place;
    const location = place?.area?.name || rel.find((r) => r.area)?.area?.name || '';
    const festival = /festival/i.test(event.type + ' ' + event.name);
    result.push([
      start,
      end === start ? '' : end,
      b.name,
      location,
      '',
      place?.name || event.name,
      festival ? event.name : '',
      event.time?.slice(0, 5) || '',
      'https://musicbrainz.org/event/' + encodeURIComponent(event.id),
      '',
    ]);
  }
  return result;
}
export function merged(b: Band, live: Row[]) {
  const first = today(),
    last = addMonths(first, 12);
  const rows = listings.filter((r) => upcoming(r, first) && r[2].split(' + ').includes(b.name));
  for (const r of live) {
    if (!upcoming(r, first) || r[0] > last) continue;
    if (
      r[10] === 'diary' &&
      rows.some(
        (a) =>
          a[0] <= r[0] &&
          r[0] <= (a[1] || a[0]) &&
          (a[1] || fold(r[5]).includes(fold(a[5])) || fold(r[5]).includes(fold(a[3].split(',')[0]))),
      )
    )
      continue;
    const match = rows.find(
      (a) =>
        a[0] <= (r[1] || r[0]) &&
        r[0] <= (a[1] || a[0]) &&
        (fold(a[5]) === fold(r[5]) || (r[6] && fold(a[6]) === fold(r[6]))),
    );
    if (!match) rows.push(r);
  }
  return rows.sort((a, b) => a[0].localeCompare(b[0]));
}

function renderDates() {
  const list = element('dates'),
    more = get('more', 'button');
  const all = merged(current, extra);
  const rows = all.filter(
    (r) =>
      (!get('scotland', 'input').checked ||
        r[4] === 'Scotland' ||
        /\b(scotland|glasgow|edinburgh|inverness|aberdeen|dundee|stirling)\b/i.test(r[3])) &&
      (!get('fest', 'input').checked || r[6]),
  );
  element('status').textContent = rows.length + ' of ' + all.length + ' upcoming · ' + notice;
  list.replaceChildren();
  if (!rows.length)
    list.append(
      node(
        'p',
        all.length
          ? 'No matches. Try clearing a filter.'
          : inactiveActs.has(current.name)
            ? 'No upcoming shows.'
            : 'No dates listed here yet. Check the tour links above for announcements.',
      ),
    );
  more.hidden = rows.length <= 6;
  more.textContent = expanded ? 'Show fewer dates' : 'Show all ' + rows.length + ' dates';
  for (const r of rows.slice(0, expanded ? rows.length : 6)) {
    const [start, end, names, city, country, venue, fest, note, url, second, source] = r;
    const item = node('article'),
      when = node('div'),
      where = node('div'),
      links = node('div');
    when.append(node('strong', shortDate(start)));
    if (end) when.append(node('small', 'to ' + shortDate(end)));
    const live = url.startsWith('https://musicbrainz.org/');
    when.append(node('small', live ? 'MusicBrainz' : source === 'diary' ? 'Tour diary' : 'Saved listing'));
    where.append(node('strong', [fest || venue, city, country].filter(Boolean).join(' · ')));
    const details = [fest && venue !== fest ? venue : '', names.includes(' + ') ? names : '', note]
      .filter(Boolean)
      .join(' · ');
    if (details) where.append(node('small', details));
    for (const href of [url, second].filter(Boolean)) {
      const link = node('a', new URL(href).hostname.replace(/^www\./, '') + ' ↗');
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      links.append(link);
    }
    if (position(r).point) {
      const mapLink = node('a', 'Map →');
      mapLink.className = 'sources-map';
      mapLink.href = carry('map.html?' + new URLSearchParams({ event: r[0] + '|' + r[2] + '|' + r[5] }));
      links.append(mapLink);
    }
    links.className = 'sources';
    where.append(calendars(r));
    item.append(when, where, links);
    list.append(item);
  }
}
const diaries = new Map([
  ['Skipinnish', 'https://skipinnish.com/live'],
  ['Flook', 'https://flook.co.uk/tour/'],
]);
let daily: Promise<Feed | null>,
  loadedAt = 0;
export function latestData() {
  if (!daily || Date.now() - loadedAt > 900000) {
    loadedAt = Date.now();
    daily = fetch('https://raw.githubusercontent.com/JamesOwers/trad-atlas/event-data/events.json', {
      credentials: 'omit',
      signal: AbortSignal.timeout(5500),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return daily;
}
export function diaryRows(data: Feed, b: Band) {
  const url = data.sources?.[b.name] ?? diaries.get(b.name);
  if (!url || !/^https:\/\/[^/\s]+\//i.test(url)) return [];
  return (data?.tours?.[b.name] || []).map(([date, title, country]): Row => [
    date,
    '',
    b.name,
    '',
    country,
    title,
    /festival|fest\b/i.test(title) ? title : '',
    '',
    url,
    '',
    'diary',
  ]);
}
async function checkLive(b: Band) {
  let data;
  try {
    data = await latestData();
  } catch {}
  if (current !== b) return;
  if (data && Math.abs(Date.now() - Date.parse(data.date)) < 4 * 86400000) {
    extra = diaryRows(data, b);
    const sources = extra.length ? [data.stale?.includes(b.name) ? 'Cached diary' : 'Tour diary'] : [];
    if (Array.isArray(data.events)) {
      extra.push(...fromMusicBrainz(data.events, b));
      sources.push(data.stale?.includes('MusicBrainz') ? 'Cached MusicBrainz' : 'MusicBrainz');
    }
    if (sources.length) {
      notice = sources.join(' + ') + ' · Feed from ' + shortDate(data.date);
      cache.set(b, { time: Date.now(), results: extra, notice });
      renderDates();
      return;
    }
  }
  if (current !== b) return;
  // Debounce rapid selections and respect the public service's rate limit.
  if (Date.now() < nextRequest) {
    timer = setTimeout(() => checkLive(b), nextRequest - Date.now());
    return;
  }
  nextRequest = Date.now() + 1200;
  const ctrl = new AbortController(),
    timeout = setTimeout(() => ctrl.abort(), 9000);
  try {
    const first = today();
    const query = 'artist:"' + b.name + '" AND begin:[' + first + ' TO ' + addMonths(first, 12) + ']';
    const res = await fetch(
      'https://musicbrainz.org/ws/2/event/?' + new URLSearchParams({ query, fmt: 'json', limit: '100' }),
      { signal: ctrl.signal, credentials: 'omit' },
    );
    if (!res.ok) throw Error(String(res.status));
    const results = fromMusicBrainz((await res.json()).events, b);
    cache.set(b, { time: Date.now(), results, notice: 'MusicBrainz checked in the last 15 min' });
    if (current !== b) return;
    extra = results;
    notice = 'MusicBrainz checked · Coverage varies';
  } catch {
    if (current !== b) return;
    notice = 'Live lookup unavailable · Saved listings only';
  } finally {
    clearTimeout(timeout);
  }
  renderDates();
}
export function showArtist(b: Band) {
  clearTimeout(timer);
  current = b;
  expanded = false;
  extra = [];
  element('showtitle').textContent = b.name + ' · Gigs & festivals';
  const tour = get('tour', 'a');
  tour.href = b.bit || 'https://www.bandsintown.com/search?searchTerm=' + encodeURIComponent(b.name);
  tour.textContent = 'Bandsintown ↗';
  const official =
    diaries.get(b.name) ||
    {
      Sian: 'https://sianmusic.com/tour',
      RANT: 'https://www.rantfiddles.com/live-dates',
      'The Poozies': 'https://poozies.co.uk/',
      Shunya: 'https://www.shunyamusic.com/live-1',
      'Beth Malcolm': 'https://www.bethmalcolm.com/live-dates/',
      'Siobhan Miller': 'https://www.siobhanmiller.com/tour-dates',
      'Hò-rò': 'https://www.musichoro.com/',
      'Beinn Lee': 'https://www.bandsintown.com/a/14767007-beinn-lee',
      Dàimh: 'https://www.daimh.net/',
      'North Sea Gas': 'https://www.northseagas.co.uk/',
      'Peat and Diesel': 'https://www.ticketmaster.co.uk/peat-and-diesel-tickets/artist/5278161',
      KINTRA: 'https://ra.co/dj/kintra',
      Plantec: 'https://www.plantec.fr/en',
      'Afro Celt Sound System': 'https://www.bandsintown.com/a/13226',
      Shooglenifty: 'https://www.shooglenifty.com/',
      'An Dannsa Dub': 'https://www.andannsadub.com/',
      'Kinnaris Q': 'https://www.kinnarisq.com/',
    }[b.name];
  if (official) {
    tour.href = official;
    tour.textContent = new URL(official).hostname.replace(/^www\./, '') + ' ↗';
  }
  tour.hidden = inactiveActs.has(b.name);
  get('more', 'button').onclick = () => {
    expanded = !expanded;
    renderDates();
    if (!expanded) element('showtitle').scrollIntoView();
  };
  for (const id of ['fest', 'scotland'])
    element(id).onchange = () => {
      expanded = false;
      renderDates();
    };
  const recent = cache.get(b);
  if (inactiveActs.has(b.name)) notice = inactiveActs.get(b.name)!;
  else if (recent && Date.now() - recent.time < 900000) {
    extra = recent.results;
    notice = recent.notice;
  } else {
    notice = 'Checking for more dates…';
    timer = setTimeout(() => checkLive(b), 400);
  }
  renderDates();
}
onDayChange(() => {
  if (current) showArtist(current);
});
