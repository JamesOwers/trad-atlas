import { bands } from './data';
import { data } from './generated/data';

const { related, festivals, off_map: excluded } = data.live;
export const catalogue = new Map(
  [...bands.map((b) => [b.id, b.name] as const), ...Object.entries(related), ...Object.entries(festivals)]
    .filter(([id]) => !excluded.includes(id))
    .sort((a, b) => a[1].localeCompare(b[1], 'en')),
);
export const isFestival = (id: string) => Object.hasOwn(festivals, id);
export function favourites(query: URLSearchParams) {
  return new Set((query.get('favourites') || '').split(',').filter((id) => catalogue.has(id)));
}
export function destination(page: string, picks: Set<string>, festival = '') {
  const q = new URLSearchParams();
  if (picks.size) q.set('favourites', [...picks].join(','));
  if (isFestival(festival)) q.set('festival', festival);
  return page + (q.size ? '?' + q : '');
}

// Extend only known internal destinations, never external sources or the
// incoming URL. Only validated catalogue IDs belong in a comparison.
export function carry(url: string, picks = favourites(new URLSearchParams(location.search))) {
  if (!picks.size || !/^(?:\.\/|(?:network|stages|map|festivals)\.html)(?:[?#]|$)/.test(url)) return url;
  const [page, hash] = url.split('#');
  const q = new URLSearchParams({ favourites: [...picks].join(',') });
  return page + (page.includes('?') ? '&' : '?') + q + (hash ? '#' + hash : '');
}
export function comparison(picks: Set<string>, act = '', festival = '') {
  return destination('festivals.html', picks.size || !catalogue.has(act) ? picks : new Set([act]), festival);
}
