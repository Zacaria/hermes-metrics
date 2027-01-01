import { makePage, open, tabButton, run, assert } from './render.mjs';

await run([
  [
    'timeline search and sort fields align',
    async () => {
      const { page, errors } = await makePage();
      try {
        await open(page);
        await tabButton(page, 'Tasks').click();
        await page.getByRole('button', { name: 'Timeline', exact: true }).click();
        const search = await page.getByLabel('Search tasks').boundingBox();
        const sort = await page.locator('#hm-gantt-sort').boundingBox();
        assert.ok(search && sort);
        assert.ok(Math.abs(search.y - sort.y) < 1, `top differs: ${search.y} vs ${sort.y}`);
        assert.ok(Math.abs(search.y + search.height - sort.y - sort.height) < 1, 'bottom differs');
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
]);
