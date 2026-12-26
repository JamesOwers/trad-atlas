import { data } from './generated/data';
import { pastCounts, performers } from './activity';
import { recordingsFor } from './listening';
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
const mapped = new Set(bands.map((b) => b.id).filter((id) => !data.live.off_map.includes(id)));
const picks = recordingsFor(mapped);
const featured = new Set(picks.flatMap((t) => t.picks.map((p) => p.act)).filter((id) => mapped.has(id)));
element('listening-coverage').textContent =
  `The sound map has picks for ${featured.size} of ${mapped.size} acts. ` +
  `Of ${picks.length} recordings, ${picks.filter((t) => t.spotify).length} have Spotify links ` +
  `and ${picks.filter((t) => t.youtube).length} have YouTube matches.`;

for (const { name, songkick, bandsintown } of data.acts) {
  if (songkick) {
    const base = 'https://www.songkick.com/artists/' + songkick.slug;
    const item = document.createElement('li');
    item.append(
      link(base, name),
      ` · ${songkick.followers.toLocaleString('en-GB')} followers · checked ${songkick.checked} · `,
      link(base + '/gigography', 'Gig history'),
    );
    element('profiles').append(item);
  }
  if (bandsintown) {
    const item = document.createElement('li');
    item.append(
      link('https://www.bandsintown.com/a/' + bandsintown.slug, name),
      ` · ${bandsintown.followers} followers · checked ${bandsintown.checked}`,
    );
    element('bitProfiles').append(item);
  }
}

function renderSources() {
  const first = today();
  const counts = pastCounts(first);
  const appearances = [...counts.values()].reduce((sum, n) => sum + n, 0);
  const past = data.live.bills.filter((b) => b.end < first && performers(b).length > 0);
  const gigs = past.filter((b) => !b.festival && !b.listing_festival).length;
  const festivals = past.filter((b) => b.festival).length;
  element('archive-appearances').textContent =
    `The archive lists ${appearances.toLocaleString('en-GB')} appearances by ${counts.size} acts.`;
  element('archive-bills').textContent =
    `The archive covers ${gigs.toLocaleString('en-GB')} completed gigs ` +
    `and ${festivals} festival editions with at least one documented act before ${first}.`;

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
