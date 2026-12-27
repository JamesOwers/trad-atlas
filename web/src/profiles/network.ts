import { carry } from '../navigation';
import { addMemberPhoto, addPortrait } from './portrait';
import { excluded, profileUrl } from '../stages';
import { bands, roots, portraits, musicianArchive, Entry } from '../data';
import { node, get, element } from '../dom';
import { buildArchive, creditTypes, creditLabel } from './archive';

export function networkProfiles(select: (id: string) => void) {
  const { people, acts, byPerson, byAct, sources, facts } = buildArchive(musicianArchive, bands);
  const mapped = new Set(bands.map((b) => b.id));

  const find = get('find', 'input'),
    list = element('people');

  const link = (text: string, url: string) => {
    const a = node('a', text);
    a.href = carry(url);
    return a;
  };
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const unique = <T>(values: T[]) => [...new Set(values)];
  const instruments = (rows: Entry[]) => unique(rows.flatMap((r) => r.instruments).map(creditLabel));
  const date = (r: Entry) => r.at || r.start || r.end;
  const index = Object.entries(people)
    .map(([id, name]) => {
      const rows = byPerson.get(id)!;
      const aliases = facts.filter((f) => f.person === id && f.field === 'alias').map((f) => f.value);
      const groups = unique(rows.map((r) => acts.get(r.act)!));
      const skills = instruments(rows);
      const roles = unique(rows.flatMap((r) => r.roles).map(creditLabel));
      const words = fold(
        [name, ...aliases, ...groups, ...skills, ...roles, ...rows.map((r) => creditTypes[r.type])].join(' '),
      );
      return { id, name, aliases, groups, skills, roles, words };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  function search() {
    const words = fold(find.value).split(' ');
    const matches = index.filter((item) => words.every((w) => item.words.includes(w)));
    element('total').textContent = matches.length
      ? matches.length + ' of ' + index.length + ' musicians'
      : 'No matches. Try a shorter name or clear the search.';
    list.replaceChildren();
    for (const { id, name, aliases, groups, skills, roles } of matches) {
      const li = document.createElement('li'),
        a = link('', 'network.html#' + id);
      a.onclick = (e) => {
        if (!e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          select(id);
        }
      };
      a.append(node('strong', name));
      if (aliases.length) a.append(' · ' + aliases.join(', '));
      if (skills.length || roles.length) a.append(node('small', [...skills, ...roles].join(', ')));
      a.append(node('small', groups.join(' · ')));
      li.append(a);
      list.append(li);
    }
  }
  function cite(parent: HTMLElement, keys: string[]) {
    const refs = node('div', '');
    refs.className = 'refs';
    for (const key of keys) {
      const { url, indexed, checked } = sources[key];
      const a = link(new URL(url).hostname.replace(/^www\./, '') + ' ↗', url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const line = node('div', '');
      line.append(a, ' · ' + (indexed ? 'Indexed text' : 'Checked') + ' ' + checked);
      refs.append(line);
    }
    parent.append(refs);
  }
  function fill(parent: HTMLElement, id: string) {
    const person = byPerson.has(id);
    const photo = portraits.get(id);
    if (photo) addPortrait(parent, person ? people[id] : acts.get(id)!, photo, !person);
    function group(title: string) {
      const section = document.createElement('section');
      section.append(node('h4', title));
      parent.append(section);
      return section;
    }
    function timeline(title: string, rows: Entry[]) {
      if (!rows.length) return;
      const ol = document.createElement('ol');
      group(title).append(ol);
      for (const r of rows) {
        const li = document.createElement('li');
        const when = node(
          'div',
          [r.at, r.start && 'Joined ' + r.start, r.end && 'Left ' + r.end].filter(Boolean).join(' · '),
        );
        when.className = 'when';
        if (date(r)) li.append(when);
        const h = node('h3', ''),
          onMap = mapped.has(r.act);
        if (!person) {
          addMemberPhoto(h, r.person, people[r.person]);
          h.append(link(people[r.person], 'network.html#' + r.person));
        } else
          h.append(link(acts.get(r.act)!, onMap ? './#' + r.act : 'about.html?act=' + r.act + '#musicians'));
        if (!onMap) h.append(node('small', ' · Network only'));
        const parts = [...r.instruments, ...r.roles].map(creditLabel);
        li.append(
          h,
          node('p', creditTypes[r.type] + ' · ' + (parts.join(', ') || 'Role not specified')),
          node('small', r.scope),
        );
        cite(li, r.sources);
        ol.append(li);
      }
    }
    const rows = (person ? byPerson : byAct).get(id)!;
    if (!person && !mapped.has(id)) {
      parent.append(link('Credit sources', 'about.html?act=' + id + '#musicians'));
    } else if (!person) {
      const b = bands.find((b) => b.id === id)!;
      const home = roots[b.name];
      parent.append(
        node('p', b.s),
        link(home[2] + ' ↗', home[3]),
        ' · ',
        excluded.includes(id)
          ? link('Related act profile', profileUrl(id))
          : link('Sound map & gigs', './#' + id),
        ' · ',
        link('Geographic map', 'map.html?acts=' + id + '&fit=1'),
      );
      if (!excluded.includes(id)) parent.append(' · ', link('Shared stages', profileUrl(id)));
      if (b.music) parent.append(' · ', link('Recording & notes ↗', b.music));
    }
    const dated = rows.filter(date).sort((a, b) => date(a)!.localeCompare(date(b)!));
    timeline('Dated credits', dated);
    timeline(
      'Undated credits',
      rows.filter((r) => !date(r)),
    );
    const bio = facts.filter((f) => f.person === id);
    if (bio.length) {
      const section = group('Background & other names');
      for (const f of bio) {
        const div = node('div', '');
        div.className = 'fact';
        div.append(node('strong', creditLabel(f.field)), ' · ' + f.value);
        cite(div, f.sources);
        section.append(div);
      }
    }
  }
  find.oninput = search;
  get('clear', 'button').onclick = () => {
    find.value = '';
    search();
    find.focus();
  };
  return { fill, search };
}
