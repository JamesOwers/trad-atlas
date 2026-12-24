import type { Band } from '../../data';
import type { Track } from '../../generated/catalogue';
import { element, get, node } from '../../dom';
import { destinationFor, tracks } from '../../listening';

export function shuffled(input: Track[]) {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// YouTube's temporary queue accepts at most 50 videos per link.
export function videoQueues(order: Track[]) {
  const videos = order.flatMap((t) => (t.youtube ? [t.youtube] : []));
  const links: string[] = [];
  for (let i = 0; i < videos.length; i += 50)
    links.push('https://www.youtube.com/watch_videos?video_ids=' + videos.slice(i, i + 50).join(','));
  return { links, count: videos.length };
}

function videoLinks(order: Track[]) {
  const panel = element('videoLinks');
  panel.replaceChildren();
  const { links, count } = videoQueues(order);
  links.forEach((href, i) => {
    const link = node('a', links.length === 1 ? 'Open in YouTube ↗' : 'YouTube · Part ' + (i + 1) + ' ↗');
    link.href = href;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    panel.append(link);
  });
  panel.append(
    node(
      'small',
      count === 0
        ? 'No YouTube matches yet.'
        : count + ' of ' + order.length + ' tracks in mix order. Video versions may differ.',
    ),
  );
}

export function mixPanel(bands: Band[]) {
  const names = new Map(bands.map((b) => [b.id, b.name]));
  const status = element('mixStatus'),
    fallback = get('manualCopy', 'textarea'),
    notice = element('mixNotice');
  const list = element('mixList'),
    jump = get('jumpMix', 'a');
  let order: Track[] = [];
  let shared: Track[] | undefined;
  const focus = () => {
    const target = order.length ? element('mixTitle') : notice;
    target.scrollIntoView({ block: 'start' });
    target.focus({ preventScroll: true });
  };
  jump.onclick = (e) => {
    e.preventDefault();
    focus();
  };
  function mixHash() {
    return '#mix=' + order.map((t) => t.id).join(',');
  }
  function readLink() {
    const byId = new Map(tracks.map((t) => [t.id, t]));
    const ids = new Set(location.hash.slice(5).split(','));
    shared = [...ids].flatMap((id) => byId.get(id) ?? []);

    notice.textContent = shared.length !== ids.size ? 'Some shared tracks are no longer available.' : '';
    return new Set(shared.flatMap((t) => t.picks.map((p) => p.act)));
  }
  function render() {
    const seconds = Math.round(order.reduce((sum, t) => sum + t.duration_ms, 0) / 1000);
    element('mixSummary').textContent =
      order.length + ' tracks · ' + Math.floor(seconds / 60) + ' min ' + (seconds % 60) + ' sec';
    status.textContent = '';
    fallback.hidden = true;
    element('mix').hidden = jump.hidden = !order.length;
    videoLinks(order);
    list.replaceChildren();
    for (const t of order) {
      const row = node('li'),
        link = node('a', t.title + ' ↗');
      link.href = destinationFor(t).href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const artists = t.credits.map((c) => (c.act ? names.get(c.act) : c.guest)).join(' · ');
      row.append(link, node('small', artists));
      if (t.youtube) {
        const video = node('a', 'YouTube ↗');
        video.href = 'https://www.youtube.com/watch?v=' + t.youtube;
        video.rel = 'noopener noreferrer';
        video.target = '_blank';
        row.append(video);
      }
      list.append(row);
    }
    list.scrollTop = 0;
  }
  function show(input: Track[]) {
    if (!shared) {
      notice.textContent = '';
      if (location.hash.startsWith('#mix='))
        history.replaceState(history.state, '', location.pathname + location.search);
    }
    order = shared ?? shuffled(input);
    shared = undefined;
    render();
  }
  async function copy(text: string, message: string) {
    const current = order;
    try {
      await navigator.clipboard.writeText(text);
      if (current !== order) return;
      status.textContent = message;
      fallback.hidden = true;
    } catch {
      if (current !== order) return;
      status.textContent = 'Select and copy the text below.';
      fallback.value = text;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
    }
  }
  get('copyTracks', 'button').onclick = () => {
    const links = order.filter((t) => t.spotify).map((t) => destinationFor(t).href);
    if (!links.length) {
      status.textContent = 'No Spotify links available.';
      return;
    }
    void copy(
      links.join('\n'),
      links.length +
        ' Spotify links copied.' +
        (links.length < order.length ? ' Tracks without Spotify links were skipped.' : ''),
    );
  };
  get('shareMix', 'button').onclick = () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = mixHash();
    void copy(url.href, 'Mix link copied. It opens these tracks in this order.');
  };
  get('shuffleMix', 'button').onclick = () => {
    order = shuffled(order);
    if (location.hash.startsWith('#mix='))
      history.replaceState(history.state, '', location.pathname + location.search + mixHash());
    render();
    status.textContent = 'Tracks reshuffled.';
  };
  return { show, readLink, focus };
}
