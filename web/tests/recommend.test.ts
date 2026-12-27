import { expect, it } from 'vitest';
import { favourites } from '../src/navigation';
import { recommend } from '../src/recommend';
import type { Bill } from '../src/generated/catalogue';
const day = '2026-12-23',
  talisk = '8564714-talisk',
  elephant = '5502348-elephant-sessions';
const picks = new Set([talisk, elephant, '3489411-niteworks']);
it('ranks by distinct favourites, using the resolved line-ups', () => {
  const { ranked, announced } = recommend(picks, day);
  expect(ranked[0].id).toBe('skye-live');
  expect(ranked[0].hits.size).toBe(3);
  expect(ranked[0].hits.get(talisk)?.map((b) => b.start.slice(0, 4))).toEqual(['2022', '2023', '2025']);
  expect(ranked[0].future).toEqual([elephant]);
  expect(announced.some((m) => m.id === 'heartland')).toBe(true);
});
it('uses only eligible acts and only completed editions of a favourite festival', () => {
  const selection = favourites(
    new URLSearchParams('favourites=related-vulfpeck,unknown,skye-live,skye-live'),
  );
  expect([...selection]).toEqual(['skye-live']);
  const result = recommend(selection, day);
  expect(result.acts).toContain(talisk);
  expect(result.ranked.some((m) => selection.has(m.id))).toBe(false);
  expect(recommend(new Set(['heartland']), day).acts).toEqual([]);
});
it('ignores repeat sets, duplicate bills, future bookings and withdrawals when ranking', () => {
  const bill: Bill = {
    id: 'old',
    festival: 'hebcelt',
    venue: 'Festival',
    start: '2022-01-01',
    end: '2022-01-02',
    checked: day,
    sources: ['https://example.org'],
    sets: {
      a: { act: talisk },
      b: { act: talisk },
      c: { act: elephant, status: 'cancelled' },
      d: { act: elephant, status: 'unconfirmed' },
    },
  };
  const recent = { ...bill, id: 'recent', festival: 'orkney', start: '2025-01-01', end: '2025-01-02' };
  const future = { ...bill, id: 'future', start: day, end: day, sets: { e: { act: elephant } } };
  const { ranked } = recommend(picks, day, [bill, bill, recent, future]);
  expect(ranked.map((m) => m.id)).toEqual(['orkney', 'hebcelt']);
  expect([...ranked[1].hits]).toEqual([[talisk, [bill]]]);
  expect(ranked[1].future).toEqual([elephant]);
  expect(recommend(new Set(['hebcelt']), day, [bill, future]).acts).toEqual([talisk]);
});
