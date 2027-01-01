import { makePage, open, run, assert, units } from './render.mjs';

const id = 't_1234567890abcdef';
const server = {
  edit: (name, data) => {
    if (name === 'summary') {
      const c = data.task_columns,
        row = data.tasks.find((r) => r[c.indexOf('kind')] === 'card');
      row[c.indexOf('card_id')] = id;
      row[c.indexOf('title')] = 'Fictional copy task';
      data.tasks = [row];
    } else {
      data.leads = [
        {
          id: 'sample',
          key: 'sample',
          text: 'Fictional finding',
          action: 'Check',
          gain_usd: 1,
          filter: {},
        },
      ];
      data.fix = {
        assignee: 'builder',
        cards: { sample: { board: 'fictional', card_id: id, status: 'ready' } },
      };
    }
  },
};
await run([
  ...[false, true].flatMap((desktop) =>
    ['list', 'timeline', 'fix'].map((view) => [
      (desktop ? 'desktop ' : 'web ') + view + ' displays and copies the full ID',
      async () => {
        const { page, errors } = await makePage({ desktop, server });
        try {
          await page.addInitScript(() => {
            window.copied = [];
            Object.defineProperty(navigator, 'clipboard', {
              value: { writeText: async (text) => window.copied.push(text) },
              configurable: true,
            });
            Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
          });
          await open(
            page,
            (desktop ? '/#/usage?' : '/?') +
              (view === 'fix' ? 'tab=leads' : 'tab=tasks&view=' + view),
          );
          const button = page.getByRole('button', { name: 'Copy card ID ' + id });
          await button.waitFor();
          assert.equal(await button.innerText(), '123456');
          assert.equal(await button.locator('svg').count(), 1);
          const width = (await button.boundingBox()).width,
            before = page.url();
          await button.click();
          assert.deepEqual(await page.evaluate(() => window.copied), [id]);
          await page.getByText('Copied', { exact: true }).waitFor();
          assert.equal((await button.boundingBox()).width, width);
          assert.equal(page.url(), before);
          assert.deepEqual(errors, []);
          if (view !== 'fix')
            await page.getByText('Fictional copy task', { exact: true }).first().waitFor();
        } finally {
          await page.close();
        }
      },
    ]),
  ),
  ...['list', 'timeline', 'fix'].map((view) => [
    'phone shows complete card ID without clipping in ' + view,
    async () => {
      const { page } = await makePage({ desktop: true, width: 390, server });
      try {
        await open(page, '/#/usage?' + (view === 'fix' ? 'tab=leads' : 'tab=tasks&view=' + view));
        const b = page.getByRole('button', { name: 'Copy card ID ' + id });
        const geometry = await b.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return {
            visible: r.left >= 0 && r.right <= innerWidth && r.width >= el.scrollWidth - 1,
            overflow: document.documentElement.scrollWidth > innerWidth,
          };
        });
        assert(geometry.visible && !geometry.overflow, JSON.stringify(geometry));
      } finally {
        await page.close();
      }
    },
  ]),
  ...[false, true].flatMap((desktop) =>
    [1280, 1728].flatMap((width) =>
      ['list', 'timeline'].flatMap((view) =>
        [
          'Short title',
          'Rework the onboarding email so that new readers find their first story faster',
        ].map((title) => [
          (desktop ? 'desktop' : 'web') + ' ' + width + ' ' + view + ' row geometry ' + title,
          async () => {
            const data = {
              edit: (name, d) => {
                if (name === 'summary') {
                  const c = d.task_columns,
                    r = d.tasks.find((r) => r[c.indexOf('kind')] === 'card');
                  r[c.indexOf('card_id')] = id;
                  r[c.indexOf('title')] = title;
                  d.tasks = [r];
                }
              },
            };
            const { page } = await makePage({ desktop, width, server: data });
            try {
              await open(page, (desktop ? '/#/usage?' : '/?') + 'tab=tasks&view=' + view);
              const b = page.getByRole('button', { name: 'Copy card ID ' + id });
              await b.waitFor();
              const result = await b.evaluate((el) => {
                const row = el.closest('tr,.hm-gantt-row'),
                  title = el.parentElement.querySelector('.hm-task-label,.hm-gantt-title'),
                  a = el.getBoundingClientRect(),
                  t = title.getBoundingClientRect(),
                  height = row.getBoundingClientRect().height;
                el.style.display = 'none';
                const without = row.getBoundingClientRect().height;
                return {
                  height,
                  without,
                  sameLine: a.top < t.bottom && t.top < a.bottom,
                  apart: t.right <= a.left,
                };
              });
              assert.equal(result.height, result.without);
              assert(result.sameLine && result.apart);
            } finally {
              await page.close();
            }
          },
        ]),
      ),
    ),
  ),
  ...['list', 'timeline', 'fix'].map((view) => [
    'phone 44px chip hit zone in ' + view,
    async () => {
      const { page } = await makePage({ desktop: true, width: 390, server });
      try {
        await open(page, '/#/usage?' + (view === 'fix' ? 'tab=leads' : 'tab=tasks&view=' + view));
        const b = page.getByRole('button', { name: 'Copy card ID ' + id });
        await b.scrollIntoViewIfNeeded();
        const hits = await b.evaluate((el) => {
          const r = el.getBoundingClientRect(),
            x = (r.left + r.right) / 2,
            y = (r.top + r.bottom) / 2;
          return [
            [x, y - 21],
            [x, y + 21],
            [x - 21, y],
            [x + 21, y],
          ].map(([x, y]) => el.contains(document.elementFromPoint(x, y)));
        });
        assert(hits.every(Boolean), JSON.stringify(hits));
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'Done status has a pictogram',
    async () => {
      const data = {
        edit: (name, d) => {
          if (name === 'insights') {
            d.leads = [
              {
                id: 'sample',
                key: 'sample',
                text: 'Fictional finding',
                action: 'Check',
                gain_usd: 1,
                filter: {},
              },
            ];
            d.fix = { assignee: 'builder', cards: { sample: { card_id: id, status: 'done' } } };
          }
        },
      };
      const { page } = await makePage({ desktop: true, server: data });
      try {
        await open(page, '/#/usage?tab=leads');
        assert.equal(
          await page.locator('.hm-fix-status').filter({ hasText: 'Done' }).locator('svg').count(),
          1,
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'shortcut key has only the requested border and padding',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        const s = await page.locator('.hm-desktop-project .hm-rack-search kbd').evaluate((e) => {
          const s = getComputedStyle(e);
          return [
            s.borderTopWidth,
            s.borderTopStyle,
            s.paddingTop,
            s.paddingRight,
            s.paddingBottom,
            s.paddingLeft,
          ];
        });
        assert.deepEqual(s, ['1px', 'solid', '1px', '6px', '1px', '6px']);
      } finally {
        await page.close();
      }
    },
  ],
  ...['native', 'fallback', 'selection'].map((mode) => [
    'desktop ' + mode + ' clipboard path',
    async () => {
      const { page } = await makePage({ desktop: true, server });
      try {
        await page.addInitScript((mode) => {
          window.calls = [];
          window.hmOs = {
            writeClipboard: async (text) => {
              window.calls.push(['os', text]);
              if (mode === 'native') return true;
              throw Error('denied');
            },
          };
          Object.defineProperty(navigator, 'clipboard', {
            value: {
              writeText: async (text) => {
                window.calls.push(['browser', text]);
                if (mode === 'selection') throw Error('denied');
              },
            },
            configurable: true,
          });
          Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
          document.execCommand = () => {
            window.calls.push(['selection', document.activeElement.value]);
            return true;
          };
        }, mode);
        await open(page, '/#/usage?tab=leads');
        await page.getByRole('button', { name: 'Copy card ID ' + id }).click();
        await page.getByText('Copied', { exact: true }).waitFor();
        assert.deepEqual(
          await page.evaluate(() => window.calls),
          mode === 'native'
            ? [['os', id]]
            : mode === 'fallback'
              ? [
                  ['os', id],
                  ['browser', id],
                ]
              : [
                  ['os', id],
                  ['browser', id],
                  ['selection', id],
                ],
        );
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'copy failure is visible and does not navigate',
    async () => {
      const { page } = await makePage({ desktop: true, server });
      try {
        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'clipboard', {
            value: {
              writeText: async () => {
                throw Error('denied');
              },
            },
            configurable: true,
          });
          Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
          document.execCommand = () => false;
        });
        await open(page, '/#/usage?tab=leads');
        const b = page.getByRole('button', { name: 'Copy card ID ' + id });
        await b.click();
        await page.getByText('Failed', { exact: true }).waitFor();
        assert.match(page.url(), /#\/usage/);
      } finally {
        await page.close();
      }
    },
  ],
]);
