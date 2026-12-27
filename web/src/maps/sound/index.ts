import { labelPosition } from './labels';
import { closest } from './selection';
import { playlist } from './playlist';
import { profiles } from '../../listening';
import { showListening } from '../../profiles/listening';
import { carry, comparison, favourites } from '../../navigation';
import { setupSuggestions } from '../../suggestions';
import { addActPhoto } from '../../profiles/portrait';
import { activity } from '../../activity';
import { excluded, soundStages, profileUrl } from '../../stages';
import { onDayChange } from '../../dates';
import { bands as catalogue, roots, listeningNotes, musicianArchive, inactiveActs, Band } from '../../data';
import { node, get, element, vector } from '../../dom';
import { params, included, address, originControls } from '../../common';
import { songkick, showArtist } from '../../shows';
import { buildArchive } from '../../profiles/archive';
import { soundView } from './camera';
import { createMemberPanel } from '../../profiles/members';
import { analytics } from '../../analytics';

const bands = catalogue.filter((b) => !excluded.includes(b.id));
get('jump-gigs', 'button').onclick = () => {
  element('showtitle').scrollIntoView({ block: 'start' });
  element('showtitle').focus({ preventScroll: true });
};
const memberPanel = createMemberPanel(restore);
const svg = vector('field'),
  menu = get('artist', 'select');
element('count').textContent = String(bands.length);
for (const b of [...bands].sort((a, b) => a.name.localeCompare(b.name, 'en')))
  menu.add(new Option(b.name, b.id));
