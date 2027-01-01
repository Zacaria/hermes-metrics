import {
  makePage,
  open,
  run,
  assert,
  params,
  fixture,
  overflows,
  tabButton,
  frenchIn,
} from './render.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const shots = join(process.env.TMPDIR || '/tmp', 't_0372c090');
mkdirSync(shots, { recursive: true });
const address = (desktop, query = 'tab=quotas') => (desktop ? '/#/usage?' : '/?') + query;
const card = (page, id) => page.locator(`.hm-q-card[data-sub="${id}"]`);
const head = (page, id) => card(page, id).locator('.hm-q-head');
const text = (locator) => locator.innerText();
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
// A stale reading for Claude: the server sends no value.
const unmeasured = (data) => {
  const s = data.subscriptions[0];
  Object.assign(s, {
    state: 'unknown',
    status: 'stale',
    mobilisable: false,
    limiting_window: 'Week',
  });
  for (const w of s.windows)
    Object.assign(w, {
      used_percent: null,
      forecast_percent: null,
      basis: null,
      margin_percent: null,
      state: 'unknown',
      estimates: { linear: null, recent: null, habit: null, committed: null },
    });
  data.fresh = false;
};

await run(
  [false, true].flatMap((desktop) => {
    const where = desktop ? 'desktop' : 'web';
    return [
      [
        where + ': badge, states and per-window text',
        () =>
          withPage({ desktop }, 'tab=quotas', async ({ page }) => {
            assert.equal(await tabButton(page, 'Quotas').locator('.hm-badge').innerText(), '2');
            assert.match(
              await text(page.locator('.hm-answer')),
              /Codex is exhausted \(5 h\); Gemini is at risk \(Month\)/,
            );
            for (const [id, word] of [
              ['claude', 'Room to spare'],
              ['codex', 'Exhausted'],
              ['gemini', 'At risk'],
              ['grok', 'View only'],
            ])
              assert.equal(
                await card(page, id).locator('.hm-q-head .hm-q-state').innerText(),
                word,
                id,
              );
            assert.match(
              await text(card(page, 'claude')),
              /33% used · 72% forecast at renewal · 18% to spare/,
            );
            assert.match(
              await text(card(page, 'codex')),
              /Limited by 5 h[\s\S]*100% used · nothing left until renewal/,
            );
            assert.match(
              await text(card(page, 'gemini')),
              /80% used · 104% forecast at renewal · nothing to spare \(14% short\)/,
            );
            const grok = await text(card(page, 'grok'));
            assert.match(grok, /Hermes does not use it: never counted as spare/);
            assert.doesNotMatch(grok, /to spare ·|% to spare/);
            assert.equal(await card(page, 'grok').locator('.hm-q-reserve').count(), 0);
            assert.match(await text(page.locator('#hm-panel')), /account-wide[\s\S]*Read /);
            assert.equal(await page.locator('.hm-q-detail').count(), 0);
            assert.deepEqual(await frenchIn(page), []);
          }),
      ],
      [
        where + ': unknown is never shown as zero',
        () =>
          withPage(
            { desktop, server: { quota: unmeasured } },
            'tab=quotas&sub=claude',
            async ({ page }) => {
              assert.equal(
                await card(page, 'claude').locator('.hm-q-head .hm-q-state').innerText(),
                'Not measured',
              );
              const claude = await text(card(page, 'claude'));
              assert.match(claude, /Reading too old/);
              assert.match(claude, /Not measured/);
              assert.doesNotMatch(claude, /\b0% /);
              assert.equal(
                await card(page, 'claude').locator('.hm-q-window .hm-q-used').count(),
                0,
              );
              assert.equal(
                await card(page, 'claude')
                  .locator('.hm-q-estimates')
                  .first()
                  .getByText('not measured')
                  .count(),
                4,
              );
              assert.match(
                await text(page.locator('#hm-panel')),
                /Reading too old \(read .*nothing is counted as spare/,
              );
            },
          ),
      ],
      [
        where + ': one detail at a time, in the address, with estimates and origins',
        () =>
          withPage({ desktop }, 'tab=quotas', async ({ page }) => {
            const current = () =>
              desktop ? new URLSearchParams(new URL(page.url()).hash.split('?')[1]) : params(page);
            await head(page, 'claude').focus();
            await page.keyboard.press('Enter');
            assert.equal(current().get('sub'), 'claude');
            assert.equal(await head(page, 'claude').getAttribute('aria-expanded'), 'true');
            const detail = card(page, 'claude').locator('.hm-q-detail');
            assert.match(
              await text(detail),
              /Linear trend\s+61%[\s\S]*Recent pace\s+72%\s+Used as forecast[\s\S]*Usual habits\s+66%[\s\S]*Cards already engaged\s+39%/,
            );
            assert.match(
              await text(detail),
              /Recent pace is 11 points above the linear trend: use has been faster lately/,
            );
            await card(page, 'gemini').locator('.hm-q-text').click();
            assert.equal(current().get('sub'), 'gemini');
            assert.equal(await page.locator('.hm-q-detail').count(), 1);
            const rows = page.locator('.hm-q-detail .hm-q-origins tbody');
            assert.deepEqual(
              await rows.evaluateAll((n) => n.map((b) => b.querySelector('td span').textContent)),
              ['Notification wake-ups', 'Conversations'],
            );
            assert.equal(await page.locator('.hm-q-detail .hm-q-model').count(), 0);
            await rows
              .first()
              .getByRole('button', { name: /Notification wake-ups/ })
              .click();
            assert.equal(
              await rows
                .first()
                .locator('.hm-q-model td')
                .first()
                .innerText()
                .then((t) => t.includes('gemini-4-neon')),
              true,
            );
            assert.doesNotMatch(
              await text(card(page, 'gemini').locator('.hm-q-origins')),
              /Card work|claude-/,
            );
            await page.goBack();
            assert.equal(await head(page, 'claude').getAttribute('aria-expanded'), 'true');
            await head(page, 'claude').click();
            assert.equal(current().get('sub'), null);
            assert.equal(await page.locator('.hm-q-detail').count(), 0);
            await head(page, 'codex').click();
            assert.match(
              await text(card(page, 'codex').locator('.hm-q-detail')),
              /not enough recent readings[\s\S]*not yet 7 days/,
            );
            await head(page, 'grok').click();
            assert.equal(await card(page, 'grok').locator('form').count(), 0);
            assert.match(
              await text(card(page, 'grok').locator('.hm-q-detail')),
              /Hermes records no calls for this subscription/,
            );
          }),
      ],
      [
        where + ': reserve save posts, updates the margin and can be undone',
        () => {
          const server = { reserveDelay: 300 };
          return withPage({ desktop, server }, 'tab=quotas&sub=claude', async ({ page }) => {
            const claude = card(page, 'claude'),
              input = claude.getByLabel(/Reserve kept free/),
              save = claude.getByRole('button', { name: 'Save' });
            assert.equal(await input.inputValue(), '10');
            await input.fill('15');
            await save.click();
            await claude.getByRole('button', { name: 'Saving…' }).waitFor();
            await claude.getByRole('button', { name: 'Undo' }).waitFor();
            assert.deepEqual(server.reserves, [
              { method: 'POST', body: { subscription: 'claude', percent: 15 } },
            ]);
            assert.match(await text(claude), /72% forecast at renewal · 13% to spare/);
            assert.equal(await claude.getByRole('status').filter({ hasText: 'Saved.' }).count(), 1);
            await claude.getByRole('button', { name: 'Undo' }).click();
            await page.waitForFunction(() =>
              document.querySelector('[data-sub=claude]').textContent.includes('18% to spare'),
            );
            assert.deepEqual(server.reserves[1].body, { subscription: 'claude', percent: 10 });
            assert.equal(await input.inputValue(), '10');
            await input.fill('12.5');
            await save.click();
            await input.fill('101');
            await save.click();
            await page.waitForTimeout(100);
            assert.equal(server.reserves.length, 2, 'out of range is not sent');
            server.reserveStatus = 500;
            await input.fill('20');
            await save.click();
            await claude.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
            assert.match(await text(claude), /18% to spare/);
          });
        },
      ],
      [
        where + ': not configured, with the all-providers table',
        () =>
          withPage(
            {
              desktop,
              server: {
                quota: (data) =>
                  Object.assign(data, {
                    configured: false,
                    fresh: false,
                    collected_at: null,
                    subscriptions: [],
                    errors: ['The quota file could not be read.'],
                  }),
              },
            },
            'tab=quotas',
            async ({ page }) => {
              const panel = page.locator('#hm-panel');
              assert.match(
                await text(panel),
                /set the plugin setting quota_file[\s\S]*docs\/quota-signal\.md/,
              );
              assert.match(await text(panel), /The quota file could not be read/);
              assert.equal(await tabButton(page, 'Quotas').locator('.hm-badge').count(), 0);
              await panel.getByText(/All providers/).click();
              assert.equal(
                await panel.locator('.hm-q-all tbody').count(),
                new Set(fixture('summary').origins.map((r) => r.origin)).size,
              );
              const sources = await panel
                .locator('.hm-q-all .hm-q-origin td:first-child span')
                .allTextContents();
              for (const name of ['Notification wake-ups', 'Card work'])
                assert.equal(sources.filter((x) => x === name).length, 1, name);
            },
          ),
      ],
      [
        where + ': badge from the default tab, error with retry',
        async () => {
          const server = { status: { quota: 500 } },
            { page, errors } = await makePage({ desktop, server });
          try {
            await open(page, address(desktop, 'tab=quotas'));
            const alert = page.getByRole('alert').filter({ hasText: 'Could not load the quotas' });
            await alert.waitFor();
            server.status = null;
            await alert.getByRole('button', { name: 'Retry' }).click();
            await card(page, 'claude').waitFor();
            await open(page, desktop ? '/?reload=1#/usage?days=7' : '/?days=7');
            await tabButton(page, 'Quotas').locator('.hm-badge').waitFor();
            assert.equal(await tabButton(page, 'Costs').getAttribute('aria-selected'), 'true');
            assert.deepEqual(errors, []);
          } finally {
            await page.close();
          }
        },
      ],
      ...[1280, 390].map((width) => [
        `${where}: fits at ${width}, targets and focus`,
        () =>
          withPage({ desktop, width }, 'tab=quotas', async ({ page }) => {
            const small = () =>
              page
                .locator(
                  '#hm-panel button:visible, #hm-panel input:visible, #hm-panel summary:visible, .hm-tabs button',
                )
                .evaluateAll((n) =>
                  n
                    .map((x) => ({
                      text: x.textContent.slice(0, 30),
                      height: x.getBoundingClientRect().height,
                    }))
                    .filter((x) => x.height < 43.99),
                );
            const shot = async (name) => {
              if (desktop) return;
              await page.screenshot({
                path: join(shots, name + '-' + width + '.png'),
                fullPage: true,
              });
            };
            await page.locator('.hm-q-card').first().waitFor();
            await page.waitForTimeout(600);
            assert.equal(await overflows(page), false);
            await shot('overview');
            for (const id of ['gemini', 'claude']) {
              await head(page, id).click();
              assert.equal(await overflows(page), false, id);
              if (width === 390) assert.deepEqual(await small(), [], id);
            }
            await page.getByText(/All providers/).click();
            assert.equal(await overflows(page), false, 'all providers');
            await page.getByText(/All providers/).click();
            await page.keyboard.press('Shift+Tab');
            assert.notEqual(
              await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle),
              'none',
            );
            await page.evaluate(() => {
              document.activeElement.blur();
              window.scrollTo(0, 0);
            });
            await page.mouse.move(0, 0);
            await shot('detail');
          }),
      ]),
    ];
  }),
);
