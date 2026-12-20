import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const require=createRequire('/home/hermes/repos/havesomecode/node_modules/react/package.json');
const React=require('react'), {renderToStaticMarkup}=require('react-dom/server');
const fixture=JSON.parse(readFileSync(new URL('../fixtures/summary.sample.json',import.meta.url)));
const activity=JSON.parse(readFileSync(new URL('../fixtures/activity.sample.json',import.meta.url)));
const source=readFileSync(new URL('../../dashboard/dist/index.js',import.meta.url),'utf8');
let Page;
const location={search:'',href:'http://localhost/consommation',hash:'',pathname:'/consommation'};
const window={__HERMES_PLUGIN_SDK__:{React,hooks:React,fetchJSON:async()=>fixture},__HERMES_PLUGINS__:{register:(id,p)=>{assert.equal(id,'hermes-metrics');Page=p;}}};
vm.runInNewContext(source,{window,location,URL,URLSearchParams,Intl,Math,Number,console});
const empty=structuredClone(fixture);empty.models=[];empty.units=[];empty.series.points=[];empty.levels={matrix:[],flags:[]};empty.overview.tokens.value=null;empty.overview.tokens.cache_read=null;empty.overview.api_cost_usd.value=null;empty.overview.units.value=null;empty.overview.sans_toi.pct=null;empty.overview.tokens_per_card.value=null;empty.waiting.open=[];empty.waiting.blocked_cards=0;empty.waiting.recorded_since=null;empty.waiting.median_response_s=null;
for(const tab of ['modeles','niveaux','travail','attente']) for(const [name,data] of [['full',fixture],['empty',empty]]) {
  location.search='?tab='+tab+'&periode=7';
  const html=renderToStaticMarkup(React.createElement(Page,{initialData:data}));
  assert.match(html,/Consommation/);assert.match(html,/Équivalent tarif API/);
  assert.equal(html.includes('En attente de toi'),name==='full');
  if(name==='empty')assert.match(html,/non mesuré/);
  assert.match(html,new RegExp('id="hm-panel-'+tab+'"'));
  if(tab==='travail' && name==='full')assert.match(html,/Livrer le plugin/);
  if(tab==='niveaux' && name==='full')assert.match(html,/de la dépense/);
  if(tab==='attente' && name==='empty')assert.match(html,/commence à l&#x27;installation/);
  console.log('PASS',tab,name);
}
for(const tab of ['modeles','niveaux','travail','attente','flux','agents','autonomie','resultats','objectifs']){
  location.search='?tab='+tab+'&periode=7';
  const html=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity}));
  assert.equal((html.match(/Comment c’est calculé/g)||[]).length,1,tab);
  for(const name of ['Parallélisme moyen','Demandes sans intervention','Bloqué sans autre travail','Cartes livrées'])assert.ok(html.includes(name),name);
}
const recent=structuredClone(fixture), now=new Date(), year=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',year:'numeric'}).format(now);
recent.waiting.open[0].requested_at=Date.UTC(Number(year),6,1,12)/1000;
location.search='?tab=modeles';
let html=renderToStaticMarkup(React.createElement(Page,{initialData:recent,initialActivity:activity}));
assert.doesNotMatch(html.match(/depuis ([^<]+)/)[1],/\b\d{4}\b/);
recent.waiting.open[0].requested_at=Date.UTC(Number(year)-1,6,1,12)/1000;
html=renderToStaticMarkup(React.createElement(Page,{initialData:recent,initialActivity:activity}));
assert.match(html.match(/depuis ([^<]+)/)[1],new RegExp(String(Number(year)-1)));
const band=search=>{location.search=search;return renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity})).match(/<section class="hm-figures" aria-label="Chiffres clés">.*?<\/section>/)[0];};
assert.equal(band('?tab=modeles'),band('?tab=modeles&de='+activity.period.start+'&a='+(activity.period.start+100)),'zoom must not change figures or deltas');
location.search='?tab=modeles&metrique=parallele';
assert.match(renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity})),/Sessions en parallèle/);
location.search='?tab=travail&periode=7';
const charts=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity}));
for(const label of ['Sessions en parallèle','Unités de travail','Unités lancées','Durée et coût']) assert.ok(charts.includes(label),label);
assert.match(charts,/<svg/);
location.search='?tab=objectifs&periode=7';
assert.match(renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity})),/Demandes sans intervention/);
const tiny={...activity,period:{start:1000,end:1100},previous:{start:900,end:1000},units:[
 ['main','p','A','m','simple',1000,1060,60,1,1,'ok',60,false,null],
 ['main','p','B','m','simple',1030,1090,60,1,1,'ok',120,true,'new'],
 ['main','p','C','m','simple',1070,1080,10,1,1,'ok',null,null,'correction'],
 ['subagent','p','D','m','simple',1010,null,0,0,0,'ok',null,null,null] // no reply recorded: lasts its active time, not until the window end
],previous_units:[]};
const metrics=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:tiny}));
assert.match(metrics,/1,4 ×/); // 130 seconds of work over a 90-second union
assert.match(metrics,/50 %/); // autonomy and corrections
assert.match(metrics,/1,5 min/); // median relaunch, in seconds
console.log('PASS activity metrics and charts');
