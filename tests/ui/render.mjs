import {chromium} from '/home/hermes/repos/botters/node_modules/playwright/index.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../../', import.meta.url);
export const fixture = name => JSON.parse(readFileSync(new URL(`tests/fixtures/${name}.sample.json`, root)));
export const units = (() => { const a=fixture('activity'); return a.units.map(row => Object.fromEntries(a.columns.map((c,i)=>[c,row[i]]))); })();
const files = {'/':'tests/ui/harness.html','/index.js':'dashboard/dist/index.js','/style.css':'dashboard/dist/style.css','/react.js':'/home/hermes/repos/havesomecode/node_modules/react/umd/react.development.js','/react-dom.js':'/home/hermes/repos/havesomecode/node_modules/react-dom/umd/react-dom.development.js'};
export const browser = await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
export async function makePage({width=1280, routing='ok', desktop=false, cold=false}={}) {
  const page=await browser.newPage({viewport:{width,height:900},locale:'fr-FR'});
  page.setDefaultTimeout(5000);
  const errors=[]; page.on('pageerror', e=>errors.push(String(e)));
  await page.route('http://hm.test/**', async route => {
    const path=new URL(route.request().url()).pathname;
    if(path.startsWith('/api/plugins/hermes-metrics/')) {
      const name=path.split('/').pop();
      if(name==='routing' && routing==='404') return route.fulfill({status:404});
      if(!['summary','activity','insights','routing'].includes(name)) return route.fulfill({status:404});
      const state=typeof cold==='object'?cold:{cold};
      const data=fixture(state.cold && !state.ready ? 'cold-'+name : name);
      if(state.stale) data.warming=true;
      if(state.failure) {data.failure=state.failure;data.errors=[...(data.errors||[]),state.failure];}
      if(name==='routing' && routing==='missing') delete data.matrix;
      return route.fulfill({json:data});
    }
    let file=files[path]; if(!file) return route.fulfill({status:404});
    let body=readFileSync(file.startsWith('/') ? file : new URL(file,root));
    if(desktop && path==='/index.js') {
      body=readFileSync(new URL('desktop/plugin.js',root),'utf8')
        .replace("import * as sdk from '@hermes/plugin-sdk';", "const sdk = {host:{openSession:async id=>{window.openedSession=id;}}, ROUTES_AREA:'routes', SIDEBAR_NAV_AREA:'nav'};")
        .replace("import * as React from 'react';", 'const React = window.React;')
        .replace('export default {', 'const plugin = {') + `
plugin.register({rest: path => fetch('/api/plugins/hermes-metrics'+path).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}),onDispose:()=>{},registerMany:items=>ReactDOM.createRoot(document.getElementById('root')).render(items.find(i=>i.id==='page').render())});`;
    }
    return route.fulfill({body,contentType:path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'});
  });
  return {page,errors};
}
export async function run(tests) {
 let failures=0;
 for(const [name,fn] of tests) { try { await fn(); console.log('PASS '+name); } catch(e) { failures++; console.error('FAIL '+name+': '+e.message); } }
 await browser.close(); if(failures) process.exitCode=1;
}
export async function open(page,url='/?periode=7') { const response=page.waitForResponse(r=>r.url().includes('/routing')); await page.goto('http://hm.test'+url); await response; await page.getByRole('heading',{level:2}).waitFor(); }
export const params = page => new URL(page.url()).searchParams;
export {assert};
// This helper is also run directly by the all-scripts check.
if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  await browser.close();
  console.log('PASS UI harness loads');
}
