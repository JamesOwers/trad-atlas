const { launch, base: server } = require('./browser.cjs');
const base = server.replace('8080', '8081');
const { PNG } = require('pngjs');
const assert = require('node:assert/strict');
const path = require('node:path');
const legacy = process.env.ATLAS_BASELINE;
assert(legacy, 'Set ATLAS_BASELINE to a checkout of 4e4c8a0');
const old = 'https://baseline.invalid/trad-atlas/';
async function snapshot(browser, width, url) {
  const p = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.href.startsWith(base)) return r.continue();
    if (u.href.startsWith(old)) return r.fulfill({ path: path.join(legacy, path.basename(u.pathname)) });
    if (u.hostname === 'unpkg.com')
      return r.fulfill({ path: path.join('node_modules/leaflet/dist', path.basename(u.pathname)) });
    if (u.hostname === 'raw.githubusercontent.com')
      return r.fulfill({ json: { date: '2026-12-20', events: [], tours: {} } });
    if (u.hostname === 'tile.openstreetmap.org')
      return r.fulfill({ contentType: 'image/png', body: PNG.sync.write(new PNG({ width: 1, height: 1 })) });
    return r.abort();
  });
  await p.goto(url, { waitUntil: 'networkidle' });
  assert.deepEqual(errors, []);
  const image = PNG.sync.read(await p.screenshot({ animations: 'disabled', fullPage: true }));
  await p.close();
  return image;
}
(async () => {
  const browser = await launch();
  try {
    for (const width of [390, 1280])
      for (const page of ['index.html#8564714-talisk', 'network.html#related-barrule', 'map.html?homes=1']) {
        const [a, b] = await Promise.all(
          [old, base].map((prefix) => snapshot(browser, width, prefix + page)),
        );
        assert.deepEqual([a.width, a.height], [b.width, b.height], page);
        let changed = 0;
        for (let i = 0; i < a.data.length; i += 4)
          if ([0, 1, 2].some((j) => Math.abs(a.data[i + j] - b.data[i + j]) > 8)) changed++;
        const fraction = changed / (a.width * a.height);
        console.log(width, page, changed, 'different pixels');
        assert(fraction < 0.001, 'Review visual regression on ' + page);
      }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
