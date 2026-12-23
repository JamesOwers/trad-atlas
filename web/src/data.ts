import { data } from './generated/data.ts';
import type { Credit, Player } from './generated/catalogue';
export type Point = [number, number];
export type Row = [
  start: string,
  end: string,
  names: string,
  town: string,
  country: string,
  venue: string,
  festival: string,
  notes: string,
  url: string,
  second: string,
  source?: 'diary',
];
export type Entry = Omit<Credit, 'players'> & Player;
export const { towns, venues, regions } = data.reference;
export const inactiveActs = new Map<string, string>();
export const roots: Record<string, [number[], (string | Point)[], string, string]> = {};
export const listeningNotes: Record<string, [string, string, string]> = {};
export const bands = data.acts.map((a) => {
  const { id, name, editorial, origin, context, songkick, bandsintown: bit } = a;
  roots[name] = [origin.regions, origin.points, origin.label, origin.source];
  if (context) listeningNotes[name] = [context.search, context.label, context.source];
  if (a.inactive) inactiveActs.set(name, a.inactive);
  return {
    id,
    name,
    x: editorial.electronics,
    y: editorial.vocals,
    s: editorial.note,
    music: a.recording ?? undefined,

    sk: songkick?.slug ?? null,
    f: songkick?.followers ?? null,
    bit: bit ? 'https://www.bandsintown.com/a/' + bit.slug : null,
    bitLabel: bit?.followers ?? null,
    bitCount: bit
      ? parseFloat(bit.followers.replaceAll(',', '')) * (bit.followers.endsWith('K') ? 1000 : 1)
      : null,
    cx: 0,
    cy: 0,
    r: 0,
  };
});
export type Band = (typeof bands)[number];
const names = new Map([...bands.map((b) => [b.id, b.name] as const), ...Object.entries(data.live.related)]);
export const listings: Row[] = data.events.map((e) => [
  e.start,
  e.end || '',
  e.acts.map((id) => names.get(id)).join(' + '),
  e.town,
  e.country,
  e.venue,
  e.festival,
  e.notes,
  e.source,
  e.secondary || '',
]);
export function position(r: Row) {
  const venue = venues[r[3] + '|' + r[5]];
  const city = r[3] || (r[10] === 'diary' ? Object.keys(towns).find((t) => r[5].endsWith(' ' + t)) : '');
  return { point: venue || towns[city || ''], precision: venue ? 'Venue vicinity' : 'Approximate area' };
}
export const portraits = new Map([...data.musicians, ...data.acts].map((p) => [p.id, p.portrait]));
export const musicianArchive = {
  people: Object.fromEntries(data.musicians.map((p) => [p.id, p.name])),
  relatedActs: data.reference.relatedActs,
  instruments: data.reference.instruments,
  sources: data.sources,
  credits: data.credits,
  facts: data.musicians
    .flatMap((p) => p.facts.map((f) => ({ ...f, person: p.id })))
    .sort((a, b) => a.order - b.order)
    .map(({ person, field, value, sources }) => ({ person, field, value, sources })),
};
