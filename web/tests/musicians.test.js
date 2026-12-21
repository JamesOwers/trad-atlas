import { test } from 'vitest';
import assert from 'node:assert/strict';
import { bands, inactiveActs, musicianArchive as data } from '../src/data';
import { buildArchive, creditTypes } from '../src/profiles/archive';
import { networkGraph, familyOf, neighbourhood } from '../src/maps/network/graph';
import { improveLayout, crossingPairs } from '../src/maps/network/crossing';
test('archive evidence, graph projections, branch visibility and crossing reduction', () => {
  const roles = [
    'production',
    'remix',
    'composition',
    'songwriting',
    'step-dance',
    'mixing',
    'arrangement',
    'sound-design',
    'mastering',
    'dj',
  ];
  const fields = [
    'origin',
    'education',
    'tradition',
    'birthplace',
    'alias',
    'musicbrainz',
    'wikidata',
    'spotify',
  ];
  function validDate(value) {
    if (value === null) return;
    assert.match(value, /^\d{4}(-\d{2}(-\d{2})?)?$/);
    const full = value + '2000-01-01'.slice(value.length);
    assert.equal(new Date(full + 'T00:00:00Z').toISOString().slice(0, 10), full);
  }
  function validate(d) {
    const ids = [...bands.map((b) => b.id), ...Object.keys(d.relatedActs), ...Object.keys(d.people)];
    assert.equal(new Set(ids).size, ids.length, 'Conflicting IDs');
    for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const [id, name] of Object.entries(d.people)) {
      assert(id.startsWith('m-') && name.trim());
    }
    const acts = new Set([...bands.map((b) => b.id), ...Object.keys(d.relatedActs)]);
    const cited = new Set();
    function evidence(keys) {
      assert(keys?.length, 'Evidence required');
      for (const key of keys) {
        const source = d.sources[key];
        assert(source?.checked, 'Unknown or undated source ' + key);
        validDate(source.checked);
        assert.equal(new URL(source.url).protocol, 'https:');
        cited.add(key);
      }
    }
    const unique = new Set();
    for (const g of d.credits) {
      assert(acts.has(g.act), g.act);
      assert(Object.hasOwn(creditTypes, g.type));
      assert(g.scope.trim() && g.players.length);
      evidence(g.sources);
      for (const v of [g.start, g.end, g.at]) validDate(v);
      if (g.start && g.end) {
        const n = Math.min(g.start.length, g.end.length);
        assert(g.start.slice(0, n) <= g.end.slice(0, n));
      }
      if (['member', 'solo'].includes(g.type)) {
        assert(!g.end && !inactiveActs.has(bands.find((b) => b.id === g.act)?.name));
      }
      for (const p of g.players) {
        assert(Object.hasOwn(d.people, p.person), p.person);
        const key = [g.act, p.person, g.type, g.start, g.end, g.at, g.scope].join('|');
        assert(!unique.has(key), key);
        unique.add(key);
        for (const i of p.instruments) assert(d.instruments.includes(i), i);
        for (const role of p.roles) assert(roles.includes(role), role);
      }
    }
    const external = new Set();
    for (const f of d.facts) {
      assert(Object.hasOwn(d.people, f.person) && fields.includes(f.field) && f.value.trim());
      evidence(f.sources);
      if (['musicbrainz', 'spotify', 'wikidata'].includes(f.field)) {
        assert(!external.has(f.field + f.value));
        external.add(f.field + f.value);
      }
    }
    assert.equal(cited.size, Object.keys(d.sources).length);
  }
  validate(data);
  const a = buildArchive(data, bands);
  // The Oban band shares a name with a whisky industry group. Keep their credits separate.
  assert.deepEqual(
    [...a.acts.keys()].filter((id) => !a.byAct.get(id).length),
    ['copper-dogs'],
  );
  for (const [id, rows] of a.byPerson) assert(rows.length, id);
  const rows = (id) => a.byPerson.get('m-' + id);
  const brown = rows('adam-brown');
  assert.deepEqual(
    brown.map((r) => [a.acts.get(r.act), r.instruments]),
    [
      ['RURA', ['guitar']],
      ['Ímar', ['bodhran']],
    ],
  );
  assert.deepEqual(
    rows('bill-whelan').map((r) => [r.start, r.end, r.at]),
    [
      ['1980', '1981', null],
      [null, null, '1983-04-16'],
    ],
  );
  assert.equal(rows('bill-whelan')[1].type, 'historical');
  assert.equal(rows('joseph-mccluskey')[0].type, 'guest');
  assert.equal(rows('joseph-mccluskey')[0].scope, 'Mogaisean · lead vocal');
  assert(rows('beth-malcolm').some((r) => r.type === 'solo' && r.act !== r.person));
  assert(rows('beth-malcolm').some((r) => r.roles.includes('arrangement')));
  assert(rows('theo-katzman').some((r) => r.type === 'touring'));
  const fixture = structuredClone(data);
  fixture.people['m-adam-brown-2'] = 'Adam Brown';
  fixture.credits[0].players.push({ person: 'm-adam-brown-2', instruments: [], roles: [] });
  validate(fixture);
  const b = buildArchive(fixture, [...bands, { id: 'pending', name: 'Test' }]);
  assert.equal(b.byPerson.get('m-adam-brown-2').length, 1);
  assert.equal(b.byPerson.get('m-adam-brown').length, 2);
  assert.equal(b.coverage('pending'), 'Awaiting research');
  for (const patch of [
    { sources: [] },
    { sources: ['missing'] },
    { act: 'unknown' },
    { start: '2024-02-31' },
    { end: '2001', start: '2002' },
  ]) {
    const copy = structuredClone(data);
    Object.assign(copy.credits[0], patch);
    assert.throws(() => validate(copy));
  }
  console.log(a.byPerson.size, 'people,', a.acts.size, 'acts,', Object.keys(data.sources).length, 'sources');

  for (const i of data.instruments) assert(familyOf(i));
  const all = bands.flatMap((b) => a.byAct.get(b.id));
  const graph = networkGraph(all, false);
  assert.equal(graph.path('related-barrule', '9115129-imar').length, 3);
  assert.deepEqual(graph.path('related-barrule', 'missing'), []);
  const shared = networkGraph([...all, ...all], true);
  const pair = shared.adj.get('related-vulfpeck').get('related-fearless-flyers');
  assert.equal(pair.people.size, 2);
  assert(pair.people.has('m-blake-mills') && pair.people.has('m-joe-dart'));
  const deDannan = shared.adj.get('planxty').get('related-de-danann').people;
  assert.equal(deDannan.size, 3);
  assert(deDannan.get('m-donal-lunny').some((r) => r.roles.includes('production')));
  const members = networkGraph(
    all.filter((r) => ['member', 'historical', 'former', 'snapshot', 'solo'].includes(r.type)),
    true,
  );
  assert.equal(members.adj.get('planxty').get('related-de-danann').people.size, 2);

  const diamond = networkGraph(
    ['ax', 'ay', 'bx', 'by', 'bz'].map(([act, person]) => ({ act, person })),
    false,
  );
  function visible(expanded) {
    return neighbourhood(diamond, 'a', new Set(expanded)).ids.sort().join('');
  }
  assert.equal(visible(''), 'a');
  assert.equal(visible('a'), 'axy');
  assert.equal(visible('axb'), 'abxyz');
  assert.equal(visible('ayb'), 'abxyz');
  assert.equal(visible('ab'), 'axy');
  assert.equal(neighbourhood(diamond, 'a', new Set('ax')).edges.length, 4);

  // A bow tie with a fixed starting point, plus a contact at a common vertex.

  const tangled = new Map([
    ['a', { x: 0, y: 0 }],
    ['b', { x: 200, y: 200 }],
    ['c', { x: 0, y: 200 }],
    ['d', { x: 200, y: 0 }],
  ]);
  const links = [
    { a: 'a', b: 'b' },
    { a: 'b', b: 'c' },
    { a: 'c', b: 'd' },
  ];
  const sizes = new Map([...tangled.keys()].map((id) => [id, { x: -40, y: -30, width: 80, height: 60 }]));
  const fixed = improveLayout(tangled, links, 'a', sizes);
  assert.equal(fixed.before, 1);
  assert.equal(fixed.after, 0);
  assert.deepEqual(fixed.points.get('a'), tangled.get('a'));
  assert.deepEqual(improveLayout(fixed.points, links, 'a', sizes).points, fixed.points);
  assert.equal(crossingPairs(tangled, links).length, 1);
});
