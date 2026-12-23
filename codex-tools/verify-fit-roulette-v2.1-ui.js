const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadPlaywright, serve } = require("./verify-fit-roulette-v1.6.2-ui.js");
const { fixture, item, log, NOW } = require("./verify-fit-roulette-v2.1-replay.js");
const Signals = require("../signals.js");
const evidence = process.env.FIT_ROULETTE_EVIDENCE_DIR;
const bytes = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map((key) => [key, localStorage.getItem(key)])));
async function open(browser, url, state, config) {
  const context = await browser.newContext({ viewport: { width: config.width, height: 900 }, colorScheme: config.theme, reducedMotion: config.motion || "reduce", forcedColors: config.forced || "none" });
  await context.addInitScript((state) => {
    window.__FIT_ROULETTE_TESTING__ = true;
    if (!localStorage.getItem("fitRoulette.v1")) {
      localStorage.setItem("fitRoulette.v1", JSON.stringify(state));
      for (const key of ["schema4", "schema5", "schema5.import.synthetic"]) localStorage.setItem(`fitRoulette.v1.recovery.${key}`, `original bytes ${key}`);
    }
    window.__locationCalls = 0;
    navigator.geolocation.getCurrentPosition = () => { window.__locationCalls++; throw Error("Location is forbidden in Replay verification"); };
    if (navigator.permissions) navigator.permissions.query = async () => ({ state: "denied" });
  }, state);
  const page = await context.newPage();
  const issues = [];
  page.on("pageerror", (error) => issues.push(error.message));
  page.on("console", (message) => { if (["warning", "error"].includes(message.type())) issues.push(message.text()); });
  await page.route("**/*", (route) => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : (issues.push(`External request: ${route.request().url()}`), route.abort()));
  await page.clock.setFixedTime(NOW);
  await page.goto(url, { waitUntil: "load" });
  // A reload during WebKit's first install can interrupt the shell fetches.
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state), "activated");
  // v2.0's initial pending-outfit restore clears today.seen once. Establish
  // that existing lifecycle baseline before testing Replay and later reloads.
  // Primary/recovery bytes must also survive that first restore unchanged.
  const initial = await bytes(page);
  await page.reload({ waitUntil: "load" });
  const restored = await bytes(page);
  for (const key of Object.keys(initial).filter((key) => key !== "fitRoulette.signals.v1")) assert.equal(restored[key], initial[key]);
  // Let the picker's scheduled startup job finish before entering Insights.
  await page.waitForFunction(() => {
    const signals = window.__fitRouletteTest.getSignals();
    return !signals.events.length || Boolean(signals.taste);
  });
  // The existing picker normalizes weights and rates on startup. Check its
  // exact storage contract before entering Insights, then require raw bytes.
  const learned = await bytes(page);
  await page.reload({ waitUntil: "load" });
  const before = await bytes(page);
  for (const [key, value] of Object.entries(learned)) {
    if (key === "fitRoulette.signals.v1") assert.equal(before[key], JSON.stringify(Signals.normalize(JSON.parse(value))));
    else assert.equal(before[key], value);
  }
  assert.equal(await page.locator("#closetReplay .replay-score").count(), 0);
  const beforeState = await page.evaluate(() => JSON.stringify({ state: window.__fitRouletteTest.getState(), outfit: window.__fitRouletteTest.getCurrentOutfit(), signals: window.__fitRouletteTest.getSignals() }));
  await page.locator('[data-screen="history"]').click();
  await page.locator('[data-segment="insights"]:visible').click();
  if (config.largeText) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.waitForTimeout(300);
  return { context, page, issues, before, beforeState };
}
async function check(browser, server, engine, config, state = fixture()) {
  const url = `http://127.0.0.1:${server.address().port}/`;
  const { context, page, issues, before, beforeState } = await open(browser, url, state, config);
  try {
    const text = await page.locator("#closetReplay").innerText();
    assert(text.includes("Closet Score") && text.includes("Closet Personality") && text.includes("Last 7 local days"));
    assert(!/never worn|you need to buy|closet grade/i.test(text));
    assert.equal(await page.locator(".replay-library").getAttribute("open"), null);
    assert.equal(await page.locator("#closetReplay img").count(), 0, "Saved image URLs must not make remote requests.");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflow, false, `${engine}/${config.name}: horizontal overflow`);
    if (config.largeText) {
      // The native Build Around menu used to overflow with wider fonts in
      // WebKit, even when the default Windows font fit the same viewport.
      for (const family of ["Verdana, sans-serif", "monospace"]) {
        const style = await page.addStyleTag({ content: `html { font-family: ${family} !important; }` });
        const widths = await page.evaluate(() => {
          const field = document.querySelector(".insights-build-around-field");
          return [document.documentElement.scrollWidth - innerWidth, field.scrollWidth - field.clientWidth];
        });
        assert(widths.every((delta) => delta <= 0), `${engine} ${family} overflow (page, field): ${widths}`);
        await style.evaluate((node) => node.remove());
      }
    }
    if (await page.locator('[data-replay-step="1"]').isVisible()) {
      const old = await page.locator("#replayExample").textContent();
      await page.locator('[data-replay-step="1"]').focus();
      await page.keyboard.press("Enter");
      assert.notEqual(await page.locator("#replayExample").textContent(), old);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.replayStep), "1", "Next keeps keyboard focus.");
      const ring = await page.locator('[data-replay-step="1"]').evaluate((node) => getComputedStyle(node).outlineStyle);
      assert.notEqual(ring, "none");
      await page.locator('[data-replay-step="-1"]').click();
      assert.equal(await page.locator("#replayExample").textContent(), old);
      assert.equal(await page.locator(".replay-looks .replay-changed").count(), 2);
      assert.equal(await page.locator(".replay-art[aria-hidden=true]").count(), 6);
    }
    await page.locator(".replay-method > summary").focus();
    await page.keyboard.press("Enter");
    assert(await page.locator(".replay-method[open]").count());
    await page.keyboard.press("Enter");
    if (evidence) {
      await page.evaluate(() => document.activeElement.blur());
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(evidence, `${engine}-view-${config.name}.png`) });
      await page.screenshot({ path: path.join(evidence, `${engine}-${config.name}.png`), fullPage: true });
    }
    const score = await page.locator(".replay-score").allTextContents();
    assert.deepEqual(score, /^(empty|broken|sparse)-/.test(config.name) ? [] : ["100%"]);
    assert(await page.evaluate(() => {
      const title = document.querySelector("#screenTitle").getBoundingClientRect();
      const actions = document.querySelector(".header-actions").getBoundingClientRect();
      return title.right <= actions.left || title.bottom <= actions.top;
    }), "Header actions must not cover the Insights title.");
    await page.locator(".insights-disclosure").nth(2).locator("summary").first().click();
    await page.locator("#insightsRangeSelect").selectOption("30");
    assert.deepEqual(await page.locator(".replay-score").allTextContents(), score, "Replay ignores the older activity range.");
    await page.locator(".replay-library > summary").click();
    assert(await page.locator("#insightsHero").isVisible());
    if (config.name === "normal-359-light") {
      await page.locator("#runCoverageBtn").click();
      await page.waitForFunction(() => /complete/.test(document.querySelector("#coverageStatus").textContent));
      await page.locator("#runEvaluationBtn").click();
      await page.waitForFunction(() => /complete/.test(document.querySelector("#evaluationStatus").textContent));
    }
    assert.deepEqual(await bytes(page), before, "Insights writes no primary, recovery or picker record bytes.");
    assert.equal(await page.evaluate(() => JSON.stringify({ state: window.__fitRouletteTest.getState(), outfit: window.__fitRouletteTest.getCurrentOutfit(), signals: window.__fitRouletteTest.getSignals() })), beforeState);
    assert.equal(await page.evaluate(() => window.__locationCalls), 0);
    if (config.name === "normal-359-light") {
      await page.locator('[data-screen="generate"]').click();
      await page.reload({ waitUntil: "load" });
      assert.deepEqual(await bytes(page), before, "Reload preserves the same primary/recovery/picker bytes.");
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      await page.reload();
      assert(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)));
      await page.unroute("**/*");
      // Windows WebKit's simulated offline mode can reject navigation before
      // the worker runs. Disconnect the actual origin in both engines.
      const port = server.address().port;
      const closed = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      await closed;
      try {
        if (engine === "chromium") await context.setOffline(true);
        await assert.rejects(fetch(url), "The test origin must be unreachable.");
        await page.reload();
        await page.locator('[data-screen="history"]').click();
        await page.locator('[data-segment="insights"]:visible').click();
        assert.deepEqual(await page.locator(".replay-score").allTextContents(), score);
        assert.deepEqual(await bytes(page), before, "True offline replay does not write storage.");
      } finally {
        await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
      }
    }
    assert.deepEqual(issues, []);
    console.log(`PASS ${engine}/${config.name}: interaction, reflow, read-only storage/state, no external requests`);
  } finally { await context.close(); }
}
async function verify() {
  if (evidence) fs.mkdirSync(evidence, { recursive: true });
  const server = await serve();
  const { chromium, webkit } = loadPlaywright();
  try {
    for (const [engine, type] of [["chromium", chromium], ["webkit", webkit]]) {
      const browser = await type.launch({ headless: true });
      try {
        for (const config of [
          { name: "normal-359-light", width: 359, theme: "light" },
          { name: "normal-320-dark", width: 320, theme: "dark" },
          { name: "normal-tablet-light", width: 768, theme: "light", motion: "no-preference" },
          { name: "normal-desktop-dark", width: 1280, theme: "dark" },
          { name: "enlarged-320-light", width: 320, theme: "light", largeText: true },
          { name: "forced-359-dark", width: 359, theme: "dark", forced: "active" }
        ]) await check(browser, server, engine, config);
        if (engine === "chromium") {
          for (const mode of ["empty", "sparse", "broken", "long", "large", "layers"]) {
            const state = fixture();
            if (mode === "empty") { state.wardrobe = []; state.history = []; }
            if (mode === "sparse") state.history = state.history.slice(0, 1);
            if (mode === "broken") state.history.forEach((entry) => entry.itemIds.push("missing"));
            if (mode === "large") state.history = Array.from({ length: 2400 }, (_, i) => ({ ...state.history[i % 3], id: `large${i}`,
              itemSnapshots: state.history[i % 3].itemSnapshots.map(({ id, name, category, subtype, primaryColor, pattern, layerRoles }) => ({ id, name, category, subtype, primaryColor, pattern, layerRoles })) }));
            if (mode === "long") state.history.forEach((entry) => entry.itemSnapshots.forEach((value) => { value.name = "LongSavedNameWithoutSpaces".repeat(4); value.primaryColor = "Custom Midnight Apricot"; value.pattern = "striped"; }));
            if (mode === "layers") { state.wardrobe.push(item("outer", "layer"), item("mid", "top", { layerRoles: ["mid"] })); state.history[0] = log(state, ["t1", "b1", "s1", "mid", "outer"], "2026-12-18", "layered"); }
            await check(browser, server, engine, { name: `${mode}-359`, width: 359, theme: "light" }, state);
          }
        }
      } finally { await browser.close(); }
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
}
if (require.main === module) verify().catch((error) => { console.error(error); process.exitCode = 1; });
