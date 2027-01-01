import { makePage, open, run, assert } from './render.mjs';
await run([
  [
    'French dynamic quota, context and task strings and accessible labels',
    async () => {
      const { page, errors } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=quotas&days=7');
        await page.getByText('Renouvellement', { exact: false }).first().waitFor();
        await page.getByRole('button', { name: /Claude.*Détails/ }).click();
        await page
          .getByText(/utilisation estimée au renouvellement/)
          .first()
          .waitFor();
        await page.getByRole('tab', { name: /^Contexte/ }).click();
        await page.getByText(/Avant la première réponse/).waitFor();
        await page.getByText('Outils Hermes et extensions').waitFor();
        await page.getByLabel(/Hausse :/).waitFor();
        await page.getByRole('tab', { name: /^Modèles/ }).click();
        await page.getByText(/tâches dans cette sélection/).waitFor();
        await page.getByRole('tab', { name: /^Tâches/ }).click();
        await page.getByLabel('Ouvrir la session').first().waitFor();
        await page.getByRole('button', { name: 'Durée et coût', exact: true }).click();
        await page.getByLabel(/Durée et coût de \d+ tâches/).waitFor();
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByLabel(/Duration and cost of \d+ tasks/).waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French detailed explanations, quota notes and chart titles switch back',
    async () => {
      const { page, errors } = await makePage({
        desktop: true,
        language: 'fr',
        server: {
          quota: (d) => {
            d.configured = false;
            d.errors = ['Quota reading unavailable: /my/path', 'Invalid quota window'];
          },
          context: (d) => {
            d.alert = { enabled: true, percent: 25, min_sessions: 5 };
          },
        },
      });
      try {
        await open(page, '/#/usage?tab=quotas&days=7');
        await page.getByText(/Les quotas ne sont pas configurés/).waitFor();
        await page.getByText('Relevé de quota indisponible : /my/path').waitFor();
        await page.getByText('Période de quota invalide').waitFor();
        await page.getByRole('tab', { name: /^Contexte/ }).click();
        await page.locator('.hm-how summary').click();
        await page.getByText(/La taille initiale correspond/).waitFor();
        await page.getByText(/Une hausse d’au moins 25 %/).waitFor();
        await page.getByRole('tab', { name: /^Tâches/ }).click();
        await page.getByRole('button', { name: 'Tâches commencées', exact: true }).click();
        await page
          .locator('svg title')
          .filter({ hasText: 'durée active médiane' })
          .first()
          .waitFor({ state: 'attached' });
        await page.getByRole('button', { name: 'Durée et coût', exact: true }).click();
        const chart = page.locator('.hm-dots .hm-svg'),
          tip = page.locator('.hm-dots .hm-tooltip');
        await chart.scrollIntoViewIfNeeded();
        const box = await chart.boundingBox();
        for (let y = box.y + 4; y < box.y + box.height && (await tip.isHidden()); y += 12)
          for (let x = box.x + 4; x < box.x + box.width && (await tip.isHidden()); x += 12) {
            await page.mouse.move(x, y);
            await page.evaluate(() => new Promise(requestAnimationFrame));
          }
        assert.equal(await tip.isVisible(), true);
        assert.match(await tip.innerText(), /plus coûteuse|plus longue/);
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByRole('button', { name: 'Started tasks', exact: true }).click();
        await page
          .locator('svg title')
          .filter({ hasText: 'median active time' })
          .first()
          .waitFor({ state: 'attached' });
        await page.getByRole('tab', { name: /^Context/ }).click();
        await page.getByText(/Start size is the tokens/).waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French fallback errors preserve unknown diagnostic details',
    async () => {
      const a = await makePage({
        desktop: true,
        language: 'fr',
        thrown: { message: '' },
        server: { status: { quota: 500 } },
      });
      try {
        await open(a.page, '/#/usage?tab=quotas&days=7');
        await a.page
          .getByRole('alert')
          .filter({ hasText: 'Impossible de lire les données.' })
          .waitFor();
      } finally {
        await a.page.close();
      }
      const b = await makePage({
        desktop: true,
        language: 'fr',
        thrown: { message: 'custom backend detail' },
        server: { status: { quota: 500 } },
      });
      try {
        await open(b.page, '/#/usage?tab=quotas&days=7');
        await b.page.getByRole('alert').filter({ hasText: 'custom backend detail' }).waitFor();
      } finally {
        await b.page.close();
      }
    },
  ],
  [
    'French quota and context failure alerts and empty task filter',
    async () => {
      const q = await makePage({
        desktop: true,
        language: 'fr',
        server: { status: { quota: 500 } },
      });
      try {
        await open(q.page, '/#/usage?tab=quotas&days=7');
        await q.page
          .getByRole('alert')
          .filter({ hasText: 'Impossible de charger les quotas' })
          .waitFor();
      } finally {
        await q.page.close();
      }
      const c = await makePage({
        desktop: true,
        language: 'fr',
        server: { status: { context: 500 } },
      });
      try {
        await open(c.page, '/#/usage?tab=context&days=7');
        await c.page
          .getByRole('alert')
          .filter({ hasText: 'Impossible de charger les données de contexte' })
          .waitFor();
      } finally {
        await c.page.close();
      }
      const t = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(t.page, '/#/usage?tab=tasks&days=7');
        await t.page
          .getByRole('searchbox', { name: 'Rechercher', exact: true })
          .fill('not-a-match-123');
        await t.page.getByText('Aucune tâche ne correspond à ces filtres.').waitFor();
      } finally {
        await t.page.close();
      }
    },
  ],
]);
