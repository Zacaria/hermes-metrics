(function () {
  'use strict';
  const SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK) return;
  const h = SDK.React.createElement;
  const {useState, useEffect, useRef} = SDK.hooks;
  const API = '/api/plugins/hermes-metrics/';
  const VERSION = '0.8.1';
  // A unit with no recorded end stopped after its active time; only a unit still running reaches the window end.
  const unitEnd=(u,b)=>u.ended_at!=null?u.ended_at:(u.outcome==='en_cours'?b:u.started_at+(u.active_s||0));
  const desktop = false;
  const host = null;
  const pluginContext = null;
  const tabs = [['modeles','Modèles'],['pistes','Pistes'],['routage','Routage'],['cout','Coût'],['fluidite','Fluidité'],['taches','Tâches']];
  const metrics = [['cost','Coût'],['tokens','Tokens']];
  const kinds = {kanban:'Carte',subagent:'Sous-agent',main:'Tour principal'};
  const outcomes = {ok:'Réussi',echec:'Raté par le modèle',environnement:'Bloqué par l’environnement',attente:'En attente',autre:'Non jugé',en_cours:'En cours'};
  const formats = new Map();
  const format = (kind, opts) => {const key=kind+JSON.stringify(opts);let f=formats.get(key);if(!f){f=kind==='n'?new Intl.NumberFormat('fr-FR',opts):new Intl.DateTimeFormat('fr-FR',Object.assign({timeZone:'Europe/Paris'},opts));formats.set(key,f);}return f;};
  const number = (v, digits=1) => v == null || !Number.isFinite(Number(v)) ? 'non mesuré' : format('n',{maximumFractionDigits:digits}).format(v);
  const compact = v => v == null ? 'non mesuré' : Math.abs(v)>=1e9 ? number(v/1e9)+' Md' : Math.abs(v)>=1e6 ? number(v/1e6)+' M' : Math.abs(v)>=1e3 ? number(v/1e3)+' k' : number(v);
  const money = v => v == null ? 'non mesuré' : format('n',Math.abs(v)>=100?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2}).format(v)+' $';
  const plural = (n,one,many) => number(n,0)+' '+(n>1?many:one);
  // Six theme colours: beyond six series, the smallest are grouped so no colour names two models.
  const topSeries = (names,points) => {if(names.length<=6)return {names,points};const sums=names.map((_,i)=>points.reduce((n,[,v])=>n+(v[i]||0),0)),order=names.map((_,i)=>i).sort((a,b)=>sums[b]-sums[a]),kept=order.slice(0,5),rest=order.slice(5);return {names:[...kept.map(i=>names[i]),'Autres ('+rest.length+')'],points:points.map(([t,v])=>[t,[...kept.map(i=>v[i]),rest.some(i=>v[i]!=null)?rest.reduce((n,i)=>n+(v[i]||0),0):null]])};};
  const pct = v => v == null ? 'non mesuré' : number(v)+' %';
  const date = (v, opts) => {if(v==null)return 'non mesuré';const year=format('d',{year:'numeric'});return format('d',opts||Object.assign({day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'},year.format(new Date(v*1000))!==year.format(new Date())?{year:'numeric'}:{})).format(new Date(v*1000));};
  const duration = v => v == null ? 'non mesuré' : v < 60 ? number(v)+' min' : number(v/60)+' h';
  const delta = (value,previous) => {if(value==null||previous==null||previous===0)return null;const p=(value-previous)/Math.abs(previous)*100;return Math.abs(p)<0.5?'= stable':(p>0?'▲ +':'▼ −')+number(Math.abs(p),0)+' %';};
  function readAddress() {
    const query = desktop && location.hash.startsWith('#/consommation')
      ? location.hash.split('?')[1] || '' : location.search;
    const p = new URLSearchParams(query), tab = p.get('tab'), days = Number(p.get('periode'));
    const de = Number(p.get('de')), end = Number(p.get('a'));
    return {
      tab: tabs.some(t => t[0] === tab) ? tab : 'modeles',
      vue: p.get('vue') || null, days: [1,7,30,90].includes(days) ? days : 7,
      project: p.get('projet') || null, model: p.get('modele') || null,
      level: p.get('niveau') || null, kind: p.get('type') || null,
      issue: p.get('issue') || null, day: /^\d{4}-\d{2}-\d{2}$/.test(p.get('jour') || '') ? p.get('jour') : null,
      metric: p.get('metrique') === 'tokens' ? 'tokens' : 'cost',
      sort: p.get('tri') || 'cout', q: p.get('q') || '',
      range: p.has('de') && p.has('a') && Number.isFinite(de) && Number.isFinite(end) && de < end ? [de,end] : null
    };
  }
  function writeAddress(state, zoomHistory) {
    const p = new URLSearchParams();
    for (const [key,value] of [['tab',state.tab],['vue',state.vue],['periode',state.days],
      ['projet',state.project],['modele',state.model],['niveau',state.level],['type',state.kind],
      ['issue',state.issue],['jour',state.day],['metrique',state.metric],['tri',state.sort],['q',state.q]]) {
      if (value) p.set(key,value);
    }
    if (state.range) { p.set('de',state.range[0]); p.set('a',state.range[1]); }
    if (desktop) {
      if (!location.hash.startsWith('#/consommation')) return;
      history.pushState({hmZoom:zoomHistory},'',location.pathname+location.search+'#/consommation?'+p);
    } else {
      const u = new URL(location.href); u.search = p.toString();
      history.pushState({hmZoom:zoomHistory},'',u);
    }
  }
  function cardLink(u) {
    if (!u.board || !u.task_id) return u.title || 'non mesuré';
    return h('a',{href:desktop?'#/kanban':'/kanban',onClick:()=>{try {localStorage.setItem('hermes.kanban.selectedBoard',u.board);sessionStorage.setItem('pilotage.openTask',u.task_id);} catch (_) {} if (!desktop) {const deadline=Date.now()+15000;setTimeout(function tick(){const node=document.querySelector('[data-task-id="'+CSS.escape(u.task_id)+'"]');if(node && location.pathname.startsWith('/kanban')){try{sessionStorage.removeItem('pilotage.openTask');}catch(_){}node.scrollIntoView({block:'center'});node.click();}else if(Date.now()<deadline)setTimeout(tick,300);},0);}}},u.title || 'non mesuré');
  }
  // Desktop only: a sub-agent or main-agent turn has no card, its session is the way in.
  function sessionButton(u) {
    if (!desktop || !u.session_id || typeof host?.openSession !== 'function') return null;
    return h('button',{type:'button',className:'hm-session',onClick:async e=>{const button=e.currentTarget;try{await host.openSession(u.session_id);}catch(_){button.textContent='Ouverture impossible';}}},'Ouvrir la session');
  }
  function Table({head,rows,rowTips=[]}) {
    const [expanded,setExpanded]=useState(false);
    return h('div',null,h('table',{className:'hm-table'},h('thead',null,h('tr',null,...head.map(x=>h('th',{key:x,scope:'col'},x)))),h('tbody',null,...(expanded?rows:rows.slice(0,10)).map((r,i)=>h('tr',{key:i,'data-tip':rowTips[i]||undefined},...r.map((v,j)=>h('td',{key:j,'data-label':head[j]},v)))))),!expanded&&rows.length>10&&h('button',{type:'button',className:'hm-expand',onClick:()=>setExpanded(true)},'Afficher les '+(rows.length-10)+' autres'));
  }
  const useMemo = SDK.React.useMemo;
  const unpack = (cols, rows) => (rows || []).map(row=>Object.fromEntries((cols || []).map((c,i)=>[c,row[i]])));
  const median = a => {const s=a.filter(x=>x!=null && Number.isFinite(x)).sort((x,y)=>x-y), n=s.length;return n ? (s[(n-1)>>1]+s[n>>1])/2 : null;};
  const sec = x => x==null?'non mesuré':x<60?number(x)+' s':duration(x/60);
  const levelNames=['simple','moyenne','complexe'];
  const levelLabel = v => v==='complexe'?'difficile':v;
  const measuredNote=(since,range)=>since!=null&&since>range[0]&&since<range[1]?'mesuré depuis le '+date(since,{day:'numeric',month:'short'}):null;
  function stats(units,a,b,recordedSince=null,requireFullRecording=false) {
    const edges=new Map();let total=0;
    for(const u of units){const x=Math.max(a,u.started_at),y=Math.min(b,unitEnd(u,b));if(y>x){total+=y-x;edges.set(x,(edges.get(x)||0)+1);edges.set(y,(edges.get(y)||0)-1);}}
    let last=a,n=0,union=0,peak=0;const segments=[];
    for(const [t,d] of [...edges].sort((x,y)=>x[0]-y[0])){if(n>0&&t>last){union+=t-last;segments.push([last,t,n]);}n+=d;peak=Math.max(peak,n);last=t;}
    const inWindow=units.filter(u=>u.started_at>=a&&u.started_at<b), main=inWindow.filter(u=>u.kind==='main');
    const measured=recordedSince!=null&&recordedSince<b&&(!requireFullRecording||recordedSince<=a);
    const requests=measured?main.filter(u=>u.started_at>=recordedSince&&(u.follow_up==null||u.follow_up==='new')&&u.waited!=null):[], follow=main.filter(u=>['new','continue','correction'].includes(u.follow_up));
    return {segments,peak:union?peak:null,values:[union?total/union:null,requests.length?100*requests.filter(u=>u.waited!==true).length/requests.length:null,median(main.map(u=>u.relaunch_s)),follow.length?100*follow.filter(u=>u.follow_up==='correction').length/follow.length:null]};
  }
  function Legend({models=levelNames,hidden=[],toggle}) {return h('div',{className:'hm-legend '+(models===levelNames?'hm-level-legend':'hm-model-legend')},...models.map((m,i)=>h(toggle?'button':'span',toggle?{key:m,type:'button','aria-pressed':!hidden.includes(m),onClick:()=>toggle(m)}:{key:m},h('i',{className:'hm-series hm-series-'+(i%6)}),models===levelNames?levelLabel(m):m)));}
  const plotX=(t,a,b)=>1000*Math.max(0,Math.min(1,(t-a)/Math.max(1,b-a)));
  const slot=(t,step,a,b)=>{const left=plotX(Math.max(a,t),a,b),right=plotX(Math.min(b,t+step),a,b),w=Math.max(0,right-left),width=Math.min(w,Math.max(.5,w*.84));return {x:left+(w-width)/2,width};};
  const shortTitle=u=>(u.title||'Unité').replace(/^Subagent:\s*/i,'').replace(/\s+#\d+$/, '');
  function tickLabel(t,step) {return date(t,step<86400?{hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short'});}
  function Plot({range,step,yticks,children,labels,chartProps={},bucketTicks,onSelect,onHover,onHoverEnd,under}) {
    const ref=useRef(null), drag=useRef(null), [selection,setSelection]=useState(null);
    const pos=e=>{const box=ref.current.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-box.left)/box.width));};
    const handlers=onSelect||onHover?{ref,className:'hm-svg'+(onSelect?' hm-select-chart':''),onPointerDown:e=>{if(onHoverEnd)onHoverEnd();if(!onSelect||e.button!==0)return;drag.current=pos(e);setSelection([drag.current,drag.current]);e.currentTarget.setPointerCapture(e.pointerId);},onPointerMove:e=>{if(drag.current!=null)setSelection([drag.current,pos(e)]);else if(onHover)onHover(e);},onPointerLeave:e=>{if(onHoverEnd&&e.pointerType!=='touch')onHoverEnd();},onPointerUp:e=>{if(drag.current==null)return;const start=drag.current,end=pos(e);drag.current=null;setSelection(null);if(Math.abs(end-start)>.008)onSelect([Math.floor(range[0]+Math.min(start,end)*(range[1]-range[0])),Math.ceil(range[0]+Math.max(start,end)*(range[1]-range[0]))]);else if(onHover)onHover(e);},onPointerCancel:()=>{drag.current=null;setSelection(null);}}:{};
    const [a,b]=range, count=bucketTicks?bucketTicks.length:5;
    const days=()=>{const out=[];for(let t=bucketStart(a,step);t<b&&out.length<200;t=bucketStart(t+step*1.5,step))out.push(t);return out;};
    // Bars cover a day or more: one label under the middle of each bar. Shorter steps keep evenly spaced hours.
    const byBar=step>=86400||!!bucketTicks, ticks=bucketTicks||(byBar?days().filter(t=>Math.min(b,t+step)-Math.max(a,t)>=step/2):Array.from({length:count},(_,i)=>a+(b-a)*i/(count-1)));
    const tickAt=t=>byBar?(Math.max(a,t)+Math.min(b,t+step))/2:t;
    const thin=ticks.length<=8?1:Math.ceil(ticks.length/6);
    return h('div',{className:'hm-plot'},
      h('div',{className:'hm-y-axis'},...yticks.map((t,i)=>h('span',{key:i,style:{bottom:(100*t.pos)+'%'}},t.label))),
      h('div',{className:'hm-plot-main'},h('div',{className:'hm-plot-area'},
        ...yticks.map((t,i)=>h('div',{key:'grid'+i,className:'hm-gridline',style:{bottom:(100*t.pos)+'%'}})),under,
        h('svg',Object.assign({className:'hm-svg',preserveAspectRatio:'none',viewBox:'0 0 1000 200',role:'img'},chartProps,handlers),children,selection&&h('rect',{x:Math.min(...selection)*1000,y:0,width:Math.abs(selection[1]-selection[0])*1000,height:200,className:'hm-selection'})),
        labels&&h('div',{className:'hm-line-labels'},...labels.map((v,i)=>h('span',{key:i,style:{top:v.pos+'%',color:'var(--hm-model-'+(v.i%6)+')'}},v.name)))),
        h('div',{className:'hm-x-axis'+(byBar?' hm-x-axis-bars':'')},...ticks.map((t,i)=>h('span',{key:i,className:(i%thin?'hm-tick-extra ':'')+(i%Math.max(1,Math.ceil(ticks.length/3))?'hm-tick-mobile-extra':''),style:{left:(100*(tickAt(t)-a)/Math.max(1,b-a))+'%'}},tickLabel(t,step))))));
  }
  function bands(range,step,entries,geometry) {const [a,b]=range;return entries.map(([t,text],i)=>{const left=Math.max(a,t),right=Math.min(b,t+step);if(right<=left)return null;const g=geometry?geometry(t,step,a,b):{x:plotX(left,a,b),width:plotX(right,a,b)-plotX(left,a,b)};return h('rect',{key:'hover'+i,x:g.x,y:0,width:g.width,height:200,className:'hm-hover-band',tabIndex:0,'data-tip':text,'aria-label':text},h('title',null,text));});}
  function ActivityCurve({activity,windowRange,onSelect}) {
    const [hidden,setHidden]=useState([]),[a,b]=windowRange,needFine=b-a<=3*86400,missing=needFine&&(activity.fine_since==null||a<activity.fine_since),source=missing||!needFine?activity.daily:activity.fine,allModels=source?.models||[],step=missing||!needFine?(activity.daily?.bucket==='hour'?3600:86400):3600,bin=new Map();
    for(const [t,values] of source?.points||[]){if(source===activity.fine&&t<activity.fine_since)continue;const key=source===activity.fine?Math.floor(t/step)*step:t;if(!bin.has(key))bin.set(key,allModels.map(()=>null));values.forEach((v,i)=>{if(v!=null)bin.get(key)[i]=(bin.get(key)[i]??0)+v;});}
    const {names:models,points}=topSeries(allModels,[...bin].filter(([t])=>t<b&&t+step>a).sort((x,y)=>x[0]-y[0])),max=Math.max(1,...points.map(([,v])=>v.reduce((n,x,i)=>n+(hidden.includes(models[i])||x==null?0:x),0)));
    return h('section',{className:'hm-section hm-box'},h('h3',null,'Courbe de consommation'),h('p',{className:'hm-muted'},'Tire sur les colonnes pour zoomer sur une plage.'),h(Plot,{range:windowRange,step,yticks:[0,1,2,3].map(i=>({pos:i/3,label:compact(max*i/3)})),onSelect,chartProps:{id:'chart','aria-label':'Courbe de consommation par modèle'}},...points.flatMap(([t,values],i)=>{let bottom=200;const {x:left,width}=slot(t,step,a,b);return values.map((v,j)=>{if(hidden.includes(models[j])||v==null)return null;const height=200*v/max;bottom-=height;return h('rect',{key:i+'-'+j,x:left,y:bottom,width,height,className:'hm-model-bar hm-model-bar-'+j+' hm-model-fill-'+(j%6)});});}),...bands(windowRange,step,points.map(([t,v])=>[t,[date(t),...models.map((m,i)=>({m,value:v[i]})).sort((x,y)=>(y.value??-Infinity)-(x.value??-Infinity)).map(o=>o.m+' : '+compact(o.value))].join('\n')]),slot)),h(Legend,{models,hidden,toggle:m=>setHidden(hidden.includes(m)?hidden.filter(x=>x!==m):[...hidden,m])}),missing&&h('p',{className:'hm-muted'},activity.fine_since==null?'Détail horaire non mesuré':'Détail horaire disponible depuis le '+date(activity.fine_since)));
  }
  function DotsChart({units,range,step,onSelect}) {
    const [a,b]=range, base=useRef(null), over=useRef(null), probe=useRef(null), tip=useRef(null), grid=useRef(null), frame=useRef(0), pointer=useRef(null), [merged,setMerged]=useState(0);
    const model=useMemo(()=>{
      let dmax=36000,cmax=0.000001;for(const u of units){dmax=Math.max(dmax,u.active_s||10);cmax=Math.max(cmax,u.api_cost_usd||0);}
      const top=(key,label)=>units.filter(u=>u[key]!=null).sort((x,y)=>y[key]-x[key]).slice(0,10).map((u,i)=>[u,label+' n°'+(i+1)]);
      const tags=new Map();for(const [u,t] of [...top('api_cost_usd','plus coûteux'),...top('active_s','plus long')])tags.set(u,[...(tags.get(u)||[]),t]);
      const pts=units.map(u=>({u,fx:plotX(u.started_at,a,b)/1000,fy:Math.log(Math.max(10,u.active_s||10)/10)/Math.log(dmax/10),r:2+7*Math.sqrt(Math.max(0,u.api_cost_usd||0)/cmax),level:Math.max(0,levelNames.indexOf(u.level)),tags:tags.get(u),others:[]}));
      return {pts,dmax};
    },[units,a,b]);
    const draw=()=>{
      const c=base.current,o=over.current;if(!c||!o||!probe.current)return;
      const W=c.clientWidth,H=c.clientHeight,dpr=window.devicePixelRatio||1;if(!W||!H)return;
      for(const el of [c,o]){el.width=Math.round(W*dpr);el.height=Math.round(H*dpr);}
      const colors=[...probe.current.children].map(el=>getComputedStyle(el).fill),ring=colors.pop();
      let shown=model.pts.filter(p=>!p.tags),marked=model.pts.filter(p=>p.tags);
      if(model.pts.length>2000){const cells=new Map();for(const p of shown){const k=Math.round(p.fx*W/3)*100000+Math.round((1-p.fy)*H/3),q=cells.get(k);if(!q)cells.set(k,{...p,others:[]});else if((p.u.api_cost_usd||0)>(q.u.api_cost_usd||0)){cells.set(k,{...p,others:[...q.others,q.u]});}else q.others.push(p.u);}shown=[...cells.values()];}
      const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
      const dot=(p,alpha)=>{ctx.globalAlpha=alpha;ctx.fillStyle=colors[p.level]||ring;ctx.beginPath();ctx.arc(p.fx*W,(1-p.fy)*H,p.r,0,2*Math.PI);ctx.fill();};
      for(const p of shown)dot(p,.7);
      for(const p of marked){dot(p,1);ctx.globalAlpha=1;ctx.strokeStyle=ring;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.fx*W,(1-p.fy)*H,p.r+2.5,0,2*Math.PI);ctx.stroke();}
      const G=24,cells=new Map();for(const p of [...shown,...marked]){const k=Math.floor(p.fx*W/G)*10000+Math.floor((1-p.fy)*H/G);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);}
      grid.current={G,cells,W,H,ring};setMerged(model.pts.length-shown.length-marked.length);
    };
    const hide=()=>{if(tip.current)tip.current.hidden=true;const o=over.current;if(o)o.getContext('2d').clearRect(0,0,o.width,o.height);};
    const pick=()=>{
      frame.current=0;const e=pointer.current,g=grid.current,c=base.current;if(!e||!g||!c)return;
      const box=c.getBoundingClientRect(),mx=(e.x-box.left)*g.W/box.width,my=(e.y-box.top)*g.H/box.height,gx=Math.floor(mx/g.G),gy=Math.floor(my/g.G),slack=e.touch?16:8;
      let best=null,bestD=Infinity;for(let i=gx-1;i<=gx+1;i++)for(let j=gy-1;j<=gy+1;j++)for(const p of g.cells.get(i*10000+j)||[]){const d=Math.hypot(p.fx*g.W-mx,(1-p.fy)*g.H-my);if(d<=p.r+slack&&d-p.r<bestD){best=p;bestD=d-p.r;}}
      if(!best){hide();return;}
      const o=over.current,dpr=o.width/g.W,ctx=o.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,g.W,g.H);ctx.strokeStyle=g.ring;ctx.lineWidth=2;ctx.beginPath();ctx.arc(best.fx*g.W,(1-best.fy)*g.H,best.r+4,0,2*Math.PI);ctx.stroke();
      const u=best.u,t=tip.current;t.replaceChildren();const add=(value,cls)=>{const el=document.createElement('div');el.className=cls;el.textContent=value;t.appendChild(el);};
      add(shortTitle(u),'hm-tip-head');add((u.model||'modèle non mesuré')+' · '+sec(u.active_s)+' · '+money(u.api_cost_usd),'hm-tip-line');add(date(u.started_at)+' · '+(levelLabel(u.level)||'niveau non mesuré'),'hm-tip-line');
      if(best.tags)add(best.tags.join(' · '),'hm-tip-line hm-tip-mark');
      if(best.others.length){best.others.slice().sort((x,y)=>(y.api_cost_usd||0)-(x.api_cost_usd||0)).slice(0,3).forEach(v=>add(money(v.api_cost_usd)+' · '+sec(v.active_s)+' · '+shortTitle(v),'hm-tip-line'));add('+'+number(best.others.length,0)+' autres au même endroit','hm-tip-more');}
      t.hidden=false;const tb=t.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight;let x=e.x+14,y=e.y+14;if(x+tb.width>width-8)x=e.x-tb.width-14;if(y+tb.height>height-8)y=e.y-tb.height-14;t.style.left=Math.max(8,Math.min(width-tb.width-8,x))+'px';t.style.top=Math.max(8,Math.min(height-tb.height-8,y))+'px';
    };
    const onHover=e=>{pointer.current={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};if(!frame.current)frame.current=requestAnimationFrame(pick);};
    useEffect(()=>{draw();const c=base.current;if(!c||typeof ResizeObserver==='undefined')return;const ro=new ResizeObserver(()=>{hide();draw();});ro.observe(c);return ()=>ro.disconnect();},[model]);
    useEffect(()=>{const close=e=>{if(!e.target.closest?.('.hm-dots'))hide();};window.addEventListener('scroll',hide,true);document.addEventListener('pointerdown',close);return ()=>{window.removeEventListener('scroll',hide,true);document.removeEventListener('pointerdown',close);if(frame.current)cancelAnimationFrame(frame.current);};},[]);
    const yticks=[10,60,600,3600,36000].map(v=>({pos:Math.log(v/10)/Math.log(model.dmax/10),label:sec(v)}));
    return h('div',{className:'hm-dots'},
      merged>0&&h('p',{className:'hm-muted'},number(merged,0)+' unités regroupées avec un point plus coûteux au même endroit : survole-le pour les voir.'),
      h(Plot,{range,step,yticks,onSelect,onHover,onHoverEnd:hide,under:[h('canvas',{key:'base',ref:base,className:'hm-dots-canvas',role:'img','aria-label':'Durée et coût de '+number(units.length,0)+' unités'}),h('canvas',{key:'over',ref:over,className:'hm-dots-canvas','aria-hidden':true})],chartProps:{'aria-label':'Durée et coût des unités'}}),
      h('div',{role:'tooltip',className:'hm-tooltip',ref:tip,hidden:true}),
      h('svg',{ref:probe,className:'hm-dots-probe','aria-hidden':true},...[0,1,2,3].map(i=>h('circle',{key:i,className:'hm-fill-'+i})),h('circle',{className:'hm-dots-ring'})));
  }
  function WorkCharts({units,range,flow,only,onSelect}) {
    const [showAll,setShowAll]=useState(false), [search,setSearch]=useState(''), [order,setOrder]=useState('recent'), [a,b]=range, span=Math.max(1,b-a), step=span<=3*86400?3600:86400;
    const x=t=>plotX(t,a,b);
    const sorted=useMemo(()=>units.filter(u=>(u.title||'').toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))).sort((x,y)=>order==='long'?((y.active_s??-1)-(x.active_s??-1)||y.started_at-x.started_at):y.started_at-x.started_at),[units,search,order]);
    const visible=showAll?sorted:sorted.slice(0,60), max=flow.peak||1;
    const buckets=useMemo(()=>{const m=new Map();for(const u of units){const t=bucketStart(u.started_at,step);if(!m.has(t))m.set(t,{count:[0,0,0],durations:[]});const v=m.get(t),idx=levelNames.indexOf(u.level);if(idx>=0)v.count[idx]++;if(u.active_s!=null)v.durations.push(u.active_s);}return [...m].sort((x,y)=>x[0]-y[0]);},[units,step]);
    const maxCount=Math.max(1,...buckets.map(([,v])=>v.count.reduce((x,y)=>x+y,0)));
    const segments=useMemo(()=>{if(flow.segments.length<=1500)return flow.segments;const bins=new Map(),step=span/1000;for(const [s,e,n] of flow.segments){let i=Math.max(0,Math.floor((s-a)/step)),last=Math.min(999,Math.floor((e-a)/step));for(;i<=last;i++)bins.set(i,Math.max(bins.get(i)||0,n));}return [...bins].map(([i,n])=>[a+i*step,Math.min(b,a+(i+1)*step),n]);},[flow,span,a,b]);
    const gs=visible.length?Math.min(...visible.map(u=>u.started_at)):a, ge=visible.length?Math.max(...visible.map(u=>unitEnd(u,b))):b, pad=Math.max(60,(ge-gs)*.03), ga=gs-pad, gb=Math.max(gs+1,ge)+pad;
    const countTicks=max=>[0,1,2,3].map(i=>({pos:i/3,label:number(max*i/3,max<10?1:0)}));
    return h('div',null,
      (!only||only==='parallele')&&h('section',{className:'hm-box hm-section'},h('h3',null,'Sessions en parallèle'),h('p',null,'Parallélisme moyen : '+(flow.values[0]==null?'non mesuré':number(flow.values[0])+' ×')+' · Pic : '+number(flow.peak,0)),h(Plot,{range,step,yticks:countTicks(max),onSelect,chartProps:{'aria-label':'Sessions en parallèle'}},...segments.map(([s,e,n],i)=>h('rect',{key:i,x:x(s),y:200-200*n/max,width:Math.max(.5,x(e)-x(s)),height:200*n/max,className:'hm-parallel-fill'},h('title',null,date(s)+' à '+date(e)+' : '+n+' unités en parallèle'))),...bands(range,step,Array.from({length:Math.ceil((b-a)/step)+1},(_,i)=>{const t=bucketStart(bucketStart(a,step)+i*step+(step<86400?0:43200),step),ss=segments.filter(([s,e])=>s<t+step&&e>t);const active=units.filter(u=>u.started_at<t+step&&unitEnd(u,b)>t),models=[...new Set(active.map(u=>u.model||'modèle non mesuré'))];return [t,[date(t)+' : '+(ss.length?Math.max(...ss.map(s=>s[2]))+' unités en parallèle au pic':'aucune unité en parallèle'),...models.map(m=>({m,value:active.filter(u=>(u.model||'modèle non mesuré')===m).length})).sort((x,y)=>y.value-x.value).map(o=>o.m+' : '+o.value+' unités actives dans la tranche')].join('\n')];}))),flow.segments.length>1500&&h('p',{className:'hm-muted'},'Parallélisme regroupé par tranche pour l’affichage.')),
      (!only||only==='gantt')&&h('section',{className:'hm-box hm-section'},h('h3',null,'Unités de travail'),h('div',{className:'hm-gantt-controls'},h('label',null,'Chercher une unité',h('input',{type:'search',value:search,onChange:e=>{setSearch(e.target.value);setShowAll(false);}})),h('label',{htmlFor:'hm-gantt-sort'},'Trier'),h('select',{id:'hm-gantt-sort',value:order,onChange:e=>setOrder(e.target.value)},h('option',{value:'recent'},'Plus récentes'),h('option',{value:'long'},'Plus longues'))),h('p',{className:'hm-muted'},number(visible.length,0)+(showAll?' unités':' unités les plus récentes')+', du '+date(gs)+' au '+date(ge)),h(Legend),h('div',{className:'hm-gantt-axis'},h('span',null,date(ga)),h('span',null,date((ga+gb)/2)),h('span',null,date(gb))),...['main','subagent','kanban'].map(kind=>h('details',{key:kind,open:true},h('summary',null,({main:'Agent principal',subagent:'Sous-agents',kanban:'Cartes Kanban'})[kind]),...visible.filter(u=>u.kind===kind).map((u,i)=>h('div',{className:'hm-gantt-row',key:i,'data-active-s':u.active_s??'', 'data-tip':(u.title||'Unité')+' · '+(levelLabel(u.level)||'niveau non mesuré')+' · '+date(u.started_at)+' à '+date(unitEnd(u,b))},h('span',null,(u.title||'Unité sans titre').replace(/^(?:(?:Subagent|CONTEXT):\s*)+/i,'')),h('div',{className:'hm-gantt-track'},h('div',{className:'hm-gantt-bar hm-level-'+Math.max(0,levelNames.indexOf(u.level)),style:{left:(100*(u.started_at-ga)/(gb-ga))+'%',width:(100*(unitEnd(u,b)-u.started_at)/(gb-ga))+'%'}})))))),!showAll&&sorted.length>60&&h('button',{type:'button',onClick:()=>setShowAll(true)},'Voir tout ('+number(sorted.length,0)+')')),
      (!only||only==='lancees')&&h('section',{className:'hm-box hm-section'},h('h3',null,'Unités lancées'),h(Legend),h(Plot,{range,step,yticks:countTicks(maxCount),bucketTicks:buckets.map(([t])=>Math.max(a,t)),onSelect,chartProps:{'aria-label':'Unités lancées par niveau'}},...buckets.flatMap(([t,v],i)=>{let bottom=200;return v.count.map((n,j)=>{const ht=200*n/maxCount;bottom-=ht;return h('rect',{key:i+'-'+j,x:slot(t,step,a,b).x,y:bottom,width:slot(t,step,a,b).width,height:ht,className:'hm-fill-'+j},h('title',null,date(t)+' : '+n+' unités '+levelLabel(levelNames[j])+' · durée active médiane '+sec(median(v.durations))));});}),...bands(range,step,buckets.map(([t,v])=>[t,[date(t)+' · total : '+number(v.count.reduce((x,y)=>x+y,0),0)+' unités',...v.count.map((n,i)=>({n,label:levelLabel(levelNames[i])})).sort((x,y)=>y.n-x.n).map(o=>o.label+' : '+o.n)].join('\n')]),slot))),
      (!only||only==='duree')&&h('section',{className:'hm-box hm-section'},h('h3',null,'Durée et coût'),h('p',{className:'hm-muted'},'Durée active en échelle logarithmique · taille du point : équivalent API · cerclés : les 10 plus coûteux et les 10 plus longs'),h(Legend),h(DotsChart,{units,range,step,onSelect})));
  }
  function Cards({items}) {return h('div',{className:'hm-figures'},...items.map(([label,value,sub])=>h('div',{className:'hm-figure hm-static',key:label},h('span',null,label),h('strong',null,value),sub&&h('small',null,sub))));}
  function blockedTime(activity,flow,range,recordedSince=null,requireFullRecording=false) {
    const [start,b]=range;
    if(recordedSince==null||recordedSince>=b||(requireFullRecording&&recordedSince>start))return {blocked:null,count:null};
    const a=Math.max(start,recordedSince), waits=(activity?.waits||[]).map(w=>({start:Math.max(a,w[2]),end:Math.min(b,w[3]==null?b:w[3])})).filter(w=>w.end>w.start);
    const work=flow.segments.map(x=>[x[0],x[1]]);
    let blocked=0;for(const w of waits){let free=w.end-w.start;for(const [x,y] of work){const o=Math.min(y,w.end)-Math.max(x,w.start);if(o>0)free-=o;}blocked+=Math.max(0,free);}return {blocked,count:waits.length};
  }
  const cardRows=(activity,range,project)=>(activity?.cards?.rows||[]).map(r=>{const c=Object.fromEntries((activity.cards.columns||['board','task_id','title','outcome','at','runs','active_s','tokens','api_cost_usd','project']).map((k,i)=>[k,r[i]]));return {...c,cost:c.api_cost_usd};}).filter(c=>c.at>=range[0]&&c.at<range[1]&&(!project||c.project===project));
  function ResultsView({activity,range,project}) {
    const rows=cardRows(activity,range,project);
    const ok=rows.filter(c=>c.outcome==='livree'), ko=rows.filter(c=>c.outcome==='abandonnee'), avg=(g,k)=>g.some(c=>c[k]!=null)?g.reduce((n,c)=>n+(c[k]||0),0)/g.length:null;
    return h('div',null,h(Cards,{items:[['Cartes livrées',number(ok.length,0),null],['Coût par carte livrée',money(avg(ok,'cost')),'équivalent API moyen'],['Temps d’agent par carte',sec(avg(ok,'active_s')),'durée active moyenne'],['Tokens par carte livrée',compact(avg(ok,'tokens')),'moyenne'],['Cartes abandonnées',number(ko.length,0),null]]}),h(Table,{head:['Carte','Résultat','Date','Runs','Durée','Coût'],rows:[...rows].sort((x,y)=>y.at-x.at).map(c=>[cardLink({board:c.board,task_id:c.task_id,title:c.title}),c.outcome==='livree'?'Livrée':'Abandonnée',date(c.at),number(c.runs,0),sec(c.active_s),money(c.cost)])}),h('p',{className:'hm-muted'},'Livrée : carte terminée sur la période. Abandonnée : archivée sans avoir été terminée.'));
  }
  function Goals({flow,previous,goals,recordedSince,range}) {
    const names=['Parallélisme moyen','Demandes sans intervention','Délai de relance médian','Taux de correction'], target=[goals.parallelism,goals.autonomy,goals.relaunch_minutes==null?null:goals.relaunch_minutes*60,goals.correction], format=[v=>v==null?'non mesuré':number(v)+' ×',pct,sec,pct];
    return h('div',null,h(Table,{head:['Indicateur','Période','Précédente','Évolution','Objectif','Statut'],rows:names.map((name,i)=>{const v=flow.values[i],p=previous?.values[i],g=target[i],miss=v!=null&&g!=null&&(i<2?v<g:v>g);return [i===1&&measuredNote(recordedSince,range)?h('span',null,name,h('small',{className:'hm-muted'},' · '+measuredNote(recordedSince,range))):name,format[i](v),format[i](p),v==null||p==null?'non mesuré':(v-p>=0?'+':'')+format[i](v-p),format[i](g),v==null||g==null?'non mesuré':miss?'À améliorer':'Atteint'];})}),h('p',null,'Modifier dans Plugins › Consommation › Réglages'));
  }
  const parisDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
  const dayKeys=new Map(), buckets=new Map();
  const dayKey=t=>{let k=dayKeys.get(t);if(k===undefined){k=parisDay.format(new Date(t*1000));dayKeys.set(t,k);}return k;};
  const parisHour=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'});
  const bucketTime=(day,hour)=>{const key=day*24+hour;let b=buckets.get(key);if(b!==undefined)return b;const guess=day+hour*3600;b=guess;for(const t of [guess,guess-3600,guess+3600])if(Number(parisHour.format(new Date(t*1000)))===hour&&dayKey(t)===dayKey(day)){b=t;break;}buckets.set(key,b);return b;};
  // Hourly slots are the same everywhere; a day starts at midnight in Paris, never in UTC.
  const bucketStart=(t,step)=>{if(step<86400)return Math.floor(t/step)*step;const day=Date.parse(dayKey(t)+'T00:00:00Z')/1000;return dayKey(day-7200)===dayKey(t)?day-7200:day-3600;};
  const addCost=(a,b)=>b==null?a:(a??0)+b;
  function analyse(facts, window, filter) {
    facts=facts||{rows:[],models:[],projects:[]}; filter=filter||{};
    const rows=(facts.rows||[]).map(r=>({day:r[0],key:dayKey(r[0]),hour:r[1],at:bucketTime(r[0],r[1]),model:facts.models[r[2]],project:facts.projects[r[3]],input:r[4],output:r[5],read:r[6],write:r[7],cost:r[8],writeCost:r[9],sessions:r[10]}));
    const matches=(r,skip)=>((skip==='model'||!filter.model||r.model===filter.model)&&(skip==='project'||!filter.project||r.project===filter.project)&&(skip==='day'||!filter.day||r.key===filter.day));
    const inWindow=r=>r.at<window[1]&&r.at+3600>window[0]&&(!filter.day||r.key===filter.day);
    const tokens=r=>r.input+r.output+r.read+r.write;
    const group=(skip,key)=>{const map=new Map();for(const r of rows.filter(r=>matches(r,skip)&&inWindow(r))){const k=r[key];if(!map.has(k))map.set(k,{name:k,input:0,output:0,read:0,write:0,cost:null,writeCost:null,sessions:0,series:new Map()});const x=map.get(k);for(const field of ['input','output','read','write','sessions'])x[field]+=r[field];x.cost=addCost(x.cost,r.cost);x.writeCost=addCost(x.writeCost,r.writeCost);const t=window[1]-window[0]<=3*86400||filter.day?r.at:r.day, v=x.series.get(t)||[0,null];v[0]+=tokens(r);v[1]=addCost(v[1],r.cost);x.series.set(t,v);}return [...map.values()].map(x=>{const tokens=x.input+x.output+x.read+x.write,denom=x.input+x.read+x.write;return {...x,tokens,cache_reuse:denom?x.read/denom:null,cache_write_share:x.cost&&x.writeCost!=null?x.writeCost/x.cost:null,cost_per_million:tokens&&x.cost!=null?x.cost/tokens*1e6:null,daily:[...x.series].sort((a,b)=>a[0]-b[0]).map(([t,v])=>[t,...v])};}).sort((a,b)=>(b.cost??-1)-(a.cost??-1));};
    const selected=rows.filter(r=>matches(r)&&inWindow(r)),total={tokens:selected.length?selected.reduce((n,r)=>n+tokens(r),0):null,cost:selected.reduce((n,r)=>addCost(n,r.cost),null)};
    const models=group(null,'model'),projectGroups=group(null,'project'),projectTotal=projectGroups.reduce((n,p)=>addCost(n,p.cost),null),projects=projectGroups.map(p=>({...p,share:projectTotal&&p.cost!=null?p.cost/projectTotal:null}));
    const calRows=rows.filter(r=>matches(r,'day')), cal=new Map();for(const r of calRows){const v=cal.get(r.key)||{tokens:0,cost:null};v.tokens+=tokens(r);v.cost=addCost(v.cost,r.cost);cal.set(r.key,v);}
    const endKey=dayKey(window[1]-1),end=new Date(endKey+'T12:00:00Z');const calendar=Array.from({length:371},(_,i)=>{const d=new Date(end.getTime()-(370-i)*86400000),key=d.toISOString().slice(0,10),value=cal.get(key);return {key,at:d.getTime()/1000,tokens:value?.tokens||0,cost:value?.cost??null,active:!!value};});
    const hours=Array.from({length:24},(_,hour)=>{const rs=selected.filter(r=>r.hour===hour);return {hour,tokens:rs.reduce((n,r)=>n+tokens(r),0),cost:rs.reduce((n,r)=>addCost(n,r.cost),null)};});
    return {models,projects,projectTotal,calendar,hours,total};
  }
  function Insights({data,error,retry,filter}) {
    const [showAll,setShowAll]=useState(false);
    const tasks=(data?.tasks||[]).filter(t=>(!filter.model||t.model===filter.model)&&(!filter.project||t.project===filter.project)&&(!filter.day||t.started_at!=null&&dayKey(t.started_at)===filter.day));
    const visible=showAll?tasks:tasks.slice(0,20);
    const max=Math.max(0,...tasks.map(t=>t.total_cost_usd||0));
    return h('div',null,error&&h('p',{role:'alert'},error,' ',h('button',{type:'button',onClick:retry},'Réessayer')),data?.warming&&h('p',{role:'status'},'Chargement des analyses…'),(data?.errors||[]).filter(e=>e!==data?.failure).length>0&&h('p',{role:'note'},data.errors.filter(e=>e!==data.failure).join(' · ')),h('section',{id:'hm-taches',className:'hm-box hm-section'},h('h3',null,'Décomposition des tâches'),h('p',{className:'hm-muted'},'Coût propre + sous-agents · '+number(tasks.length,0)+' tâches sur ce filtre dans la période choisie ; classement après filtrage. Les jours hors période ne contiennent pas de tâches ici.'),h('p',{className:'hm-muted'},'■ Coût propre　▧ Sous-agents'),tasks.length?visible.map((t,i)=>h('div',{className:'hm-task-bar',key:t.session_id||i},h('div',null,cardLink(t),h('small',null,(t.profile||'non mesuré')+' · '+(t.model||'non mesuré')+' · '+number(t.subagents,0)+' sous-agent(s)')),h('div',{className:'hm-task-track','aria-hidden':true},h('span',{style:{width:(max&&t.own_cost_usd!=null?100*t.own_cost_usd/max:0)+'%'}}),h('span',{className:'hm-task-sub',style:{width:(max&&t.subagents_cost_usd!=null?100*t.subagents_cost_usd/max:0)+'%'}})),h('strong',null,money(t.total_cost_usd)))):h('p',{className:'hm-muted'},'Aucune tâche sur ce filtre.'),!showAll&&tasks.length>20&&h('button',{type:'button',className:'hm-expand',onClick:()=>setShowAll(true)},'Afficher les '+number(tasks.length-20,0)+' autres tâches'),h('details',null,h('summary',null,'Voir les valeurs exactes'),h(Table,{head:['Tâche','Profil','Modèle','Coût propre','Sous-agents (n)','Total'],rows:tasks.map(t=>[cardLink(t),t.profile||'non mesuré',t.model||'non mesuré',money(t.own_cost_usd),money(t.subagents_cost_usd)+' ('+number(t.subagents,0)+')',money(t.total_cost_usd)])}))));
  }
  const family=v=>v==null?'non mesuré':v==='omr'?'OMR':v.charAt(0).toUpperCase()+v.slice(1);
  const firstPass=v=>v?.judged?pct(100*v.ok/v.judged)+' ('+number(v.ok,0)+'/'+number(v.judged,0)+')':'non mesuré';
  function RoutingChart({data,indices,title}) {
    const step=data.period.days===1?3600:86400, end=data.period.end, raw=data.points||[], range=[raw[0]?.[0]??data.period.start,end], points=raw.map(p=>[Math.min(p[0]+step,end),...p.slice(1)]), values=points.flatMap(p=>indices.map(i=>p[i]).filter(v=>v!=null));
    if(!values.length)return h('div',null,h('h3',null,title),h('p',{className:'hm-muted'},'non mesuré'));
    const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1,y=v=>200-(v-lo)/span*200;
    return h('div',null,h('h3',null,title),h(Plot,{range,step,yticks:[0,1,2].map(i=>({pos:i/2,label:indices[0]===1?money(lo+span*i/2):number(lo+span*i/2)})),chartProps:{'aria-label':title}},...indices.map((idx,j)=>h('polyline',{key:'line'+idx,fill:'none',className:'hm-stroke-'+j,strokeWidth:3,vectorEffect:'non-scaling-stroke',points:['0,'+y(0),...points.filter(p=>p[idx]!=null).map(p=>plotX(p[0],...range)+','+y(p[idx]))].join(' ')})),...points.filter(p=>p[indices[0]]!=null).map((p,i)=>h('path',{key:'point'+i,d:'M'+plotX(p[0],...range)+' '+y(p[indices[0]])+'h.01',className:'hm-stroke-0',style:{strokeWidth:11,strokeLinecap:'round',strokeDasharray:'none'},vectorEffect:'non-scaling-stroke','data-tip':date(p[0])+' · '+indices.map(idx=>idx===1?money(p[idx]):number(p[idx],0)+(idx===2?' échecs':' rattrapages')).join(' · ')},h('title',null,date(p[0])+' · '+indices.map(idx=>idx===1?money(p[idx]):number(p[idx],0)).join(' · '))))),indices.length>1&&h(Legend,{models:['Échecs','Rattrapages']}));
  }
  function Rack({data,pending,selected,navigate,mobile}) {
    const [query,setQuery]=useState(''),[expanded,setExpanded]=useState(false), input=useRef(null);
    const focusSearch=()=>{if (!input.current || (window.innerWidth<=900)!==!!mobile) return; if (mobile) input.current.closest('.hm-mobile-project').open=true; input.current.focus();input.current.select();};
    useEffect(()=>{if(desktop && typeof pluginContext?.register==='function' && typeof sdk!=='undefined' && sdk.KEYBINDS_AREA){return pluginContext.register({id:'search',area:sdk.KEYBINDS_AREA,order:-1,data:{id:'hermes-metrics.search',category:'view',defaults:['mod+alt+k'],label:'Rechercher un projet (Consommation)',run:focusSearch}});}const key=e=>{if((e.metaKey||e.ctrlKey)&&e.altKey&&!e.shiftKey&&e.code==='KeyK'&&(window.innerWidth<=900)===!!mobile){e.preventDefault();focusSearch();}};window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);},[]);
    const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
    const all=data?.projects||[], matches=all.filter(p=>norm(p.name).includes(norm(query.trim()))), active=p=>!!(p.units||p.tokens||p.api_cost_usd);
    const groups=[matches.filter(p=>p.hermes_project&&active(p)),matches.filter(p=>!p.hermes_project&&active(p)),matches.filter(p=>!active(p))];
    let used=0;const limit=expanded||query?Infinity:5;
    const strip=p=>{const i=used++;return h('button',{key:p.name,type:'button',className:'hm-strip'+(i>=limit?' hm-mobile-hidden':''),'aria-current':selected===p.name?'page':undefined,onClick:()=>navigate({project:p.name})},h('strong',null,p.name),h('b',null,money(p.api_cost_usd)),h('small',null,counts(p.levels)));};
    const counts=l=>number(l?.simple||0,0)+' simples · '+number(l?.moyenne||0,0)+' moyennes · '+number(l?.complexe||0,0)+' difficiles';
    const mac=typeof navigator!=='undefined'&&/Mac/i.test((navigator.platform||'')+' '+(navigator.userAgent||''));
    return h('nav',{className:'hm-rack','aria-label':'Projets'},h('button',{type:'button',className:'hm-strip hm-rack-home','aria-current':!selected?'page':undefined,onClick:()=>navigate({project:null})},h('strong',null,"Vue d'ensemble"),h('b',null,pending?'Calcul en cours':money(data?.overview?.api_cost_usd?.value)),!pending&&data?.levels_total?h('small',null,counts(data.levels_total)):null),h('div',{className:'hm-rack-search'},h('input',{ref:input,type:'search',placeholder:'Projet…','aria-label':'Rechercher un projet',value:query,onChange:e=>setQuery(e.target.value),onKeyDown:e=>{if(e.key==='Enter'&&matches.length){e.preventDefault();navigate({project:groups.flat()[0].name});}if(e.key==='Escape'){e.preventDefault();if(query)setQuery('');else input.current?.blur();}}}),h('kbd',null,mac?'⌥⌘K':'Ctrl+Alt+K')),pending?h('p',{role:'status'},'Calcul en cours…'):null,!pending&&data&&!Array.isArray(data.projects)?h('p',null,'La liste des projets s’affichera au prochain redémarrage de Hermes.'):null,!pending&&Array.isArray(data?.projects)&&!matches.length?h('p',null,'Aucun projet ne correspond.'):null,h('div',{className:'hm-rack-groups'},...groups[0].map(strip),...groups.slice(1).map((g,i)=>g.length?h('details',{key:i,open:query?true:undefined},h('summary',null,(i?'Sans activité sur la période':'Autres dossiers')+' ('+g.length+')'),...g.map(strip)):null)),!expanded&&matches.length>5&&!query?h('button',{type:'button',className:'hm-rack-more',onClick:()=>setExpanded(true)},'Voir les '+number(matches.length,0)+' projets'):null);
  }
  function FailureList({items, count, label}) {
    const [expanded, setExpanded] = useState(false);
    const visible = expanded ? items : items.slice(0, 3);
    return h('section', {className:'hm-failures'},
      h('h3', null, label+' : '+number(count,0)),
      !count&&h('p',{className:'hm-muted'},'Aucun sur cette période.'),
      ...visible.map((f,i)=>h('div',{key:i},cardLink(f),
        h('p',{className:'hm-failure-summary'},f.summary||'non mesuré'),
        f.detail&&h('details',null,h('summary',null,'Détail'),h('p',null,f.detail)))),
      !expanded&&items.length>visible.length&&h('button',{type:'button',className:'hm-expand',onClick:()=>setExpanded(true)},'Afficher les '+number(items.length-visible.length,0)+' autres'));
  }
  function Page(props) {
    props = props || {};
    const [address,setAddress] = useState(readAddress);
    const [data,setData] = useState(props.initialData || null);
    const [activity,setActivity] = useState(props.initialActivity || null);
    const [insights,setInsights] = useState(props.initialInsights || null);
    const [routing,setRouting] = useState(props.initialRouting || null);
    const [errors,setErrors] = useState({});
    const [busy,setBusy] = useState(!props.initialData);
    const [retry,setRetry] = useState(0);
    const tipRef=useRef(null);
    function showTip(e) {
      const target=e.target.closest?.('[data-tip],[title]');
      const tip=tipRef.current;
      if (!target || !tip) return;
      const text=target.getAttribute('data-tip') || target.getAttribute('title');
      if (!text) return;
      const rect=target.getBoundingClientRect();
      tip.textContent=text; tip.hidden=false;
      tip.style.left=Math.max(8,Math.min(window.innerWidth-220,(e.clientX||rect.left)+12))+'px';
      tip.style.top=Math.max(8,Math.min(window.innerHeight-80,(e.clientY||rect.bottom)+12))+'px';
    }
    function hideTip(){if(tipRef.current)tipRef.current.hidden=true;}
        const [zoomHistory,setZoomHistory] = useState([]);
    const [zoomForward,setZoomForward] = useState([]);
    useEffect(() => {
      const update = () => {
        setAddress(readAddress());
        setZoomHistory(history.state?.hmZoom?.back || []);
        setZoomForward(history.state?.hmZoom?.forward || []);
      };
      window.addEventListener('popstate',update);
      window.addEventListener('hashchange',update);
      return () => { window.removeEventListener('popstate',update); window.removeEventListener('hashchange',update); };
    },[]);
    useEffect(() => {
      let live = true;
      const timers = [];
      setBusy(true);
      setErrors({});
      const load = async (name,setter) => {
        try {
          const project = name === 'routing' && address.project ? '&project='+encodeURIComponent(address.project) : '';
          const result = await SDK.fetchJSON(API+name+'?days='+address.days+project);
          if (!live) return;
          setter(result);
          setErrors(old => ({...old,[name]:null}));
          if (result.warming) timers.push(setTimeout(() => load(name,setter),5000));
        } catch (e) {
          if (!live) return;
          setter(null);
          setErrors(old => ({...old,[name]:String(e?.message || 'Lecture impossible.')}));
        } finally { if (live && name === 'summary') setBusy(false); }
      };
      load('summary',setData); load('activity',setActivity);
      load('insights',setInsights); load('routing',setRouting);
      return () => { live = false; timers.forEach(clearTimeout); };
    },[address.days,address.project,retry]);
    function navigate(next,back=zoomHistory,forward=zoomForward) {
      const value = {...address,...next};
      if (value.days !== address.days) { value.range=null; value.day=null; back=[]; forward=[]; setZoomHistory([]); setZoomForward([]); }
      setAddress(value); writeAddress(value,{back,forward});
    }
    function selectRange(range) {
      const back=[...zoomHistory,address.range]; setZoomHistory(back); setZoomForward([]);
      navigate({range,day:null},back,[]);
    }
    function moveZoom(backwards) {
      if (backwards) {
        const back=zoomHistory.slice(0,-1), forward=[...zoomForward,address.range];
        setZoomHistory(back); setZoomForward(forward); navigate({range:zoomHistory.at(-1),day:null},back,forward);
      } else {
        const back=[...zoomHistory,address.range], forward=zoomForward.slice(0,-1);
        setZoomHistory(back); setZoomForward(forward); navigate({range:zoomForward.at(-1),day:null},back,forward);
      }
    }
    const sources={summary:data,activity,insights,routing}, blank={summary:d=>d.overview?.units?.value==null,activity:d=>!d.units?.length,insights:d=>!d.facts?.rows?.length,routing:d=>!d.runs};
    const pending=name=>!errors[name]&&(!sources[name]||(sources[name].warming&&blank[name](sources[name])));
    const failures=[...new Set(Object.values(sources).map(d=>d?.failure).filter(Boolean))];
    const units = useMemo(() => unpack(activity?.columns,activity?.units),[activity]);
    const previousUnits = useMemo(() => unpack(activity?.previous_columns,activity?.previous_units),[activity]);
    const period = activity?.period || insights?.period || data?.period || {start:0,end:1};
    const range = address.range ? [Math.max(period.start,address.range[0]),Math.min(period.end,address.range[1])] : [period.start,period.end];
    if (range[0]>=range[1]) { range[0]=period.start; range[1]=period.end; }
    if (address.day) {
      const noon=Date.parse(address.day+'T12:00:00Z')/1000;
      if (Number.isFinite(noon)) {
        const hours=Array.from({length:72},(_,i)=>noon+(i-36)*3600).filter(t=>dayKey(t)===address.day);
        if (hours.length) { range[0]=Math.max(range[0],hours[0]); range[1]=Math.min(range[1],hours[hours.length-1]+3600); }
      }
    }
    const scope = units.filter(u => (!address.project || u.project===address.project) && u.started_at>=range[0] && u.started_at<range[1] && (!address.day || dayKey(u.started_at)===address.day));
    const modelMatches = (actual,wanted) => !wanted || actual===wanted || (actual || '').toLowerCase().includes(wanted.toLowerCase());
    const filtered = scope.filter(u => modelMatches(u.model,address.model) && (!address.level || u.level===address.level) && (!address.kind || u.kind===address.kind) && (!address.issue || u.outcome===address.issue) && (!address.q || shortTitle(u).toLocaleLowerCase('fr').includes(address.q.toLocaleLowerCase('fr'))));
    const sorted = [...filtered].sort((a,b) => address.sort==='date' ? b.started_at-a.started_at : address.sort==='duree' ? (b.active_s??-1)-(a.active_s??-1) : (b.api_cost_usd??-1)-(a.api_cost_usd??-1));
    const total = (list,key) => list.some(u=>u[key]!=null) ? list.reduce((n,u)=>n+(u[key]??0),0) : null;
    const cost=total(filtered,'api_cost_usd');
    const flow=stats(scope,range[0],range[1],data?.waiting?.recorded_since);
    const previous=stats(previousUnits.filter(u=>!address.project||u.project===address.project),activity?.previous?.start||0,activity?.previous?.end||1,data?.waiting?.recorded_since,true);
    const goals=activity?.goals||{}, targets=[goals.parallelism,goals.autonomy,goals.relaunch_minutes==null?null:goals.relaunch_minutes*60,goals.correction];
    const missed=flow.values.filter((v,i)=>v!=null&&targets[i]!=null&&(i<2?v<targets[i]:v>targets[i])).length;
    const analysis=analyse(insights?.facts,range,address);
    const oldAnalysis=analyse(insights?.facts,[range[0]-(range[1]-range[0]),range[0]],{project:address.project,model:address.model});
    const groupMetrics = a => {
      const input=a.models.reduce((n,m)=>n+m.input,0), read=a.models.reduce((n,m)=>n+m.read,0), write=a.models.reduce((n,m)=>n+m.write,0);
      return {cost:a.total.cost,tokens:a.total.tokens,cpm:a.total.tokens&&a.total.cost!=null?a.total.cost/a.total.tokens*1e6:null,reuse:input+read+write?100*read/(input+read+write):null};
    };
    const now=groupMetrics(analysis), before=groupMetrics(oldAnalysis);
    const subviews = {
      modeles:[['cartes','Cartes Kanban'],['unites','Toutes les unités']],
      routage:[['bilan','Bilan'],['modeles','Par modèle'],['evolution','Évolution'],['avant','Avant et après'],['sante','Santé']],
      cout:[['modeles','Par modèle'],['projets','Par projet'],['calendrier','Calendrier'],['heures','Heures']],
      fluidite:[['objectifs','Objectifs'],['parallele','Sessions parallèles'],['autorisations','Autorisations']],
      taches:[['liste','Liste'],['livrees','Cartes livrées'],['sousagents','Avec sous-agents'],['chronologie','Chronologie'],['duree','Durée et coût'],['lancees','Unités lancées'],['profil','Par profil']]
    };
    const routingAvailable=Array.isArray(routing?.matrix);
    const options=subviews[address.tab]||[];
    let vue=options.some(v=>v[0]===address.vue)?address.vue:options[0]?.[0];
    if (address.tab==='modeles'&&!routingAvailable) vue='unites';
    // Task filters are only shown in Tâches: leaving a view drops them, otherwise they would filter silently.
    const changeTab=tab=>navigate({tab,vue:null,model:null,level:null,kind:null,issue:null,q:''});
    const taskFilter = f => navigate({tab:'taches',vue:'liste',model:f.model||null,project:f.project||null,level:f.level||null,kind:f.kind||null,issue:null,q:'',sort:'cout'});
    const question={modeles:'Quel modèle pour quel niveau de tâche ?',pistes:'Que changer en premier ?',routage:'Le routeur choisit-il bien ?',cout:'Où part l’argent ?',fluidite:'Qu’est-ce qui ralentit les agents ?',taches:'Qu’ont fait les agents, et à quel prix ?'};
    const controls = options.length ? h('div',{className:'hm-subviews',role:'group','aria-label':'Choisir une vue'},...options.filter(([id])=>address.tab!=='modeles'||id!=='cartes'||routingAvailable).map(([id,label])=>h('button',{key:id,type:'button','aria-pressed':vue===id,onClick:()=>navigate({vue:id})},label))) : null;
    const fmtLevel = l => ({simple:'Simple',moyenne:'Moyenne',complexe:'Difficile'})[l]||l||'non mesuré';
    let answer='', content=null;
    if (address.tab==='modeles') {
      const verdicts=routing?.verdicts||[];
      answer=!activity?'Chargement des unités…':vue==='cartes' ? (plural(verdicts.filter(v=>v.model).length,'niveau a','niveaux ont')+' un modèle conseillé avec assez de données.') : number(scope.length,0)+' unités enregistrées sur la sélection.';
      const groups=new Map();
      for (const u of scope) {
        const key=(u.model||'non mesuré')+'|'+(u.level||'non mesuré');
        if(!groups.has(key)) groups.set(key,{model:u.model,level:u.level,units:[]});
        groups.get(key).units.push(u);
      }
      const allCost=total(scope,'api_cost_usd');
      content=vue==='cartes' ? h('div',null,
        h('div',{className:'hm-verdicts'},...levelNames.map(level=>{
          const v=verdicts.find(x=>x.level===level), c=v?.compared, enough=routing?.min_judged??20;
          // A cheaper model without a miss, but still short of evidence, is the next thing to try.
          const next=v?.model&&(routing.matrix||[]).filter(m=>m.level===level&&m.cost_usd!=null&&m.cost_usd<v.cost_usd&&m.judged>=5&&m.judged<enough&&m.ok===m.judged).sort((a,b)=>a.cost_usd-b.cost_usd)[0];
          return h('article',{className:'hm-verdict',key:level},h('h3',null,fmtLevel(level)),
            h('strong',null,v?.model?family(v.model):'Données insuffisantes'),
            h('p',null,v?.model?firstPass(v)+' · '+money(v.cost_usd)+' par carte':'Au moins '+number(routing?.min_judged??20,0)+' cartes jugées et un coût connu sont nécessaires.'),
            v?.model&&h('small',null,number(v.judged,0)+' cartes jugées'),
            c&&h('p',null,family(c.model)+' y coûte '+money(c.cost_usd)+(v.cost_usd>0&&c.cost_usd>v.cost_usd?', '+number(c.cost_usd/v.cost_usd)+' fois plus':c.cost_usd!=null&&c.judged?', mais réussit '+firstPass(c):'')),
            next&&h('p',null,'À confirmer : '+family(next.model)+', '+firstPass(next)+' à '+money(next.cost_usd)+'. Encore '+plural(enough-next.judged,'carte','cartes')+' à juger.'),
            v?.reason==='seul_mesure'&&h('p',null,'Seul modèle avec assez de cartes jugées à ce niveau.'));
        })),
        h('div',{className:'hm-matrix'},h('div',{className:'hm-matrix-head'},'Modèle',...levelNames.map(l=>h('strong',{key:l},fmtLevel(l)))),
          ...[...new Set((routing.matrix||[]).map(x=>x.model))].map(model=>h('div',{className:'hm-matrix-row',key:model},h('strong',null,family(model)),...levelNames.map(level=>{
            const m=routing.matrix.find(x=>x.model===model&&x.level===level), recommended=verdicts.some(v=>v.level===level&&v.model===model);
            return m?h('button',{key:level,type:'button',className:'hm-matrix-cell'+(recommended?' hm-recommended':''),'aria-label':fmtLevel(level)+' · '+family(model)+' · '+firstPass(m)+(recommended?' · Conseillé':''),onClick:()=>taskFilter({model,level,kind:'kanban'})},
              h('small',{className:'hm-cell-level'},fmtLevel(level)),h('strong',null,firstPass(m)),h('span',null,money(m.cost_usd)+' / carte · '+number(m.runs,0)+' runs'),
              h('span',{className:'hm-meter','aria-hidden':true},h('i',{style:{width:(m.judged?100*m.ok/m.judged:0)+'%'}})),recommended&&h('b',null,'Conseillé')):h('span',{key:level,className:'hm-matrix-empty'},'non mesuré');
          }))))) : h('div',null,!routingAvailable&&(routing||errors.routing)&&h('p',null,'La réussite par carte s’affichera au prochain redémarrage de Hermes.'),
        h(Table,{head:['Modèle','Niveau','Unités','Équivalent API','Part de la dépense','Tokens','Taux d’échec'],rows:[...groups.values()].map(g=>{
          const c=total(g.units,'api_cost_usd'), judged=g.units.filter(u=>u.outcome==='ok'||u.outcome==='echec');
          return [g.model||'non mesuré',fmtLevel(g.level),number(g.units.length,0),money(c),pct(allCost&&c!=null?100*c/allCost:null),compact(total(g.units,'tokens')),pct(judged.length?100*judged.filter(u=>u.outcome==='echec').length/judged.length:null)];
        })}));
    } else if (address.tab==='pistes') {
      const pistes=insights?.pistes||[];
      answer=pistes.length?plural(pistes.length,'piste','pistes')+' à examiner sur cette période.':'Aucune piste disponible sur cette période.';
      content=h('ol',{className:'hm-piste-list'},...pistes.map((p,i)=>{
        const f=p.filter||{}, project=f.project||address.project, matches=units.filter(u=>(!project||u.project===project)&&modelMatches(u.model,f.model)&&(!f.level||u.level===f.level)&&(!f.kind||u.kind===f.kind)&&u.started_at>=range[0]&&u.started_at<range[1]&&(!address.day||dayKey(u.started_at)===address.day));
        return h('li',{key:p.id+i},h('strong',null,p.text),h('p',null,p.action||'Examiner les tâches concernées.'),p.gain_usd!=null&&h('p',null,'Gain estimé : '+money(p.gain_usd)+' équivalent API'),h('button',{type:'button',onClick:()=>taskFilter({...f,project:f.project||address.project})},pending('activity')?'Voir les tâches':matches.length>1?'Voir les '+number(matches.length,0)+' tâches':'Voir la tâche'));
      }));
    } else if (address.tab==='routage') {
      const models=routing?.models||[], saving=routing?.saving||{}, first=routing?.first_pass||{}, health=routing?.health||{}, und=health.undecided||{};
      const failed=models.flatMap(m=>(m.failed||[]).map(f=>({...f,model:m.model})));
      answer=routing ? number(routing.runs,0)+' runs routés · réussite au premier passage : '+firstPass(first)+'.' : 'Routage non mesuré.';
      const failures=(cause,label)=>h(FailureList,{key:cause,label,items:failed.filter(f=>f.cause===cause),count:routing?.issues?.[cause==='modele'?'echec':'environnement']??failed.filter(f=>f.cause===cause).length});
      if (!routing) content=h('p',{role:errors.routing?'alert':'status'},errors.routing?(/404/.test(errors.routing)?'Routage indisponible jusqu’au prochain redémarrage de Hermes.':errors.routing):'Chargement du routage…');
      else if(vue==='bilan') content=h('div',null,h(Cards,{items:[['Économie estimée',money(saving.saving_usd),money(saving.actual_usd)+' au lieu de '+money(saving.profile_usd)+(saving.runs_unpriced?' · '+plural(saving.runs_unpriced,'run sans tarif','runs sans tarif'):'')],['Après rattrapages',money(saving.net_usd),'moins le travail refait'],['Réussite au premier passage',firstPass(first),'sans reprise après relecture'],['Rattrapages',number(models.reduce((n,m)=>n+(m.rescued||0),0),0),null],['Non jugés',number(routing.issues?.autre,0),'pause, reprise à la main ou cause inconnue'],['Sans décision',number(und.runs,0),'modèle du profil gardé']]}),
        h('div',{className:'hm-failure-grid'},failures('modele','Raté par le modèle'),failures('environnement','Bloqué par l’environnement')),
        h('h3',null,'Profil → modèle choisi'),h(Table,{head:['Profil','Choisi','Runs','Réussi','Raté par le modèle','Environnement'],rows:(routing.flows||[]).map(f=>[family(f.profile_model),family(f.model),number(f.runs,0),number(f.issues?.reussi,0),number(f.issues?.echec,0),number(f.issues?.environnement,0)])}));
      else if(vue==='modeles') content=h('div',null,h(Table,{head:['Modèle','Runs','Réussite','Échecs du modèle','Environnement','Rattrapages','Coût'],rows:models.map(m=>[h('button',{type:'button','aria-pressed':address.model===m.model,onClick:()=>navigate({model:address.model===m.model?null:m.model})},family(m.model)),number(m.runs,0),firstPass(m.first_pass),number(m.issues?.echec,0),number(m.issues?.environnement,0),number(m.rescued,0),money(m.cost_usd)])}),address.model&&h('div',null,h('h3',null,'Runs · '+family(address.model)),h(Table,{head:['Carte','Date','Cause','Résumé','Décision','Rattrapage'],rows:failed.filter(f=>f.model===address.model).map(f=>[cardLink(f),date(f.started_at),f.cause==='environnement'?'Environnement':'Modèle',h('span',null,f.summary||'non mesuré',f.detail&&h('details',null,h('summary',null,'Détail'),f.detail)),family(f.decider)+(f.reason?' · '+f.reason:''),f.rescued_by?'Relancé sur '+family(f.rescued_by)+(f.rescued_ok==null?'':f.rescued_ok?', réussi':', échoué'):'Aucun'])})));
      else if(vue==='evolution') content=h('div',{className:'hm-routing-charts'},h(RoutingChart,{data:routing,indices:[1],title:'Économie cumulée'}),h(RoutingChart,{data:routing,indices:[2,3,4],title:'Échecs et rattrapages cumulés'}),h('div',{className:'hm-routing-settings'},h('h3',null,'Réglages du routeur'),routing.settings ? h('div',null,h(Table,{head:['Réglage','État','Réussite avant','Réussite après','Économie mesurée'],rows:(routing.settings.settings||[]).map(s=>[cardLink({board:s.board,task_id:s.task_id,title:s.label}),({propose:'Proposé',en_application:'En application',installe:'Installé',actif:'Actif',refuse:'Refusé',retire:'Retiré'})[s.status]||s.status,firstPass(s.before?.first_pass),firstPass(s.after?.first_pass),money(s.saving_usd)])}),h('p',null,'Dernière analyse le '+date(routing.settings.generated_at)+' : '+routing.settings.last.text)) : h('p',null,'Première analyse à venir. Un réglage est proposé au plus tous les 2 jours, et rien ne change sans ton oui.')));
      else if(vue==='avant') content=h('div',null,h(Table,{head:['Niveau','Runs avant','Runs après','Réussite avant','Réussite après','Coût moyen avant','Coût moyen après'],rows:(routing.comparison?.levels||[]).map(l=>[fmtLevel(l.level),number(l.before.runs,0),number(l.after.runs,0),firstPass(l.before.first_pass),firstPass(l.after.first_pass),money(l.before.cost_usd),money(l.after.cost_usd)])}),h('p',null,'Avant le '+date(routing.since,{day:'numeric',month:'2-digit'})+', davantage de blocages n’ont pas de motif enregistré et ne sont pas jugés : la réussite « avant » est sans doute surestimée.'));
      else content=h('div',null,h(Table,{head:['Décideur','Runs décidés','Confiance médiane','Confiance minimale'],rows:(health.deciders||[]).map(d=>[family(d.decider),number(d.runs,0),pct(d.confidence_median==null?null:100*d.confidence_median),pct(d.confidence_min==null?null:100*d.confidence_min)])}),h('p',null,'Sans décision : '+number(und.runs,0)+' · modèle du profil : '+number(und.kept,0)+' · repli : '+number(und.fallback,0)),h('h3',null,'Erreurs du décideur'),(health.errors||[]).length?h(Table,{head:['Décideur','Cause','Runs'],rows:health.errors.map(e=>[family(e.decider),({confiance:'Confiance sous le seuil',transport:'Liaison coupée',delai:'Délai dépassé',reponse:'Réponse invalide'})[e.cause]||'Autre',number(e.runs,0)])}):h('p',{className:'hm-muted'},'Aucune erreur.'));
    } else if (address.tab==='cout') {
      answer=money(now.cost)+' équivalent API pour '+compact(now.tokens)+' tokens sur la sélection.';
      const change=(v,p)=>delta(v,p)||'évolution non mesurée';
      const costFigures=h(Cards,{items:[['Équivalent API',money(now.cost),change(now.cost,before.cost)],['Tokens',compact(now.tokens),change(now.tokens,before.tokens)],['Coût par million',money(now.cpm),change(now.cpm,before.cpm)],['Réutilisation du cache',pct(now.reuse),change(now.reuse,before.reuse)]]});
      const models=analysis.models, bins=new Map(), step=range[1]-range[0]<=3*86400?3600:86400;
      models.forEach((m,i)=>m.daily.forEach(([t,tokens,c])=>{const key=bucketStart(t,step);if(!bins.has(key))bins.set(key,models.map(()=>0));bins.get(key)[i]+=address.metric==='tokens'?tokens:(c||0);}));
      const {names:series,points}=topSeries(models.map(m=>m.name),[...bins].sort((a,b)=>a[0]-b[0])), max=Math.max(1,...points.map(([,v])=>v.reduce((a,b)=>a+b,0)));
      const chart=address.metric==='tokens'&&!address.project&&!address.model&&activity ? h(ActivityCurve,{activity,windowRange:range,onSelect:selectRange}) : h('div',null,h(Plot,{range,step,yticks:[0,1,2].map(i=>({pos:i/2,label:address.metric==='tokens'?compact(max*i/2):money(max*i/2)})),onSelect:selectRange,chartProps:{'aria-label':'Consommation par modèle'}},...points.flatMap(([t,values],i)=>{let bottom=200;return values.map((v,j)=>{const height=200*v/max;bottom-=height;return h('rect',{key:i+'-'+j,x:slot(t,step,...range).x,y:bottom,width:slot(t,step,...range).width,height,className:'hm-model-fill-'+(j%6)},h('title',null,series[j]+' · '+(address.metric==='tokens'?compact(v):money(v))));});})),h(Legend,{models:series}));
      let detail;
      if(vue==='modeles') detail=h(Table,{head:['Modèle','Facturation','Équivalent API','Coût / million','Évolution','Cache','Part écritures','Sessions','Appels','Tokens','Dont cache'],rows:models.map(m=>{const summary=(data?.models||[]).find(x=>x.model===m.name);return [m.name,({inclus:'Inclus',facture:'Facturé',inconnu:'Inconnu'})[summary?.billing]||(pending('summary')?'calcul en cours':'non mesuré'),money(m.cost),money(m.cost_per_million),h('svg',{viewBox:'0 0 100 24',width:80,height:24,role:'img','aria-label':'Évolution du coût par million'},h('polyline',{fill:'none',stroke:'currentColor',strokeWidth:2,points:(()=>{const v=m.daily.map(([,t,c])=>t&&c!=null?c/t*1e6:null), max=Math.max(1,...v.filter(x=>x!=null));return v.map((x,i)=>x==null?null:(100*i/Math.max(1,v.length-1))+','+(24-x/max*22)).filter(Boolean).join(' ');})()})),pct(m.cache_reuse==null?null:m.cache_reuse*100),pct(m.cache_write_share==null?null:m.cache_write_share*100),number(m.sessions,0),pending('summary')?'calcul en cours':number(address.project||address.model||address.day||address.range?null:summary?.calls,0),compact(m.tokens),compact(m.read)];})});
      else if(vue==='projets') detail=h(Table,{head:['Projet','Équivalent API','Part','Tokens','Sessions'],rows:analysis.projects.map(p=>[h('button',{type:'button',onClick:()=>navigate({project:p.name})},p.name),money(p.cost),pct(p.share==null?null:p.share*100),compact(p.tokens),number(p.sessions,0)])});
      else if(vue==='calendrier') detail=h('div',{className:'hm-calendar-grid'},...analysis.calendar.filter(d=>d.at>=range[0]&&d.at<range[1]).map(d=>h('button',{type:'button',key:d.key,className:'hm-day',title:d.key+' : '+money(d.cost)+' · '+compact(d.tokens)+' tokens','aria-pressed':address.day===d.key,'aria-label':d.key+' : '+money(d.cost)+' · '+compact(d.tokens)+' tokens',onClick:()=>navigate({day:address.day===d.key?null:d.key}),style:{'--hm-intensity':d.cost!=null&&now.cost?Math.max(.15,Math.min(1,d.cost/now.cost*5)):.05}},h('span',null,d.key.slice(5)),h('small',null,money(d.cost)))));
      else {const peak=Math.max(1,...analysis.hours.map(x=>x.cost||0));detail=h('div',{className:'hm-hours'},...analysis.hours.map(x=>h('div',{key:x.hour,tabIndex:0,title:x.hour+' h : '+money(x.cost)+' · '+compact(x.tokens)+' tokens'},h('span',{style:{height:(100*(x.cost||0)/peak)+'%'}}),h('small',null,x.hour%3===0?x.hour+' h':''))));}
      content=!insights?.facts ? h('p',{role:errors.insights?'alert':'status'},errors.insights?'Analyses indisponibles : '+errors.insights:insights?'Les données de coût s’afficheront au prochain redémarrage de Hermes.':'Chargement des données de coût…') : h('div',null,costFigures,h('div',{className:'hm-subviews',role:'group','aria-label':'Métrique'},...metrics.map(([id,label])=>h('button',{type:'button',key:id,'aria-pressed':address.metric===id,onClick:()=>navigate({metric:id})},label))),chart,controls,detail);
    } else if (address.tab==='fluidite') {
      answer=missed?plural(missed,'objectif','objectifs')+' à améliorer.':'Aucun objectif mesuré n’est manqué.';
      const blocked=blockedTime(address.project?null:activity,flow,range,address.project?null:data?.waiting?.recorded_since);
      const sub=stats(scope.filter(u=>u.kind==='subagent'),...range), approvals=activity?.approvals||{}, manual=(approvals.rows||[]).filter(r=>r[2]!=='deny'&&r[2]!=='denied').reduce((n,r)=>n+r[3],0), hours=scope.reduce((n,u)=>n+(u.active_s||0),0)/3600;
      if(vue==='objectifs') content=h('div',null,h(Goals,{flow,previous,goals,recordedSince:data?.waiting?.recorded_since,range}),h(Cards,{items:[['Bloqué sans autre travail',sec(blocked.blocked),null],['Pic de sous-agents',number(sub.peak,0),null],['Interventions / heure',hours&&!address.project?number(((blocked.count||0)+manual)/hours):'non mesuré',null],['Validations manuelles',approvals.since==null||address.project?'non mesuré':number(manual,0),null],['Tickets livrés sans toi',address.project?'non mesuré':pct(data?.overview?.sans_toi?.pct),null],['Délai médian de réponse',sec(flow.values[2]),null],['Cartes bloquées par l’environnement',number(scope.filter(u=>u.kind==='kanban'&&u.outcome==='environnement').length,0),null],['Attentes ouvertes',address.project?'non mesuré':number(data?.waiting?.open?.length,0),null]]}));
      else if(vue==='parallele') content=h(WorkCharts,{units:scope,range,flow,only:'parallele',onSelect:selectRange});
      else content=h('div',null,h('h3',null,'Règles d’autorisation à envisager'),(rules=>rules.length?h(Table,{head:['Règle','Choix','Fois','Dernière'],rows:rules.map(r=>[r[1]||r[0]||'non mesuré',r[2],number(r[3],0),date(r[4])])}):h('p',{className:'hm-muted'},approvals.since==null?'Aucune validation enregistrée pour l’instant.':'Aucune règle répétée sur cette période.'))((approvals.rows||[]).filter(r=>r[3]>=2&&r[2]!=='deny'&&r[2]!=='denied').sort((x,y)=>y[3]-x[3])));
    } else {
      answer=number(filtered.length,0)+' unités · '+money(cost)+' équivalent API au total · '+money(filtered.length&&cost!=null?cost/filtered.length:null)+' en moyenne.';
      const select=(key,label,values)=>h('label',{key},label,h('select',{value:address[key]||'',onChange:e=>navigate({[key]:e.target.value||null})},h('option',{value:''},'Tous'),...values.filter(Boolean).map(v=>h('option',{key:v,value:v},key==='kind'?kinds[v]||v:key==='level'?fmtLevel(v):key==='issue'?outcomes[v]||v:v))));
      const filters=h('div',{className:'hm-task-filters'},select('kind','Type',Object.keys(kinds)),select('level','Niveau',levelNames),select('model','Modèle',[...new Set([...scope.map(u=>u.model),address.model].filter(Boolean))].sort()),select('issue','Issue',Object.keys(outcomes)),h('label',null,'Recherche',h('input',{type:'search',value:address.q,onChange:e=>navigate({q:e.target.value})})),h('label',null,'Tri',h('select',{value:address.sort,onChange:e=>navigate({sort:e.target.value})},h('option',{value:'cout'},'Coût'),h('option',{value:'duree'},'Durée'),h('option',{value:'date'},'Date'))));
      if(vue==='liste') content=h('div',null,filters,filtered.length?h(Table,{head:['Tâche','Type','Niveau','Modèle','Outils','Appels','Durée','Tokens','Équivalent API','Issue'],rows:sorted.map(u=>[u.kind==='kanban'?cardLink(u):h('span',null,shortTitle(u),sessionButton(u)),kinds[u.kind]||'non mesuré',fmtLevel(u.level),u.model||'non mesuré',number(u.tool_calls,0),number(u.api_calls,0),sec(u.active_s),compact(u.tokens),money(u.api_cost_usd),outcomes[u.outcome]||'non mesuré'])}):h('p',null,'Aucune unité pour ces filtres.'));
      else if(vue==='livrees') content=h(ResultsView,{activity,range,project:address.project});
      else if(vue==='sousagents') content=h(Insights,{data:{...insights,tasks:(insights?.tasks||[]).filter(t=>t.started_at>=range[0]&&t.started_at<range[1])},filter:address});
      else if(vue==='profil') {const profiles=[...new Set(filtered.map(u=>u.profile||'non mesuré'))];content=h(Table,{head:['Profil','Unités','Tokens','Équivalent API','Durée médiane'],rows:profiles.map(p=>{const list=filtered.filter(u=>(u.profile||'non mesuré')===p);return [p,number(list.length,0),compact(total(list,'tokens')),money(total(list,'api_cost_usd')),sec(median(list.map(u=>u.active_s)))];})});}
      else content=h(WorkCharts,{units:filtered,range,flow:stats(filtered,...range),only:({chronologie:'gantt',duree:'duree',lancees:'lancees'})[vue],onSelect:selectRange});
    }
    const needs=({modeles:vue==='cartes'?['routing']:['activity'],pistes:['insights'],routage:['routing'],cout:['insights'],fluidite:['activity','summary'],taches:vue==='sousagents'?['insights','activity']:['activity']})[address.tab];
    const waiting=needs.filter(pending);
    if(address.tab!=='routage'&&errors[needs[0]]) {answer='';content=null;}
    else if(waiting.length) {
      answer='';
      content=h('p',{role:'status',className:'hm-pending'},waiting.some(name=>sources[name]?.failure)?'Aucun chiffre pour cette période pour l’instant.':('Calcul en cours sur '+(address.days===1?'24 heures':address.days+' jours')+'.'+(address.days>=30?' Cela peut prendre quelques minutes.':'')+' Les chiffres s’affichent dès qu’il est terminé.'));
    }
    const panelControls=address.tab!=='cout'||waiting.length||errors[needs[0]]?controls:null;
    function tabKey(e,index) {
      let next;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;
      e.preventDefault();changeTab(tabs[next][0]);document.getElementById('hm-tab-'+tabs[next][0])?.focus();
    }
    return h('main',{className:'hm-root',onMouseMove:showTip,onMouseLeave:hideTip,onFocus:showTip,onBlur:hideTip},h('div',{role:'tooltip',className:'hm-tooltip',ref:tipRef,hidden:true}),h('div',{className:'hm-layout'},
      h('details',{className:'hm-mobile-project'},h('summary',null,'Projet : '+(address.project||'Tous les projets')),h(Rack,{data,pending:pending('summary'),selected:address.project,navigate,mobile:true})),
      h('div',{className:'hm-desktop-project'},h(Rack,{data,pending:pending('summary'),selected:address.project,navigate})),
      h('div',{className:'hm-wrap'},h('header',{className:'hm-header'},h('h1',null,'Consommation',h('span',{className:'hm-version','data-hm-version':VERSION},'v'+VERSION)),
        h('div',{className:'hm-period','aria-label':'Période'},...[1,7,30,90].map(n=>h('button',{key:n,type:'button','aria-pressed':address.days===n,onClick:()=>navigate({days:n})},n===1?'24 h':n+' j'))),
        h('button',{type:'button',onClick:()=>setRetry(n=>n+1)},'Actualiser'),h('span',{className:'hm-updated'},pending('summary')?'Calcul en cours':'Mis à jour à '+date(data?.generated_at,{hour:'2-digit',minute:'2-digit'}))),
        h('nav',{className:'hm-tabs',role:'tablist','aria-label':'Vues'},...tabs.map(([id,label],i)=>h('button',{key:id,type:'button',role:'tab',id:'hm-tab-'+id,'aria-selected':address.tab===id,'aria-controls':'hm-panel',tabIndex:address.tab===id?0:-1,onKeyDown:e=>tabKey(e,i),onClick:()=>changeTab(id)},label,id==='pistes'&&(insights?.pistes||[]).length>0?' '+insights.pistes.length:'',id==='fluidite'&&missed?' '+missed:''))),
        busy&&!pending('summary')&&h('p',{role:'status'},'Chargement des chiffres…'),errors.summary&&h('p',{role:'alert'},'Résumé : '+errors.summary+' ',h('button',{type:'button',onClick:()=>setRetry(n=>n+1)},'Réessayer')),failures.length>0&&h('p',{role:'alert'},failures.join(' · ')),
        (address.range||address.day)&&h('div',{className:'hm-zoom'},h('button',{type:'button',onClick:()=>navigate({range:null,day:null})},'Plage : '+(address.day||date(range[0])+' – '+date(range[1]))+' ×'),address.range&&h('button',{type:'button',disabled:!zoomHistory.length,onClick:()=>moveZoom(true)},'← Précédent'),address.range&&h('button',{type:'button',disabled:!zoomForward.length,onClick:()=>moveZoom(false)},'Suivant →')),
        h('section',{id:'hm-panel',role:'tabpanel','aria-labelledby':'hm-tab-'+address.tab,className:'hm-panel'},h('h2',null,question[address.tab]),answer&&h('p',{className:'hm-answer'},answer),panelControls,
          errors.activity&&needs.includes('activity')&&h('p',{role:'alert'},'Activité : '+errors.activity),errors.insights&&needs.includes('insights')&&h('p',{role:'alert'},'Analyses : '+errors.insights),errors.routing&&address.tab!=='routage'&&needs.includes('routing')&&h('p',{role:'alert'},'Routage : '+errors.routing),content,
          h('details',{className:'hm-how'},h('summary',null,'Comment c’est calculé'),h('p',null,({modeles:'La réussite au premier passage compte les cartes réussies parmi les cartes jugées. Les blocages d’environnement ne sont pas des échecs du modèle.',pistes:'Les pistes utilisent les données disponibles ; le bouton compte les unités correspondant à leurs filtres.',routage:'L’économie compare le modèle du profil au modèle choisi. Le coût des rattrapages est déduit du résultat net.',cout:'Les coûts sont des équivalents API estimés ; les abonnements ne sont pas facturés au token. Le cache comprend les lectures et écritures enregistrées.',fluidite:'Le parallélisme mesure les agents actifs en même temps. Le temps bloqué exclut les périodes où un autre agent travaille.',taches:'Les unités sont les travaux enregistrés sur la plage et les filtres choisis. Seuls les résultats réussis ou ratés par le modèle sont jugés.'})[address.tab]))))));
  }
  window.__HERMES_PLUGINS__.register('hermes-metrics',Page);
})();
