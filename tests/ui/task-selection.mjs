import {chromium} from '/home/hermes/repos/botters/node_modules/playwright/index.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=new URL('../../',import.meta.url);
const files={'/':'tests/ui/harness.html','/index.js':'dashboard/dist/index.js','/style.css':'dashboard/dist/style.css','/react.js':'/home/hermes/repos/havesomecode/node_modules/react/umd/react.development.js','/react-dom.js':'/home/hermes/repos/havesomecode/node_modules/react-dom/umd/react-dom.development.js','/api/plugins/hermes-metrics/summary':'tests/fixtures/summary.sample.json','/api/plugins/hermes-metrics/activity':'tests/fixtures/activity.sample.json','/api/plugins/hermes-metrics/insights':'tests/fixtures/insights.sample.json'};
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:1280,height:900},locale:'fr-FR'});
 await page.route('http://hm.test/**',async route=>{const path=new URL(route.request().url()).pathname,f=files[path];if(!f)return route.fulfill({status:404});let body=readFileSync(f.startsWith('/')?f:new URL(f,base));if(path.endsWith('/insights')){const a=JSON.parse(body);const sample=a.tasks[0];a.tasks=Array.from({length:25},(_,i)=>({...sample,session_id:'s'+i,title:'Task '+i,model:i===24?'gpt-6.1-terra':'claude-opus-5-5',project:'fiction-boreale',total_cost_usd:25-i,own_cost_usd:25-i,subagents_cost_usd:0}));body=JSON.stringify(a);}await route.fulfill({body,contentType:path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.includes('/api/')?'application/json':'text/html'});});
 await page.goto('http://hm.test/?periode=7');await page.locator('#hm-taches').waitFor();
 const task=page.locator('#hm-taches');assert.equal(await task.locator('.hm-task-bar').count(),20);await task.getByRole('button',{name:'Afficher les 5 autres tâches'}).click();assert.equal(await task.locator('.hm-task-bar').count(),25);
 await page.locator('#hm-modeles').getByRole('button',{name:'gpt-6.1-terra'}).click();assert.equal(await task.locator('.hm-task-bar').count(),1);assert.match(await task.innerText(),/Task 24/);
 await page.locator('#hm-projets .hm-project-bar').getByRole('button',{name:'fiction-boreale',exact:true}).click();assert.equal(await task.locator('.hm-task-bar').count(),1);assert.equal(new URL(page.url()).searchParams.get('projet'),'fiction-boreale');
 await page.goBack();assert(!new URL(page.url()).searchParams.has('projet'));assert.match(await task.innerText(),/Task 24/);
 console.log('PASS task selection beyond top 20, expansion, model/project filters and history');
} finally {await browser.close();}
