const assert = require('node:assert/strict');
const path = require('node:path');
const {loadPlaywright, browserExecutable, serve, freshPage, item} = require('./verify-fit-roulette-v1.6.2-ui.js');

// Regression: in v1.6.3 the garment name was squeezed and its controls wrapped.
// v2.0 draws the outfit beside a list, so the contract is now: the figure and
// the list never overlap, nothing overflows, and every piece stays usable.
async function verify(browser, url, width, enlarged, colorScheme) {
  const {context, page, issues, externalRequests} = await freshPage(browser, url, {width, colorScheme});
  try {
    if (enlarged) await page.evaluate(() => document.documentElement.style.fontSize = '24px');
    const closet = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key]) => key.startsWith('fitRoulette.v1')).sort()));
    const before = await closet();
    await page.locator('#rerollBtn').waitFor({state:'visible'});
    const belt = item('belt', 'belt', {name:'Belt'});
    await page.evaluate(belt => {
      const api = window.__fitRouletteTest;
      const items = api.getState().wardrobe.filter(i => ['top-one','bottom','shoes','layer'].includes(i.id));
      items.find(i => i.category === 'bottom').beltMode = 'optional';
      api.getState().wardrobe.push(belt);
      api.setCurrentOutfit({occasion:'casual',items:[...items,belt],topId:'top-one',midId:'',shellId:'layer',automaticLayerId:'layer',buildAroundId:''});
      api.renderResult();
    }, belt);
    for (const long of [false,true]) {
      if (long) await page.evaluate(() => {
        const api=window.__fitRouletteTest, outfit=api.getCurrentOutfit();
        outfit.items[0].name='ExtraordinarilyLongUnbrokenGarmentName'.repeat(3);
        api.renderResult();
      });
      const layout = await page.evaluate(() => {
        const rect = n => { const r=n.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}; };
        const stage=document.querySelector('#stage');
        return {stage:rect(stage),figure:rect(document.querySelector('.stage-figure')),list:rect(document.querySelector('.result-list')),
          rows:[...document.querySelectorAll('.result-item')].map(row => ({row:rect(row),button:rect(row.querySelector('button')),name:rect(row.querySelector('.item-name')),overflow:row.scrollWidth-row.clientWidth}))};
      });
      assert.equal(layout.rows.length, 5);
      assert(layout.figure.right <= layout.list.x + 1, 'The figure and the list must not overlap');
      assert(layout.figure.height > 120 && layout.figure.width > 90, 'The figure must stay large enough to read');
      for (const r of layout.rows) {
        assert(r.overflow <= 1, 'Piece names must not overflow');
        assert(r.name.right <= layout.stage.right + 1, 'Piece names must stay on the stage');
        assert(r.button.height >= 34 && r.button.width >= 90, 'Every piece needs a usable target');
      }
      if (!long) assert(layout.rows.every(r => r.row.bottom <= layout.stage.bottom + 1), 'Ordinary outfits fit on the stage');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true);
      if(process.env.FIT_ROULETTE_EVIDENCE_DIR) await page.locator('#stage').screenshot({path:path.join(process.env.FIT_ROULETTE_EVIDENCE_DIR,`stage-${width}-${colorScheme}-${enlarged?'large':'normal'}-${long?'long':'short'}.png`)});
    }
    // "Wear it" and every reason are reachable above the tab bar.
    for (const selector of ['#logBtn','[data-reason="dislike"]']) {
      const target = page.locator(selector);
      await target.scrollIntoViewIfNeeded();
      await page.evaluate(selector => { const n=document.querySelector(selector), b=n.getBoundingClientRect(), bar=document.querySelector('.tabbar').getBoundingClientRect(); if (b.bottom > bar.top) scrollBy(0, b.bottom - bar.top + 8); }, selector);
      assert.equal(await page.evaluate(selector => { const n=document.querySelector(selector), b=n.getBoundingClientRect(); return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest(selector)===n; }, selector), true, `${selector} must be reachable`);
      assert((await target.boundingBox()).height >= 44);
    }
    await page.evaluate(() => scrollTo(0,0));
    await page.keyboard.press('Tab');
    const action=page.locator('[data-item-id="layer"][data-result-action="swap"]'); await action.focus();
    assert.notEqual(await action.evaluate(n=>getComputedStyle(n).outlineStyle),'none');
    await page.keyboard.press('Enter'); await page.locator('#swapDialog').waitFor({state:'visible'});
    assert.equal(await page.locator('[data-piece-action="remove"]').count(), 1, 'A layer can be left out');
    await page.keyboard.press('Escape');
    assert.equal(await action.evaluate(n=>n===document.activeElement),true);
    assert.equal(await closet(),before);
    assert.deepEqual(issues,[]); assert.deepEqual(externalRequests,[]);
    return {width,enlarged,colorScheme,layout:true,reachable:true,keyboard:true,closetUnchanged:true};
  } finally {await context.close();}
}
(async()=>{
  const {chromium}=loadPlaywright(), server=await serve();
  const browser=await chromium.launch({executablePath:browserExecutable(),headless:true});
  try {
    const url=`http://127.0.0.1:${server.address().port}/`, results=[];
    for(const width of [320,359,768,1280]) for(const enlarged of [false,true]) for(const colorScheme of ['light','dark']) results.push(await verify(browser,url,width,enlarged,colorScheme));
    console.log(JSON.stringify({ok:true,results}));
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
