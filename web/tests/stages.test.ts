import { expect, it } from 'vitest';
import { activity, pastCounts } from '../src/activity';
import { bills, stageGraph, decay } from '../src/stages';
const day = '2026-12-21';
it('halves each four years', () => {
  expect(decay('2022-12-21', day)).toBeCloseTo(0.5);
  expect(decay('2018-12-21', day)).toBeCloseTo(0.25);
});
it('shares symmetric evidence, excludes future shows and respects thresholds', () => {
  const graph = stageGraph({}, day);
  expect(graph.edges.length).toBeGreaterThan(10);
  for (const e of graph.edges) {
    expect(graph.adj.get(e.b)?.get(e.a)).toBe(e);
    const items = e.history!.items;
    expect(new Set(items.map((i) => i.bill.id)).size).toBe(items.length);
    expect(items.every((i) => i.bill.end < day)).toBe(true);
  }
  expect(stageGraph({ min: 100 }, day).edges).toHaveLength(0);
  expect(stageGraph({ festivals: true }, day).adj.get('fynefest')?.size).toBe(3);
  expect(graph.path('8564714-talisk', 'tom-campbell-trio')).toHaveLength(2);
});

it('counts one completed edition per act including repeat sets and solo appearances', () => {
  const c = pastCounts(day);
  for (const e of stageGraph({}, day).edges) {
    for (const id of [e.a, e.b]) expect(c.get(id)).toBeGreaterThanOrEqual(e.history!.items.length);
  }
  const b = bills.find((x) => x.id === 'tiree-2022')!;
  expect(pastCounts(b.end, [b]).size).toBe(0);
  expect(pastCounts(day, [b]).get('8836504-trail-west')).toBe(1);
  expect(c.get('copper-dogs')).toBe(3);
  expect(c.get('related-de-danann')).toBe(16);
  expect(c.get('mal-harp')).toBe(4);
  expect(c.get('brian-finnegan')).toBe(7);
  expect(c.get('face-the-west')).toBe(6);
  expect(c.get('related-rant')).toBe(22);
  expect(stageGraph({ festivals: true }, day).adj.get('ceol-cholasa')?.size).toBe(5);
  expect(activity('related-rant').opacity).toBe(0.65);
  expect(stageGraph({ festivals: true }, day).adj.get('knockengorroch')?.size).toBe(3);
  expect(
    pastCounts(day, [
      { ...b, sets: { one: { act: 'x', status: 'cancelled' }, two: { act: 'y', status: 'unconfirmed' } } },
    ]).size,
  ).toBe(0);
});
