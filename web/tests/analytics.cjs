const { launch, base } = require('./browser.cjs');
const assert = require('node:assert/strict');
const site = 'https://jamesowers.github.io/trad-atlas/';
const collector = 'https://atlas-test.goatcounter.com/count';
async function journey(browser, width) {
  const p = await browser.newPage({
    viewport: { width, height: 850 },
    userAgent: 'Atlas test browser',
    permissions: ['geolocation'],
    geolocation: { latitude: 55.95678, longitude: -3.23456 },
  });
  p.setDefaultTimeout(7000);
  const errors = [],
    requests = [];
  p.on('pageerror', (err) => errors.push(err.message));
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  // Serve the local build at its deployment URL. Only this intercepted copy
  // can count automated visits, and the mock collector never sees the network.
  await p.route(site + '**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/trad-atlas/'.length) || 'index.html';
    const response = await route.fetch({ url: base + path });
    if (path.endsWith('.js')) {
      const body = (await response.text())
        .replaceAll('jamesowers.goatcounter.com', 'atlas-test.goatcounter.com')
        .replace(/(['"])jamesowers\1/g, '"atlas-test"')
        .replace(/navigator.webdriver\s*\|\|/g, '');
      return route.fulfill({ response, body });
    }
    return route.fulfill({ response });
  });
  await p.route('https://*.goatcounter.com/**', (route) => {
    const r = route.request();
    requests.push({ url: r.url(), headers: r.headers(), method: r.method() });
    return route.abort();
  });
  await p.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({ json: { date: '2026-12-20', events: [], tours: {} } }),
  );
  await p.route('https://tile.openstreetmap.org/**', (route) => route.abort());
  await p.addInitScript(() =>
    document.addEventListener('click', (e) => {
      if (e.target.closest('a[target="_blank"],a[download]')) e.preventDefault();
    }),
  );
  const expected = [];
  async function check(...names) {
    expected.push(...names);
    for (let n = 0; requests.length < expected.length && n < 50; n++)
      await new Promise((r) => setTimeout(r, 40));
    assert.deepEqual(
      requests.map((r) => new URL(r.url).searchParams.get('p')),
      expected,
    );
  }
  await p.goto(site + '?private=SECRET#lusa', { referer: 'https://www.google.co.uk/find?search=SECRET' });
  assert(await p.evaluate(() => Boolean(window.atlasMetrics)), 'Mock analytics client failed to initialise');
  await p.setViewportSize({ width: width + 1, height: 850 });
  await p.locator('#artist').selectOption('shunya');
  await p.locator('#listen').click();
  await p.locator('#near button').first().click();
  const similar = await p.locator('#artist').inputValue();
  await p.locator('#artist').selectOption('beth-malcolm');
  await p.locator('#dates .cal a').first().click();
  await p.locator('#dates a[download]').first().click();
  await p.locator('#dates .sources a').first().click();
  await check(
    '/trad-atlas/',
    'act/sound/shunya',
    'listen/spotify',
    'act/similar/' + similar,
    'act/sound/beth-malcolm',
    'calendar/google',
    'calendar/ics',
    'listing/outbound',
  );
  await p.locator('#artist').selectOption('8564714-talisk');
  await p.locator('#members summary').first().click();
  await p.locator('#member-list a[data-act="9115129-imar"]').first().click();
  await p.goBack();
  await p.waitForFunction(() => document.getElementById('artist').value === '8564714-talisk');
  await check('act/sound/8564714-talisk', 'act/musician/9115129-imar');
  await p.locator('#toMap').click();
  const festival = p.getByRole('button', { name: 'Celtic Connections', exact: true });
  await festival.click();
  await p.locator('.chosen .artistChoice').filter({ hasText: 'Talisk' }).first().click();
  await p.locator('#close').click();
  await p.evaluate(() => {
    map.zoomIn();
    map.panBy([15, 12]);
  });
  await p.locator('#town').fill('SECRET');
  await p.locator('#locate').click();
  await p.getByText(/Your location is excluded/).waitFor();
  await check(
    'map/geographic',
    '/trad-atlas/map.html',
    'festival/2027-celtic-connections-glasgow',
    'act/lineup/8564714-talisk',
    'near-me',
  );
  await p.goto(site + 'guide.html?example=SECRET#gigs');
  await p.goto(site + 'changelog.html#SECRET');
  await check('/trad-atlas/guide.html', '/trad-atlas/changelog.html');
  await p.goto(site + 'musicians.html');
  await p.locator('#find').fill('SECRET');
  await p.locator('#find').fill('Adam Rhodes');
  await p.locator('#people a').first().click();
  await check('/trad-atlas/network.html');
  await p.goto(site + 'about.html');
  await check('/trad-atlas/about.html');
  await p.locator('#analytics-toggle').click();
  await p.goto(site + '?lat=55.95678#shunya');
  await p.locator('#artist').selectOption('lusa');
  await p.locator('#recording').click();
  await p.goto(site + 'guide.html');
  await p.goto(site + 'changelog.html');
  await p.goto(site + 'musicians.html#m-adam-rhodes');
  await p.goto(site + 'about.html#privacy');
  await check();
  assert.equal(await p.locator('#analytics-toggle').innerText(), 'Allow analytics');
  for (const [i, r] of requests.entries()) {
    const url = new URL(r.url),
      q = url.searchParams;
    assert.equal(url.origin + url.pathname, collector);
    assert.equal(r.method, 'GET');
    assert(!r.headers.referer && !r.headers.cookie);
    assert.deepEqual([...q.keys()], i === 0 ? ['p', 'e', 'r'] : ['p', 'e']);
    if (!i) assert.equal(q.get('r'), 'google.co.uk');
    assert.equal(q.get('e'), expected[i].startsWith('/') ? '0' : '1');
    assert(!/SECRET|55\.95678|3\.23456|5MZshcD6|spotify\.com/.test(r.url));
  }
  assert.deepEqual(errors, []);
  await p.close();
  console.log('Analytics journey passed', width);
}
(async () => {
  const browser = await launch();
  try {
    for (const w of [355, 1280]) await journey(browser, w);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
