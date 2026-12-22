import { data } from './generated/data.ts';
import type { Bill } from './generated/catalogue';
import { today } from './dates.ts';

export function performers(b: Bill) {
  return Object.values(b.sets).filter((p) => p.status !== 'cancelled' && p.status !== 'unconfirmed');
}

// Use the same resolved bills as the graph. A solo bill counts even without an edge.
export function pastCounts(day: string, bills: Bill[] = data.live.bills) {
  const counts = new Map<string, number>();
  for (const bill of bills) {
    if (bill.end >= day) continue;
    for (const id of new Set(performers(bill).map((p) => p.act))) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}
let lastDay = '',
  counts = new Map<string, number>();
export function activity(id: string) {
  const day = today();
  if (lastDay !== day) {
    counts = pastCounts(day);
    lastDay = day;
  }
  const count = counts.get(id) ?? 0;
  return {
    count,
    opacity: count >= 40 ? 1 : count >= 10 ? 0.65 : 0.35,
    label: count
      ? count + ' past ' + (count === 1 ? 'bill' : 'bills') + ' in the archive'
      : 'No past bills recorded',
  };
}
