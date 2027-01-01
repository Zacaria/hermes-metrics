import {
  makePage,
  open,
  run,
  assert,
  params,
  overflows,
  tabButton,
  frenchIn,
  contextFixture,
} from './render.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const shots = join(process.env.TMPDIR || '/tmp', 't_16eb287e');
mkdirSync(shots, { recursive: true });
const address = (desktop, query = 'tab=context') => (desktop ? '/#/usage?' : '/?') + query;
const current = (page, desktop) =>
  desktop ? new URLSearchParams(new URL(page.url()).hash.split('?')[1]) : params(page);
const panel = (page) => page.locator('#hm-panel');
const causes = (page) => page.locator('.hm-ctx-causes li');
const unfold = async (page) => {
  for (const summary of await panel(page).locator('.hm-ctx summary').all()) await summary.click();
};
const tokens = (text) => Number(text.replace(/[≈,]/g, '').replace('−', '-').replace('K', 'e3'));
async function withPage(options, query, fn) {
  const made = await makePage(options);
  try {
    await open(made.page, address(options.desktop, query));
    await fn(made);
    assert.deepEqual(made.errors, []);
  } finally {
    await made.page.close();
  }
}

await run([
  [
    'overview, causes adding up to the total, type switch and compactions',
    () =>
      withPage({}, 'tab=context', async ({ page }) => {
        assert.equal(await tabButton(page, 'Context').locator('.hm-badge').innerText(), '1');
        assert.equal(
          await page.locator('.hm-answer').innerText(),
          'Before the first answer, a new conversation reads from 17K to 40K tokens, depending on the profile.',
        );
        const rows = panel(page).locator('.hm-table').first().locator('tbody tr');
        assert.equal(await rows.count(), 2);
        assert.match(await rows.nth(0).innerText(), /atlas\s+40K\s+▲ \+16%\s+56%\s+123\s+7/);
        assert.match(await rows.nth(1).innerText(), /birch\s+17K\s+not measured\s+12%\s+18\s+0/);
        assert.match(
          await rows.nth(0).locator('.hm-ctx-rise').getAttribute('data-tip'),
          /median start: 48K tokens in the last 24 h \(12 conversations\), 41\.4K in the 7 days before \(80\)\. Biggest increase: Skill: release-checklist/,
        );
        assert.match(await panel(page).innerText(), /Starts are measured since Dec 1\d/);
        assert.equal(
          await panel(page).locator('.hm-ctx table:visible').count(),
          1,
          'only the overview table at first',
        );
        await unfold(page);
        assert.equal(await panel(page).locator('.hm-ctx table:visible').count(), 4);
        const values = await causes(page).locator('strong').allInnerTexts(),
          total = values.pop();
        assert.ok(
          Math.abs(values.reduce((n, v) => n + tokens(v), 0) - tokens(total)) < 1,
          values + ' = ' + total,
        );
        const names = await causes(page).locator('.hm-ctx-name').allInnerTexts();
        assert.deepEqual(names.slice(0, 4), [
          'Hermes and plugin tools',
          'Hermes instructions',
          'Skill: release-checklist',
          'Skill catalog',
        ]);
        assert.deepEqual(names.slice(-2), ['Not attributed', 'Total measured']);
        for (const name of [
          'MCP server: fiction-tracker',
          'Memory and user profile',
          'File: AGENTS.md',
          'First request',
          'Added to the first request',
        ])
          assert.ok(names.includes(name), name);
        assert.match(
          await causes(page).filter({ hasText: 'Not attributed' }).innerText(),
          /4\.3K\s+9\.1%/,
        );
        assert.equal(
          await panel(page)
            .getByRole('button', { name: /^Open / })
            .count(),
          0,
          'no navigation on the web',
        );
        assert.match(
          await panel(page).innerText(),
          /atlas compacts a conversation at 85% of the model window or 400K tokens, whichever comes first\./,
        );
        assert.equal(
          await panel(page).getByRole('button', { name: 'Copy card ID t_4f2a91c07b3d' }).count(),
          1,
        );
        await panel(page).getByRole('button', { name: 'Chat', exact: true }).click();
        assert.equal(current(page).get('view'), 'chat');
        assert.equal(current(page).get('sub'), 'atlas');
        assert.match(
          await causes(page).filter({ hasText: 'Not attributed' }).innerText(),
          /−1\.8K\s+−9\.8%/,
        );
        await page.goBack();
        assert.equal(
          await panel(page)
            .locator('.hm-subviews')
            .getByRole('button', { name: 'Card', exact: true })
            .getAttribute('aria-pressed'),
          'true',
        );
        await rows.getByRole('button', { name: 'birch' }).click();
        assert.equal(current(page).get('sub'), 'birch');
        assert.equal(await panel(page).locator('.hm-subviews').count(), 0);
        assert.match(
          await panel(page).innerText(),
          /birch compacts a conversation at 50% of the model window\.[\s\S]*No compaction recorded for birch/,
        );
        await page.getByText('How it is calculated').click();
        assert.match(
          await page.locator('.hm-how').innerText(),
          /from 5 conversations, for cards and chats only[^.]*\. A rise of 10% or more creates one Kanban card\./,
        );
        assert.deepEqual(await frenchIn(page), []);
      }),
  ],
  [
    'a deep link opens the profile and type; the path is copied',
    () =>
      withPage({}, 'tab=context&sub=atlas&view=chat', async ({ page }) => {
        assert.equal(
          await panel(page)
            .getByRole('button', { name: 'Chat', exact: true })
            .getAttribute('aria-pressed'),
          'true',
        );
        await page.evaluate(() => {
          window.copied = [];
          Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: async (t) => window.copied.push(t) },
            configurable: true,
          });
          Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
        });
        await panel(page)
          .locator('.hm-subviews')
          .getByRole('button', { name: 'Card', exact: true })
          .click();
        const path = contextFixture().agents[0].types[0].causes.find(
            (c) => c.kind === 'skill',
          ).path,
          copy = panel(page).getByRole('button', { name: 'Copy path ' + path });
        assert.equal(await copy.getAttribute('data-tip'), path);
        await copy.click();
        await panel(page).getByText('Copied', { exact: true }).waitFor();
        assert.deepEqual(await page.evaluate(() => window.copied), [path]);
      }),
  ],
  [
    'desktop links navigate to the profile settings',
    async () => {
      const { page, errors } = await makePage({ desktop: true });
      try {
        await page.addInitScript(() => {
          window.visited = [];
          window.hmNavigate = (path) => window.visited.push(path);
        });
        await open(page, address(true));
        await panel(page).getByRole('button', { name: 'Open skills' }).first().click();
        await panel(page).getByRole('button', { name: 'Open server' }).click();
        await panel(page).getByRole('button', { name: 'Open toolsets' }).click();
        await unfold(page);
        assert.deepEqual(await page.evaluate(() => window.visited), [
          '/capabilities?tab=skills&agentProfile=atlas',
          '/capabilities?tab=connectors&server=fiction-tracker&agentProfile=atlas',
          '/capabilities?tab=toolsets&agentProfile=atlas',
        ]);
        await panel(page).getByRole('button', { name: 'Open session' }).first().click();
        assert.match(await page.evaluate(() => window.openedSession), /^fiction-session-/);
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'nothing recorded',
    () =>
      withPage(
        {
          server: {
            context: (data) => {
              data.since = null;
              data.agents = [];
            },
          },
        },
        'tab=context',
        async ({ page }) => {
          assert.match(
            await panel(page).innerText(),
            /No conversation start recorded in this period\./,
          );
          assert.equal(await panel(page).locator('table').count(), 0);
        },
      ),
  ],
  ...[false, true].map((desktop) => [
    'a missing context route only affects its tab, ' + (desktop ? 'desktop' : 'web'),
    () =>
      withPage(
        { desktop, server: { status: { context: 404 } } },
        'tab=context',
        async ({ page }) => {
          await panel(page).getByText('Restart Hermes to finish updating this view.').waitFor();
          await tabButton(page, 'Costs').click();
          await panel(page).locator('.hm-figure').first().waitFor();
          assert.equal(
            await page.getByText('Restart Hermes to finish updating this page.').count(),
            0,
          );
        },
      ),
  ]),
  [
    'another error offers a retry',
    async () => {
      const server = { status: { context: 500 } },
        { page } = await makePage({ server });
      try {
        await open(page, address(false));
        await page
          .getByRole('alert')
          .filter({ hasText: 'Could not load the context data' })
          .waitFor();
        server.status = null;
        await page.getByRole('button', { name: 'Retry' }).click();
        await causes(page).first().waitFor();
      } finally {
        await page.close();
      }
    },
  ],
  ...[false, true].flatMap((desktop) =>
    [1280, 390].map((width) => [
      `${desktop ? 'desktop' : 'web'}: fits at ${width}, targets and focus`,
      () =>
        withPage({ desktop, width }, 'tab=context', async ({ page }) => {
          await causes(page).first().waitFor();
          await page.waitForTimeout(700);
          assert.equal(await overflows(page), false);
          if (width === 390)
            assert.deepEqual(
              await panel(page)
                .locator('.hm-ctx summary')
                .evaluateAll((n) =>
                  n.map((x) => x.getBoundingClientRect().height).filter((h) => h < 43.99),
                ),
              [],
            );
          await unfold(page);
          assert.equal(await overflows(page), false, 'unfolded');
          const spill = await panel(page)
            .locator('*')
            .evaluateAll((nodes) => {
              const edge = document.getElementById('hm-panel').getBoundingClientRect().right;
              return nodes
                .filter(
                  (n) =>
                    n.getClientRects().length &&
                    !n.closest('svg,.hm-sr') &&
                    n.getBoundingClientRect().right > edge + 1,
                )
                .map((n) => n.className || n.tagName)
                .slice(0, 5);
            });
          assert.deepEqual(spill, []);
          if (width === 390)
            assert.deepEqual(
              await page
                .locator('#hm-panel button:visible, #hm-panel select:visible, .hm-tabs button')
                .evaluateAll((n) =>
                  n
                    .map((x) => ({
                      text: x.textContent.slice(0, 30),
                      height: x.getBoundingClientRect().height,
                    }))
                    .filter((x) => x.height < 43.99),
                ),
              [],
            );
          await panel(page).getByRole('button', { name: 'birch' }).focus();
          await page.keyboard.press('Shift+Tab');
          await page.keyboard.press('Tab');
          assert.notEqual(
            await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle),
            'none',
          );
          await page.evaluate(() => {
            document.activeElement.blur();
            window.scrollTo(0, 0);
          });
          await page.mouse.move(0, 0);
          await page.screenshot({
            path: join(shots, `context-${desktop ? 'desktop' : 'web'}-${width}.png`),
            fullPage: true,
          });
        }),
    ]),
  ),
]);
