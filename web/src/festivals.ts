import { addActPhoto } from './profiles/portrait';
import { analytics } from './analytics';
import { performers } from './activity';
import { bands } from './data';
import { element, get, node } from './dom';
import { onDayChange } from './dates';
import { picker } from './festival-picker';
import type { Bill } from './generated/catalogue';
import { carry, destination, favourites, isFestival } from './navigation';
import { label, recommend, type Match } from './recommend';
import { shortDate } from './shows';
import { profileUrl } from './stages';

const query = new URLSearchParams(location.search);
const picks = favourites(query);
const focus = query.get('festival') || '';
const mapUrl = (id = '') => destination('map.html', picks, id) + (!id && picks.size ? '&matches=1' : '');
function link(title: string, url: string) {
  const a = node('a', title);
  a.href = url;
  return a;
}
function evidence(acts: Map<string, Bill[]>) {
  const ul = node('ul');
  for (const [id, entries] of acts) {
    for (const b of [...entries].reverse()) {
      const performed = performers(b).some((p) => p.act === id && p.status === 'performed');
      const li = node('li');
      li.append(
        link(label(id), carry(profileUrl(id), picks)),
        ' · ' + b.start.slice(0, 4) + (performed ? ' · performed' : ' · billed'),
      );
      for (const url of b.sources) li.append(' · ', link(new URL(url).hostname.replace(/^www\./, ''), url));
      ul.append(li);
    }
  }
  return ul;
}
function card(entry: Match, rank?: number) {
  const { id, hits, past, upcoming, future } = entry;
  const el = node('article');
  el.className = 'festival';
  el.id = 'result-' + id;
  const n = past.length;
  el.append(
    node('div', (rank ? '#' + rank + ' · ' : '') + n + ' archived edition' + (n === 1 ? '' : 's')),
    node('h3', label(id)),
  );
  if (hits.size) {
    const d = node('details');
    d.append(node('summary', 'Years and sources'), evidence(hits));
    el.append(
      node('strong', hits.size + ' matching ' + (hits.size === 1 ? 'act' : 'acts')),
      node('p', [...hits.keys()].map(label).join(' · ')),
      d,
    );
  }
  if (!upcoming.length) el.append(node('p', 'No upcoming edition listed.'));
  for (const b of upcoming) {
    const date = shortDate(b.start) + (b.end === b.start ? '' : ' – ' + shortDate(b.end));
    el.append(node('p', 'Upcoming · ' + date + ' · ' + b.venue));
    const names = future.filter((a) => performers(b).some((p) => p.act === a));
    if (names.length) el.append(node('p', 'On the bill · ' + names.map(label).join(', ')));
    else if (picks.size) el.append(node('small', 'No matching bookings listed for this edition.'));
    b.sources.forEach((url, i) => el.append(' ', link('Source ' + (i + 1), url)));
  }
  const links = node('div');
  links.className = 'row';
  links.append(link(upcoming.length ? 'Show on map →' : 'Map previous location →', mapUrl(id)));
  if (n) links.append(link('Festival history', carry(profileUrl(id), picks)));
  el.append(links);
  return el;
}

