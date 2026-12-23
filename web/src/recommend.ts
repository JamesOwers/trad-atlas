import { performers } from './activity';
import { bands } from './data';
import { bills, decay, excluded, festivals, related, stageNames } from './stages';
import type { Bill } from './generated/catalogue';
import { today } from './dates';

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
export type Match = {
  id: string;
  past: Bill[];
  upcoming: Bill[];
  hits: Map<string, Bill[]>;
  weight: number;
  future: string[];
};
export function recommend(picks: Set<string>, day = today(), archive: Bill[] = bills) {
  const acts = new Set([...picks].filter((id) => catalogue.has(id) && !isFestival(id)));
  const editions = new Map<string, Match>();
  const seen = new Set<string>();
  for (const bill of archive) {
    const id = bill.festival;
    if (!id || !isFestival(id) || seen.has(bill.id)) continue;
    seen.add(bill.id);
    if (!editions.has(id))
      editions.set(id, { id, past: [], upcoming: [], hits: new Map(), weight: 0, future: [] });
    const result = editions.get(id)!;
    if (bill.end >= day) {
      result.upcoming.push(bill);
      continue;
    }
    result.past.push(bill);
    if (picks.has(id)) for (const { act } of performers(bill)) if (catalogue.has(act)) acts.add(act);
  }
  for (const entry of editions.values()) {
    for (const bill of entry.past) {
      for (const act of new Set(performers(bill).map((p) => p.act))) {
        if (!acts.has(act)) continue;
        if (!entry.hits.has(act)) entry.hits.set(act, []);
        entry.hits.get(act)!.push(bill);
        entry.weight += decay(bill.end, day);
      }
    }
    entry.future = [
      ...new Set(entry.upcoming.flatMap((b) => performers(b).map((p) => p.act)).filter((id) => acts.has(id))),
    ];
  }
  const options = [...editions.values()].filter((e) => !picks.has(e.id));
  const ranked = options
    .filter((e) => e.hits.size)
    .sort(
      (a, b) =>
        b.hits.size - a.hits.size || b.weight - a.weight || festivals[a.id].localeCompare(festivals[b.id]),
    );
  const announced = options.filter((e) => !e.hits.size && e.future.length);
  return { acts: [...acts], ranked, announced, editions };
}
export function label(id: string) {
  return stageNames.get(id) ?? id;
}