let selected: Band, near: Band[];
const measure = get('measure', 'select');
measure.value = params.get('size') === 'songkick' ? 'songkick' : 'bandsintown';
const useBit = () => measure.value === 'bandsintown';
const fans = (b: Band) => (useBit() ? b.bitCount : b.f);
for (const option of measure.options) {
  const total = bands.filter((b) => b[option.value === 'songkick' ? 'f' : 'bitCount'] !== null).length;
  option.textContent += ' · ' + total + '/' + bands.length;
}
function profileCounts(b: Band) {
  const row = element('counts');
  row.replaceChildren();
  for (const [provider, count, href] of [
    ['Songkick', b.f?.toLocaleString('en-GB'), get('live', 'a').href],
    ['Bandsintown', b.bitLabel, b.bit],
  ] as const) {
    const entry = node(
      count ? 'a' : 'span',
      provider + ' · ' + (count ? count + ' followers ↗' : 'unavailable'),
    );
    if (entry instanceof HTMLAnchorElement && href) {
      entry.href = href;
      entry.target = '_blank';
      entry.rel = 'noopener noreferrer';
    }
    if (provider.toLowerCase() === measure.value) entry.className = 'measured';
    row.append(entry);
  }
}
function audienceChanged() {
  const q = new URLSearchParams();
  if (picksForFestivals.size) q.set('favourites', [...picksForFestivals].join(','));
  if (!useBit()) q.set('size', measure.value);
  history.replaceState(history.state, '', location.pathname + address(q) + location.hash);
  profileCounts(selected);
  draw();
}
measure.onchange = audienceChanged;
function describe(b: Band) {
  return [inactiveActs.get(b.name), activity(b.id).label].filter(Boolean).join(' · ');
}
for (const [target, source] of [
  ['artistMap', 'toMap'],
  ['networkAct', 'networkLink'],
  ['stagesAct', 'stagesLink'],
  ['festivalAct', 'festivalLink'],
]) {
  element(target).prepend(element(source).querySelector('svg')!.cloneNode(true));
}
const festivalLabel = node('span');
const festivalAct = get('festivalAct', 'a');
festivalAct.append(festivalLabel);
const picksForFestivals = favourites(params);
function links(b: Band, explicit: boolean) {
  const q = new URLSearchParams({ acts: b.id, fit: '1' });
  const geo = carry('map.html' + (included(b.name) ? address(q) : '?' + q), picksForFestivals);
  get('artistMap', 'a').href = geo;
  get('toMap', 'a').href = explicit
    ? geo
    : carry('map.html' + address(new URLSearchParams()), picksForFestivals);
  const network = carry('network.html#' + b.id, picksForFestivals);
  get('networkAct', 'a').href = network;
  get('networkLink', 'a').href = explicit ? network : carry('network.html', picksForFestivals);
  const stages = carry(profileUrl(b.id), picksForFestivals);
  get('stagesAct', 'a').href = stages;
  get('stagesLink', 'a').href = explicit ? stages : carry('stages.html', picksForFestivals);
  get('festivalLink', 'a').href = comparison(picksForFestivals, explicit ? b.id : '');
  festivalAct.href = comparison(new Set([...picksForFestivals, b.id]));
  festivalLabel.textContent =
    picksForFestivals.size && !picksForFestivals.has(b.id)
      ? 'Add ' + b.name + ' to festival favourites →'
      : picksForFestivals.size
        ? 'View festival favourites →'
        : 'Find festivals for ' + b.name + ' →';
}
function selectBand(b: Band) {
  selected = b;
  showListening(b.id);
  menu.value = b.id;
  get('profile-sources', 'details').open = false;
  memberPanel.show(b);
  element('birthLabel').textContent = roots[b.name][2] + ' ↗';
  get('birth', 'a').href = roots[b.name][3];
  get('birth', 'a').target = '_blank';
  near = closest(b, bands);
  const slot = element('sound-photo');
  slot.replaceChildren();
  addActPhoto(slot, b.id, b.name);
  element('info').textContent = b.s + ' · ' + describe(b);
  const note = listeningNotes[b.name];
  get('credits', 'a').href = 'about.html?act=' + b.id + '#musicians';
  get('context', 'a').hidden = !note;
  get('context', 'a').textContent = note ? note[1] + ' ↗' : '';
  get('context', 'a').href = note?.[2] || '';
  get('recording', 'a').textContent = b.music?.startsWith('https://music.apple.com/')
    ? 'Apple Music ↗'
    : b.name === 'Chronicles'
      ? 'EP notes ↗'
      : b.name === 'Admiral Fallow'
        ? 'YouTube ↗'
        : 'Bandcamp ↗';
  get('recording', 'a').hidden = !b.music;
  get('recording', 'a').href = b.music || '';
  const artistId = profiles[b.id]?.spotify;
  const listen = get('listen', 'a');
  listen.hidden = !artistId;
  if (artistId) listen.href = 'https://open.spotify.com/artist/' + artistId;
  else listen.removeAttribute('href');
  get('live', 'a').href = b.sk ? 'https://www.songkick.com/artists/' + b.sk : songkick(b);
  profileCounts(b);
  showArtist(b);
  element('stageSummary').replaceChildren(soundStages(b.id));
  get('permalink', 'a').href = '#' + b.id;
  const row = element('near');
  row.textContent = 'Closest sounds';
  for (const a of near) {
    const button = document.createElement('button');
    button.textContent = a.name;
    button.onclick = () => openBand(a, 'similar');
    row.append(button);
  }
  draw();
}
function openBand(b: Band, source = 'sound') {
  if (b !== selected) window.atlasMetrics?.act(b.id, source);
  selectBand(b);
  links(b, true);
  if (location.hash !== '#' + b.id) location.hash = b.id;
}
function restore() {
  if (location.hash.startsWith('#mix=')) {
    if (!selected) selectBand(bands[0]);
    links(selected, false);
    builder.openShared();
    return;
  }
  const id = location.hash.slice(1);
  if (excluded.includes(id)) {
    location.replace(carry(profileUrl(id), picksForFestivals));
    return;
  }
  const b = bands.find((a) => a.id === location.hash.slice(1)) || bands[0];
  if (b !== selected) {
    selectBand(b);
    memberPanel.resume();
  }
  links(b, id === b.id);
}
menu.onchange = () => openBand(bands.find((a) => a.id === menu.value)!);
window.addEventListener('hashchange', restore);
const builder = playlist(svg, bands, draw);
const camera = soundView(svg, draw);
const labelWidths = new Map<string, number>();
function draw() {
  const w = Math.floor(svg.getBoundingClientRect().width);
  if (!w || !selected) return;
  const small = w < 530,
    h = small ? 488 : Math.round(Math.min(575, w * 0.6 + 60));
  const left = small ? 24 : 40,
    top = 6,
    right = w - 3,
    bot = h - 34;
  svg.replaceChildren();
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  function add<K extends keyof SVGElementTagNameMap>(
    type: K,
    attrs: Record<string, string | number>,
    parent: SVGElement = svg,
    str = '',
  ) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', type);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    el.textContent = str;
    parent.append(el);
    return el;
  }
  const view = camera(left, top, right, bot);
  const clip = add('clipPath', { id: 'soundBounds' });
  add('rect', { x: left, y: top, width: right - left, height: bot - top }, clip);
  const plot = add('g', { 'clip-path': 'url(#soundBounds)' });
  const line = 'var(--grid)',
    ink = 'var(--ink)',
    blue = 'var(--band)';
  add('rect', { x: left, y: top, width: right - left, height: bot - top, fill: 'none', stroke: line });
  for (const k of [1, 2, 3]) {
    const x = view.x(left + ((right - left) * k) / 4),
      y = view.y(top + ((bot - top) * k) / 4);
    add('line', { x1: left, x2: right, y1: y, y2: y, stroke: line, opacity: 0.6 }, plot);
    add('line', { x1: x, x2: x, y1: top, y2: bot, stroke: line, opacity: 0.6 }, plot);
  }
  for (const [x, t, a] of [
    [left, 'Acoustic', 'start'],
    [(left + right) / 2, 'Electric', 'middle'],
    [right, 'Electronic', 'end'],
  ] as const) {
    if (t === 'Electric' && (view.x(x) < left + 95 || view.x(x) > right - 105)) continue;
    add('text', { x: t === 'Electric' ? view.x(x) : x, y: h - 10, 'text-anchor': a }, svg, t);
  }
  for (const [y, t, a] of [
    [top, 'Tune-led', 'end'],
    [bot, 'Song-led', 'start'],
  ] as const)
    add(
      'text',
      { transform: 'translate(' + (left - 10) + ' ' + y + ') rotate(-90)', 'text-anchor': a },
      svg,
      t,
    );
  function scale(key: 'x' | 'y', lo: number, hi: number) {
    const vs = bands.map((b) => b[key]),
      min = Math.min(...vs),
      max = Math.max(...vs);
    return (v: number) => lo + ((hi - lo) * (v - min)) / (max - min || 1);
  }
  const X = scale('x', left + 23, right - 23),
    Y = scale('y', top + 30, bot - 30),
    maxFans = Math.max(1, ...bands.map((b) => fans(b) ?? 0));
  // Work in thousands so differences among smaller audiences remain visible.
  const low = small ? 3 : 4,
    high = small ? 14 : 21,
    logMax = Math.log1p(maxFans / 1000);
  for (const b of bands) {
    b.cx = view.x(X(b.x));
    b.cy = view.y(Y(b.y));
    const count = fans(b);
    b.r = count === null ? (small ? 6 : 9) : low + ((high - low) * Math.log1p(count / 1000)) / logMax;
  }
  const picks = builder.refresh(selected);
  if (picks)
    builder.render(
      add('polygon', { class: 'selectionLoop', 'fill-rule': 'evenodd', 'pointer-events': 'none' }, plot),
      (v) => view.x(X(v)),
      (v) => view.y(Y(v)),
      builder.path,
    );
  else
    for (const a of near)
      add(
        'line',
        {
          x1: selected.cx,
          y1: selected.cy,
          x2: a.cx,
          y2: a.cy,
          stroke: ink,
          opacity: included(a.name) && included(selected.name) ? 0.35 : 0.05,
        },
        plot,
      );
  // On crowded phone layouts, a neighbouring hit area must never cover a visible dot.
  const leaders = add('g', { 'pointer-events': 'none' }, plot);
  const targets = add('g', {}, plot);
  const boxes = bands.map((b) => {
    const r = b.r + (b === selected ? 5 : 0);
    return [b.cx - r, b.cy - r, b.cx + r, b.cy + r];
  });
  const dots = add('g', {}, plot);
  const order = [selected, ...near, ...bands.filter((a) => a !== selected && !near.includes(a))];
  if (picks) order.sort((a, b) => Number(picks.has(b.id)) - Number(picks.has(a.id)));
  for (const b of order) {
    const x = b.cx,
      y = b.cy,
      r = b.r;
    if (x < left - r || x > right + r || y < top - r || y > bot + r) continue;
    const picked = picks?.has(b.id);
    const opacityLevel = picked ? 1 : !included(b.name) ? 0.1 : picks?.size ? 0.4 : 1;
    const g = add('g', { 'data-act': b.id, opacity: opacityLevel }, b === selected ? plot : dots);
    g.onclick = () => {
      if (builder.active) return builder.change(b.id);
      openBand(b);
      if (element('showtitle').getBoundingClientRect().bottom > innerHeight)
        menu.closest('section')?.scrollIntoView({ block: 'start' });
    };
    const audience = useBit() ? b.bitLabel : b.f?.toLocaleString('en-GB');
    add(
      'title',
      {},
      g,
      b.name +
        ' · ' +
        (audience
          ? audience + (useBit() ? ' Bandsintown' : ' Songkick') + ' followers'
          : 'Followers unavailable') +
        ' · ' +
        describe(b),
    );
    const target = add('circle', { cx: x, cy: y, r: Math.max(16, r), fill: 'transparent' }, targets);
    target.onclick = g.onclick;
    if (picked ?? b === selected)
      add(
        'circle',
        { cx: x, cy: y, r: r + 4, fill: 'none', stroke: ink, 'stroke-width': picked ? 2.5 : 1.6 },
        g,
      );
    const inactive = inactiveActs.has(b.name);
    const { count, opacity } = activity(b.id);
    add(
      'circle',
      {
        cx: x,
        cy: y,
        r,
        fill: inactive ? 'var(--gray)' : !count ? 'var(--paper)' : blue,
        opacity: inactive || !count ? 1 : opacity,
        stroke: fans(b) === null ? ink : !count && !inactive ? blue : 'none',
        'stroke-dasharray': fans(b) === null ? '3 3' : 'none',
        'stroke-width': fans(b) === null ? 1.5 : 2,
      },
      g,
    );
    const label = add(
      'text',
      { 'text-anchor': 'middle', style: 'font-weight:' + (b === selected ? 700 : 400) },
      g,
      b.name,
    );
    const cacheKey = [b.id, b === selected, small].join(':');
    if (!labelWidths.has(cacheKey)) labelWidths.set(cacheKey, label.getComputedTextLength() / 2);
    const l = labelWidths.get(cacheKey)!,
      d = r + (b === selected ? 10 : 6);
    const reach = b === selected ? bot - top : near.includes(b) ? 44 : 0;
    const position = labelPosition(x, y, l, d, reach, [left, top, right, bot], boxes);
    if (!position) {
      label.remove();
      continue;
    }
    const { u, v, leader } = position;
    label.setAttribute('x', String(u));
    label.setAttribute('y', String(v + 4));
    boxes.push([u - l, v - 7, u + l, v + 7]);
    if (leader) {
      const endX = Math.max(u - l, Math.min(u + l, x)),
        endY = Math.max(v - 7, Math.min(v + 7, y));
      // Reserve the path for later labels, leaving room on both sides.
      const length = Math.hypot(endX - x, endY - y);
      const dx = (endX - x) / length,
        dy = (endY - y) / length;
      const start = r + (b === selected ? 5 : 1);
      for (let offset = start; offset < length; offset += 4) {
        const px = x + dx * offset,
          py = y + dy * offset;
        boxes.push([px - 1, py - 1, px + 1, py + 1]);
      }
      add(
        'line',
        {
          x1: x + dx * start,
          y1: y + dy * start,
          x2: endX,
          y2: endY,
          stroke: ink,
          'stroke-dasharray': '3 2',
          opacity: b === selected ? 1 : 0.6 * opacityLevel,
        },
        leaders,
      );
    }
  }
}
const suggest = setupSuggestions(get('lookup', 'input'), () => {
  if (builder.active) {
    get('lasso', 'button').focus();
    return;
  }
  menu.focus({ preventScroll: true });
  menu.closest('section')?.scrollIntoView({ block: 'start' });
});
function refreshSearch() {
  suggest(
    bands.map((b) => ({
      kind: 'Act',
      name: b.name,
      note: included(b.name) ? undefined : 'Outside the current origin filter',
      choose: () => {
        openBand(b);
        camera.reveal(b.cx, b.cy);
      },
    })),
  );
}
refreshSearch();
originControls(() => {
  refreshSearch();
  links(selected, location.hash === '#' + selected.id);
  audienceChanged();
}, bands);
restore();
onDayChange(() => {
  if (selected) {
    element('stageSummary').replaceChildren(soundStages(selected.id));
    element('info').textContent = selected.s + ' · ' + describe(selected);
    draw();
  }
});
window.addEventListener('resize', () => {
  labelWidths.clear();
  draw();
});

analytics('sound');
if (import.meta.env.MODE === 'test') Object.assign(window, { bands, fans, buildArchive, musicianArchive });
