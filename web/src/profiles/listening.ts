import { bands } from '../data';
import { element, node } from '../dom';
import { destinationFor, profiles, recommendations, slots } from '../listening';

const names = new Map(bands.map((b) => [b.id, b.name]));

function link(text: string, href: string) {
  const a = node('a', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

export function showListening(id: string) {
  const panel = element('listening');
  const picks = recommendations(id);
  panel.replaceChildren();
  if (!picks.length) {
    panel.append(node('small', 'No verified track picks yet.'));
    return;
  }
  const heading = node('div');
  heading.className = 'listening-heading';
  const method = node('a', 'How we choose');
  method.href = 'about.html#listening-picks';
  heading.append(node('h3', 'Listen to ' + names.get(id)), method);
  const grid = node('div');
  grid.className = 'track-grid';
  for (const { track, pick } of picks) {
    const card = node('div');
    card.className = 'track-pick';
    const meta = node('div');
    const seconds = Math.round(track.duration_ms / 1000);
    meta.append(
      node('strong', slots[pick.slot]),
      node('span', Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')),
    );
    const { href, service } = destinationFor(track);
    const title = link(track.title, href);
    title.className = 'track-link';
    title.setAttribute('aria-label', track.title + ' on ' + service + ' (opens in a new tab)');
    title.append(node('small', service + ' ↗'));
    const credits = track.credits.map((c) => (c.act ? names.get(c.act) : c.guest)).join(' · ');
    card.append(
      meta,
      title,
      node('small', credits + (track.album === track.title ? '' : ' · ' + track.album)),
      node('p', pick.note),
    );
    if (!track.spotify) card.append(node('small', 'Unavailable for Spotify export'));
    grid.append(card);
  }
  panel.append(heading, grid);
  if (picks.length < 3) panel.append(node('small', 'Only verified picks are shown.'));
  const evidence = node('details');
  evidence.append(node('summary', 'Track sources'));
  evidence.append(link('Act identity ↗', profiles[id].evidence));
  for (const { track, pick } of picks) {
    const source = node('p');
    source.append(track.title + ' · Checked ' + track.checked + ' · ');
    if (pick.evidence) source.append(link('Popularity source ↗', pick.evidence));
    else source.append(link('Reference ↗', track.source));
    evidence.append(source);
  }
  panel.append(evidence);
}
