const { launch, base } = require('./browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await launch();
  try {
    for (const width of [355, 390, 1280]) {
      const p = await browser.newPage({ viewport: { width, height: 850 } });
      p.setDefaultTimeout(7000);
      let requests = 0;
      let broken = false;
      await p.route('https://upload.wikimedia.org/**', (route) => {
        requests++;
        assert.equal(route.request().headers().referer, undefined);
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: broken ? 'invalid' : '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"/>',
        });
      });
      const errors = [];
      p.on('pageerror', (err) => {
        console.log(err.message);
        errors.push(err.message);
      });
      p.on('console', (msg) => {
        if (msg.type() === 'error') console.log(msg.text().slice(0, 200));
      });
      await p.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
      await p.route('https://tile.openstreetmap.org/**', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            'base64',
          ),
        }),
      );
      await p.route('https://raw.githubusercontent.com/**', (route) =>
        route.fulfill({
          json: {
            date: '2026-12-20',
            events: [],
            tours: { Ímar: [['2027-11-02', 'Tuchfabrik Trier', 'Germany']] },
            sources: { Ímar: 'https://imarband.com/gigs/' },
          },
        }),
      );
      const fits = async () =>
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          'Unexpected horizontal scroll at ' + width + ' on ' + p.url(),
        );
      await p.goto(base);
      const tabs = () =>
        p.locator('.switch a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
      assert.deepEqual(await tabs(), ['map.html', 'network.html', 'stages.html', 'festivals.html']);
      const plotTop = await p.locator('#field').evaluate((el) => el.getBoundingClientRect().top);
      assert(plotTop < (width < 761 ? 510 : 350), 'Keep the plot visible on first load');
      await fits();
      const searchAct = p.locator('#lookup');
      await searchAct.fill('no-such-act');
      assert.match(await p.locator('#lookupStatus').innerText(), /No matches/);
      await searchAct.press('Escape');
      assert.equal(await searchAct.inputValue(), '');
      assert.equal(p.url(), base);
      await p.locator('#zoomIn').click();
      await searchAct.fill('imar');
      await searchAct.press('ArrowDown');
      await p.keyboard.press('Enter');
      assert.equal(new URL(p.url()).hash, '#9115129-imar');
      assert.equal(await p.locator('#artist').inputValue(), '9115129-imar');
      assert.equal(await p.locator('#soundScale').innerText(), '150%');
      await p.locator('#field [data-act="9115129-imar"] circle[stroke-width="1.6"]').waitFor();
      await p.locator('#field [data-act="9115129-imar"] text').waitFor();
      await p.locator('#fitSound').click();
      await p.locator('#field [data-act="9115129-imar"] text').waitFor();
      await searchAct.fill('tali');
      await p.locator('#lookupResults button').filter({ hasText: 'Talisk' }).click();
      assert.equal(new URL(p.url()).hash, '#8564714-talisk');
      await p.goBack();
      await p.waitForFunction(() => document.getElementById('artist').value === '9115129-imar');
      await p.locator('#artist').selectOption('blazin-fiddles');
      const fiddles = p.locator('#field [data-act="blazin-fiddles"] text');
      await fiddles.waitFor();
      assert.match(await fiddles.textContent(), /Blazin.*Fiddles/);
      await p.locator('#field').evaluate((field) => {
        const label = field.querySelector('[data-act="blazin-fiddles"] text').getBBox();
        for (const other of field.querySelectorAll(
          '[data-act] circle:last-of-type, [data-act]:not([data-act="blazin-fiddles"]) text',
        )) {
          const box = other.getBBox();
          if (
            box.x < label.x + label.width &&
            box.x + box.width > label.x &&
            box.y < label.y + label.height &&
            box.y + box.height > label.y
          )
            throw new Error('Blazin’ Fiddles overlaps ' + other.parentNode.dataset.act);
        }
      });
      await p.goto(base);
      await fits();
      assert.equal(await p.locator('#artist option').count(), 68);
      assert.equal(await p.locator('.home a svg[aria-hidden=true]').count(), 5);
      assert.match(await p.locator('#birth').innerText(), /Newcastle upon Tyne/);
      await fits();
      const listening = p.locator('#listening');
      const actMenu = p.locator('#artist');
      const mapped = await actMenu.locator('option').evaluateAll((options) => options.map((o) => o.value));
      const urls = new Set();
      for (const id of mapped) {
        await actMenu.selectOption(id);
        if (id === 'the-outside-track') {
          assert.deepEqual(
            await listening.locator('.track-link').evaluateAll((links) => links.map((a) => a.href)),
            [
              'https://theoutsidetrack.bandcamp.com/track/the-queen-of-rangoon',
              'https://theoutsidetrack.bandcamp.com/track/lady-diamond',
            ],
          );
          await fits();
          continue;
        }
        if (id === 'brian-finnegan') {
          assert(await p.locator('#listen').isHidden());
          assert.deepEqual(
            await listening.locator('.track-link').evaluateAll((links) => links.map((a) => a.href)),
            [
              'https://brianfinnegan.bandcamp.com/track/fathom',
              'https://brianfinnegan.bandcamp.com/track/sumida-silva',
            ],
          );
          await fits();
          continue;
        }
        if (id === 'related-chronicles') {
          assert.equal(await listening.locator('.track-link').count(), 0);
          assert.match(await listening.innerText(), /No verified track picks/);
          assert(await p.locator('#listen').isHidden());
          assert.match(await p.locator('#recording').getAttribute('href'), /russellgilmour/);
          continue;
        }
        assert(await p.locator('#listen').isVisible());
        assert.equal(await listening.locator('.track-link').count(), 3);
        assert.deepEqual(await listening.locator('.track-pick strong').allTextContents(), [
          'Start here',
          'Crowd favourite',
          'Dig deeper',
        ]);
        for (const link of await listening.locator('.track-link').all()) {
          urls.add(await link.getAttribute('href'));
          assert.match(
            await link.getAttribute('href'),
            /^https:\/\/open\.spotify\.com\/track\/[a-zA-Z0-9]{22}$/,
          );
        }
        assert.match(await p.locator('#listen').getAttribute('href'), /spotify.com\/artist\//);
        await listening.locator('summary').press('Enter');
        assert.equal(await listening.getByText('Popularity source', { exact: false }).count(), 1);
        await fits();
      }
      assert.equal(urls.size, 195);
      await actMenu.selectOption('mal-harp');
      assert.match(await listening.innerText(), /Connadh/);
      await p.goto(base);
      await p.waitForSelector('#listening .track-link');
      const field = p.locator('#field'),
        scale = p.locator('#soundScale');
      await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const bounds = await field.boundingBox(),
        cx = bounds.x + bounds.width / 2,
        cy = bounds.y + bounds.height / 2;
      const position = () => p.evaluate(() => bands[0].cx);
      const before = await position();
      await field.press('+');
      assert.equal(await scale.innerText(), '150%');
      await field.press('ArrowRight');
      await p.waitForFunction((x) => bands[0].cx < x, before);
      const shifted = await position();
      await p.mouse.move(cx, cy);
      await p.mouse.down();
      await p.mouse.move(cx + 35, cy + 10, { steps: 4 });
      await p.mouse.up();
      await p.waitForFunction((x) => bands[0].cx > x + 10, shifted);
      assert.equal(await p.locator('#artist').inputValue(), '5502348-elephant-sessions');
      await field.focus();
      await p.mouse.wheel(0, -100);
      await p.waitForFunction(() => parseInt(document.getElementById('soundScale').textContent) > 150);
      await field.press('0');
      await p.waitForFunction((x) => Math.abs(bands[0].cx - x) < 0.01, before);
      if (width === 355) {
        const session = await p.context().newCDPSession(p);
        const touch = (type, r) =>
          session.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: r
              ? [
                  { x: cx - r, y: cy, id: 1 },
                  { x: cx + r, y: cy, id: 2 },
                ]
              : [],
          });
        await touch('touchStart', 35);
        for (const r of [45, 60, 80]) await touch('touchMove', r);
        await touch('touchEnd', 0);
        assert(parseInt(await scale.innerText()) > 150);
        assert.equal(await p.locator('#artist').inputValue(), '5502348-elephant-sessions');
        await session.detach();
      }
      await p.locator('#zoomIn').click();
      await p.locator('#fitSound').click();
      await p.waitForFunction(() => document.querySelectorAll('#field [data-act]').length === bands.length);
      assert.equal(await scale.innerText(), '100%');
      assert.equal(await field.evaluate((el) => getComputedStyle(el).touchAction), 'pan-y');
      await fits();
      const promoted = [
        'related-sian',
        'related-barrule',
        'related-king-chiaullee',
        'related-mabon',
        'related-treacherous-orchestra',
        'related-croft-no-five',
        'related-rant',
        'related-the-poozies',
        'related-ciaran-ryan-band',
      ];
      const additions = [
        ...promoted,
        'related-lau',
        'related-chronicles',
        'related-de-danann',
        'related-admiral-fallow',
        'lusa',
        'beth-malcolm',
        'ros-t',
        'dlu',
        'claire-hastings',
        'siobhan-miller',
        'fara',
        'session-a9',
        'shunya',
      ];
      assert.equal(await p.locator('#artist option[value="blazin-fiddles"]').count(), 1);
      for (const id of [...additions, 'blazin-fiddles']) {
        await p.locator('#artist').selectOption(id);
        assert.equal(new URL(p.url()).hash, '#' + id);
        assert.equal(await p.locator('#near button').count(), 3);
        assert.match(await p.locator('#birth').innerText(), /↗/);
        assert.equal(await p.locator('#birth svg').count(), 1);
        assert.equal(await p.locator('#artistMap').getAttribute('href'), 'map.html?acts=' + id + '&fit=1');
        assert.equal(await p.locator('#networkAct').getAttribute('href'), 'network.html#' + id);
        assert.equal(await p.locator('#stagesAct').getAttribute('href'), 'stages.html#' + id);
        assert.equal(await p.locator('#stagesAct svg').count(), 1);
        if (promoted.includes(id)) {
          assert.match(await p.locator('#context').getAttribute('href'), /^https:\/\//);
          assert.equal(
            await p.locator('#credits').getAttribute('href'),
            'about.html?act=' + id + '#musicians',
          );
          assert.match(
            await p.locator('#recording').getAttribute('href'),
            /^https:\/\/(music\.apple\.com|[\w-]+\.bandcamp\.com)\//,
          );
        } else if (id.startsWith('related-')) {
          assert.match(await p.locator('#recording').getAttribute('href'), /^https:\/\//);
          if (id === 'related-admiral-fallow')
            assert.match(await p.locator('#dates').innerText(), /Celtic Connections/);
        } else if (id !== 'blazin-fiddles')
          assert.match(await p.locator('#recording').getAttribute('href'), /\.bandcamp\.com\//);
        if (id === 'shunya')
          assert.match(await p.locator('#listen').getAttribute('href'), /5MZshcD6Lsw7qjVsDyi0c5/);
        if (id === 'related-sian') {
          assert.match(await p.locator('#dates').innerText(), /Celtic Connections/);
          assert.match(await p.locator('#dates').innerText(), /Skye Live/);
        }
        if (id === 'lusa') assert.match(await p.locator('#dates').innerText(), /Skye Live/);
        if (id === 'beth-malcolm') assert.match(await p.locator('#dates').innerText(), /Paisley/);
        await fits();
      }
      const unknown = p.locator('#field circle[stroke-dasharray="3 3"]');
      assert.equal(await p.locator('#measure').inputValue(), 'bandsintown');
      assert.equal(await unknown.count(), 12);
      const checkSizes = async () => {
        const sizes = await p.evaluate(() =>
          bands
            .filter((b) => fans(b) !== null)
            .map((b) => ({
              name: b.name,
              n: fans(b),
              r: Number(
                document
                  .querySelector('#field [data-act="' + b.id + '"] circle:last-of-type')
                  .getAttribute('r'),
              ),
            }))
            .sort((a, b) => a.n - b.n),
        );
        const largest = sizes.at(-1).r;
        assert(Math.abs(largest - (width < 530 ? 14 : 21)) < 0.01);
        for (let i = 1; i < sizes.length; i++) {
          if (sizes[i].n > sizes[i - 1].n) assert(sizes[i].r > sizes[i - 1].r);
        }
        return sizes;
      };
      const bitSizes = await checkSizes();
      const radius = (name) => bitSizes.find((b) => b.name === name).r;
      assert(radius('Elephant Sessions') > 0.6 * bitSizes.at(-1).r);
      assert(radius('Project Smok') > 0.4 * bitSizes.at(-1).r);
      await p.locator('#measure').selectOption('songkick');
      assert.equal(await unknown.count(), 21);
      await checkSizes();
      await p.locator('#artist').selectOption({ label: 'Ímar' });
      await p.locator('#status').filter({ hasText: 'Tour diary' }).waitFor({ state: 'attached' });
      if (await p.locator('#more').isVisible()) await p.locator('#more').click();
      assert.match(await p.locator('#dates').textContent(), /Tuchfabrik Trier/);
      const westport = p.locator('#dates article').filter({ hasText: 'Westport' });
      assert.equal(await westport.count(), 1);
      assert.match(await westport.locator('a[href*="calendar.google.com"]').getAttribute('href'), /20270421/);
      await p.locator('#artist').selectOption({ label: 'Skipinnish' });
      await p.locator('#profile-sources summary').click();
      assert.match(await p.locator('#counts').innerText(), /9,218/);
      assert.match(await p.locator('#live').getAttribute('href'), /51402-skipinnish/);
      assert.match(p.url(), /size=songkick#skipinnish$/);
      await p.reload();
      assert.equal(await p.locator('#measure').inputValue(), 'songkick');
      assert.equal(await p.locator('#artist').inputValue(), 'skipinnish');
      await p.locator('#measure').selectOption('bandsintown');
      assert.equal(await unknown.count(), 12);
      await p.reload();
      assert.equal(await p.locator('#measure').inputValue(), 'bandsintown');
      await p.locator('#artist').selectOption({ label: 'MAL' });
      await p.locator('#profile-sources summary').click();
      assert.match(await p.locator('#counts .measured').innerText(), /12 followers/);
      await p.locator('#artist').selectOption({ label: 'KINTRA' });
      await p.locator('#profile-sources summary').click();
      assert.match(await p.locator('#counts .measured').innerText(), /unavailable/);
      await fits();
      await p.locator('#measure').selectOption('songkick');
      const checkControls = async () => {
        assert.equal(await p.locator('#origins button').count(), 1);
        assert.equal(await p.locator('.originFilter[open]').count(), 0);
        assert(
          await p.evaluate(() =>
            [...document.querySelectorAll('.switch>*')].every((el) => el.offsetHeight >= 44),
          ),
        );
        await p.locator('.originFilter summary').click();
        assert.equal(await p.locator('#origins input').count(), 6);
        await fits();
      };
      await checkControls();
      await p
        .locator('#origins')
        .getByRole('checkbox', { name: /Scotland/ })
        .uncheck();
      assert((await p.locator('#field g[opacity="0.1"]').count()) > 0);
      await searchAct.fill('Talisk');
      assert.match(await p.locator('#lookupResults').innerText(), /Outside the current origin filter/);
      await searchAct.press('Escape');
      await p.locator('#origins').getByText('Select all', { exact: true }).click();
      await p.locator('.originFilter summary').click();
      await p.locator('#artist').selectOption({ label: 'Talisk' });
      assert.match(await p.locator('#birth').innerText(), /Glasgow/);
      assert.match(await p.locator('.cal a').first().getAttribute('href'), /calendar.google.com/);
      await p.locator('#toMap').click();
      await p.waitForSelector('.pin');
      assert.equal(new URL(p.url()).searchParams.get('acts'), '8564714-talisk');
      await p.goBack();
      await p.waitForSelector('#field [data-act]');
      assert.equal(await p.locator('#artist').inputValue(), '8564714-talisk');
      await p.goto(base + 'map.html');
      await p.waitForSelector('.pin');
      await checkControls();
      await p.locator('.originFilter summary').click();
      await fits();
      assert(
        await p.evaluate(() => ['Glasgow', 'Edinburgh'].every((t) => map.getBounds().contains(towns[t]))),
      );
      assert(await p.evaluate(() => !map.getBounds().contains(towns.Inverness)));
      const initialMap = p.url();
      const lookup = p.getByRole('searchbox', { name: 'Find an act, festival or venue' });
      const results = p.locator('#lookupResults');
      await lookup.fill('imar');
      await lookup.press('ArrowDown');
      await p.keyboard.press('Enter');
      assert.match(await p.locator('#total').innerText(), /for Ímar/);
      assert.equal(new URL(p.url()).searchParams.get('artist'), '9115129-imar');
      await lookup.fill('unknown-room-123');
      assert.match(await p.locator('#lookupStatus').innerText(), /No matches/);
      assert(!p.url().includes('unknown-room'));
      await lookup.press('Escape');
      assert.match(await p.locator('#total').innerText(), /for Ímar/);
      await lookup.fill('fynefest');
      await lookup.press('Enter');
      assert.match(await p.locator('.chosen .title').innerText(), /FyneFest/);
      await lookup.fill('queen');
      const hall = results.getByRole('button', { name: /Queen.*Hall.*Edinburgh/ });
      await hall.first().click();
      assert.match(await p.locator('#summary').innerText(), /Queen.*Hall.*Edinburgh/);
      await fits();
      await lookup.fill('albert halls');
      await fits();
      await results.getByRole('button', { name: /Stirling/ }).click();
      assert.match(await p.locator('#summary').innerText(), /Albert Halls.*Stirling.*3 events/);
      await p.reload();
      await p.waitForSelector('.pin');
      assert.equal(await p.locator('.card .title').count(), 3);
      await lookup.fill('barrowland');
      await results.getByRole('button', { name: /Glasgow/ }).click();
      await p.locator('.card .title').filter({ hasText: 'Celtic Connections' }).click();
      assert.equal(await p.locator('.chosen .performance').count(), 5);
      await p.locator('#close').click();
      assert(!new URL(p.url()).searchParams.has('venue'));
      await p.locator('#festivals').uncheck();
      await lookup.fill('fynefest');
      assert.equal(await results.locator('button').count(), 0);
      await lookup.fill('Runrig');
      await lookup.press('Enter');
      assert.match(await p.locator('#total').innerText(), /0 events for Runrig/);
      await p.goto(initialMap);
      await p.waitForSelector('.pin');
      await p.goto(base + 'map.html?gigs=0&event=2027-06-04%7C%7CFyne+Ales%2C+Achadunan');
      await p.waitForSelector('.chosen');
      assert.match(await p.locator('.chosen .title').innerText(), /FyneFest/);
      assert.equal(await p.locator('.chosen [href="stages.html?mode=both#fynefest"]').count(), 1);
      assert.equal(await p.locator('.chosen .artistChoice').count(), 0);
      assert.match(await p.locator('.chosen .cal a').first().getAttribute('href'), /20270604%2F20270607/);
      await p.goto(initialMap);
      await p.waitForSelector('.pin');
      await p.getByRole('button', { name: 'Celtic Connections', exact: true }).click();
      assert.equal(await p.locator('.chosen .performance').count(), 23);
      assert((await p.locator('#map .leaflet-overlay-pane path').count()) > 1);
      await p.locator('#lines').click();
      await p.reload();
      await p.waitForSelector('.chosen');
      assert((await p.locator('.pin.muted').count()) > 0);
      await p.locator('.pin.active').click();
      assert.equal(await p.locator('.pin.muted,.card.muted,.pin.active').count(), 0);
      await p.getByRole('button', { name: 'Celtic Connections', exact: true }).click();
      await p.locator('.chosen .artistChoice').filter({ hasText: 'Talisk' }).click();
      assert.match(await p.locator('#total').innerText(), /5 events for Talisk/);
      await p.waitForSelector('.chosen .act-photo img');
      assert((await p.locator('.pin.linked').count()) > 0);
      assert((await p.locator('.pin.muted').count()) > 0);
      assert((await p.locator('.card.muted').count()) > 0);
      assert.equal(await p.locator('.card:not(.muted) .title').count(), 5);
      const festival = p.locator('.card').filter({ hasText: 'Celtic Connections' }).first();
      assert.match(await festival.innerText(), /30 Jan 2027/);
      assert.match(await festival.locator('.cal a').first().getAttribute('href'), /20270130T193000/);
      await p.locator('#lines').click();
      await p.reload();
      await p.locator('.pin.active.origin').click();
      assert.equal(await p.locator('.pin.muted,.pin.active,.card.chosen').count(), 0);
      await p.locator('#homes').check();
      await p.locator('#results .artistChoice').filter({ hasText: 'Talisk' }).click();
      await p.locator('.chosen .artistChoice').click();
      assert.equal(await p.locator('.pin.active').count(), 0);
      await p.locator('#homes').uncheck();
      await p.locator('#town').fill('Edinburgh');
      await p.locator('#search button').click();
      assert.equal(await p.locator('#radius').inputValue(), '25');
      assert(await p.locator('#results').getByText('Usher Hall', { exact: false }).count());
      await p.locator('#world').click();
      assert(
        await p.evaluate(() => events.every((g) => map.getBounds().contains(g.point))),
        'Worldwide must include Australia and Alaska',
      );
      await p.locator('#homes').check();
      await fits();
      assert(
        await p.evaluate(
          (ids) =>
            ids.every((id) =>
              pins.some((pin) => pin.type === 'origin' && pin.title === bands.find((b) => b.id === id).name),
            ),
          additions,
        ),
      );
      await p.goto(base + 'map.html?artist=kim-carnie&acts=kim-carnie&fit=1');
      await p.waitForSelector('.pin');
      assert.match(await p.locator('#total').innerText(), /4 events for Kim Carnie/);
      assert.equal(await p.locator('.pin.origin').count(), 0);
      assert.equal(await p.locator('#stagesLink').getAttribute('href'), 'stages.html#kim-carnie');
      await p.goto(base + 'map.html?acts=skipinnish&fit=1');
      await p.waitForSelector('.pin');
      assert.equal(await p.locator('.card .title').count(), 15);
      await p.evaluate(() => map.setView(towns.Glasgow, 16, { animate: false }));
      await p.locator('#map .pin.origin').first().click();
      assert.equal(await p.locator('.pin.active.origin').count(), 1);
      await p.locator('.pin.active.origin').click();
      await p.locator('#fit').click();
      await p.locator('#period').selectOption('custom');
      await p.locator('#first').fill('2027-06-01');
      await p.locator('#last').fill('2027-06-06');
      assert.equal(await p.locator('.card .title').count(), 3);
      await p.locator('.card .title').first().click();
      assert.match(
        await p.locator('.chosen .cal a').first().getAttribute('href'),
        /dates=20270603%2F20270604/,
      );
      await p.goto(base + 'about.html');
      const { tracks } = require('../../data/listening.json');
      const picked = tracks.filter((t) => t.picks.length);
      const coverage = await p.locator('#listening-coverage').innerText();
      assert(coverage.includes(picked.length + ' recordings'));
      assert(coverage.includes(picked.filter((t) => t.spotify).length + ' have Spotify links'));
      assert(coverage.includes(picked.filter((t) => t.youtube).length + ' have YouTube matches'));
      assert.match(await p.locator('#archive-appearances').innerText(), /[\d,]+ appearances by \d+ acts/);
      const { data } = require('../src/generated/data.ts');
      const past = data.live.bills.filter(
        (b) =>
          b.end < '2026-12-20' &&
          Object.values(b.sets).some((s) => !['cancelled', 'unconfirmed'].includes(s.status)),
      );
      const gigs = past.filter((b) => !b.festival && !b.listing_festival).length;
      const editions = past.filter((b) => b.festival).length;
      const totals = await p.locator('#archive-bills').innerText();
      assert(totals.includes(gigs.toLocaleString('en-GB') + ' completed gigs and ' + editions + ' festival'));
      for (const selector of ['#profiles li', '#bitProfiles li']) {
        for (const row of await p.locator(selector).allTextContents()) {
          assert.match(row, /checked \d{4}-\d{2}-\d{2}/);
        }
      }
      const example = p.locator('#sound-placement');
      assert.match(await example.innerText(), /Closest sounds/);
      const lau = example.locator('a[href="./#related-lau"]');
      await lau.focus();
      await p.keyboard.press('Enter');
      await p.waitForURL(base + '#related-lau');
      await p.goBack();
      const terms = p.locator('#licensing a[href$=".txt"]');
      assert.equal(await terms.count(), 4);
      for (const link of await terms.all()) {
        const file = await link.getAttribute('href');
        const response = await p.request.get(new URL(file, p.url()).href);
        assert.equal(response.status(), 200);
        assert.equal(await response.text(), require('node:fs').readFileSync('../LICENSES/' + file, 'utf8'));
      }
      await fits();
      assert.equal(await p.locator('#rootSources li').count(), 70);
      assert.equal(await p.locator('#profiles li').count(), 47);
      assert.equal(await p.locator('#bitProfiles li').count(), 58);
      await p.locator('#credit-summary').focus();
      await p.keyboard.press('Enter');
      const choose = p.locator('#credit-picker');
      assert.equal(await choose.locator('optgroup').first().locator('option').count(), 70);
      assert.equal(await choose.locator('optgroup').last().locator('option').count(), 4);
      await choose.selectOption('related-paul-godfray-and-ciaran-ryan');
      const duoCredits = await p.locator('#credit-evidence').innerText();
      assert.match(duoCredits, /Paul Godfray/);
      assert.match(duoCredits, /Ciarán Ryan/);
      assert.match(duoCredits, /Chris Waite/);
      await choose.selectOption('planxty');
      const ledger = p.locator('#credit-evidence');
      assert.equal(await ledger.getByText('Bill Whelan', { exact: true }).count(), 2);
      assert.match(await ledger.innerText(), /1983-04-16/);
      await choose.selectOption('beth-malcolm');
      assert.match(await ledger.innerText(), /Dorian Cloudsley/);
      assert(await ledger.locator('a[href*="bandcamp.com/album/folkmosis"]').count());
      await choose.selectOption('blazin-fiddles');
      await p.waitForSelector('#credit-evidence .member-photo img');
      await p.waitForSelector('#credit-evidence .act-photo img');
      await ledger.locator('summary').click();
      assert.match(await ledger.innerText(), /Birsay/);
      await fits();
      await choose.selectOption('related-barrule');
      assert.match(await ledger.innerText(), /Adam Rhodes/);
      await fits();
      await p.goto(base + '#related-sian');
      await p.locator('#profile-sources summary').click();
      await p.locator('#credits').click();
      await p.waitForURL(base + 'about.html?act=related-sian#musicians');
      await choose.waitFor({ state: 'visible' });
      assert.equal(await choose.inputValue(), 'related-sian');
      assert(await ledger.isVisible());
      assert.match(await ledger.innerText(), /Innes White/);
      await fits();
      // Exercise the guide with keyboard controls and the same fixed catalogue as the maps.
      const enter = async (locator) => {
        await locator.focus();
        await p.keyboard.press('Enter');
      };
      const openExample = async (id) => {
        await p.goto(base + 'guide.html#' + id);
        await fits();
        await enter(p.locator('#' + id + ' .try'));
        await p.waitForURL((url) => !url.pathname.endsWith('guide.html'));
      };
      await enter(p.getByRole('link', { name: 'Quick start', exact: true }));
      await p.waitForURL(base + 'guide.html');
      await enter(p.getByRole('link', { name: 'What’s new', exact: true }));
      await p.waitForURL(base + 'changelog.html');
      await fits();
      const catalogue = new Map(require('../src/data.ts').bands.map((b) => [b.id, b.name]));
      const dates = await p.locator('section time').evaluateAll((nodes) => nodes.map((t) => t.dateTime));
      assert(dates.length);
      assert.equal(new Set(dates).size, dates.length);
      const sections = await p
        .locator('section time')
        .evaluateAll((ts) => ts.map((t) => t.closest('section').id));
      assert.deepEqual(sections, dates);
      assert.deepEqual(dates, [...dates].sort().reverse());
      for (const date of dates) assert.equal(new Date(date).toISOString().slice(0, 10), date);
      const additionsLinks = await p
        .locator('.new-acts a')
        .evaluateAll((nodes) => nodes.map((a) => [a.getAttribute('href'), a.textContent]));
      assert(additionsLinks.length >= 18);
      for (const [href, name] of additionsLinks) {
        assert.match(href, /^\.\/#[-a-z0-9]+$/);
        assert.equal(catalogue.get(href.slice(3)), name);
      }
      const mix = p.locator('a[href^="./#mix=the-outside-track-"]');
      await enter(mix);
      await p.waitForSelector('#mixList li');
      assert.deepEqual(
        await p.locator('#mixList li > a:first-child').evaluateAll((links) => links.map((a) => a.href)),
        [
          'https://theoutsidetrack.bandcamp.com/track/the-queen-of-rangoon',
          'https://brianfinnegan.bandcamp.com/track/fathom',
        ],
      );
      await fits();
      await p.goBack();
      await enter(p.locator('.new-acts a[href="./#related-rant"]'));
      await p.waitForSelector('#near button');
      assert.equal(await p.locator('#artist').inputValue(), 'related-rant');
      await openExample('sounds');
      assert.equal(await p.locator('#artist').inputValue(), '8564714-talisk');
      await enter(p.locator('#near button').first());
      assert.notEqual(await p.locator('#artist').inputValue(), '8564714-talisk');
      await openExample('gigs');
      await p.waitForSelector('.pin');
      assert.equal(await p.locator('#radius').inputValue(), '25');
      assert(await p.evaluate(() => map.distance(centre, towns.Edinburgh) < 100));
      await p.locator('#period').selectOption('1m');
      await p.locator('#period').selectOption('');
      await enter(p.locator('.card .expand').first());
      await p.locator('.chosen .cal a[href*="calendar.google.com"]').first().waitFor();
      await openExample('connections');
      await p.waitForSelector('.pin');
      assert(await p.locator('#homes').isChecked());
      assert(!(await p.locator('#gigs').isChecked()));
      await enter(p.locator('.card .title').first());
      await enter(p.locator('#lines'));
      await enter(p.locator('.chosen .artistChoice').first());
      assert.equal(await p.locator('#lines').innerText(), 'Show all dates');
      await p.keyboard.press('Escape');
      assert(await p.locator('#close').isHidden());
      // Profile folds and sourced musician links, including browser history.
      for (const colorScheme of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme });
        // All acts have a status and the unique credited-person count.
        const { bands } = require('../src/data.ts');
        const archive = require('../src/profiles/archive.ts').buildArchive(
          require('../src/data.ts').musicianArchive,
          bands,
        );
        await p.goto(base + '?size=songkick&regions=05#related-barrule');
        const examples =
          width === 355 && colorScheme === 'light'
            ? bands.filter((b) => !require('../../data/live.json').off_map.includes(b.id))
            : bands.filter((b) =>
                [
                  'planxty',
                  'related-sian',
                  'related-mabon',
                  'related-king-chiaullee',
                  '8564714-talisk',
                  'lusa',
                ].includes(b.id),
              );
        for (const b of examples) {
          if ((await p.locator('#artist').inputValue()) !== b.id)
            await p.locator('#artist').selectOption(b.id);
          assert(!(await p.locator('#members').evaluate((e) => e.open)));
          await enter(p.locator('#members>summary'));
          const count = new Set(archive.byAct.get(b.id).map((r) => r.person)).size;
          assert.equal(
            await p.locator('#member-count').innerText(),
            count ? count + ' credited' : 'Awaiting research',
          );
          assert.equal(await p.locator('#members-title').innerText(), b.name);
          if (count) assert(await p.locator('#member-list .credit-links a').count());
          await fits();
          // Close before selecting the next act (also covers same selection).
          await enter(p.locator('#members>summary'));
        }
        await p.goto(base + '?size=songkick&regions=05#related-barrule');
        await enter(p.locator('#members>summary'));
        assert.match(await p.locator('#member-list').innerText(), /Inactive · partial historical credits/);
        assert.match(await p.locator('#member-list').innerText(), /Adam Rhodes/);
        const imar = p.locator('#member-list a[data-act="9115129-imar"]').first();
        assert.match(await imar.innerText(), /Ímar/);
        await fits();
        await enter(imar);
        await p.waitForFunction(() => document.getElementById('artist').value === '9115129-imar');
        assert.equal(new URL(p.url()).search, '?size=songkick&regions=05');
        assert(await p.locator('#members').evaluate((e) => e.open));
        await fits();
        await p.goBack();
        await p.waitForFunction(() => document.getElementById('artist').value === 'related-barrule');
        assert(await p.locator('#members').evaluate((e) => e.open));
        assert(await imar.evaluate((e) => e === document.activeElement));
        assert.equal(await p.locator('#measure').inputValue(), 'songkick');
        await p.goForward();
        await p.waitForFunction(() => document.getElementById('artist').value === '9115129-imar');
        await p.locator('#artist').selectOption('8564714-talisk');
        await enter(p.locator('#members>summary'));
        await enter(p.locator('#member-list summary').filter({ hasText: 'Former members & history' }));
        assert.match(await p.locator('#member-list').innerText(), /Left 2021-09/);
        assert.match(await p.locator('#member-list').innerText(), /Hayley Keenan/);
        await p.waitForSelector('#member-list .member-photo img');
        await fits();
        await p.locator('#artist').selectOption('related-sian');
        await enter(p.locator('#members>summary'));
        const guest = p.locator('#member-list summary').filter({ hasText: 'Guests & recordings' });
        assert(await guest.isVisible());
        await enter(guest);
        const recording = p
          .locator('#member-list section')
          .filter({ hasText: 'Araon · album credits' })
          .first();
        assert.match(await recording.innerText(), /Recording credit/);
        assert.match(await recording.innerText(), /Innes Strachan/);
        assert(await recording.locator('a[data-act="lusa"]').count());
        await fits();
        await p.locator('#artist').selectOption('related-treacherous-orchestra');
        await enter(p.locator('#members>summary'));
        assert.match(await p.locator('#member-list').innerText(), /Archive only/);
        assert.match(
          await p.locator('#member-list a').filter({ hasText: 'Babelfish' }).getAttribute('href'),
          /about.html\?act=related-babelfish/,
        );
        await fits();
      }
      await p.goto(base + '?size=songkick&regions=05#related-barrule');
      await enter(p.locator('#members>summary'));
      const adam = p.locator('.person-link').filter({ hasText: 'Adam Rhodes' });
      await enter(adam);
      await p.waitForURL(base + 'network.html#m-adam-rhodes');
      await p.locator('#cards details[open]').waitFor();
      assert.match(await p.locator('#cards summary').first().innerText(), /Adam Rhodes/);
      assert.equal(await p.locator('.timeline li').count(), 5);
      assert.match(await p.locator('.timeline').innerText(), /Undated credits/);
      await fits();
      await p.goBack();
      await adam.waitFor();
      assert.equal(await p.locator('#measure').inputValue(), 'songkick');
      await p.goto(base + 'musicians.html');
      await p.waitForURL(base + 'network.html?browse=1');
      await p.locator('#find').waitFor();
      await fits();
      const directory = p.locator('#people li');
      const all = require('../src/data.ts').musicianArchive;
      assert.equal(await directory.count(), Object.keys(all.people).length);
      for (const [query, id] of [
        ['imar bouzouki', 'm-adam-rhodes'],
        ['Shunya', 'm-alan-keary'],
        ['production LUSA', 'm-innes-strachan'],
      ]) {
        await p.locator('#find').fill(query);
        assert(await p.locator('#people a[href="network.html#' + id + '"]').count());
      }
      await p.locator('#find').fill('Bill Whelan');
      await enter(directory.locator('a').first());
      await p.locator('#cards details[open]').waitFor();
      assert.deepEqual(await p.locator('.when').allTextContents(), ['Joined 1980 · Left 1981', '1983-04-16']);
      await enter(p.locator('#browse'));
      assert.equal(await p.locator('#find').inputValue(), 'Bill Whelan');
      await p.locator('#clear').click();
      await p.goto(base + 'musicians.html#m-innes-strachan');
      await p.waitForURL(base + 'network.html#m-innes-strachan');
      await p.reload();
      await p.locator('#cards details[open]').waitFor();
      assert.match(await p.locator('.timeline').innerText(), /Live line-up/);
      assert.match(await p.locator('.timeline').innerText(), /Recording credit/);
      await p.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }),
      );
      await enter(p.locator('#copy'));
      assert.equal(await p.locator('#message input').inputValue(), base + 'network.html#m-innes-strachan');
      await fits();
      await p.goto(base + 'musicians.html#missing');
      await p.locator('#missing').waitFor();
      await p.emulateMedia({ colorScheme: 'light' });
      if (width === 355) {
        // Compare every rendered credit and its evidence with the archive, without network requests.
        const failures = await p.evaluate(() => {
          const a = buildArchive(musicianArchive, bands),
            errors = [];
          const date = (r) => r.at || r.start || r.end || 'z';
          for (const [id, records] of a.byPerson) {
            history.replaceState(null, '', '#' + id);
            window.dispatchEvent(new PopStateEvent('popstate'));
            const entries = [...document.querySelectorAll('.timeline li')];
            const expected = [...records].sort((x, y) => date(x).localeCompare(date(y)));
            if (
              document.querySelector('#cards details[open]').dataset.id !== id ||
              entries.length !== records.length ||
              document.documentElement.scrollWidth > innerWidth + 1
            )
              errors.push(id);
            expected.forEach((r, i) => {
              const li = entries[i];
              const values = [
                a.acts.get(r.act),
                creditTypes[r.type],
                r.scope,
                r.at,
                r.start,
                r.end,
                ...[...r.roles, ...r.instruments].map(creditLabel),
              ].filter(Boolean);
              if (
                !li ||
                values.some((v) => !li.textContent.includes(v)) ||
                r.sources.some(
                  (k) =>
                    ![...li.querySelectorAll('.refs a')].some(
                      (l) => l.getAttribute('href') === a.sources[k].url,
                    ),
                )
              )
                errors.push(id);
            });
          }
          return errors;
        });
        assert.deepEqual(failures, []);
      }
      await p.goto(base + 'network.html#related-barrule');
      await p.locator('#drawing circle').first().waitFor();
      await fits();
      const from = p.getByRole('searchbox', { name: 'Explore from' });
      const suggestions = p.locator('#lookupResults');
      await from.fill('imar');
      await suggestions.getByText('Ímar', { exact: true }).waitFor();
      assert.equal(new URL(p.url()).hash, '#related-barrule');
      await from.press('ArrowDown');
      await p.keyboard.press('Enter');
      await p.waitForURL(base + 'network.html#9115129-imar');
      await from.fill('unknown-name-123');
      assert.match(await p.locator('#lookupStatus').innerText(), /No matches/);
      await from.press('Escape');
      assert.equal(await from.inputValue(), 'Ímar');
      await from.fill('adam rh');
      await suggestions.getByRole('button', { name: /Adam Rhodes/ }).click();
      await p.waitForURL(base + 'network.html#m-adam-rhodes');
      await from.fill('barru');
      await from.press('Enter');
      await p.waitForURL(base + 'network.html#related-barrule');
      assert.equal(await suggestions.locator('button').count(), 0);
      const dot = (id) => p.locator('#drawing [data-id="' + id + '"] circle.hit').first();
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.goto(base + 'network.html#m-brian-finnegan');
      await dot('brian-finnegan').waitFor();
      await dot('the-outside-track').waitFor();
      assert(await dot('39528-flook').count());
      await p.goto(base + 'network.html#related-barrule');
      await dot('m-adam-rhodes').click();
      assert(await dot('9115129-imar').count());
      assert(await dot('related-barrule').count());
      const expandedUrl = p.url();
      await p.reload();
      await dot('9115129-imar').click();
      assert(await p.locator('#cards details[open][data-id="9115129-imar"]').count());
      await dot('m-adam-rhodes').click();
      assert.equal(await dot('9115129-imar').count(), 0);
      await enter(p.locator('#undo'));
      assert(await dot('9115129-imar').count());
      await enter(p.locator('#undo'));
      assert.equal(p.url(), expandedUrl);
      // Grow several branches, untangle the resulting view and undo exactly.
      await p.goto(base + 'network.html?open=related-barrule,m-adam-rhodes,10174995-mec-lir#related-barrule');
      const positions = () =>
        p
          .locator('#drawing [data-id]')
          .evaluateAll((nodes) => nodes.map((n) => [n.dataset.id, n.getAttribute('transform')]));
      const original = await positions(),
        url = p.url();
      const measureCrossings = () =>
        p.evaluate(() => {
          const pairs = [...document.querySelectorAll('#drawing line[stroke="transparent"]')];
          const pts = new Map(),
            edges = [];
          for (const l of pairs) {
            for (const i of [1, 2])
              pts.set(l.id + i + '-' + edges.length, {
                x: l['x' + i].baseVal.value,
                y: l['y' + i].baseVal.value,
              });
            edges.push({ a: '1-' + edges.length, b: '2-' + edges.length });
          }
          return crossingPairs(pts, edges).length;
        });
      const initialCrossings = await measureCrossings();
      await p.locator('#expand').click();
      await p.locator('#improve').click();
      assert((await measureCrossings()) < initialCrossings);
      assert.equal(p.url(), url);
      assert.equal(await p.locator('#cards details').count(), original.length);
      await p.locator('#undo').click();
      assert.deepEqual(await positions(), original);
      await fits();
      await p.keyboard.press('Escape');
      await p.goto(expandedUrl);
      await p.locator('#route').click();
      assert(await p.locator('#improve').isHidden());
      await p.locator('#to').fill('Ímar');
      assert.match(await p.locator('#result').innerText(), /^2 links/);
      await p.locator('#mode').selectOption('shared');
      assert.equal(await p.locator('#rows li').count(), 1);
      const sharedUrl = p.url();
      await enter(p.locator('#skip'));
      assert.equal(p.url(), sharedUrl);
      assert(await p.locator('#connections').evaluate((n) => n === document.activeElement));
      await enter(p.locator('#rows button').last());
      assert.match(await p.locator('#evidence').innerText(), /Adam Rhodes/);
      assert((await p.locator('#evidence a[href^="https:"]').count()) >= 2);
      await p.reload();
      assert.equal(await p.locator('#mode').inputValue(), 'shared');
      await p.locator('#expand').click();
      await p.locator('#filters summary').click();
      await p.locator('#role').selectOption('recording');
      assert.match(await p.locator('#result').innerText(), /No documented path/);
      await fits();
      await p.keyboard.press('Escape');
      await p.locator('#reset').click();
      await p.locator('#whole').click();
      assert((await p.locator('#rows li').count()) > 240);
      await fits();
      assert.equal(await p.locator('#cards details').count(), 340); // 69 mapped acts, 4 related acts and 267 people.
      await p.locator('#grow').click();
      await p.locator('#mode').selectOption('shared');
      await dot('9115129-imar').click();
      assert((await p.locator('#cards details').count()) > 5);
      await p.locator('#improve').click();
      assert(await p.locator('#message').innerText());
      await fits();
      // Simulate leaving a tab open overnight and returning after a date expires.
      const nextDay = async () => {
        await p.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'));
        await p.evaluate(() => window.dispatchEvent(new Event('pageshow')));
      };
      await p.goto(base + 'map.html?period=12m');
      await p.waitForSelector('.pin');
      assert.equal(await p.locator('#period').inputValue(), '12m');
      const hasToday = () =>
        p.evaluate(() => window.events.some((g) => g.rows.some((r) => r[0] === '2026-12-20')));
      assert(await hasToday());
      await nextDay();
      assert(!(await hasToday()));
      await p.goto(base + 'about.html');
      assert.doesNotMatch(await p.locator('#sources').textContent(), /2026-12-20|2026-05-28/);
      assert.match(await p.locator('#sources').textContent(), /2026-12-28/);
      await openExample('stages');
      await p.waitForSelector('#drawing [data-id="8564714-talisk"]');
      assert.equal(await p.locator('#drawing [data-id]').count(), 11);
      const distances = await p.locator('#drawing line:not([stroke="transparent"])').evaluateAll((lines) =>
        lines
          .map((l) => ({
            w: Number(l.getAttribute('stroke-width')),
            d: Math.hypot(l.x1.baseVal.value - l.x2.baseVal.value, l.y1.baseVal.value - l.y2.baseVal.value),
          }))
          .sort((a, b) => b.w - a.w),
      );
      const sum = (xs) => xs.reduce((s, x) => s + x.d, 0);
      assert(distances[0].w > 2 * distances.at(-1).w);
      assert(sum(distances.slice(0, 5)) < sum(distances.slice(5)));
      await p.selectOption('#limit', '5');
      assert.equal(await p.locator('#drawing [data-id]').count(), 6);
      await p.selectOption('#limit', '0');
      assert((await p.locator('#drawing [data-id]').count()) > 26);
      assert(
        await p
          .locator('#drawing [data-id]')
          .evaluateAll((nodes) =>
            nodes.every((n) => n.querySelector('circle[fill="var(--band)"],circle[fill="var(--gray)"]')),
          ),
      );
      await fits();
      await p.goto(base + '#capercaillie');
      await p.locator('#stagesAct').click();
      await p.waitForURL('**/stages.html#capercaillie');
      assert.equal(await p.locator('#from').inputValue(), 'Capercaillie');
      await fits();
      await p.goto(base + '#related-rant');
      assert.match(await p.locator('#info').innerText(), /22 past bills/);
      await fits();
      await p.goto(base + 'stages.html?mode=both#knockengorroch');
      assert.equal(await p.locator('#from').inputValue(), 'Knockengorroch');
      assert.match(await p.locator('#cards>details').first().textContent(), /Previous performers.*MAL/s);
      await fits();
      await p.goto(base + 'festivals.html?favourites=mal-harp');
      await p.locator('#ranked .festival').filter({ hasText: 'Knockengorroch' }).first().waitFor();
      await fits();
      await p.goto(base + '#8564714-talisk');
      assert.match(await p.locator('#info').innerText(), /173 past bills/);
      await p.waitForSelector('#sound-photo img');
      await p.locator('#stageSummary>details>summary').click();
      await p.locator('#stageSummary .stage-rank summary').first().click();
      await p.waitForSelector('#stageSummary .bill');
      await fits();
      await p.locator('#stagesLink').click();
      await p.waitForURL('**/stages.html#8564714-talisk');
      await p.locator('#rows button[aria-label]').first().click();
      assert.match(await p.locator('#evidence').textContent(), /after decay/);
      await fits();
      const dots = p.locator('#drawing [data-id]');
      const size = await dots.count();
      assert(size > 1);
      await p.locator('#cards>details').first().getByRole('button', { name: 'Collapse' }).click();
      assert.equal(await dots.count(), 1);
      await p.locator('#undo').click();
      assert.equal(await dots.count(), size);
      await p.locator('#mode').selectOption('both');
      await p.waitForSelector('#drawing [data-id="skye-live"]');
      await p.goto(base + 'stages.html?mode=both#fynefest');
      assert.match(
        await p.locator('#cards>details').first().textContent(),
        /Previous performers.*Copper Dogs/s,
      );
      await fits();
      assert.equal(await p.locator('#geo').getAttribute('href'), 'map.html?festival=fynefest');
      await enter(p.locator('#festivalLink'));
      await p.waitForSelector('#spotlight .festival');
      assert.equal(await p.locator('.switch a').count(), 4);
      await enter(p.locator('#geo'));
      await p.waitForSelector('.chosen .title');
      assert.match(await p.locator('.chosen .title').innerText(), /FyneFest/);
      await openExample('find-festivals');
      await p.waitForSelector('.matrix');
      await fits();
      const cell = p.locator('.matrix button[aria-label^="Skye Live · Talisk"]');
      await enter(cell);
      await p.waitForSelector('#evidence .act-photo img');
      assert.match(await p.locator('#evidence').innerText(), /2025/);
      assert(await p.locator('#evidence a[href^="https://"]').count());
      await enter(p.locator('#geo'));
      await p.waitForSelector('.chosen .title');
      assert.match(await p.locator('.chosen .title').innerText(), /Skye Live/);
      assert(await p.locator('.pin.active').count());
      await enter(p.locator('#festivalLink'));
      await p.waitForSelector('#spotlight #result-skye-live');
      assert.equal(await p.locator('.festival-picks button[aria-label]').count(), 3);
      await enter(p.locator('#result-tiree .row a').first());
      await p.locator('#summary').filter({ hasText: 'Previous location only' }).waitFor();
      assert.equal(await p.locator('.chosen').count(), 0);
      await enter(p.locator('#festivalLink'));
      await p.waitForSelector('#spotlight #result-tiree');
      assert.match(await p.locator('#mapped').getAttribute('href'), /favourites=.*matches=1/);
      await enter(p.locator('#mapped'));
      await p.waitForSelector('#festivalMatches a');
      assert(await p.locator('#onlyMatches').isChecked());
      assert(await p.evaluate(() => events.length > 0 && events.every((g) => g.type === 'festival')));
      await fits();
      await p.goto(base + 'festivals.html');
      const fav = p.locator('#picks input');
      await fav.fill('Vulfpeck');
      assert.equal(await p.locator('.festival-options button').count(), 0);
      await fav.fill('Skye Live');
      await fav.press('Enter');
      assert(await p.locator('#ranked .festival').count());
      await fits();
      await enter(p.getByRole('button', { name: 'Clear all' }));
      assert.equal(await p.locator('#ranked .festival').count(), 0);
      // Inspecting a third act must leave the original comparison intact.
      const pair = '8564714-talisk,9115129-imar';
      await p.goto(base + 'festivals.html?favourites=' + pair);
      await enter(p.locator('#sound'));
      await p.waitForSelector('#field [data-act]');
      assert.equal(new URL(p.url()).hash, '');
      await p.locator('#artist').selectOption('blazin-fiddles');
      const favouritesOf = async (selector) =>
        new URL(await p.locator(selector).getAttribute('href'), base).searchParams.get('favourites');
      assert.equal(await favouritesOf('#festivalLink'), pair);
      assert.equal(await favouritesOf('#festivalAct'), pair + ',blazin-fiddles');
      await enter(p.locator('#networkLink'));
      await p.waitForSelector('#cards details');
      assert.equal(new URL(p.url()).hash, '#blazin-fiddles');
      assert.equal(await favouritesOf('#festivalLink'), pair);
      await enter(p.locator('#stagesLink'));
      await p.waitForURL('**/stages.html?**#blazin-fiddles');
      await p.waitForSelector('#cards details');
      assert.equal(new URL(p.url()).hash, '#blazin-fiddles');
      await enter(p.locator('#geo'));
      await p.waitForSelector('.pin');
      assert.equal(new URL(p.url()).searchParams.get('acts'), 'blazin-fiddles');
      assert.equal(await p.locator('#onlyMatches').isChecked(), false);
      await enter(p.locator('#festivalLink'));
      await p.waitForSelector('#picks .festival-picks button[aria-label]');
      assert.equal(new URL(p.url()).searchParams.get('favourites'), pair);
      await p.reload();
      assert.equal(await p.locator('.festival-picks button[aria-label]').count(), 2);
      for (const page of ['network.html', 'stages.html', 'network.html#m-adam-rhodes']) {
        await p.goto(base + page);
        await p.waitForSelector('#cards details');
        assert(
          (await tabs()).every((url) => !/[?#]/.test(url)),
          page,
        );
      }
      await p.goto(base + '?regions=&private=SECRET#8564714-talisk');
      assert.equal(await p.locator('#toMap').getAttribute('href'), 'map.html?acts=8564714-talisk&fit=1');
      await p.goto(base + 'map.html?regions=01&period=12m&centre=55,-3&radius=25&query=SECRET');
      await p.waitForSelector('#picker summary');
      assert.equal(await p.locator('#sound').getAttribute('href'), './?regions=01');
      assert((await tabs()).every((url) => !/period|centre|radius|SECRET|view=/.test(url)));
      await p.goto(base + '#planxty');
      const shortcut = p.locator('#festivalAct');
      assert.equal(
        await p.locator('#festivalLink').getAttribute('href'),
        'festivals.html?favourites=planxty',
      );
      await shortcut.click();
      await p.waitForSelector('.festival-picks button[aria-label]');
      assert.match(await p.locator('#count').innerText(), /No historical matches/);
      await p.goBack();
      await p.locator('#artist').selectOption('8564714-talisk');
      assert.match(await shortcut.innerText(), /Find festivals for Talisk/);
      await fits();
      await enter(shortcut);
      const chips = p.locator('.festival-picks button[aria-label]');
      await chips.first().waitFor();
      assert.equal(await chips.count(), 1);
      assert.equal(new URL(p.url()).searchParams.get('favourites'), '8564714-talisk');
      assert(await p.locator('#ranked .festival').count());
      await fav.fill('Elephant Sessions');
      await fav.press('Enter');
      const shared = p.url();
      assert.equal(await chips.count(), 2);
      await p.goBack();
      await p.waitForSelector('#festivalAct');
      assert.equal(await p.locator('#artist').inputValue(), '8564714-talisk');
      await p.goto(shared);
      await chips.first().waitFor();
      assert.equal(await chips.count(), 2);
      await fits();
      await p.goto(base + '#related-vulfpeck');
      await p.waitForURL('**/stages.html#related-vulfpeck');
      await p.waitForSelector('#cards [href="network.html#related-vulfpeck"]');
      await p.waitForSelector('#cards .act-photo img');
      requests = 0;
      await p.goto(base + 'network.html#m-adam-rhodes');
      await p.waitForSelector('#cards details[open] .timeline');
      assert.equal(requests, 0);
      await p.goto(base + 'network.html#m-mohsen-amini');
      const portrait = p.getByRole('button', { name: 'Enlarge photo of Mohsen Amini' });
      await portrait.waitFor();
      await fits();
      await portrait.press('Enter');
      await p.waitForSelector('dialog[open] img');
      await fits();
      await p.keyboard.press('Escape');
      await portrait.waitFor();
      assert(await portrait.evaluate((el) => el === document.activeElement));
      assert.equal(requests, 1);
      await p.goto(base + 'network.html#3489411-niteworks');
      const groupPhoto = p.getByRole('button', { name: 'Enlarge photo of Niteworks' });
      await groupPhoto.click();
      await p.waitForSelector('dialog[open] img[alt="Niteworks"]');
      await p.locator('dialog button').click();
      await groupPhoto.waitFor();
      assert.equal(await p.locator('.act-photo').count(), 1);
      await fits();
      await p.goto(base + 'network.html#5502348-elephant-sessions');
      await p.waitForSelector('.act-photo img[alt="Elephant Sessions"]');
      const member = p.locator('.member-photo button:has(img[alt="Euan Smillie"])').first();
      await member.click();
      await p.waitForSelector('dialog[open] img[alt="Euan Smillie"]');
      assert.equal(await p.locator('dialog[open] figcaption a').count(), 2);
      await p.keyboard.press('Escape');
      await member.waitFor();
      await fits();
      await p.goto(base + 'network.html#m-angus-lyon');
      const frame = p.locator('.portrait .framed');
      await frame.waitFor();
      assert.equal(await frame.evaluate((el) => el.clientWidth), 96);
      await frame.click();
      await p.waitForSelector('dialog[open] img[alt="Angus Lyon (left)"]');
      await p.keyboard.press('Escape');
      broken = true;
      const failed = p.waitForResponse('https://upload.wikimedia.org/**');
      await p.goto(base + 'network.html#m-dougie-maclean');
      await failed;
      await p.waitForSelector('[data-id="m-dougie-maclean"] .timeline li');
      assert.equal(await p.locator('#cards .portrait').count(), 0);
      assert.equal(errors.length, 0);
      console.log('Passed at width', width);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
