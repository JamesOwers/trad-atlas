const { launch, base } = require('./browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await launch();
  try {
    for (const touch of [false, true]) {
      const page = await browser.newPage({
        viewport: { width: touch ? 355 : 1280, height: 900 },
        hasTouch: touch,
        isMobile: touch,
      });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route('https://**', (r) => r.abort());
      const click = (id) => page.locator('#' + id).click();
      const choices = () =>
        page.locator('#pickList input:checked').evaluateAll((inputs) => inputs.map((i) => i.value));
      const field = page.locator('#field');
      const cdp = await page.context().newCDPSession(page);
      async function loop() {
        if (touch) await page.tap('#lasso');
        else await click('lasso');
        await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const box = await field.boundingBox();
        const points = [
          [0.04, 0.01],
          [0.66, 0.01],
          [0.68, 0.32],
          [0.61, 0.52],
          [0.04, 0.52],
          [0.04, 0.01],
        ];
        for (const [i, [u, v]] of points.entries()) {
          const x = box.x + box.width * u,
            y = box.y + box.height * v;
          if (touch)
            await cdp.send('Input.dispatchTouchEvent', {
              type: i ? 'touchMove' : 'touchStart',
              touchPoints: [{ x, y }],
            });
          else {
            await page.mouse.move(x, y);
            if (!i) await page.mouse.down();
          }
        }
        if (touch) {
          // Pause at the end of the stroke so Chromium does not interpret the rapid synthetic moves as a fling.
          await new Promise((resolve) => setTimeout(resolve, 180));
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else await page.mouse.up();
        await page.waitForSelector('#lasso[aria-pressed=false]');
      }
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await shareJourney(browser, page, touch, choices, loop);
      await page.goto('about:blank');
      await page.goto(base);
      await click('buildPlaylist');
      await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const dot = page.locator('#field [data-act="5502348-elephant-sessions"] circle').last();
      if (touch) await dot.tap();
      else await dot.click();
      assert.deepEqual(await choices(), ['5502348-elephant-sessions']);
      await click('undoPicks');
      await click('lasso');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#lasso').getAttribute('aria-pressed'), 'false');
      await loop();
      const initial = await choices();
      assert(initial.length > 1 && initial.length < 65);
      await page.locator('#reviewPicks summary').click();
      const outside = await page.locator('#pickList input:not(:checked)').first().inputValue();
      await page.locator('#pickList input[value="' + outside + '"]').check();
      await page.locator('#pickList input[value="' + initial[0] + '"]').uncheck();
      const expected = [...initial.slice(1), outside].sort();
      await loop();
      assert.deepEqual((await choices()).sort(), expected);
      const beforeZoom = await page.locator('#mixList li > a:first-child').allTextContents();
      await click('zoomIn');
      await page.setViewportSize({ width: touch ? 1280 : 355, height: 850 });
      await page.selectOption('#artist', { index: 2 });
      assert.deepEqual(await page.locator('#mixList li > a:first-child').allTextContents(), beforeZoom);
      assert.deepEqual((await choices()).sort(), expected);
      await click('clearPicks');
      assert.deepEqual(await choices(), []);
      await click('undoPicks');
      assert.deepEqual((await choices()).sort(), expected);
      await click('clearPicks');
      await click('similar');
      assert.equal((await choices()).length, 4);
      await page.locator('.originFilter summary').click();
      for (const box of await page.locator('#origins input').all()) await box.uncheck();
      assert.deepEqual(await choices(), []);
      await page.fill('#pickSearch', 'imar');
      const match = page.locator('#pickList input:visible').first();
      await match.focus();
      await page.keyboard.press('Space');
      assert.equal((await choices()).length, 1);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await click('buildPlaylist');
      assert(await page.locator('#reviewPicks').isHidden());
      await click('buildPlaylist');
      assert.equal((await choices()).length, 1);
      const links = () =>
        page.locator('#mixList li > a:first-child').evaluateAll((rows) => rows.map((a) => a.href));
      const original = await links();
      assert.equal(original.length, 3);
      await click('jumpMix');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'mixTitle');
      await click('shuffleMix');
      const shuffled = await links();
      assert.deepEqual([...shuffled].sort(), [...original].sort());
      async function copied(button) {
        await click(button);
        await page.waitForFunction(() => document.getElementById('mixStatus').textContent.includes('copied'));
        return page.evaluate(() => navigator.clipboard.readText());
      }
      assert.equal(await copied('copyTracks'), shuffled.join('\n'));
      const share = await copied('shareMix');
      assert(share.startsWith(base + '#mix='));
      await page.setViewportSize({ width: touch ? 355 : 1280, height: 850 });
      await page.goto(share);
      await page.waitForSelector('#mixTitle');
      await page.reload();
      await page.waitForSelector('#mixTitle');
      assert.deepEqual(await links(), shuffled);
      assert.equal((await choices()).length, 1);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
      await click('copyTracks');
      assert.equal(await page.inputValue('#manualCopy'), shuffled.join('\n'));
      await click('clearPicks');
      assert(await page.locator('#mix').isHidden());
      await page.goto(base + '#mix=unknown-track');
      await page.getByText('Some shared tracks are no longer available.').waitFor();
      assert(await page.locator('#mix').isHidden());
      await page.goto(
        base + '#mix=elephant-sessions-bloom,elephant-sessions-for-the-night,elephant-sessions-colours',
      );
      const queue = page.locator('#videoLinks a');
      await queue.waitFor();
      const keys = await page
        .locator('#mixList a[target="_blank"]')
        .evaluateAll((nodes) =>
          nodes
            .filter((n) => n.href.includes('youtube.com'))
            .map((n) => new URL(n.href).searchParams.get('v')),
        );
      assert.equal(keys.length, 3);
      assert.equal(
        await queue.getAttribute('href'),
        'https://www.youtube.com/watch_videos?video_ids=' + keys.join(','),
      );
      assert.deepEqual(errors, []);
      console.log('Playlist journey passed', touch ? 'touch' : 'keyboard and mouse');
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();

// Check the same mix from the opening profile through to a different listener.
// The canonical picks are independent of the page's shuffle and URL parser.
async function shareJourney(browser, page, touch, choices, loop) {
  const { tracks } = require('../../data/listening.json');
  const activate = async (selector) => {
    const control = page.locator(selector);
    if (touch) await control.tap();
    else await control.press('Space');
  };
  const anchor = '5502348-elephant-sessions';
  await page.goto(base + '#' + anchor);
  await activate('#buildPlaylist');
  await activate('#similar');
  const neighbours = await page.locator('#near button').allTextContents();
  const names = await page
    .locator('#chosenActs button')
    .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label').slice('Remove '.length)));
  assert.deepEqual(names.sort(), ['Elephant Sessions', ...neighbours].sort());
  await activate('#reviewPicks summary');
  await page.locator('#pickSearch').waitFor();
  const group = await choices();
  assert.equal(group.length, 4);
  if (touch) {
    await loop();
    const union = await choices();
    assert(union.length > group.length && group.every((id) => union.includes(id)));
  }
  const setAct = async (id, checked) => {
    const selector = '#pickList input[value="' + id + '"]';
    if ((await page.locator(selector).isChecked()) !== checked) await activate(selector);
    await page.locator(selector + (checked ? ':checked' : ':not(:checked)')).waitFor({ state: 'attached' });
  };
  const excluded = group.find((id) => id !== anchor);
  await setAct(excluded, false);
  await setAct('runrig', true);
  await setAct('brian-finnegan', true);
  await setAct('related-chronicles', true);
  await page.locator('#chosenActs button').filter({ hasText: 'Chronicles (no recordings)' }).waitFor();
  if (touch) await loop();
  const edited = await choices();
  assert(!edited.includes(excluded) && edited.includes('runrig') && edited.includes(anchor));
  const expected = tracks.filter((t) => t.picks.some((p) => edited.includes(p.act)));
  const url = (t) => (t.spotify ? 'https://open.spotify.com/track/' + t.spotify : t.alternative);
  const links = (p) =>
    p.locator('#mixList li > a:first-child').evaluateAll((rows) => rows.map((a) => a.href));
  const original = await links(page);
  assert.deepEqual(original.toSorted(), expected.map(url).sort());
  assert.equal(new Set(original).size, original.length);
  const seconds = Math.round(expected.reduce((sum, t) => sum + t.duration_ms, 0) / 1000);
  const summary =
    expected.length + ' tracks · ' + Math.floor(seconds / 60) + ' min ' + (seconds % 60) + ' sec';
  assert.equal(await page.textContent('#mixSummary'), summary);
  await page.setViewportSize({ width: touch ? 390 : 1024, height: 800 });
  assert.deepEqual(await choices(), edited);
  assert.deepEqual(await links(page), original);
  await activate('#shuffleMix');
  const order = await links(page);
  assert.deepEqual(order.toSorted(), original.toSorted());
  assert.equal(await page.textContent('#mixSummary'), summary);
  const orderedTracks = order.map((href) => expected.find((t) => url(t) === href));
  const videos = await page
    .locator('#videoLinks a')
    .evaluateAll((links) => links.flatMap((a) => new URL(a.href).searchParams.get('video_ids').split(',')));
  assert.deepEqual(videos, orderedTracks.map((t) => t.youtube).filter(Boolean));
  await activate('#copyTracks');
  await page.locator('#mixStatus').filter({ hasText: 'Tracks without Spotify links were skipped' }).waitFor();
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  assert.equal(
    await clipboard(),
    orderedTracks
      .filter((t) => t.spotify)
      .map(url)
      .join('\n'),
  );
  await activate('#shareMix');
  await page.locator('#mixStatus').filter({ hasText: 'Mix link copied' }).waitFor();
  const share = await clipboard();
  assert.equal(share, base + '#mix=' + orderedTracks.map((t) => t.id).join(','));
  const listener = await browser.newPage({ viewport: { width: touch ? 1280 : 355, height: 850 } });
  try {
    await listener.route('https://**', (r) => r.abort());
    await listener.goto(share);
    await listener.waitForSelector('#mixTitle');
    assert.deepEqual(await links(listener), order);
    assert.equal(await listener.textContent('#mixSummary'), summary);
  } finally {
    await listener.close();
  }
}
