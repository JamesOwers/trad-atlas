import type { Band } from '../../data';
import { included } from '../../common';
import { element, get, node } from '../../dom';
import { mixPanel } from './mix';
import { recordingsFor } from '../../listening';
import { fold } from '../../shows';
import { closest, selection } from './selection';
import { freehand } from './lasso';

export function playlist(svg: SVGSVGElement, bands: Band[], redraw: () => void) {
  const eligible = (b: Band) => included(b.name);
  const picks = selection(bands, eligible);
  const mix = mixPanel(bands);
  const toggle = get('buildPlaylist', 'button'),
    draw = get('lasso', 'button'),
    similar = get('similar', 'button'),
    undo = get('undoPicks', 'button'),
    clear = get('clearPicks', 'button');
  const search = get('pickSearch', 'input');
  let active = false;
  const lasso = freehand(svg, (path) => {
    if (path) picks.draw(path);
    arm(false);
    redraw();
  });
  function arm(on: boolean) {
    lasso.reset();
    svg.classList.toggle('drawing', on);
    draw.setAttribute('aria-pressed', String(on));
    draw.textContent = on ? 'Cancel lasso' : 'Draw lasso';
    element('pickHelp').textContent = on
      ? 'Trace around acts and release to replace the previous loop.'
      : 'Tap dots or use the list below. Origin filters apply to the lasso and similar acts. Individual edits stick when you redraw.';
  }
  draw.onclick = () => {
    arm(!svg.classList.contains('drawing'));
    redraw();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && svg.classList.contains('drawing')) {
      arm(false);
      redraw();
      draw.focus();
    }
  });
  toggle.onclick = () => {
    active = !active;
    toggle.setAttribute('aria-expanded', String(active));
    element('pickTools').hidden = element('reviewPicks').hidden = !active;
    arm(false);
    redraw();
  };
  undo.onclick = () => {
    picks.undo();
    redraw();
  };
  clear.onclick = () => {
    picks.clear();
    redraw();
  };
  function change(id: string) {
    picks.toggle(id);
    redraw();
  }
  const rows = [...bands]
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .map((b) => {
      const row = node('label'),
        box = node('input'),
        note = node('small', 'Outside filter');
      box.type = 'checkbox';
      box.value = b.id;
      box.onchange = () => change(b.id);
      row.append(box, b.name, note);
      element('pickList').append(row);
      return { b, row, box, note };
    });
  search.oninput = () => {
    const query = fold(search.value.trim());
    for (const { row, b } of rows) row.hidden = !fold(b.name).includes(query);
    element('noPicksFound').hidden = rows.some(({ row }) => !row.hidden);
  };
  let previous: Set<string> | undefined;
  function refresh(anchor: Band) {
    const ids = picks.ids();
    toggle.textContent = active
      ? 'Exit playlist'
      : ids.size
        ? 'Build playlist (' + ids.size + ')'
        : 'Build playlist';
    if (!active) return;
    const group = eligible(anchor) ? [anchor, ...closest(anchor, bands.filter(eligible))] : [];
    similar.textContent = group.length
      ? 'Add ' + anchor.name + (group.length > 1 ? ' + ' + (group.length - 1) + ' similar' : '')
      : anchor.name + ' is outside the filter';
    similar.disabled = !group.some((b) => !ids.has(b.id));
    similar.onclick = () => {
      picks.add(group);
      redraw();
    };
    undo.disabled = !picks.canUndo;
    clear.disabled = !picks.canClear;
    for (const { b, box, note } of rows) {
      box.checked = ids.has(b.id);
      note.hidden = eligible(b);
    }
    // Panning redraws the map every frame. Keep the review controls and their focus intact.
    if (previous?.size === ids.size && [...ids].every((id) => previous?.has(id))) return ids;
    previous = ids;
    const tracks = recordingsFor(ids);
    mix.show(tracks);
    const count =
      ids.size +
      ' act' +
      (ids.size === 1 ? '' : 's') +
      ' · ' +
      tracks.length +
      ' available recording' +
      (tracks.length === 1 ? '' : 's');
    const status = element('pickCount');
    if (status.textContent !== count) status.textContent = count;
    const selected = element('chosenActs');
    selected.replaceChildren();
    for (const { b, box } of rows) {
      if (!box.checked) continue;
      const chip = node(
        'button',
        b.name + (tracks.some((t) => t.picks.some((c) => c.act === b.id)) ? '' : ' (no recordings)') + ' ×',
      );
      chip.setAttribute('aria-label', 'Remove ' + b.name);
      chip.onclick = () => {
        change(b.id);
        (selected.querySelector('button') ?? get('reviewPicks', 'div').querySelector('summary')!).focus();
      };
      selected.append(chip);
    }
    return ids;
  }
  return {
    openShared() {
      const ids = mix.readLink();
      picks.load(ids);
      previous = undefined;
      if (!active) toggle.click();
      else redraw();
      mix.focus();
    },
    refresh,
    change,
    render: lasso.render,
    get path() {
      return picks.path;
    },
    get active() {
      return active;
    },
  };
}
