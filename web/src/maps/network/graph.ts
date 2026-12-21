import { Entry } from '../../data';
export interface Edge {
  history?: import('../../stages').History;
  a: string;
  b: string;
  people: Map<string, Entry[]>;
}
// Only credit IDs link people. A shared link retains both sets of observations.
export const families = [
  ['Bowed strings', '#be5937', 'fiddle five-string-fiddle cello viola violin'],
  [
    'Plucked strings',
    '#227bce',
    'guitar acoustic-guitar electric-guitar tenor-guitar electric-tenor-guitar electric-baritone-guitar mandolin mandola bouzouki banjo ukulele kora harp clarsach',
  ],
  ['Bass', '#7757ba', 'bass bass-guitar double-bass'],
  [
    'Winds & brass',
    '#008771',
    'flute whistle pipes highland-pipes uilleann-pipes bagpipes clarinet saxophone bombarde bansuri trumpet',
  ],
  ['Free reeds', '#bf8421', 'accordion concertina melodeon'],
  ['Keys & electronics', '#bc4889', 'keys organ piano electric-piano synth samples electronics omnichord'],
  ['Percussion', '#687b21', 'bodhran drums percussion dhol cajon balafon vibraphone'],
  ['Voice', '#d03e50', 'vocals backing-vocals'],
  ['Unspecified', '#858b91', ''],
];
export function familyOf(i: string) {
  return families.find((f) => f[2].split(' ').includes(i))![0];
}
export function networkGraph(rows: Entry[], shared: boolean) {
  const grouped = new Map<string, Map<string, Entry[]>>(),
    adj = new Map<string, Map<string, Edge>>(),
    edges: Edge[] = [];
  function group<T>(map: Map<string, Map<string, T>>, key: string) {
    if (!map.has(key)) map.set(key, new Map());
    return map.get(key)!;
  }
  function connect(a: string, b: string, people: Map<string, Entry[]>) {
    const e = { a, b, people };
    edges.push(e);
    group(adj, a).set(b, e);
    group(adj, b).set(a, e);
  }
  for (const r of rows) {
    const acts = group(grouped, r.person);
    if (!acts.has(r.act)) acts.set(r.act, []);
    acts.get(r.act)!.push(r);
  }
  for (const [person, acts] of grouped) {
    const ids = [...acts.keys()];
    for (const [i, a] of ids.entries()) {
      if (!shared) connect(a, person, new Map([[person, acts.get(a)!]]));
      else
        for (const b of ids.slice(i + 1)) {
          if (!adj.get(a)?.has(b)) connect(a, b, new Map());
          adj
            .get(a)!
            .get(b)!
            .people.set(person, [...acts.get(a)!, ...acts.get(b)!]);
        }
    }
  }
  function path(start: string, end: string) {
    const prev = new Map<string, string | null>([[start, null]]),
      queue = [start];
    for (const id of queue) {
      if (id === end) {
        const route = [];
        for (let k = end; k; k = prev.get(k) || '') route.unshift(k);
        return route;
      }
      for (const k of adj.get(id)?.keys() || []) {
        if (!prev.has(k)) {
          prev.set(k, id);
          queue.push(k);
        }
      }
    }
    return [];
  }
  return { adj, edges, path, grouped };
}

// Only expanded vertices reveal neighbours. Include every documented edge
// between visible vertices, even when it was discovered by a different route.
export function neighbourhood(graph: ReturnType<typeof networkGraph>, start: string, open: Set<string>) {
  const visible = new Set([start]);
  for (const id of visible) {
    if (open.has(id)) for (const other of graph.adj.get(id)?.keys() || []) visible.add(other);
  }
  return { ids: [...visible], edges: graph.edges.filter((e) => visible.has(e.a) && visible.has(e.b)) };
}
