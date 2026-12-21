import { bands, roots, listings } from './data';
import { onDayChange, today, upcoming } from './dates';
import { element } from './dom';
import { analytics } from './analytics';
import './profiles/evidence';

function link(url: string, text: string) {
  const a = document.createElement('a');
  a.href = url;
  a.textContent = text;
  return a;
}
for (const [name, [, , place, url]] of Object.entries(roots).sort(([a], [b]) => a.localeCompare(b))) {
  const li = document.createElement('li');
  li.append(link(url, name), ' · ' + place);
  element('rootSources').append(li);
}
for (const b of bands.filter((b) => b.music)) {
  const item = document.createElement('li');
  item.append(link(b.music!, b.name));
  element('recordings').append(item);
}
for (const b of bands.filter((b) => b.f !== null)) {
  const base = 'https://www.songkick.com/artists/' + b.sk;
  const item = document.createElement('li');
  item.append(
    link(base, b.name),
    ' · ' + b.f!.toLocaleString('en-GB') + ' followers · ',
    link(base + '/gigography', 'Gig history'),
  );
  element('profiles').append(item);
}
for (const b of bands.filter((b) => b.bit)) {
  const item = document.createElement('li');
  item.append(link(b.bit!, b.name), ' · ' + b.bitLabel + ' followers');
  element('bitProfiles').append(item);
}
function renderSources() {
  const first = today();
  const visible = listings.filter((row) => upcoming(row, first));
  element('sources').replaceChildren();
  const sources = new Map<string, Map<string, string[]>>();
  for (const [date, , artist, city, , , festival, , url, second] of visible) {
    for (const href of [url, second].filter(Boolean)) {
      const site = new URL(href).hostname.replace(/^www\./, '');
      if (!sources.has(site)) sources.set(site, new Map());
      const entries = sources.get(site)!;
      if (!entries.has(href)) entries.set(href, []);
      entries.get(href)!.push([artist || festival, city, date].join(' · '));
    }
  }
  element('sourceTitle').textContent =
    visible.length + ' upcoming saved listings · ' + sources.size + ' source sites';
  for (const [site, entries] of [...sources].sort(([a], [b]) => a.localeCompare(b))) {
    const details = document.createElement('details'),
      summary = document.createElement('summary'),
      ul = document.createElement('ul');
    summary.textContent = site + ' (' + entries.size + ')';
    for (const [url, labels] of entries) {
      const li = document.createElement('li');
      li.append(
        link(url, labels[0]),
        labels.length > 1 ? ' + ' + (labels.length - 1) + ' other listings' : '',
      );
      ul.append(li);
    }
    details.append(summary, ul);
    element('sources').append(details);
  }
}
renderSources();
onDayChange(renderSources);
analytics('about');
