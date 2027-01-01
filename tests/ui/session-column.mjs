import { makePage, open, run, assert } from './render.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const out = mkdtempSync(join(tmpdir(), 'usage-session-column-'));
const server = {
  edit: (name, data) => {
    if (name === 'summary') {
      const idx = (k) => data.task_columns.indexOf(k),
        base = data.tasks[0];
      data.tasks = [0, 1, 2].map((i) => {
        const r = [...base];
        r[idx('title')] =
          i === 0
            ? 'A fictional task with a deliberately long title '.repeat(3)
            : 'Short task ' + i;
        r[idx('model')] = 'claude-haiku-5-5-20251001';
        r[idx('session_id')] = i === 2 ? null : 'fictional-' + i;
        return r;
      });
    }
    if (name === 'insights') {
      data.sessions = [0, 1].map((i) => ({
        ...data.sessions[0],
        session_id: 'fictional-' + i,
        title: 'A fictional long sub-agent task '.repeat(4),
        subagents: 2,
      }));
      data.leads = [
        {
          id: 'synthetic',
          key: 'synthetic',
          text: 'Fictional usage is expensive.',
          action: 'Check the model selection.',
          gain_usd: 12,
          filter: {},
        },
      ];
      data.fix = { assignee: 'builder', cards: {} };
    }
  },
};
await run([
  ...[1280, 390].map((width) => [
    'desktop session geometry ' + width,
    async () => {
      const { page } = await makePage({ desktop: true, width, server });
      try {
        await open(page, '/#/usage?tab=tasks');
        const rows = page.locator('tbody tr:not(.hm-group-heading)');
        assert.equal(await rows.count(), 3);
        const measures = await rows.evaluateAll((rr) =>
          rr.map((r) => {
            const b = r.querySelector('.hm-session-icon'),
              t = r.querySelector('.hm-task-label'),
              x = t.getBoundingClientRect(),
              y = b?.getBoundingClientRect();
            return {
              height: r.getBoundingClientRect().height,
              button: y && {
                x: y.x,
                width: y.width,
                height: y.height,
                left: y.left,
                top: y.top,
                bottom: y.bottom,
              },
              title: { right: x.right, top: x.top, bottom: x.bottom },
            };
          }),
        );
        const withButton = measures.filter((x) => x.button);
        assert.equal(withButton.length, 2);
        assert(
          Math.abs(withButton[0].button.x - withButton[1].button.x) < 1,
          JSON.stringify(measures),
        );
        if (width === 1280)
          assert(
            measures.every((x) => Math.abs(x.height - measures[0].height) < 1),
            JSON.stringify(measures),
          );
        else
          for (const x of withButton) {
            assert.equal(x.button.width, 44);
            assert.equal(x.button.height, 44);
            assert(x.title.right <= x.button.left + 1, JSON.stringify(x));
          }
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
          false,
        );
        await page.screenshot({
          path: `${out}/tasks-${width}.png`,
          fullPage: true,
          animations: 'disabled',
        });
        await page.evaluate(() => (window.failSession = true));
        await page.getByRole('button', { name: 'Open session' }).first().click();
        await page.getByRole('button', { name: 'Could not open the session' }).waitFor();
        assert.equal(
          await page
            .locator('[role=status].hm-sr')
            .filter({ hasText: 'Could not open the session' })
            .count(),
          1,
        );
        await page.getByRole('button', { name: 'With sub-agents', exact: true }).click();
        await page.locator('.hm-task-bar').first().waitFor();
        await page.getByRole('button', { name: 'Open session' }).first().waitFor();
        await page.getByRole('tab', { name: /^Savings/ }).click();
        await page.getByRole('button', { name: 'Fix me' }).waitFor();
        await page.screenshot({
          path: `${out}/savings-${width}.png`,
          fullPage: true,
          animations: 'disabled',
        });
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'web has no session column',
    async () => {
      const { page } = await makePage({ server });
      try {
        await open(page, '/?tab=tasks');
        assert.equal(await page.locator('.hm-session-cell').count(), 0);
        assert.equal(await page.getByRole('button', { name: 'Open session' }).count(), 0);
      } finally {
        await page.close();
      }
    },
  ],
  ...[1280, 390].map((width) => [
    'timeline opens sessions ' + width,
    async () => {
      const { page } = await makePage({ desktop: true, width, server });
      try {
        await open(page, '/#/usage?tab=tasks&view=timeline');
        const icons = page.locator('.hm-gantt-row .hm-session-icon');
        assert.equal(await icons.count(), 2);
        const m = await icons.evaluateAll((nn) =>
          nn.map((n) => {
            const b = n.getBoundingClientRect(),
              t = n
                .closest('.hm-gantt-row')
                .querySelector('.hm-gantt-track')
                .getBoundingClientRect();
            return {
              x: b.x,
              w: b.width,
              h: b.height,
              clear: t.right <= b.left || t.bottom <= b.top,
            };
          }),
        );
        assert(
          m[0].x === m[1].x &&
            m.every((x) => x.clear && (width === 1280 || (x.w >= 44 && x.h >= 44))),
          JSON.stringify(m),
        );
        await icons.first().click();
        assert.match(await page.evaluate(() => window.openedSession), /^fictional-/);
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
          false,
        );
      } finally {
        await page.close();
      }
    },
  ]),
]);
