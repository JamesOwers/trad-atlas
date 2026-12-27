import { carry } from '../navigation';
import { addMemberPhoto } from './portrait';
import { bands, musicianArchive, inactiveActs, Band } from '../data';
import { Credit } from '../generated/catalogue';
import { node, get, element, vector } from '../dom';
import { buildArchive, creditTypes, creditLabel } from './archive';
// A credit belongs to a source and a role. Only join people by archive ID.
export function createMemberPanel(restore: () => void) {
  const { people, acts, byAct, byPerson, sources, coverage } = buildArchive(musicianArchive, bands);
  const mapped = new Set(bands.map((b) => b.id));
  const panel = get('members', 'details'),
    body = element('member-list');
  const categories: [string, string[]][] = [
    ['Published line-up', ['member', 'solo', 'snapshot']],
    ['Former members & history', ['former', 'historical']],
    ['Touring & live appearances', ['touring', 'live']],
    ['Guests & recordings', ['guest', 'recording']],
  ];
  function connections(person: string, id: string) {
    const others = new Map<string, Set<string>>();
    for (const r of byPerson.get(person)!) {
      if (r.act === id) continue;
      if (!others.has(r.act)) others.set(r.act, new Set());
      others.get(r.act)!.add(creditTypes[r.type]);
    }
    const cell = node('div');
    cell.className = 'connections';
    for (const [act, types] of others) {
      const link = node('a', acts.get(act));
      if (mapped.has(act)) {
        link.href = '#' + act;
        link.dataset.act = act;
      } else {
        link.href = 'about.html?act=' + act + '#musicians';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      const entry = node('div');
      const note = [...types].join(', ') + (mapped.has(act) ? '' : ' · Archive only ↗');
      entry.append(link, node('small', note));
      cell.append(entry);
    }
    return cell;
  }
  function groupBlock(group: Credit) {
    const block = node('section');
    const dates = [];
    if (group.at) dates.push(group.at);
    if (group.start) dates.push('Joined ' + group.start);
    if (group.end) dates.push('Left ' + group.end);
    block.append(node('h4', [creditTypes[group.type], ...dates].join(' · ')), node('p', group.scope));
    const list = node('ul');
    for (const player of group.players) {
      const row = node('li'),
        name = node('a', people[player.person]);
      name.className = 'person-link';
      name.href = carry('network.html#' + player.person);
      const parts = [...player.instruments, ...player.roles].map(creditLabel);
      const identity = node('span');
      addMemberPhoto(identity, player.person, people[player.person]);
      identity.append(name);
      row.append(
        identity,
        node('span', parts.join(', ') || 'Role not specified'),
        connections(player.person, group.act),
      );
      list.append(row);
    }
    const refs = node('div');
    refs.className = 'credit-links';
    for (const key of group.sources) {
      const { url, indexed, checked } = sources[key];
      const a = node('a', new URL(url).hostname.replace(/^www\./, '') + ' ↗');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const ref = node('small');
      ref.append(a, (indexed ? ' · Indexed text · ' : ' · Checked ') + checked);
      refs.append(ref);
    }
    block.append(list, refs);
    return block;
  }
  function show(b: Band) {
    const rows = byAct.get(b.id)!;
    const count = new Set(rows.map((r) => r.person)).size;
    const inactive = inactiveActs.has(b.name);
    panel.open = false;
    body.replaceChildren();
    element('member-count').textContent = count ? count + ' credited' : 'Awaiting research';
    element('members-title').textContent = b.name;
    const status = inactive && count ? 'Inactive · partial historical credits' : coverage(b.id);
    body.append(node('p', status));
    if (!count) return;
    body.append(
      node(
        'small',
        'Line-up histories are partial. Dates refer to the credited event, recording or membership date when known. Other acts are linked with their credited roles.',
      ),
    );
    const evidence = node('a', 'Full musician evidence & biographies ↗');
    evidence.href = 'about.html?act=' + b.id + '#musicians';
    evidence.target = '_blank';
    evidence.rel = 'noopener noreferrer';
    evidence.className = 'full-evidence';
    body.append(evidence);
    let first = true;
    for (const [label, types] of categories) {
      const groups = musicianArchive.credits.filter((g) => g.act === b.id && types.includes(g.type));
      if (!groups.length) continue;
      const box = first ? body : node('details');
      if (!first) box.append(node('summary', label));
      for (const group of groups) box.append(groupBlock(group));
      if (!first) body.append(box);
      first = false;
    }
    const back = node('button', 'Back to sound map ↑');
    back.onclick = () => {
      panel.open = false;
      get('artist', 'select').focus();
      vector('field').scrollIntoView();
    };
    body.append(back);
  }
  // Save the precise link, even if the same musician has several credits.
  const links = () => [...body.querySelectorAll<HTMLAnchorElement>('a[data-act]')];
  body.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const person = e.target.closest<HTMLElement>('.person-link');
    if (person && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      history.replaceState(
        { fromPerson: [...body.querySelectorAll<HTMLElement>('.person-link')].indexOf(person) },
        '',
      );
      return;
    }
    const a = e.target.closest<HTMLAnchorElement>('a[data-act]');
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.atlasMetrics?.act(a.dataset.act!, 'musician');
    history.replaceState({ ...history.state, fromCredit: links().indexOf(a) }, '');
    history.pushState({ viaCredit: true }, '', a.href);
    restore();
  });
  function resume() {
    const link =
      body.querySelectorAll<HTMLElement>('.person-link')[history.state?.fromPerson] ||
      links()[history.state?.fromCredit];
    if (link) {
      panel.open = true;
      link.closest('details')!.open = true;
      link.focus({ preventScroll: true });
      link.scrollIntoView({ block: 'center' });
    } else if (history.state?.viaCredit) {
      panel.open = true;
      panel.querySelector('summary')!.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'start' });
    }
  }
  return { show, resume };
}
