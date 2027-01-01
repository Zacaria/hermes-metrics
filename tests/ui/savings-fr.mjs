import { makePage, open, run, assert } from './render.mjs';

await run([
  ...[true, false].map((warming) => [
    'legacy French leads refresh without exposing English (warming=' + warming + ')',
    async () => {
      const server = {
        ready: false,
        edit: (name, d) => {
          if (name === 'insights') {
            d.warming = warming && !server.ready;
            d.leads = [
              {
                id: 'sample',
                key: 'sample',
                text: 'Legacy finding',
                action: 'Legacy action',
                gain_usd: 12,
                filter: {},
                ...(server.ready
                  ? { fr: { text: 'Constat actualisé', action: 'Action actualisée' } }
                  : {}),
              },
            ];
            d.fix = { assignee: 'builder', cards: {} };
          }
        },
      };
      const { page, requests } = await makePage({ desktop: true, language: 'fr', server });
      try {
        await open(page, '/#/usage?tab=leads');
        await page.locator('.hm-lead-list').waitFor();
        assert.doesNotMatch(
          await page.locator('#hm-panel').innerText(),
          /Legacy finding|Legacy action/,
        );
        assert.equal(await page.getByRole('button', { name: 'Corriger' }).count(), 0);
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByText('Legacy finding').waitFor();
        await page.getByRole('button', { name: 'Fix me' }).waitFor();
        await page.evaluate(() => window.hmSetLanguage('fr'));
        server.ready = true;
        await page.getByText('Constat actualisé').waitFor({ timeout: 8000 });
        await page.getByText('Action actualisée').waitFor();
        await page.getByRole('button', { name: 'Corriger' }).waitFor();
        assert(requests.filter((x) => x === 'insights').length >= 2);
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'sample leads have French text in the French view',
    async () => {
      const { page } = await makePage({ desktop: true, language: 'fr' });
      try {
        await open(page, '/#/usage?tab=leads');
        await page.getByText('6 tâches simples ont utilisé claude-opus-5-5.').waitFor();
        assert.doesNotMatch(
          await page.locator('#hm-panel').innerText(),
          /simple tasks ran|largest share|Sub-agents account/,
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French savings labels and accessibility switch live',
    async () => {
      const { page } = await makePage({
        desktop: true,
        language: 'fr',
        server: {
          edit: (name, d) => {
            if (name === 'insights')
              d.leads = [
                {
                  id: 'sample',
                  key: 'sample',
                  text: 'Fictional finding',
                  action: 'Check usage.',
                  fr: { text: 'Constat fictif', action: 'Vérifiez l’utilisation.' },
                  gain_usd: 12,
                  filter: { project: 'No matching project' },
                },
              ];
          },
        },
      });
      try {
        await open(page, '/#/usage?tab=leads&days=7');
        await page.locator('.hm-lead-list').waitFor();
        await page.getByText('Constat fictif').waitFor();
        assert.match(await page.locator('.hm-answer').innerText(), /économiser/);
        await page.getByRole('button', { name: 'Voir les tâches' }).waitFor();
        await page.getByText('sur 7 jours, estimation').waitFor();
        await page.locator('.hm-how summary').click();
        await page.getByText(/Les économies sont estimées/).waitFor();
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByRole('button', { name: 'See the tasks' }).waitFor();
        await page.getByText('Fictional finding').waitFor();
      } finally {
        await page.close();
      }
    },
  ],
  [
    'French fix dialog localizes its controls and errors',
    async () => {
      const server = {
        previewStatus: 500,
        edit: (name, d) => {
          if (name === 'insights') {
            d.leads = [
              {
                id: 'sample',
                key: 'sample',
                text: 'Fictional finding',
                fr: { text: 'Constat fictif' },
                gain_usd: 12,
                filter: {},
              },
            ];
            d.fix = { assignee: 'builder', cards: {} };
          }
        },
      };
      const { page } = await makePage({ desktop: true, language: 'fr', server });
      try {
        await open(page, '/#/usage?tab=leads');
        await page.getByRole('button', { name: 'Corriger' }).click();
        await page
          .getByRole('alert')
          .filter({ hasText: 'Impossible de charger l’aperçu.' })
          .waitFor();
        server.previewStatus = null;
        await page.getByRole('button', { name: 'Réessayer' }).click();
        await page
          .getByRole('option', { name: 'Fictional (actuel)' })
          .waitFor({ state: 'attached' });
        await page.getByText('Usage : un titre fictif').waitFor();
        assert.equal(server.previewed.language, 'fr');
        await page.evaluate(() => window.hmSetLanguage('en'));
        await page.getByText('Usage: a fictional title').waitFor();
        assert.equal(server.previewed.language, undefined);
      } finally {
        await page.close();
      }
    },
  ],
]);
