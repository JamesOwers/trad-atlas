const { launch, base } = require('./browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await launch();
  try {
    for (const touch of [false, true]) {
      const page = await browser.newPage({
        viewport: { width: touch ? 355 : 1280, height: 900 },
        hasTouch: touch,
      });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route('https://**', (r) => r.abort());
      await page.goto(base);
      const click = (id) => page.locator('#' + id).click();
      const choices = () =>
        page.locator('#pickList input:checked').evaluateAll((inputs) => inputs.map((i) => i.value));
      const field = page.locator('#field');
      const cdp = await page.context().newCDPSession(page);
      async function loop() {
        await click('lasso');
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
        if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await page.mouse.up();
        await page.waitForSelector('#lasso[aria-pressed=false]');
      }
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
      await click('zoomIn');
      await page.setViewportSize({ width: touch ? 1280 : 355, height: 850 });
      await page.selectOption('#artist', { index: 2 });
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
      assert.deepEqual(errors, []);
      console.log('Playlist selection passed', touch ? 'touch' : 'mouse');
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
