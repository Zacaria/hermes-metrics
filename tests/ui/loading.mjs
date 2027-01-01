import { makePage, open, run, assert, eachView, overflows, frenchIn } from './render.mjs';

const restart = 'Restart Hermes to finish updating this page.';
// Longer than the 5 s polling delay.
const pastNextPoll = (page) => page.waitForTimeout(5600);

async function cold(width, desktop = false) {
  const { page, errors } = await makePage({ width, desktop, server: { cold: true } });
  try {
    await open(page, desktop ? '/#/usage?days=7' : '/?days=7');
    if (width === 390) await page.locator('.hm-mobile-project > summary').click();
    const rack = page.locator(
      width === 390 ? '.hm-mobile-project .hm-rack' : '.hm-desktop-project .hm-rack',
    );
    assert.match(await rack.innerText(), /Calculating…/);
    await eachView(page, async (view) => {
      // Quotas do not wait for the period's figures: only the folded token breakdown does.
      if (view === 'Quotas') await page.locator('#hm-panel .hm-q-card').first().waitFor();
      else
        assert.match(
          await page.locator('#hm-panel').innerText(),
          /Calculating the last 7 days\. Figures appear as soon as it is done\./,
          view,
        );
      assert.doesNotMatch(
        await page.locator('main').innerText(),
        /No project matches|No savings found|No usage|No task matches|\b0 simple|\b0 tasks/,
        view,
      );
      assert.equal(await overflows(page), false, view);
      assert.deepEqual(await frenchIn(page), [], view);
    });
    await page.getByRole('button', { name: '30 d', exact: true }).click();
    await page
      .locator('#hm-panel')
      .getByText(
        'Calculating the last 30 days. This can take a minute. Figures appear as soon as it is done.',
      )
      .waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

// What each real fetcher throws on a missing route.
const missing = {
  'web fetchJSON (ApiError)': {
    thrown: {
      name: 'ApiError',
      status: 404,
      message: 'No such API endpoint: /api/plugins/hermes-metrics/summary',
    },
  },
  'desktop ctx.rest': { desktop: true, thrown: { message: '404: {"detail":"Not Found"}' } },
  'desktop ctx.rest, raw IPC rejection': {
    desktop: true,
    thrown: {
      message: 'Error invoking remote method \'hermes:api\': Error: 404: {"detail":"Not Found"}',
    },
  },
  'desktop in a browser (BrowserApiError)': {
    desktop: true,
    thrown: { name: 'BrowserApiError', status: 404, message: '404: Not Found' },
  },
};
async function outdated(options, server) {
  const { page, errors, requests } = await makePage({ ...options, server });
  try {
    await page.goto('http://hm.test/' + (options.desktop ? '#/usage?days=7' : '?days=7'));
    await page.getByRole('alert').getByText(restart, { exact: true }).waitFor();
    assert.equal(await page.locator('main').innerText(), restart);
    await pastNextPoll(page);
    assert.deepEqual(
      [...requests].sort(),
      ['context', 'insights', 'quota', 'summary'],
      'no polling',
    );
    assert.deepEqual(await frenchIn(page), []);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
async function otherError(desktop) {
  const server = { status: { summary: 500, insights: 500 } },
    { page } = await makePage({ desktop, server });
  try {
    await page.goto('http://hm.test/' + (desktop ? '#/usage?tab=models' : '?tab=models'));
    await page.getByRole('alert').filter({ hasText: 'Could not load the task data:' }).waitFor();
    assert.equal(await page.getByText(restart).count(), 0);
    assert.deepEqual(await frenchIn(page), []);
    server.status = null;
    await page.getByRole('button', { name: 'Retry' }).click();
    await page.locator('#hm-panel tbody tr').first().waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
  } finally {
    await page.close();
  }
}

await run([
  ['cold 1280', () => cold(1280)],
  ['cold 390', () => cold(390)],
  ['cold desktop', () => cold(1280, true)],
  [
    'warming polling delays follow blank state',
    async () => {
      for (const cold of [true, false]) {
        const { page } = await makePage({ server: cold ? { cold: true } : { stale: true } });
        try {
          await page.addInitScript(() => {
            window.pollDelays = [];
            const original = window.setTimeout;
            window.setTimeout = (fn, ms, ...args) => {
              if (ms === 1000 || ms === 5000) window.pollDelays.push(ms);
              return original(fn, ms, ...args);
            };
          });
          await open(page);
          await page.waitForFunction(() => window.pollDelays.length >= 2);
          assert.deepEqual((await page.evaluate(() => window.pollDelays)).slice(0, 2), [
            cold ? 1000 : 5000,
            cold ? 1000 : 5000,
          ]);
        } finally {
          await page.close();
        }
      }
    },
  ],
  [
    'polling reaches ready without click',
    async () => {
      const server = { cold: true },
        { page } = await makePage({ server });
      try {
        await open(page);
        await page.locator('#hm-panel .hm-pending').waitFor();
        server.ready = true;
        await page.locator('#hm-panel .hm-pending').waitFor({ state: 'detached', timeout: 12000 });
        assert.match(await page.locator('#hm-panel').innerText(), /API-equivalent cost: \$/);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'stale filled stays visible',
    async () => {
      const { page } = await makePage({ server: { stale: true } });
      try {
        await open(page);
        await page.waitForTimeout(300);
        assert.equal(await page.locator('#hm-panel .hm-pending').count(), 0);
        assert.doesNotMatch(
          await page.locator('.hm-desktop-project .hm-rack').innerText(),
          /Calculating/,
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'failure shown once, then polling recovers',
    async () => {
      const message = 'The calculation failed (RuntimeError: test). It will be retried.',
        server = { cold: true, failure: message },
        { page } = await makePage({ server });
      try {
        await open(page);
        await page.getByRole('alert').getByText(message).waitFor();
        assert.equal(await page.getByRole('alert').count(), 1);
        assert.match(
          await page.locator('#hm-panel').innerText(),
          /No figures for this period yet\./,
        );
        server.failure = null;
        server.ready = true;
        await page.locator('#hm-panel .hm-pending').waitFor({ state: 'detached', timeout: 12000 });
        assert.equal(await page.getByRole('alert').count(), 0);
      } finally {
        await page.close();
      }
    },
  ],
  // The summary is still warming, so a poll is pending when the 404 arrives: it must be cancelled.
  ...Object.entries(missing).map(([name, options]) => [
    '404 from ' + name,
    () => outdated(options, { cold: true, status: { insights: 404 } }),
  ]),
  ...[false, true].map((desktop) => [
    'old contract, ' + (desktop ? 'desktop' : 'web'),
    () => outdated({ desktop }, { contract: '0', stale: true }),
  ]),
  ['a web 500 is not a missing route', () => otherError(false)],
  ['a desktop 500 mentioning 404 is not a missing route', () => otherError(true)],
]);
