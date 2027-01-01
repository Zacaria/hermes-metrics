// Needs `npm install` in tests/ui. CHROMIUM_PATH picks a browser; otherwise the system's Chromium, then Playwright's.
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const root = new URL('../../', import.meta.url);
const packageFile = (name, file) =>
  join(dirname(createRequire(import.meta.url).resolve(name + '/package.json')), file);
const systemChromium = '/usr/bin/chromium';
export const fixture = (name) =>
  JSON.parse(readFileSync(new URL(`tests/fixtures/${name}.sample.json`, root)));
export const contextFixture = () =>
  JSON.parse(readFileSync(new URL('tests/ui/context.sample.json', root)));
export const units = (() => {
  const s = fixture('summary');
  return s.tasks.map((row) => Object.fromEntries(s.task_columns.map((c, i) => [c, row[i]])));
})();
const files = {
  '/': 'tests/ui/harness.html',
  '/index.js': 'dashboard/dist/index.js',
  '/style.css': 'dashboard/dist/style.css',
  '/react.js': packageFile('react', 'umd/react.development.js'),
  '/react-dom.js': packageFile('react-dom', 'umd/react-dom.development.js'),
};
export const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync(systemChromium) ? systemChromium : undefined),
  headless: true,
  args: ['--no-sandbox'],
});
// The sample signal, with the reserves saved during the test and the margins they give.
function quotaFixture(server) {
  const data = fixture('quota');
  for (const s of data.subscriptions) {
    const percent = server.reserveValues?.[s.id];
    if (percent == null) continue;
    s.reserve_percent = percent;
    for (const w of s.windows)
      if (w.margin_percent != null) w.margin_percent = 100 - percent - w.forecast_percent;
  }
  server.quota?.(data);
  return data;
}
// `server` is read on every request, so a test can change what the API answers while the page runs.
// `thrown` replaces the error the page receives for a failed request (the shapes of the real fetchers).
export async function makePage({
  width = 1280,
  desktop = false,
  server = {},
  thrown = null,
  hostHeight = null,
  panel = null,
  language = 'en',
} = {}) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    locale: 'en-US',
    timezoneId: 'Europe/Paris',
  });
  await page.addInitScript((lang) => {
    window.hmLanguage = lang;
  }, language);
  page.setDefaultTimeout(5000);
  const errors = [],
    requests = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (thrown)
    await page.addInitScript((value) => {
      window.hmThrown = value;
    }, thrown);
  await page.route('http://hm.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/api/plugins/hermes-metrics/')) {
      const name = path.split('/').pop();
      requests.push(name);
      if (path.endsWith('/fix/preview')) {
        const body = route.request().postDataJSON();
        server.previews = (server.previews || 0) + 1;
        server.previewed = body;
        if (server.previewStatus)
          return route.fulfill({ status: server.previewStatus, json: { detail: 'error' } });
        return route.fulfill({
          json: {
            preview: 'shown-' + server.previews,
            title: 'Usage: a fictional title',
            body: server.body || 'First line\n\n<b>Second</b> line',
            fr: { title: 'Usage : un titre fictif', body: 'Première ligne' },
            assignee: 'builder',
            board: 'fictional',
            boards: [
              { slug: 'default', name: 'Default' },
              { slug: 'fictional', name: 'Fictional' },
              { slug: 'side', name: 'Side projects' },
            ],
            card: null,
          },
        });
      }
      if (name === 'fix') {
        const req = route.request();
        server.posts ||= [];
        server.posts.push({ method: req.method(), body: req.postDataJSON() });
        if (server.fixDelay) await new Promise((resolve) => setTimeout(resolve, server.fixDelay));
        if (server.fixStatus)
          return route.fulfill({ status: server.fixStatus, json: { detail: 'error' } });
        return route.fulfill({
          json: {
            board: 'fictional',
            card_id: 't_1234567890abcdef',
            status: 'ready',
            created: true,
          },
        });
      }
      if (server.delay) await new Promise((resolve) => setTimeout(resolve, server.delay));
      if (path.endsWith('/quota/reserve')) {
        const request = route.request(),
          body = request.postDataJSON();
        server.reserves ||= [];
        server.reserves.push({ method: request.method(), body });
        if (server.reserveDelay)
          await new Promise((resolve) => setTimeout(resolve, server.reserveDelay));
        if (server.reserveStatus)
          return route.fulfill({ status: server.reserveStatus, json: { detail: 'error' } });
        server.reserveValues ||= {};
        server.reserveValues[body.subscription] = body.percent;
        return route.fulfill({ json: quotaFixture(server) });
      }
      const status = ['summary', 'insights', 'quota', 'context'].includes(name)
        ? server.status?.[name]
        : 404;
      if (status)
        return route.fulfill({
          status,
          json: { detail: status === 404 ? 'Not Found' : 'upstream answered 404' },
        });
      if (name === 'quota') {
        const data = quotaFixture(server);
        if (server.contract) data.contract = server.contract;
        return route.fulfill({ json: data });
      }
      const cold = server.cold && !server.ready;
      const data =
        name !== 'context'
          ? fixture(cold ? 'cold-' + name : name)
          : {
              ...contextFixture(),
              ...(cold
                ? {
                    warming: true,
                    since: null,
                    agents: [],
                    compactions: { cards: [], conversations: [] },
                  }
                : {}),
            };
      if (server.stale) data.warming = true;
      if (server.contract) data.contract = server.contract;
      if (server.failure) {
        data.failure = server.failure;
        data.errors = [...(data.errors || []), server.failure];
      }
      (name === 'context' ? server.context : server.edit && ((d) => server.edit(name, d)))?.(data);
      return route.fulfill({ json: data });
    }
    const file = files[path];
    if (!file) return route.fulfill({ status: 404 });
    let body = readFileSync(file.startsWith('/') ? file : new URL(file, root));
    if (path === '/' && hostHeight)
      body = body
        .toString()
        .replace('<div id="root">', `<div id="root" style="height:${hostHeight}px;overflow:auto">`);
    // A host pane narrower than the window, next to a sidebar of the Hermes size.
    if (path === '/' && panel)
      body = body
        .toString()
        .replace('<div id="root">', `<div id="root" style="width:${panel}px;margin-left:240px">`);
    if (desktop && path === '/index.js') {
      body =
        readFileSync(new URL('desktop/plugin.js', root), 'utf8')
          .replace(
            "import * as sdk from '@hermes/plugin-sdk';",
            "const sdk = {host:{openSession:async id=>{if(window.failSession)throw Error('failed');window.openedSession=id;},navigate:window.hmNavigate}, ROUTES_AREA:'routes', SIDEBAR_NAV_AREA:'nav'};",
          )
          .replace("import * as React from 'react';", 'const React = window.React;')
          .replace('export default {', 'const plugin = {') +
        `
const listeners=new Set();let registeredBundles={};
window.hmSetLanguage=lang=>{window.hmLanguage=lang;listeners.forEach(fn=>fn());};
const resolve=(source,key)=>key.split('.').reduce((value,part)=>value && typeof value==='object' && !Array.isArray(value)?value[part]:undefined,source);
const i18n={register:b=>{registeredBundles=b;return ()=>{registeredBundles={};};},t:(key,...args)=>{let value=resolve(registeredBundles[window.hmLanguage],key);if(typeof value!=='string'&&typeof value!=='function')value=resolve(registeredBundles.en,key);return typeof value==='function'?value(...args):typeof value==='string'?value:key;},onLocaleChange:fn=>{listeners.add(fn);return ()=>listeners.delete(fn);}};
plugin.register({i18n,os:window.hmOs,rest: (path,options) => {window.restCalls ||= [];window.restCalls.push({path,options});return fetch('/api/plugins/hermes-metrics'+path,{...options,headers:options?.body?{'Content-Type':'application/json'}:undefined,body:options?.body?JSON.stringify(options.body):undefined}).then(async r=>{if(r.ok)return r.json();const thrown=window.hmThrown||{message:r.status+': '+await r.text()};throw Object.assign(Error(thrown.message),thrown);});},onDispose:()=>{},registerMany:items=>ReactDOM.createRoot(document.getElementById('root')).render(items.find(i=>i.id==='page').render())});`;
    }
    return route.fulfill({
      body,
      contentType: path.endsWith('.js')
        ? 'text/javascript'
        : path.endsWith('.css')
          ? 'text/css'
          : 'text/html',
    });
  });
  return { page, errors, requests };
}
export async function run(tests) {
  let failures = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log('PASS ' + name);
    } catch (e) {
      failures++;
      console.error('FAIL ' + name + ': ' + e.message);
    }
  }
  await browser.close();
  if (failures) process.exitCode = 1;
}
export async function open(page, url = '/?days=7') {
  const response = page.waitForResponse((r) => r.url().includes('/insights'));
  await page.goto('http://hm.test' + url);
  await response;
  await page.getByRole('heading', { level: 2 }).waitFor();
}
export const params = (page) => new URL(page.url()).searchParams;
export { assert };

