import { makePage, open, run, assert, units } from './render.mjs';
const hashParams = (page) => new URLSearchParams(new URL(page.url()).hash.split('?')[1] || '');
await run([
  [
    'desktop hash navigation and history',
    async () => {
      const { page, errors } = await makePage({ desktop: true });
      try {
        await open(page, '/?host=keep#/usage?tab=models&days=7');
        await page.getByRole('tab', { name: 'Costs' }).click();
        assert.equal(hashParams(page).get('tab'), 'costs');
        assert.equal(new URL(page.url()).searchParams.get('host'), 'keep');
        await page.getByRole('button', { name: 'Calendar', exact: true }).click();
        assert.equal(hashParams(page).get('view'), 'calendar');
        await page.goBack();
        assert.equal(
          await page
            .getByRole('button', { name: 'By model', exact: true })
            .getAttribute('aria-pressed'),
          'true',
        );
        await page.goBack();
        assert.equal(
          await page.getByRole('tab', { name: 'Models' }).getAttribute('aria-selected'),
          'true',
        );
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'a task without a card opens its session',
    async () => {
      const { page } = await makePage({ desktop: true });
      try {
        await open(page, '/?host=keep#/usage?tab=tasks&days=7');
        const button = page.getByRole('button', { name: 'Open session' }).first();
        await button.click();
        const id = await page.evaluate(() => window.openedSession);
        assert(
          units.some((u) => u.session_id === id),
          String(id),
        );
      } finally {
        await page.close();
      }
    },
  ],
]);
