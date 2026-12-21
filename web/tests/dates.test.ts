import { expect, test } from 'vitest';
import { addMonths, upcoming } from '../src/dates';
import type { Row } from '../src/data';

test('the anniversary follows calendar months, including leap and short months', () => {
  expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
  expect(addMonths('2027-03-01', 12)).toBe('2028-03-01');
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
});

test('keep today, tomorrow and festivals through the final day without modifying the archive', () => {
  const gig = (date: string, end = ''): Row => [
    date,
    end,
    'Band',
    'Town',
    'Country',
    'Venue',
    '',
    '',
    'https://example.org',
    '',
  ];
  const yesterday = gig('2026-12-20');
  const today = gig('2026-12-21');
  const tomorrow = gig('2026-12-22');
  const festival = gig('2026-12-19', '2026-12-21');
  const archive = [yesterday, today, tomorrow, festival];
  expect(archive.filter((r) => upcoming(r, '2026-12-21'))).toEqual([today, tomorrow, festival]);
  expect(archive.filter((r) => upcoming(r, '2026-12-22'))).toEqual([tomorrow]);
  expect(archive[0][8]).toBe('https://example.org');
});
