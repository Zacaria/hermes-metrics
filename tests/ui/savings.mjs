import {makePage,open,run,assert,tabButton} from './render.mjs';

const lead=(text,gain_usd)=>({id:'synthetic',text,action:'Check usage.',gain_usd,filter:{}});
await run([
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
