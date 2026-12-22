(function () {
  'use strict';
  const SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK) return;
  const h = SDK.React.createElement;
  const {useState, useEffect, useRef} = SDK.hooks;
  const API = '/api/plugins/hermes-metrics/';
  const VERSION = '0.9.0';
  // A task with no recorded end stopped after its active time; only a task still running reaches the window end.
  const unitEnd=(u,b)=>u.ended_at!=null?u.ended_at:(u.running?b:u.started_at+(u.active_s||0));
  const desktop = false;
  const host = null;
  const pluginContext = null;
  const tabs = [['costs','Costs'],['models','Models'],['leads','Savings'],['tasks','Tasks']];
  const metrics = [['cost','Cost'],['tokens','Tokens']];
  const kinds = {card:'Card',subagent:'Sub-agent',chat:'Chat request'};
  const billings = {included:'Included',billed:'Billed',unknown:'Unknown'};
  // Dates, days and buckets follow the timezone sent by the server; the browser's one until then.
  let zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const formats = new Map(), walls = new Map(), times = new Map();
  const setZone = next => {if(!next||next===zone)return;try{new Intl.DateTimeFormat('en-US',{timeZone:next});}catch(_){return;}zone=next;formats.clear();walls.clear();times.clear();};
  const format = (kind, opts) => {const key=kind+JSON.stringify(opts);let f=formats.get(key);if(!f){f=kind==='n'?new Intl.NumberFormat('en-US',opts):new Intl.DateTimeFormat('en-US',Object.assign({timeZone:zone},opts));formats.set(key,f);}return f;};
  // The local clock reading of an instant, written as if it were UTC.
  const wall = t => {const s=Math.floor(t);let w=walls.get(s);if(w===undefined){const p={};for(const x of format('d',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(s*1000)))p[x.type]=Number(x.value);w=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)/1000;walls.set(s,w);}return w;};
  const dayKey = t => new Date(wall(t)*1000).toISOString().slice(0,10);
  // The instant a local hour of a local day begins. A repeated hour takes its first occurrence, a skipped one the instant after the gap.
  const localTime = (day, hour=0) => {const key=day+' '+hour;let t=times.get(key);if(t===undefined){const target=Date.parse(day+'T00:00:00Z')/1000+hour*3600,tries=[-86400,86400].map(d=>target-(wall(target+d)-(target+d))),exact=tries.filter(x=>wall(x)===target);t=exact.length?Math.min(...exact):Math.max(...tries);times.set(key,t);}return t;};
  const bucketStart = (t, step) => {if(step>=86400)return localTime(dayKey(t));const offset=wall(t)-Math.floor(t);return Math.floor((t+offset)/step)*step-offset;};
  const number = (v, digits=1) => v == null || !Number.isFinite(Number(v)) ? 'not measured' : format('n',{maximumFractionDigits:digits}).format(v);
  const compact = v => v == null ? 'not measured' : Math.abs(v)>=1e9 ? number(v/1e9)+'B' : Math.abs(v)>=1e6 ? number(v/1e6)+'M' : Math.abs(v)>=1e3 ? number(v/1e3)+'K' : number(v);
  const money = v => v == null ? 'not measured' : '$'+format('n',Math.abs(v)>=100?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
  const plural = (n,one,many) => number(n,0)+' '+(n===1?one:many);
  // Six theme colours: beyond six series, the smallest are grouped so no colour names two models.
  const topSeries = (names,points) => {if(names.length<=6)return {names,points};const sums=names.map((_,i)=>points.reduce((n,[,v])=>n+(v[i]||0),0)),order=names.map((_,i)=>i).sort((a,b)=>sums[b]-sums[a]),kept=order.slice(0,5),rest=order.slice(5);return {names:[...kept.map(i=>names[i]),'Other ('+rest.length+')'],points:points.map(([t,v])=>[t,[...kept.map(i=>v[i]),rest.some(i=>v[i]!=null)?rest.reduce((n,i)=>n+(v[i]||0),0):null]])};};
  const pct = v => v == null ? 'not measured' : number(v)+'%';
  const date = (v, opts) => {if(v==null)return 'not measured';const year=format('d',{year:'numeric'});return format('d',Object.assign({hourCycle:'h23'},opts||Object.assign({day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'},year.format(new Date(v*1000))!==year.format(new Date())?{year:'numeric'}:{}))).format(new Date(v*1000));};
  const duration = v => v == null ? 'not measured' : v < 60 ? number(v)+' min' : number(v/60)+' h';
  const delta = (value,previous) => {if(value==null||previous==null||previous===0)return null;const p=(value-previous)/Math.abs(previous)*100;return Math.abs(p)<0.5?'= stable':(p>0?'▲ +':'▼ −')+number(Math.abs(p),0)+'%';};
  // Web fetchJSON throws an error with status 404 and the server's sentence; desktop ctx.rest may only keep a "404: <body>" message.
  const isMissing = e => e?.status===404 || /^(?:Error invoking remote method '[^']*': Error: )?404\b/.test(String(e?.message));
  function readAddress() {
    const query = desktop && location.hash.startsWith('#/usage')
      ? location.hash.split('?')[1] || '' : location.search;
    const p = new URLSearchParams(query), tab = p.get('tab'), days = Number(p.get('days'));
    const from = Number(p.get('from')), to = Number(p.get('to'));
    return {
      tab: tabs.some(t => t[0] === tab) ? tab : 'costs',
      view: p.get('view') || null, days: [1,7,30,90].includes(days) ? days : 7,
      project: p.get('project') || null, model: p.get('model') || null,
      level: p.get('level') || null, type: p.get('type') || null,
      day: /^\d{4}-\d{2}-\d{2}$/.test(p.get('day') || '') && Number.isFinite(Date.parse(p.get('day'))) ? p.get('day') : null,
      metric: p.get('metric') === 'tokens' ? 'tokens' : 'cost',
      sort: p.get('sort') || 'cost', q: p.get('q') || '',
      range: p.has('from') && p.has('to') && Number.isFinite(from) && Number.isFinite(to) && from < to ? [from,to] : null
    };
  }
  function writeAddress(state, zoomHistory) {
    const p = new URLSearchParams();
    for (const key of ['tab','view','days','project','model','level','type','day','metric','sort','q']) {
      if (state[key]) p.set(key,state[key]);
    }
    if (state.range) { p.set('from',state.range[0]); p.set('to',state.range[1]); }
    if (desktop) {
      if (!location.hash.startsWith('#/usage')) return;
      history.pushState({hmZoom:zoomHistory},'',location.pathname+location.search+'#/usage?'+p);
    } else {
      const u = new URL(location.href); u.search = p.toString();
      history.pushState({hmZoom:zoomHistory},'',u);
    }
  }
  function cardLink(u) {
    if (!u.board || !u.card_id) return u.title || 'not measured';
    return h('a',{href:desktop?'#/kanban':'/kanban',onClick:()=>{try {localStorage.setItem('hermes.kanban.selectedBoard',u.board);} catch (_) {} if (!desktop) {const deadline=Date.now()+15000;setTimeout(function tick(){const node=document.querySelector('[data-task-id="'+CSS.escape(u.card_id)+'"]');if(node && location.pathname.startsWith('/kanban')){node.scrollIntoView({block:'center'});node.click();}else if(Date.now()<deadline)setTimeout(tick,300);},0);}}},u.title || 'not measured');
  }
  // Desktop only: the session behind a task, the only way in for a sub-agent or a chat request.
  function sessionButton(u) {
    if (!desktop || !u.session_id || typeof host?.openSession !== 'function') return null;
    return h('button',{type:'button',className:'hm-session',onClick:async e=>{const button=e.currentTarget;try{await host.openSession(u.session_id);}catch(_){button.textContent='Could not open the session';}}},'Open session');
  }
  function Table({head,rows,rowTips=[]}) {
    const [expanded,setExpanded]=useState(false);
    return h('div',null,h('table',{className:'hm-table'},h('thead',null,h('tr',null,...head.map(x=>h('th',{key:x,scope:'col'},x)))),h('tbody',null,...(expanded?rows:rows.slice(0,10)).map((r,i)=>h('tr',{key:i,'data-tip':rowTips[i]||undefined},...r.map((v,j)=>h('td',{key:j,'data-label':head[j]},v)))))),!expanded&&rows.length>10&&h('button',{type:'button',className:'hm-expand',onClick:()=>setExpanded(true)},'Show '+(rows.length-10)+' more'));
  }
  const useMemo = SDK.React.useMemo;
  const unpack = (cols, rows) => (rows || []).map(row=>Object.fromEntries((cols || []).map((c,i)=>[c,row[i]])));
  const median = a => {const s=a.filter(x=>x!=null && Number.isFinite(x)).sort((x,y)=>x-y), n=s.length;return n ? (s[(n-1)>>1]+s[n>>1])/2 : null;};
  const sec = x => x==null?'not measured':x<60?number(x)+' s':duration(x/60);
  const levelNames=['simple','medium','hard'];
  const fmtLevel = l => ({simple:'Simple',medium:'Medium',hard:'Hard'})[l]||'not measured';
  function Legend({models=levelNames,hidden=[],toggle}) {return h('div',{className:'hm-legend '+(models===levelNames?'hm-level-legend':'hm-model-legend')},...models.map((m,i)=>h(toggle?'button':'span',toggle?{key:m,type:'button','aria-pressed':!hidden.includes(m),onClick:()=>toggle(m)}:{key:m},h('i',{className:'hm-series hm-series-'+(i%6)}),m)));}
  const plotX=(t,a,b)=>1000*Math.max(0,Math.min(1,(t-a)/Math.max(1,b-a)));
  const slot=(t,step,a,b)=>{const left=plotX(Math.max(a,t),a,b),right=plotX(Math.min(b,t+step),a,b),w=Math.max(0,right-left),width=Math.min(w,Math.max(.5,w*.84));return {x:left+(w-width)/2,width};};
  const shortTitle=u=>(u.title||'Task').replace(/^Subagent:\s*/i,'').replace(/\s+#\d+$/, '');
  function tickLabel(t,step) {return date(t,step<86400?{hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short'});}
  function Plot({range,step,yticks,children,chartProps={},bucketTicks,onSelect,onHover,onHoverEnd,under}) {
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
        h('svg',Object.assign({className:'hm-svg',preserveAspectRatio:'none',viewBox:'0 0 1000 200',role:'img'},chartProps,handlers),children,selection&&h('rect',{x:Math.min(...selection)*1000,y:0,width:Math.abs(selection[1]-selection[0])*1000,height:200,className:'hm-selection'}))),
        h('div',{className:'hm-x-axis'+(byBar?' hm-x-axis-bars':'')},...ticks.map((t,i)=>h('span',{key:i,className:(i%thin?'hm-tick-extra ':'')+(i%Math.max(1,Math.ceil(ticks.length/3))?'hm-tick-mobile-extra':''),style:{left:(100*(tickAt(t)-a)/Math.max(1,b-a))+'%'}},tickLabel(t,step))))));
  }
  function bands(range,step,entries,geometry) {const [a,b]=range;return entries.map(([t,text],i)=>{const left=Math.max(a,t),right=Math.min(b,t+step);if(right<=left)return null;const g=geometry?geometry(t,step,a,b):{x:plotX(left,a,b),width:plotX(right,a,b)-plotX(left,a,b)};return h('rect',{key:'hover'+i,x:g.x,y:0,width:g.width,height:200,className:'hm-hover-band',tabIndex:0,'data-tip':text,'aria-label':text},h('title',null,text));});}
  function ActivityCurve({calls,windowRange,onSelect}) {
    const [hidden,setHidden]=useState([]),[a,b]=windowRange,step=3600,allModels=calls.models||[],bin=new Map();
    for(const [t,values] of calls.points||[]){if(t<a-step||t>=b)continue;const key=bucketStart(t,step);if(!bin.has(key))bin.set(key,allModels.map(()=>null));values.forEach((v,i)=>{if(v!=null)bin.get(key)[i]=(bin.get(key)[i]??0)+v;});}
    const {names:models,points}=topSeries(allModels,[...bin].filter(([t])=>t<b&&t+step>a).sort((x,y)=>x[0]-y[0])),max=Math.max(1,...points.map(([,v])=>v.reduce((n,x,i)=>n+(hidden.includes(models[i])||x==null?0:x),0)));
    return h('section',{className:'hm-section hm-box'},h('h3',null,'Usage curve'),h('p',{className:'hm-muted'},'Drag across the chart to zoom into a period.'),h(Plot,{range:windowRange,step,yticks:[0,1,2,3].map(i=>({pos:i/3,label:compact(max*i/3)})),onSelect,chartProps:{id:'chart','aria-label':'Usage curve by model'}},...points.flatMap(([t,values],i)=>{let bottom=200;const {x:left,width}=slot(t,step,a,b);return values.map((v,j)=>{if(hidden.includes(models[j])||v==null)return null;const height=200*v/max;bottom-=height;return h('rect',{key:i+'-'+j,x:left,y:bottom,width,height,className:'hm-model-bar hm-model-bar-'+j+' hm-model-fill-'+(j%6)});});}),...bands(windowRange,step,points.map(([t,v])=>[t,[date(t),...models.map((m,i)=>({m,value:v[i]})).sort((x,y)=>(y.value??-Infinity)-(x.value??-Infinity)).map(o=>o.m+': '+compact(o.value))].join('\n')]),slot)),h(Legend,{models,hidden,toggle:m=>setHidden(hidden.includes(m)?hidden.filter(x=>x!==m):[...hidden,m])}));
  }
  function DotsChart({units,range,step,onSelect}) {
    const [a,b]=range, base=useRef(null), over=useRef(null), probe=useRef(null), tip=useRef(null), grid=useRef(null), frame=useRef(0), pointer=useRef(null), [merged,setMerged]=useState(0);
    const model=useMemo(()=>{
      let dmax=36000,cmax=0.000001;for(const u of units){dmax=Math.max(dmax,u.active_s||10);cmax=Math.max(cmax,u.cost_usd||0);}
      const top=(key,label)=>units.filter(u=>u[key]!=null).sort((x,y)=>y[key]-x[key]).slice(0,10).map((u,i)=>[u,label+' #'+(i+1)]);
      const tags=new Map();for(const [u,t] of [...top('cost_usd','most expensive'),...top('active_s','longest')])tags.set(u,[...(tags.get(u)||[]),t]);
      const pts=units.map(u=>({u,fx:plotX(u.started_at,a,b)/1000,fy:Math.log(Math.max(10,u.active_s||10)/10)/Math.log(dmax/10),r:2+7*Math.sqrt(Math.max(0,u.cost_usd||0)/cmax),level:Math.max(0,levelNames.indexOf(u.level)),tags:tags.get(u),others:[]}));
      return {pts,dmax};
    },[units,a,b]);
    const draw=()=>{
      const c=base.current,o=over.current;if(!c||!o||!probe.current)return;
      const W=c.clientWidth,H=c.clientHeight,dpr=window.devicePixelRatio||1;if(!W||!H)return;
      for(const el of [c,o]){el.width=Math.round(W*dpr);el.height=Math.round(H*dpr);}
      const colors=[...probe.current.children].map(el=>getComputedStyle(el).fill),ring=colors.pop();
      let shown=model.pts.filter(p=>!p.tags),marked=model.pts.filter(p=>p.tags);
      if(model.pts.length>2000){const cells=new Map();for(const p of shown){const k=Math.round(p.fx*W/3)*100000+Math.round((1-p.fy)*H/3),q=cells.get(k);if(!q)cells.set(k,{...p,others:[]});else if((p.u.cost_usd||0)>(q.u.cost_usd||0)){cells.set(k,{...p,others:[...q.others,q.u]});}else q.others.push(p.u);}shown=[...cells.values()];}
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
      add(shortTitle(u),'hm-tip-head');add((u.model||'model not measured')+' · '+sec(u.active_s)+' · '+money(u.cost_usd),'hm-tip-line');add(date(u.started_at)+' · '+(u.level||'level not measured'),'hm-tip-line');
      if(best.tags)add(best.tags.join(' · '),'hm-tip-line hm-tip-mark');
      if(best.others.length){best.others.slice().sort((x,y)=>(y.cost_usd||0)-(x.cost_usd||0)).slice(0,3).forEach(v=>add(money(v.cost_usd)+' · '+sec(v.active_s)+' · '+shortTitle(v),'hm-tip-line'));add('+'+number(best.others.length,0)+' more at the same spot','hm-tip-more');}
      t.hidden=false;const tb=t.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight;let x=e.x+14,y=e.y+14;if(x+tb.width>width-8)x=e.x-tb.width-14;if(y+tb.height>height-8)y=e.y-tb.height-14;t.style.left=Math.max(8,Math.min(width-tb.width-8,x))+'px';t.style.top=Math.max(8,Math.min(height-tb.height-8,y))+'px';
    };
    const onHover=e=>{pointer.current={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};if(!frame.current)frame.current=requestAnimationFrame(pick);};
    useEffect(()=>{draw();const c=base.current;if(!c||typeof ResizeObserver==='undefined')return;const ro=new ResizeObserver(()=>{hide();draw();});ro.observe(c);return ()=>ro.disconnect();},[model]);
    useEffect(()=>{const close=e=>{if(!e.target.closest?.('.hm-dots'))hide();};window.addEventListener('scroll',hide,true);document.addEventListener('pointerdown',close);return ()=>{window.removeEventListener('scroll',hide,true);document.removeEventListener('pointerdown',close);if(frame.current)cancelAnimationFrame(frame.current);};},[]);
    const yticks=[10,60,600,3600,36000].map(v=>({pos:Math.log(v/10)/Math.log(model.dmax/10),label:sec(v)}));
    return h('div',{className:'hm-dots'},
      merged>0&&h('p',{className:'hm-muted'},merged===1?'1 task is hidden behind a more expensive dot. Hover the dot to see it.':number(merged,0)+' tasks are hidden behind more expensive dots. Hover a dot to see them.'),
      h(Plot,{range,step,yticks,onSelect,onHover,onHoverEnd:hide,under:[h('canvas',{key:'base',ref:base,className:'hm-dots-canvas',role:'img','aria-label':'Duration and cost of '+number(units.length,0)+' tasks'}),h('canvas',{key:'over',ref:over,className:'hm-dots-canvas','aria-hidden':true})],chartProps:{'aria-label':'Duration and cost of tasks'}}),
      h('div',{role:'tooltip',className:'hm-tooltip',ref:tip,hidden:true}),
      h('svg',{ref:probe,className:'hm-dots-probe','aria-hidden':true},...[0,1,2].map(i=>h('circle',{key:i,className:'hm-fill-'+i})),h('circle',{className:'hm-dots-ring'})));
  }
  function WorkCharts({units,range,only,onSelect}) {
    const [showAll,setShowAll]=useState(false), [search,setSearch]=useState(''), [order,setOrder]=useState('recent'), [a,b]=range, step=b-a<=3*86400?3600:86400;
    const sorted=useMemo(()=>units.filter(u=>(u.title||'').toLocaleLowerCase('en').includes(search.toLocaleLowerCase('en'))).sort((x,y)=>order==='long'?((y.active_s??-1)-(x.active_s??-1)||y.started_at-x.started_at):y.started_at-x.started_at),[units,search,order]);
    const visible=showAll?sorted:sorted.slice(0,60);
    const buckets=useMemo(()=>{const m=new Map();for(const u of units){const t=bucketStart(u.started_at,step);if(!m.has(t))m.set(t,{count:[0,0,0],durations:[]});const v=m.get(t),idx=levelNames.indexOf(u.level);if(idx>=0)v.count[idx]++;if(u.active_s!=null)v.durations.push(u.active_s);}return [...m].sort((x,y)=>x[0]-y[0]);},[units,step,zone]);
    const maxCount=Math.max(1,...buckets.map(([,v])=>v.count.reduce((x,y)=>x+y,0)));
    const gs=visible.length?Math.min(...visible.map(u=>u.started_at)):a, ge=visible.length?Math.max(...visible.map(u=>unitEnd(u,b))):b, pad=Math.max(60,(ge-gs)*.03), ga=gs-pad, gb=Math.max(gs+1,ge)+pad;
    const countTicks=max=>[0,1,2,3].map(i=>({pos:i/3,label:number(max*i/3,max<10?1:0)}));
    return h('div',null,
      only==='timeline'&&h('section',{className:'hm-box hm-section'},h('h3',null,'Task timeline'),h('div',{className:'hm-gantt-controls'},h('label',null,'Search tasks',h('input',{type:'search',value:search,onChange:e=>{setSearch(e.target.value);setShowAll(false);}})),h('label',{htmlFor:'hm-gantt-sort'},'Sort'),h('select',{id:'hm-gantt-sort',value:order,onChange:e=>setOrder(e.target.value)},h('option',{value:'recent'},'Newest'),h('option',{value:'long'},'Longest'))),h('p',{className:'hm-muted'},(showAll||sorted.length<=60?plural(visible.length,'task','tasks'):number(visible.length,0)+(order==='long'?' longest tasks':' most recent tasks'))+', from '+date(gs)+' to '+date(ge)),h(Legend),h('div',{className:'hm-gantt-axis'},h('span',null,date(ga)),h('span',null,date((ga+gb)/2)),h('span',null,date(gb))),...['chat','subagent','card'].map(kind=>h('details',{key:kind,open:true},h('summary',null,({chat:'Chat requests',subagent:'Sub-agents',card:'Cards'})[kind]),...visible.filter(u=>u.kind===kind).map((u,i)=>h('div',{className:'hm-gantt-row',key:i,'data-active-s':u.active_s??'', 'data-tip':(u.title||'Task')+' · '+(u.level||'level not measured')+' · '+date(u.started_at)+' to '+date(unitEnd(u,b))},h('span',null,(u.title||'Untitled task').replace(/^(?:(?:Subagent|CONTEXT):\s*)+/i,'')),h('div',{className:'hm-gantt-track'},h('div',{className:'hm-gantt-bar hm-level-'+(levelNames.includes(u.level)?u.level:'simple'),style:{left:(100*(u.started_at-ga)/(gb-ga))+'%',width:(100*(unitEnd(u,b)-u.started_at)/(gb-ga))+'%'}})))))),!showAll&&sorted.length>60&&h('button',{type:'button',onClick:()=>setShowAll(true)},'Show all ('+number(sorted.length,0)+')')),
      only==='started'&&h('section',{className:'hm-box hm-section'},h('h3',null,'Started tasks'),h(Legend),h(Plot,{range,step,yticks:countTicks(maxCount),bucketTicks:buckets.map(([t])=>t),onSelect,chartProps:{'aria-label':'Started tasks by level'}},...buckets.flatMap(([t,v],i)=>{let bottom=200;return v.count.map((n,j)=>{const ht=200*n/maxCount;bottom-=ht;return h('rect',{key:i+'-'+j,x:slot(t,step,a,b).x,y:bottom,width:slot(t,step,a,b).width,height:ht,className:'hm-fill-'+j},h('title',null,tickLabel(t,step)+': '+plural(n,levelNames[j]+' task',levelNames[j]+' tasks')+' · median active time '+sec(median(v.durations))));});}),...bands(range,step,buckets.map(([t,v])=>[t,[tickLabel(t,step)+' · total: '+plural(v.count.reduce((x,y)=>x+y,0),'task','tasks'),...v.count.map((n,i)=>({n,label:levelNames[i]})).sort((x,y)=>y.n-x.n).map(o=>o.label+': '+o.n)].join('\n')]),slot))),
      only==='duration'&&h('section',{className:'hm-box hm-section'},h('h3',null,'Duration and cost'),h('p',{className:'hm-muted'},'Active time on a log scale · dot size: API-equivalent cost · circled: the 10 most expensive and the 10 longest'),h(Legend),h(DotsChart,{units,range,step,onSelect})));
  }
  function Figures({items}) {return h('div',{className:'hm-figures'},...items.map(([label,value,sub])=>h('div',{className:'hm-figure hm-static',key:label},h('span',null,label),h('strong',null,value),sub&&h('small',null,sub))));}
  const addCost=(a,b)=>b==null?a:(a??0)+b;
  function analyse(facts, window, filter) {
    facts=facts||{rows:[],models:[],projects:[]}; filter=filter||{};
    const rows=(facts.rows||[]).map(r=>({day:r[0],key:dayKey(r[0]),hour:r[1],at:localTime(dayKey(r[0]),r[1]),model:facts.models[r[2]],project:facts.projects[r[3]],input:r[4],output:r[5],read:r[6],write:r[7],cost:r[8],writeCost:r[9],sessions:r[10]}));
    const matches=(r,skip)=>((skip==='model'||!filter.model||r.model===filter.model)&&(skip==='project'||!filter.project||r.project===filter.project)&&(skip==='day'||!filter.day||r.key===filter.day));
    const inWindow=r=>r.at<window[1]&&r.at+3600>window[0]&&(!filter.day||r.key===filter.day);
    const tokens=r=>r.input+r.output+r.read+r.write;
    const group=(skip,key)=>{const map=new Map();for(const r of rows.filter(r=>matches(r,skip)&&inWindow(r))){const k=r[key];if(!map.has(k))map.set(k,{name:k,input:0,output:0,read:0,write:0,cost:null,writeCost:null,sessions:0,series:new Map()});const x=map.get(k);for(const field of ['input','output','read','write','sessions'])x[field]+=r[field];x.cost=addCost(x.cost,r.cost);x.writeCost=addCost(x.writeCost,r.writeCost);const t=window[1]-window[0]<=3*86400||filter.day?r.at:r.day, v=x.series.get(t)||[0,null];v[0]+=tokens(r);v[1]=addCost(v[1],r.cost);x.series.set(t,v);}return [...map.values()].map(x=>{const tokens=x.input+x.output+x.read+x.write,denom=x.input+x.read+x.write;return {...x,tokens,cache_reuse:denom?x.read/denom:null,cache_write_share:x.cost&&x.writeCost!=null?x.writeCost/x.cost:null,cost_per_million:tokens&&x.cost!=null?x.cost/tokens*1e6:null,daily:[...x.series].sort((a,b)=>a[0]-b[0]).map(([t,v])=>[t,...v])};}).sort((a,b)=>(b.cost??-1)-(a.cost??-1));};
    const selected=rows.filter(r=>matches(r)&&inWindow(r)),total={tokens:selected.length?selected.reduce((n,r)=>n+tokens(r),0):null,cost:selected.reduce((n,r)=>addCost(n,r.cost),null)};
    const models=group(null,'model'),projectGroups=group(null,'project'),projectTotal=projectGroups.reduce((n,p)=>addCost(n,p.cost),null),projects=projectGroups.map(p=>({...p,share:projectTotal&&p.cost!=null?p.cost/projectTotal:null}));
    const calRows=rows.filter(r=>matches(r,'day')), cal=new Map();for(const r of calRows){const v=cal.get(r.key)||{tokens:0,cost:null};v.tokens+=tokens(r);v.cost=addCost(v.cost,r.cost);cal.set(r.key,v);}
    const endKey=dayKey(window[1]-1),end=new Date(endKey+'T12:00:00Z');const calendar=Array.from({length:371},(_,i)=>{const d=new Date(end.getTime()-(370-i)*86400000),key=d.toISOString().slice(0,10),value=cal.get(key);return {key,at:localTime(key,12),tokens:value?.tokens||0,cost:value?.cost??null,active:!!value};});
    const hours=Array.from({length:24},(_,hour)=>{const rs=selected.filter(r=>r.hour===hour);return {hour,tokens:rs.reduce((n,r)=>n+tokens(r),0),cost:rs.reduce((n,r)=>addCost(n,r.cost),null)};});
    return {models,projects,projectTotal,calendar,hours,total};
  }
  function SubagentTasks({sessions,filter}) {
    const [showAll,setShowAll]=useState(false);
    const tasks=sessions.filter(t=>t.subagents>0&&(!filter.model||t.model===filter.model)&&(!filter.project||t.project===filter.project)&&(!filter.day||t.started_at!=null&&dayKey(t.started_at)===filter.day));
    const visible=showAll?tasks:tasks.slice(0,20);
    const max=Math.max(0,...tasks.map(t=>t.total_cost_usd||0));
    const title=t=>h('span',null,t.title||'not measured',sessionButton(t));
    return h('div',null,h('section',{id:'hm-subagent-tasks',className:'hm-box hm-section'},h('h3',null,'Cost with sub-agents'),h('p',{className:'hm-muted'},plural(tasks.length,'session','sessions')+' with sub-agents, ranked by total cost (own cost + sub-agents).'),h('p',{className:'hm-muted'},'■ Own cost　▧ Sub-agents'),tasks.length?visible.map((t,i)=>h('div',{className:'hm-task-bar',key:t.session_id||i},h('div',null,title(t),h('small',null,(t.profile||'not measured')+' · '+(t.model||'not measured')+' · '+plural(t.subagents,'sub-agent','sub-agents'))),h('div',{className:'hm-task-track','aria-hidden':true},h('span',{style:{width:(max&&t.own_cost_usd!=null?100*t.own_cost_usd/max:0)+'%'}}),h('span',{className:'hm-task-sub',style:{width:(max&&t.subagents_cost_usd!=null?100*t.subagents_cost_usd/max:0)+'%'}})),h('strong',null,money(t.total_cost_usd)))):h('p',{className:'hm-muted'},'No session with sub-agents matches these filters.'),!showAll&&tasks.length>20&&h('button',{type:'button',className:'hm-expand',onClick:()=>setShowAll(true)},'Show '+plural(tasks.length-20,'more session','more sessions')),h('details',null,h('summary',null,'See exact values'),h(Table,{head:['Session','Profile','Model','Own cost','Sub-agents (number)','Total'],rows:tasks.map(t=>[title(t),t.profile||'not measured',t.model||'not measured',money(t.own_cost_usd),money(t.subagents_cost_usd)+' ('+number(t.subagents,0)+')',money(t.total_cost_usd)])}))));
  }
  function Rack({data,pending,selected,navigate,mobile}) {
    const [query,setQuery]=useState(''),[expanded,setExpanded]=useState(false), input=useRef(null);
    const focusSearch=()=>{if (!input.current || (window.innerWidth<=900)!==!!mobile) return; if (mobile) input.current.closest('.hm-mobile-project').open=true; input.current.focus();input.current.select();};
    useEffect(()=>{if(desktop && typeof pluginContext?.register==='function' && typeof sdk!=='undefined' && sdk.KEYBINDS_AREA){return pluginContext.register({id:'search',area:sdk.KEYBINDS_AREA,order:-1,data:{id:'hermes-metrics.search',category:'view',defaults:['mod+alt+k'],label:'Search a project (Usage)',run:focusSearch}});}const key=e=>{if((e.metaKey||e.ctrlKey)&&e.altKey&&!e.shiftKey&&e.code==='KeyK'&&(window.innerWidth<=900)===!!mobile){e.preventDefault();focusSearch();}};window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);},[]);
    const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('en');
    const all=data?.projects||[], matches=all.filter(p=>norm(p.name).includes(norm(query.trim()))), active=p=>!!(p.tasks||p.tokens||p.cost_usd);
    const groups=[matches.filter(p=>p.hermes_project&&active(p)),matches.filter(p=>!p.hermes_project&&active(p)),matches.filter(p=>!active(p))];
    let used=0;const limit=expanded||query?Infinity:5;
    const strip=p=>{const i=used++;return h('button',{key:p.name,type:'button',className:'hm-strip'+(i>=limit?' hm-mobile-hidden':''),'aria-current':selected===p.name?'page':undefined,onClick:()=>navigate({project:p.name})},h('strong',null,p.name),h('b',null,money(p.cost_usd)),h('small',null,counts(p.levels)));};
    const counts=l=>number(l?.simple||0,0)+' simple · '+number(l?.medium||0,0)+' medium · '+number(l?.hard||0,0)+' hard';
    const mac=typeof navigator!=='undefined'&&/Mac/i.test((navigator.platform||'')+' '+(navigator.userAgent||''));
    return h('nav',{className:'hm-rack','aria-label':'Projects'},h('button',{type:'button',className:'hm-strip hm-rack-home','aria-current':!selected?'page':undefined,onClick:()=>navigate({project:null})},h('strong',null,'Overview'),h('b',null,pending?'Calculating…':money(data?.overview?.cost_usd)),!pending&&data?.levels_total?h('small',null,counts(data.levels_total)):null),h('div',{className:'hm-rack-search'},h('input',{ref:input,type:'search',placeholder:'Project…','aria-label':'Search a project',value:query,onChange:e=>setQuery(e.target.value),onKeyDown:e=>{if(e.key==='Enter'&&matches.length){e.preventDefault();navigate({project:groups.flat()[0].name});}if(e.key==='Escape'){e.preventDefault();if(query)setQuery('');else input.current?.blur();}}}),h('kbd',null,mac?'⌥⌘K':'Ctrl+Alt+K')),pending?h('p',{role:'status'},'Calculating…'):null,!pending&&Array.isArray(data?.projects)&&!matches.length?h('p',null,query?'No project matches.':'No project yet.'):null,h('div',{className:'hm-rack-groups'},...groups[0].map(strip),...groups.slice(1).map((g,i)=>g.length?h('details',{key:i,open:query?true:undefined},h('summary',null,(i?'No activity in this period':'Other folders')+' ('+g.length+')'),...g.map(strip)):null)),!expanded&&matches.length>5&&!query?h('button',{type:'button',className:'hm-rack-more',onClick:()=>setExpanded(true)},'Show all '+number(matches.length,0)+' projects'):null);
  }
  function Page() {
    const [address,setAddress] = useState(readAddress);
    const [summary,setSummary] = useState(null);
    const [insights,setInsights] = useState(null);
    const [errors,setErrors] = useState({});
    const [outdated,setOutdated] = useState(false);
    const [busy,setBusy] = useState(true);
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
      // A server still running the previous version of the plugin: say so and stop asking.
      const stop = () => { live = false; timers.forEach(clearTimeout); setOutdated(true); };
      const load = async (name,setter) => {
        try {
          const result = await SDK.fetchJSON(API+name+'?days='+address.days);
          if (!live) return;
          if (result?.contract !== '1') return stop();
          setter(result);
          setErrors(old => ({...old,[name]:null}));
          if (result.warming) timers.push(setTimeout(() => load(name,setter),5000));
        } catch (e) {
          if (!live) return;
          const message = String(e?.message || 'Could not read the data.');
          if (isMissing(e)) return stop();
          setter(null);
          setErrors(old => ({...old,[name]:message}));
        } finally { if (live && name === 'summary') setBusy(false); }
      };
      load('summary',setSummary); load('insights',setInsights);
      return () => { live = false; timers.forEach(clearTimeout); };
    },[address.days,retry]);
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
    setZone(summary?.timezone || insights?.timezone);
    const sources={summary,insights}, blank={summary:d=>d.overview?.tasks==null,insights:d=>!d.facts?.rows?.length};
    const pending=name=>!errors[name]&&(!sources[name]||(sources[name].warming&&blank[name](sources[name])));
    const failures=[...new Set(Object.values(sources).map(d=>d?.failure).filter(Boolean))];
    const notes=[...new Set(Object.values(sources).flatMap(d=>d?.errors||[]))].filter(e=>!failures.includes(e));
    const units = useMemo(() => unpack(summary?.task_columns,summary?.tasks),[summary]);
    const period = summary?.period || insights?.period || {start:0,end:1};
    const range = address.range ? [Math.max(period.start,address.range[0]),Math.min(period.end,address.range[1])] : [period.start,period.end];
    if (range[0]>=range[1]) { range[0]=period.start; range[1]=period.end; }
    if (address.day) {
      const next=new Date(Date.parse(address.day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
      range[0]=Math.max(range[0],localTime(address.day)); range[1]=Math.min(range[1],localTime(next));
    }
    const scope = units.filter(u => (!address.project || u.project===address.project) && u.started_at>=range[0] && u.started_at<range[1] && (!address.day || dayKey(u.started_at)===address.day));
    const modelMatches = (actual,wanted) => !wanted || actual===wanted || (actual || '').toLowerCase().includes(wanted.toLowerCase());
    const filtered = scope.filter(u => modelMatches(u.model,address.model) && (!address.level || u.level===address.level) && (!address.type || u.kind===address.type) && (!address.q || shortTitle(u).toLocaleLowerCase('en').includes(address.q.toLocaleLowerCase('en'))));
    const sorted = [...filtered].sort((a,b) => address.sort==='date' ? b.started_at-a.started_at : address.sort==='duration' ? (b.active_s??-1)-(a.active_s??-1) : (b.cost_usd??-1)-(a.cost_usd??-1));
    const total = (list,key) => list.some(u=>u[key]!=null) ? list.reduce((n,u)=>n+(u[key]??0),0) : null;
    const cost=total(filtered,'cost_usd');
    const analysis=analyse(insights?.facts,range,address);
    const oldAnalysis=analyse(insights?.facts,[range[0]-(range[1]-range[0]),range[0]],{project:address.project,model:address.model});
    const groupMetrics = a => {
      const input=a.models.reduce((n,m)=>n+m.input,0), read=a.models.reduce((n,m)=>n+m.read,0), write=a.models.reduce((n,m)=>n+m.write,0);
      return {cost:a.total.cost,tokens:a.total.tokens,cpm:a.total.tokens&&a.total.cost!=null?a.total.cost/a.total.tokens*1e6:null,reuse:input+read+write?100*read/(input+read+write):null};
    };
    const now=groupMetrics(analysis), before=groupMetrics(oldAnalysis);
    const subviews = {
      costs:[['models','By model'],['projects','By project'],['calendar','Calendar'],['hours','Hours']],
      tasks:[['list','List'],['subagents','With sub-agents'],['timeline','Timeline'],['duration','Duration and cost'],['started','Started tasks'],['profiles','By profile']]
    };
    const options=subviews[address.tab]||[];
    const view=options.some(v=>v[0]===address.view)?address.view:options[0]?.[0];
    // Task filters are only shown in Tasks: leaving a view drops them, otherwise they would filter silently.
    const changeTab=tab=>navigate({tab,view:null,model:null,level:null,type:null,q:''});
    const taskFilter = f => navigate({tab:'tasks',view:'list',model:f.model||null,project:f.project||null,level:f.level||null,type:f.kind||null,q:'',sort:'cost'});
    const question={costs:'Where does the money go?',models:'Which model does which kind of task?',leads:'What should change first?',tasks:'What did each task cost?'};
    const controls = options.length ? h('div',{className:'hm-subviews',role:'group','aria-label':'Choose a view'},...options.map(([id,label])=>h('button',{key:id,type:'button','aria-pressed':view===id,onClick:()=>navigate({view:id})},label))) : null;
    const leads=insights?.leads||[];
    let answer='', content=null;
    if (address.tab==='models') {
      answer=plural(scope.length,'task','tasks')+' in this selection.';
      const groups=new Map();
      for (const u of scope) {
        const key=u.model+'|'+u.level;
        if(!groups.has(key)) groups.set(key,{model:u.model,level:u.level,units:[]});
        groups.get(key).units.push(u);
      }
      const allCost=total(scope,'cost_usd');
      content=h(Table,{head:['Model','Level','Tasks','API-equivalent cost','Share of spend','Tokens'],rows:[...groups.values()].map(g=>({...g,cost:total(g.units,'cost_usd')})).sort((a,b)=>(b.cost??-1)-(a.cost??-1)).map(g=>{
        const c=g.cost;
        return [h('button',{type:'button',onClick:()=>taskFilter({model:g.model,level:g.level,project:address.project})},g.model||'not measured'),fmtLevel(g.level),number(g.units.length,0),money(c),pct(allCost&&c!=null?100*c/allCost:null),compact(total(g.units,'tokens'))];
      })});
    } else if (address.tab==='leads') {
      answer=leads.length?plural(leads.length,'way','ways')+' to save in this period.':insights?.warming?'Still looking for savings.':'No savings found for this period.';
      content=h('ol',{className:'hm-lead-list'},...leads.map((p,i)=>{
        const f=p.filter||{}, project=f.project||address.project, count=units.filter(u=>(!project||u.project===project)&&modelMatches(u.model,f.model)&&(!f.level||u.level===f.level)&&(!f.kind||u.kind===f.kind)&&u.started_at>=range[0]&&u.started_at<range[1]&&(!address.day||dayKey(u.started_at)===address.day)).length;
        return h('li',{key:p.id+i},h('strong',null,p.text),p.action&&h('p',null,p.action),p.gain_usd!=null&&h('p',null,'Estimated saving: '+money(p.gain_usd)+' at API rates'),h('button',{type:'button',onClick:()=>taskFilter({...f,project})},pending('summary')||!count?'See the tasks':count===1?'See the task':'See the '+number(count,0)+' tasks'));
      }));
    } else if (address.tab==='costs') {
      answer=now.tokens==null?'No usage in this selection.':'API-equivalent cost: '+money(now.cost)+' for '+compact(now.tokens)+' tokens in this selection.';
      const change=(v,p)=>delta(v,p)||'change not measured';
      const costFigures=h(Figures,{items:[['API-equivalent cost',money(now.cost),change(now.cost,before.cost)],['Tokens',compact(now.tokens),change(now.tokens,before.tokens)],['Cost per million tokens',money(now.cpm),change(now.cpm,before.cpm)],['Cache reuse',pct(now.reuse),change(now.reuse,before.reuse)]]});
      const models=analysis.models, bins=new Map(), step=range[1]-range[0]<=3*86400?3600:86400;
      models.forEach((m,i)=>m.daily.forEach(([t,tokens,c])=>{const key=bucketStart(t,step);if(!bins.has(key))bins.set(key,models.map(()=>0));bins.get(key)[i]+=address.metric==='tokens'?tokens:(c||0);}));
      const {names:series,points}=topSeries(models.map(m=>m.name),[...bins].sort((a,b)=>a[0]-b[0])), max=Math.max(1,...points.map(([,v])=>v.reduce((a,b)=>a+b,0)));
      const calls=summary?.calls;
      const chart=address.metric==='tokens'&&!address.project&&!address.model&&range[1]-range[0]<=3*86400&&calls?.since!=null&&calls.since<=range[0] ? h(ActivityCurve,{calls,windowRange:range,onSelect:selectRange}) : h('div',null,h(Plot,{range,step,yticks:[0,1,2].map(i=>({pos:i/2,label:address.metric==='tokens'?compact(max*i/2):money(max*i/2)})),onSelect:selectRange,chartProps:{'aria-label':'Usage by model'}},...points.flatMap(([t,values],i)=>{let bottom=200;return values.map((v,j)=>{const height=200*v/max;bottom-=height;return h('rect',{key:i+'-'+j,x:slot(t,step,...range).x,y:bottom,width:slot(t,step,...range).width,height,className:'hm-model-fill-'+(j%6)},h('title',null,series[j]+' · '+(address.metric==='tokens'?compact(v):money(v))));});})),h(Legend,{models:series}));
      let detail;
      if(view==='models') detail=h(Table,{head:['Model','Billing','API-equivalent cost','Cost per million','Trend','Cache reuse','Cache writes, % of cost','Sessions','Calls','Tokens','Cached tokens'],rows:models.map(m=>{const known=(summary?.models||[]).filter(x=>x.model===m.name);return [m.name,[...new Set(known.map(x=>billings[x.billing]).filter(Boolean))].join(', ')||(pending('summary')?'Calculating…':'not measured'),money(m.cost),money(m.cost_per_million),h('svg',{viewBox:'0 0 100 24',width:80,height:24,role:'img','aria-label':'Cost per million over time'},h('polyline',{fill:'none',stroke:'currentColor',strokeWidth:2,points:(()=>{const v=m.daily.map(([,t,c])=>t&&c!=null?c/t*1e6:null), max=Math.max(1,...v.filter(x=>x!=null));return v.map((x,i)=>x==null?null:(100*i/Math.max(1,v.length-1))+','+(24-x/max*22)).filter(Boolean).join(' ');})()})),pct(m.cache_reuse==null?null:m.cache_reuse*100),pct(m.cache_write_share==null?null:m.cache_write_share*100),number(m.sessions,0),pending('summary')?'Calculating…':number(address.project||address.model||address.day||address.range||!known.length?null:known.reduce((n,x)=>n+(x.calls||0),0),0),compact(m.tokens),compact(m.read)];})});
      else if(view==='projects') detail=h(Table,{head:['Project','API-equivalent cost','Share','Tokens','Sessions'],rows:analysis.projects.map(p=>[h('button',{type:'button',onClick:()=>navigate({project:p.name})},p.name),money(p.cost),pct(p.share==null?null:p.share*100),compact(p.tokens),number(p.sessions,0)])});
      else if(view==='calendar') detail=h('div',{className:'hm-calendar-grid'},...analysis.calendar.filter(d=>d.at>=range[0]&&d.at<range[1]).map(d=>{const label=date(d.at,{month:'short',day:'numeric'}), text=label+': '+money(d.cost)+' · '+compact(d.tokens)+' tokens';return h('button',{type:'button',key:d.key,className:'hm-day',title:text,'aria-pressed':address.day===d.key,'aria-label':text,onClick:()=>navigate({day:address.day===d.key?null:d.key}),style:{'--hm-intensity':d.cost!=null&&now.cost?Math.max(.15,Math.min(1,d.cost/now.cost*5)):.05}},h('span',null,label),h('small',null,money(d.cost)));}));
      else {const peak=Math.max(1,...analysis.hours.map(x=>x.cost||0));detail=h('div',{className:'hm-hours'},...analysis.hours.map(x=>h('div',{key:x.hour,tabIndex:0,title:String(x.hour).padStart(2,'0')+':00 · '+money(x.cost)+' · '+compact(x.tokens)+' tokens'},h('span',{style:{height:(100*(x.cost||0)/peak)+'%'}}),h('small',null,x.hour%3===0?x.hour+' h':''))));}
      content=!insights?.facts ? h('p',{role:errors.insights?'alert':'status'},errors.insights?'Cost data unavailable: '+errors.insights:'Loading cost data…') : h('div',null,costFigures,h('div',{className:'hm-subviews',role:'group','aria-label':'Metric'},...metrics.map(([id,label])=>h('button',{type:'button',key:id,'aria-pressed':address.metric===id,onClick:()=>navigate({metric:id})},label))),chart,controls,detail);
    } else {
      answer=plural(filtered.length,'task','tasks')+(!filtered.length?'.':cost==null?' · API-equivalent cost not measured.':' · API-equivalent cost: '+money(cost)+' in total, '+money(cost/filtered.filter(u=>u.cost_usd!=null).length)+' on average.');
      const select=(key,label,values)=>h('label',{key},label,h('select',{value:address[key]||'',onChange:e=>navigate({[key]:e.target.value||null})},h('option',{value:''},'All'),...values.filter(Boolean).map(v=>h('option',{key:v,value:v},key==='type'?kinds[v]||v:key==='level'?fmtLevel(v):v))));
      const filters=h('div',{className:'hm-task-filters'},select('type','Type',Object.keys(kinds)),select('level','Level',levelNames),select('model','Model',[...new Set([...scope.map(u=>u.model),address.model].filter(Boolean))].sort()),h('label',null,'Search',h('input',{type:'search',value:address.q,onChange:e=>navigate({q:e.target.value})})),h('label',null,'Sort',h('select',{value:address.sort,onChange:e=>navigate({sort:e.target.value})},h('option',{value:'cost'},'Cost'),h('option',{value:'duration'},'Duration'),h('option',{value:'date'},'Date'))));
      if(view==='list') content=h('div',null,filters,filtered.length?h(Table,{head:['Task','Type','Level','Model','Tools','Calls','Duration','Tokens','API-equivalent cost'],rows:sorted.map(u=>[h('span',null,u.kind==='card'?cardLink(u):shortTitle(u),sessionButton(u)),kinds[u.kind]||'not measured',fmtLevel(u.level),u.model||'not measured',number(u.tool_calls,0),number(u.api_calls,0),sec(u.active_s),compact(u.tokens),money(u.cost_usd)])}):h('p',null,'No task matches these filters.'));
      else if(view==='subagents') content=h(SubagentTasks,{sessions:(insights?.sessions||[]).filter(t=>t.started_at>=range[0]&&t.started_at<range[1]),filter:address});
      else if(view==='profiles') {const profiles=[...new Set(filtered.map(u=>u.profile||'not measured'))];content=h(Table,{head:['Profile','Tasks','Tokens','API-equivalent cost','Median duration'],rows:profiles.map(p=>{const list=filtered.filter(u=>(u.profile||'not measured')===p);return [p,number(list.length,0),compact(total(list,'tokens')),money(total(list,'cost_usd')),sec(median(list.map(u=>u.active_s)))];})});}
      else content=h(WorkCharts,{units:filtered,range,only:view,onSelect:selectRange});
    }
    const needs=({costs:['insights'],models:['summary'],leads:['insights'],tasks:view==='subagents'?['insights','summary']:['summary']})[address.tab];
    const waiting=needs.filter(pending);
    if(errors[needs[0]]) {answer='';content=null;}
    else if(waiting.length) {
      answer='';
      content=h('p',{role:'status',className:'hm-pending'},waiting.some(name=>sources[name]?.failure)?'No figures for this period yet.':('Calculating the last '+(address.days===1?'24 hours':address.days+' days')+'.'+(address.days>=30?' This can take a minute.':'')+' Figures appear as soon as it is done.'));
    }
    const panelControls=address.tab!=='costs'||waiting.length||errors[needs[0]]?controls:null;
    function tabKey(e,index) {
      let next;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;
      e.preventDefault();changeTab(tabs[next][0]);document.getElementById('hm-tab-'+tabs[next][0])?.focus();
    }
    if(outdated) return h('main',{className:'hm-root'},h('div',{className:'hm-wrap'},h('p',{role:'alert'},'Restart Hermes to finish updating this page.')));
    return h('main',{className:'hm-root',onMouseMove:showTip,onMouseLeave:hideTip,onFocus:showTip,onBlur:hideTip},h('div',{role:'tooltip',className:'hm-tooltip',ref:tipRef,hidden:true}),h('div',{className:'hm-layout'},
      h('details',{className:'hm-mobile-project'},h('summary',null,'Project: '+(address.project||'All projects')),h(Rack,{data:summary,pending:pending('summary'),selected:address.project,navigate,mobile:true})),
      h('div',{className:'hm-desktop-project'},h(Rack,{data:summary,pending:pending('summary'),selected:address.project,navigate})),
      h('div',{className:'hm-wrap'},h('header',{className:'hm-header'},h('h1',null,'Usage',h('span',{className:'hm-version','data-hm-version':VERSION},'v'+VERSION)),
        h('div',{className:'hm-period','aria-label':'Period'},...[1,7,30,90].map(n=>h('button',{key:n,type:'button','aria-pressed':address.days===n,onClick:()=>navigate({days:n})},n===1?'24 h':n+' d'))),
        h('button',{type:'button',onClick:()=>setRetry(n=>n+1)},'Refresh'),h('span',{className:'hm-updated'},pending('summary')?'Calculating…':summary?.generated_at?'Updated at '+date(summary.generated_at,{hour:'2-digit',minute:'2-digit'}):'')),
        h('nav',{className:'hm-tabs',role:'tablist','aria-label':'Views'},...tabs.map(([id,label],i)=>h('button',{key:id,type:'button',role:'tab',id:'hm-tab-'+id,'aria-selected':address.tab===id,'aria-controls':'hm-panel',tabIndex:address.tab===id?0:-1,onKeyDown:e=>tabKey(e,i),onClick:()=>changeTab(id)},label,id==='leads'&&leads.length>0?' '+leads.length:''))),
        busy&&!pending('summary')&&h('p',{role:'status'},'Loading figures…'),errors.summary&&h('p',{role:'alert'},'Could not load the task data: '+errors.summary+' ',h('button',{type:'button',onClick:()=>setRetry(n=>n+1)},'Retry')),failures.length>0&&h('p',{role:'alert'},failures.join(' · ')),notes.length>0&&h('p',{role:'note',className:'hm-muted'},notes.join(' · ')),
        (address.range||address.day)&&h('div',{className:'hm-zoom'},h('button',{type:'button',onClick:()=>navigate({range:null,day:null})},'Range: '+(address.day?date(localTime(address.day),{month:'short',day:'numeric',year:'numeric'}):date(range[0])+' – '+date(range[1]))+' ×'),address.range&&h('button',{type:'button',disabled:!zoomHistory.length,onClick:()=>moveZoom(true)},'← Back'),address.range&&h('button',{type:'button',disabled:!zoomForward.length,onClick:()=>moveZoom(false)},'Forward →')),
        h('section',{id:'hm-panel',role:'tabpanel','aria-labelledby':'hm-tab-'+address.tab,className:'hm-panel'},h('h2',null,question[address.tab]),answer&&h('p',{className:'hm-answer'},answer),panelControls,
          errors.insights&&needs.includes('insights')&&h('p',{role:'alert'},'Could not load the cost data: '+errors.insights),content,
          h('details',{className:'hm-how'},h('summary',null,'How it is calculated'),h('p',null,({costs:'Costs are what the same tokens would cost at API rates; subscriptions are not billed per token. Tokens include input, output, cache reads and cache writes.',models:'Levels come from tool calls, active time and model calls. Costs are API-rate equivalents; subscriptions are not billed per token.',leads:'Savings are estimates at API rates from the usage recorded in this period. Each button opens the matching tasks.',tasks:'A task is a Kanban card, a sub-agent run or one chat request started in the selected period. Levels come from tool calls, active time and model calls.'})[address.tab]))))));
  }
  window.__HERMES_PLUGINS__.register('hermes-metrics',Page);
})();
