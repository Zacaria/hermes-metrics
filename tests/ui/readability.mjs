import { makePage, open, run, assert, eachView, overflows, frenchIn } from './render.mjs';

// A selected button must be readable with the dashboard variables, where --foreground is transparent.
const contrast = () => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = c;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  };
  const light = (c) => {
    const [r, g, b] = c.map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return [
    ...document.querySelectorAll(
      '.hm-period button[aria-pressed=true],.hm-subviews button[aria-pressed=true]',
    ),
  ].map((n) => {
    const s = getComputedStyle(n),
      bg = rgba(s.backgroundColor),
      [a, b] = [light(rgba(s.color)), light(bg)].sort((x, y) => y - x);
    return { text: n.textContent, opaque: bg[3] === 255, ratio: (a + 0.05) / (b + 0.05) };
  });
};

async function dimensions(width) {
  const { page, errors } = await makePage({ width });
  try {
    await open(page);
    if (width <= 900)
      assert.equal(await page.locator('.hm-mobile-project').getAttribute('open'), null);
    await eachView(page, async (view, sub) => {
      assert.equal(await overflows(page), false, view + ' horizontal overflow');
      // Height and heading limits apply to what a tab shows first.
      if (!sub || sub === 'By model' || sub === 'List') {
        const size = await page.evaluate(() => ({
          height: document.documentElement.scrollHeight,
          heading: document.querySelector('#hm-panel h2').getBoundingClientRect().top,
        }));
        assert(size.height <= (width === 1280 ? 1400 : 4000), view + ' height ' + size.height);
        if (width === 1280)
          assert(size.heading <= 130, view + ' heading starts at ' + size.heading);
      }
      if (width === 390) {
        const small = await page
          .locator(
            '#hm-panel button:not(.hm-cal-cell):not(.hm-card-id):visible, #hm-panel select:visible, #hm-panel input:visible',
          )
          .evaluateAll((nodes) =>
            nodes
              .map((n) => ({ text: n.textContent, height: n.getBoundingClientRect().height }))
              .filter((t) => t.height < 43.99),
          );
        assert.deepEqual(small, [], view);
      }
    });
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

await run([
  ...[
    [false, 'en'],
    [true, 'en'],
    [true, 'fr'],
  ].map(([desktop, language]) => [
    'hourly costs expose every value, ' + (desktop ? 'desktop ' : 'web ') + language,
    async () => {
      const edit = (name, data) => {
        if (name === 'insights') {
          const day = data.period.start + 86400;
          data.facts.rows = [
            [day, 5, 0, 0, 1000, 500, 0, 0, 1.25, 0, 1],
            [day, 6, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [day, 7, 0, 0, 1000, 0, 0, 0, null, null, 1],
          ];
        }
      };
      const { page, errors } = await makePage({ desktop, language, width: 390, server: { edit } });
      try {
        await open(page, (desktop ? '/#/usage?' : '/?') + 'tab=costs&view=hours&days=7');
        const fr = language === 'fr',
          chart = page.locator('.hm-hours');
        await chart.waitFor();
        const snapshot = await chart.ariaSnapshot();
        assert.match(snapshot, fr ? /list "Heures"/ : /list "Hours"/);
        const items = chart.getByRole('listitem');
        assert.equal(await items.count(), 24);
        const names = await items.evaluateAll((nodes) =>
          nodes.map((n) => n.getAttribute('aria-label')),
        );
        for (let hour = 0; hour < 24; hour++) {
          const time = String(hour).padStart(2, '0') + ':00',
            name = names[hour];
          assert(name.startsWith(time + ' · '), name);
          assert(snapshot.includes('listitem "' + name + '"'), name);
        }
        assert.equal(
          names[5],
          fr ? '05:00 · coût : $1,25 · tokens : 1,5k' : '05:00 · cost: $1.25 · tokens: 1.5K',
        );
        assert.equal(
          names[6],
          fr ? '06:00 · coût : $0,00 · tokens : 0' : '06:00 · cost: $0.00 · tokens: 0',
        );
        assert.equal(
          names[7],
          fr
            ? '07:00 · coût : non mesuré · tokens : 1k'
            : '07:00 · cost: not measured · tokens: 1K',
        );
        assert.equal(
          names[0],
          fr ? '00:00 · coût : non mesuré · tokens : 0' : '00:00 · cost: not measured · tokens: 0',
        );
        assert.equal(
          await items.nth(5).getAttribute('title'),
          fr ? '05:00 · $1,25 · 1,5k tokens' : '05:00 · $1.25 · 1.5K tokens',
        );
        assert.equal(await items.nth(5).getAttribute('tabindex'), '0');
        assert.equal(await overflows(page), false);
        assert.deepEqual(errors, []);
        console.log(snapshot);
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'selected buttons are readable',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        const found = await page.evaluate(contrast);
        assert(found.length >= 2, 'selected buttons');
        for (const b of found) assert(b.opaque && b.ratio >= 4.5, JSON.stringify(b));
      } finally {
        await page.close();
      }
    },
  ],
  // The desktop app's card colour is a 5 % veil over the page: as a text colour it is invisible.
  ...[
    ['light', '#fcfcfc', '#000', '#171719'],
    ['dark', '#171719', '#fff', '#f2f2f2'],
  ].map(([theme, background, veil, text]) => [
    'selected buttons are readable in the desktop app, ' + theme,
    async () => {
      const { page } = await makePage({ desktop: true });
      try {
        await open(page, '/#/usage?days=7');
        await page.addStyleTag({
          content: `:root{--portal-page-background:${background};--ui-bg-card:color-mix(in srgb,${veil} 5%,transparent);--ui-text-primary:${text}}`,
        });
        const found = await page.evaluate(contrast);
        assert(found.length >= 2, 'selected buttons');
        for (const b of found) assert(b.opaque && b.ratio >= 4.5, JSON.stringify(b));
      } finally {
        await page.close();
      }
    },
  ]),
  ...[1280, 390, 320].map((width) => [width + 'px: every view fits', () => dimensions(width)]),
  [
    'no French in any view',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        let views = 0;
        await eachView(page, async (view) => {
          assert.deepEqual(await frenchIn(page), [], view);
          views++;
        });
        assert.equal(views, 14);
        // The chart tooltip is only written on hover.
        await page.getByRole('button', { name: 'Duration and cost', exact: true }).click();
        const box = await page.locator('.hm-dots .hm-svg').boundingBox(),
          tip = page.locator('.hm-dots .hm-tooltip');
        for (let y = box.y + 4; y < box.y + box.height && (await tip.isHidden()); y += 12)
          for (let x = box.x + 4; x < box.x + box.width && (await tip.isHidden()); x += 12) {
            await page.mouse.move(x, y);
            await page.evaluate(() => new Promise(requestAnimationFrame));
          }
        assert.equal(await tip.isVisible(), true, 'dot tooltip');
        assert.deepEqual(await frenchIn(page), []);
      } finally {
        await page.close();
      }
    },
  ],
]);
