import { addActPhoto } from '../../profiles/portrait';
import { picker } from '../../festival-picker';
import { destination, favourites, isFestival, label, recommend } from '../../recommend';
import { festivalId, profileUrl, related } from '../../stages';
import { bands, roots, listings, inactiveActs, towns, position, Row, Point } from '../../data';
import { node, get, element } from '../../dom';
import {
  params,
  allRegions,
  included,
  originPoints,
  address,
  originControls,
  addDays,
  calendars,
} from '../../common';
import { addMonths, onDayChange, today, upcoming } from '../../dates';
import { diaryRows, fromMusicBrainz, shortDate, fold, merged, latestData, Feed } from '../../shows';
import { analytics } from '../../analytics';
import { setupSearch, venueKey, venueLabel } from './search';
import * as L from 'leaflet';
type Show = {
  id: string;
  point: Point;
  type: 'festival' | 'gig';
  names: string[];
  title: string;
  rows: Row[];
  precision: string;
};
type Pin = Show | { point: Point; title: string; type: 'origin'; names: string[] };

const allNames = (r: Row) => r[2].split(' + ').filter(Boolean);
const calendarActs = [
  ...bands,
  ...Object.entries(related)
    .filter(([, name]) => listings.some((r) => allNames(r).includes(name)))
    .map(([id, name]) => ({ id, name })),
];
const bandByName = new Map(calendarActs.map((b) => [b.name, b]));
const acts = new Set(
  (params.get('acts') || '').split(',').filter((id) => calendarActs.some((b) => b.id === id)),
);
const picks = favourites(params);
const mode = get('festivalMode', 'details');
const requested = params.get('festival') || '';
const onlyMatches = get('onlyMatches', 'input');
let matchNames = new Set<string>();
let previousSite = '';
const layerIds = ['gigs', 'festivals', 'homes'];
const soundLink = (name: string) => './' + address(new URLSearchParams()) + '#' + bandByName.get(name)!.id;
const keyFor = (r: Row) => [r[0], r[2], r[5]].join('|');
const list = element('results');
const cleanPoint = (p: unknown): p is Point =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 90 &&
  Math.abs(p[1]) <= 180;
const readPoint = (s: string | null) => (s ? s.split(',').map(Number) : null);
const coord = (p: Point) => p.map((v) => v.toFixed(5)).join(',');
let data: Feed | null = null,
  chosen: Show | null = null,
  artist: string | null = null,
  centre: Point | null = null,
  privateLocation = false,
  events: Show[] = [],
  pins: Pin[] = [],
  unmapped: Row[] = [];
const map = L.map('map', {
  zoomSnap: 0.25,
  zoomControl: true,
  minZoom: 0,
  maxZoom: 18,
  worldCopyJump: true,
  zoomAnimation: false,
  markerZoomAnimation: false,
});
const markers = map && L.layerGroup().addTo(map);
const paths = map && L.layerGroup().addTo(map);
const regional = () =>
  map?.fitBounds(
    [
      [55.7, -4.55],
      [56.15, -2.92],
    ],
    { padding: [12, 12], animate: false },
  );