function matrix(ranked: Match[], acts: string[]) {
  const box = node('details'),
    scroll = node('div'),
    table = node('table'),
    head = table.createTHead().insertRow(),
    body = table.createTBody();
  box.open = true;
  scroll.className = 'matrix';
  scroll.tabIndex = 0;
  scroll.setAttribute('aria-label', 'Compare festivals by act');
  for (const name of ['Festival', ...acts.map(label)]) {
    const th = node('th', name);
    th.scope = 'col';
    head.append(th);
  }
  const detail = node('div');
  detail.id = 'evidence';
  detail.setAttribute('aria-live', 'polite');
  let active: HTMLButtonElement | undefined;
  for (const item of ranked) {
    const tr = body.insertRow(),
      th = node('th');
    th.scope = 'row';
    th.append(link(label(item.id), '#result-' + item.id), node('br'), link('Map →', mapUrl(item.id)));
    tr.append(th);
    for (const id of acts) {
      const td = tr.insertCell(),
        entries = item.hits.get(id);
      if (!entries) {
        td.textContent = '—';
        continue;
      }
      const years = entries.map((b) => b.start.slice(0, 4)).join(', ');
      const button = node('button', years);
      const title = label(item.id) + ' · ' + label(id);
      button.setAttribute('aria-label', title + ' · ' + years);
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-controls', detail.id);
      button.onclick = () => {
        active?.setAttribute('aria-pressed', 'false');
        detail.replaceChildren();
        if (active === button) {
          get('geo', 'a').href = mapUrl(focus);
          active = undefined;
          return;
        }
        active = button;
        addActPhoto(detail, id, label(id));
        get('geo', 'a').href = mapUrl(item.id);
        button.setAttribute('aria-pressed', 'true');
        detail.append(
          node('strong', title),
          evidence(new Map([[id, entries]])),
          link('Show on map →', mapUrl(item.id)),
        );
        detail.scrollIntoView({ block: 'nearest' });
      };
      td.append(button);
    }
  }
  scroll.append(table);
  box.append(
    node('summary', 'Compare line-ups'),
    node('p', 'Choose a year cell for sources. A dash means no match in our records.'),
    scroll,
    detail,
  );
  element('comparison').append(box);
}
function render() {
  const { ranked, announced, acts, editions } = recommend(picks);
  const selected = editions.get(focus);
  const page = destination('festivals.html', picks, selected?.id);
  history.replaceState(null, '', page + location.hash);
  for (const id of ['spotlight', 'ranked', 'announced', 'comparison']) element(id).replaceChildren();
  // A list is not a choice of its first act.
  const single = picks.size === 1 ? [...picks][0] : '';
  const act = bands.some((b) => b.id === single) ? '#' + single : '';
  get('sound', 'a').href = carry('./' + act, picks);
  get('networkLink', 'a').href = carry('network.html' + act, picks);
  const stage = selected?.id || single;
  get('stagesLink', 'a').href = carry(stage ? profileUrl(stage) : 'stages.html', picks);
  get('geo', 'a').href = mapUrl(selected?.id);
  get('mapped', 'a').href = mapUrl();
  element('examples').hidden = !!picks.size;
  element('mapped').hidden = !picks.size;
  if (selected && isFestival(focus)) {
    const panel = element('spotlight');
    panel.append(node('h2', 'Selected festival'), card(selected));
    if (!picks.has(focus)) {
      const add = node('button', 'Add ' + label(focus) + ' to favourites');
      add.onclick = () => {
        picks.add(focus);
        location.assign(destination('festivals.html', picks));
      };
      panel.append(add);
    }
  }
  element('count').textContent = !picks.size
    ? 'Choose a favourite to begin.'
    : !acts.length
      ? 'No archived acts for these festivals yet. Add an act to continue.'
      : !ranked.length
        ? 'No historical matches. Try adding another favourite.'
        : ranked.length +
          ' festival' +
          (ranked.length === 1 ? '' : 's') +
          ' matched across ' +
          acts.length +
          ' act' +
          (acts.length === 1 ? '' : 's');
  if (ranked.length) {
    matrix(ranked, acts);
    if (ranked.some((m) => m !== selected)) element('ranked').append(node('h2', 'Based on past line-ups'));
    ranked.forEach((m, i) => {
      if (m !== selected) element('ranked').append(card(m, i + 1));
    });
  }
  const other = announced.filter((m) => m !== selected);
  if (other.length)
    element('announced').append(
      node('h2', 'Upcoming bookings without a past match'),
      ...other.map((m) => card(m)),
    );
}
picker(element('picks'), picks, render);
get('example', 'button').onclick = () =>
  location.assign(
    destination(
      'festivals.html',
      new Set(['5502348-elephant-sessions', '8564714-talisk', '3489411-niteworks']),
    ),
  );
render();
onDayChange(render);
analytics('festivals');
