import { expect, it } from 'vitest';
import { stageGraph, decay } from '../src/stages';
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
  expect(stageGraph({ festivals: true }, day).adj.get('fynefest')?.size).toBe(1);
  expect(graph.path('8564714-talisk', 'tom-campbell-trio')).toHaveLength(2);
});
