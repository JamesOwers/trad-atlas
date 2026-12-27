import { bands, roots, towns, regions, Row } from './data';
import { node, element } from './dom';

export const params = new URLSearchParams(location.search);
const allowed = new Set(
  regions
    .map((_, i) => i)
    .filter((i) => !params.has('regions') || params.get('regions')!.includes(String(i))),
);
export const included = (name: string) => roots[name]?.[0].some((n) => allowed.has(n));
export const originPoints = (name: string) =>
  (roots[name]?.[1] || []).map((p) => (typeof p === 'string' ? towns[p] : p));
export const allRegions = () => allowed.size === regions.length;
const regionParam = () => (allowed.size === regions.length ? null : [...allowed].sort().join(''));
export function address(q: URLSearchParams) {
  const r = regionParam();
  if (r === null) q.delete('regions');
  else q.set('regions', r);
  return q.size ? '?' + q : '';
}
export function originControls(changed: () => void, catalogue = bands) {
  const box = element('origins');
  const all = node('button', 'Select all');
  all.onclick = () => {
    regions.forEach((_, i) => allowed.add(i));
    refresh();
  };
  const checks = regions.map((region, i) => {
    const label = node('label'),
      input = node('input');
    input.type = 'checkbox';
    input.onchange = () => {
      input.checked ? allowed.add(i) : allowed.delete(i);
      refresh();
    };
    label.append(
      input,
      region,
      node('span', String(catalogue.filter((b) => roots[b.name][0].includes(i)).length)),
    );
    box.append(label);
    return input;
  });
  box.append(all);
  function reflect() {
    checks.forEach((c, i) => (c.checked = allowed.has(i)));
    all.disabled = allowed.size === regions.length;
    element('regionStatus').textContent = all.disabled
      ? 'All regions'
      : allowed.size === 1
        ? regions[[...allowed][0]]
        : allowed.size + ' of ' + regions.length + ' regions';
  }
  function refresh() {
    reflect();
    changed();
  }
  reflect();
}
export function addDays(day: string, n: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function zoneFor(city: string, country: string) {
  const zone = {
    Scotland: 'Europe/London',
    England: 'Europe/London',
    'Northern Ireland': 'Europe/London',
    Ireland: 'Europe/Dublin',
    Germany: 'Europe/Berlin',
    Switzerland: 'Europe/Zurich',
    Belgium: 'Europe/Brussels',
    France: 'Europe/Paris',
    Japan: 'Asia/Tokyo',
  }[country];
  if (zone) return zone;
  const state = city.split(', ').pop() || '';
  if (country === 'Australia')
    return {
      QLD: 'Australia/Brisbane',
      WA: 'Australia/Perth',
      SA: 'Australia/Adelaide',
      VIC: 'Australia/Melbourne',
      NSW: 'Australia/Sydney',
      ACT: 'Australia/Sydney',
    }[state];
  if (country === 'USA' && ['MT', 'WY'].includes(state)) return 'America/Denver';
  if (country === 'USA')
    return (
      { AK: 'America/Anchorage', HI: 'Pacific/Honolulu' }[state] ||
      (['OR', 'CA', 'WA'].includes(state)
        ? 'America/Los_Angeles'
        : ['IL', 'KS', 'IA', 'MN', 'MO', 'WI'].includes(state)
          ? 'America/Chicago'
          : 'America/New_York')
    );
}
function calendarData(r: Row) {
  const [day, end, names, city, country, venue, fest, note, url, second] = r;
  const title = [fest, names].filter(Boolean).join(' · ');
  const place = [venue, city, country].filter(Boolean).join(', ');
  const compact = (s: string) => s.replaceAll('-', '');
  const match = note.match(/^(\d{1,2}):(\d\d)(?:\s*[-–]\s*(\d{1,2}):(\d\d))?/);
  const zone = zoneFor(city, country);
  let start = compact(day),
    finish = compact(addDays(end || day, 1)),
    hint = 'All-day reminder';
  if (match && zone && !end) {
    const minutes = Number(match[1]) * 60 + Number(match[2]);
    let until = match[3] ? Number(match[3]) * 60 + Number(match[4]) : minutes + 120;
    if (until <= minutes) until += 1440;
    const stamp = (n: number) =>
      compact(addDays(day, Math.floor(n / 1440))) +
      'T' +
      String(Math.floor(n / 60) % 24).padStart(2, '0') +
      String(n % 60).padStart(2, '0') +
      '00';
    start = stamp(minutes);
    finish = stamp(until);
    hint = match[3] ? 'Listed times' : 'Estimated end · 2 hour reminder';
  }
  const details = [note, hint, url, second].filter(Boolean).join('\n');
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: start + '/' + finish,
    location: place,
    details,
  });
  if (start.includes('T')) q.set('ctz', zone!);
  const esc = (s: string) => s.replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const key = Array.from([names, day, venue, url].join('|')).reduce(
    (k, c) => (k * 31 + c.codePointAt(0)!) >>> 0,
    0,
  );
  const spec = start.includes('T') ? ';TZID=' + zone : ';VALUE=DATE';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Trad Atlas//Events//EN',
    'BEGIN:VEVENT',
    'UID:' + key + '@jamesowers.github.io',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    'DTSTART' + spec + ':' + start,
    'DTEND' + spec + ':' + finish,
    'SUMMARY:' + esc(title),
    'LOCATION:' + esc(place),
    'DESCRIPTION:' + esc(details),
    'URL:' + url,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  const ics = lines
    .map((line) => {
      let result = '',
        width = 0;
      for (const c of line) {
        const n = new TextEncoder().encode(c).length;
        if (width + n > 74) {
          result += '\r\n ';
          width = 1;
        }
        result += c;
        width += n;
      }
      return result;
    })
    .join('\r\n');
  return { hint, google: 'https://calendar.google.com/calendar/render?' + q, ics };
}
export function calendars(r: Row) {
  const wrap = node('div'),
    g = node('a', 'Add to Google Calendar ↗'),
    ics = node('a', '.ics');
  const data = calendarData(r);
  wrap.className = 'cal';
  g.href = data.google;
  g.target = '_blank';
  g.rel = 'noopener noreferrer';
  ics.download = 'trad-atlas-' + r[0] + '.ics';
  ics.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(data.ics);
  wrap.append(g, ics, node('small', data.hint));
  return wrap;
}
