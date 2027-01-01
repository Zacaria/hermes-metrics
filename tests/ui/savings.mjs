import { makePage, open, run, assert, tabButton } from './render.mjs';

const lead = (text, gain_usd) => ({
  id: 'synthetic',
  text,
  action: 'Check usage.',
  gain_usd,
  filter: {},
});
await run([
  ...[false, true].map((desktop) => [
    (desktop ? 'desktop' : 'web') + ' fix is read before it is sent, once',
    async () => {
      const server = {
        fixDelay: 300,
        edit: (name, data) => {
          if (name === 'insights') {
            data.leads = [{ ...lead('Fictional finding', 12), key: 'fictional-key' }];
            data.fix = { assignee: 'builder', cards: server.cards || {} };
          }
        },
      };
      const { page, errors } = await makePage({ desktop, server });
      try {
        await open(page, (desktop ? '/#/usage?' : '/?') + 'tab=leads&days=7');
        for (const label of ['What it costs', 'What to change', 'What you save'])
          await page.getByText(label, { exact: true }).waitFor();
        assert.match(await page.locator('.hm-answer').innerText(), /in 7 days/);
        if (desktop)
          assert(
            (await page.evaluate(() => window.restCalls)).every(
              (c) => JSON.stringify(c.options) === '{}',
            ),
          );
        const fix = page.getByRole('button', { name: 'Fix me' }),
          dialog = page.getByRole('dialog', { name: 'Review the card before sending' });
        const board = dialog.getByLabel('Board'),
          send = dialog.getByRole('button', { name: 'Send' });
        await fix.click();
        await dialog.getByText('Usage: a fictional title').waitFor();
        assert.deepEqual(server.previewed, { days: 7, key: 'fictional-key' });
        assert.equal(await dialog.locator('pre').textContent(), 'First line\n\n<b>Second</b> line');
        await dialog.getByText('builder', { exact: true }).waitFor();
        assert.equal(await board.inputValue(), 'fictional');
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await dialog.waitFor({ state: 'detached' });
        assert.equal(await fix.evaluate((e) => e === document.activeElement), true);
        await fix.click();
        await send.waitFor();
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'detached' });
        assert.equal(server.posts, undefined, 'closing sends nothing');
        await fix.click();
        await board.selectOption({ label: 'Side projects' });
        await send.evaluate((b) => {
          b.click();
          b.click();
        });
        await dialog.getByRole('button', { name: 'Sending…' }).waitFor();
        const link = page.getByRole('button', { name: 'Copy card ID t_1234567890abcdef' });
        await link.waitFor();
        const body = { days: 7, key: 'fictional-key', preview: 'shown-3', board: 'side' };
        assert.deepEqual(server.posts, [{ method: 'POST', body }]);
        assert.equal(await dialog.count(), 0);
        assert.equal(await link.evaluate((e) => e === document.activeElement), true);
        await page.getByText('Queued', { exact: true }).waitFor();
        server.cards = {
          'fictional-key': { board: 'fictional', card_id: 't_1234567890abcdef', status: 'running' },
        };
        await page.getByRole('button', { name: 'Refresh', exact: true }).click();
        await page.getByText('In progress', { exact: true }).waitFor();
        assert.equal(await link.innerText(), '123456');
        if (desktop)
          assert.deepEqual(
            (await page.evaluate(() => window.restCalls)).find((c) => c.path === '/fix').options,
            { method: 'POST', body },
          );
        server.cards = {};
        await page.reload();
        await fix.click();
        await dialog.locator('pre').waitFor();
        assert.equal(await board.inputValue(), 'side', 'the last board is remembered');
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ]),
  ...[false, true].map((desktop) => [
    (desktop ? 'desktop' : 'web') + ' fix failures and retry',
    async () => {
      const server = {
        previewStatus: 500,
        edit: (name, data) => {
          if (name === 'insights') {
            data.leads = [{ ...lead('Fictional finding', 12), key: 'fictional-key' }];
            data.fix = { assignee: 'builder', cards: {} };
          }
        },
      };
      const { page } = await makePage({ desktop, server });
      try {
        await open(page, (desktop ? '/#/usage?' : '/?') + 'tab=leads');
        const dialog = page.getByRole('dialog'),
          send = dialog.getByRole('button', { name: 'Send' }),
          say = (text) => dialog.getByText(text).waitFor();
        await page.getByRole('button', { name: 'Fix me' }).click();
        await say('The preview could not be loaded.');
        server.previewStatus = null;
        await dialog.getByRole('button', { name: 'Try again' }).click();
        server.fixStatus = 500;
        await send.click();
        await say('The card could not be created. Try again.');
        server.fixStatus = 409;
        await send.click();
        await say('This preview expired. Review the new one.');
        await dialog.locator('pre').waitFor();
        server.fixStatus = 404;
        await send.click();
        await say('This finding is no longer in the list. Refresh the page.');
        server.fixStatus = null;
        await send.click();
        await page.getByRole('button', { name: 'Copy card ID t_1234567890abcdef' }).waitFor();
        assert.equal(server.posts.at(-1).body.preview, 'shown-' + server.previews);
      } finally {
        await page.close();
      }
    },
  ]),
  ...['ready', 'done'].map((status) => [
    'phone saving stays readable beside its actions ' + status,
    async () => {
      const server = {
        edit: (name, data) => {
          if (name === 'insights') {
            data.leads = [
              { ...lead('Fictional finding', 69.39), key: 'a', tasks: 501 },
              { ...lead('Other finding', null), key: 'b', tasks: 501 },
            ];
            const card = { board: 'fictional', card_id: 't_1234567890abcdef', status };
            data.fix = {
              assignee: 'builder',
              cards: status === 'done' ? { a: card, b: card } : {},
            };
          }
        },
      };
      const { page } = await makePage({ desktop: true, width: 390, server });
      try {
        await open(page, '/#/usage?tab=leads');
        const rows = page.locator('.hm-lead-gain');
        await rows.first().waitFor();
        const m = await rows.evaluateAll((nn) =>
          nn.map((n) => {
            const s = n.querySelector(':scope>span').getBoundingClientRect(),
              a = n.querySelector('.hm-lead-actions').getBoundingClientRect(),
              b = n.getBoundingClientRect();
            return {
              lines: Math.round(s.height / 18),
              apart: s.right <= a.left,
              inside: a.right <= b.right + 1,
            };
          }),
        );
        assert(
          m.length === 2 && m.every((x) => x.lines <= 2 && x.apart && x.inside),
          JSON.stringify(m),
        );
      } finally {
        await page.close();
      }
    },
  ]),
  ...[1280, 390].map((width) => [
    'long preview keeps its buttons on screen ' + width,
    async () => {
      const server = {
        body: 'A fictional line of the card.\n'.repeat(200),
        edit: (name, data) => {
          if (name === 'insights') {
            data.leads = [{ ...lead('Fictional finding', 12), key: 'fictional-key' }];
            data.fix = { assignee: 'builder', cards: {} };
          }
        },
      };
      const { page } = await makePage({ desktop: true, width, server });
      try {
        await open(page, '/#/usage?tab=leads');
        await page.getByRole('button', { name: 'Fix me' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.locator('pre').waitFor();
        const m = await dialog.evaluate((d) => {
          const p = d.querySelector('pre'),
            r = [...d.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
          return {
            scrolls: p.scrollHeight > p.clientHeight,
            visible: r.every((x) => x.top >= 0 && x.bottom <= innerHeight && x.right <= innerWidth),
            heights: r.map((x) => x.height),
            wide: document.documentElement.scrollWidth > innerWidth,
          };
        });
        assert(
          m.scrolls && m.visible && !m.wide && (width > 640 || m.heights.every((h) => h >= 44)),
          JSON.stringify(m),
        );
      } finally {
        await page.close();
      }
    },
  ]),
  ...[false, true].flatMap((desktop) =>
    [1280, 390].map((width) => [
      (desktop ? 'desktop' : 'web') + ' finding layout ' + width,
      async () => {
        const server = {
          edit: (name, data) => {
            if (name === 'insights') {
              data.leads = [{ ...lead('Fictional finding', 12), key: 'fictional-key' }];
              data.fix = { assignee: 'builder', cards: {} };
            }
          },
        };
        const { page } = await makePage({ desktop, width, server });
        try {
          await open(page, (desktop ? '/#/usage?' : '/?') + 'tab=leads');
          const b = page.getByRole('button', { name: 'Fix me' });
          const d = await b.evaluate((el) => {
            const r = document.createRange();
            r.selectNodeContents(el);
            const t = r.getBoundingClientRect(),
              b = el.getBoundingClientRect();
            return {
              x: Math.abs((t.left + t.right - b.left - b.right) / 2),
              y: Math.abs((t.top + t.bottom - b.top - b.bottom) / 2),
              overflow: document.documentElement.scrollWidth > innerWidth,
            };
          });
          assert(d.x <= 1.5 && d.y <= 1.5 && !d.overflow, JSON.stringify(d));
        } finally {
          await page.close();
        }
      },
    ]),
  ),
  [
    'fix hidden when unavailable',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, data) => {
            if (name === 'insights') data.fix = null;
          },
        },
      });
      try {
        await open(page, '/?tab=leads');
        assert.equal(await page.getByRole('button', { name: 'Fix me' }).count(), 0);
      } finally {
        await page.close();
      }
    },
  ],
  ...[false, true].map((desktop) => [
    (desktop ? 'desktop' : 'web') + ' separates quantified savings from observations',
    async () => {
      const { page } = await makePage({
        desktop,
        server: {
          edit: (name, data) => {
            if (name === 'insights')
              data.leads = [lead('Saving A', 20), lead('Saving B', 2), lead('Observation', null)];
          },
        },
      });
      try {
        await open(page, desktop ? '/#/usage?tab=leads' : '/?tab=leads');
        assert.equal(await tabButton(page, 'Savings').getAttribute('aria-label'), 'Savings 2');
        assert.match(await page.locator('.hm-answer').innerText(), /^2 ways to save/);
        assert.equal(await page.getByRole('heading', { name: 'Worth checking' }).count(), 1);
        assert.match(
          await page.locator('#hm-panel').innerText(),
          /Saving A[\s\S]*Saving B[\s\S]*Worth checking[\s\S]*Observation/,
        );
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'observations alone show zero savings without a badge',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, data) => {
            if (name === 'insights') data.leads = [lead('Observation', null), lead('Zero', 0)];
          },
        },
      });
      try {
        await open(page, '/?tab=leads');
        assert.equal(await tabButton(page, 'Savings').getAttribute('aria-label'), 'Savings');
        assert.match(
          await page.locator('#hm-panel').innerText(),
          /No estimated savings found for this period\.[\s\S]*Worth checking[\s\S]*Observation/,
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'entry animations finish in under half a second including stagger',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        for (const tab of ['Savings', 'Tasks']) {
          await tabButton(page, tab).click();
          const timings = await page.locator('#hm-panel').evaluate((el) =>
            el
              .getAnimations({ subtree: true })
              .filter((a) => a.effect.getKeyframes().some((k) => k.opacity !== undefined))
              .map((a) => a.effect.getComputedTiming().endTime),
          );
          assert(timings.length > 0, tab + ' has entry animations');
          assert(
            timings.every((t) => t < 500),
            tab + ': ' + timings,
          );
        }
      } finally {
        await page.close();
      }
    },
  ],
]);
