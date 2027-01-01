// The page sits in a Hermes pane: it follows its own width, not the window's.
import { readFileSync } from 'node:fs';
import { makePage, open, run, assert, eachView, overflows, tabButton } from './render.mjs';

const narrow = { width: 1600, panel: 520 };
// What sticks out of the panel or scrolls sideways; the window is too wide to show it.
const spill = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('.hm-root'),
      edge = root.getBoundingClientRect().right;
    return [root, ...root.querySelectorAll('*')]
      .filter((n) => {
        if (!n.getClientRects().length || n.closest('svg,.hm-sr,.hm-tooltip,dialog')) return false;
        return (
          (/auto|scroll/.test(getComputedStyle(n).overflowX) &&
            n.scrollWidth > n.clientWidth + 1) ||
          n.getBoundingClientRect().right > edge + 1
        );
      })
      .map((n) => n.tagName + '.' + n.className)
      .slice(0, 5);
  });
const shown = (page, selector) => page.locator(selector).first().isVisible();
const display = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((n) => getComputedStyle(n).display);
// The tooltip stays in the panel and next to the pointer, wherever the panel sits.
async function tipFits(page, tip, x, y) {
  const t = await tip.boundingBox(),
    p = await page.locator('.hm-root').boundingBox();
  assert(
    t.x >= p.x && t.x + t.width <= p.x + p.width && t.y >= 0 && t.y + t.height <= 900,
    JSON.stringify({ t, p }),
  );
  const dx = Math.max(t.x - x, x - t.x - t.width, 0),
    dy = Math.max(t.y - y, y - t.y - t.height, 0);
  assert(dx <= 30 && dy <= 30, JSON.stringify({ t, x, y }));
}

