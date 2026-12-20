import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const require=createRequire('/home/hermes/repos/havesomecode/node_modules/react/package.json');
const React=require('react'), {renderToStaticMarkup}=require('react-dom/server');
const fixture=JSON.parse(readFileSync(new URL('../fixtures/summary.sample.json',import.meta.url)));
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
