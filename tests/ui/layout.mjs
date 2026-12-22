import {makePage,open,run,assert,units,tabButton} from './render.mjs';

await run([...[1280,390].map(width=>[`desktop bundle: layout and actions at ${width}`,async()=>{
  const {page,errors,requests}=await makePage({width,desktop:true});
  try {
    await open(page,'/#/usage?tab=tasks');
    const refresh=page.getByRole('button',{name:'Refresh',exact:true});
    assert.equal(await refresh.locator('xpath=ancestor::header').count(),1);
    const before=requests.length; await refresh.click(); await page.waitForFunction(n=>window.performance.getEntriesByType('resource').length>=0, before);
    await page.waitForTimeout(100); assert.ok(requests.length>=before+2);
    const rack=width===1280?page.locator('.hm-desktop-project .hm-rack'):page.locator('.hm-mobile-project .hm-rack');
    if(width===390) await page.locator('.hm-mobile-project > summary').click();
    const input=rack.getByLabel('Search a project'); await input.fill('lantern'); await input.press('Enter');
    assert.equal(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('project'),'Lantern Notes');
    await rack.getByRole('button',{name:/^Overview/}).click(); await input.fill('');
    if(width===390) await page.locator('.hm-mobile-project > summary').click();
    const expand=page.locator('#hm-panel .hm-expand'); if(await expand.count()) await expand.click();
    const groups=page.locator('#hm-panel .hm-task-group'); assert.ok(await groups.count()>1);
    const seen=await groups.evaluateAll(nodes=>nodes.map(n=>({name:n.getAttribute('aria-label'),titles:[...n.querySelectorAll('tr:not(.hm-group-heading) td:first-child')].map(x=>x.textContent)})));
    for(const group of seen) for(const title of group.titles) assert.ok(units.some(u=>(u.project||'No project')===group.name && title.includes(u.title)),group.name+': '+title);
    const session=page.getByRole('button',{name:'Open session'}).first();
    assert.equal(await session.locator('xpath=ancestor::td').count(),1); await session.click(); assert.ok(await page.evaluate(()=>window.openedSession));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:process.env.TMPDIR+'/usage-layout-'+width+'.png'});
  } finally {await page.close();}
}]),['desktop rack uses available host pane height',async()=>{
  const {page}=await makePage({desktop:true,hostHeight:650});try{
    await open(page,'/#/usage?tab=tasks');
    const size=await page.locator('.hm-desktop-project .hm-rack').evaluate(e=>({height:e.getBoundingClientRect().height,overflow:getComputedStyle(e).overflowY}));
    assert.ok(size.height>=620&&size.height<=650,JSON.stringify(size)); assert.equal(size.overflow,'auto');
  }finally{await page.close();}
}]]);
