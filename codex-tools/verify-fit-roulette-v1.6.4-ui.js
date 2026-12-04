const assert = require('node:assert/strict');
const path = require('node:path');
const {loadPlaywright, browserExecutable, serve, freshPage, item} = require('./verify-fit-roulette-v1.6.2-ui.js');

// Regression: auto-placement of a third child in a two-column grid moves
// Swap below the tile and squeezes the garment copy into the auto column.
async function verify(browser, url, width, enlarged, colorScheme) {
  const {context, page, issues, externalRequests} = await freshPage(browser, url, {width, colorScheme});
  try {
    if (enlarged) await page.evaluate(() => document.documentElement.style.fontSize = '24px');
    const before = await page.evaluate(() => JSON.stringify(localStorage));
    await page.locator('#occasionSelect').selectOption('casual');
    await page.locator('#generateBtn').click();
    await page.locator('#generationStatus').filter({hasText:/Fit ready/}).waitFor();
    await page.waitForFunction(() => {
      const card = document.querySelector('.result-card'), header = document.querySelector('.app-header');
      const y = card.getBoundingClientRect().top, bottom = header.getBoundingClientRect().bottom;
      // A short page may clamp scrolling at its bottom; heading visibility,
      // not an exact scroll position, is the user-facing contract.
      return y >= bottom && y + 48 < window.innerHeight;
    }, null, {timeout:5000});
    const belt = item('belt', 'belt', {name:'Belt'});
    await page.evaluate(belt => {
      const api = window.__fitRouletteTest;
      const items = api.getState().wardrobe.filter(i => ['top-one','bottom','shoes','layer'].includes(i.id));
      items.find(i => i.category === 'bottom').beltMode = 'optional';
      api.setCurrentOutfit({occasion:'casual',items:[...items,belt],automaticLayerId:'layer'});
      api.renderResult();
    }, belt);
    assert.equal(await page.locator('[data-result-action="remove-layer"]').count(), 1);
    assert.equal(await page.locator('[data-result-action="remove-belt"]').count(), 1);
    for (const long of [false,true]) {
      if (long) await page.evaluate(() => {
        const api=window.__fitRouletteTest, outfit=api.getCurrentOutfit();
        outfit.items[0].name='ExtraordinarilyLongUnbrokenGarmentName'.repeat(4);
        outfit.items[0].primaryColor='CustomUnclassifiedColorName'.repeat(5);
        api.renderResult();
      });
      const rows = await page.locator('.result-item').evaluateAll(nodes => nodes.map(row => {
        const rect = n => { const r=n.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}; };
        const tile=row.querySelector('.garment-tile'),copy=row.querySelector('.result-item-copy');
        return {row:rect(row),tile:rect(tile),copy:rect(copy),buttons:[...row.querySelectorAll('button')].map(rect),overflow:row.scrollWidth-row.clientWidth};
      }));
      for (const r of rows) {
        assert(r.copy.x > r.tile.x && r.copy.width > r.tile.width, 'Garment copy must have the flexible text column');
        assert(r.overflow <= 1, 'Result content must not overflow');
        for (const b of r.buttons) assert(b.x >= r.row.x && b.right <= r.row.right+1 && b.height>=44, 'Contained usable action');
        if (r.buttons.length===1) assert(r.buttons[0].y < r.copy.bottom && r.buttons[0].bottom > r.copy.y, 'Single Swap stays beside garment');
        if (r.buttons.length===2) assert(Math.abs(r.buttons[0].y-r.buttons[1].y)<1, 'Layer/Belt actions share one action row');
        if (!long && !enlarged && r.buttons.length===1) assert(r.row.height<130, 'Ordinary result row remains compact');
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true);
      if(process.env.FIT_ROULETTE_EVIDENCE_DIR) await page.locator('.result-card').screenshot({path:path.join(process.env.FIT_ROULETTE_EVIDENCE_DIR,`result-${width}-${colorScheme}-${enlarged?'large':'normal'}-${long?'long':'short'}.png`)});
    }
    await page.keyboard.press('Tab');
    const action=page.locator('[data-result-action="swap"]').first(); await action.focus();
    assert.notEqual(await action.evaluate(n=>getComputedStyle(n).outlineStyle),'none');
    await page.keyboard.press('Enter'); await page.locator('#swapDialog').waitFor({state:'visible'}); await page.keyboard.press('Escape');
    assert.equal(await action.evaluate(n=>n===document.activeElement),true);
    assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before);
    assert.deepEqual(issues,[]); assert.deepEqual(externalRequests,[]);
    return {width,enlarged,colorScheme,layout:true,scroll:true,keyboard:true,storageUnchanged:true};
  } finally {await context.close();}
}
(async()=>{
  const server=await serve(), browser=await loadPlaywright().chromium.launch({executablePath:browserExecutable(),headless:true});
  try { const results=[]; for(const width of [320,359,768,1280]) for(const enlarged of [false,true]) for(const colorScheme of ['light','dark']) results.push(await verify(browser,`http://127.0.0.1:${server.address().port}/`,width,enlarged,colorScheme)); console.log(JSON.stringify({ok:true,results})); }
  finally {await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
