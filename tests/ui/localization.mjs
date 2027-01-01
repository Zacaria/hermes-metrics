import { makePage, open, run, assert } from './render.mjs';

await run([
  [
    'Punctuated sentences translate in French and English',
    async () => {
      const { page, errors } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=quotas&days=7');
        await page
          .getByText(
            'Les quotas concernent tout le compte : le filtre de projet ne s’applique pas. La période modifie uniquement la répartition des tokens.',
            { exact: true },
          )
          .waitFor();
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page
          .getByText(
            'Quotas are account-wide: the project filter does not apply. The period only changes the token breakdown.',
            { exact: true },
          )
          .waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'Number and date formatting follows a live language switch',
    async () => {
      const { page, errors } = await makePage({ desktop: true, language: 'en' });
      try {
        await open(page, '/#/usage?tab=costs&days=7');
        const figure = page.locator('.hm-figure strong').first();
        await figure.waitFor();
        const english = await figure.innerText();
        assert.match(english, /\$\d+\.\d{2}/);
        await page.evaluate(() => window.hmSetLanguage('fr'));
        await page.waitForFunction(() =>
          /\$\d+,\d{2}/.test(document.querySelector('.hm-figure strong')?.textContent),
        );
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.waitForFunction(
          (expected) => document.querySelector('.hm-figure strong')?.textContent === expected,
          english,
        );
        await page.getByRole('tab', { name: /^Quotas/ }).click();
        const renewal = page.locator('.hm-q-window-head').first();
        const englishDate = await renewal.innerText();
        await page.evaluate(() => window.hmSetLanguage('fr'));
        await page.waitForFunction(
          // biome-ignore lint/performance/useDomNodeTextContent: compared with a Playwright innerText() reading
          (expected) => document.querySelector('.hm-q-window-head')?.innerText !== expected,
          englishDate,
        );
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.waitForFunction(
          // biome-ignore lint/performance/useDomNodeTextContent: compared with a Playwright innerText() reading
          (expected) => document.querySelector('.hm-q-window-head')?.innerText === expected,
          englishDate,
        );
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French follows the host and changes live without losing the selected tab',
    async () => {
      const { page, errors } = await makePage({ desktop: true, language: 'en' });
      try {
        await open(page, '/#/usage?tab=models&days=7');
        await page.getByRole('tab', { name: 'Models' }).waitFor();
        await page.evaluate(() => window.hmSetLanguage('fr'));
        for (const name of ['Coûts', 'Quotas', 'Contexte', 'Modèles', 'Économies', 'Tâches'])
          await page.getByRole('tab', { name: new RegExp('^' + name + '(?: \\d+)?$') }).waitFor();
        assert.equal(
          await page
            .getByRole('tab', { name: 'Modèles', exact: true })
            .getAttribute('aria-selected'),
          'true',
        );
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByRole('tab', { name: 'Models' }).waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French is selected on first render independently of browser locale',
    async () => {
      const { page } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=tasks&days=7');
        await page.getByRole('tab', { name: 'Tâches', exact: true }).waitFor();
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French translates the heading on each tab',
    async () => {
      const { page } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=costs&days=7');
        for (const [tab, heading] of [
          ['Coûts', 'Où va l’argent ?'],
          ['Quotas', 'Qu’est-ce qui utilise mes quotas ?'],
          ['Contexte', 'Combien coûte une nouvelle conversation ?'],
          ['Modèles', 'Quel modèle pour quel type de tâche ?'],
          ['Économies', 'Que changer en premier ?'],
          ['Tâches', 'Combien a coûté chaque tâche ?'],
        ]) {
          await page.getByRole('tab', { name: new RegExp('^' + tab + '(?: \\d+)?$') }).click();
          await page.getByRole('heading', { level: 2, name: heading, exact: true }).waitFor();
        }
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French translates the main controls',
    async () => {
      const { page } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=costs&days=7');
        await page.getByRole('button', { name: 'Actualiser', exact: true }).waitFor();
      } finally {
        await page.close();
      }
    },
  ],
  [
    'Costs views and shared controls translate and switch back live',
    async () => {
      const { page, errors } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=costs&days=7');
        await page.getByText('Coût équivalent API', { exact: true }).first().waitFor();
        await page.getByRole('columnheader', { name: 'Facturation' }).waitFor();
        await page.getByRole('searchbox', { name: 'Rechercher un projet' }).last().waitFor();
        await page.getByRole('button', { name: 'Par projet', exact: true }).click();
        await page.getByRole('columnheader', { name: 'Part' }).waitFor();
        await page.getByRole('button', { name: 'Calendrier', exact: true }).click();
        await page.getByRole('region', { name: 'Calendrier d’utilisation' }).waitFor();
        await page.getByText('Contour : période sélectionnée').first().waitFor();
        await page.getByRole('button', { name: 'Heures', exact: true }).click();
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByRole('button', { name: 'Hours', exact: true }).waitFor();
        await page.getByText('API-equivalent cost', { exact: true }).first().waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French localizes loading, empty and error states',
    async () => {
      const { page, errors } = await makePage({
        desktop: true,
        language: 'fr',
        server: { cold: true, delay: 200 },
      });
      try {
        await page.goto('http://hm.test/#/usage?tab=costs&days=7');
        await page.getByText(/Calcul des 7 derniers jours/).waitFor();
        await page.close();
        const empty = await makePage({
          desktop: true,
          language: 'fr',
          server: {
            edit: (name, d) => {
              if (name === 'insights') d.facts.rows = [];
            },
          },
        });
        try {
          await open(empty.page, '/#/usage?tab=costs&days=7');
          await empty.page
            .getByText('Aucune utilisation enregistrée ces 7 derniers jours.')
            .waitFor();
        } finally {
          await empty.page.close();
        }
        const failed = await makePage({
          desktop: true,
          language: 'fr',
          server: { status: { insights: 500 } },
        });
        try {
          await open(failed.page, '/#/usage?tab=costs&days=7');
          await failed.page
            .getByRole('alert')
            .filter({ hasText: 'Impossible de charger les données de coût' })
            .waitFor();
          await failed.page.getByRole('button', { name: 'Réessayer' }).waitFor();
        } finally {
          await failed.page.close();
        }
        assert.deepEqual(errors, []);
      } finally {
        if (!page.isClosed()) await page.close();
      }
    },
  ],
  [
    'French translates controls across the remaining views and switches back',
    async () => {
      const { page, errors } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=quotas&days=7');
        await page
          .getByText(
            'Les quotas concernent tout le compte : le filtre de projet ne s’applique pas. La période modifie uniquement la répartition des tokens.',
          )
          .waitFor();
        assert.match(await page.locator('.hm-q-text').first().innerText(), /utilisé/);
        await page.getByRole('tab', { name: /^Contexte/ }).click();
        await page.getByRole('columnheader', { name: 'Taille initiale' }).waitFor();
        await page.getByRole('tab', { name: /^Modèles/ }).click();
        await page.getByRole('columnheader', { name: 'Part des dépenses' }).waitFor();
        await page.getByRole('tab', { name: /^Économies/ }).click();
        await page
          .getByText(
            'Les dollars correspondent aux tarifs API : avec un abonnement, vous économisez du quota, pas de l’argent.',
          )
          .waitFor();
        await page.getByRole('tab', { name: /^Tâches/ }).click();
        await page.getByRole('button', { name: 'Avec des sous-agents', exact: true }).waitFor();
        await page.getByRole('columnheader', { name: 'Durée' }).waitFor();
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByRole('button', { name: 'With sub-agents', exact: true }).waitFor();
        await page.getByRole('columnheader', { name: 'Duration' }).waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French localizes an actual backend warning',
    async () => {
      const { page } = await makePage({
        desktop: true,
        language: 'fr',
        server: { failure: 'Recorded calls unavailable' },
      });
      try {
        await open(page, '/#/usage?tab=costs&days=7');
        await page
          .getByRole('alert')
          .filter({ hasText: /appels enregistrés/i })
          .first()
          .waitFor();
        assert.equal(await page.getByText('Recorded calls unavailable').count(), 0);
      } finally {
        await page.close();
      }
    },
  ],
]);
