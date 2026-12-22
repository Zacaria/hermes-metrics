import {makePage,open,run,assert} from './render.mjs';
const views={Modèles:['Cartes Kanban','Toutes les unités'],Pistes:[],Routage:['Bilan','Par modèle','Évolution','Avant et après','Santé'],Coût:['Par modèle','Par projet','Calendrier','Heures'],Fluidité:['Objectifs','Sessions parallèles','Autorisations'],Tâches:['Liste','Cartes livrées','Avec sous-agents','Chronologie','Durée et coût','Unités lancées','Par profil']};
async function cold(width,desktop=false){
 const {page,errors}=await makePage({width,desktop,cold:true});
 try {
  await open(page,desktop?'/#/consommation?periode=7':'/?periode=7');
  if(width===390) await page.locator('.hm-mobile-project > summary').click();
  const rack=page.locator(width===390?'.hm-mobile-project .hm-rack':'.hm-desktop-project .hm-rack');
  assert.match(await rack.innerText(),/Calcul en cours/);
  for(const [tab,subviews] of Object.entries(views)){
   await page.getByRole('tab',{name:tab,exact:true}).click();
   for(const sub of [null,...subviews]){
    if(sub) await page.locator('#hm-panel').getByRole('button',{name:sub,exact:true}).click();
    assert.match(await page.locator('#hm-panel').innerText(),/Calcul en cours/,`${tab} ${sub}`);
    assert.doesNotMatch(await page.locator('main').innerText(),/Aucun projet ne correspond|Aucune piste disponible|0 simples|0 unités/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   }
  }
  assert.deepEqual(errors,[]);
 } finally {await page.close();}
}
await run([
 ['cold 1280',()=>cold(1280)],['cold 390',()=>cold(390)],['cold desktop',()=>cold(1280,true)],
 ['polling reaches ready without click',async()=>{const state={cold:true}, {page}=await makePage({cold:state});try{await open(page);await page.locator('#hm-panel .hm-pending').waitFor();state.ready=true;await page.locator('#hm-panel .hm-pending').waitFor({state:'detached',timeout:12000});assert.match(await page.locator('#hm-panel').innerText(),/modèle|niveau/i);}finally{await page.close();}}],
 ['stale filled stays visible',async()=>{const {page}=await makePage({cold:{stale:true}});try{await open(page);await page.waitForTimeout(300);assert.equal(await page.locator('#hm-panel .hm-pending').count(),0);assert.doesNotMatch(await page.locator('.hm-desktop-project .hm-rack').innerText(),/Calcul en cours/);}finally{await page.close();}}],
 ['failure once and retry polls',async()=>{const msg='Le calcul a échoué (RuntimeError : test). Nouvel essai automatique.',state={cold:true,failure:msg}, {page}=await makePage({cold:state});try{await open(page);await page.getByRole('alert').getByText(msg).waitFor();assert.equal(await page.getByRole('alert').count(),1);assert.match(await page.locator('#hm-panel').innerText(),/Aucun chiffre/);state.failure=null;state.ready=true;await page.locator('#hm-panel .hm-pending').waitFor({state:'detached',timeout:12000});assert.equal(await page.getByRole('alert').count(),0);}finally{await page.close();}}]
]);
