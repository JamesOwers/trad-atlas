import { carry } from './navigation';
import { addActPhoto } from './profiles/portrait';
import { activity, performers } from './activity';
import { data, pairs } from './generated/data';
import type { Bill } from './generated/catalogue';
import { bands, regions, roots } from './data';
import { node } from './dom';
import { today } from './dates';
import { networkGraph, type Edge } from './maps/network/graph';

export const { festivals, bills, related, off_map: excluded } = data.live;
export const stageNames = new Map([
  ...bands.map((b) => [b.id, b.name] as const),
  ...Object.entries(data.reference.relatedActs),
  ...Object.entries(related),
  ...Object.entries(festivals),
]);
export const festivalId = (name: string) => Object.keys(festivals).find((id) => festivals[id] === name);
export const profileUrl = (id: string) => 'stages.html' + (festivals[id] ? '?mode=both' : '') + '#' + id;
const time = (day: string) => Date.parse(day + 'T00:00:00Z') / 86400000;
export const decay = (end: string, day: string) => 2 ** (-(time(day) - time(end)) / (4 * 365.25));
export type Contribution = { bill: Bill; base: number; points: number };
export type History = { total: number; items: Contribution[] };
type Options = { festivals?: boolean; from?: string; kind?: string; origin?: string; min?: number };
export function stageGraph(opts: Options = {}, day = today()) {
  const graph = networkGraph([], false);
  const edges = new Map<string, Edge>();
  function add(a: string, b: string, bill: Bill, base: number) {
    const key = a + '|' + b;
    if (!edges.has(key)) edges.set(key, { a, b, people: new Map(), history: { total: 0, items: [] } });
    const history = edges.get(key)!.history!;
    const points = base * decay(bill.end, day);
    history.total += points;
    history.items.push({ bill, base, points });
  }
  function allowed(id: string) {
    return (
      !excluded.includes(id) &&
      (!opts.origin || roots[stageNames.get(id)!]?.[0].includes(regions.indexOf(opts.origin)))
    );
  }
  for (const bill of bills) {
    if (bill.end >= day || bill.end < (opts.from || '')) continue;
    if ((opts.kind === 'gigs' && bill.festival) || (opts.kind === 'festivals' && !bill.festival)) continue;
    if (opts.festivals && bill.festival) {
      for (const act of new Set(performers(bill).map((p) => p.act)))
        if (allowed(act)) add(act, bill.festival, bill, 1);
    } else if (!opts.festivals) {
      for (const [a, b, base] of pairs[bill.id]) if (allowed(a) && allowed(b)) add(a, b, bill, base);
    }
  }
  for (const edge of edges.values()) {
    const h = edge.history!;
    if (h.total < (opts.min || 0)) continue;
    h.items.sort((x, y) => y.bill.end.localeCompare(x.bill.end));
    graph.edges.push(edge);
    for (const [a, b] of [
      [edge.a, edge.b],
      [edge.b, edge.a],
    ]) {
      if (!graph.adj.has(a)) graph.adj.set(a, new Map());
      graph.adj.get(a)!.set(b, edge);
    }
  }
  graph.edges.sort((a, b) => b.history!.total - a.history!.total);
  return graph;
}

