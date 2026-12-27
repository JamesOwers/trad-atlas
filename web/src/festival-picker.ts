import { label } from './recommend';
import { catalogue, isFestival } from './navigation';
import { node } from './dom';
import { setupSuggestions } from './suggestions';

export function picker(host: HTMLElement, picks: Set<string>, refresh: () => void) {
  const input = node('input'),
    results = node('div'),
    selected = node('div'),
    clear = node('button', 'Clear all');
  input.type = 'search';
  input.placeholder = 'Search acts and festivals';
  input.setAttribute('aria-label', 'Search acts and festivals');
  input.autocomplete = 'off';
  results.className = 'festival-options';
  selected.className = 'festival-picks row';
  const area = node('div'),
    status = node('small');
  status.setAttribute('role', 'status');
  results.id = host.id + '-options';
  input.setAttribute('aria-controls', results.id);
  area.append(input, status, results);
  host.append(area, selected);
  const update = setupSuggestions(input, () => input.focus({ preventScroll: true }), undefined, {
    area,
    status,
    results,
  });
  function changed() {
    input.value = '';
    results.replaceChildren();
    draw();
    refresh();
    input.focus({ preventScroll: true });
  }
  clear.onclick = () => {
    picks.clear();
    changed();
  };
  function draw() {
    status.textContent = '';
    update(
      [...catalogue]
        .filter(([id]) => !picks.has(id))
        .map(([id, name]) => ({
          kind: isFestival(id) ? ('Festival' as const) : ('Act' as const),
          name,
          choose: () => {
            picks.add(id);
            changed();
          },
        })),
    );
    selected.replaceChildren();
    for (const id of picks) {
      const remove = node('button', label(id) + ' ×');
      remove.setAttribute('aria-label', 'Remove ' + label(id));
      remove.onclick = () => {
        picks.delete(id);
        changed();
      };
      selected.append(remove);
    }
    if (picks.size) selected.append(clear);
  }
  draw();
}