const fitPoints = (points: Point[], maxZoom = 12) => {
  if (map && points.length) map.fitBounds(points, { padding: [32, 32], maxZoom, animate: false });
};
function makeRows() {
  const first = today();
  const unique = new Set(listings.filter((r) => upcoming(r, first)));
  if (data)
    for (const b of bands) {
      if (inactiveActs.has(b.name)) continue;
      const live = [...diaryRows(data, b), ...fromMusicBrainz(data.events || [], b)];
      for (const r of merged(b, live)) unique.add(r);
    }
  return [...unique].sort((a, b) => a[0].localeCompare(b[0]));
}
function dates() {
  const value = get('period', 'select').value,
    start = today();
  if (value === 'custom')
    return [get('first', 'input').value || start, get('last', 'input').value || '9999-12-31'];
  if (value === '7') return [start, addDays(start, 6)];
  if (value.endsWith('m')) return [start, addMonths(start, Number(value.slice(0, -1)))];
  return [start, '9999-12-31'];
}
function matches(name: string) {
  return (included(name) ?? allRegions()) && (!acts.size || acts.has(bandByName.get(name)!.id));
}
function within(p: Point) {
  return (
    !map ||
    !centre ||
    !get('radius', 'select').value ||
    map.distance(centre, p) <= 1000 * Number(get('radius', 'select').value)
  );
}
const updateSearch = setupSearch();
let venue = params.get('venue') || '';
function indexListings(shows: Show[]) {
  const rooms = new Map<string, Row[]>();
  for (const show of shows) {
    for (const row of show.rows) {
      if (
        !row[5] ||
        row[5] === row[6] ||
        /^(various venues|festival site|opening concert|tbc)$/i.test(row[5])
      )
        continue;
      if (row[2] && !allNames(row).some(matches)) continue;
      const key = venueKey(row);
      if (!rooms.has(key)) rooms.set(key, []);
      rooms.get(key)!.push(row);
    }
  }
  if (!rooms.has(venue)) venue = '';
  function chooseRoom(key: string) {
    clearSelection();
    venue = key;
    build();
    fit();
    showSelection();
  }
  updateSearch([
    ...calendarActs
      .filter(({ name }) => matches(name))
      .map(({ name }) => ({
        kind: 'Act' as const,
        name,
        detail: '',
        choose: () => {
          reset();
          selectArtist(name);
          get('lines', 'button').click();
        },
      })),
    ...shows
      .filter((g) => g.type === 'festival')
      .map((g) => ({
        kind: 'Festival' as const,
        name: g.title,
        detail: g.rows[0][3] + ' · ' + shortDate(g.rows[0][0]),
        choose: () => {
          reset();
          const target = events.find((item) => item.id === g.id);
          if (target) {
            fitPoints([target.point]);
            selectEvent(target);
          }
        },
      })),
    ...[...rooms].map(([key, rows]) => ({
      kind: 'Venue' as const,
      name: rows[0][5],
      detail: [rows[0][3], rows[0][4]].filter(Boolean).join(' · '),
      choose: () => chooseRoom(key),
    })),
  ]);
  return rooms.get(venue);
}
function build() {
  const [from, to] = dates(),
    groups = new Map<string, Show>();
  unmapped = [];
  pins = [];
  for (const r of makeRows()) {
    if ((r[1] || r[0]) < from || r[0] > to || !get(r[6] ? 'festivals' : 'gigs', 'input').checked) continue;
    const { point, precision } = position(r);
    if (!cleanPoint(point)) {
      if (allNames(r).some(matches)) unmapped.push(r);
      continue;
    }
    if (!within(point)) continue;
    const id = r[6] ? [r[6], r[3], r[0].slice(0, 4)].join('|') : keyFor(r);
    if (!groups.has(id))
      groups.set(id, {
        id,
        point,
        precision,
        type: r[6] ? 'festival' : 'gig',
        rows: [],
        names: [],
        title: r[6] || r[2],
      });
    const group = groups.get(id)!;
    group.rows.push(r);
    if (group.rows.length > 1 && group.rows.some((a) => a[5] !== r[5])) {
      group.point = towns[r[3]] || point;
      group.precision = 'Multiple venues · area pin';
    }
  }
  events = [...groups.values()].filter((g) =>
    g.rows.some((r) => (r[2] ? allNames(r).some(matches) : !acts.size && allRegions())),
  );
  if (onlyMatches.checked) {
    events = events.filter((g) => g.type === 'festival' && matchNames.has(g.title));
    unmapped = [];
  }
  // Index the full filtered area before narrowing multi-venue festival programmes.
  const roomRows = indexListings(events);
  if (roomRows) {
    const selectedRows = new Set(roomRows);
    events = events.flatMap((g) => {
      const rows = g.rows.filter((row) => selectedRows.has(row));
      if (!rows.length) return [];
      const { point, precision } = position(rows[0]);
      return [{ ...g, rows, point, precision }];
    });
    unmapped = [];
  }
  for (const g of events) g.names = [...new Set(g.rows.flatMap(allNames))];
  pins.push(...events);
  if (!onlyMatches.checked && !venue && get('homes', 'input').checked)
    for (const { name } of bands.filter((b) => matches(b.name))) {
      for (const point of originPoints(name))
        if (within(point)) pins.push({ point, type: 'origin', title: name, names: [name] });
    }
  const count = acts.size;
  get('picker', 'details').querySelector('summary')!.textContent = count
    ? count + ' selected'
    : 'All artists';
  element('range').hidden = get('period', 'select').value !== 'custom';
  get('sound', 'a').href =
    './' + address(new URLSearchParams()) + (acts.size === 1 ? '#' + [...acts][0] : '');
}
function sync() {
  const q = new URLSearchParams();
  if (onlyMatches.checked) q.set('matches', '1');
  if (picks.size) q.set('favourites', [...picks].join(','));
  if (previousSite) q.set('festival', previousSite);
  if (acts.size) q.set('acts', [...acts].join(','));
  for (const id of layerIds)
    if (get(id, 'input').checked !== (id !== 'homes')) q.set(id, get(id, 'input').checked ? '1' : '0');
  if (get('period', 'select').value) q.set('period', get('period', 'select').value);
  if (get('period', 'select').value === 'custom')
    for (const id of ['first', 'last']) if (get(id, 'input').value) q.set(id, get(id, 'input').value);
  if (centre && !privateLocation && get('radius', 'select').value) {
    q.set('centre', coord(centre));
    q.set('radius', get('radius', 'select').value);
  }
  if (map && !privateLocation) {
    const c = map.getCenter();
    q.set('view', coord([c.lat, c.lng]) + ',' + map.getZoom());
  }
  if (venue) q.set('venue', venue);
  if (artist) q.set('artist', bandByName.get(artist)!.id);
  if (chosen) q.set('event', keyFor(chosen.rows[0]));
  history.replaceState(null, '', location.pathname + address(q));
}
function external(label: string, href: string) {
  const a = node('a', label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function artistLinks(names: string[]) {
  const wrap = node('div');
  wrap.className = 'row';
  for (const name of names) {
    const button = node('button', name);
    button.className = 'artistChoice';
    button.setAttribute('aria-pressed', String(artist === name));
    button.title = artist === name ? 'Clear selection' : 'Show gigs and festivals for ' + name;
    button.onclick = () => selectArtist(name);
    wrap.append(button);
  }
  return wrap;
}
function artistCard(name: string) {
  const wrap = node('div'),
    sound = node('a', roots[name] ? 'Sound map →' : 'Shared stages →');
  sound.className = 'sound-link';
  sound.href = roots[name] ? soundLink(name) : profileUrl(bandByName.get(name)!.id);
  wrap.className = 'card' + (artist === name ? ' chosen' : '');
  if ((chosen && !chosen.names.includes(name)) || (artist && artist !== name)) wrap.classList.add('muted');
  const id = bandByName.get(name)!.id;
  if (artist === name || (!artist && acts.size === 1 && acts.has(id))) addActPhoto(wrap, id, name);
  wrap.append(artistLinks([name]), node('p', roots[name]?.[2] ?? 'Related act'), sound);
  if (roots[name]) {
    const stages = node('a', 'Shared stages →');
    stages.href = profileUrl(bandByName.get(name)!.id);
    wrap.append(' · ', stages);
  }
  return wrap;
}
function artistRows(g: Show) {
  return g.rows.filter((r) => allNames(r).includes(artist || ''));
}
function card(g: Pin) {
  const wrap = node('div');
  wrap.className = 'card' + (g === chosen ? ' chosen' : '');
  if (g.type === 'origin') return artistCard(g.title);
  if ((chosen && g !== chosen) || (artist && !g.names.includes(artist || ''))) wrap.classList.add('muted');
  const linked = artist && g.names.includes(artist);
  const rows = linked ? artistRows(g) : g.rows;
  const first = rows[0],
    last = rows
      .map((r) => r[1] || r[0])
      .sort()
      .pop()!;
  const heading = node('button', g.title);
  heading.className = 'title';
  heading.onclick = () => selectEvent(g);
  heading.setAttribute('aria-expanded', String(chosen === g));
  const distance = centre && map ? ' · ' + (map.distance(centre, g.point) / 1000).toFixed(1) + ' km' : '';
  wrap.append(
    node('small', shortDate(first[0]) + (first[0] === last ? '' : ' – ' + shortDate(last)) + distance),
    heading,
  );
  wrap.append(node('p', [rows.length === 1 ? first[5] : '', first[3], first[4]].filter(Boolean).join(' · ')));
  if (linked) {
    if (first[7]) wrap.append(node('small', first[7]));
    if (rows.length === 1) wrap.append(calendars(first));
  } else if (first[6] && chosen !== g)
    wrap.append(node('small', g.names.join(' · ') || 'Programme to follow'));
  if (chosen === g) {
    const id = g.type === 'festival' && festivalId(g.title);
    if (id) {
      const a = node('a', 'Festival history and previous performers →');
      a.href = profileUrl(id);
      const more = node('a', 'Find festivals →');
      more.href = destination('festivals.html', picks, id);
      wrap.append(a, node('br'), more);
    }
    wrap.append(
      node('small', g.names.length ? g.precision + ' · Choose an artist to see their dates' : g.precision),
    );
    for (const r of g.rows) {
      const perf = node('div');
      perf.className = 'performance';
      perf.append(artistLinks(allNames(r)));
      const summary = [shortDate(r[0]) + (r[1] ? ' – ' + shortDate(r[1]) : ''), r[5], r[7]]
        .filter(Boolean)
        .join(' · ');
      perf.append(node('p', summary));
      const links = node('div');
      links.className = 'row';
      for (const href of [r[8], r[9]].filter(Boolean))
        links.append(external(new URL(href).hostname.replace(/^www\./, '') + ' ↗', href));
      perf.append(links, calendars(r));
      wrap.append(perf);
    }
  } else {
    const a = external('Listing ↗', first[8]);
    const expand = node('button', first[6] ? 'Line-up & dates' : 'Details & calendar');
    expand.className = 'expand';
    expand.onclick = () => selectEvent(g);
    wrap.append(expand, a);
  }
  return wrap;
}
function relatedEvents() {
  return events
    .filter((g) => g.names.includes(artist || ''))
    .sort((a, b) => artistRows(a)[0][0].localeCompare(artistRows(b)[0][0]));
}
function clearSelection() {
  previousSite = '';
  chosen = null;
  artist = null;
  map?.closePopup();
}
function showSelection() {
  render();
  list.scrollTop = 0;
  if (innerWidth < 841) element('map').scrollIntoView({ block: 'start' });
}
function selectArtist(name: string) {
  const toggle = artist === name;
  if (!toggle)
    window.atlasMetrics?.act(bandByName.get(name)!.id, chosen?.names.includes(name) ? 'lineup' : 'geo');
  clearSelection();
  if (!toggle) artist = name;
  showSelection();
}
function selectEvent(g: Show) {
  const toggle = chosen === g;
  clearSelection();
  if (!toggle) {
    window.atlasMetrics?.open(g.rows);
    chosen = g;
    if (map && !map.getBounds().contains(g.point)) map.panTo(g.point, { animate: false });
  }
  showSelection();
}
function dot(p: Point, type: string, title: string, count = 1, state = '') {
  const active = state === 'active',
    size = count > 1 ? 36 : active ? 28 : state === 'linked' ? 23 : 20;
  const icon = L.divIcon({
    className: 'pin ' + type + ' ' + state,
    html: count > 1 ? String(count) : '',
    iconSize: [size, size],
  });
  const marker = L.marker(p, {
    title,
    alt: title,
    icon,
    keyboard: true,
    opacity: state === 'muted' ? 0.16 : 1,
    zIndexOffset: active ? 3000 : state === 'linked' ? 1500 : 0,
  }).addTo(markers);
  marker.getElement()?.setAttribute('aria-label', title);
  marker.getElement()?.setAttribute('aria-pressed', String(active));
  return marker;
}
function line(a: Point, b: Point) {
  L.polyline([a, b], { color: '#006d61', opacity: 0.55, weight: 3, interactive: false }).addTo(paths);
}
function choosePin(p: Pin) {
  if (p.type === 'origin') selectArtist(p.title);
  else selectEvent(p);
}
function chooser(point: Point, items: Pin[]) {
  const div = node('div');
  div.className = 'pinChoices';
  for (const item of items) {
    const btn = node(
      'button',
      item.type === 'origin' ? item.title : shortDate(item.rows[0][0]) + ' · ' + item.title,
    );
    btn.onclick = () => choosePin(item);
    div.append(btn);
  }
  L.popup({ maxHeight: 190, autoPanPadding: [14, 14] })
    .setLatLng(point)
    .setContent(div)
    .openOn(map);
}
function drawPins() {
  markers.clearLayers();
  paths.clearLayers();
  const active = !!(chosen || artist);
  element('map').classList.toggle('highlighting', active);
  if (centre && get('radius', 'select').value) {
    L.circle(centre, {
      radius: Number(get('radius', 'select').value) * 1000,
      weight: 1,
      color: '#007870',
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(paths);
    L.circleMarker(centre, { radius: 4, color: '#223f40', fillOpacity: 1 }).addTo(paths);
  }
  // Keep connected markers separate from faded clusters, even if they share a town.
  const selected: Pin[] = artist
    ? originPoints(artist).map((point) => ({ point, title: artist!, type: 'origin', names: [artist!] }))
    : chosen
      ? [chosen]
      : [];
  const links: Pin[] = artist ? relatedEvents() : [];
  if (chosen)
    for (const name of chosen.names)
      for (const point of originPoints(name)) {
        links.push({ point, type: 'origin', title: name, names: [name] });
      }
  const clusters: { xy: L.Point; items: Pin[]; state: string }[] = [];
  function cluster(p: Pin, state: string) {
    const xy = map.latLngToLayerPoint(p.point);
    const found = clusters.find((c) => c.state === state && c.xy.distanceTo(xy) < 36);
    if (found) found.items.push(p);
    else clusters.push({ xy, items: [p], state });
  }
  for (const p of pins) {
    if (
      p === chosen ||
      (artist && p.names.includes(artist)) ||
      (chosen && p.type === 'origin' && chosen.names.includes(p.title))
    )
      continue;
    cluster(p, active ? 'muted' : '');
  }
  for (const item of links) {
    for (const pin of selected) line(pin.point, item.point);
    cluster(item, 'linked');
  }
  for (const { items, state, xy } of clusters) {
    const first = items[0],
      many = items.length > 1;
    const type = items.every((i) => i.type === first.type) ? first.type : 'mixed';
    // Offset the linked pin when a band is playing its home town.
    let point = first.point;
    if (state === 'linked' && selected.some((p) => map.latLngToLayerPoint(p.point).distanceTo(xy) < 35)) {
      const offset = map.latLngToContainerPoint(first.point).x > map.getSize().x / 2 ? -40 : 40;
      const location = map.layerPointToLatLng(xy.add([offset, 0]));
      point = [location.lat, location.lng];
      line(first.point, point);
    }
    const marker = dot(
      point,
      type,
      many ? items.length + ' nearby markers' : first.title,
      items.length,
      state,
    );
    marker.on('click', () => {
      if (!many) {
        choosePin(first);
        return;
      }
      const distinct = new Set(items.map((i) => coord(i.point)));
      if (state === 'linked' || distinct.size === 1 || map.getZoom() >= 17) {
        chooser(point, items);
        return;
      }
      fitPoints(
        items.map((i) => i.point),
        18,
      );
    });
  }
  for (const p of selected) dot(p.point, p.type, p.title, 1, 'active').on('click', () => choosePin(p));
}
function render() {
  const visible = pins.filter((p) => !map || map.getBounds().contains(p.point));
  if (map) drawPins();
  const shown = visible.filter((p) => p.type !== 'origin');
  const origins = [...new Set(visible.filter((p) => p.type === 'origin').map((p) => p.title))];
  const dates = artist ? relatedEvents() : [];
  const count = artist ? dates.length : shown.length;
  element('total').textContent =
    count + ' event' + (count === 1 ? '' : 's') + (artist ? ' for ' + artist : map ? ' in view' : '');
  list.replaceChildren();
  if (artist) {
    list.append(artistCard(artist));
    if (!dates.length) list.append(node('p', 'No mapped dates for this artist with the current filters.'));
    for (const g of dates) list.append(card(g));
  }
  if (chosen) list.append(card(chosen));
  for (const g of shown) if (g !== chosen && !dates.includes(g)) list.append(card(g));
  if (!visible.length && !chosen && !artist)
    list.append(
      node(
        'p',
        pins.length
          ? 'Nothing in this area. Try Fit results.'
          : 'No matches. Try wider dates or clear the filters.',
      ),
    );
  const others = origins.filter((name) => name !== artist);
  if (others.length) {
    list.append(node('h3', 'Artist origins'));
    for (const name of others) list.append(artistCard(name));
  }
  if (unmapped.length) {
    const d = node('details');
    d.append(node('summary', unmapped.length + ' without coordinates · worldwide'));
    for (const r of unmapped) d.append(node('p', shortDate(r[0]) + ' · ' + r[2] + ' '), external(r[5], r[8]));
    list.append(d);
  }
  element('summary').textContent = artist
    ? artist + ' · ' + count + ' matching ' + (count === 1 ? 'event' : 'events')
    : chosen
      ? !chosen.names.length
        ? chosen.title
        : chosen.title + ' · ' + chosen.names.length + ' artist' + (chosen.names.length > 1 ? 's' : '')
      : pins.length + ' markers match your filters';
  get('lines', 'button').textContent = artist ? 'Show all dates' : 'Show all origins';
  if (venue)
    element('summary').textContent =
      venueLabel(venue) + ' · ' + events.length + (events.length === 1 ? ' event' : ' events');
  get('lines', 'button').hidden = !(chosen || artist);
  if (previousSite)
    element('summary').textContent =
      label(previousSite) + ' · Previous location only · No upcoming edition listed';
  get('close', 'button').hidden = !(chosen || artist || venue || previousSite);
  const focus = artist ? bandByName.get(artist)!.id : acts.size === 1 ? [...acts][0] : '';
  const festival = previousSite || (chosen?.type === 'festival' ? festivalId(chosen.title) : undefined);
  get('festivalLink', 'a').href = destination(
    'festivals.html',
    picks.size ? picks : new Set(focus ? [focus] : []),
    festival,
  );
  get('stagesLink', 'a').href = focus ? profileUrl(focus) : festival ? profileUrl(festival) : 'stages.html';
  if (related[focus]) {
    get('sound', 'a').href = './' + address(new URLSearchParams());
    get('networkLink', 'a').href = 'network.html';
  } else {
    get('networkLink', 'a').href = 'network.html' + (focus ? '#' + focus : '');
    get('sound', 'a').href = artist
      ? soundLink(artist)
      : './' + address(new URLSearchParams()) + (acts.size === 1 ? '#' + [...acts][0] : '');
  }
  sync();
}
function reset() {
  venue = '';
  clearSelection();
  build();
  render();
  list.scrollTop = 0;
}
function fit() {
  fitPoints(pins.map((p) => p.point));
}
function setCentre(p: Point, local = false) {
  centre = p;
  privateLocation = local;
  if (!get('radius', 'select').value) get('radius', 'select').value = '25';
  reset();
  if (map)
    map.fitBounds(L.latLng(p).toBounds(+get('radius', 'select').value * 2000), {
      padding: [10, 10],
      animate: false,
    });
}
function clearArea() {
  centre = null;
  privateLocation = false;
  get('radius', 'select').value = '';
  get('town', 'input').value = '';
  element('places').replaceChildren();
  reset();
}
async function search(e: Event) {
  e.preventDefault();
  const q = get('town', 'input').value.trim(),
    out = element('places');
  out.replaceChildren();
  if (!q) return;
  const found = Object.keys(towns).find((t) => fold(t) === fold(q));
  if (found) {
    setCentre(towns[found]);
    return;
  }
  out.textContent = 'Finding towns…';
  try {
    const response = await fetch(
      'https://geocoding-api.open-meteo.com/v1/search?' +
        new URLSearchParams({ name: q, count: '6', language: 'en' }),
      { credentials: 'omit', signal: AbortSignal.timeout(7000) },
    );
    if (!response.ok) throw Error();
    const results = (await response.json()).results || [];
    if (get('town', 'input').value.trim() !== q) return;
    out.textContent = results.length ? 'Choose a location ' : 'No match. Try another town.';
    for (const r of results) {
      const choice = node('button', [r.name, r.admin1, r.country].filter(Boolean).join(', '));
      choice.onclick = () => {
        get('town', 'input').value = r.name;
        out.replaceChildren();
        setCentre([r.latitude, r.longitude]);
      };
      out.append(choice);
    }
  } catch {
    out.textContent = 'Online search unavailable. Choose a place from the suggestions.';
  }
}
function mapRecommendations() {
  const panel = element('festivalMatches');
  const { ranked, announced } = recommend(picks);
  matchNames = new Set([...ranked, ...announced].map((m) => label(m.id)));
  element('onlyLabel').hidden = !picks.size;
  if (!picks.size) onlyMatches.checked = false;
  panel.replaceChildren();
  const compare = node('a', 'Compare festivals →');
  compare.href = destination('festivals.html', picks);
  panel.append(compare);
  if (!picks.size) return;
  if (!ranked.length) panel.append(node('span', 'No historical matches.'));
  for (const entry of [...ranked, ...announced]) {
    const a = node(
      'a',
      label(entry.id) +
        (entry.hits.size ? ' · ' + entry.hits.size + ' matched' : ' · upcoming only') +
        (entry.upcoming.length ? '' : ' · past location'),
    );
    a.href = destination('map.html', picks, entry.id);
    panel.append(a);
  }
}
function showMatches() {
  mapRecommendations();
  reset();
  if (picks.size)
    fitPoints(events.filter((g) => g.type === 'festival' && matchNames.has(g.title)).map((g) => g.point));
  render();
}
function revealFestival(id: string) {
  const next = events.find((g) => g.type === 'festival' && g.title === label(id));
  if (next) {
    chosen = next;
    if (!params.has('view')) fitPoints([next.point], 11);
    return;
  }
  // Only an archived location, never a calendar entry or a current event pin.
  const entry = recommend(picks).editions.get(id);
  if (!entry || entry.upcoming.length) return;
  const site = entry.past.at(-1)?.venue;
  if (!site) return;
  const point = towns[site] || towns[site.split(', ').at(-1)!];
  if (!point) return;
  previousSite = id;
  if (!params.has('view')) fitPoints([point], 8);
  L.popup({ autoPan: false })
    .setLatLng(point)
    .setContent(node('strong', label(id) + ' · Previous location only · ' + site))
    .openOn(map);
}
function setup() {
  if (map) {
    let errors = 0;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
      .on('tileerror', () => {
        if (++errors === 3)
          element('places').textContent =
            'Some background tiles could not load. Markers and listings still work.';
      })
      .addTo(map);
    L.control.scale({ imperial: false }).addTo(map);
    const v = readPoint(params.get('view'));
    if (v?.length === 3 && cleanPoint(v.slice(0, 2)) && Number.isFinite(v[2]))
      map.setView([v[0], v[1]], v[2]);
    else regional();
    map.on('moveend', () => {
      render();
    });
  } else
    element('map').textContent =
      'Map library unavailable. Showing all matching events below. Reload to try again.';
  for (const id of layerIds) {
    if (params.has(id)) get(id, 'input').checked = params.get(id) === '1';
    element(id).onchange = reset;
  }
  for (const id of ['period', 'first', 'last', 'radius']) {
    if (params.has(id))
      (id === 'period' || id === 'radius' ? get(id, 'select') : get(id, 'input')).value = params.get(id)!;
    element(id).onchange = reset;
  }
  const saved = readPoint(params.get('centre'));
  if (cleanPoint(saved)) centre = saved;
  get('radius', 'select').onchange = () => {
    if (!get('radius', 'select').value) {
      clearArea();
      return;
    }
    if (map) {
      const c = map.getCenter();
      setCentre(centre || [c.lat, c.lng], privateLocation);
    }
  };
  for (const t of Object.keys(towns).sort()) get('towns', 'datalist').append(new Option(t, t));
  for (const { name, id } of [...calendarActs].sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const label = node('label'),
      box = node('input');
    box.type = 'checkbox';
    box.checked = acts.has(id);
    box.onchange = () => {
      box.checked ? acts.add(id) : acts.delete(id);
      reset();
    };
    label.append(box, ' ' + name);
    element('choices').append(label);
  }
  get('clearActs', 'button').onclick = () => {
    acts.clear();
    for (const c of element('choices').querySelectorAll('input')) c.checked = false;
    reset();
  };
  document.addEventListener('click', (e) => {
    if (e.target instanceof Node && !get('picker', 'details').contains(e.target))
      get('picker', 'details').open = false;
  });
  get('search', 'form').onsubmit = search;
  get('locate', 'button').onclick = () => {
    if (!navigator.geolocation) {
      element('places').textContent = 'Location unavailable. Search for a town instead.';
      return;
    }
    element('places').textContent = 'Locating…';
    navigator.geolocation.getCurrentPosition(
      (p) => {
        get('town', 'input').value = '';
        element('places').textContent = 'Your location is excluded from shared links.';
        setCentre([p.coords.latitude, p.coords.longitude], true);
      },
      () => (element('places').textContent = 'Location unavailable. Search for a town instead.'),
      { timeout: 10000 },
    );
  };
  get('share', 'button').onclick = async () => {
    sync();
    try {
      await navigator.clipboard.writeText(location.href);
      get('share', 'button').textContent = 'Copied';
      setTimeout(() => (get('share', 'button').textContent = 'Copy link'), 2000);
    } catch {
      prompt('Copy this link', location.href);
    }
  };
  get('local', 'button').onclick = () => {
    clearArea();
    regional();
  };
  get('world', 'button').onclick = () => {
    clearArea();
    map?.fitWorld({ animate: false });
  };
  get('fit', 'button').onclick = () => {
    fit();
    render();
  };
  get('close', 'button').onclick = reset;
  get('lines', 'button').onclick = () =>
    fitPoints(
      artist
        ? [...originPoints(artist), ...relatedEvents().map((g) => g.point)]
        : chosen
          ? [chosen.point, ...chosen.names.flatMap(originPoints)]
          : [],
      11,
    );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (artist || chosen || venue || previousSite)) reset();
  });
  originControls(reset);
  onlyMatches.checked = params.get('matches') === '1' && !!picks.size;
  onlyMatches.onchange = showMatches;
  picker(element('mapPicks'), picks, () => {
    onlyMatches.checked = !!picks.size;
    showMatches();
  });
  mode.open = onlyMatches.checked || (!!picks.size && !requested && !params.has('event'));
  mapRecommendations();
  element('fresh').textContent = 'Checking daily feeds…';
  build();
  const wanted = params.get('event');
  const wantedArtist = calendarActs.find((b) => b.id === params.get('artist'))?.name;
  function reveal() {
    const target = wanted && events.find((g) => g.rows.some((r) => keyFor(r) === wanted));
    if (wantedArtist) {
      artist = wantedArtist;
      if (!params.has('view')) get('lines', 'button').click();
    } else if (target) {
      chosen = target;
      if (!params.has('view')) fitPoints([target.point, ...target.names.flatMap(originPoints)], 11);
      else if (map && !map.getBounds().contains(target.point)) map.panTo(target.point, { animate: false });
    } else if (isFestival(requested)) {
      revealFestival(requested);
    } else if (venue && !params.has('view')) {
      fit();
    } else if (picks.size && !params.has('view')) {
      showMatches();
    } else if (params.has('fit')) {
      get('homes', 'input').checked = true;
      build();
      fit();
    }
    render();
  }
  reveal();
  onDayChange(() => {
    mapRecommendations();
    const previous = chosen?.id;
    build();
    chosen = events.find((g) => g.id === previous) || null;
    render();
  });
  const initial = location.href;
  latestData()
    .catch(() => null)
    .then((d) => {
      const untouched = initial === location.href;
      if (d && Math.abs(Date.now() - Date.parse(d.date)) < 4 * 86400000) {
        data = d;
        const sources = [...(d.events ? ['MusicBrainz'] : []), ...Object.keys(d.tours || {})];
        element('fresh').textContent =
          'Feed from ' +
          shortDate(d.date) +
          ' · ' +
          sources.join(' and ') +
          (d.stale?.length ? ' · Cached after a failed check: ' + d.stale.join(', ') : '') +
          ' · Supplemental coverage varies.';
        const previous = chosen?.id;
        build();
        chosen = events.find((g) => g.id === previous) || null;
        if (untouched) reveal();
        else render();
      } else element('fresh').textContent = 'Daily feed unavailable or out of date · Saved listings only.';
    });
}
setup();

analytics('geo');
if (import.meta.env.MODE === 'test') {
  Object.assign(window, { map, towns, bands });
  Object.defineProperties(window, {
    events: { get: () => events },
    pins: { get: () => pins },
    centre: { get: () => centre },
  });
}