function link(label: string, url: string) {
  const a = node('a', label);
  a.href = carry(url);
  return a;
}
const actLink = (id: string) => link(stageNames.get(id)!, profileUrl(id));
const when = (bill: Bill) => bill.start + (bill.end !== bill.start ? ' – ' + bill.end : '');
function citation(parent: HTMLElement, bill: Bill) {
  const d = node('details');
  d.append(node('summary', bill.checked ? 'Sources · checked ' + bill.checked : 'Listing sources'));
  for (const url of bill.sources)
    d.append(link(new URL(url).hostname.replace(/^www\./, ''), url), document.createTextNode(' '));
  parent.append(d);
}
function appearance(parent: HTMLElement, bill: Bill, ids?: string[]) {
  const box = node('article');
  box.className = 'bill';
  if (bill.festival) box.append(actLink(bill.festival), ' · ');
  if (bill.listing_festival) box.append(bill.listing_festival + ' · listed dates · ');
  box.append(bill.venue, node('small', when(bill)));
  const list = performers(bill).filter((p) => !ids || ids.includes(p.act));
  for (const p of list) {
    const row = node('div');
    row.append(
      actLink(p.act),
      ' · ' +
        [p.day, p.stage, p.role === 'bill' ? null : p.role, p.status === 'performed' ? 'performed' : 'billed']
          .filter(Boolean)
          .join(' · '),
    );
    box.append(row);
  }
  if (!list.length)
    box.append(
      node(
        'p',
        bill.end < today()
          ? 'No matching acts documented for this edition.'
          : 'No performers recorded for this edition yet.',
      ),
    );
  citation(box, bill);
  parent.append(box);
}
export function showEvidence(parent: HTMLElement, e: Edge) {
  const h = e.history!;
  parent.append(
    node(
      'p',
      h.items.length +
        ' distinct ' +
        (h.items.length === 1 ? 'bill' : 'bills') +
        ' · ' +
        h.total.toFixed(2) +
        ' points',
    ),
  );
  for (const { bill, base, points } of h.items) {
    const days = time(bill.end) - time(bill.start) + 1;
    const reason = festivals[e.b]
      ? 'Festival appearance'
      : bill.festival
        ? '1/' + days + ' festival' + (base > 1 / days ? ' + 1 shared stage' : '')
        : '1 shared gig';
    parent.append(node('strong', reason + ' → ' + points.toFixed(2) + ' after decay'));
    appearance(parent, bill, [e.a, e.b]);
  }
  parent.append(link('How scores work', 'about.html#shared-stages'));
}
export function ranking(parent: HTMLElement, id: string, graph = stageGraph()) {
  const rows = [...(graph.adj.get(id) || [])].sort(
    ([a, x], [b, y]) =>
      y.history!.total - x.history!.total || stageNames.get(a)!.localeCompare(stageNames.get(b)!),
  );
  const rest = node('details');
  rest.append(node('summary', 'Show ' + (rows.length - 5) + ' more'));
  for (const [i, [other, e]] of rows.entries()) {
    const h = e.history!,
      row = node('div'),
      d = node('details');
    row.className = 'stage-rank';
    d.append(
      node(
        'summary',
        h.items.length +
          (h.items.length === 1 ? ' bill' : ' bills') +
          ' · ' +
          h.total.toFixed(2) +
          ' pts · ' +
          h.items[0].bill.end,
      ),
    );
    d.ontoggle = () => {
      if (d.open && d.childElementCount === 1) showEvidence(d, e);
    };
    row.append(actLink(other), d);
    (i < 5 ? parent : rest).append(row);
  }
  if (rows.length > 5) parent.append(rest);
  if (!rows.length)
    parent.append(node('p', 'No shared bills in this selection. Our historical coverage is partial.'));
}
export function liveProfile(parent: HTMLElement, id: string, graph: ReturnType<typeof stageGraph>) {
  const b = bands.find((b) => b.id === id);
  const festival = festivals[id];
  if (b) {
    addActPhoto(parent, id, b.name);
    if (!excluded.includes(id)) parent.append(link('Sound map', './#' + id), ' · ');
    parent.append(
      link('Musician network', 'network.html#' + id),
      ' · ',
      link('Gigs', 'map.html?acts=' + id + '&fit=1'),
    );
    if (b.music) parent.append(' · ', link('Listen', b.music));
    if (excluded.includes(id))
      parent.append(node('p', b.s), node('small', 'Related act · outside the curated sound map'));
  } else if (!festival) parent.append(node('small', 'Related act · no sound position assigned'));
  if (Object.hasOwn(data.reference.relatedActs, id))
    parent.append(link('Musician credits', 'about.html?act=' + id + '#musicians'));
  const records = bills.filter((b) =>
    festival ? b.festival === id : performers(b).some((p) => p.act === id),
  );
  const now = today(),
    past = records.filter((b) => b.end < now).sort((a, b) => b.end.localeCompare(a.end)),
    future = records.filter((b) => b.end >= now);
  if (!festival) {
    parent.append(node('p', activity(id).label), node('h4', 'Historical connections'));
    ranking(parent, id, graph);
  }
  if (future.length) {
    if (related[id]) parent.append(link('Gigs', 'map.html?acts=' + id + '&fit=1'));
    const d = node('details');
    d.open = !!festival;
    d.append(node('summary', 'Upcoming or in progress · ' + future.length));
    for (const bill of future) appearance(d, bill);
    parent.append(d);
  }
  if (past.length) {
    const d = node('details');
    d.open = !!festival;
    d.append(node('summary', festival ? 'Previous performers' : 'Past bills · ' + past.length));
    const showPast = () => {
      if (d.open && d.childElementCount === 1)
        for (const bill of past) appearance(d, bill, festival ? undefined : [id]);
    };
    d.ontoggle = showPast;
    showPast();
    parent.append(d);
  }
}
export function soundStages(id: string) {
  const fold = node('details');
  fold.className = 'profile-fold';
  const graph = stageGraph();
  const count = graph.adj.get(id)?.size ?? 0;
  fold.append(node('summary', 'Shared stages · ' + count + ' connections'));
  fold.ontoggle = () => {
    if (!fold.open || fold.childElementCount > 1) return;
    fold.append(link('Explore the network →', profileUrl(id)));
    ranking(fold, id, graph);
    const dates = bills.filter(
      (b) =>
        b.end >= today() &&
        performers(b).some((p) => p.act === id) &&
        performers(b).some((p) => p.act !== id),
    );
    if (dates.length) fold.append(node('h4', 'Upcoming and current bills'));
    for (const bill of dates) appearance(fold, bill);
  };
  return fold;
}
