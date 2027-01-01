import { makePage, open, run, assert } from './render.mjs';

await run([
  ...['no-preference', 'reduce'].map((reducedMotion) => [
    'animated loading ' + reducedMotion,
    async () => {
      const { page } = await makePage({ server: { cold: true } });
      try {
        await page.emulateMedia({ reducedMotion });
        await open(page);
        await page.locator('.hm-pending').waitFor();
        assert.match(await page.locator('.hm-pending').innerText(), /Calculating the last 7 days/);
        assert.ok((await page.locator('.hm-sk').count()) > 4);
        const canvas = page.locator('.hm-dither');
        await canvas.waitFor();
        await page.waitForTimeout(300);
        const a = await canvas.evaluate((c) => c.toDataURL());
        await page.waitForTimeout(700);
        const b = await canvas.evaluate((c) => c.toDataURL());
        assert.notEqual(a, b);
        await page.waitForTimeout(1200);
        assert.match(await page.locator('.hm-pending').innerText(), /\d+ s/);
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'arrival, stable refresh, period change and no poll replay',
    async () => {
      const server = { cold: true },
        { page } = await makePage({ server });
      try {
        await page.addInitScript(() => {
          window.hmEnters = 0;
          const original = Element.prototype.animate;
          Element.prototype.animate = function (frames, options) {
            if (this.matches('.hm-figure,.hm-table tbody tr')) window.hmEnters++;
            return original.call(this, frames, options);
          };
        });
        await open(page);
        server.ready = true;
        await page.locator('.hm-dither').waitFor({ state: 'detached', timeout: 12000 });
        await page.waitForTimeout(1000);
        assert.equal(await page.locator('.hm-dither').count(), 0);
        const initial = await page.evaluate(() => window.hmEnters);
        assert.ok(initial > 0);
        assert.equal(
          await page.locator('.hm-figure[style*="transform"],.hm-figure[style*="opacity"]').count(),
          0,
        );
        const y = await page
          .locator('.hm-figure')
          .first()
          .evaluate((n) => n.getBoundingClientRect().y);
        server.delay = 1500;
        await page.getByRole('button', { name: 'Refresh' }).click();
        await page.locator('.hm-busy').waitFor();
        assert.equal(
          await page.locator('#hm-panel [role=status]').innerText(),
          'Loading figures...',
        );
        assert.equal(
          await page
            .locator('.hm-figure')
            .first()
            .evaluate((n) => n.getBoundingClientRect().y),
          y,
        );
        await page.locator('.hm-busy').waitFor({ state: 'detached' });
        assert.equal(await page.evaluate(() => window.hmEnters), initial);
        await page.getByRole('button', { name: '30 d', exact: true }).click();
        await page.locator('.hm-stale').waitFor();
        assert.equal(
          await page
            .locator('.hm-figure')
            .first()
            .evaluate((n) => n.getBoundingClientRect().y),
          y,
        );
        server.delay = 0;
        await page.locator('.hm-busy').waitFor({ state: 'detached' });
        assert.equal(await page.evaluate(() => window.hmEnters), initial);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'warming poll never replays arrival',
    async () => {
      const { page, requests } = await makePage({ server: { stale: true } });
      try {
        await page.addInitScript(() => {
          window.hmEnters = 0;
          const original = Element.prototype.animate;
          Element.prototype.animate = function (f, o) {
            if (this.matches('.hm-figure,.hm-table tbody tr')) window.hmEnters++;
            return original.call(this, f, o);
          };
        });
        await open(page);
        await page.waitForTimeout(1000);
        const initial = await page.evaluate(() => window.hmEnters);
        assert.ok(initial > 0);
        await page.waitForTimeout(5500);
        assert.ok(requests.length >= 4);
        assert.equal(await page.evaluate(() => window.hmEnters), initial);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'empty period and filters',
    async () => {
      const server = {
          edit: (name, d) => {
            if (name === 'insights') d.facts.rows = [];
            else {
              d.overview.tasks = 0;
              d.tasks = [];
            }
          },
        },
        { page } = await makePage({ server });
      try {
        await open(page);
        assert.match(
          await page.locator('.hm-empty').innerText(),
          /No usage recorded in the last 7 days/,
        );
        assert.equal(await page.locator('#hm-panel table').count(), 0);
        await page.getByRole('button', { name: 'Show the last 30 days' }).waitFor();
        server.edit = null;
        await page.goto('http://hm.test/?tab=tasks&days=7&q=unmatched-phrase');
        await page.locator('.hm-empty').waitFor();
        assert.match(await page.locator('.hm-empty').innerText(), /No task matches these filters/);
        assert.equal(await page.locator('#hm-panel table').count(), 0);
        await page.getByRole('button', { name: 'Clear filters' }).click();
        await page.locator('#hm-panel tbody tr').first().waitFor();
      } finally {
        await page.close();
      }
    },
  ],
  [
    'empty sub-agent details never show bare headers',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, d) => {
            if (name === 'insights') d.sessions = [];
          },
        },
      });
      try {
        await open(page, '/?tab=tasks&view=subagents&days=7');
        await page.locator('#hm-subagent-tasks').waitFor();
        await page.getByText('See exact values').click();
        assert.equal(await page.locator('#hm-subagent-tasks table').count(), 0);
        assert.match(
          await page.locator('#hm-subagent-tasks').innerText(),
          /No results for this selection/,
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'error has icon and retry',
    async () => {
      const { page } = await makePage({ server: { status: { insights: 500 } } });
      try {
        await open(page);
        const alert = page.getByRole('alert').filter({ hasText: 'Could not load the cost data:' });
        await alert.waitFor();
        assert.equal(await alert.locator('svg').count(), 1);
        await alert.getByRole('button', { name: 'Retry' }).waitFor();
      } finally {
        await page.close();
      }
    },
  ],
]);
