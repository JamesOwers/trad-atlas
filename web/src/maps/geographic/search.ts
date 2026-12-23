import { get } from '../../dom';
import { setupSuggestions } from '../../suggestions';
import type { Row } from '../../data';

export const venueKey = (row: Row) => [row[5], row[3], row[4]].join('|');
export const venueLabel = (key: string) => key.split('|').filter(Boolean).join(' · ');

// Search only public catalogue data. The separate town form owns geocoding.
export function setupSearch() {
  return setupSuggestions(get('lookup', 'input'), () =>
    get('close', 'button').focus({ preventScroll: true }),
  );
}
