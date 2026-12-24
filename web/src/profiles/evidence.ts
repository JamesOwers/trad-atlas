import { addActPhoto, addMemberPhoto } from './portrait';
import { bands, musicianArchive } from '../data';
import { get, element } from '../dom';
import { buildArchive, creditTypes, creditLabel } from './archive';
// About page only. All links come from the reviewed catalogue.
(() => {
  const { people, acts, coverage, sources, facts } = buildArchive(musicianArchive, bands);
  const picker = get('credit-picker', 'select');
  const output = element('credit-evidence');
  const note = element('credit-coverage');
  const display = creditLabel;
  function node<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
    const e = document.createElement(tag);
    e.textContent = text;
    return e;
  }
  function cite(parent: HTMLElement, ids: string[]) {
    const refs = node('div', '');
    refs.className = 'credit-refs';
    for (const key of ids) {
      const { url, checked, indexed } = sources[key];
      const a = node('a', new URL(url).hostname.replace(/^www\./, '') + ' ↗');
      a.href = url;
      refs.append(a, node('small', (indexed ? 'Indexed text · ' : 'Reviewed · ') + checked));
    }
    parent.append(refs);
  }
  const groups: [string, string[]][] = [
    ['On the maps', bands.map((b) => b.id)],
    ['Related acts', Object.keys(musicianArchive.relatedActs)],
  ];
  for (const [label, ids] of groups) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const id of ids.sort((a, b) => acts.get(a)!.localeCompare(acts.get(b)!, 'en'))) {
      group.append(new Option(acts.get(id), id));
    }
    picker.append(group);
  }
  function show() {
    const id = picker.value,
      seen = new Set();
    output.replaceChildren();
    addActPhoto(output, id, acts.get(id)!);
    note.textContent = coverage(id);
    for (const group of musicianArchive.credits.filter((g) => g.act === id)) {
      const block = node('section', '');
      const heading = creditTypes[group.type] + (group.at ? ' · ' + group.at : '');
      block.append(node('h4', heading), node('p', group.scope));
      if (group.start || group.end)
        block.append(
          node('small', 'Joined ' + (group.start || 'date unknown') + ' · End ' + (group.end || 'unknown')),
        );
      const list = node('ul', '');
      for (const p of group.players) {
        seen.add(p.person);
        const row = node('li', '');
        const person = node('a', people[p.person]);
        person.href = 'network.html#' + p.person;
        addMemberPhoto(row, p.person, people[p.person]);
        row.append(person);
        const parts = [...p.instruments, ...p.roles].map(display);
        if (parts.length) row.append(' · ' + parts.join(', '));
        list.append(row);
      }
      block.append(list);
      cite(block, group.sources);
      output.append(block);
    }
    const bio = facts.filter((f) => seen.has(f.person));
    if (bio.length) {
      const details = node('details', '');
      details.append(node('summary', 'Biographical sources and other names'));
      for (const fact of bio) {
        const item = node('p', people[fact.person] + ' · ' + display(fact.field) + ' · ' + fact.value);
        details.append(item);
        cite(details, fact.sources);
      }
      output.append(details);
    }
  }
  element('credit-summary').textContent =
    Object.keys(people).length + ' musicians · ' + Object.keys(sources).length + ' sources';
  const requested = new URLSearchParams(location.search).get('act') || '';
  picker.value = acts.has(requested) ? requested : bands[0].id;
  const index = get('credit-index', 'details');
  if (acts.has(requested)) index.open = true;
  picker.onchange = show;
  index.ontoggle = () => {
    if (index.open && !output.childElementCount) show();
  };
  if (index.open) show();
})();
