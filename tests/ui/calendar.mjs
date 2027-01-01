import { makePage, open, run, assert, overflows, params } from './render.mjs';

await run([
  [
    'year grid, labels, quantiles, metric and keyboard',
    async () => {
      const { page, errors } = await makePage({
        server: {
          edit: (name, d) => {
            if (name === 'insights')
              d.facts.rows.forEach((r, i) => {
                r[8] = i === 0 ? 100000 : i + 1;
                r[4] = i + 1;
              });
          },
        },
      });
      try {
        await open(page, '/?tab=costs&view=calendar&days=7');
        const grid = page.locator('.hm-cal-wide');
        assert.equal(await grid.locator('.hm-cal-week').count(), 53);
        assert.equal(await grid.locator('.hm-cal-cell').count(), 371);
        assert.match(await grid.locator('.hm-cal-weekdays').innerText(), /Mon.*Wed.*Fri/s);
        assert.match(await grid.locator('.hm-cal-weeks').innerText(), /Dec/);
        const classes = await grid
          .locator('.hm-cal-cell')
          .evaluateAll((ns) => [
            ...new Set(ns.map((n) => [...n.classList].find((c) => /^hm-cal-[0-4]$/.test(c)))),
          ]);
        assert.equal(classes.length, 5);
        assert.match(
          await page.locator('.hm-cal-summary').innerText(),
          /Year total:.*Busiest day:/,
        );
        assert.equal(
          await grid.locator('button[tabindex="0"]').getAttribute('data-day'),
          await grid.locator('button').last().getAttribute('data-day'),
        );
        const first = grid.locator('button').first();
        await first.focus();
        const before = await first.getAttribute('data-day');
        await page.keyboard.press('ArrowRight');
        assert.notEqual(await page.locator(':focus').getAttribute('data-day'), before);
        const colorsBefore = await grid
          .locator('.hm-cal-cell')
          .evaluateAll((ns) => ns.map((n) => n.className).join(','));
        await page.getByRole('button', { name: 'Tokens', exact: true }).click();
        const colorsAfter = await grid
          .locator('.hm-cal-cell')
          .evaluateAll((ns) => ns.map((n) => n.className).join(','));
        assert.notEqual(colorsBefore, colorsAfter);
        assert.match(await page.locator('.hm-cal-summary').innerText(), /tokens/);
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'outside day filters Costs and offers a longer period on Tasks',
    async () => {
      const { page } = await makePage();
      try {
        await open(page, '/?tab=costs&view=calendar&days=7');
        const day = page.locator('.hm-cal-wide button').first(),
          key = await day.getAttribute('data-day');
        await day.click();
        assert.equal(params(page).get('day'), key);
        assert.doesNotMatch(await page.locator('.hm-answer').innerText(), /No usage/);
        await page.getByRole('tab', { name: 'Tasks' }).click();
        assert.match(await page.locator('.hm-outside').innerText(), /outside the last 7 days/);
        const next = page.locator('.hm-outside button');
        assert.equal(await next.innerText(), 'Show the last 30 days');
        await next.click();
        assert.equal(params(page).get('day'), key);
        assert.equal(params(page).get('days'), '30');
      } finally {
        await page.close();
      }
    },
  ],
  ...[390, 320].map((width) => [
    'quarters fit at ' + width,
    async () => {
      const { page } = await makePage({ width });
      try {
        await open(page, '/?tab=costs&view=calendar&days=7');
        assert.equal(await page.locator('.hm-cal-mobile .hm-cal-band').count(), 4);
        assert.equal(await overflows(page), false);
        const sizes = await page
          .locator('.hm-cal-mobile .hm-cal-cell')
          .evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().width));
        assert.equal(sizes.length, 371);
        assert(Math.min(...sizes) >= (width === 390 ? 24 : 18), String(Math.min(...sizes)));
        const tops = await page
          .locator('.hm-cal-mobile .hm-cal-band')
          .first()
          .locator('.hm-cal-column')
          .evaluateAll((ns) => [
            ...new Set(ns.map((n) => Math.round(n.getBoundingClientRect().top))),
          ]);
        assert.equal(tops.length, 1, 'one row of weeks');
        const first = page.locator('.hm-cal-mobile button').first();
        await first.focus();
        const before = await first.getAttribute('data-day');
        await page.keyboard.press('ArrowRight');
        assert.notEqual(await page.locator(':focus').getAttribute('data-day'), before);
      } finally {
        await page.close();
      }
    },
  ]),
]);
