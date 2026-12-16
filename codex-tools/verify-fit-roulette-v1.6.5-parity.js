const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {loadPlaywright, serve, fixture, item} = require('./verify-fit-roulette-v1.6.2-ui.js');
const root = path.resolve(__dirname, '..');
const baseline = '9664351a12db301c27e59ba689acc87a658ac97e';
const original = execFileSync('git', ['show', `${baseline}:app.js`], {cwd:root, encoding:'utf8'});
const current = fs.readFileSync(path.join(root,'app.js'),'utf8');
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function instrument(code) {
  return code.replace('  if (window.__FIT_ROULETTE_TESTING__ === true) {', `
  const parityScore = scoreOutfit;
  scoreOutfit = function(items, occasion, options) {
    const score = parityScore(items, occasion, options);
    window.__scores.push([items.map(i=>i.id), occasion, options?.randomize !== false, String(score)]);
    return score;
  };
  window.__pool = () => rerollSession.candidates.map(c => [c.signature, c.score]);
  window.__cacheRetained = () => typeof generationScoringCache !== 'undefined' && generationScoringCache !== null;
  if (window.__FIT_ROULETTE_TESTING__ === true) {`);
}
function stateFor(kind) {
  const s=fixture();
  s.wardrobe=s.wardrobe.filter(i=>i.status==='available');
  s.wardrobe.find(i=>i.category==='shoes').subtype='sneakers';
  s.wardrobe.find(i=>i.category==='bottom').beltMode='optional';
  for(let i=0;i<3;i++) {
    s.wardrobe.push(item('sock'+i,'socks',{primaryColor:['navy','gray','white'][i]}));
    s.wardrobe.push(item('belt'+i,'belt',{primaryColor:['brown','black','navy'][i]}));
    s.wardrobe.push(item('layer'+i,'layer',{warmth:['light','medium','warm'][i]}));
  }
  if(kind==='rules')s.pairRelationships=[{type:'never',itemIds:['belt0','top-one']},{type:'prefer',itemIds:['sock1','top-two']}];
  if(kind==='bans')s.bannedCombos=[{itemIds:['top-one','bottom','shoes','sock0','belt0']}];
  if(kind==='missing')s.wardrobe=s.wardrobe.filter(i=>i.category!=='socks');
  if(kind==='missing-required')s.wardrobe=s.wardrobe.filter(i=>i.category!=='bottom');
  return s;
}
async function run(browser,url,code,seed,kind) {
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:359,height:800}});
  try {
    await context.route('**/*',route=> {
      const u=new URL(route.request().url());
      if(u.origin!==url)return route.abort();
      return u.pathname==='/app.js'?route.fulfill({contentType:'text/javascript',body:instrument(code)}):route.continue();
    });
    await context.addInitScript(({state,seed})=>{
      const NativeDate=Date;
      let clock=NativeDate.parse('2026-09-03T12:00:00Z'),calls=0;
      const crossDay=seed===8191;
      window.Date=class extends NativeDate {constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
      window.__FIT_ROULETTE_TESTING__=true;window.__FIT_ROULETTE_NOW__=()=>Date.now();
      window.__scores=[];window.__rng=[];
      Math.random=()=>{if(crossDay && ++calls===100)clock+=86400000;seed=(seed*1664525+1013904223)>>>0;window.__rng.push(seed);return seed/4294967296};
      localStorage.setItem('fitRoulette.v1',JSON.stringify(state));
      for(const key of ['schema4','schema5','schema5.import.parity'])localStorage.setItem('fitRoulette.v1.recovery.'+key,'protected-'+key);
    },{state:stateFor(kind),seed});
    const page=await context.newPage();await page.goto(url);await page.waitForFunction(()=>window.__fitRouletteTest);
    return await page.evaluate(async kind=>{
      const api=window.__fitRouletteTest;
      document.querySelector('#occasionSelect').value='casual';
      if(kind==='build-around')document.querySelector('#buildAroundSelect').value='top-two';
      const before=JSON.stringify(localStorage), results=[];
      for(const temperature of [null,0,25]) {
        if(kind==='normal' && temperature===25) {
          // A later generation must not reuse any prior source-state scores.
          const state=api.getState();
          state.wardrobe.find(i=>i.id==='top-one').primaryColor='red';
          state.wardrobe.find(i=>i.id==='top-two').preference='avoid';
          state.wardrobe.find(i=>i.id==='belt0').status='unavailable';
          state.pairRelationships=[{type:'never',itemIds:['sock0','top-one']}];
          state.history.push({id:'new-log',date:'2026-09-03T12:00:00',occasion:'casual',itemIds:['top-one','bottom'],itemSnapshots:[],source:'manual',note:'',context:null});
        }
        api.setContextSession({mode:'manual',manualTemperatureC:temperature,manualCondition:'clear',exposure:'outdoors'});
        for(const mode of ['generate','reroll']) {
          window.__scores=[];window.__rng=[];
          const outfit=await api.generateAndRender({mode});
          if(window.__cacheRetained())throw Error('Scoring cache escaped generation');
          results.push({scores:window.__scores,rng:window.__rng,pool:window.__pool(),selected:outfit.items?.map(i=>i.id),score:String(outfit.score),error:outfit.error});
        }
      }
      if(before!==JSON.stringify(localStorage))throw Error('Product/recovery storage mutated');
      return results;
    },kind);
  } finally {await context.close();}
}
(async()=>{
  const server=await serve();let browser;
  try {
    const pw=loadPlaywright();browser=await pw.chromium.launch({headless:true,executablePath:process.env.FIT_ROULETTE_BROWSER||pw.chromium.executablePath()});
    const url=`http://127.0.0.1:${server.address().port}`;let comparisons=0;
    for(const seed of [1,42,8191])for(const kind of ['normal','rules','bans','build-around','missing','missing-required']) {
      const a=await run(browser,url,original,seed,kind),b=await run(browser,url,current,seed,kind);
      assert.equal(digest(b),digest(a),`${kind}, seed ${seed}: scores/candidates/RNG/selection parity`);comparisons+=a.length;
    }
    console.log(JSON.stringify({ok:true,baseline,comparisons,seeds:3,contexts:3,storageAndRecoveryUnchanged:true}));
  } finally {await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