export const tabs = [
  ['Costs', 'Where does the money go?', ['By model', 'By project', 'Calendar', 'Hours']],
  ['Quotas', 'What is using up my quotas?', []],
  ['Context', 'What does a new conversation cost?', []],
  ['Models', 'Which model does which kind of task?', []],
  ['Savings', 'What should change first?', []],
  [
    'Tasks',
    'What did each task cost?',
    ['List', 'With sub-agents', 'Timeline', 'Duration and cost', 'Started tasks', 'By profile'],
  ],
];
export const tabButton = (page, name) =>
  page.getByRole('tab', { name: new RegExp('^' + name + '( \\d+)?$') });
/** Visits every tab and sub-view; `check(label, subview)` runs on each one. */
export async function eachView(page, check) {
  for (const [tab, , subviews] of tabs) {
    await tabButton(page, tab).click();
    for (const sub of subviews.length ? subviews : [null]) {
      if (sub)
        await page.locator('#hm-panel').getByRole('button', { name: sub, exact: true }).click();
      await check(tab + (sub ? ' / ' + sub : ''), sub);
    }
  }
}
export const overflows = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const french =
  /[àâäçéèêëîïôöùûüœ]|(?<![\w-])(le|la|les|des|une|pour|avec|sans|tous|toutes|voir|jours?|mois|semaine|calcul|projets?|pistes?|recherche|afficher|actualiser|erreur|aucune?|depuis)(?![\w-])/i;
/** Every string the page holds, hidden ones and tooltips included, that looks French. */
export const frenchIn = async (page) =>
  (
    await page.evaluate(() => {
      const found = [],
        walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) =>
            n.parentElement.closest('script,style')
              ? NodeFilter.FILTER_REJECT
              : NodeFilter.FILTER_ACCEPT,
        });
      for (let n = walker.nextNode(); n; n = walker.nextNode()) found.push(n.textContent);
      for (const n of document.body.querySelectorAll('*'))
        for (const a of ['title', 'data-tip', 'data-label', 'aria-label', 'placeholder', 'alt'])
          if (n.getAttribute(a)) found.push(n.getAttribute(a));
      return found;
    })
  ).filter((text) => french.test(text));
// This helper is also run directly by the all-scripts check.
if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  await browser.close();
  console.log('PASS UI harness loads');
}
