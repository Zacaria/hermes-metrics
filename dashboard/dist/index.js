(function () {
  'use strict';
  const SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK) return;
  const h = SDK.React.createElement;
  const {useState, useEffect, useRef} = SDK.hooks;
  const API = '/api/plugins/hermes-metrics/';
  const VERSION = '0.3.0';
  // A unit with no recorded end stopped after its active time; only a unit still running reaches the window end.
  const unitEnd=(u,b)=>u.ended_at!=null?u.ended_at:(u.outcome==='en_cours'?b:u.started_at+(u.active_s||0));
  const desktop = false;
  const host = null;
  const tabs = [['modeles','Modèles'],['niveaux','Niveaux'],['travail','Travail'],['attente','Attente'],['flux','Flux'],['agents','Agents'],['autonomie','Autonomie'],['resultats','Résultats'],['objectifs','Objectifs']];
  const kinds = {kanban:'Carte',subagent:'Sous-agent',main:'Tour principal'};
  const outcomes = {ok:'OK',echec:'Échec',en_cours:'En cours'};
  const number = (v, digits=1) => v == null || !Number.isFinite(Number(v)) ? 'non mesuré' : new Intl.NumberFormat('fr-FR',{maximumFractionDigits:digits}).format(v);
  const compact = v => v == null ? 'non mesuré' : Math.abs(v)>=1e9 ? number(v/1e9)+' Md' : Math.abs(v)>=1e6 ? number(v/1e6)+' M' : Math.abs(v)>=1e3 ? number(v/1e3)+' k' : number(v);
  const money = v => v == null ? 'non mesuré' : number(v,2)+' $';
  const pct = v => v == null ? 'non mesuré' : number(v)+' %';
  const date = (v, opts={day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) => v == null ? 'non mesuré' : new Intl.DateTimeFormat('fr-FR',Object.assign({timeZone:'Europe/Paris'},opts)).format(new Date(v*1000));
  const duration = v => v == null ? 'non mesuré' : v < 60 ? number(v)+' min' : number(v/60)+' h';
  const delta = (value,previous) => value == null || previous == null || previous === 0 ? null : (value>=previous ? '+' : '')+number((value-previous)/Math.abs(previous)*100)+' % vs période précédente';
  function readAddress() {
    const query = desktop && location.hash.startsWith('#/consommation') ? location.hash.split('?')[1] || '' : location.search;
    const p = new URLSearchParams(query), tab = p.get('tab'), days = Number(p.get('periode'));
    const de=Number(p.get('de')), a=Number(p.get('a')); return {tab:tabs.some(t=>t[0]===tab) ? tab : 'modeles', days:[1,7,30,90].includes(days) ? days : 7, range:p.has('de') && p.has('a') && Number.isFinite(de) && Number.isFinite(a) && de<a ? [de,a] : null};
  }
  function writeAddress(state, zoomHistory) {
    if (desktop) {
      if (!location.hash.startsWith('#/consommation')) return;
      const p=new URLSearchParams(location.hash.split('?')[1] || ''); p.set('tab',state.tab);p.set('periode',state.days); if(state.range){p.set('de',state.range[0]);p.set('a',state.range[1]);}else{p.delete('de');p.delete('a');}
      history.pushState({hmZoom:zoomHistory},'',location.pathname+location.search+'#/consommation?'+p); return;
    }
    const u=new URL(location.href);u.searchParams.set('tab',state.tab);u.searchParams.set('periode',state.days);if(state.range){u.searchParams.set('de',state.range[0]);u.searchParams.set('a',state.range[1]);}else{u.searchParams.delete('de');u.searchParams.delete('a');}history.pushState({hmZoom:zoomHistory},'',u);
  }
  function cardLink(u) {
    if (!u.board || !u.task_id) return u.title || 'non mesuré';
    return h('a',{href:desktop?'#/kanban':'/kanban',onClick:()=>{try {localStorage.setItem('hermes.kanban.selectedBoard',u.board);sessionStorage.setItem('pilotage.openTask',u.task_id);} catch (_) {} if (!desktop) {const deadline=Date.now()+15000;setTimeout(function tick(){const node=document.querySelector('[data-task-id="'+CSS.escape(u.task_id)+'"]');if(node && location.pathname.startsWith('/kanban')){try{sessionStorage.removeItem('pilotage.openTask');}catch(_){}node.scrollIntoView({block:'center'});node.click();}else if(Date.now()<deadline)setTimeout(tick,300);},0);}}},u.title || u.task_id);
  }
  function openList(items) {
    return h('ul',{className:'hm-waits'},...(items || []).map((w,i)=>h('li',{key:i},h('strong',null,w.kind === 'clarify' ? 'Question' : w.kind === 'approval' ? 'Validation' : (w.kind || 'non mesuré')),w.label ? ' · '+w.label : '', ' · depuis '+date(w.requested_at)+' · '+(w.platform || 'non mesuré'))));
  }
  function Table({head,rows}) {
    return h('table',{className:'hm-table'},h('thead',null,h('tr',null,...head.map(x=>h('th',{key:x,scope:'col'},x)))),h('tbody',null,...rows.map((r,i)=>h('tr',{key:i},...r.map((v,j)=>h('td',{key:j,'data-label':head[j]},v))))));
  }
  function Chart({series}) {
    const models=series.models || [], points=series.points || [];
    const sums=points.map(p=>models.reduce((n,m)=>n+(Number(p.by_model?.[m]) || 0),0));
    const max=Math.max(1,...sums);
    return h('section',{className:'hm-section hm-box'},h('div',{className:'hm-heading'},h('div',null,h('p',{className:'hm-eyebrow'},'ÉVOLUTION'),h('h2',null,'Tokens par modèle')),h('span',{className:'hm-muted'},series.bucket === 'hour' ? 'Par heure' : 'Par jour')),
      points.length ? h('div',{className:'hm-chart',role:'list','aria-label':'Tokens par période et par modèle'},...points.map((p,i)=>{const label=date(p.t,series.bucket==='hour'?{day:'numeric',month:'short',hour:'2-digit'}:{day:'numeric',month:'short'});const values=models.map(m=>m+' : '+compact(p.by_model?.[m])).join(' · ');return h('div',{className:'hm-column',key:i,role:'listitem',title:label+' · '+values,'aria-label':label+' · '+values},h('div',{className:'hm-bar-area'},h('div',{className:'hm-bar',style:{height:(sums[i]/max*100)+'%'}},...models.map((m,j)=>h('span',{key:m,className:'hm-series hm-series-'+(m==='Autres'?4:j%4),style:{height:(sums[i] ? (Number(p.by_model?.[m]) || 0)/sums[i]*100 : 0)+'%'}})))),h('span',{className:'hm-axis'},(points.length<=14 || i%Math.ceil(points.length/7)===0) ? label : '\u00a0'));})) : h('p',{className:'hm-muted'},'Aucune donnée sur cette période.'),
      h('div',{className:'hm-legend'},...models.map((m,i)=>h('span',{key:m},h('i',{className:'hm-series hm-series-'+(m==='Autres'?4:i%4)}),m))),series.note && h('p',{className:'hm-muted hm-note'},series.note));
  }
  const useMemo = SDK.React.useMemo;
  const unpack = (cols, rows) => (rows || []).map(row=>Object.fromEntries((cols || []).map((c,i)=>[c,row[i]])));
  const median = a => {const s=a.filter(x=>x!=null && Number.isFinite(x)).sort((x,y)=>x-y), n=s.length;return n ? (s[(n-1)>>1]+s[n>>1])/2 : null;};
  const sec = x => x==null?'non mesuré':x<60?number(x)+' s':duration(x/60);
  const levelNames=['simple','moyenne','complexe'];
  function stats(units,a,b) {
    const edges=new Map();let total=0;
    for(const u of units){const x=Math.max(a,u.started_at),y=Math.min(b,unitEnd(u,b));if(y>x){total+=y-x;edges.set(x,(edges.get(x)||0)+1);edges.set(y,(edges.get(y)||0)-1);}}
    let last=a,n=0,union=0,peak=0;const segments=[];
    for(const [t,d] of [...edges].sort((x,y)=>x[0]-y[0])){if(n>0&&t>last){union+=t-last;segments.push([last,t,n]);}n+=d;peak=Math.max(peak,n);last=t;}
    const inWindow=units.filter(u=>u.started_at>=a&&u.started_at<b), main=inWindow.filter(u=>u.kind==='main');
    const requests=main.filter(u=>(u.follow_up==null||u.follow_up==='new')&&u.waited!=null), follow=main.filter(u=>['new','continue','correction'].includes(u.follow_up));
    return {segments,peak:union?peak:null,values:[union?total/union:null,requests.length?100*requests.filter(u=>u.waited!==true).length/requests.length:null,median(main.map(u=>u.relaunch_s)),follow.length?100*follow.filter(u=>u.follow_up==='correction').length/follow.length:null]};
  }
  function Legend({models=levelNames}) {return h('div',{className:'hm-legend '+(models===levelNames?'hm-level-legend':'hm-model-legend')},...models.map((m,i)=>h('span',{key:m},h('i',{className:'hm-series hm-series-'+(i%6)}),m)));}
  const plotX=(t,a,b)=>1000*Math.max(0,Math.min(1,(t-a)/Math.max(1,b-a)));
  function tickLabel(t,step) {return date(t,step<86400?{hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short'});}
  function Plot({range,step,yticks,children,labels,chartProps={},bucketTicks}) {
    const [a,b]=range, count=bucketTicks?bucketTicks.length:5;
    const ticks=bucketTicks||Array.from({length:count},(_,i)=>a+(b-a)*i/(count-1));
    const thin=ticks.length<=8?1:Math.ceil(ticks.length/6);
    return h('div',{className:'hm-plot'},
      h('div',{className:'hm-y-axis'},...yticks.map((t,i)=>h('span',{key:i,style:{bottom:(100*t.pos)+'%'}},t.label))),
      h('div',{className:'hm-plot-main'},h('div',{className:'hm-plot-area'},
        ...yticks.map((t,i)=>h('div',{key:'grid'+i,className:'hm-gridline',style:{bottom:(100*t.pos)+'%'}})),
        h('svg',Object.assign({className:'hm-svg',preserveAspectRatio:'none',viewBox:'0 0 1000 200',role:'img'},chartProps),children),
        labels&&h('div',{className:'hm-line-labels'},...labels.map((v,i)=>h('span',{key:i,style:{top:v.pos+'%',color:'var(--hm-model-'+(v.i%6)+')'}},v.name)))),
        h('div',{className:'hm-x-axis'},...ticks.map((t,i)=>h('span',{key:i,className:(i%thin?'hm-tick-extra ':'')+(i%Math.max(1,Math.ceil(ticks.length/3))?'hm-tick-mobile-extra':''),style:{left:(100*(t-a)/Math.max(1,b-a))+'%'}},tickLabel(t,step))))));
  }
  function ActivityCurve({activity,windowRange,onSelect,onBack,onReset,selected}) {
    const ref=useRef(null), drag=useRef(null), [selection,setSelection]=useState(null);
    const [a,b]=windowRange, span=b-a, needFine=span<=3*86400, missing=needFine && (activity.fine_since==null||a<activity.fine_since);
    let source=missing||!needFine ? activity.daily : activity.fine, points=(source?.points||[]), models=source?.models||[];
    if(source===activity.fine)points=points.filter(([t])=>t>=activity.fine_since);
    if(needFine&&!missing&&span>6*3600){const bins=new Map();for(const [t,values] of points){const hour=Math.floor(t/3600)*3600;if(!bins.has(hour))bins.set(hour,models.map(()=>0));values.forEach((v,i)=>bins.get(hour)[i]+=v||0);}points=[...bins];}
    const bucket=missing||!needFine ? (activity.daily?.bucket==='hour'?3600:86400) : span>21600?3600:300;
    points=points.filter(([t])=>t<b && t+bucket>a); const max=Math.max(1,...points.map(p=>Math.max(0,...p[1])));
    const x=t=>plotX(t,a,b), y=v=>200-200*(v||0)/max;
    const pos=e=>{const box=ref.current.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-box.left)/box.width));};
    const labels=points.length?models.map((name,i)=>({name,i,pos:100*(1-(points[points.length-1][1][i]||0)/max)})).sort((x,y)=>x.pos-y.pos):[];
    labels.forEach((v,i)=>{v.pos=Math.max(3,Math.min(97-(labels.length-1-i)*8, i?Math.max(v.pos,labels[i-1].pos+8):v.pos));});
    return h('section',{className:'hm-section hm-box'},h('h2',null,'Courbe de consommation'),h('p',{className:'hm-muted'},'Glisse sur la courbe pour choisir une plage.'),
      h(Plot,{range:windowRange,step:bucket,yticks:[0,1,2,3].map(i=>({pos:i/3,label:compact(max*i/3)})),labels,chartProps:{id:'chart',ref,className:'hm-svg hm-select-chart','aria-label':'Courbe de consommation par modèle',onPointerDown:e=>{if(e.button!==0)return;drag.current=pos(e);setSelection([drag.current,drag.current]);e.currentTarget.setPointerCapture(e.pointerId);},onPointerMove:e=>{if(drag.current!=null)setSelection([drag.current,pos(e)]);},onPointerUp:e=>{if(drag.current==null)return;const start=drag.current,end=pos(e);drag.current=null;setSelection(null);if(Math.abs(end-start)>.008)onSelect([Math.floor(a+Math.min(start,end)*span),Math.ceil(a+Math.max(start,end)*span)]);},onPointerCancel:()=>{drag.current=null;setSelection(null);}}},
        ...models.map((m,i)=>h('polyline',{key:m,points:points.map(p=>x(p[0])+','+y(p[1][i])).join(' '),fill:'none',className:'hm-line hm-stroke-'+i%6,strokeWidth:3,vectorEffect:'non-scaling-stroke'},h('title',null,m))),
        selection&&h('rect',{x:Math.min(...selection)*1000,y:0,width:Math.abs(selection[1]-selection[0])*1000,height:200,className:'hm-selection'})),
      h(Legend,{models}),missing&&h('p',{className:'hm-muted'},activity.fine_since==null?'Détail horaire non mesuré':'Détail horaire disponible depuis le '+date(activity.fine_since)),
      h('div',{className:'hm-controls'},h('button',{type:'button',onClick:onBack,disabled:!selected},'Retour'),h('button',{type:'button',onClick:onReset,disabled:!selected},'Période entière')));
  }
  function WorkCharts({units,range,flow}) {
    const [showAll,setShowAll]=useState(false), [a,b]=range, span=Math.max(1,b-a), step=span<=3*86400?3600:86400;
    const x=t=>plotX(t,a,b);
    const sorted=useMemo(()=>units.slice().sort((x,y)=>y.started_at-x.started_at),[units]);
    const visible=showAll?sorted:sorted.slice(0,60), max=flow.peak||1;
    const buckets=useMemo(()=>{const m=new Map();for(const u of units){const t=Math.floor(u.started_at/step)*step;if(!m.has(t))m.set(t,{count:[0,0,0],durations:[]});const v=m.get(t),idx=levelNames.indexOf(u.level);if(idx>=0)v.count[idx]++;if(u.active_s!=null)v.durations.push(u.active_s);}return [...m].sort((x,y)=>x[0]-y[0]);},[units,step]);
    const maxCount=Math.max(1,...buckets.map(([,v])=>v.count.reduce((x,y)=>x+y,0)));
    const sampled=units.length>3000?units.filter((_,i)=>i%Math.ceil(units.length/3000)===0):units;
    const segments=useMemo(()=>{if(flow.segments.length<=1500)return flow.segments;const bins=new Map(),step=span/1000;for(const [s,e,n] of flow.segments){let i=Math.max(0,Math.floor((s-a)/step)),last=Math.min(999,Math.floor((e-a)/step));for(;i<=last;i++)bins.set(i,Math.max(bins.get(i)||0,n));}return [...bins].map(([i,n])=>[a+i*step,Math.min(b,a+(i+1)*step),n]);},[flow,span,a,b]);
    const dmax=Math.max(36000,...sampled.map(u=>u.active_s||10)), cmax=Math.max(0.000001,...sampled.map(u=>u.api_cost_usd||0));
    const gs=visible.length?Math.min(...visible.map(u=>u.started_at)):a, ge=visible.length?Math.max(...visible.map(u=>unitEnd(u,b))):b, pad=Math.max(60,(ge-gs)*.03), ga=gs-pad, gb=Math.max(gs+1,ge)+pad;
    const countTicks=max=>[0,1,2,3].map(i=>({pos:i/3,label:number(max*i/3,max<10?1:0)}));
    return h('div',null,
      h('section',{className:'hm-box hm-section'},h('h2',null,'Sessions en parallèle'),h('p',null,'Parallélisme moyen : '+(flow.values[0]==null?'non mesuré':number(flow.values[0])+' ×')+' · Pic : '+number(flow.peak,0)),h(Plot,{range,step,yticks:countTicks(max),chartProps:{'aria-label':'Sessions en parallèle'}},...segments.map(([s,e,n],i)=>h('rect',{key:i,x:x(s),y:200-200*n/max,width:Math.max(.5,x(e)-x(s)),height:200*n/max,className:'hm-parallel-fill'},h('title',null,date(s)+' à '+date(e)+' : '+n+' unités en parallèle')))),flow.segments.length>1500&&h('p',{className:'hm-muted'},'Parallélisme regroupé par tranche pour l’affichage.')),
      h('section',{className:'hm-box hm-section'},h('h2',null,'Unités de travail'),h('p',{className:'hm-muted'},number(visible.length,0)+(showAll?' unités':' unités les plus récentes')+', du '+date(gs)+' au '+date(ge)),h(Legend),h('div',{className:'hm-gantt-axis'},h('span',null,date(ga)),h('span',null,date((ga+gb)/2)),h('span',null,date(gb))),...['main','subagent','kanban'].map(kind=>h('div',{key:kind},h('h3',null,({main:'Agent principal',subagent:'Sous-agents',kanban:'Cartes Kanban'})[kind]),...visible.filter(u=>u.kind===kind).map((u,i)=>h('div',{className:'hm-gantt-row',key:i},h('span',{title:u.title||'Unité sans titre'},(u.title||'Unité sans titre').replace(/^(?:(?:Subagent|CONTEXT):\s*)+/i,'')),h('div',{className:'hm-gantt-track'},h('div',{className:'hm-gantt-bar hm-level-'+Math.max(0,levelNames.indexOf(u.level)),style:{left:(100*(u.started_at-ga)/(gb-ga))+'%',width:(100*(unitEnd(u,b)-u.started_at)/(gb-ga))+'%'},title:(u.title||'Unité')+' · '+(u.level||'niveau non mesuré')+' · '+date(u.started_at)+' à '+date(unitEnd(u,b))})))))),!showAll&&sorted.length>60&&h('button',{type:'button',onClick:()=>setShowAll(true)},'Voir tout ('+number(sorted.length,0)+')')),
      h('section',{className:'hm-box hm-section'},h('h2',null,'Unités lancées'),h(Legend),h(Plot,{range,step,yticks:countTicks(maxCount),bucketTicks:buckets.map(([t])=>Math.max(a,t)),chartProps:{'aria-label':'Unités lancées par niveau'}},...buckets.flatMap(([t,v],i)=>{let bottom=200;return v.count.map((n,j)=>{const ht=200*n/maxCount;bottom-=ht;return h('rect',{key:i+'-'+j,x:x(t),y:bottom,width:Math.max(2,Math.min(30,850/Math.max(1,buckets.length))),height:ht,className:'hm-fill-'+j},h('title',null,date(t)+' : '+n+' unités '+levelNames[j]+' · durée active médiane '+sec(median(v.durations))));});}))),
      h('section',{className:'hm-box hm-section'},h('h2',null,'Durée et coût'),h('p',{className:'hm-muted'},'Durée active en échelle logarithmique · taille du point : équivalent API'),h(Legend),units.length>3000&&h('p',null,'Affichage échantillonné : '+number(sampled.length,0)+' unités sur '+number(units.length,0)+'.'),h(Plot,{range,step,yticks:[10,60,600,3600,36000].map(v=>({pos:Math.log(v/10)/Math.log(dmax/10),label:sec(v)})),chartProps:{'aria-label':'Durée et coût des unités'}},...sampled.map((u,i)=>h('circle',{key:i,cx:x(u.started_at),cy:200-200*Math.log(Math.max(10,u.active_s||10)/10)/Math.log(dmax/10),r:2+7*Math.sqrt(Math.max(0,u.api_cost_usd||0)/cmax),className:'hm-dot hm-fill-'+Math.max(0,levelNames.indexOf(u.level))},h('title',null,(u.title||'Unité')+' · '+date(u.started_at)+' · '+sec(u.active_s)+' · '+money(u.api_cost_usd)+' · '+(u.level||'niveau non mesuré')))))));
  }
  function Cards({items}) {return h('div',{className:'hm-figures'},...items.map(([label,value,sub])=>h('div',{className:'hm-figure hm-static',key:label},h('span',null,label),h('strong',null,value),sub&&h('small',null,sub))));}
  function FlowView({units,flow,activity,range}) {
    const [a,b]=range, waits=(activity?.waits||[]).map(w=>({start:Math.max(a,w[2]),end:Math.min(b,w[3]==null?b:w[3])})).filter(w=>w.end>w.start);
    const work=flow.segments.map(x=>[x[0],x[1]]);
    let blocked=0;for(const w of waits){let free=w.end-w.start;for(const [x,y] of work){const o=Math.min(y,w.end)-Math.max(x,w.start);if(o>0)free-=o;}blocked+=Math.max(0,free);}
    const subList=units.filter(u=>u.kind==='subagent'), subs=stats(subList,a,b), mains=units.filter(u=>u.kind==='main'&&u.relaunch_s!=null);
    return h('div',null,h('h2',null,'Flux'),h(Cards,{items:[['Parallélisme moyen',flow.values[0]==null?'non mesuré':number(flow.values[0])+' ×','agents actifs en même temps, hors temps sans travail'],['Bloqué sans autre travail',sec(blocked),number(waits.length,0)+' attente(s) de toi'],['Délai de relance médian',sec(flow.values[2]),number(mains.length,0)+' relances'],['Pic de sous-agents',subs.peak==null?'non mesuré':number(subs.peak,0),number(subList.length,0)+' sous-agents']]}),h('p',{className:'hm-muted'},'Pour voir quand tu parallélises, ouvre le Gantt de l’onglet Travail.'),h('details',{className:'hm-how'},h('summary',null,'Comment c’est calculé'),h('p',null,'Parallélisme : agents principaux, sous-agents et cartes actifs en même temps pendant les périodes où au moins un travaille. Bloqué : une question ou une validation reste ouverte alors qu’aucun agent ne travaille ; une demande encore sans réponse compte jusqu’à maintenant.')));
  }
  function AgentsView({units}) {
    const by=k=>units.filter(u=>u.kind===k), dur=units.map(u=>u.active_s).filter(v=>v!=null), failed=by('subagent').filter(u=>u.outcome==='echec').length;
    const counts=levelNames.map(l=>units.filter(u=>u.level===l).length), top=[...units].sort((x,y)=>(y.api_cost_usd||0)-(x.api_cost_usd||0)).slice(0,10);
    const profiles=[...new Set(units.map(u=>u.profile||'non mesuré'))].map(pf=>{const g=units.filter(u=>(u.profile||'non mesuré')===pf);return [pf,number(g.length,0),compact(g.reduce((n,u)=>n+(u.tokens||0),0)),money(g.some(u=>u.api_cost_usd!=null)?g.reduce((n,u)=>n+(u.api_cost_usd||0),0):null),sec(median(g.map(u=>u.active_s)))];});
    return h('div',null,h('h2',null,'Agents'),h(Cards,{items:[['Agents lancés',number(units.length,0),number(by('main').length,0)+' tours · '+number(by('subagent').length,0)+' sous-agents · '+number(by('kanban').length,0)+' cartes'],['Durée active médiane',sec(median(dur)),null],['Complexité',levelNames.map((l,i)=>counts[i]+' '+l).join(' · '),'règle à 6 points'],['Sous-agents en échec',number(failed,0),by('subagent').length?pct(100*failed/by('subagent').length):null]]}),h('h3',null,'Exécutions les plus coûteuses'),h(Table,{head:['Unité','Type','Durée','Coût','Niveau'],rows:top.map(u=>[u.board&&u.task_id?cardLink(u):(u.title||'non mesuré'),kinds[u.kind]||u.kind,sec(u.active_s),money(u.api_cost_usd),u.level||'non mesuré'])}),h('h3',null,'Par profil'),h(Table,{head:['Profil','Unités','Tokens','Équivalent API','Durée médiane'],rows:profiles}));
  }
  function AutonomyView({units,flow,activity,range}) {
    const [a,b]=range, hours=units.reduce((n,u)=>n+(u.active_s||0),0)/3600, waits=(activity?.waits||[]).filter(w=>w[2]>=a&&w[2]<b), ap=activity?.approvals||{rows:[]};
    const allowed=r=>r[2]!=='deny'&&r[2]!=='denied', manual=ap.rows.filter(allowed).reduce((n,r)=>n+r[3],0), rules=ap.rows.filter(r=>r[3]>=2&&allowed(r)).sort((x,y)=>y[3]-x[3]).slice(0,10);
    return h('div',null,h('h2',null,'Autonomie'),h(Cards,{items:[['Demandes sans intervention',pct(flow.values[1]),'traitées sans question ni validation'],['Interventions / heure',hours>0?number((waits.length+manual)/hours):'non mesuré',number(waits.length,0)+' attentes + '+number(manual,0)+' validations'],['Taux de correction',pct(flow.values[3]),'relances qui corrigent l’agent'],['Validations manuelles',ap.since==null?'non mesuré':number(manual,0),ap.since==null?'enregistrées depuis cette version':'depuis le '+date(ap.since,{day:'numeric',month:'short'})]]}),h('h3',null,'Règles d’autorisation à envisager'),rules.length?h(Table,{head:['Règle','Choix','Fois','Dernière'],rows:rules.map(r=>[r[1]||r[0]||'non mesuré',r[2],number(r[3],0),date(r[4])])}):h('p',{className:'hm-muted'},ap.since==null?'Aucune validation enregistrée pour l’instant : elles le sont à partir de cette version.':'Aucune règle répétée sur cette période.'),h('details',{className:'hm-how'},h('summary',null,'Comment c’est calculé'),h('p',null,'Une demande est autonome si l’agent la traite sans question ni validation. Seules la règle déclenchée et ton choix sont enregistrés, jamais la commande. Relis chaque règle avant de l’autoriser.')));
  }
  function ResultsView({activity,range}) {
    const rows=(activity?.cards?.rows||[]).map(r=>({board:r[0],task_id:r[1],title:r[2],outcome:r[3],at:r[4],runs:r[5],active_s:r[6],tokens:r[7],cost:r[8]})).filter(c=>c.at>=range[0]&&c.at<range[1]);
    const ok=rows.filter(c=>c.outcome==='livree'), ko=rows.filter(c=>c.outcome==='abandonnee'), avg=(g,k)=>g.some(c=>c[k]!=null)?g.reduce((n,c)=>n+(c[k]||0),0)/g.length:null;
    return h('div',null,h('h2',null,'Résultats'),h(Cards,{items:[['Cartes livrées',number(ok.length,0),null],['Coût par carte livrée',money(avg(ok,'cost')),'équivalent API moyen'],['Temps d’agent par carte',sec(avg(ok,'active_s')),'durée active moyenne'],['Cartes abandonnées',number(ko.length,0),null]]}),h(Table,{head:['Carte','Résultat','Date','Runs','Durée','Coût'],rows:[...rows].sort((x,y)=>y.at-x.at).slice(0,30).map(c=>[cardLink({board:c.board,task_id:c.task_id,title:c.title}),c.outcome==='livree'?'Livrée':'Abandonnée',date(c.at),number(c.runs,0),sec(c.active_s),money(c.cost)])}),h('details',{className:'hm-how'},h('summary',null,'Comment c’est calculé'),h('p',null,'Livrée : carte terminée sur la période. Abandonnée : archivée sans avoir été terminée. Coût et durée : runs de la carte dans la période.')));
  }
  function Goals({flow,previous,goals}) {
    const names=['Parallélisme moyen','Demandes sans intervention','Délai de relance médian','Taux de correction'], target=[goals.parallelism,goals.autonomy,goals.relaunch_minutes==null?null:goals.relaunch_minutes*60,goals.correction], format=[v=>v==null?'non mesuré':number(v)+' ×',pct,sec,pct];
    return h('div',null,h('h2',null,'Objectifs'),h(Table,{head:['Indicateur','Période','Précédente','Évolution','Objectif','Statut'],rows:names.map((name,i)=>{const v=flow.values[i],p=previous?.values[i],g=target[i],miss=v!=null&&g!=null&&(i<2?v<g:v>g);return [name,format[i](v),format[i](p),v==null||p==null?'non mesuré':(v-p>=0?'+':'')+format[i](v-p),format[i](g),v==null||g==null?'non mesuré':miss?'À améliorer':'Atteint'];})}),h('p',null,'Modifier dans Plugins › Consommation › Réglages'));
  }  function Page(props) {
    props=props || {};
    const [address,setAddress]=useState(readAddress), [data,setData]=useState(props.initialData || null), [error,setError]=useState(''), [busy,setBusy]=useState(!props.initialData), [retry,setRetry]=useState(0), [kind,setKind]=useState('all'), [level,setLevel]=useState('all');
    const [activity,setActivity]=useState(props.initialActivity || null), [activityError,setActivityError]=useState(''), [zoomHistory,setZoomHistory]=useState([]);
    const requestId=useRef(0);
    useEffect(()=>{const update=()=>{setAddress(readAddress());setZoomHistory(Array.isArray(history.state?.hmZoom)?history.state.hmZoom:[]);};window.addEventListener('popstate',update);window.addEventListener('hashchange',update);return ()=>{window.removeEventListener('popstate',update);window.removeEventListener('hashchange',update);};},[]);
    useEffect(()=>{let active=true, timer; const id=++requestId.current; async function load(){setBusy(true);try {const result=await SDK.fetchJSON(API+'summary?days='+address.days);if (!active || id!==requestId.current) return;setData(result);setError('');if(result.warming) timer=setTimeout(load,5000);}catch(e){if(active && id===requestId.current) setError(/\b404\b/.test(String(e?.message)) ? 'Cette partie s’affichera au prochain redémarrage de Hermes.' : e?.message || 'Lecture impossible.');}finally{if(active && id===requestId.current) setBusy(false);}}load();return ()=>{active=false;clearTimeout(timer);};},[address.days,retry]);
    useEffect(()=>{let active=true,timer;async function load(){try{const result=await SDK.fetchJSON(API+'activity?days='+address.days);if(!active)return;setActivity(result);setActivityError('');if(result.warming)timer=setTimeout(load,5000);}catch(e){if(active)setActivityError(e?.message||'Activité indisponible.');}}load();return ()=>{active=false;clearTimeout(timer);};},[address.days,retry]);
    function navigate(next, stack=zoomHistory){const value=Object.assign({},address,next);if(value.days!==address.days){setBusy(true);value.range=null;stack=[];setZoomHistory([]);}setAddress(value);writeAddress(value,stack);}
    const allUnits=useMemo(()=>unpack(activity?.columns,activity?.units),[activity]);
    const previousUnits=useMemo(()=>unpack(activity?.previous_columns,activity?.previous_units),[activity]);
    const range=useMemo(()=>{const p=activity?.period;if(!p)return [0,1];const r=address.range;if(!r)return [p.start,p.end];const a=Math.max(p.start,r[0]),b=Math.min(p.end,r[1]);return a<b?[a,b]:[p.start,p.end];},[activity,address.range]);
    const activeUnits=useMemo(()=>allUnits.filter(u=>u.started_at>=range[0]&&u.started_at<range[1]),[allUnits,range]);
    const flow=useMemo(()=>stats(allUnits,range[0],range[1]),[allUnits,range]);
    const before=useMemo(()=>{if(!activity?.previous)return null;const a=address.range?range[0]-(range[1]-range[0]):activity.previous.start,b=address.range?range[0]:activity.previous.end;if(a<activity.previous.start)return null;return stats([...previousUnits,...allUnits],a,b);},[activity,range,address.range,previousUnits,allUnits]);
    const goal=activity?.goals||{}, targets=[goal.parallelism,goal.autonomy,goal.relaunch_minutes==null?null:goal.relaunch_minutes*60,goal.correction];
    const missed=flow.values.filter((v,i)=>v!=null&&targets[i]!=null&&(i<2?v<targets[i]:v>targets[i])).length;
    const d=data || {}, o=d.overview || {}, waiting=d.waiting || {}, series=d.series || {}, levels=d.levels || {}, thresholds=d.thresholds || {};
    const figures=[['Tokens',o.tokens?.value,'modeles',o.tokens?.previous, 'dont '+compact(o.tokens?.cache_read)+' lus depuis le cache'],['Équivalent tarif API',o.api_cost_usd?.value,'modeles',o.api_cost_usd?.previous,o.api_cost_usd?.included_share>0.5?'estimation, inclus dans les abonnements':null],['Unités de travail',o.units?.value,'travail',o.units?.previous,null],['Tickets livrés sans toi',o.sans_toi?.pct,'attente',o.sans_toi?.previous,null],['Tokens par carte livrée',o.tokens_per_card?.value,'travail',o.tokens_per_card?.previous,null]];
    const filtered=(d.units || []).filter(u=>(!address.range || (u.started_at>=range[0] && u.started_at<range[1]))&&(kind==='all'||u.kind===kind)&&(level==='all'||u.level===level));
    function tabKey(e,index){let next;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();navigate({tab:tabs[next][0]});document.getElementById('hm-tab-'+tabs[next][0])?.focus();}
    const flag=(levels.flags || []).map((f,i)=>h('p',{key:i,className:'hm-flag'},(f.model || 'non mesuré')+' sur '+number(f.units,0)+' tâches '+(f.level==='simple'?'simples':f.level==='moyenne'?'moyennes':'complexes')+' : '+pct(f.share_of_spend == null ? null : f.share_of_spend*100)+' de la dépense'));
    const panel = address.tab==='flux' ? h(FlowView,{units:activeUnits,flow,activity,range}) : address.tab==='agents' ? h(AgentsView,{units:activeUnits}) : address.tab==='autonomie' ? h(AutonomyView,{units:activeUnits,flow,activity,range}) : address.tab==='resultats' ? h(ResultsView,{activity,range}) : address.tab==='objectifs' ? h(Goals,{flow,previous:before,goals:goal}) : address.tab==='modeles' ? h(Table,{head:['Modèle','Facturation','Sessions','Appels','Tokens','Dont cache','Équivalent API'],rows:(d.models || []).map(m=>[m.model || 'non mesuré',({inclus:'Inclus',facture:'Facturé',inconnu:'Inconnu'})[m.billing] || 'non mesuré',number(m.sessions,0),number(m.calls,0),compact(m.tokens?.total),compact(m.tokens?.cache_read),m.pricing_known===false?'tarif inconnu':money(m.api_cost_usd)])}) : address.tab==='niveaux' ? h('div',null,...flag,h(Table,{head:['Niveau','Modèle','Unités','Tokens','Équivalent API','Taux d’échec'],rows:(levels.matrix || []).map(m=>[m.level || 'non mesuré',m.model || 'non mesuré',number(m.units,0),compact(m.tokens),money(m.api_cost_usd),pct(m.failure_rate == null ? null : m.failure_rate*100)])})) : address.tab==='travail' ? h('div',null,activity && h(WorkCharts,{units:activeUnits,range,flow}),h('div',{className:'hm-filters'},h('span',null,'Type'),...[['all','Tous'],...Object.entries(kinds)].map(([key,label])=>h('button',{type:'button',key,'aria-pressed':kind===key,onClick:()=>setKind(key)},label)),h('span',null,'Niveau'),...[['all','Tous'],['simple','Simple'],['moyenne','Moyenne'],['complexe','Complexe']].map(([key,label])=>h('button',{type:'button',key:'level-'+key,'aria-pressed':level===key,onClick:()=>setLevel(key)},label))),filtered.length ? h(Table,{head:['Titre','Type','Niveau','Modèle','Outils','Appels','Durée','Tokens','Coût','Issue'],rows:filtered.map(u=>[h('span',null,u.kind==='kanban'?cardLink(u):u.title || 'non mesuré',desktop && u.session_id && host && typeof host.openSession==='function' && h('button',{type:'button',onClick:()=>Promise.resolve(host.openSession(u.session_id)).catch(e=>setError(e.message || 'Ouverture impossible.') )},'Ouvrir la session')),kinds[u.kind] || 'non mesuré',h('span',{className:'hm-badge'},u.level || 'non mesuré'),u.model || 'non mesuré',number(u.tool_calls,0),number(u.api_calls,0),duration(u.active_minutes),compact(u.tokens),money(u.api_cost_usd),outcomes[u.outcome] || 'non mesuré'])}) : h('p',{className:'hm-muted'},'Aucune unité pour ces filtres.')) : h('div',{className:'hm-wait-panel'},h('div',{className:'hm-wait-stats'},h('p',null,h('strong',null,duration(waiting.median_response_s == null ? null : waiting.median_response_s/60)),h('span',null,'Délai médian de réponse')),h('p',null,h('strong',null,number(waiting.resolved_count,0)),h('span',null,'Demandes résolues'))),waiting.open?.length ? openList(waiting.open) : h('p',{className:'hm-muted'},waiting.recorded_since == null ? "L'enregistrement des validations et des questions commence à l'installation du plugin." : "L'enregistrement des validations et des questions a commencé le "+date(waiting.recorded_since,{day:'numeric',month:'long',year:'numeric'})+'.'));
    return h('main',{className:'hm-root'},h('div',{className:'hm-wrap'},h('header',{className:'hm-header'},h('div',null,h('p',{className:'hm-eyebrow'},'HERMES · VUE D’ENSEMBLE'),h('h1',null,'Consommation',h('span',{className:'hm-version','data-hm-version':VERSION,title:'Version du plugin chargée dans cette page'},'v'+VERSION)),h('p',{className:'hm-subtitle'},'Tokens, coût équivalent et niveau du travail des agents Hermes.')),h('div',{className:'hm-period','aria-label':'Période'},...[1,7,30,90].map(n=>h('button',{key:n,type:'button','aria-pressed':address.days===n,onClick:()=>navigate({days:n})},n===1?'24 h':n+' j')))),
      error && h('div',{role:'alert',className:'hm-notice'},error,' ',h('button',{type:'button',onClick:()=>setRetry(n=>n+1)},'Réessayer')),
      (!data && !error) && h('p',{role:'status'},'Chargement des chiffres…'),
      data && h(ReactFragment,null,
        d.warming && h('p',{className:'hm-notice',role:'status'},'Mise à jour des chiffres…'),
        (d.errors || []).length>0 && h('p',{className:'hm-notice',role:'note'},d.errors.join(' · ')),
        ((waiting.open || []).length>0 || waiting.blocked_cards>0) && h('section',{className:'hm-attention'},h('h2',null,'En attente de toi'),openList(waiting.open),waiting.blocked_cards>0 && h('a',{href:desktop?'#/pilotage':'/pilotage'},number(waiting.blocked_cards,0)+' cartes bloquées →')),
        h('div',{className:'hm-content'+(busy?' hm-loading':'') ,'aria-busy':busy},
          busy && h('p',{role:'status'},'Chargement de la période…'),
          o.units?.value===0 && o.tokens?.value===0 && h('p',{className:'hm-notice'},'Aucune activité sur cette période.'),
          h('section',{className:'hm-figures','aria-label':'Chiffres clés'},...figures.map(([label,value,target,previous,sub],i)=>h('button',{type:'button',className:'hm-figure',key:label,onClick:()=>navigate({tab:target})},h('span',null,label),h('strong',null,i===1?money(value):i===3?pct(value):compact(value)),sub && h('small',null,sub),delta(value,previous) && h('small',null,delta(value,previous))))),
          activityError && h('p',{role:'alert'},activityError),
          activity?.warming && !(activity.units||[]).length && h('p',{role:'status'},'Chargement de l’activité…'),
          (activity?.errors||[]).length>0 && h('p',{role:'note'},activity.errors.join(' · ')),
          address.range && h('p',null,'Sur la plage : '+number(activeUnits.some(u=>u.tokens!=null)?activeUnits.reduce((n,u)=>n+(u.tokens||0),0):null,0)+' tokens · '+money(activeUnits.some(u=>u.api_cost_usd!=null)?activeUnits.reduce((n,u)=>n+(u.api_cost_usd||0),0):null)+' équivalent API · '+number(activeUnits.length,0)+' unités'),
          address.tab==='modeles' && activity && h(ActivityCurve,{activity,windowRange:range,selected:!!address.range,onSelect:r=>{const stack=[...zoomHistory,address.range];setZoomHistory(stack);navigate({range:r},stack);},onBack:()=>{const r=zoomHistory.length?zoomHistory[zoomHistory.length-1]:null,stack=zoomHistory.slice(0,-1);setZoomHistory(stack);navigate({range:r},stack);},onReset:()=>{setZoomHistory([]);navigate({range:null},[]);}}),
          h('section',{className:'hm-section hm-details'},h('p',{className:'hm-eyebrow'},'EXPLORER'),h('div',{className:'hm-tabs',role:'tablist','aria-label':'Détail de consommation'},...tabs.map(([id,label],i)=>h('button',{type:'button',role:'tab',id:'hm-tab-'+id,key:id,'aria-selected':address.tab===id,'aria-controls':'hm-panel-'+id,tabIndex:address.tab===id?0:-1,onKeyDown:e=>tabKey(e,i),onClick:()=>navigate({tab:id})},label,id==='objectifs'&&missed>0&&h('span',{className:'hm-badge'},' '+missed)))),h('div',{className:'hm-panel',role:'tabpanel',id:'hm-panel-'+address.tab,'aria-labelledby':'hm-tab-'+address.tab,tabIndex:0},panel)),
          h('details',{className:'hm-how'},h('summary',null,"Comment c'est calculé"),h('p',null,'Six points possibles : pour chacun des outils, des minutes actives et des appels modèle, un point à partir du premier seuil et deux à partir du second.'),h('ul',null,h('li',null,'Outils : '+number(thresholds.tools?.[0],0)+' / '+number(thresholds.tools?.[1],0)),h('li',null,'Minutes actives : '+number(thresholds.minutes?.[0],0)+' / '+number(thresholds.minutes?.[1],0)),h('li',null,'Appels modèle : '+number(thresholds.calls?.[0],0)+' / '+number(thresholds.calls?.[1],0))),h('p',null,'0–1 point : simple ; 2–4 : moyenne ; 5+ : complexe. Les tokens sont exclus de ce calcul.'),h('p',null,'Les coûts sont une estimation aux tarifs API actuels. Les abonnements ne sont pas facturés au token. Les tokens des tours sont répartis entre les unités de travail.'),h('p',null,"Une carte relancée après un mur de quota ou une reprise manuelle ne compte pas comme une unité de travail : le modèle n'a pas travaillé."),h('p',null,'Taux d’échec : carte plantée ou abandonnée, sous-agent interrompu, ou tour suivi d’une correction de ta part.'),h('p',null,'Pour modifier les seuils : Plugins › Consommation › Réglages.'))))));
  }
  const ReactFragment = SDK.React.Fragment;
  window.__HERMES_PLUGINS__.register('hermes-metrics',Page);
})();