await run([
  [
    'the style sheet follows the panel, not the window',
    async () => {
      const css = readFileSync(new URL('../../dashboard/dist/style.css', import.meta.url), 'utf8');
      assert.doesNotMatch(css, /@media[^{]*width/);
      assert.doesNotMatch(css, /100vh/);
    },
  ],
  [
    'a 520px panel in a 1600px window uses the narrow layout in every view',
    async () => {
      const { page, errors } = await makePage(narrow);
      try {
        await open(page);
        assert.equal(await shown(page, '.hm-mobile-project'), true);
        assert.equal(await shown(page, '.hm-desktop-project'), false);
        await eachView(page, async (view) => {
          assert.deepEqual(await spill(page), [], view);
          assert.equal(await overflows(page), false, view);
        });
        await page.locator('.hm-mobile-project > summary').click();
        assert.deepEqual(await spill(page), [], 'project list');
        await tabButton(page, 'Tasks').click();
        await page.getByRole('button', { name: 'List', exact: true }).click();
        assert.equal(await display(page, '#hm-panel .hm-table thead'), 'none');
        assert.equal(
          await display(page, '#hm-panel .hm-table tbody tr:not(.hm-group-heading)'),
          'grid',
        );
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    '1280 keeps two columns and tables, 390 shows cards',
    async () => {
      for (const width of [1280, 390]) {
        const { page } = await makePage({ width });
        try {
          await open(page, '/?tab=tasks');
          assert.equal(await shown(page, '.hm-desktop-project'), width === 1280);
          assert.equal(await shown(page, '.hm-mobile-project'), width === 390);
          assert.equal(
            await display(page, '#hm-panel .hm-table tbody tr:not(.hm-group-heading)'),
            width === 1280 ? 'table-row' : 'grid',
          );
          assert.deepEqual(await spill(page), [], String(width));
        } finally {
          await page.close();
        }
      }
    },
  ],
  [
    'sort buttons stay inside their column from 901 to 1199px',
    async () => {
      for (const panel of [901, 1040, 1199]) {
        const { page } = await makePage({ width: 1600, panel });
        try {
          await open(page, '/?tab=tasks');
          assert.deepEqual(
            await page.locator('#hm-panel .hm-table th').evaluateAll((ns) =>
              ns
                .filter((th) => {
                  const b = th.querySelector('button');
                  return (
                    (b &&
                      b.getBoundingClientRect().right > th.getBoundingClientRect().right + 0.5) ||
                    (b && b.scrollWidth > b.clientWidth + 1)
                  );
                })
                .map((th) => th.textContent),
            ),
            [],
            String(panel),
          );
          assert.deepEqual(await spill(page), [], String(panel));
        } finally {
          await page.close();
        }
      }
    },
  ],
  [
    'the search shortcut focuses the field that is shown',
    async () => {
      for (const [size, field] of [
        [narrow, '.hm-mobile-project input'],
        [{ width: 1600, panel: 1100 }, '.hm-desktop-project input'],
      ]) {
        const { page } = await makePage(size);
        try {
          await open(page);
          await page.keyboard.press('Control+Alt+k');
          assert.equal(
            await page.locator(field).evaluate((n) => n === document.activeElement),
            true,
            field,
          );
        } finally {
          await page.close();
        }
      }
    },
  ],
  [
    'tooltips stay in the panel',
    async () => {
      const { page } = await makePage(narrow);
      try {
        await open(page, '/?tab=tasks&view=duration');
        const box = await page.locator('.hm-dots .hm-svg').boundingBox(),
          dot = page.locator('.hm-dots .hm-tooltip');
        let x, y;
        for (x = box.x + box.width - 4; x > box.x && (await dot.isHidden()); x -= 12)
          for (y = box.y + 4; y < box.y + box.height && (await dot.isHidden()); y += 12) {
            await page.mouse.move(x, y);
            await page.evaluate(() => new Promise(requestAnimationFrame));
            if (await dot.isVisible()) {
              await tipFits(page, dot, x, y);
            }
          }
        assert.equal(await dot.isVisible(), true, 'dot tooltip');
        await tabButton(page, 'Tasks').click();
        await page.getByRole('button', { name: 'List', exact: true }).click();
        const chip = page.locator('#hm-panel .hm-card-id').first();
        await chip.scrollIntoViewIfNeeded();
        const c = await chip.boundingBox();
        await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
        await tipFits(
          page,
          page.locator('.hm-root > .hm-tooltip'),
          c.x + c.width / 2,
          c.y + c.height / 2,
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'the dialog says what Send puts on the board',
    async () => {
      for (const [size, height] of [
        [narrow, 900],
        [{ width: 390 }, 640],
      ]) {
        const { page } = await makePage({
          ...size,
          server: {
            body: 'A long line of the card\n'.repeat(60),
            edit: (name, data) => {
              if (name === 'insights') data.fix = { assignee: 'builder', cards: {} };
            },
          },
        });
        try {
          await page.setViewportSize({ width: size.width, height });
          await open(page, '/?tab=leads');
          await page.getByRole('button', { name: 'Fix me' }).first().click();
          const send = page.getByRole('button', { name: 'Send', exact: true }),
            note = page.getByText(
              'Send puts this title and text on the board you choose, including the session details shown here (task titles, costs, IDs); the worker assigned to the card can read them.',
              { exact: true },
            );
          await note.waitFor();
          assert.equal(await note.getAttribute('id'), await send.getAttribute('aria-describedby'));
          const [d, n, s, pre] = await Promise.all(
            [page.locator('dialog'), note, send, page.locator('dialog pre')].map((l) =>
              l.boundingBox(),
            ),
          );
          assert(d.width <= 680 && d.x >= 0 && d.x + d.width <= size.width, JSON.stringify(d));
          assert(
            n.y >= pre.y + pre.height && n.y + n.height <= s.y && s.y + s.height <= height,
            JSON.stringify({ d, n, s, pre }),
          );
        } finally {
          await page.close();
        }
      }
    },
  ],
  [
    'the counted profiles are named when the server sends them',
    async () => {
      for (const profiles of [['alpha', 'beta'], null]) {
        const { page } = await makePage({
          server: {
            edit: (_name, data) => {
              if (profiles) data.profiles = profiles;
              else delete data.profiles;
            },
          },
        });
        try {
          await open(page);
          await page.getByText('How it is calculated').click();
          const text = await page.locator('.hm-how').innerText();
          if (profiles)
            assert.match(
              text,
              /Counted profiles: alpha, beta\. Add others in the plugin setting profiles\./,
            );
          else assert.doesNotMatch(text, /Counted profiles/);
        } finally {
          await page.close();
        }
      }
    },
  ],
]);
