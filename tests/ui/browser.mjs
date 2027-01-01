import { readFileSync } from 'node:fs';
import { makePage, open, run, assert, params, tabs, tabButton, units } from './render.mjs';

const selected = async (page, name) =>
  assert.equal(await tabButton(page, name).getAttribute('aria-selected'), 'true', name);
const pressed = async (page, name) =>
  assert.equal(
    await page.getByRole('button', { name, exact: true }).getAttribute('aria-pressed'),
    'true',
    name,
  );
// The date helpers of the page, taken from its source so that any timezone and day can be checked.
const calendar = () => {
  const source = readFileSync(new URL('../../dashboard/dist/index.js', import.meta.url), 'utf8');
  return new Function(
    'const pluginContext = null;' +
      source.slice(source.indexOf('  let zone ='), source.indexOf('  const number =')) +
      'return {setZone,dayKey,localTime,bucketStart};',
  )();
};
const version = JSON.parse(
  readFileSync(new URL('../../dashboard/manifest.json', import.meta.url), 'utf8'),
).version;
const utc = (...parts) => Date.UTC(...parts) / 1000;

await run([
  ...[false, true].map((desktop) => [
    'CSV download includes all sorted matches in ' + (desktop ? 'desktop' : 'dashboard'),
    async () => {
      const edit = (name, data) => {
        if (name !== 'summary') return;
        data.tasks = Array.from({ length: 13 }, (_, i) => {
          const row = [...data.tasks[0]],
            set = (field, value) => {
              row[data.task_columns.indexOf(field)] = value;
            };
          set(
            'title',
            i === 12 ? 'excluded' : i === 11 ? '=sample, "quoted"\nline' : 'sample ' + i,
          );
          set('tokens', i);
          set('cost_usd', null);
          set('tool_calls', 0);
          set('session_id', 'id-' + i);
          return row;
        });
      };
      const { page, errors } = await makePage({ desktop, server: { edit } });
      try {
        await open(
          page,
          (desktop ? '/?host=keep#/usage?' : '/?') +
            'tab=tasks&days=7&sort=tokens&dir=desc&q=sample',
        );
        const pending = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Export CSV' }).click();
        const file = await pending;
        assert.equal(file.suggestedFilename(), 'usage-tasks-7d.csv');
        const [header, ...rows] = readFileSync(await file.path(), 'utf8')
          .trimEnd()
          .split('\r\n');
        assert.equal(
          header,
          'started_at,kind,profile,project,title,model,level,active_s,tool_calls,api_calls,tokens,cost_usd,card_id,session_id',
        );
        assert.equal(rows.length, 12);
        assert.ok(rows[0].includes('"\'=sample, ""quoted""\nline"'));
        assert.match(rows[0], /Z,chat,.*?,0,6,11,,,id-11$/s);
        assert.ok(rows.every((row, i) => row.endsWith(',id-' + (11 - i))));
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'Costs is the default of six views',
    async () => {
      const { page, errors } = await makePage();
      try {
        await open(page);
        assert.equal(await page.getByRole('tab').count(), 6);
        await selected(page, 'Costs');
        assert.equal(await page.locator('h1:visible').textContent(), 'Usagev' + version);
        for (const [tab, question] of tabs) {
          await tabButton(page, tab).click();
          assert.equal(await page.getByRole('heading', { level: 2 }).innerText(), question);
          assert.equal(
            await page
              .locator('#hm-panel summary')
              .filter({ hasText: 'How it is calculated' })
              .count(),
            1,
          );
        }
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
  [
    'sub-view URL and browser history',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        await tabButton(page, 'Tasks').click();
        await page.getByRole('button', { name: 'Timeline', exact: true }).click();
        assert.equal(params(page).get('view'), 'timeline');
        await page.goBack();
        await pressed(page, 'List');
        await page.goBack();
        await selected(page, 'Costs');
      } finally {
        await page.close();
      }
    },
  ],
  [
    'unknown tab falls back to Costs',
    async () => {
      const { page } = await makePage();
      try {
        await open(page, '/?tab=unknown');
        await selected(page, 'Costs');
      } finally {
        await page.close();
      }
    },
  ],
  [
    'project search highlights the whole block and its shortcut focuses input',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        const block = page.locator('.hm-desktop-project .hm-rack-search'),
          input = block.locator('input');
        await block.locator('kbd').click();
        assert.equal(await input.evaluate((e) => e === document.activeElement), true);
        const styles = await block.evaluate((e) => ({
          ring: getComputedStyle(e).boxShadow,
          inputOutline: getComputedStyle(e.querySelector('input')).outlineStyle,
        }));
        assert.notEqual(styles.ring, 'none');
        assert.equal(styles.inputOutline, 'none');
      } finally {
        await page.close();
      }
    },
  ],
  [
    'keyboard tabs and project search',
    async () => {
      const { page } = await makePage();
      try {
        await open(page);
        await tabButton(page, 'Costs').focus();
        for (const [key, name] of [
          ['End', 'Tasks'],
          ['Home', 'Costs'],
          ['ArrowRight', 'Quotas'],
          ['ArrowLeft', 'Costs'],
          ['ArrowLeft', 'Tasks'],
        ]) {
          await page.keyboard.press(key);
          await selected(page, name);
        }
        await page.keyboard.press('Control+Alt+k');
        const search = page.locator('.hm-desktop-project input');
        assert.equal(await search.evaluate((e) => e === document.activeElement), true);
        await search.fill('lantern');
        assert.equal(
          await page.locator('.hm-desktop-project .hm-rack-groups .hm-strip').count(),
          1,
        );
        await search.press('Enter');
        assert.equal(params(page).get('project'), 'Lantern Notes');
        await search.press('Escape');
        assert.equal(await search.inputValue(), '');
        await search.fill('zzz');
        await page.locator('.hm-desktop-project').getByText('No project matches.').waitFor();
      } finally {
        await page.close();
      }
    },
  ],
  [
    'With sub-agents lists only sessions that started one',
    async () => {
      const { page } = await makePage({
        server: {
          edit: (name, data) => {
            if (name === 'insights')
              data.sessions = [
                { ...data.sessions[0], session_id: 'alone', title: 'Worked alone', subagents: 0 },
                { ...data.sessions[0], session_id: 'helped', title: 'Had help', subagents: 2 },
              ];
          },
        },
      });
      try {
        await open(page, '/?tab=tasks&view=subagents');
        const rows = page.locator('#hm-panel .hm-task-bar');
        assert.equal(await rows.count(), 1);
        assert.match(await rows.innerText(), /Had help[\s\S]*2 sub-agents/);
        assert.equal(await page.locator('#hm-panel').getByText('Worked alone').count(), 0);
        assert.match(await page.locator('#hm-panel').innerText(), /1 session with sub-agents/);
      } finally {
        await page.close();
      }
    },
  ],
  ...[false, true].map((desktop) => [
    (desktop ? 'desktop' : 'web') + ' card shows its title and copyable ID',
    async () => {
      const { page } = await makePage({ desktop });
      try {
        const card = units.find((u) => u.card_id);
        await open(
          page,
          (desktop ? '/#/usage?' : '/?') + 'tab=tasks&q=' + encodeURIComponent(card.title),
        );
        await page.getByText(card.title, { exact: true }).first().waitFor();
        await page.getByRole('button', { name: 'Copy card ID ' + card.card_id }).waitFor();
        assert.equal(
          await page.getByRole('button', { name: 'Open session' }).count(),
          desktop ? 1 : 0,
        );
      } finally {
        await page.close();
      }
    },
  ]),
  [
    'days and buckets follow any timezone, DST included',
    async () => {
      const tz = calendar();
      tz.setZone('America/New_York');
      assert.equal(tz.localTime('2026-03-08'), utc(2026, 2, 8, 5));
      assert.equal(tz.localTime('2026-03-09'), utc(2026, 2, 9, 4));
      assert.equal(tz.bucketStart(utc(2026, 2, 9, 3, 59), 86400), utc(2026, 2, 8, 5));
      assert.equal(tz.localTime('2026-11-01'), utc(2026, 10, 1, 4));
      assert.equal(tz.localTime('2026-11-02'), utc(2026, 10, 2, 5));
      assert.equal(tz.dayKey(utc(2026, 11, 15, 4, 30)), '2026-12-14');
      tz.setZone('Asia/Kolkata');
      assert.equal(tz.localTime('2026-12-15'), utc(2026, 11, 14, 18, 30));
      assert.equal(tz.bucketStart(utc(2026, 11, 15, 10, 45), 3600), utc(2026, 11, 15, 10, 30));
      for (const zone of [
        'America/New_York',
        'Asia/Kolkata',
        'Europe/Paris',
        'America/Santiago',
        'Australia/Lord_Howe',
        'UTC',
      ]) {
        tz.setZone(zone);
        for (let i = 0; i < 365; i++) {
          const day = new Date((utc(2026, 0, 1) + i * 86400) * 1000).toISOString().slice(0, 10),
            start = tz.localTime(day);
          assert.equal(tz.dayKey(start), day, zone + ' ' + day);
          assert.notEqual(tz.dayKey(start - 1), day, zone + ' starts ' + day);
          assert.equal(tz.bucketStart(start + 12 * 3600, 86400), start, zone + ' bucket ' + day);
        }
      }
    },
  ],
  [
    'the page shows the server timezone, not the browser one',
    async () => {
      const fourteenth = utc(2026, 11, 14, 5),
        fifteenth = fourteenth + 86400;
      const edit = (name, data) => {
        data.timezone = 'America/New_York';
        data.period = { days: 7, start: fourteenth - 5 * 86400, end: fifteenth + 86400 };
        if (name === 'summary')
          data.tasks = [utc(2026, 11, 15, 4, 30), utc(2026, 11, 15, 5, 30)].map((t, i) => {
            const row = [...data.tasks[0]],
              set = (c, v) => {
                row[data.task_columns.indexOf(c)] = v;
              };
            set('started_at', t);
            set('ended_at', t + 60);
            set('level', 'simple');
            set('title', 'Task ' + i);
            return row;
          });
        else
          data.facts.rows = [
            [fourteenth, 23, 0, 0, 1000, 0, 0, 0, 1, 0, 1],
            [fifteenth, 0, 0, 0, 1000, 0, 0, 0, 2, 0, 1],
          ];
      };
      // The browser of these tests is in Europe/Paris, where both tasks fall on December 15.
      const { page, errors } = await makePage({ server: { edit } });
      try {
        await open(page, '/?view=calendar');
        for (const label of ['Dec 14: $1.00', 'Dec 15: $2.00'])
          assert.equal(
            await page
              .getByRole('button', { name: new RegExp('^' + label.replace('$', '\\$')) })
              .count(),
            1,
            label,
          );
        await tabButton(page, 'Tasks').click();
        await page.getByRole('button', { name: 'Started tasks', exact: true }).click();
        const titles = (
          await page
            .locator('#hm-panel .hm-hover-band')
            .evaluateAll((n) => n.map((x) => x.dataset.tip))
        ).map((t) => t.split('\n')[0]);
        assert.deepEqual(titles, ['Dec 14 · total: 1 task', 'Dec 15 · total: 1 task']);
        await page.getByRole('button', { name: 'Timeline', exact: true }).click();
        assert.match(
          await page
            .locator('#hm-panel .hm-gantt-row')
            .filter({ hasText: 'Task 0' })
            .getAttribute('data-tip'),
          /Dec 14(, 2026)?, 23:30/,
        );
        await tabButton(page, 'Costs').click();
        await page.getByRole('button', { name: 'Calendar', exact: true }).click();
        await page.getByRole('button', { name: /^Dec 14:/ }).click();
        assert.equal(params(page).get('day'), '2026-12-14');
        await tabButton(page, 'Tasks').click();
        assert.match(await page.locator('.hm-answer').innerText(), /^1 task /);
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    },
  ],
]);
