import { expect, test } from 'vitest';
import { closest, contains, selection } from '../src/maps/sound/selection';
const acts = [0, 1, 2, 3, 4].map((x) => ({ x, y: 1, id: String(x) }));
const triangle = [
  { x: -1, y: 0 },
  { x: 4, y: 0 },
  { x: -1, y: 2 },
];
test('a freehand boundary includes edges and works in either direction', () => {
  for (const path of [triangle, triangle.toReversed()]) {
    expect(acts.filter((a) => contains(path, a))).toEqual(acts.slice(0, 2));
    expect(contains(path, { x: 0, y: 0 })).toBe(true);
    expect(contains(path, { x: 4, y: 0 })).toBe(true);
  }
});
test('manual choices survive a new loop, origin changes and undo', () => {
  let limit = 4;
  const picks = selection(acts, (a) => a.x < limit);
  picks.draw(triangle);
  picks.toggle('4');
  picks.toggle('0');
  picks.draw(triangle.map((p) => ({ ...p, x: p.x + 1 })));
  expect([...picks.ids()]).toEqual(['1', '2', '4']);
  limit = 2;
  expect([...picks.ids()]).toEqual(['1', '4']);
  picks.clear();
  expect(picks.ids().size).toBe(0);
  picks.undo();
  picks.undo();
  expect([...picks.ids()]).toEqual(['1', '4']);
  picks.undo();
  expect([...picks.ids()]).toEqual(['0', '1', '4']);
});
test('closest sounds include only eligible neighbours and overlap counts once', () => {
  const allowed = acts.filter((a) => a.x !== 1);
  const neighbours = closest(acts[0], allowed);
  expect(neighbours).toEqual(acts.slice(2));
  const picks = selection(acts, (a) => allowed.includes(a));
  picks.draw(triangle);
  picks.add([acts[0], ...neighbours]);
  expect([...picks.ids()]).toEqual(['0', '2', '3', '4']);
});
