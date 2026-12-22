import {makePage,open,run,assert,tabButton} from './render.mjs';

const lead=(text,gain_usd)=>({id:'synthetic',text,action:'Check usage.',gain_usd,filter:{}});
await run([
  ...[false,true].map(desktop=>[(desktop?'desktop':'web')+' fix lifecycle and errors',async()=>{
    const server={fixDelay:300,edit:(name,data)=>{if(name==='insights'){data.leads=[{...lead('Fictional finding',12),key:'fictional-key'}];data.fix={assignee:'builder',cards:server.cards||{}};}}};
    const {page}=await makePage({desktop,server});
    try{await open(page,(desktop?'/#/usage?':'/?')+'tab=leads&days=7');
      for(const label of ['What it costs','What to change','What you save']) await page.getByText(label,{exact:true}).waitFor();
      assert.match(await page.locator('.hm-answer').innerText(),/in 7 days/);
      if(desktop) assert((await page.evaluate(()=>window.restCalls)).every(c=>JSON.stringify(c.options)==='{}'));
      const button=page.getByRole('button',{name:'Fix me'});await button.focus();await button.evaluate(b=>{b.click();b.click();});await page.getByText('Creating the card…').waitFor();await page.getByRole('link',{name:'Open the card'}).waitFor();
      assert.deepEqual(server.posts,[{method:'POST',body:{days:7,key:'fictional-key'}}]);assert.equal(await page.getByRole('link',{name:'Open the card'}).evaluate(e=>e===document.activeElement),true);await page.getByText('Queued',{exact:true}).waitFor();
      server.cards={'fictional-key':{board:'fictional',card_id:'card-1',status:'running'}};await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByText('In progress',{exact:true}).waitFor();
      await page.evaluate(()=>document.addEventListener('click',e=>e.preventDefault(),true));await page.getByRole('link',{name:'Open the card'}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('hermes.kanban.selectedBoard')),'fictional');
      if(desktop) assert.deepEqual((await page.evaluate(()=>window.restCalls)).find(c=>c.path==='/fix').options,{method:'POST',body:{days:7,key:'fictional-key'}});
    }finally{await page.close();}
  }]),
  ...[false,true].map(desktop=>[(desktop?'desktop':'web')+' fix failures and retry',async()=>{
    const server={fixStatus:500,edit:(name,data)=>{if(name==='insights'){data.leads=[{...lead('Fictional finding',12),key:'fictional-key'}];data.fix={assignee:'builder',cards:{}};}}};const {page}=await makePage({desktop,server});
    try{await open(page,(desktop?'/#/usage?':'/?')+'tab=leads');await page.getByRole('button',{name:'Fix me'}).click();await page.getByText('The card could not be created. Try again.').waitFor();server.fixStatus=404;await page.getByRole('button',{name:'Fix me'}).click();await page.getByText('This finding is no longer in the list. Refresh the page.').waitFor();server.fixStatus=null;await page.getByRole('button',{name:'Fix me'}).click();await page.getByRole('link',{name:'Open the card'}).waitFor();}finally{await page.close();}
  }]),
  ...[false,true].flatMap(desktop=>[1280,390].map(width=>[(desktop?'desktop':'web')+' finding layout '+width,async()=>{const server={edit:(name,data)=>{if(name==='insights'){data.leads=[{...lead('Fictional finding',12),key:'fictional-key'}];data.fix={assignee:'builder',cards:{}};}}};const {page}=await makePage({desktop,width,server});try{await open(page,(desktop?'/#/usage?':'/?')+'tab=leads');const b=page.getByRole('button',{name:'Fix me'});const d=await b.evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);const t=r.getBoundingClientRect(),b=el.getBoundingClientRect();return {x:Math.abs((t.left+t.right-b.left-b.right)/2),y:Math.abs((t.top+t.bottom-b.top-b.bottom)/2),overflow:document.documentElement.scrollWidth>innerWidth};});assert(d.x<=1.5&&d.y<=1.5&&!d.overflow,JSON.stringify(d));}finally{await page.close();}}])),
  ['fix hidden when unavailable',async()=>{const {page}=await makePage({server:{edit:(name,data)=>{if(name==='insights')data.fix=null;}}});try{await open(page,'/?tab=leads');assert.equal(await page.getByRole('button',{name:'Fix me'}).count(),0);}finally{await page.close();}}],
  ...[false,true].map(desktop=>[(desktop?'desktop':'web')+' separates quantified savings from observations',async()=>{
    const {page}=await makePage({desktop,server:{edit:(name,data)=>{if(name==='insights')data.leads=[lead('Saving A',20),lead('Saving B',2),lead('Observation',null)];}}});
    try{await open(page,desktop?'/#/usage?tab=leads':'/?tab=leads');
      assert.equal(await tabButton(page,'Savings').getAttribute('aria-label'),'Savings 2');
      assert.match(await page.locator('.hm-answer').innerText(),/^2 ways to save/);
      assert.equal(await page.getByRole('heading',{name:'Worth checking'}).count(),1);
      assert.match(await page.locator('#hm-panel').innerText(),/Saving A[\s\S]*Saving B[\s\S]*Worth checking[\s\S]*Observation/);
    }finally{await page.close();}
  }]),
  ['observations alone show zero savings without a badge',async()=>{
    const {page}=await makePage({server:{edit:(name,data)=>{if(name==='insights')data.leads=[lead('Observation',null),lead('Zero',0)];}}});
    try{await open(page,'/?tab=leads');assert.equal(await tabButton(page,'Savings').getAttribute('aria-label'),'Savings');
      assert.match(await page.locator('#hm-panel').innerText(),/No estimated savings found for this period\.[\s\S]*Worth checking[\s\S]*Observation/);
    }finally{await page.close();}
  }],
  ['entry animations finish in under half a second including stagger',async()=>{
    const {page}=await makePage();try{await open(page);for(const tab of ['Savings','Tasks']){
      await tabButton(page,tab).click();const timings=await page.locator('#hm-panel').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.effect.getKeyframes().some(k=>k.opacity!==undefined)).map(a=>a.effect.getComputedTiming().endTime));
      assert(timings.length>0,tab+' has entry animations');assert(timings.every(t=>t<500),tab+': '+timings);
    }}finally{await page.close();}
  }],
]);
