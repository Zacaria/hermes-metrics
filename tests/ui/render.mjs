import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const require=createRequire('/home/hermes/repos/havesomecode/node_modules/react/package.json');
const React=require('react'), {renderToStaticMarkup}=require('react-dom/server');
const fixture=JSON.parse(readFileSync(new URL('../fixtures/summary.sample.json',import.meta.url)));
const activity=JSON.parse(readFileSync(new URL('../fixtures/activity.sample.json',import.meta.url)));
const insights=JSON.parse(readFileSync(new URL('../fixtures/insights.sample.json',import.meta.url)));
const routing=JSON.parse(readFileSync(new URL('../fixtures/routing.sample.json',import.meta.url)));
const source=readFileSync(new URL('../../dashboard/dist/index.js',import.meta.url),'utf8');
let Page;
const location={search:'',href:'http://localhost/consommation',hash:'',pathname:'/consommation'};
const window={__HERMES_PLUGIN_SDK__:{React,hooks:React,fetchJSON:async()=>fixture},__HERMES_PLUGINS__:{register:(id,p)=>{assert.equal(id,'hermes-metrics');Page=p;}}};
vm.runInNewContext(source,{window,location,URL,URLSearchParams,Intl,Math,Number,console});
const empty=structuredClone(fixture);empty.models=[];empty.units=[];empty.series.points=[];empty.levels={matrix:[],flags:[]};empty.overview.tokens.value=null;empty.overview.tokens.cache_read=null;empty.overview.api_cost_usd.value=null;empty.overview.units.value=null;empty.overview.sans_toi.pct=null;empty.overview.tokens_per_card.value=null;empty.waiting.open=[];empty.waiting.blocked_cards=0;empty.waiting.recorded_since=null;empty.waiting.median_response_s=null;
for(const tab of ['flux','agents','autonomie','objectifs','resultats','consommation','travail']) for(const [name,data] of [['full',fixture],['empty',empty]]) {
  location.search='?tab='+tab+'&periode=7';
  const html=renderToStaticMarkup(React.createElement(Page,{initialData:data}));
  assert.match(html,/Consommation/);assert.match(html,/Équivalent tarif API/);
  assert.match(html,/Rechercher un projet/);assert.match(html,/Vue d&#x27;ensemble/);
  assert.equal(html.includes('En attente de toi'),false);
  if(name==='empty'){assert.match(html,/non mesuré/);for(const label of ['Demandes sans intervention','Bloqué sans autre travail'])assert.match(html,new RegExp(label+'<\\/span><strong>non mesuré<\\/strong>'));}
  assert.match(html,new RegExp('id="hm-panel-'+tab+'"'));
  if(tab==='travail' && name==='full')assert.match(html,/Livrer le plugin/);
  if(tab==='consommation' && name==='full')assert.match(html,/de la dépense/);
  console.log('PASS',tab,name);
}
for(const tab of ['flux','agents','autonomie','objectifs','resultats','consommation','travail']){
  location.search='?tab='+tab+'&periode=7';
  const html=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity}));
  assert.equal((html.match(/Comment c’est calculé/g)||[]).length,1,tab);
  for(const name of ['Parallélisme moyen','Demandes sans intervention','Bloqué sans autre travail','Cartes livrées'])assert.ok(html.includes(name),name);
}
const band=search=>{location.search=search;return renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity})).match(/<section class="hm-figures" aria-label="Chiffres clés">.*?<\/section>/)[0];};
assert.equal((band('').match(/<button /g)||[]).length,12);
assert.match(band(''),/aria-label="Parallélisme moyen : .*?, ouvrir le détail"/);
assert.match(band(''),/[▲▼=]/);
const comparison=structuredClone(fixture);comparison.overview.units.previous=1000;comparison.overview.tokens.previous=comparison.overview.tokens.value;comparison.overview.api_cost_usd.previous=2000;
location.search='';const compareHtml=renderToStaticMarkup(React.createElement(Page,{initialData:comparison,initialActivity:activity}));
assert.match(compareHtml,/▲ \+56 %/);assert.match(compareHtml,/▼ −36 %/);assert.match(compareHtml,/= stable/);assert.match(compareHtml,/class="hm-delta-ko" title="par rapport à la période précédente"/);
assert.equal(band('?tab=consommation'),band('?tab=consommation&de='+activity.period.start+'&a='+(activity.period.start+100)),'zoom must not change figures or deltas');
location.search='?tab=consommation&metrique=parallele';
assert.match(renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity})),/Sessions en parallèle/);
location.search='?tab=travail&periode=7';
const charts=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity}));
for(const label of ['Évolution dans le temps','Unités de travail','Tokens','Durée et coût']) assert.ok(charts.includes(label),label);
assert.match(charts,/<svg/);
location.search='?tab=objectifs&periode=7';
assert.match(renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity})),/Demandes sans intervention/);
const tiny={...activity,period:{start:1000,end:1100},previous:{start:900,end:1000},units:[
 ['main','p','A','m','simple',1000,1060,60,1,1,'ok',60,false,null],
 ['main','p','B','m','simple',1030,1090,60,1,1,'ok',120,true,'new'],
 ['main','p','C','m','simple',1070,1080,10,1,1,'ok',null,null,'correction'],
 ['subagent','p','D','m','simple',1010,null,0,0,0,'ok',null,null,null] // no reply recorded: lasts its active time, not until the window end
],previous_units:[]};
const tinySummary=structuredClone(fixture);tinySummary.waiting.recorded_since=900;
const metrics=renderToStaticMarkup(React.createElement(Page,{initialData:tinySummary,initialActivity:tiny}));
assert.match(metrics,/1,4 ×/); // 130 seconds of work over a 90-second union
assert.match(metrics,/50 %/); // autonomy and corrections
assert.match(metrics,/1,5 min/); // median relaunch, in seconds
for(const tab of ['flux','autonomie','objectifs']) {
  location.search='?tab='+tab;
  const noRecording=structuredClone(tinySummary);noRecording.waiting.recorded_since=null;
  const markup=renderToStaticMarkup(React.createElement(Page,{initialData:noRecording,initialActivity:tiny}));
  const banner=markup.match(/<section class="hm-figures" aria-label="Chiffres clés">.*?<\/section>/)[0];
  for(const label of ['Demandes sans intervention','Bloqué sans autre travail'])assert.match(banner,new RegExp(label+'<\\/span><strong>non mesuré<\\/strong>'));
}
const partial=structuredClone(tinySummary);partial.waiting.recorded_since=1020;
location.search='?tab=autonomie';
const partialHtml=renderToStaticMarkup(React.createElement(Page,{initialData:partial,initialActivity:tiny}));
assert.match(partialHtml,/mesuré depuis le/);
assert.match(partialHtml,/Demandes sans intervention<\/span><strong>0 %<\/strong>/);
location.search='?tab=consommation';
const insightHtml=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity,initialInsights:insights}));
for(const text of ['Modèles, projets et jours','fiction-boreale','Construire une vue','Calendrier','Profil horaire','Réutilisation du cache','Coût par million','Pistes d’amélioration','fiction-luciole : projet dominant']) assert.ok(insightHtml.includes(text),text);
assert.match(insightHtml,/id="hm-pistes"/);assert.match(insightHtml,/équivalent API par million de tokens/);
assert.match(insightHtml,/Réutilisation du cache<\/span><strong>57,5 %<\/strong>/);
assert.match(insightHtml,/Coût par million<\/span><strong>5,37 \$<\/strong>/);
assert.match(insightHtml,/▲ \+15 %/);assert.match(insightHtml,/▼ −43 %/);
const scoped=(()=>{location.search='?projet=fiction-boreale';return renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity,initialInsights:insights}));})();
assert.match(scoped,/Projet : fiction-boreale/);assert.match(scoped,/Unités de travail : 300, ouvrir le détail/);assert.match(scoped,/Courbe non disponible par projet/);assert.match(scoped,/Tickets livrés sans toi : non mesuré/);assert.match(scoped,/Tokens par carte livrée : non mesuré/);
location.search='?tab=consommation';
const unpriced=structuredClone(insights);for(const row of unpriced.facts.rows)row[8]=null;
const noCost=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialActivity:activity,initialInsights:unpriced}));
assert.match(noCost,/Coût par million<\/span><strong>non mesuré<\/strong>/);
const warming=structuredClone(insights);warming.warming=true;warming.pistes=[];
assert.match(renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialInsights:warming})),/Calcul des pistes…/);
const oldBackend=structuredClone(insights);delete oldBackend.facts;const oldHtml=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialInsights:oldBackend}));
assert.match(oldHtml,/id="hm-analyse"[^]*Cette partie s’affichera au prochain redémarrage de Hermes\./);assert.doesNotMatch(oldHtml,/Rien sur ce filtre/);
console.log('PASS activity metrics and charts');
location.search='?tab=consommation&routage=haiku';
const routingHtml=renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialRouting:routing}));
for(const text of ['Routage','Économie du routeur','Opus → Haiku','OMR','Plan incomplet','La tâche semblait simple','Santé du routeur','Avant et après le routeur'])assert.ok(routingHtml.includes(text),text);
const noRouting=structuredClone(routing);noRouting.runs=0;noRouting.since=null;noRouting.saving.saving_usd=null;noRouting.points=[];
assert.match(renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialRouting:noRouting})),/Aucun run routé pour l’instant/);
const nullRouting=structuredClone(routing);nullRouting.points.forEach(p=>p[1]=null);nullRouting.saving.saving_usd=null;
assert.match(renderToStaticMarkup(React.createElement(Page,{initialData:fixture,initialRouting:nullRouting})),/Économie cumulée<\/h3><p class="hm-muted">non mesuré/);
const missingHtml=renderToStaticMarkup(React.createElement(Page,{initialData:fixture}));assert.match(missingHtml,/Chargement du routage/);
console.log('PASS routing full, empty, unpriced and absent');
location.search='';const beforeRestart=structuredClone(fixture);delete beforeRestart.projects;delete beforeRestart.levels_total;const beforeRestartHtml=renderToStaticMarkup(React.createElement(Page,{initialData:beforeRestart,initialActivity:activity}));assert.match(beforeRestartHtml,/La liste des projets s’affichera au prochain redémarrage de Hermes/);assert.doesNotMatch(beforeRestartHtml,/Aucun projet ne correspond|0 simples/);console.log('PASS rack before backend restart');
