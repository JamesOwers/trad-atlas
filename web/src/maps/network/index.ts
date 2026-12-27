import { carry, comparison, favourites } from '../../navigation';
import { setupSuggestions } from '../../suggestions';
import { activity } from '../../activity';
import { bands, roots, musicianArchive, inactiveActs, regions, Entry } from '../../data';
import { get, element, vector } from '../../dom';
import { buildArchive, creditTypes, creditLabel } from '../../profiles/archive';
import { families, familyOf, networkGraph, neighbourhood, Edge } from './graph';
import { improveLayout, crossingPairs, XY } from './crossing';
import { networkProfiles } from '../../profiles/network';
import { analytics } from '../../analytics';
import {
  stageGraph,
  stageNames,
  festivals,
  liveProfile,
  showEvidence,
  excluded,
  profileUrl,
} from '../../stages';
import { onDayChange } from '../../dates';
type Positions = Map<string, XY>;
type Undo = { positions: Positions } & (
  | { arrangement: true; camera: { x: number; y: number; scale: number } }
  | { arrangement?: false; opened: Set<string>; selected: string }
);
const live = document.body.hasAttribute('data-stages');
(() => {
  const { acts, people, byAct, sources } = buildArchive(musicianArchive, bands);
  const mapped = new Map(bands.map((b) => [b.id, b]));
  const names = live ? new Map(stageNames) : new Map(acts);
  const credits = [...byAct.values()].flat();
  if (!live) for (const r of credits) names.set(r.person, people[r.person]);
  const filters = ['mode', 'family', 'origin', 'role', 'status', ...(live ? ['limit'] : [])];
  const start = live ? 'session-a9' : 'related-barrule';
  const isSecondary = (id: string) => (live ? Object.hasOwn(festivals, id) : Object.hasOwn(people, id));
  function tag<K extends keyof HTMLElementTagNameMap>(type: K, label?: string) {
    const n = document.createElement(type);
    n.textContent = label || '';
    return n;
  }
  function link(label: string, url: string) {
    const a = tag('a', label);
    a.href = carry(url);
    return a;
  }
  function button(label: string, fn: () => void) {
    const b = tag('button', label);
    b.onclick = fn;
    return b;
  }
  function svg<K extends keyof SVGElementTagNameMap>(
    type: K,
    parent: Element,
    attrs: Record<string, string | number>,
  ) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', type);
    for (const [key, value] of Object.entries(attrs)) n.setAttribute(key, String(value));
    parent.append(n);
    return n;
  }
  const sorted = [...names].sort((a, b) => a[1].localeCompare(b[1], 'en'));
  function display(id: string) {
    const name = names.get(id)!;
    return sorted.some(([k, n]) => n === name && k !== id)
      ? name + (isSecondary(id) ? (live ? ' (festival)' : ' (musician)') : ' (act)')
      : name;
  }
  const labels = new Map(sorted.map(([id]) => [id, display(id)]));
  if (!live)
    for (const [key, name] of Object.entries(creditTypes)) get('role', 'select').add(new Option(name, key));
  for (const region of regions) get('origin', 'select').add(new Option(region, region));
  if (!live)
    for (const [name, color] of families) {
      get('family', 'select').add(new Option(name, name));
      const item = tag('span', name);
      item.style.borderColor = color;
      element('legend').append(item);
    }
  const roster = ['member', 'solo', 'former', 'historical', 'snapshot'];
  function matches(r: Entry) {
    const role = get('role', 'select').value,
      origin = get('origin', 'select').value,
      status = get('status', 'select').value,
      family = get('family', 'select').value;
    const name = acts.get(r.act)!;
    return (
      (!role || (role === 'membership' ? roster.includes(r.type) : role === r.type)) &&
      (!origin || roots[name]?.[0].includes(regions.indexOf(origin))) &&
      (!status || (mapped.has(r.act) && inactiveActs.has(name) === (status === 'inactive'))) &&
      (!family || (r.instruments.length ? r.instruments : ['']).some((i) => familyOf(i) === family))
    );
  }
  const picks = favourites(new URLSearchParams(location.search));
  let explicit = false;
  let focus = start,
    to = '',
    view = 'grow',
    whole = false,
    graph: ReturnType<typeof networkGraph>,
    edges: Edge[],
    ids: string[],
    path: string[];
  let opened = new Set([start]),
    selected = start,
    undo: Undo[] = [],
    animate = false;
  const profiles = live
    ? null
    : networkProfiles((id) => {
        get('mode', 'select').value = 'both';
        browse(false);
        explore(id);
        get('grow', 'button').focus();
      });
  function browse(on: boolean) {
    if (!profiles) return;
    element('directory').hidden = !on;
    get('browse', 'button').setAttribute('aria-expanded', String(on));
    if (on) {
      profiles.search();
      get('find', 'input').focus();
    }
  }
  if (!live) get('browse', 'button').onclick = () => browse(element('directory').hidden);
  function save(keepLayout = false) {
    const q = new URLSearchParams();
    if (picks.size) q.set('favourites', [...picks].join(','));
    for (const k of filters) if (get(k, 'select').selectedIndex > 0) q.set(k, get(k, 'select').value);
    if (view === 'route') {
      if (to) q.set('to', to);
      else q.set('path', '1');
    }
    if (view === 'whole') q.set('all', '1');
    if (opened.size !== 1 || !opened.has(focus)) q.set('open', [...opened].join(','));
    if (selected !== focus) q.set('pick', selected);
    const clean = location.pathname + (q.size ? '?' + q : '') + (explicit ? '#' + focus : '');
    if (clean !== location.pathname + location.search + location.hash) history.pushState(null, '', clean);
    element('missing').hidden = true;
    if (keepLayout) {
      // Inspecting a leaf or a whole-network node keeps the zoom and dragged positions.
      element('evidence').replaceChildren();
      element('message').textContent = '';
      element('sheet').scrollTop = 0;
      cards();
      return;
    }
    render();
  }
  function load() {
    const q = new URLSearchParams(location.search);
    for (const k of filters) {
      get(k, 'select').value = q.get(k) || '';
      if (get(k, 'select').selectedIndex < 0) get(k, 'select').selectedIndex = 0;
    }
    const id = location.hash.slice(1);
    element('missing').hidden = !id || names.has(id);
    explicit = names.has(id);
    focus = explicit ? id : start;
    selected = names.has(q.get('pick')!) ? q.get('pick')! : focus;
    to = names.has(q.get('to')!) ? q.get('to')! : '';
    view = to || q.has('path') ? 'route' : q.get('all') === '1' ? 'whole' : 'grow';
    opened = new Set(
      q.has('open')
        ? q
            .get('open')!
            .split(',')
            .filter((k) => names.has(k))
        : [focus],
    );
    undo = [];
    if (isSecondary(focus) || isSecondary(to)) get('mode', 'select').value = 'both';
    render();
    browse(q.has('browse'));
  }
  function explore(id: string) {
    explicit = true;
    focus = selected = id;
    opened = new Set([id]);
    undo = [];
    if (view !== 'route') {
      view = 'grow';
      to = '';
    }
    save();
  }
  function neighbours(id: string) {
    const entries = [...(graph.adj.get(id) || [])];
    if (!live) return entries;
    const limit = Number(get('limit', 'select').value);
    return entries
      .sort(([, a], [, b]) => b.history!.total - a.history!.total)
      .slice(0, limit || entries.length);
  }
  function branches() {
    if (!live) return neighbourhood(graph, focus, opened);
    // Only draw the links revealed by expanding a branch. Keep every pair in the profile.
    const visible = new Set([focus]),
      shown = new Set<Edge>();
    for (const id of visible)
      if (opened.has(id))
        for (const [other, e] of neighbours(id)) {
          visible.add(other);
          shown.add(e);
        }
    return { ids: [...visible], edges: [...shown].sort((a, b) => b.history!.total - a.history!.total) };
  }
  function toggle(id: string) {
    if (view === 'grow') {
      if (opened.has(id) || neighbours(id).some(([k]) => !ids.includes(k))) {
        undo.push({ opened: new Set(opened), selected, positions: copyPositions() });
        if (opened.has(id)) {
          opened.delete(id);
          const keep = branches().ids;
          opened = new Set([...opened].filter((k) => keep.includes(k)));
        } else opened.add(id);
        animate = true;
      }
    }
    if (id === focus) explicit = true;
    selected = id;
    save(!animate);
  }
  get('undo', 'button').onclick = () => {
    if (!undo.length) return;
    const last = undo.pop()!;
    if (last.arrangement) {
      cancelAnimationFrame(frame);
      points = last.positions;
      ({ x, y, scale } = last.camera);
      repaint();
      project();
      get('undo', 'button').disabled = !undo.length;
      element('message').textContent = 'Previous layout restored.';
      return;
    }
    ({ opened, selected } = last);
    restorePositions = last.positions;
    animate = true;
    save();
  };
  for (const k of ['grow', 'route', 'whole'])
    element(k).onclick = () => {
      if (view === k) return;
      undo = undo.filter((entry) => !entry.arrangement);
      view = k;
      to = '';
      selected = focus;
      save();
      if (view === 'route') get('to', 'input').focus();
    };
  function normalize(s: string) {
    return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  }
  const from = get('from', 'input');
  from.onfocus = () => from.select();
  const suggest = live
    ? null
    : setupSuggestions(
        from,
        () => {
          from.focus({ preventScroll: true });
          from.select();
        },
        () => labels.get(focus)!,
      );
  for (const k of live ? ['from', 'to'] : ['to']) {
    const field = get(k, 'input');
    field.onfocus = () => field.select();
    field.onblur = () => {
      field.value = labels.get(k === 'from' ? focus : to) || '';
    };
    function choose(enter: boolean) {
      const value = normalize(field.value);
      if (!value && k === 'to') {
        to = '';
        save();
        return;
      }
      const options = [...get('names', 'datalist').options];
      const match =
        options.find((o) => normalize(o.value) === value) ||
        (enter && value && options.find((o) => normalize(o.value).includes(value)));
      if (!match) {
        if (enter) element('message').textContent = 'Choose a name in the list.';
        return;
      }
      if (k === 'from') explore(match.dataset.id!);
      else {
        to = match.dataset.id!;
        whole = false;
        save();
      }
    }
    field.oninput = () => choose(false);
    field.onkeydown = (e) => {
      if (e.key === 'Enter') choose(true);
    };
  }
  for (const k of filters)
    element(k).onchange = () => {
      undo = [];
      if (k === 'mode') {
        if (isSecondary(focus))
          focus = live
            ? (graph.adj.get(focus)?.keys().next().value ?? start)
            : credits.find((r) => r.person === focus)!.act;
        if (isSecondary(to)) to = '';
        opened = new Set([focus]);
        undo = [];
        selected = focus;
      }
      save();
    };
  get('reset', 'button').onclick = () => {
    for (const k of filters) get(k, 'select').selectedIndex = 0;
    view = 'grow';
    explore(live && isSecondary(focus) ? start : focus);
  };
  function expand() {
    const full = document.body.classList.toggle('expanded');
    get('expand', 'button').textContent = full ? 'Exit full screen' : 'Full screen';
    document.querySelectorAll<HTMLElement>('main > :not(#explorer)').forEach((n) => (n.inert = full));
  }
  get('expand', 'button').onclick = expand;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('expanded')) expand();
  });
  // The fragment stores the selected act or person. Move keyboard focus
  // without letting the in-page shortcut overwrite that shareable selection.
  get('selected', 'a').onclick = (event) => {
    event.preventDefault();
    const summary = element('cards').querySelector('summary');
    if (summary?.parentElement instanceof HTMLDetailsElement) {
      summary.parentElement.open = true;
      summary.focus();
      summary.scrollIntoView({ block: 'start' });
    }
  };
  get('skip', 'a').onclick = (event) => {
    event.preventDefault();
    element('connections').focus({ preventScroll: true });
    element('connections').scrollIntoView({ block: 'start' });
  };
  get('copy', 'button').onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      element('message').textContent = 'Link copied';
    } catch {
      const field = tag('input');
      field.value = location.href;
      element('message').replaceChildren(field);
      field.select();
    }
  };
  function inspect(e: Edge) {
    const panel = element('evidence');
    panel.replaceChildren(
      button('Close details', () => {
        panel.replaceChildren();
        get('skip', 'a').focus();
      }),
      tag('h3', names.get(e.a)! + ' ↔ ' + names.get(e.b)!),
    );
    if (e.history) showEvidence(panel, e);
    for (const [person, rows] of e.people) {
      panel.append(link(people[person], 'network.html#' + person));
      for (const r of rows) {
        const entry = tag('article');
        const when =
          r.at ||
          [r.start && 'From ' + r.start, r.end && 'Until ' + r.end].filter(Boolean).join(' · ') ||
          'Undated';
        entry.append(
          link(acts.get(r.act)!, 'network.html#' + r.act),
          ' · ' + creditTypes[r.type],
          tag('p', [...r.instruments, ...r.roles].map(creditLabel).join(', ') || 'Role unspecified'),
          tag('small', when + ' · ' + r.scope),
        );
        for (const key of r.sources) {
          const { url, indexed, checked } = sources[key];
          const note = tag('small');
          note.append(
            link(new URL(url).hostname, url),
            (indexed ? ' · Indexed text ' : ' · Checked ') + checked,
          );
          entry.append(note);
        }
        panel.append(entry);
      }
    }
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
  }
  function action(id: string) {
    if (view !== 'grow') return 'Explore from here';
    if (opened.has(id)) return 'Collapse';
    const count = neighbours(id).filter(([k]) => !ids.includes(k)).length;
    return count ? 'Expand +' + count : '';
  }
  function cards() {
    // Cards also update when a leaf is inspected without redrawing the graph.
    const id = explicit || selected !== focus ? selected : '';
    const act = mapped.has(id) ? id : '';
    const festival = live && Object.hasOwn(festivals, id) ? id : '';
    if (live) get('networkLink', 'a').href = carry('network.html' + (act ? '#' + act : ''), picks);
    else get('stagesLink', 'a').href = carry(stageNames.has(id) ? profileUrl(id) : 'stages.html', picks);
    get('sound', 'a').href = carry(act && !excluded.includes(act) ? './#' + act : './', picks);
    get('geo', 'a').href = carry(
      festival ? 'map.html?festival=' + festival : act ? 'map.html?acts=' + act + '&fit=1' : 'map.html',
      picks,
    );
    get('festivalLink', 'a').href = comparison(picks, festival ? '' : id, festival);

    const list = element('cards');
    list.replaceChildren();
    get('selected', 'a').textContent = ids.includes(selected) ? labels.get(selected)! : '';
    for (const dot of element('drawing').querySelectorAll<SVGGraphicsElement>('[data-id]'))
      dot.classList.toggle('picked', dot.dataset.id === selected);
    const order = [...ids].sort((a, b) => labels.get(a)!.localeCompare(labels.get(b)!, 'en'));
    if (order.includes(selected)) order.unshift(...order.splice(order.indexOf(selected), 1));
    for (const id of order) {
      const card = tag('details'),
        summary = tag('summary', labels.get(id)!);
      card.dataset.id = id;
      summary.append(tag('small', isSecondary(id) ? (live ? ' · Festival' : ' · Musician') : ' · Act'));
      card.append(summary);
      function show() {
        if (!card.open || card.childElementCount > 1) return;
        const act = action(id);
        if (act)
          card.append(
            button(act, () => {
              if (view === 'grow') toggle(id);
              else {
                view = 'grow';
                explore(id);
              }
              element('cards').querySelector('summary')?.focus({ preventScroll: true });
              if (!document.body.classList.contains('expanded'))
                element('canvas').scrollIntoView({ block: 'center' });
            }),
          );
        if (view === 'grow' && id !== focus) card.append(button('Start here', () => explore(id)));
        const content = tag('div');
        content.className = 'timeline';
        if (profiles) profiles.fill(content, id);
        else liveProfile(content, id, graph);
        card.append(content);
      }
      card.ontoggle = show;
      if (id === selected) {
        card.open = true;
        show();
      }
      list.append(card);
    }
  }
  function render() {
    const shared = get('mode', 'select').value === 'shared';
    whole = view === 'whole';
    if (live) get('limit', 'select').parentElement!.hidden = view !== 'grow';
    get('role', 'select').disabled = live && !shared;
    graph = live
      ? stageGraph({
          festivals: !shared,
          origin: get('origin', 'select').value,
          kind: shared ? get('role', 'select').value : '',
          min: Number(get('family', 'select').value),
          from: get('status', 'select').value,
        })
      : networkGraph(credits.filter(matches), shared);
    path = to ? graph.path(focus, to) : [];
    if (whole) {
      edges = graph.edges;
      ids = [...graph.adj.keys()];
    } else if (view === 'route') {
      ids = path.length ? path : [focus];
      edges = path.slice(1).map((id, i) => graph.adj.get(path[i])!.get(id)!);
    } else ({ ids, edges } = branches());
    if (!ids.includes(selected)) selected = focus;
    for (const k of ['grow', 'route', 'whole']) element(k).setAttribute('aria-pressed', String(view === k));
    element('target').hidden = view !== 'route';
    from.parentElement!.hidden = whole;
    get('improve', 'button').hidden = view !== 'grow';
    get('undo', 'button').hidden = view !== 'grow';
    get('undo', 'button').disabled = !undo.length;
    element('hint').textContent = whole
      ? 'Tap a name for its profile. Pinch to zoom or drag to pan.'
      : view === 'route'
        ? 'Choose two names to trace the shortest documented connection.'
        : 'Tap + to grow a branch, tap an open ring to fold it. Drag names to move them.';
    const choices = [...labels].filter(([id]) => !shared || !isSecondary(id));
    get('names', 'datalist').replaceChildren(
      ...choices.map(([id, name]) => {
        const opt = new Option(name, name);
        opt.dataset.id = id;
        return opt;
      }),
    );
    if (suggest) {
      suggest(
        choices.map(([id, name]) => ({
          kind: isSecondary(id) ? 'Musician' : 'Act',
          name,
          choose: () => explore(id),
        })),
      );
    } else from.value = labels.get(focus)!;
    get('to', 'input').value = labels.get(to)! || '';
    element('heading').textContent = whole
      ? 'Whole network'
      : labels.get(focus)! + (to ? ' → ' + labels.get(to)! : '');
    cards();
    element('result').textContent =
      view === 'route' && !to
        ? 'Choose a destination above.'
        : to && !path.length
          ? 'No documented path with these filters.'
          : !edges.length && to
            ? 'Same starting point and destination.'
            : !edges.length && graph.adj.has(focus) && !whole
              ? 'Tap the starting point to expand.'
              : !edges.length
                ? 'No connections with these filters. Try widening them.'
                : edges.length +
                  (edges.length === 1 ? ' link' : ' links') +
                  (to ? ' · ' + path.map((k) => names.get(k)!).join(' → ') : '');
    element('message').textContent = '';
    element('sheet').scrollTop = 0;
    element('rows').replaceChildren();
    element('evidence').replaceChildren();
    for (const e of edges) {
      const li = tag('li');
      const ends = [e.a, e.b];
      for (const id of ends)
        li.append(
          button(labels.get(id)!, () => {
            toggle(id);
            element('heading').focus({ preventScroll: true });
            if (!document.body.classList.contains('expanded')) element('explorer').scrollIntoView();
          }),
        );
      const details = button(
        e.history ? e.history.total.toFixed(2) + ' pts' : shared ? e.people.size + ' shared' : 'Evidence',
        () => inspect(e),
      );
      details.setAttribute(
        'aria-label',
        details.textContent + ' · ' + names.get(e.a)! + ' and ' + names.get(e.b)!,
      );
      li.append(details);
      element('rows').append(li);
    }
    draw();
  }
  // Seed new neighbours around their parent. Relax spring lengths and repel
  // close pairs, giving previously visible points more inertia.
  function layout(previous: Positions) {
    const result = new Map<string, XY>(),
      n = ids.length;
    ids.forEach((id, i) => {
      const parent = [...(graph.adj.get(id)?.keys() || [])].find((k) => result.has(k));
      const origin = result.get(parent || '') || { x: 0, y: 0 };
      const a = 2.4 * i,
        r = 85 * Math.sqrt(i);
      const point = whole
        ? { x: r * Math.cos(a), y: r * Math.sin(a) }
        : view === 'route'
          ? { x: 140 * (i % 2), y: i * 112 }
          : previous.get(id) || {
              x: origin.x + (i ? 160 * Math.cos(a) : 0),
              y: origin.y + (i ? 160 * Math.sin(a) : 0),
            };
      result.set(id, { ...point });
    });
    if (view === 'route') return result;
    const ps = [...result.values()];
    function force(a: XY, b: XY, rest: number, power: number) {
      const dx = a.x - b.x,
        dy = a.y - b.y,
        d = Math.hypot(dx, dy) || 1;
      const k = (power * (rest - d)) / d;
      if (a !== ps[0]) {
        a.x += dx * k;
        a.y += dy * k;
      }
      if (b !== ps[0]) {
        b.x -= dx * k;
        b.y -= dy * k;
      }
    }
    for (let step = 0; step < 70; step++) {
      for (const e of edges)
        force(
          result.get(e.a)!,
          result.get(e.b)!,
          e.history ? 72 + 284 / (1 + e.history.total ** 2) : 155,
          e.history ? 0.025 + (0.16 * e.history.total) / (1 + e.history.total) : 0.055,
        );
      for (let i = 0; i < n; i++)
        for (let j = 0; j < i; j++) {
          const a = ps[i],
            b = ps[j];
          if (live) {
            if (Math.abs(a.x - b.x) < 147 && Math.abs(a.y - b.y) < 91) force(a, b, 153, 0.29);
          } else if (Math.abs(a.x - b.x) < 165 && Math.abs(a.y - b.y) < 115) force(a, b, 183, 0.18);
        }
      for (const [id, old] of previous) {
        const p = result.get(id)!;
        if (p) {
          p.x += (old.x - p.x) * 0.055;
          p.y += (old.y - p.y) * 0.055;
        }
      }
    }
    return result;
  }
  let scale = 1,
    x = 0,
    y = 0,
    points: Positions;
  function project() {
    element('drawing').setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + scale + ')');
  }
  function fit() {
    if (!points?.size) return;
    const w = vector('plot').clientWidth,
      h = vector('plot').clientHeight - 52;
    const xs = [...points.values()].map((p) => p.x),
      ys = [...points.values()].map((p) => p.y);
    const l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...ys),
      b = Math.max(...ys);
    scale = Math.min(1.45, w / (r - l + 176), h / (b - t + 124));
    x = w / 2 - (scale * (l + r)) / 2;
    y = h / 2 - (scale * (t + b + 24)) / 2;
    project();
  }
  let frame: number, restorePositions: Positions | undefined;
  function copyPositions() {
    return new Map([...points].map(([id, p]) => [id, { ...p }]));
  }
  get('improve', 'button').onclick = () => {
    const bounds = new Map(
      [...element('drawing').querySelectorAll<SVGGraphicsElement>('[data-id]')].map((node) => [
        node.dataset.id!,
        node.getBBox(),
      ]),
    );
    const result = improveLayout(points, edges, focus, bounds);
    if (result.after === result.before) {
      element('message').textContent = result.before
        ? 'No clearer arrangement found.'
        : 'No crossing lines in this view.';
      return;
    }
    cancelAnimationFrame(frame);
    undo.push({ arrangement: true, positions: copyPositions(), camera: { x, y, scale } });
    get('undo', 'button').disabled = false;
    const previous = points;
    points = result.points;
    repaint();
    transition(previous);
    element('message').textContent =
      'Line crossings reduced from ' + result.before + ' to ' + result.after + '.';
  };
  function draw() {
    cancelAnimationFrame(frame);
    const previous = animate ? points : new Map<string, XY>();
    animate = false;
    const root = element('drawing');
    root.replaceChildren();
    points = restorePositions || layout(previous);
    restorePositions = undefined;
    const nodes = new Map<string, SVGGElement>(),
      linesByEdge = new Map<Edge, SVGGElement>();
    for (const e of edges) {
      const a = points.get(e.a)!,
        b = points.get(e.b)!,
        g = svg('g', root, {});
      linesByEdge.set(e, g);
      const coords = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
      // A studio-only credit at either end cannot establish shared membership.
      const strength = Math.max(
        ...[...e.people.values()].map((rows) => {
          const sides = new Map<string, number>();
          for (const r of rows) {
            const rank = ['member', 'solo'].includes(r.type) ? 3 : roster.includes(r.type) ? 2 : 1;
            sides.set(r.act, Math.max(rank, sides.get(r.act) || 0));
          }
          return Math.min(...sides.values());
        }),
      );
      const dash = e.history || strength === 3 ? 'none' : strength === 2 ? '9 6' : '2 6';
      svg('line', g, {
        ...coords,
        stroke: 'var(--quiet)',
        'stroke-width': e.history
          ? 0.8 + (12 * e.history.total ** 3) / (5 + e.history.total ** 3)
          : Math.min(10, 1 + e.people.size),
        'stroke-dasharray': dash,
        'stroke-opacity': e.history ? 0.42 + 0.58 * Math.min(1, e.history.total / 1.7) : 1,
        'stroke-linecap': 'round',
      });
      svg('line', g, { ...coords, stroke: 'transparent', 'stroke-width': 22 });
      svg('title', g, {}).textContent =
        names.get(e.a)! +
        ' ↔ ' +
        names.get(e.b)! +
        ' · ' +
        (e.history
          ? e.history.total.toFixed(2) + ' points'
          : [...e.people.keys()].map((id) => people[id]).join(', '));
      g.onclick = () => inspect(e);
    }
    const visible = new Set<string>();
    for (const [id, p] of points) {
      const g = svg('g', root, { transform: 'translate(' + p.x + ' ' + p.y + ')' });
      nodes.set(id, g);
      g.dataset.id = id;
      g.classList.toggle('picked', selected === id);
      const r = live
        ? 7 + Math.min(7, Math.sqrt(graph.adj.get(id)?.size || 0) * 1.4)
        : 11 + Math.min(16, Math.sqrt(graph.adj.get(id)?.size || 0) * 4);
      if (view === 'grow' ? opened.has(id) : id === selected || id === to)
        svg('circle', g, { r: r + 6, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5 });
      const b = mapped.get(id);
      if (!isSecondary(id)) {
        const inactive = b && inactiveActs.has(b.name);
        const { count, opacity, label } = activity(id);
        svg('title', g, {}).textContent = names.get(id) + ' · ' + label;
        if (live) svg('circle', g, { r, fill: 'var(--paper)' });
        svg('circle', g, {
          r,
          fill: inactive ? 'var(--gray)' : !count ? 'var(--paper)' : 'var(--band)',
          'fill-opacity': inactive || !count ? 1 : opacity,
          'stroke-dasharray': b ? 'none' : '4 3',
          stroke: inactive ? 'var(--gray)' : 'var(--band)',
          'stroke-width': 2,
        });
      } else if (live) {
        svg('path', g, {
          d: 'M0 ' + -r + ' L' + r + ' 0 0 ' + r + ' ' + -r + ' 0Z',
          fill: '#dea639',
          stroke: 'var(--ink)',
        });
      } else {
        const roles = [...(graph.grouped.get(id)?.values() || [])].flat();
        const instruments = [...new Set(roles.flatMap((row) => row.instruments))];
        const colors = families.filter((f) =>
          (instruments.length ? instruments : ['']).some((i) => familyOf(i) === f[0]),
        );
        colors.forEach((f) => visible.add(f[0]));
        svg('circle', g, { r, fill: 'var(--paper)' });
        colors.forEach(([, color], i) =>
          svg('circle', g, {
            r,
            fill: 'none',
            stroke: color,
            'stroke-width': 6,
            pathLength: colors.length,
            'stroke-dasharray': '1 ' + (colors.length - 1),
            'stroke-dashoffset': -i,
            transform: 'rotate(-90)',
          }),
        );
        svg('title', g, {}).textContent = instruments.map(creditLabel).join(', ') || 'Instrument unspecified';
      }
      svg('circle', g, { class: 'hit', r: Math.max(26, r + 6), fill: 'transparent' });
      const lines = [''];
      for (const word of names.get(id)!.split(' ')) {
        if (lines.at(-1) && lines.at(-1)!.length + word.length > 16) lines.push('');
        lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + word;
      }
      lines.forEach(
        (line, i) =>
          (svg('text', g, { y: r + 23 + i * (live ? 19 : 16), 'text-anchor': 'middle' }).textContent = line),
      );
      const label = action(id);
      if (label.startsWith('Expand')) {
        const badge = svg('g', g, { transform: 'translate(' + (r + 5) + ' ' + -r + ')' });
        svg('rect', badge, { x: -15, y: -10, width: 30, height: 20, rx: 10, fill: 'var(--ink)' });
        svg('text', badge, { class: 'badge', y: 4, 'text-anchor': 'middle' }).textContent = label.slice(7);
      }
      g.onclick = () => toggle(id);
    }
    element('families').replaceChildren();
    for (const [name, color] of families) {
      if (!visible.has(name)) continue;
      const item = tag('span', name);
      item.style.borderColor = color;
      element('families').append(item);
    }
    function paint() {
      nodes.forEach((g, id) => {
        const p = points.get(id)!;
        g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
      });
      linesByEdge.forEach((g, e) => {
        const a = points.get(e.a)!,
          b = points.get(e.b)!;
        for (const line of g.querySelectorAll('line')) {
          line.setAttribute('x1', String(a.x));
          line.setAttribute('y1', String(a.y));
          line.setAttribute('x2', String(b.x));
          line.setAttribute('y2', String(b.y));
        }
      });
    }
    repaint = paint;
    transition(previous);
  }
  function transition(previous: Positions) {
    const camera = { x, y, scale };
    fit();
    if (!previous.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const goal = { x, y, scale },
      end = points,
      begin = performance.now();
    const initial = new Map(
      ids.map((id) => [id, previous.get(id) || previous.get(selected) || end.get(id)!]),
    );
    function tick(time: number) {
      const t = Math.min(1, Math.max(0, (time - begin) / 420));
      const mix = (a: number, b: number) => b + (a - b) * (1 - t) ** 3;
      points = new Map(
        ids.map((id) => {
          const a = initial.get(id)!,
            b = end.get(id)!;
          return [id, { x: mix(a.x, b.x), y: mix(a.y, b.y) }];
        }),
      );
      x = mix(camera.x, goal.x);
      y = mix(camera.y, goal.y);
      scale = mix(camera.scale, goal.scale);
      repaint();
      project();
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    tick(begin);
  }
  let repaint: () => void, drag: string | null | undefined;
  function zoom(k: number, cx = vector('plot').clientWidth / 2, cy = vector('plot').clientHeight / 2) {
    cancelAnimationFrame(frame);
    const next = Math.max(0.025, Math.min(5, scale * k));
    x = cx + ((x - cx) * next) / scale;
    y = cy + ((y - cy) * next) / scale;
    scale = next;
    project();
  }
  get('plus', 'button').onclick = () => zoom(1.4);
  get('minus', 'button').onclick = () => zoom(1 / 1.4);
  get('fit', 'button').onclick = () => {
    cancelAnimationFrame(frame);
    fit();
  };
  const plot = vector('plot'),
    touches = new Map<number, PointerEvent>();
  let moved = false;
  plot.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const rect = plot.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.16 : 1 / 1.16, e.clientX - rect.left, e.clientY - rect.top);
    },
    { passive: false },
  );
  plot.onpointerdown = (e) => {
    if (!touches.size) {
      moved = false;
      drag = e.target instanceof Element ? e.target.closest<SVGElement>('[data-id]')?.dataset.id : null;
    } else drag = null;
    touches.set(e.pointerId, e);
  };
  plot.onpointermove = (e) => {
    const prev = touches.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.clientX,
      dy = e.clientY - prev.clientY;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    cancelAnimationFrame(frame);
    plot.setPointerCapture(e.pointerId);
    if (touches.size === 2) {
      const other = [...touches.values()].find((t) => t.pointerId !== e.pointerId)!;
      const distance = (t: PointerEvent) => Math.hypot(t.clientX - other.clientX, t.clientY - other.clientY);
      const rect = plot.getBoundingClientRect();
      zoom(distance(e) / (distance(prev) || 1), other.clientX - rect.left, other.clientY - rect.top);
    } else if (drag) {
      const p = points.get(drag)!;
      p.x += dx / scale;
      p.y += dy / scale;
      repaint();
    } else {
      x += dx;
      y += dy;
      project();
    }
    touches.set(e.pointerId, e);
  };
  plot.onpointerup = plot.onpointercancel = (e) => touches.delete(e.pointerId);
  plot.addEventListener(
    'click',
    (e) => {
      if (moved) e.stopPropagation();
    },
    true,
  );
  new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    fit();
  }).observe(plot);
  window.addEventListener('popstate', load);
  load();
  onDayChange(render);
})();

analytics(live ? 'stages' : 'network');
if (import.meta.env.MODE === 'test')
  Object.assign(window, { creditTypes, creditLabel, crossingPairs, bands, musicianArchive, buildArchive });
