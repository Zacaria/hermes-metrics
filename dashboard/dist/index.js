(function () {
  'use strict';
  const SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK) return;
  const h = SDK.React.createElement;
  const {useState, useEffect, useRef} = SDK.hooks;
  const API = '/api/plugins/hermes-metrics/';
// motion/mini 12.43.0, MIT — https://github.com/motiondivision/motion
var MotionMini=(()=>{var M=Object.defineProperty;var oe=Object.getOwnPropertyDescriptor;var re=Object.getOwnPropertyNames;var ie=Object.prototype.hasOwnProperty;var ne=(t,e)=>{for(var o in e)M(t,o,{get:e[o],enumerable:!0})},ae=(t,e,o,r)=>{if(e&&typeof e=="object"||typeof e=="function")for(let i of re(e))!ie.call(t,i)&&i!==o&&M(t,i,{get:()=>e[i],enumerable:!(r=oe(e,i))||r.enumerable});return t};var se=t=>ae(M({},"__esModule",{value:!0}),t);var le={};ne(le,{animate:()=>L});var h=()=>{};function B(t){let e;return()=>(e===void 0&&(e=t()),e)}var D=t=>t;var d=t=>t*1e3,g=t=>t/1e3;var P=t=>Array.isArray(t)&&typeof t[0]=="number";var z=(t,e,o=10)=>{let r="",i=Math.max(Math.round(e/o),2);for(let m=0;m<i;m++)r+=Math.round(t(m/(i-1))*1e4)/1e4+", ";return`linear(${r.substring(0,r.length-2)})`};var me=t=>t!==null;function j(t,{repeat:e,repeatType:o="loop"},r,i=1){let m=t.filter(me),c=i<0||e&&o!=="loop"&&e%2===1?0:m.length-1;return!c||r===void 0?m[c]:r}var V=class{constructor(){this.updateFinished()}get finished(){return this._finished}updateFinished(){this._finished=new Promise(e=>{this.resolve=e})}notifyFinished(){this.resolve()}then(e,o){return this.finished.then(e,o)}};function w(t){for(let e=1;e<t.length;e++)t[e]??(t[e]=t[e-1])}var S=t=>t.startsWith("--");function q(t,e,o){S(e)?t.style.setProperty(e,o):t.style[e]=o}var H={};function A(t,e){let o=B(t);return()=>H[e]??o()}var $=A(()=>window.ScrollTimeline!==void 0,"scrollTimeline");var E=A(()=>{try{document.createElement("div").animate({opacity:0},{easing:"linear(0, 1)"})}catch{return!1}return!0},"linearEasing");var x=([t,e,o,r])=>`cubic-bezier(${t}, ${e}, ${o}, ${r})`;var C={linear:"linear",ease:"ease",easeIn:"ease-in",easeOut:"ease-out",easeInOut:"ease-in-out",circIn:x([0,.65,.55,1]),circOut:x([.55,0,1,.45]),backIn:x([.31,.01,.66,-.59]),backOut:x([.33,1.53,.69,.99])};function F(t,e){if(t)return typeof t=="function"?E()?z(t,e):"ease-out":P(t)?x(t):Array.isArray(t)?t.map(o=>F(o,e)||C.easeOut):C[t]}function _(t,e,o,{delay:r=0,duration:i=300,repeat:m=0,repeatType:u="loop",ease:c="easeOut",times:s}={},n=void 0){let a={[e]:o};s&&(a.offset=s);let l=F(c,i);Array.isArray(l)&&(a.easing=l);let p={delay:r,duration:i,easing:Array.isArray(l)?"linear":l,fill:"both",iterations:m+1,direction:u==="reverse"?"alternate":"normal"};return n&&(p.pseudoElement=n),t.animate(a,p)}function U(t){return typeof t=="function"&&"applyToOptions"in t}function Z({type:t,...e}){return U(t)&&E()?t.applyToOptions(e):(e.duration??(e.duration=300),e.ease??(e.ease="easeOut"),e)}var y=class extends V{constructor(e){if(super(),this.finishedTime=null,this.isStopped=!1,this.manualStartTime=null,!e)return;let{element:o,name:r,keyframes:i,pseudoElement:m,allowFlatten:u=!1,finalKeyframe:c,onComplete:s}=e;this.isPseudoElement=!!m,this.allowFlatten=u,this.options=e,h(typeof e.type!="string",`Mini animate() doesn't support "type" as a string.`,"mini-spring");let n=Z(e);this.animation=_(o,r,i,n,m),n.autoplay===!1&&this.animation.pause(),this.animation.onfinish=()=>{if(this.finishedTime=this.time,!m){let a=j(i,this.options,c,this.speed);this.updateMotionValue&&this.updateMotionValue(a),q(o,r,a),this.animation.cancel()}s?.(),this.notifyFinished()}}play(){this.isStopped||(this.manualStartTime=null,this.animation.play(),this.state==="finished"&&this.updateFinished())}pause(){this.animation.pause()}complete(){this.animation.finish?.()}cancel(){try{this.animation.cancel()}catch{}}stop(){if(this.isStopped)return;this.isStopped=!0;let{state:e}=this;e==="idle"||e==="finished"||(this.updateMotionValue?this.updateMotionValue():this.commitStyles(),this.isPseudoElement||this.cancel())}commitStyles(){let e=this.options?.element;!this.isPseudoElement&&e?.isConnected&&this.animation.commitStyles?.()}get duration(){let e=this.animation.effect?.getComputedTiming?.().duration||0;return g(Number(e))}get iterationDuration(){let{delay:e=0}=this.options||{};return this.duration+g(e)}get time(){return g(Number(this.animation.currentTime)||0)}set time(e){let o=this.finishedTime!==null;this.manualStartTime=null,this.finishedTime=null,this.animation.currentTime=d(e),o&&this.animation.pause()}get speed(){return this.animation.playbackRate}set speed(e){e<0&&(this.finishedTime=null),this.animation.playbackRate=e}get state(){return this.finishedTime!==null?"finished":this.animation.playState}get startTime(){return this.manualStartTime??Number(this.animation.startTime)}set startTime(e){this.manualStartTime=this.animation.startTime=e}attachTimeline({timeline:e,rangeStart:o,rangeEnd:r,observe:i}){return this.allowFlatten&&this.animation.effect?.updateTiming({easing:"linear"}),this.animation.onfinish=null,e&&$()?(this.animation.timeline=e,o&&(this.animation.rangeStart=o),r&&(this.animation.rangeEnd=r),D):i(this)}};var b=class{constructor(e){this.stop=()=>this.runAll("stop"),this.animations=e.filter(Boolean)}get finished(){return Promise.all(this.animations.map(e=>e.finished))}getAll(e){return this.animations[0][e]}setAll(e,o){for(let r=0;r<this.animations.length;r++)this.animations[r][e]=o}attachTimeline(e){let o=this.animations.map(r=>r.attachTimeline(e));return()=>{o.forEach((r,i)=>{r&&r(),this.animations[i].stop()})}}get time(){return this.getAll("time")}set time(e){this.setAll("time",e)}get speed(){return this.getAll("speed")}set speed(e){this.setAll("speed",e)}get state(){return this.getAll("state")}get startTime(){return this.getAll("startTime")}get duration(){return J(this.animations,"duration")}get iterationDuration(){return J(this.animations,"iterationDuration")}runAll(e){this.animations.forEach(o=>o[e]())}play(){this.runAll("play")}pause(){this.runAll("pause")}cancel(){this.runAll("cancel")}complete(){this.runAll("complete")}};function J(t,e){let o=0;for(let r=0;r<t.length;r++){let i=t[r][e];i!==null&&i>o&&(o=i)}return o}var T=class extends b{then(e,o){return this.finished.finally(e).then(()=>{})}};var X=new WeakMap,I=(t,e="")=>`${t}:${e}`;function R(t){let e=X.get(t);return e||(e=new Map,X.set(t,e)),e}function Y(t,e){if(t?.inherit&&e){let{inherit:o,...r}=t;return{...e,...r}}return t}function k(t,e){let o=t?.[e]??t?.default??t;return o!==t?Y(o,t):o}var Q=["borderTopLeftRadius","borderTopRightRadius","borderBottomRightRadius","borderBottomLeftRadius"];var ee=new Set(["borderWidth","borderTopWidth","borderRightWidth","borderBottomWidth","borderLeftWidth","borderRadius",...Q,"width","maxWidth","height","maxHeight","top","right","bottom","left","inset","insetBlock","insetBlockStart","insetBlockEnd","insetInline","insetInlineStart","insetInlineEnd","padding","paddingTop","paddingRight","paddingBottom","paddingLeft","paddingBlock","paddingBlockStart","paddingBlockEnd","paddingInline","paddingInlineStart","paddingInlineEnd","margin","marginTop","marginRight","marginBottom","marginLeft","marginBlock","marginBlockStart","marginBlockEnd","marginInline","marginInlineStart","marginInlineEnd","fontSize","backgroundPositionX","backgroundPositionY"]);function O(t,e){for(let o=0;o<t.length;o++)typeof t[o]=="number"&&ee.has(e)&&(t[o]=t[o]+"px")}function N(t,e,o){if(t==null)return[];if(t instanceof EventTarget)return[t];if(typeof t=="string"){let r=document;e&&(r=e.current);let i=o?.[t]??r.querySelectorAll(t);return i?Array.from(i):[]}return Array.from(t).filter(r=>r!=null)}function v(t,e){let o=window.getComputedStyle(t);return S(e)?o.getPropertyValue(e):o[e]}function te(t,e,o,r){if(t==null)return[];let i=N(t,r),m=i.length;h(!!m,"No valid elements provided.","no-valid-elements");let u=[];for(let s=0;s<m;s++){let n=i[s],a={...o};typeof a.delay=="function"&&(a.delay=a.delay(s,m));for(let l in e){let p=e[l];Array.isArray(p)||(p=[p]);let f={...k(a,l)};f.duration&&(f.duration=d(f.duration)),f.delay&&(f.delay=d(f.delay));let W=R(n),G=I(l,f.pseudoElement||""),K=W.get(G);K&&K.stop(),u.push({map:W,key:G,unresolvedKeyframes:p,options:{...f,element:n,name:l,allowFlatten:!a.type&&!a.ease}})}}for(let s=0;s<u.length;s++){let{unresolvedKeyframes:n,options:a}=u[s],{element:l,name:p,pseudoElement:f}=a;!f&&n[0]===null&&(n[0]=v(l,p)),w(n),O(n,p),!f&&n.length<2&&n.unshift(v(l,p)),a.keyframes=n}let c=[];for(let s=0;s<u.length;s++){let{map:n,key:a,options:l}=u[s],p=new y(l);n.set(a,p),p.finished.finally(()=>n.delete(a)),c.push(p)}return c}var pe=t=>{function e(o,r,i){return new T(te(o,r,i,t))}return e},L=pe();return se(le);})();
  const VERSION = '0.11.4';
  // A task with no recorded end stopped after its active time; only a task still running reaches the window end.
  const unitEnd=(u,b)=>u.ended_at!=null?u.ended_at:(u.running?b:u.started_at+(u.active_s||0));
  const desktop = false;
  const host = null;
  const pluginContext = null;
  const hasSession = desktop && typeof host?.openSession === 'function';
  const tabs = [['costs','Costs'],['models','Models'],['leads','Savings'],['tasks','Tasks']];
  const icons={costs:'M12 2v20M17 5H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H6',models:'M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7',leads:'M12 3a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11M9 21h6',tasks:'M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2','cache-writes':'M4 5h16v14H4zM7 9h10M7 13h7','cache-reuse':'M20 7a8 8 0 0 0-14-2L3 8m0-5v5h5M4 17a8 8 0 0 0 14 2l3-3m0 5v-5h-5','cost-per-million':'M3 18l6-6 4 3 8-9M16 6h5v5','dominant-project':'M3 6h7l2 2h9v10H3z',subagents:'M12 4v5M5 20v-5h14v5M5 15v-3h14v3'};
  icons['simple-on-expensive-model']='M4 20h16M6 17l4-5 4 3 4-9M15 6h3v3';
  Object.assign(icons,{copy:'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',check:'M20 6 9 17l-5-5',done:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM9 12l2 2 4-4',running:'M21 12a9 9 0 1 1-6.219-8.56',ready:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM10 8l6 4-6 4z',blocked:'M7.9 20A9 9 0 1 0 4 16.1L2 22zM9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01'});
  const Icon=({name})=>h('svg',{className:'hm-icon',viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:icons[name]||icons.leads}));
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
  const hasStatus = (e,code) => e?.status===code || new RegExp("^(?:Error invoking remote method '[^']*': Error: )?"+code+"\\b").test(String(e?.message));
  const isMissing = e => hasStatus(e,404);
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
      sort: p.get('sort') || 'cost', dir:p.get('dir')==='asc'?'asc':'desc', q: p.get('q') || '',
      range: p.has('from') && p.has('to') && Number.isFinite(from) && Number.isFinite(to) && from < to ? [from,to] : null
    };
  }
  function writeAddress(state, zoomHistory) {
    const p = new URLSearchParams();
    for (const key of ['tab','view','days','project','model','level','type','day','metric','sort','dir','q']) {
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
  // Kanban has no card deep link. Copy the complete ID for its search instead.
  async function copyText(value) {
    try { if (typeof pluginContext?.os?.writeClipboard === 'function' && await pluginContext.os.writeClipboard(value) !== false) return true; } catch (_) {}
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(value); return true; } } catch (_) {}
    let area;
    try {
      area=document.createElement('textarea'); area.value=value; area.setAttribute('readonly',''); area.style.cssText='position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(area); area.select(); return document.execCommand('copy');
    } catch (_) { return false; } finally { area?.remove(); }
  }
  function CopyButton({value,buttonRef}) {
    const [state,setState]=useState(''), timer=useRef(null);
    useEffect(()=>()=>clearTimeout(timer.current),[]);
    async function run(e) { e.preventDefault(); e.stopPropagation(); const ok=await copyText(value); setState(ok?'Copied':'Failed'); clearTimeout(timer.current); timer.current=setTimeout(()=>setState(''),2000); }
    const label='Copy card ID '+value;
    return h('button',{ref:buttonRef,type:'button',className:'hm-card-id'+(state==='Copied'?' copied':''),title:label,'data-tip':label,'aria-label':label,onClick:run},h(Icon,{name:state==='Copied'?'check':'copy'}),h('span',{'aria-live':'polite'},state||String(value).replace(/^t_/,'').slice(0,6)));
  }
  const cardId=(u,buttonRef)=>u.card_id?h(CopyButton,{value:u.card_id,buttonRef}):null;
  const fixBoardKey='hermes-metrics.fix-board';
  function FixDialog({lead,days,onClose,onDone}) {
    const [data,setData]=useState(null), [board,setBoard]=useState(''), [error,setError]=useState(''), [busy,setBusy]=useState(false), [loading,setLoading]=useState(true);
    const box=useRef(null), sending=useRef(false), live=useRef(true);
    const post=(path,body)=>SDK.fetchJSON(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({days,key:lead.key,...body})});
    const gone='This finding is no longer in the list. Refresh the page.';
    const load=async(note='')=>{setData(null);setError(note);setLoading(true);try{const next=await post('fix/preview');if(!live.current)return;if(next.card){onDone(next.card);return;}let last=null;try{last=localStorage.getItem(fixBoardKey);}catch(_){}setBoard(next.boards.some(b=>b.slug===last)?last:next.board);setData(next);}catch(err){if(live.current)setError(isMissing(err)?gone:'The preview could not be loaded.');}finally{if(live.current)setLoading(false);}};
    useEffect(()=>{live.current=true;box.current.showModal();load();return()=>{live.current=false;};},[]);
    const send=async()=>{if(sending.current)return;sending.current=true;setBusy(true);setError('');try{localStorage.setItem(fixBoardKey,board);}catch(_){}try{const card=await post('fix',{preview:data.preview,board});if(live.current)onDone(card);}catch(err){if(!live.current)return;if(hasStatus(err,409)||hasStatus(err,422))await load(hasStatus(err,409)?'This preview expired. Review the new one.':'This board is no longer available. Choose another one.');else setError(isMissing(err)?gone:'The card could not be created. Try again.');}finally{sending.current=false;if(live.current)setBusy(false);}};
    const id='hm-fix-title';
    return h('dialog',{ref:box,className:'hm-dialog','aria-labelledby':id,onClose,onCancel:e=>{if(sending.current)e.preventDefault();}},
      h('h3',{id},'Review the card before sending'),
      data?h('div',{className:'hm-dialog-body'},h('dl',null,h('dt',null,'Title'),h('dd',null,data.title),h('dt',null,'Assigned to'),h('dd',null,data.assignee)),h('label',null,'Board',h('select',{value:board,disabled:busy,onChange:e=>setBoard(e.target.value)},...data.boards.map(b=>h('option',{key:b.slug,value:b.slug},b.name+(b.slug===data.board?' (current)':''))))),h('pre',{tabIndex:0,'aria-label':'Text of the card'},data.body)):loading?h('p',{role:'status',className:'hm-dialog-body'},'Preparing the card…'):null,
      error&&h('p',{role:'alert',className:'hm-dialog-error'},error),
      h('div',{className:'hm-dialog-actions'},h('button',{type:'button',disabled:busy,onClick:()=>box.current.close()},'Cancel'),!data&&!loading&&error!==gone?h('button',{type:'button',onClick:()=>load()},'Try again'):h('button',{type:'button',className:'hm-primary',disabled:!data||busy,onClick:send},busy?'Sending…':'Send')));
  }
  function FixButton({lead,days,card}) {
    const [local,setLocal]=useState(null), [open,setOpen]=useState(false);
    const sent=useRef(false), link=useRef(null), button=useRef(null);
    const value=card||local;
    useEffect(()=>{if(value&&sent.current){sent.current=false;link.current?.focus();}},[value]);
    const status=value&&({ready:'Queued',running:'In progress',blocked:'Waiting for you',done:'Done'}[value.status] || (value.status ? value.status[0].toUpperCase()+value.status.slice(1) : ''));
    if(value)return h('span',{className:'hm-fix'},cardId(value,link),h('span',{className:'hm-fix-status hm-fix-'+value.status},['done','running','ready','blocked'].includes(value.status)&&h(Icon,{name:value.status}),status));
    return h(SDK.React.Fragment,null,h('button',{type:'button',ref:button,className:'hm-primary','aria-haspopup':'dialog',onClick:()=>setOpen(true)},'Fix me'),open&&h(FixDialog,{lead,days,onClose:()=>{setOpen(false);button.current?.focus();},onDone:result=>{sent.current=true;setOpen(false);setLocal(result);}}));
  }
  // Desktop only: the session behind a task, the only way in for a sub-agent or a chat request.
  icons.search='M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5';
  icons.open='M14 4h6v6M20 4l-9 9M18 14v5H5V6h5';
  icons.alert='M12 3 2 21h20L12 3zm0 6v5m0 3v1';
  function SessionButton({unit}) {
    const [failed,setFailed]=useState(false);
    if (!unit.session_id || typeof host?.openSession !== 'function') return null;
    const label=failed?'Could not open the session':'Open session';
    return h(SDK.React.Fragment,null,h('button',{type:'button',className:'hm-session-icon','aria-label':label,'data-tip':label,title:label,onClick:async()=>{try{await host.openSession(unit.session_id);setFailed(false);}catch(_){setFailed(true);}}},h(Icon,{name:failed?'alert':'open'})),h('span',{role:'status',className:'hm-sr'},failed?label:''));
  }
  const sessionButton=u=>h(SessionButton,{unit:u});
  // Two lines at most; the whole title shows on hover and on keyboard focus.
  const taskLabel=(text,content=text)=>h('span',{className:'hm-task-label','data-tip':text||undefined,tabIndex:text&&typeof content==='string'?0:undefined},content||'not measured');
  const cell = x => x && typeof x==='object' && 's' in x ? x : {v:x,s:typeof x==='string'?x:null};
  const col=(label,key,type='text',extra={})=>({label,key,type,...extra});
  const costCol=()=>col('Cost','cost','num',{tip:'What these tokens would cost at API rates'});
  const val=(v,s)=>({v,s:s??null});
  const num=(v,text)=>val(v==null?'not measured':text,v);
  const meter=(v,max)=>h('span',{className:'hm-meter','aria-hidden':true},h('i',{style:{width:(max&&v!=null?100*v/max:0)+'%'}}));
  const costBar=(v,max)=>val(h('span',{className:'hm-costcell'},money(v),v!=null&&meter(v,max)),v);
  const animate=(node,frames,opts)=>node&&typeof node.animate==='function'?MotionMini.animate(node,frames,opts):null;
  const enter=nodes=>[...nodes].map((n,i)=>{const a=animate(n,{opacity:[0,1],transform:['translateY(8px)','translateY(0px)']},{duration:.25,delay:Math.min(i*.02,.20),ease:'easeOut'});a?.finished.then(()=>{n.style.removeProperty('opacity');n.style.removeProperty('transform');});return a;});
  icons.refresh='M20 7a8 8 0 0 0-14-2L3 8m0-5v5h5M4 17a8 8 0 0 0 14 2l3-3m0 5v-5h-5';
  icons.alert='M12 3 2 21h20L12 3zm0 6v5m0 3v1';
  icons.empty='M4 5h16v14H4zM8 12h8';
  function Dither() {
    const ref=useRef(null);
    useEffect(()=>{const canvas=ref.current,ctx=canvas.getContext('2d'),bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];let frame=0,last=0,start=performance.now();
      const draw=t=>{if(document.hidden){frame=0;return;}if(t-last>=70){last=t;const w=canvas.clientWidth,hgt=canvas.clientHeight,dpr=window.devicePixelRatio||1;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(hgt*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(hgt*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,hgt);ctx.fillStyle=getComputedStyle(canvas).color;const time=(t-start)/1000,cell=4;for(let x=0;x<w;x+=cell){const col=Math.floor(x/28);if(x%28>=24)continue;const seed=Math.abs(Math.sin(col*12.9898)*43758.5453)%1,height=hgt*(.15+.4*seed+.3*(.5+.5*Math.sin(seed*6.28+time*.6)))*Math.min(1,.35+time*.4);for(let y=0;y<hgt;y+=cell){const depth=(hgt-y)/Math.max(1,height),density=Math.max(0,Math.min(1,(1-depth)*1.6));if(density>bayer[((y/cell)%4)*4+(x/cell)%4]/16)ctx.fillRect(x,y,3,3);}}}frame=requestAnimationFrame(draw);};
      const visibility=()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else if(!frame){last=0;frame=requestAnimationFrame(draw);}};document.addEventListener('visibilitychange',visibility);frame=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);};},[]);
    return h('canvas',{ref,className:'hm-dither','aria-hidden':true});
  }
  function Loading({tab,days,failure}) {
    const ref=useRef(null),[elapsed,setElapsed]=useState(0);
    useEffect(()=>{const start=Date.now(),timer=setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),1000);return()=>clearInterval(timer);},[]);
    useEffect(()=>{const runs=[...ref.current.querySelectorAll('.hm-glint')].map((n,i)=>animate(n,{transform:['translateX(-110%)','translateX(260%)']},{duration:2.4,delay:(i%6)*.12,repeat:Infinity,ease:'linear'}));return()=>runs.forEach(r=>r?.cancel());},[tab]);
    const bar=(width,height)=>h('i',{className:'hm-sk',style:{width,height}},h('b',{className:'hm-glint'}));
    return h('div',{ref,className:'hm-loading'},h('p',{role:'status',className:'hm-pending'},failure?'No figures for this period yet.':'Calculating the last '+(days===1?'24 hours':days+' days')+'.'+(days>=30?' This can take a minute.':'')+' Figures appear as soon as it is done.',elapsed>=2&&h('span',{'aria-hidden':true},' '+elapsed+' s')),h('div',{'aria-hidden':true},tab==='costs'&&h('div',null,h('div',{className:'hm-figures'},...Array.from({length:4},(_,i)=>h('div',{className:'hm-figure',key:i},bar('55%',12),bar('45%',24),bar('70%',10)))),h(Dither)),...Array.from({length:tab==='leads'?3:5},(_,i)=>h('div',{className:tab==='leads'?'hm-skeleton-card':'hm-skeleton-row',key:i},bar('45%',12),bar('75%',12),bar('25%',12)))));
  }
  function BusyBar(){const ref=useRef(null);useEffect(()=>{const a=animate(ref.current,{transform:['translateX(-110%)','translateX(350%)']},{duration:1.8,repeat:Infinity,ease:'linear'});return()=>a?.cancel();},[]);return h('div',{className:'hm-busy','aria-hidden':true},h('i',{ref}));}
  function Alert({children,retry}){return h('div',{role:'alert',className:'hm-alert'},h(Icon,{name:'alert'}),h('span',null,children),retry&&h('button',{type:'button',onClick:retry},'Retry'));}
  function Empty({children,action,onClick}){return h('div',{className:'hm-empty'},h(Icon,{name:'empty'}),h('p',null,children),action&&h('button',{type:'button',onClick},action));}
  function sortRows(rows,sort) {
    return rows.map((r,i)=>({r,i})).sort((a,b)=>{const x=cell(a.r[sort.col]).s,y=cell(b.r[sort.col]).s;if(x==null||y==null)return x==null?(y==null?a.i-b.i:1):-1;const c=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'en',{sensitivity:'base',numeric:true});return c?(sort.dir==='asc'?c:-c):a.i-b.i;});
  }
  const arrows=(active,dir)=>h('svg',{'aria-hidden':true,width:10,height:14,viewBox:'0 0 12 16',fill:'none',stroke:'currentColor'},h('path',{d:'M2 6l4-4 4 4',opacity:active&&dir==='asc'?1:.35,strokeWidth:active&&dir==='asc'?2.4:1.4}),h('path',{d:'M2 10l4 4 4-4',opacity:active&&dir==='desc'?1:.35,strokeWidth:active&&dir==='desc'?2.4:1.4}));
  function Table({head,rows,rowTips=[],sortKey,sortDir,onSort,rowGroups}) {
    const [expanded,setExpanded]=useState(false),[local,setLocal]=useState(null);
    if(!rows.length)return h(Empty,null,'No results for this selection.');
    const cols=head.map(x=>typeof x==='string'?{label:x,key:x,type:'text'}:x);
    const defaultCol=Math.max(0,cols.findIndex(x=>x.key==='cost'||x.label==='Cost'||x.label==='API-equivalent cost'||x.label==='Total'));
    const chosen=onSort?{col:Math.max(0,cols.findIndex(x=>x.key===sortKey)),dir:sortDir||'desc'}:(local||{col:defaultCol,dir:'desc'});
    const choose=(col,reverse=false)=>{const next={col,dir:chosen.col===col&&reverse?(chosen.dir==='asc'?'desc':'asc'):(cols[col].type==='num'?'desc':'asc')};if(onSort)onSort(cols[col].key,next.dir);else setLocal(next);};
    const list=sortRows(rows,chosen);
    const visible=expanded?list:list.slice(0,10);
    const grouped = rowGroups ? visible.reduce((groups, item) => {const key=rowGroups[item.i] || 'No project'; if(!groups.has(key)) groups.set(key,[]); groups.get(key).push(item); return groups;},new Map()) : null;
    const row=({r,i})=>h('tr',{key:i,'data-tip':rowTips[i]||undefined},...r.map((v,j)=>h('td',{key:j,'data-label':cols[j].key==='sessionOpen'?'':cols[j].label,className:cols[j].key==='sessionOpen'?'hm-session-cell':cols[j].type==='num'&&!cols[j].left?'hm-number':undefined},cell(v).v)));
    return h('div',null,h('div',{className:'hm-sortbar'},h('label',null,'Sort by',h('select',{value:chosen.col,onChange:e=>choose(Number(e.target.value))},...cols.map((x,i)=>x.sortable===false?null:h('option',{key:i,value:i},x.label)))),h('button',{type:'button',onClick:()=>choose(chosen.col,true)},chosen.dir==='asc'?'Ascending ↑':'Descending ↓')),
      h('table',{className:'hm-table'+(cols.some(x=>x.width)?' hm-table-sized':'')},h('thead',null,h('tr',null,...cols.map((x,i)=>h('th',{key:i,scope:'col',style:x.width?{width:x.width}:undefined,className:x.key==='sessionOpen'?'hm-session-cell':x.type==='num'&&!x.left?'hm-number':undefined,'aria-sort':x.sortable===false?undefined:chosen.col===i?(chosen.dir==='asc'?'ascending':'descending'):'none','data-tip':x.tip},x.sortable===false?(x.key==='sessionOpen'?h('span',{className:'hm-sr'},x.label):x.label):h('button',{type:'button',className:'hm-sort',onClick:()=>choose(i,true)},x.label,arrows(chosen.col===i,chosen.dir)))))),
      ...(grouped ? [...grouped].map(([name,items])=>h('tbody',{key:name,className:'hm-task-group','aria-label':name},h('tr',{className:'hm-group-heading'},h('th',{scope:'rowgroup',colSpan:cols.length},name)),...items.map(row))) : [h('tbody',{key:'rows'},...visible.map(row))])),
      !expanded&&rows.length>10&&h('button',{type:'button',className:'hm-expand',onClick:()=>setExpanded(true)},'Show '+(rows.length-10)+' more'));
  }
  const useMemo = SDK.React.useMemo;
  const unpack = (cols, rows) => (rows || []).map(row=>Object.fromEntries((cols || []).map((c,i)=>[c,row[i]])));
  const median = a => {const s=a.filter(x=>x!=null && Number.isFinite(x)).sort((x,y)=>x-y), n=s.length;return n ? (s[(n-1)>>1]+s[n>>1])/2 : null;};
  const sec = x => x==null?'not measured':x<60?number(x)+' s':duration(x/60);
  const levelNames=['simple','medium','hard'];
  const fmtLevel = l => ({simple:'Simple',medium:'Medium',hard:'Hard'})[l]||'not measured';
  function Level({level,text=false}) {
    if (!levelNames.includes(level)) return h('span',null,'not measured');
    const name=fmtLevel(level),filled=levelNames.indexOf(level)+1;
    return h('span',{className:'hm-level hm-level-'+level,'data-tip':name},h('svg',{viewBox:'0 0 24 20',width:22,height:18,'aria-hidden':true},...[7,13,19].map((height,i)=>h('rect',{key:i,x:1.5+i*8,y:19.5-height,width:5,height:height-.5,rx:1,fill:i<filled?'currentColor':'none',stroke:'currentColor'}))),h('span',{className:text?undefined:'hm-sr'},name));
  }
  const LevelLegend=()=>h('div',{className:'hm-legend hm-level-legend'},...levelNames.map(level=>h(Level,{key:level,level,text:true})));
  function Legend({models=levelNames,hidden=[],toggle}) {if(models===levelNames)return h(LevelLegend);return h('div',{className:'hm-legend hm-model-legend'},...models.map((m,i)=>h(toggle?'button':'span',toggle?{key:m,type:'button','aria-pressed':!hidden.includes(m),onClick:()=>toggle(m)}:{key:m},h('i',{className:'hm-series hm-series-'+(i%6)}),m)));}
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
      only==='timeline'&&h('section',{className:'hm-box hm-section'+(hasSession?' hm-gantt-sessions':'')},h('h3',null,'Task timeline'),h('div',{className:'hm-gantt-controls'},h('label',null,'Search tasks',h('input',{type:'search',value:search,onChange:e=>{setSearch(e.target.value);setShowAll(false);}})),h('label',null,'Sort',h('select',{id:'hm-gantt-sort',value:order,onChange:e=>setOrder(e.target.value)},h('option',{value:'recent'},'Newest'),h('option',{value:'long'},'Longest')))),h('p',{className:'hm-muted'},(showAll||sorted.length<=60?plural(visible.length,'task','tasks'):number(visible.length,0)+(order==='long'?' longest tasks':' most recent tasks'))+', from '+date(gs)+' to '+date(ge)),h(Legend),h('div',{className:'hm-gantt-axis'},h('span',null,date(ga)),h('span',null,date((ga+gb)/2)),h('span',null,date(gb))),...['chat','subagent','card'].map(kind=>h('details',{key:kind,open:true},h('summary',null,({chat:'Chat requests',subagent:'Sub-agents',card:'Cards'})[kind]),...visible.filter(u=>u.kind===kind).map((u,i)=>h('div',{className:'hm-gantt-row',key:i,'data-active-s':u.active_s??'', 'data-tip':(u.title||'Task')+' · '+(u.level||'level not measured')+' · '+date(u.started_at)+' to '+date(unitEnd(u,b))},h('span',null,h('span',{className:'hm-gantt-title'},(u.title||'Untitled task').replace(/^(?:(?:Subagent|CONTEXT):\s*)+/i,'')),u.kind==='card'&&cardId(u)),h('div',{className:'hm-gantt-track'},h('div',{className:'hm-gantt-bar hm-level-'+(levelNames.includes(u.level)?u.level:'simple'),style:{left:(100*(u.started_at-ga)/(gb-ga))+'%',width:(100*(unitEnd(u,b)-u.started_at)/(gb-ga))+'%'}})),hasSession&&sessionButton(u))))),!showAll&&sorted.length>60&&h('button',{type:'button',className:'hm-expand',onClick:()=>setShowAll(true)},'Show all ('+number(sorted.length,0)+')')),
      only==='started'&&h('section',{className:'hm-box hm-section'},h('h3',null,'Started tasks'),h(Legend),h(Plot,{range,step,yticks:countTicks(maxCount),bucketTicks:buckets.map(([t])=>t),onSelect,chartProps:{'aria-label':'Started tasks by level'}},...buckets.flatMap(([t,v],i)=>{let bottom=200;return v.count.map((n,j)=>{const ht=200*n/maxCount;bottom-=ht;return h('rect',{key:i+'-'+j,x:slot(t,step,a,b).x,y:bottom,width:slot(t,step,a,b).width,height:ht,className:'hm-fill-'+j},h('title',null,tickLabel(t,step)+': '+plural(n,levelNames[j]+' task',levelNames[j]+' tasks')+' · median active time '+sec(median(v.durations))));});}),...bands(range,step,buckets.map(([t,v])=>[t,[tickLabel(t,step)+' · total: '+plural(v.count.reduce((x,y)=>x+y,0),'task','tasks'),...v.count.map((n,i)=>({n,label:levelNames[i]})).sort((x,y)=>y.n-x.n).map(o=>o.label+': '+o.n)].join('\n')]),slot))),
      only==='duration'&&h('section',{className:'hm-box hm-section'},h('h3',null,'Duration and cost'),h('p',{className:'hm-muted'},'Active time on a log scale · dot size: API-equivalent cost · circled: the 10 most expensive and the 10 longest'),h(Legend),h(DotsChart,{units,range,step,onSelect})));
  }
  function Figures({items}) {return h('div',{className:'hm-figures'},...items.map(([label,value,sub])=>h('div',{className:'hm-figure hm-static',key:label},h('span',null,label),h('strong',null,value),sub&&h('small',null,sub))));}
  const addCost=(a,b)=>b==null?a:(a??0)+b;
  function analyse(facts, window, filter, calendarEnd=window[1]) {
    facts=facts||{rows:[],models:[],projects:[]}; filter=filter||{};
    const rows=(facts.rows||[]).map(r=>({day:r[0],key:dayKey(r[0]),hour:r[1],at:localTime(dayKey(r[0]),r[1]),model:facts.models[r[2]],project:facts.projects[r[3]],input:r[4],output:r[5],read:r[6],write:r[7],cost:r[8],writeCost:r[9],sessions:r[10]}));
    const matches=(r,skip)=>((skip==='model'||!filter.model||r.model===filter.model)&&(skip==='project'||!filter.project||r.project===filter.project)&&(skip==='day'||!filter.day||r.key===filter.day));
    const inWindow=r=>r.at<window[1]&&r.at+3600>window[0]&&(!filter.day||r.key===filter.day);
    const tokens=r=>r.input+r.output+r.read+r.write;
    const group=(skip,key)=>{const map=new Map();for(const r of rows.filter(r=>matches(r,skip)&&inWindow(r))){const k=r[key];if(!map.has(k))map.set(k,{name:k,input:0,output:0,read:0,write:0,cost:null,writeCost:null,sessions:0,series:new Map()});const x=map.get(k);for(const field of ['input','output','read','write','sessions'])x[field]+=r[field];x.cost=addCost(x.cost,r.cost);x.writeCost=addCost(x.writeCost,r.writeCost);const t=window[1]-window[0]<=3*86400||filter.day?r.at:r.day, v=x.series.get(t)||[0,null];v[0]+=tokens(r);v[1]=addCost(v[1],r.cost);x.series.set(t,v);}return [...map.values()].map(x=>{const tokens=x.input+x.output+x.read+x.write,denom=x.input+x.read+x.write;return {...x,tokens,cache_reuse:denom?x.read/denom:null,cache_write_share:x.cost&&x.writeCost!=null?x.writeCost/x.cost:null,cost_per_million:tokens&&x.cost!=null?x.cost/tokens*1e6:null,daily:[...x.series].sort((a,b)=>a[0]-b[0]).map(([t,v])=>[t,...v])};}).sort((a,b)=>(b.cost??-1)-(a.cost??-1));};
    const selected=rows.filter(r=>matches(r)&&inWindow(r)),total={tokens:selected.length?selected.reduce((n,r)=>n+tokens(r),0):null,cost:selected.reduce((n,r)=>addCost(n,r.cost),null)};
    const models=group(null,'model'),projectGroups=group(null,'project'),projectTotal=projectGroups.reduce((n,p)=>addCost(n,p.cost),null),projects=projectGroups.map(p=>({...p,share:projectTotal&&p.cost!=null?p.cost/projectTotal:null}));
    const calRows=rows.filter(r=>matches(r,'day')), cal=new Map();for(const r of calRows){const v=cal.get(r.key)||{tokens:0,cost:null};v.tokens+=tokens(r);v.cost=addCost(v.cost,r.cost);cal.set(r.key,v);}
    const endKey=dayKey(calendarEnd-1),end=new Date(endKey+'T12:00:00Z');const calendar=Array.from({length:371},(_,i)=>{const d=new Date(end.getTime()-(370-i)*86400000),key=d.toISOString().slice(0,10),value=cal.get(key);return {key,at:localTime(key,12),tokens:value?.tokens||0,cost:value?.cost??null,active:!!value};});
    const hours=Array.from({length:24},(_,hour)=>{const rs=selected.filter(r=>r.hour===hour);return {hour,tokens:rs.reduce((n,r)=>n+tokens(r),0),cost:rs.reduce((n,r)=>addCost(n,r.cost),null)};});
    return {models,projects,projectTotal,calendar,hours,total};
  }
  // Calendar keys are civil dates; UTC here is only an arithmetic device, not the server zone.
  const shiftDay=(key,n)=>new Date(Date.parse(key+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  function Calendar({days,metric,selected,period,navigate}) {
    const last=days.at(-1)?.key;if(!last)return null;
    const dow=(new Date(last+'T00:00:00Z').getUTCDay()+6)%7, end=shiftDay(last,6-dow), start=shiftDay(end,-370), byKey=new Map(days.map(d=>[d.key,d]));
    const all=Array.from({length:371},(_,i)=>{const key=shiftDay(start,i);return byKey.get(key)||{key,active:false,tokens:0,cost:null};});
    const values=all.filter(d=>d.active&&d[metric]!=null&&d[metric]>0).map(d=>d[metric]).sort((a,b)=>a-b);
    const level=d=>{const v=d[metric];if(!d.active||v==null||v<=0||!values.length)return 0;return 1+[.25,.5,.75].filter(q=>v>values[Math.floor((values.length-1)*q)]).length;};
    const active=all.filter(d=>d.active), [focus,setFocus]=useState(selected||active.at(-1)?.key), ref=useRef(null);
    const current=dayKey(Date.now()/1000).slice(0,4), label=d=>date(localTime(d.key,12),{month:'short',day:'numeric',...(d.key.slice(0,4)!==current?{year:'numeric'}:{})})+': '+money(d.cost)+' · '+compact(d.tokens)+' tokens';
    const total=active.reduce((a,d)=>addCost(a,d[metric]),null), busiest=active.filter(d=>d[metric]!=null).sort((a,b)=>b[metric]-a[metric])[0], show=v=>metric==='cost'?money(v):compact(v)+' tokens';
    const weeks=Array.from({length:53},(_,i)=>all.slice(i*7,i*7+7));
    const keydown=(e,d)=>{const delta={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1}[e.key];if(!delta)return;e.preventDefault();let i=all.findIndex(x=>x.key===d.key)+delta;while(i>=0&&i<all.length&&!all[i].active)i+=delta;const target=all[i];if(target){setFocus(target.key);[...ref.current.querySelectorAll('[data-day="'+target.key+'"]')].find(n=>n.getClientRects().length)?.focus();}};
    const week=(w,i)=>h('div',{className:'hm-cal-week',key:w[0].key},...w.map(d=>{const inside=localTime(shiftDay(d.key,1))>period.start&&localTime(d.key)<period.end, cls='hm-cal-cell hm-cal-'+level(d)+(inside?' hm-cal-period':'');return d.active?h('button',{type:'button',key:d.key,className:cls,'data-day':d.key,'data-tip':label(d),'aria-label':label(d),'aria-pressed':selected===d.key,tabIndex:(focus||active.at(-1)?.key)===d.key?0:-1,onFocus:()=>setFocus(d.key),onKeyDown:e=>keydown(e,d),onClick:()=>navigate({day:selected===d.key?null:d.key,range:null})}):h('span',{key:d.key,className:cls,'aria-hidden':true});}));
    const band=(ws,id)=>h('div',{className:'hm-cal-band',key:id},h('div',{className:'hm-cal-weekdays','aria-hidden':true},...['Mon','','Wed','','Fri','',''].map((x,i)=>h('span',{key:i},id==='year'?x:x[0]))),h('div',{className:'hm-cal-weeks'},...ws.map((w,i)=>h('div',{className:'hm-cal-column',key:w[0].key},h('span',{className:'hm-cal-month'},w.some(d=>d.key.endsWith('-01'))?date(localTime(w.find(d=>d.key.endsWith('-01')).key,12),{month:'short'}):''),week(w,i)))));
    return h('section',{className:'hm-calendar',ref,'aria-label':'Usage calendar'},h('p',{className:'hm-cal-summary'},'Year total: '+show(total)+' · Busiest day: '+(busiest?date(localTime(busiest.key,12),{month:'short',day:'numeric'})+' ('+show(busiest[metric])+')':'not measured')),h('div',{className:'hm-cal-wide'},band(weeks,'year')),h('div',{className:'hm-cal-mobile'},...[weeks.slice(39),weeks.slice(26,39),weeks.slice(13,26),weeks.slice(0,13)].map((ws,i)=>band(ws,i))),h('div',{className:'hm-cal-legend'},'Less',...[0,1,2,3,4].map(i=>h('span',{key:i,className:'hm-cal-swatch hm-cal-'+i,'aria-hidden':true})),'More',h('span',{className:'hm-cal-period-key'},'Outlined: selected period')));
  }
  function SubagentTasks({sessions,filter}) {
    const [showAll,setShowAll]=useState(false);
    const tasks=sessions.filter(t=>t.subagents>0&&(!filter.model||t.model===filter.model)&&(!filter.project||t.project===filter.project)&&(!filter.day||t.started_at!=null&&dayKey(t.started_at)===filter.day));
    const visible=showAll?tasks:tasks.slice(0,20);
    const max=Math.max(0,...tasks.map(t=>t.total_cost_usd||0));
    return h('div',null,h('section',{id:'hm-subagent-tasks',className:'hm-box hm-section'},h('h3',null,'Cost with sub-agents'),h('p',{className:'hm-muted'},plural(tasks.length,'session','sessions')+' with sub-agents, ranked by total cost (own cost + sub-agents).'),h('p',{className:'hm-muted'},'■ Own cost　▧ Sub-agents'),tasks.length?visible.map((t,i)=>h('div',{className:'hm-task-bar',key:t.session_id||i},h('div',null,taskLabel(t.title),h('small',null,(t.profile||'not measured')+' · '+(t.model||'not measured')+' · '+plural(t.subagents,'sub-agent','sub-agents'))),h('div',{className:'hm-task-track','aria-hidden':true},h('span',{style:{width:(max&&t.own_cost_usd!=null?100*t.own_cost_usd/max:0)+'%'}}),h('span',{className:'hm-task-sub',style:{width:(max&&t.subagents_cost_usd!=null?100*t.subagents_cost_usd/max:0)+'%'}})),h('strong',null,money(t.total_cost_usd)),hasSession&&sessionButton(t))):h('p',{className:'hm-muted'},'No session with sub-agents matches these filters.'),!showAll&&tasks.length>20&&h('button',{type:'button',className:'hm-expand',onClick:()=>setShowAll(true)},'Show '+plural(tasks.length-20,'more session','more sessions')),h('details',null,h('summary',null,'See exact values'),h(Table,{head:[col('Session','session'),col('Profile','profile'),col('Model','model'),col('Own cost','own','num'),col('Sub-agents (number)','subagents','num'),col('Total','cost','num',{tip:'What these tokens would cost at API rates'}),...(hasSession?[col('Open session','sessionOpen','text',{sortable:false})]:[])],rows:tasks.map(t=>[val(taskLabel(t.title),t.title),val(t.profile||'not measured',t.profile),val(t.model||'not measured',t.model),costBar(t.own_cost_usd,max),num(t.subagents_cost_usd,money(t.subagents_cost_usd)+' ('+number(t.subagents,0)+')'),costBar(t.total_cost_usd,max),...(hasSession?[sessionButton(t)]:[])])}))));
  }
  const title=()=>h('h1',null,'Usage',h('span',{className:'hm-version','data-hm-version':VERSION},'v'+VERSION));
  function RackSkeleton(){const ref=useRef(null);useEffect(()=>{const runs=[...ref.current.querySelectorAll('.hm-glint')].map((n,i)=>animate(n,{transform:['translateX(-110%)','translateX(260%)']},{duration:2.4,delay:i*.12,repeat:Infinity,ease:'linear'}));return()=>runs.forEach(a=>a?.cancel());},[]);return h('div',{ref,className:'hm-rack-skeleton','aria-hidden':true},...[80,55,72,48].map((w,i)=>h('i',{key:i,className:'hm-sk',style:{width:w+'%',height:12}},h('b',{className:'hm-glint'}))));}
  function Rack({data,pending,selected,navigate,mobile}) {
    const [query,setQuery]=useState(''),[expanded,setExpanded]=useState(false), input=useRef(null);
    const focusSearch=()=>{if (!input.current || (window.innerWidth<=900)!==!!mobile) return; if (mobile) input.current.closest('.hm-mobile-project').open=true; input.current.focus();input.current.select();};
    useEffect(()=>{if(desktop && typeof pluginContext?.register==='function' && typeof sdk!=='undefined' && sdk.KEYBINDS_AREA){return pluginContext.register({id:'search',area:sdk.KEYBINDS_AREA,order:-1,data:{id:'hermes-metrics.search',category:'view',defaults:['mod+alt+k'],label:'Search a project (Usage)',run:focusSearch}});}const key=e=>{if((e.metaKey||e.ctrlKey)&&e.altKey&&!e.shiftKey&&e.code==='KeyK'&&(window.innerWidth<=900)===!!mobile){e.preventDefault();focusSearch();}};window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);},[]);
    const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('en');
    const all=data?.projects||[], matches=all.filter(p=>norm(p.name).includes(norm(query.trim()))), active=p=>!!(p.tasks||p.tokens||p.cost_usd);
    const groups=[matches.filter(p=>p.hermes_project&&active(p)),matches.filter(p=>!p.hermes_project&&active(p)),matches.filter(p=>!active(p))];
    let used=0;const limit=expanded||query?Infinity:5;
    const strip=p=>{const i=used++;return h('button',{key:p.name,type:'button',className:'hm-strip'+(i>=limit?' hm-mobile-hidden':''),title:p.name,'aria-current':selected===p.name?'page':undefined,onClick:()=>navigate({project:p.name})},h('strong',null,p.name),h('b',null,money(p.cost_usd)),counts(p.levels));};
    const counts=l=>h('span',{className:'hm-level-counts','aria-label':levelNames.map(level=>number(l?.[level],0)+' '+level).join(', ')},...levelNames.map(level=>h('span',{key:level,className:l?.[level]===0?'hm-zero':undefined,'aria-hidden':true},h(Level,{level}),h('b',null,l?.[level]==null?'–':l[level]<10000?number(l[level],0):compact(l[level])))));
    const mac=typeof navigator!=='undefined'&&/Mac/i.test((navigator.platform||'')+' '+(navigator.userAgent||''));
    const total=data?.levels_total;
    return h('nav',{className:'hm-rack','aria-label':'Projects'},
      !mobile&&title(),
      h('label',{className:'hm-rack-search'},h(Icon,{name:'search'}),h('input',{ref:input,type:'search',placeholder:'Project…','aria-label':'Search a project',value:query,onChange:e=>setQuery(e.target.value),onKeyDown:e=>{if(e.key==='Enter'&&matches.length){e.preventDefault();navigate({project:groups.flat()[0].name});}if(e.key==='Escape'){e.preventDefault();if(query)setQuery('');else input.current?.blur();}}}),h('kbd',null,mac?'⌥⌘K':'Ctrl+Alt+K')),
      h('button',{type:'button',className:'hm-strip hm-rack-home','aria-current':!selected?'page':undefined,onClick:()=>navigate({project:null})},h('strong',null,'Overview'),h('b',null,pending?'Calculating…':money(data?.overview?.cost_usd)),!pending&&total?h('span',{className:'hm-rack-figures'},...levelNames.map(level=>h('span',{key:level},h('b',null,total[level]==null?'–':total[level]<10000?number(total[level],0):compact(total[level])),h(Level,{level,text:true})))):null),
      pending?h('div',null,h('p',{role:'status'},'Calculating…'),h(RackSkeleton)):null,!pending&&Array.isArray(data?.projects)&&!matches.length?h('p',null,query?'No project matches.':'No project yet.'):null,
      h('div',{className:'hm-rack-groups'},groups[0].length?h('div',{className:'hm-rack-title'},'Projects'):null,...groups[0].map(strip),...groups.slice(1).map((g,i)=>g.length?h('details',{key:i,open:query?true:undefined},h('summary',{className:'hm-rack-title'},(i?'No activity in this period':'Other folders')+' ('+g.length+')'),...g.map(strip)):null)),
      !expanded&&matches.length>5&&!query?h('button',{type:'button',className:'hm-rack-more',onClick:()=>setExpanded(true)},'Show all '+number(matches.length,0)+' projects'):null);
  }
  function Page() {
    const [address,setAddress] = useState(readAddress);
    const [summary,setSummary] = useState(null);
    const [insights,setInsights] = useState(null);
    const [errors,setErrors] = useState({});
    const [outdated,setOutdated] = useState(false);
    const [busy,setBusy] = useState(true);
    const [retry,setRetry] = useState(0);
    const tipRef=useRef(null), rootRef=useRef(null);
    // Match the visible host pane, not the browser window (Desktop has its own scroller).
    useEffect(()=>{
      const root=rootRef.current; if(!root)return;
      let pane=root.parentElement;
      while(pane && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY)) pane=pane.parentElement;
      const fit=()=>root.style.setProperty('--hm-pane-h',(pane?.clientHeight || window.innerHeight)+'px');
      fit(); const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
      if(pane)observer?.observe(pane); window.addEventListener('resize',fit);
      return ()=>{observer?.disconnect();window.removeEventListener('resize',fit);};
    },[]);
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
    const blank={summary:d=>d.overview?.tasks==null,insights:d=>!d.facts?.rows?.length};
    useEffect(() => {
      let live = true, remaining = 2;
      const timers = [];
      setBusy(true);
      setErrors({});
      // A server still running the previous version of the plugin: say so and stop asking.
      const stop = () => { live = false; timers.forEach(clearTimeout); setOutdated(true); };
      const load = async (name,setter,initial=true) => {
        try {
          const result = await SDK.fetchJSON(API+name+'?days='+address.days);
          if (!live) return;
          if (result?.contract !== '1') return stop();
          setter(result);
          setErrors(old => ({...old,[name]:null}));
          if (result.warming) timers.push(setTimeout(() => load(name,setter,false),blank[name](result)?1000:5000));
        } catch (e) {
          if (!live) return;
          const message = String(e?.message || 'Could not read the data.');
          if (isMissing(e)) return stop();
          setter(null);
          setErrors(old => ({...old,[name]:message}));
        } finally { if (live && initial && --remaining===0) setBusy(false); }
      };
      load('summary',setSummary); load('insights',setInsights);
      return () => { live = false; timers.forEach(clearTimeout); };
    },[address.days,retry]);
    function navigate(next,back=zoomHistory,forward=zoomForward) {
      const value = {...address,...next};
      if (value.days !== address.days) { value.range=null; if (!Object.prototype.hasOwnProperty.call(next,'day')) value.day=null; back=[]; forward=[]; setZoomHistory([]); setZoomForward([]); }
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
    const sources={summary,insights};
    const pending=name=>!errors[name]&&(!sources[name]||(sources[name].warming&&blank[name](sources[name])));
    const failures=[...new Set(Object.values(sources).map(d=>d?.failure).filter(Boolean))];
    const notes=[...new Set(Object.values(sources).flatMap(d=>d?.errors||[]))].filter(e=>!failures.includes(e));
    const units = useMemo(() => unpack(summary?.task_columns,summary?.tasks),[summary]);
    const period = summary?.period || insights?.period || {start:0,end:1};
    const range = address.range ? [Math.max(period.start,address.range[0]),Math.min(period.end,address.range[1])] : [period.start,period.end];
    if (range[0]>=range[1]) { range[0]=period.start; range[1]=period.end; }
    if (address.day) {
      const next=shiftDay(address.day,1);
      range[0]=localTime(address.day); range[1]=localTime(next);
    }
    const scope = units.filter(u => (!address.project || u.project===address.project) && u.started_at>=range[0] && u.started_at<range[1] && (!address.day || dayKey(u.started_at)===address.day));
    const modelMatches = (actual,wanted) => !wanted || actual===wanted || (actual || '').toLowerCase().includes(wanted.toLowerCase());
    const filtered = scope.filter(u => modelMatches(u.model,address.model) && (!address.level || u.level===address.level) && (!address.type || u.kind===address.type) && (!address.q || shortTitle(u).toLocaleLowerCase('en').includes(address.q.toLocaleLowerCase('en'))));
    const sorted = filtered;
    const total = (list,key) => list.some(u=>u[key]!=null) ? list.reduce((n,u)=>n+(u[key]??0),0) : null;
    const cost=total(filtered,'cost_usd');
    const analysis=analyse(insights?.facts,range,address,period.end);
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
    const taskFilter = f => navigate({tab:'tasks',view:'list',model:f.model||null,project:f.project||null,level:f.level||null,type:f.kind||null,q:'',sort:'cost',dir:'desc'});
    const question={costs:'Where does the money go?',models:'Which model does which kind of task?',leads:'What should change first?',tasks:'What did each task cost?'};
    const controls = options.length ? h('div',{className:'hm-subviews',role:'group','aria-label':'Choose a view'},...options.map(([id,label])=>h('button',{key:id,type:'button','aria-pressed':view===id,onClick:()=>navigate({view:id})},label))) : null;
    const leads=insights?.leads||[], savings=leads.filter(p=>Number.isFinite(p.gain_usd)&&p.gain_usd>0), observations=leads.filter(p=>!Number.isFinite(p.gain_usd)||p.gain_usd<=0);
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
      content=h(Table,{head:[{label:'Model',key:'model'},{label:'Level',key:'level',type:'num',left:true},{label:'Tasks',key:'tasks',type:'num'},{label:'Cost',key:'cost',type:'num',tip:'What these tokens would cost at API rates'},{label:'Share of spend',key:'share',type:'num'},{label:'Tokens',key:'tokens',type:'num'}],rows:[...groups.values()].map(g=>({...g,cost:total(g.units,'cost_usd')})).sort((a,b)=>(b.cost??-1)-(a.cost??-1)).map(g=>{
        const c=g.cost;
        return [val(h('button',{type:'button',onClick:()=>taskFilter({model:g.model,level:g.level,project:address.project})},g.model||'not measured'),g.model),val(h(Level,{level:g.level}),levelNames.indexOf(g.level)<0?null:levelNames.indexOf(g.level)),num(g.units.length,number(g.units.length,0)),costBar(c,Math.max(0,...[...groups.values()].map(x=>total(x.units,'cost_usd')||0))),num(allCost&&c!=null?100*c/allCost:null,pct(allCost&&c!=null?100*c/allCost:null)),num(total(g.units,'tokens'),compact(total(g.units,'tokens')))];
      })});
    } else if (address.tab==='leads') {
      const periodWords=address.days===1?'24 hours':address.days+' days';
      answer=savings.length?plural(savings.length,'way','ways')+' to save about '+money(savings.reduce((n,p)=>n+p.gain_usd,0))+' in '+periodWords+'.':insights?.warming?'Still looking for savings.':'No estimated savings found for this period.';
      const list=items=>h('ol',{className:'hm-lead-list'},...items.map((p,i)=>{
        const f=p.filter||{}, project=f.project||address.project, count=units.filter(u=>(!project||u.project===project)&&modelMatches(u.model,f.model)&&(!f.level||u.level===f.level)&&(!f.kind||u.kind===f.kind)&&u.started_at>=range[0]&&u.started_at<range[1]&&(!address.day||dayKey(u.started_at)===address.day)).length;
        const known=!pending('summary')&&count>0, tasks=plural(count,'task','tasks');
        return h('li',{key:p.key||p.id+i},h('div',{className:'hm-lead-icon'},h(Icon,{name:p.id})),h('div',{className:'hm-lead-content'},h('small',null,'What it costs'),h('strong',null,f.level&&h(Level,{level:f.level}),' ',p.text),h('small',null,'What to change'),p.action&&h('p',null,p.action)),h('div',{className:'hm-lead-gain'},h('small',null,'What you save'),Number.isFinite(p.gain_usd)&&p.gain_usd>0?h(SDK.React.Fragment,null,h('strong',null,money(p.gain_usd)),h('span',null,'in '+periodWords+', estimated')):h('span',null,'Not estimated yet'),h('div',{className:'hm-lead-actions'},h('button',{type:'button','aria-label':known?'See the '+tasks:'See the tasks',onClick:()=>taskFilter({...f,project})},known?tasks:'Tasks'),insights?.fix&&h(FixButton,{lead:p,days:address.days,card:insights.fix.cards?.[p.key]}))));
      }));
      content=h('div',null,h('p',{className:'hm-muted'},'Dollars are API prices: on a subscription you save quota, not money.'),insights?.fix&&h('p',{className:'hm-muted'},'Fix me prepares a Kanban card for '+insights.fix.assignee+': you read it and choose the board before it is sent. The card looks for the cause, then asks you before changing a model, routing or a setting.'),savings.length>0&&list(savings),observations.length>0&&h('section',null,h('h3',null,'Worth checking'),list(observations)));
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
      if(view==='models') {const maxCost=Math.max(0,...models.map(m=>m.cost||0));detail=h(Table,{head:[col('Model','model'),col('Billing','billing'),costCol(),col('Cost per million','cpm','num'),col('Trend','trend','text',{sortable:false}),col('Cache reuse','reuse','num'),col('Cache writes, % of cost','writes','num'),col('Sessions','sessions','num'),col('Calls','calls','num'),col('Tokens','tokens','num'),col('Cached tokens','cached','num')],rows:models.map(m=>{const known=(summary?.models||[]).filter(x=>x.model===m.name),billing=[...new Set(known.map(x=>billings[x.billing]).filter(Boolean))].join(', ')||(pending('summary')?'Calculating…':null),calls=address.project||address.model||address.day||address.range||!known.length?null:known.reduce((n,x)=>n+(x.calls||0),0),i=series.indexOf(m.name),chip=i>=0?i:series.findIndex(x=>x.startsWith('Other ('));return [val(h('span',{className:'hm-model-name'},h('i',{className:'hm-series hm-chip hm-chip-'+Math.max(0,chip),'aria-hidden':true}),m.name),m.name),val(billing||'not measured',billing),costBar(m.cost,maxCost),num(m.cost_per_million,money(m.cost_per_million)),h('svg',{viewBox:'0 0 100 24',width:80,height:24,role:'img','aria-label':'Cost per million over time'},h('polyline',{fill:'none',stroke:'currentColor',strokeWidth:2,points:(()=>{const v=m.daily.map(([,t,c])=>t&&c!=null?c/t*1e6:null),max=Math.max(1,...v.filter(x=>x!=null));return v.map((x,i)=>x==null?null:(100*i/Math.max(1,v.length-1))+','+(24-x/max*22)).filter(Boolean).join(' ');})()})),num(m.cache_reuse,pct(m.cache_reuse==null?null:m.cache_reuse*100)),num(m.cache_write_share,pct(m.cache_write_share==null?null:m.cache_write_share*100)),num(m.sessions,number(m.sessions,0)),num(calls,pending('summary')?'Calculating…':number(calls,0)),num(m.tokens,compact(m.tokens)),num(m.read,compact(m.read))];})});}
      else if(view==='projects') {const maxCost=Math.max(0,...analysis.projects.map(p=>p.cost||0));detail=h(Table,{head:[col('Project','project'),costCol(),col('Share','share','num'),col('Tokens','tokens','num'),col('Sessions','sessions','num')],rows:analysis.projects.map(p=>[val(h('button',{type:'button',onClick:()=>navigate({project:p.name})},p.name),p.name),costBar(p.cost,maxCost),num(p.share,pct(p.share==null?null:p.share*100)),num(p.tokens,compact(p.tokens)),num(p.sessions,number(p.sessions,0))])});}
      else if(view==='calendar') detail=h(Calendar,{days:analysis.calendar,metric:address.metric,selected:address.day,period,navigate});
      else {const peak=Math.max(1,...analysis.hours.map(x=>x.cost||0));detail=h('div',{className:'hm-hours'},...analysis.hours.map(x=>h('div',{key:x.hour,tabIndex:0,title:String(x.hour).padStart(2,'0')+':00 · '+money(x.cost)+' · '+compact(x.tokens)+' tokens'},h('span',{style:{height:(100*(x.cost||0)/peak)+'%'}}),h('small',null,x.hour%3===0?x.hour+' h':''))));}
      content=!insights?.facts ? h('p',{role:errors.insights?'alert':'status'},errors.insights?'Cost data unavailable: '+errors.insights:'Loading cost data…') : h('div',null,costFigures,h('div',{className:'hm-subviews',role:'group','aria-label':'Metric'},...metrics.map(([id,label])=>h('button',{type:'button',key:id,'aria-pressed':address.metric===id,onClick:()=>navigate({metric:id})},label))),chart,controls,detail);
    } else {
      answer=plural(filtered.length,'task','tasks')+(!filtered.length?'.':cost==null?' · API-equivalent cost not measured.':' · API-equivalent cost: '+money(cost)+' in total, '+money(cost/filtered.filter(u=>u.cost_usd!=null).length)+' on average.');
      const select=(key,label,values)=>h('label',{key},label,h('select',{value:address[key]||'',onChange:e=>navigate({[key]:e.target.value||null})},h('option',{value:''},'All'),...values.filter(Boolean).map(v=>h('option',{key:v,value:v},key==='type'?kinds[v]||v:key==='level'?fmtLevel(v):v))));
      const filters=h('div',{className:'hm-task-filters'},select('type','Type',Object.keys(kinds)),select('level','Level',levelNames),select('model','Model',[...new Set([...scope.map(u=>u.model),address.model].filter(Boolean))].sort()),h('label',null,'Search',h('input',{type:'search',value:address.q,onChange:e=>navigate({q:e.target.value})})),null);
      if(view==='list') content=h('div',null,filters,filtered.length?h(Table,{head:[col('Task','task','text',{width:'32%'}),col('Type','type','text',{width:'8%'}),col('Level','level','num',{left:true,width:'6.5%'}),col('Model','model','text',{width:'12%'}),col('Tools','tools','num',{width:'6%'}),col('Calls','calls','num',{width:'6%'}),col('Duration','duration','num',{width:'9%'}),col('Tokens','tokens','num',{width:'7.5%'}),col('Started','date','num',{width:'8%'}),{...costCol(),width:'7%'},...(hasSession?[col('Open session','sessionOpen','text',{sortable:false})]:[])],sortKey:address.sort,sortDir:address.dir,onSort:(sort,dir)=>navigate({sort,dir}),rowGroups:sorted.map(u=>u.project),rows:sorted.map(u=>[val(h('div',{className:'hm-task-line'},taskLabel(u.title,shortTitle(u)),u.kind==='card'&&cardId(u)),u.title),val(kinds[u.kind]||'not measured',kinds[u.kind]),val(h(Level,{level:u.level}),levelNames.includes(u.level)?levelNames.indexOf(u.level):null),val(u.model||'not measured',u.model),num(u.tool_calls,number(u.tool_calls,0)),num(u.api_calls,number(u.api_calls,0)),num(u.active_s,sec(u.active_s)),num(u.tokens,compact(u.tokens)),num(u.started_at,date(u.started_at)),costBar(u.cost_usd,Math.max(0,...sorted.map(x=>x.cost_usd||0))),...(hasSession?[sessionButton(u)]:[])])}):h('p',null,'No task matches these filters.'));
      else if(view==='subagents') content=h(SubagentTasks,{sessions:(insights?.sessions||[]).filter(t=>t.started_at>=range[0]&&t.started_at<range[1]),filter:address});
      else if(view==='profiles') {const profiles=[...new Set(filtered.map(u=>u.profile||'not measured'))],max=Math.max(0,...profiles.map(p=>total(filtered.filter(u=>(u.profile||'not measured')===p),'cost_usd')||0));content=h(Table,{head:[col('Profile','profile'),col('Tasks','tasks','num'),col('Tokens','tokens','num'),costCol(),col('Median duration','duration','num')],rows:profiles.map(p=>{const list=filtered.filter(u=>(u.profile||'not measured')===p),t=total(list,'tokens'),c=total(list,'cost_usd'),d=median(list.map(u=>u.active_s));return [val(p,p==='not measured'?null:p),num(list.length,number(list.length,0)),num(t,compact(t)),costBar(c,max),num(d,sec(d))];})});}
      else content=h(WorkCharts,{units:filtered,range,only:view,onSelect:selectRange});
    }
    if(address.day&&(address.tab==='models'||address.tab==='tasks')&&localTime(shiftDay(address.day,1))<=period.start) {
      const label=date(localTime(address.day,12),{month:'short',day:'numeric'}), age=Math.ceil((Date.parse(dayKey(period.end-1)+'T00:00:00Z')-Date.parse(address.day+'T00:00:00Z'))/86400000)+1, next=[7,30,90].find(n=>n>address.days&&n>=age);
      answer=''; content=h('div',{className:'hm-outside'},h('p',null,label+' is outside the last '+(address.days===1?'24 hours':address.days+' days')+'.'),next?h('button',{type:'button',onClick:()=>navigate({days:next,day:address.day})},'Show the last '+next+' days'):h('p',null,(address.tab==='tasks'?'Tasks':'Models')+' are listed for the last 90 days only.'));
    }
    const needs=({costs:['insights'],models:['summary'],leads:['insights'],tasks:view==='subagents'?['insights','summary']:['summary']})[address.tab];
    const waiting=needs.filter(pending);
    const panelRef=useRef(null), arrived=useRef(null);
    const viewKey=address.tab+':'+view;
    useEffect(()=>{if(waiting.length||errors[needs[0]])return;if(arrived.current===viewKey)return;arrived.current=viewKey;const node=panelRef.current;if(!node)return;const runs=enter(node.querySelectorAll('.hm-figure,.hm-table tbody tr,.hm-lead-list li,.hm-task-bar'));const bars=[...node.querySelectorAll('.hm-plot-area svg rect[class*=hm-model-fill],.hm-plot-area svg rect[class*=hm-fill-],.hm-hours span')];bars.forEach((n,i)=>{const a=animate(n,{transform:['scaleY(0)','scaleY(1)']},{duration:.38,delay:Math.min(i*.012,.25),ease:'easeOut'});n.style.transformOrigin='center bottom';a?.finished.then(()=>{n.style.removeProperty('transform');n.style.removeProperty('transform-origin');});runs.push(a);});[...node.querySelectorAll('.hm-cal-column')].forEach((n,i)=>{const a=animate(n,{opacity:[0,1]},{duration:.3,delay:Math.min(i*.008,.3)});a?.finished.then(()=>n.style.removeProperty('opacity'));runs.push(a);});return()=>runs.forEach(a=>a?.cancel());},[viewKey,waiting.length>0,!!errors[needs[0]]]);
    const nextPeriod=[7,30,90].find(n=>n>address.days),hasFilters=!!(address.project||address.model||address.level||address.type||address.q||address.day||address.range);
    const emptyPeriod=address.tab==='costs'?insights?.facts&&!hasFilters&&now.tokens==null:address.tab==='models'||address.tab==='tasks'?summary&&summary.overview?.tasks===0:false;
    const outsideDay=address.day&&(address.tab==='models'||address.tab==='tasks')&&localTime(shiftDay(address.day,1))<=period.start;
    if(!waiting.length&&!errors[needs[0]]&&!outsideDay){
      if(emptyPeriod){answer='';content=h(Empty,{action:nextPeriod?'Show the last '+nextPeriod+' days':null,onClick:()=>navigate({days:nextPeriod})},'No usage recorded in the last '+(address.days===1?'24 hours':address.days+' days')+'.');}
      else if(address.tab==='models'&&!scope.length||address.tab==='costs'&&now.tokens==null&&hasFilters||address.tab==='tasks'&&!filtered.length&&hasFilters){answer='';content=h(Empty,{action:'Clear filters',onClick:()=>navigate({project:null,model:null,level:null,type:null,q:'',day:null,range:null})},address.tab==='tasks'?'No task matches these filters.':'No usage matches these filters.');}
      else if(address.tab==='tasks'&&!filtered.length){answer='';content=h(Empty,null,'No usage recorded in the last '+(address.days===1?'24 hours':address.days+' days')+'.');}
      else if(address.tab==='leads'&&!leads.length&&!insights?.warming){answer='';content=h(Empty,null,'No estimated savings found for this period.');}
    }
    if(errors[needs[0]]) {answer='';content=null;}
    else if(waiting.length) {
      answer='';
      content=h(Loading,{tab:address.tab,days:address.days,failure:waiting.some(name=>sources[name]?.failure)});
    }
    const stale=!waiting.length&&needs.some(name=>sources[name]?.period?.days!=null&&sources[name].period.days!==address.days);
    const refreshing=busy&&!waiting.length;
    const panelControls=address.tab!=='costs'||waiting.length||errors[needs[0]]?controls:null;
    function tabKey(e,index) {
      let next;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;
      e.preventDefault();changeTab(tabs[next][0]);document.getElementById('hm-tab-'+tabs[next][0])?.focus();
    }
    if(outdated) return h('main',{className:'hm-root'},h('div',{className:'hm-wrap'},h('p',{role:'alert'},'Restart Hermes to finish updating this page.')));
    return h('main',{className:'hm-root',ref:rootRef,onMouseMove:showTip,onMouseLeave:hideTip,onFocus:showTip,onBlur:hideTip},h('div',{role:'tooltip',className:'hm-tooltip',ref:tipRef,hidden:true}),h('div',{className:'hm-layout'},
      h('details',{className:'hm-mobile-project'},h('summary',null,'Project: '+(address.project||'All projects')),h(Rack,{data:summary,pending:pending('summary'),selected:address.project,navigate,mobile:true})),
      h('div',{className:'hm-desktop-project'},h(Rack,{data:summary,pending:pending('summary'),selected:address.project,navigate})),
      h('div',{className:'hm-wrap'},h('header',{className:'hm-header'},title(),h('p',{className:'hm-pane-title'},address.project||'All projects'),
        h('div',{className:'hm-header-controls'},h('div',{className:'hm-period','aria-label':'Period'},...[1,7,30,90].map(n=>h('button',{key:n,type:'button','aria-pressed':address.days===n,onClick:()=>navigate({days:n})},n===1?'24 h':n+' d'))),
        h('button',{type:'button',className:'hm-refresh'+(busy?' hm-refreshing':''),onClick:()=>setRetry(n=>n+1)},h(Icon,{name:'refresh'}),'Refresh'),h('span',{className:'hm-updated'},pending('summary')?'Calculating…':summary?.generated_at?'Updated at '+date(summary.generated_at,{hour:'2-digit',minute:'2-digit'}):''))),
        h('nav',{className:'hm-tabs',role:'tablist','aria-label':'Views'},...tabs.map(([id,label],i)=>h('button',{key:id,type:'button',role:'tab',id:'hm-tab-'+id,'aria-label':label+(id==='leads'&&savings.length?' '+savings.length:''),'aria-selected':address.tab===id,'aria-controls':'hm-panel',tabIndex:address.tab===id?0:-1,onKeyDown:e=>tabKey(e,i),onClick:()=>changeTab(id)},h(Icon,{name:id}),label,id==='leads'&&savings.length>0?h('span',{className:'hm-badge'},savings.length):null))),
        errors.summary&&h(Alert,{retry:()=>setRetry(n=>n+1)},'Could not load the task data: '+errors.summary+' '),failures.length>0&&h(Alert,null,failures.join(' · ')),notes.length>0&&h('p',{role:'note',className:'hm-muted'},notes.join(' · ')),
        (address.range||address.day)&&h('div',{className:'hm-zoom'},h('button',{type:'button',onClick:()=>navigate({range:null,day:null})},'Range: '+(address.day?date(localTime(address.day),{month:'short',day:'numeric',year:'numeric'}):date(range[0])+' – '+date(range[1]))+' ×'),address.range&&h('button',{type:'button',disabled:!zoomHistory.length,onClick:()=>moveZoom(true)},'← Back'),address.range&&h('button',{type:'button',disabled:!zoomForward.length,onClick:()=>moveZoom(false)},'Forward →')),
        h('section',{id:'hm-panel',role:'tabpanel','aria-labelledby':'hm-tab-'+address.tab,className:'hm-panel',ref:panelRef},refreshing&&h(BusyBar),refreshing&&h('span',{role:'status',className:'hm-sr'},'Loading figures...'),h('div',{className:stale?'hm-stale':undefined},h('h2',null,question[address.tab]),answer&&h('p',{className:'hm-answer'},answer),panelControls,
          errors.insights&&needs.includes('insights')&&h(Alert,{retry:errors.summary?null:()=>setRetry(n=>n+1)},'Could not load the cost data: '+errors.insights),content),
          h('details',{className:'hm-how'},h('summary',null,'How it is calculated'),h('p',null,({costs:'Costs are what the same tokens would cost at API rates; subscriptions are not billed per token. Tokens include input, output, cache reads and cache writes.',models:'Levels come from tool calls, active time and model calls. Costs are API-rate equivalents; subscriptions are not billed per token.',leads:'Savings are estimates at API rates from the usage recorded in this period. Each button opens the matching tasks.',tasks:'A task is a Kanban card, a sub-agent run or one chat request started in the selected period. Levels come from tool calls, active time and model calls.'})[address.tab]))))));
  }
  window.__HERMES_PLUGINS__.register('hermes-metrics',Page);
})();
