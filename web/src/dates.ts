import type { Row } from './data';

const localDate = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' });
export const today = () => localDate.format(new Date());

// Clamp at the target month's last day, including 29 February on a one-year search.
export function addMonths(start: string, months: number) {
  const d = new Date(start + 'T12:00Z');
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months, 1);
  const month = d.getUTCMonth();
  d.setUTCDate(day);
  if (d.getUTCMonth() !== month) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

export function upcoming(row: Row, start: string) {
  return (row[1] || row[0]) >= start;
}

export function onDayChange(refresh: () => void) {
  let day = today();
  let timer: number;
  function check() {
    clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = window.setTimeout(check, midnight.getTime() - now.getTime() + 50);
    const next = today();
    if (day !== next) {
      day = next;
      refresh();
    }
  }
  check();
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
  window.addEventListener('focus', check);
}
