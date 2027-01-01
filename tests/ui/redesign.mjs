import { fixture, makePage, open, run, assert, params, units } from './render.mjs';

await run([
  [
    'level glyphs, tab icons and accessible savings count',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        assert.equal(
          await page.locator('.hm-desktop-project .hm-rack-figures .hm-level').count(),
          3,
        );
        assert.match(
          await page
            .locator('.hm-desktop-project .hm-level-counts')
            .first()
            .getAttribute('aria-label'),
          /^\d+ simple, \d+ medium, \d+ hard$/,
        );
        for (const tab of ['Costs', 'Quotas', 'Context', 'Models', 'Savings', 'Tasks'])
          assert.equal(
            await page
              .getByRole('tab', { name: new RegExp('^' + tab) })
              .locator('svg[aria-hidden=true]')
              .count(),
            1,
          );
        await page.getByRole('tab', { name: /^Savings/ }).click();
        assert.equal(await page.locator('.hm-lead-list li .hm-lead-icon svg').count(), 3);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'task sort toggles raw values, URL, and missing last',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, data) => {
            if (name === 'summary') {
              const idx = data.task_columns.indexOf('cost_usd');
              data.tasks[0][idx] = null;
            }
          },
        },
      });
      try {
        await open(page, '/?tab=tasks');
        const cost = page.getByRole('columnheader', { name: /^Cost/ });
        assert.equal(await cost.getAttribute('aria-sort'), 'descending');
        await cost.getByRole('button').click();
        assert.equal(params(page).get('sort'), 'cost');
        assert.equal(params(page).get('dir'), 'asc');
        assert.equal(await cost.getAttribute('aria-sort'), 'ascending');
        await page.getByRole('button', { name: /Show \d+ more/ }).click();
        const missing = page.locator('.hm-task-group').filter({ hasText: 'not measured' });
        assert.equal(await missing.count(), 1);
        assert.match(
          (await missing.locator('tr td:last-child').allTextContents()).at(-1),
          /not measured/,
        );
        await cost.getByRole('button').click();
        assert.match(
          (await missing.locator('tr td:last-child').allTextContents()).at(-1),
          /not measured/,
        );
        assert.equal(params(page).get('dir'), 'desc');
      } finally {
        await page.close();
      }
    },
  ],
  [
    'each table exposes reversible sort controls',
    async () => {
      for (const url of [
        '/?tab=costs&view=models',
        '/?tab=costs&view=projects',
        '/?tab=models',
        '/?tab=tasks&view=list',
        '/?tab=tasks&view=profiles',
        '/?tab=tasks&view=subagents',
      ]) {
        const { page } = await makePage();
        try {
          await open(page, url);
          if (url.includes('subagents')) await page.getByText('See exact values').click();
          const headers = page.locator('#hm-panel table th');
          assert(await headers.count(), url);
          for (let i = 0; i < (await headers.count()); i++) {
            const head = headers.nth(i),
              button = head.locator('button');
            if (!(await button.count())) continue;
            await button.click();
            const a = await head.getAttribute('aria-sort');
            assert(['ascending', 'descending'].includes(a), url);
            await button.click();
            assert.notEqual(await head.getAttribute('aria-sort'), a, url);
          }
        } finally {
          await page.close();
        }
      }
    },
  ],
  [
    'mobile card sorting controls and text direction',
    async () => {
      const { page } = await makePage({ width: 390 });
      try {
        await open(page, '/?tab=tasks');
        const bar = page.locator('.hm-sortbar');
        await bar.locator('select').selectOption({ label: 'Task' });
        assert.equal(params(page).get('sort'), 'task');
        assert.equal(params(page).get('dir'), 'asc');
        await bar.getByRole('button').click();
        assert.equal(params(page).get('dir'), 'desc');
      } finally {
        await page.close();
      }
    },
  ],
  [
    'the six views fit a phone without scrolling',
    async () => {
      for (const width of [390, 320]) {
        const { page } = await makePage({ width });
        try {
          await open(page);
          const box = await page
            .locator('.hm-tabs')
            .evaluate((n) => [n.scrollWidth, n.clientWidth]);
          assert.ok(box[0] <= box[1], width + ': ' + box);
          for (const tab of await page.getByRole('tab').all()) {
            const b = await tab.boundingBox();
            assert.ok(b.x >= 0 && b.x + b.width <= width && b.height >= 44);
          }
        } finally {
          await page.close();
        }
      }
    },
  ],
  [
    'level counts in thousands stay on one line inside the project list',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        const bad = await page
          .locator('.hm-desktop-project .hm-level-counts')
          .first()
          .evaluate((n) => {
            const cells = [...n.children],
              texts = ['4,190', '1,462', '12.3K'];
            cells.forEach((c, i) => {
              c.querySelector('b').textContent = texts[i];
            });
            return {
              heights: cells.map(
                (c) =>
                  c.querySelector('b').getClientRects().length +
                  ':' +
                  Math.round(c.querySelector('b').getBoundingClientRect().height),
              ),
              over: n.scrollWidth - n.clientWidth,
            };
          });
        assert.ok(bad.over <= 0, 'overflow ' + bad.over);
        assert.equal(new Set(bad.heights).size, 1);
        assert.ok(Number(bad.heights[0].split(':')[1]) < 24, bad.heights[0]);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'project column: whole names, one title, figures of the period',
    async () => {
      const name = 'Homelab Administration of the fictional house';
      const { page } = await makePage({
        server: {
          edit: (n, data) => {
            if (n === 'summary') data.projects[0].name = name;
          },
        },
      });
      try {
        await open(page);
        const rack = page.locator('.hm-desktop-project .hm-rack');
        assert.equal(await page.locator('h1:visible').count(), 1);
        const broken = await rack.locator('.hm-strip strong').evaluateAll((nodes) =>
          nodes.flatMap((n) => {
            const t = n.firstChild;
            return [...t.data.matchAll(/\S+/g)]
              .filter((m) => {
                const r = document.createRange();
                r.setStart(t, m.index);
                r.setEnd(t, m.index + m[0].length);
                return r.getClientRects().length > 1;
              })
              .map((m) => m[0]);
          }),
        );
        assert.deepEqual(broken, []);
        assert.equal(
          await rack
            .getByText(name, { exact: true })
            .evaluate((n) => n.scrollWidth <= n.clientWidth),
          true,
        );
        const total = fixture('summary').levels_total;
        assert.deepEqual(
          (await rack.locator('.hm-rack-figures b').allTextContents()).map((x) =>
            x.replace(/,/g, ''),
          ),
          ['simple', 'medium', 'hard'].map((l) => String(total[l])),
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'a cut task title shows whole on hover and keyboard focus',
    async () => {
      const title = 'A fictional task with a deliberately long title '.repeat(6).trim();
      const { page } = await makePage({
        server: {
          edit: (n, data) => {
            if (n === 'summary') data.tasks[0][data.task_columns.indexOf('title')] = title;
          },
        },
      });
      try {
        await open(page, '/?tab=tasks');
        const expand = page.locator('#hm-panel .hm-expand');
        if (await expand.count()) await expand.click();
        const label = page
          .locator('.hm-task-label')
          .filter({ hasText: 'deliberately long' })
          .first();
        const m = await label.evaluate((n) => ({
          cut: n.scrollHeight > n.clientHeight,
          share: n.closest('td').offsetWidth / n.closest('table').offsetWidth,
        }));
        assert(m.cut && m.share >= 0.3, JSON.stringify(m));
        for (const act of ['hover', 'focus']) {
          await label[act]();
          await page.waitForFunction(
            (t) =>
              [...document.querySelectorAll('[role=tooltip],.hm-tip')].some((n) =>
                n.textContent.includes(t),
              ),
            title,
          );
          await page.keyboard.press('Escape');
          await page.mouse.move(0, 0);
        }
      } finally {
        await page.close();
      }
    },
  ],
]);
