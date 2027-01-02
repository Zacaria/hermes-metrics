import { makePage, open, run, assert, params, fixture, units, tabButton } from './render.mjs';

const { period } = fixture('summary');
const inPeriod = (u) => u.started_at >= period.start && u.started_at < period.end;
const matches = (u, f) =>
  (!f.model || u.model === f.model) &&
  (!f.project || u.project === f.project) &&
  (!f.level || u.level === f.level) &&
  (!f.kind || u.kind === f.kind) &&
  inPeriod(u);
const byCost = (list) => [...list].sort((a, b) => (b.cost_usd ?? -1) - (a.cost_usd ?? -1));
const grouped = (list) => {
  const groups = new Map();
  for (const u of list) {
    const k = u.project || 'No project';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(u);
  }
  return [...groups.values()].flat();
};
const count = (n) => n + (n === 1 ? ' task' : ' tasks');
const filter = (page, label) =>
  page.locator('.hm-task-filters label').filter({ hasText: new RegExp('^' + label) });
const titles = (page) =>
  page.locator('#hm-panel tbody tr td:first-child .hm-task-label').allTextContents();
const answers = async (page, n) =>
  assert.match(await page.locator('.hm-answer').innerText(), new RegExp('^' + count(n) + '\\b'));

await run([
  [
    'each saving opens its tasks, filtered and sorted by cost',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        await tabButton(page, 'Savings').click();
        const { leads } = fixture('insights');
        assert.equal(
          await tabButton(page, 'Savings').getAttribute('aria-label'),
          'Savings ' + leads.filter((x) => x.gain_usd > 0).length,
        );
        assert.equal(await page.locator('.hm-lead-list li').count(), leads.length);
        for (let i = 0; i < leads.length; i++) {
          const f = leads[i].filter,
            expected = units.filter((u) => matches(u, f)),
            item = page.locator('.hm-lead-list li').nth(i);
          assert(expected.length > 1, 'fixture lead ' + i);
          assert.match(await item.innerText(), new RegExp('\\n' + expected.length + ' tasks'));
          if (leads[i].gain_usd != null) assert.match(await item.innerText(), /What you save/);
          await item.getByRole('button').click();
          assert.equal(params(page).get('tab'), 'tasks');
          assert.equal(params(page).get('view'), 'list');
          assert.equal(params(page).get('sort'), 'cost');
          for (const key of ['model', 'project', 'level', 'kind'])
            assert.equal(params(page).get(key === 'kind' ? 'type' : key), f[key] ?? null);
          await answers(page, expected.length);
          assert.deepEqual(
            (await titles(page)).map((s) => s.trim()),
            grouped(byCost(expected).slice(0, 10)).map((u) => u.title),
          );
          await page.goBack();
        }
      } finally {
        await page.close();
      }
    },
  ],
  [
    'a saving with one matching task says so',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, data) => {
            if (name === 'insights') data.leads = [data.leads[0]];
            else {
              const f = fixture('insights').leads[0].filter,
                model = data.task_columns.indexOf('model'),
                level = data.task_columns.indexOf('level');
              data.tasks = [
                data.tasks.find((row) => row[model] === f.model && row[level] === f.level),
              ];
            }
          },
        },
      });
      try {
        await open(page, '/?tab=leads');
        await page.getByRole('button', { name: 'See the 1 task', exact: true }).waitFor();
      } finally {
        await page.close();
      }
    },
  ],
  [
    'a model row opens its tasks, and leaving drops the filters',
    async () => {
      const { page } = await makePage();
      try {
        await open(page, '/?tab=models');
        const row = page.locator('#hm-panel tbody tr').first(),
          shown = Number(await row.locator('td').nth(2).innerText());
        await row.getByRole('button').click();
        const q = params(page),
          expected = units.filter((u) =>
            matches(u, { model: q.get('model'), level: q.get('level') }),
          );
        assert.equal(q.get('tab'), 'tasks');
        assert(q.get('model') && q.get('level'));
        assert.equal(q.get('type'), null);
        assert.equal(expected.length, shown);
        await answers(page, shown);
        assert.equal(await filter(page, 'Model').locator('select').inputValue(), q.get('model'));
        assert.equal(await filter(page, 'Level').locator('select').inputValue(), q.get('level'));
        await tabButton(page, 'Costs').click();
        for (const key of ['model', 'level', 'type', 'q'])
          assert.equal(params(page).get(key), null, key + ' must not filter Costs silently');
      } finally {
        await page.close();
      }
    },
  ],
  [
    'a model row with no model or level opens only its unmeasured tasks',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, data) => {
            if (name !== 'summary') return;
            for (const key of ['model', 'level'])
              data.tasks[0][data.task_columns.indexOf(key)] = null;
          },
        },
      });
      try {
        await open(page, '/?tab=models&days=7');
        const row = page
          .getByRole('row')
          .filter({ has: page.getByRole('button', { name: 'not measured' }) });
        assert.equal(await row.locator('td').nth(2).innerText(), '1');
        await row.getByRole('button').click();
        await answers(page, 1);
        for (const key of ['Model', 'Level'])
          assert.equal(
            await filter(page, key).locator('option:checked').innerText(),
            'not measured',
          );
        await open(page, '/' + new URL(page.url()).search);
        await answers(page, 1);
        assert.deepEqual(
          (await titles(page)).map((s) => s.trim()),
          [units[0].title],
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'missing model and level filters are independent of real model names',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, data) => {
            if (name !== 'summary') return;
            data.tasks = data.tasks.slice(0, 4);
            const model = data.task_columns.indexOf('model'),
              level = data.task_columns.indexOf('level');
            data.tasks[0][model] = null;
            data.tasks[1][model] = 'null';
            data.tasks[2][model] = data.tasks[3][model] = 'none';
            data.tasks[2][level] = null;
          },
        },
      });
      try {
        await open(page, '/?tab=models');
        await page.getByRole('button', { name: 'not measured', exact: true }).click();
        await answers(page, 1);
        assert.equal(params(page).get('level'), units[0].level);
        const model = filter(page, 'Model').locator('select'),
          level = filter(page, 'Level').locator('select');
        await model.selectOption({ label: 'All' });
        await level.selectOption({ label: 'not measured' });
        await answers(page, 1);
        await model.selectOption({ label: 'none' });
        assert.equal(params(page).get('model'), 'none');
        await answers(page, 1);
        await level.selectOption({ label: 'All' });
        await answers(page, 2);
        await model.selectOption({ label: 'not measured' });
        await answers(page, 1);
        assert.deepEqual(
          (await titles(page)).map((s) => s.trim()),
          [units[0].title],
        );
      } finally {
        await page.close();
      }
    },
  ],
  [
    'type, level, search and sort filters',
    async () => {
      const { page } = await makePage();
      try {
        await open(page, '/?tab=tasks');
        const wanted = units.find((u) => u.kind === 'chat' && inPeriod(u)),
          word = wanted.title.replace(/ \(\d+\)$/, '');
        await filter(page, 'Type').locator('select').selectOption('chat');
        await filter(page, 'Level').locator('select').selectOption(wanted.level);
        await filter(page, 'Search').locator('input').fill(word);
        const expected = units.filter(
          (u) =>
            matches(u, { kind: 'chat', level: wanted.level }) &&
            u.title.toLowerCase().includes(word.toLowerCase()),
        );
        await answers(page, expected.length);
        assert.equal(params(page).get('q'), word);
        await page
          .getByRole('columnheader', { name: /^Started/ })
          .getByRole('button')
          .click();
        assert.equal(params(page).get('sort'), 'date');
        assert.deepEqual(
          (await titles(page)).map((s) => s.trim()),
          grouped([...expected].sort((a, b) => b.started_at - a.started_at).slice(0, 10)).map(
            (u) => u.title,
          ),
        );
        await page
          .getByRole('columnheader', { name: /^Duration/ })
          .getByRole('button')
          .click();
        assert.equal(
          (await titles(page))[0].trim(),
          [...expected].sort((a, b) => b.active_s - a.active_s)[0].title,
        );
        await filter(page, 'Search').locator('input').fill('nothing like this');
        await page.getByText('No task matches these filters.').waitFor();
      } finally {
        await page.close();
      }
    },
  ],
]);
