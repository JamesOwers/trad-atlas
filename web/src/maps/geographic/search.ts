import { element, get, node } from '../../dom';
import { fold } from '../../shows';
import type { Row } from '../../data';

export const venueKey = (row: Row) => [row[5], row[3], row[4]].join('|');
export const venueLabel = (key: string) => key.split('|').filter(Boolean).join(' · ');

type Match = {
  kind: 'Act' | 'Festival' | 'Venue';
  name: string;
  detail: string;
  choose: () => void;
};

// Search only public catalogue data. The separate town form owns geocoding.
export function setupSearch() {
  const input = get('lookup', 'input');
  const results = element('lookupResults');
  const status = element('lookupStatus');
  const area = element('lookupArea');
  let items: Match[] = [];
  function dismiss() {
    results.replaceChildren();
    status.textContent = '';
    input.value = '';
  }
  function suggest() {
    results.replaceChildren();
    status.textContent = '';
    if (!input.value.trim()) return;
    const query = fold(input.value);
    const score = (item: Match) => {
      const name = fold(item.name);
      if (name === query) return 0;
      if (name.startsWith(query)) return 1;
      return name.includes(query) ? 2 : 3;
    };
    const found = query
      ? items
          .filter((item) => fold(item.name + ' ' + item.detail).includes(query))
          .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, 'en'))
      : [];
    status.textContent = found.length
      ? found.length + ' ' + (found.length === 1 ? 'match' : 'matches')
      : 'No matches. Try another name or widen the filters.';
    for (const item of found) {
      const button = node('button');
      button.type = 'button';
      button.append(node('small', item.kind), node('strong', item.name));
      if (item.detail) button.append(node('span', item.detail));
      button.onclick = () => {
        dismiss();
        item.choose();
        get('close', 'button').focus({ preventScroll: true });
      };
      results.append(button);
    }
    results.scrollTop = 0;
  }
  input.oninput = suggest;
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) {
      e.preventDefault();
      e.stopPropagation();
      dismiss();
      input.focus();
      return;
    }
    if (e.isComposing) return;
    const buttons = [...results.querySelectorAll('button')];
    if (!buttons.length) return;
    if (e.key === 'Enter' && e.target === input) {
      e.preventDefault();
      buttons[0].click();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const options = [input, ...buttons];
      const index = options.findIndex((el) => el === e.target);
      options[(index + options.length + (e.key === 'ArrowDown' ? 1 : -1)) % options.length].focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target instanceof Node && !area.contains(e.target)) dismiss();
  });
  return (entries: Match[]) => {
    items = entries;
    if (input.value) suggest();
  };
}
