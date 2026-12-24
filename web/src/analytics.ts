import { bands, listings, Row } from './data';
declare global {
  interface Window {
    atlasMetrics?: { act(id: string, source: string): void; open(rows: Row[]): void };
  }
  interface Navigator {
    globalPrivacyControl?: boolean;
  }
}
// GoatCounter's /count protocol. Only reviewed, public catalogue data can
// contribute to event names. Never derive them from the URL or DOM text.
export function analytics(
  page: 'festivals' | 'sound' | 'geo' | 'stages' | 'network' | 'guide' | 'changelog' | 'about',
) {
  const account = 'jamesowers';

  const paths = {
    festivals: '/trad-atlas/festivals.html',
    stages: '/trad-atlas/stages.html',
    network: '/trad-atlas/network.html',
    sound: '/trad-atlas/',
    geo: '/trad-atlas/map.html',
    about: '/trad-atlas/about.html',
    guide: '/trad-atlas/guide.html',
    changelog: '/trad-atlas/changelog.html',
  };
  const production =
    location.origin === 'https://jamesowers.github.io' &&
    (location.pathname === paths[page] ||
      (page === 'sound' && location.pathname === '/trad-atlas/index.html'));
  const key = 'trad-atlas:analytics-off';
  const privateBrowser = navigator.globalPrivacyControl || navigator.doNotTrack === '1';
  const disabled = () => {
    try {
      return privateBrowser || localStorage.getItem(key) === '1';
    } catch {
      return true;
    }
  };
  const control = document.querySelector<HTMLButtonElement>('#analytics-toggle');
  const status = document.querySelector('#analytics-status');
  function update() {
    if (!control || !status) return;
    control.disabled = Boolean(privateBrowser);
    control.textContent = disabled() ? 'Allow analytics' : 'Turn off analytics';
    status.textContent = privateBrowser
      ? 'Off by browser request.'
      : disabled()
        ? 'Off in this browser.'
        : 'On in this browser.';
  }
  if (control && status) {
    update();
    control.onclick = () => {
      try {
        if (disabled()) localStorage.removeItem(key);
        else localStorage.setItem(key, '1');
        update();
      } catch {
        status.textContent = 'Storage unavailable. Analytics are off.';
      }
    };
    window.addEventListener('storage', update);
  }
  if (
    !account ||
    !production ||
    navigator.webdriver ||
    /bot|crawler|spider|headless/i.test(navigator.userAgent)
  )
    return;

  const sources = [
    'google.com',
    'google.co.uk',
    'bing.com',
    'duckduckgo.com',
    'github.com',
    'instagram.com',
    'facebook.com',
    'reddit.com',
    'bsky.app',
    't.co',
    'youtube.com',
    'whatsapp.com',
  ];
  function count(path: string, event = true) {
    if (disabled()) return;
    try {
      const query = new URLSearchParams({ p: path, e: event ? '1' : '0' });
      if (!event && document.referrer) {
        const host = new URL(document.referrer).hostname;
        const source = sources.find((d) => host === d || host.endsWith('.' + d));
        if (source) query.set('r', source);
      }
      fetch('https://' + account + '.goatcounter.com/count?' + query, {
        mode: 'no-cors',
        credentials: 'omit',
        cache: 'no-store',
        keepalive: true,
        referrerPolicy: 'no-referrer',
      }).catch(() => {});
    } catch {
      /* Counting must never interrupt navigation. */
    }
  }
  // Allow owners to open the opt-out directly without recording a visit.
  if (page !== 'about' || location.hash !== '#privacy') count(paths[page], false);
  if (page !== 'sound' && page !== 'geo') return;

  const slug = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const actIds = new Set(bands.map((b) => b.id));
  const events = new Map(
    listings.map((r) => [
      r,
      r[6]
        ? 'festival/' + slug([r[0].slice(0, 4), r[6], r[3]].join('-'))
        : 'gig/' + slug([r[0], r[2], r[5], r[3]].join('-')),
    ]),
  );
  window.atlasMetrics = {
    act(id, source) {
      if (actIds.has(id) && ['sound', 'similar', 'geo', 'lineup', 'musician'].includes(source))
        count('act/' + source + '/' + id);
    },
    open(rows) {
      const known = rows.find((r) => events.has(r));
      count(known ? events.get(known)! : 'gig/live-listing');
    },
  };
  const clicks = [
    ['#toMap', 'map/geographic'],
    ['#sound', 'map/sound'],
    ['#artistMap', 'map/act'],
    ['#dates a.sources-map', 'map/listing'],
    ['.card a.sound-link', 'map/sound'],
    ['#listen, .track-link[href^="https://open.spotify.com/track/"]', 'listen/spotify'],
    ['#recording', 'listen/bandcamp'],
    ['.cal a[download]', 'calendar/ics'],
    ['.cal a', 'calendar/google'],
    ['#dates .sources a, #results a[target="_blank"]', 'listing/outbound'],
    ['#live, #tour', 'tour/outbound'],
    ['#locate', 'near-me'],
    ['#share', 'share/map'],
    ['#origins button', 'filter/origins-reset'],
    ['#clearActs', 'filter/acts-reset'],
  ];
  const changes = [
    ['#origins input', 'filter/origin'],
    ['#measure', 'filter/audience'],
    ['#radius', 'filter/radius'],
    ['#period, #first, #last', 'filter/date'],
    ['#choices input', 'filter/act'],
    ['#gigs', 'filter/gigs'],
    ['#homes', 'filter/homes'],
    ['#festivals, #fest', 'filter/festivals'],
    ['#scotland', 'filter/scotland'],
  ];
  for (const [type, rules] of [
    ['click', clicks],
    ['change', changes],
  ] as const) {
    document.addEventListener(
      type,
      (e) => {
        if (!(e.target instanceof Element)) return;
        const target = e.target;
        const match = rules.find(([selector]) => target.closest?.(selector));
        if (match) count(match[1]);
      },
      true,
    );
  }
}
