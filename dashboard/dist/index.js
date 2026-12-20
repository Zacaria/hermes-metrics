(function () {
  'use strict';
  const SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK) return;
  const h = SDK.React.createElement;
  const {useState, useEffect, useRef} = SDK.hooks;
  const API = '/api/plugins/hermes-metrics/';
  const desktop = false;
  const host = null;
  const tabs = [['modeles','Modèles'],['niveaux','Niveaux'],['travail','Travail'],['attente','Attente']];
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
    return {tab:tabs.some(t=>t[0]===tab) ? tab : 'modeles', days:[1,7,30,90].includes(days) ? days : 7};
  }
  function writeAddress(state) {
    if (desktop) {
      if (!location.hash.startsWith('#/consommation')) return;
      const p=new URLSearchParams(location.hash.split('?')[1] || ''); p.set('tab',state.tab);p.set('periode',state.days);
      history.pushState(null,'',location.pathname+location.search+'#/consommation?'+p); return;
    }
    const u=new URL(location.href);u.searchParams.set('tab',state.tab);u.searchParams.set('periode',state.days);history.pushState(null,'',u);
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
  function Page(props) {
    props=props || {};
    const [address,setAddress]=useState(readAddress), [data,setData]=useState(props.initialData || null), [error,setError]=useState(''), [busy,setBusy]=useState(!props.initialData), [retry,setRetry]=useState(0), [kind,setKind]=useState('all'), [level,setLevel]=useState('all');
    const requestId=useRef(0);
    useEffect(()=>{const update=()=>setAddress(readAddress());window.addEventListener('popstate',update);window.addEventListener('hashchange',update);return ()=>{window.removeEventListener('popstate',update);window.removeEventListener('hashchange',update);};},[]);
    useEffect(()=>{let active=true, timer; const id=++requestId.current; async function load(){setBusy(true);try {const result=await SDK.fetchJSON(API+'summary?days='+address.days);if (!active || id!==requestId.current) return;setData(result);setError('');if(result.warming) timer=setTimeout(load,5000);}catch(e){if(active && id===requestId.current) setError(/\b404\b/.test(String(e?.message)) ? 'Cette partie s’affichera au prochain redémarrage de Hermes.' : e?.message || 'Lecture impossible.');}finally{if(active && id===requestId.current) setBusy(false);}}load();return ()=>{active=false;clearTimeout(timer);};},[address.days,retry]);
    function navigate(next){const value=Object.assign({},address,next);if(value.days!==address.days)setBusy(true);setAddress(value);writeAddress(value);}
    const d=data || {}, o=d.overview || {}, waiting=d.waiting || {}, series=d.series || {}, levels=d.levels || {}, thresholds=d.thresholds || {};
    const figures=[['Tokens',o.tokens?.value,'modeles',o.tokens?.previous, 'dont '+compact(o.tokens?.cache_read)+' lus depuis le cache'],['Équivalent tarif API',o.api_cost_usd?.value,'modeles',o.api_cost_usd?.previous,o.api_cost_usd?.included_share>0.5?'estimation, inclus dans les abonnements':null],['Unités de travail',o.units?.value,'travail',o.units?.previous,null],['Tickets livrés sans toi',o.sans_toi?.pct,'attente',o.sans_toi?.previous,null],['Tokens par carte livrée',o.tokens_per_card?.value,'travail',o.tokens_per_card?.previous,null]];
    const filtered=(d.units || []).filter(u=>(kind==='all'||u.kind===kind)&&(level==='all'||u.level===level));
    function tabKey(e,index){let next;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();navigate({tab:tabs[next][0]});document.getElementById('hm-tab-'+tabs[next][0])?.focus();}
    const flag=(levels.flags || []).map((f,i)=>h('p',{key:i,className:'hm-flag'},(f.model || 'non mesuré')+' sur '+number(f.units,0)+' tâches '+(f.level==='simple'?'simples':f.level==='moyenne'?'moyennes':'complexes')+' : '+pct(f.share_of_spend == null ? null : f.share_of_spend*100)+' de la dépense'));
    const panel = address.tab==='modeles' ? h(Table,{head:['Modèle','Facturation','Sessions','Appels','Tokens','Dont cache','Équivalent API'],rows:(d.models || []).map(m=>[m.model || 'non mesuré',({inclus:'Inclus',facture:'Facturé',inconnu:'Inconnu'})[m.billing] || 'non mesuré',number(m.sessions,0),number(m.calls,0),compact(m.tokens?.total),compact(m.tokens?.cache_read),m.pricing_known===false?'tarif inconnu':money(m.api_cost_usd)])}) : address.tab==='niveaux' ? h('div',null,...flag,h(Table,{head:['Niveau','Modèle','Unités','Tokens','Équivalent API','Taux d’échec'],rows:(levels.matrix || []).map(m=>[m.level || 'non mesuré',m.model || 'non mesuré',number(m.units,0),compact(m.tokens),money(m.api_cost_usd),pct(m.failure_rate == null ? null : m.failure_rate*100)])})) : address.tab==='travail' ? h('div',null,h('div',{className:'hm-filters'},h('span',null,'Type'),...[['all','Tous'],...Object.entries(kinds)].map(([key,label])=>h('button',{type:'button',key,'aria-pressed':kind===key,onClick:()=>setKind(key)},label)),h('span',null,'Niveau'),...[['all','Tous'],['simple','Simple'],['moyenne','Moyenne'],['complexe','Complexe']].map(([key,label])=>h('button',{type:'button',key,'aria-pressed':level===key,onClick:()=>setLevel(key)},label))),filtered.length ? h(Table,{head:['Titre','Type','Niveau','Modèle','Outils','Appels','Durée','Tokens','Coût','Issue'],rows:filtered.map(u=>[h('span',null,u.kind==='kanban'?cardLink(u):u.title || 'non mesuré',desktop && u.session_id && host && typeof host.openSession==='function' && h('button',{type:'button',onClick:()=>Promise.resolve(host.openSession(u.session_id)).catch(e=>setError(e.message || 'Ouverture impossible.') )},'Ouvrir la session')),kinds[u.kind] || 'non mesuré',h('span',{className:'hm-badge'},u.level || 'non mesuré'),u.model || 'non mesuré',number(u.tool_calls,0),number(u.api_calls,0),duration(u.active_minutes),compact(u.tokens),money(u.api_cost_usd),outcomes[u.outcome] || 'non mesuré'])}) : h('p',{className:'hm-muted'},'Aucune unité pour ces filtres.')) : h('div',{className:'hm-wait-panel'},h('div',{className:'hm-wait-stats'},h('p',null,h('strong',null,duration(waiting.median_response_s == null ? null : waiting.median_response_s/60)),h('span',null,'Délai médian de réponse')),h('p',null,h('strong',null,number(waiting.resolved_count,0)),h('span',null,'Demandes résolues'))),waiting.open?.length ? openList(waiting.open) : h('p',{className:'hm-muted'},waiting.recorded_since == null ? "L'enregistrement des validations et des questions commence à l'installation du plugin." : "L'enregistrement des validations et des questions a commencé le "+date(waiting.recorded_since,{day:'numeric',month:'long',year:'numeric'})+'.'));
    return h('main',{className:'hm-root'},h('div',{className:'hm-wrap'},h('header',{className:'hm-header'},h('div',null,h('p',{className:'hm-eyebrow'},'HERMES · VUE D’ENSEMBLE'),h('h1',null,'Consommation'),h('p',{className:'hm-subtitle'},'Tokens, coût équivalent et niveau du travail des agents Hermes.')),h('div',{className:'hm-period','aria-label':'Période'},...[1,7,30,90].map(n=>h('button',{key:n,type:'button','aria-pressed':address.days===n,onClick:()=>navigate({days:n})},n===1?'24 h':n+' j')))),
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
          h(Chart,{series}),
          h('section',{className:'hm-section hm-details'},h('p',{className:'hm-eyebrow'},'EXPLORER'),h('div',{className:'hm-tabs',role:'tablist','aria-label':'Détail de consommation'},...tabs.map(([id,label],i)=>h('button',{type:'button',role:'tab',id:'hm-tab-'+id,key:id,'aria-selected':address.tab===id,'aria-controls':'hm-panel-'+id,tabIndex:address.tab===id?0:-1,onKeyDown:e=>tabKey(e,i),onClick:()=>navigate({tab:id})},label))),h('div',{className:'hm-panel',role:'tabpanel',id:'hm-panel-'+address.tab,'aria-labelledby':'hm-tab-'+address.tab,tabIndex:0},panel)),
          h('details',{className:'hm-how'},h('summary',null,"Comment c'est calculé"),h('p',null,'Six points possibles : pour chacun des outils, des minutes actives et des appels modèle, un point à partir du premier seuil et deux à partir du second.'),h('ul',null,h('li',null,'Outils : '+number(thresholds.tools?.[0],0)+' / '+number(thresholds.tools?.[1],0)),h('li',null,'Minutes actives : '+number(thresholds.minutes?.[0],0)+' / '+number(thresholds.minutes?.[1],0)),h('li',null,'Appels modèle : '+number(thresholds.calls?.[0],0)+' / '+number(thresholds.calls?.[1],0))),h('p',null,'0–1 point : simple ; 2–4 : moyenne ; 5+ : complexe. Les tokens sont exclus de ce calcul.'),h('p',null,'Les coûts sont une estimation aux tarifs API actuels. Les abonnements ne sont pas facturés au token. Les tokens des tours sont répartis entre les unités de travail.'),h('p',null,"Une carte relancée après un mur de quota ou une reprise manuelle ne compte pas comme une unité de travail : le modèle n'a pas travaillé."),h('p',null,'Taux d’échec : carte plantée ou abandonnée, sous-agent interrompu, ou tour suivi d’une correction de ta part.'),h('p',null,'Pour modifier les seuils : Plugins › Consommation › Réglages.'))))));
  }
  const ReactFragment = SDK.React.Fragment;
  window.__HERMES_PLUGINS__.register('hermes-metrics',Page);
})();
