// The Today screen in real browsers: ready on open, one tap to wear, one tap to
// say why not, and nothing written to the closet until you wear something.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { loadPlaywright, browserExecutable, serve } = require("./verify-fit-roulette-v1.6.2-ui.js");
const SmartCloset = require("../smart-closet.js");
const { auditCloset } = require("./simulate-outfits.js");

const EVIDENCE = process.env.FIT_ROULETTE_EVIDENCE_DIR;
// Mocked weather needs the service worker out of the way, or requests bypass the mock.
const at = (hour, dayOffset = 0) => { const date = new Date(); date.setDate(date.getDate() + dayOffset); date.setHours(hour, 5, 0, 0); return date; };

function forecast(now, feels, { wetFrom = 99, fetchedAt = now } = {}) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const hours = Array.from({ length: 48 }, (_, index) => new Date(start.getTime() + index * 3600000).getHours());
  return {
    temperatureC: feels, apparentTemperatureC: feels, condition: "cloudy", precipitationMm: 0, rainMm: 0, showersMm: 0, snowfallCm: 0, windKph: 8, isDay: true, observedAt: "", fetchedAt: fetchedAt.toISOString(),
    hourly: {
      start: start.toISOString(), feelsC: hours.map((hour) => feels + (hour > 11 && hour < 17 ? 4 : 0)), rainChance: hours.map((hour) => (hour >= wetFrom ? 85 : 5)),
      precipitationMm: hours.map((hour) => (hour >= wetFrom ? 1.5 : 0)), snowfallCm: hours.map(() => 0), windKph: hours.map(() => 8)
    }
  };
}

function closet(now, cached) {
  const state = SmartCloset.createFreshState(now.toISOString());
  state.wardrobe = auditCloset();
  state.setup = { completed: true, choice: "existing" };
  state.settings.defaultOccasion = "casual";
  if (cached) state.settings.weather = { automatic: true, unit: "f", cached, legacyManual: null };
  return state;
}

async function open(browser, url, { state, now = at(8), scheme = "light", width = 390, height = 844, context = null, location = null, reducedMotion = "no-preference" } = {}) {
  const own = context || await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion, ...(location ? { serviceWorkers: "block" } : {}) });
  if (!context) await own.addInitScript(({ payload, location: response }) => {
    window.__FIT_ROULETTE_TESTING__ = true;
    if (payload && localStorage.getItem("fitRoulette.v1") === null) localStorage.setItem("fitRoulette.v1", payload);
    window.__locationRequests = 0;
    navigator.geolocation.getCurrentPosition = (done) => { window.__locationRequests += 1; if (response) done({ coords: { latitude: 12.345678, longitude: 45.678912 } }); };
    if (navigator.permissions) navigator.permissions.query = async () => ({ state: response ? "granted" : "prompt" });
  }, { payload: state ? JSON.stringify(state) : "", location: Boolean(location) });
  const page = await own.newPage();
  await page.clock.setFixedTime(now);
  page.issues = [];
  page.on("pageerror", (error) => page.issues.push(error.message));
  page.on("console", (message) => { if (["warning", "error"].includes(message.type()) && !/blocked by Playwright/.test(message.text())) page.issues.push(message.text()); });
  if (location) await page.route("https://api.open-meteo.com/**", location);
  else await page.route("https://api.open-meteo.com/**", (route) => { page.issues.push("unexpected weather request"); route.abort(); });
  await page.goto(url, { waitUntil: "load" });
  return page;
}

const outfit = (page) => page.evaluate(() => {
  const current = window.__fitRouletteTest.getCurrentOutfit();
  return current?.items ? { ids: current.items.map((item) => item.id), kinds: current.items.map((item) => item.subtype), clo: current.clo, formality: current.formality, shell: current.shellId, top: current.topId } : { error: current?.error };
});
const closetBytes = (page) => page.evaluate(() => localStorage.getItem("fitRoulette.v1"));
const logs = (page) => page.evaluate(() => window.__fitRouletteTest.getState().history.length);
const events = (page) => page.evaluate(() => window.__fitRouletteTest.getSignals().events.map((event) => event.type));
const shot = (page, name) => (EVIDENCE ? page.waitForTimeout(800).then(() => page.screenshot({ path: `${EVIDENCE}/${name}.png` })) : null);

async function dailyFlow(browser, url, engine) {
  const now = at(8);
  const page = await open(browser, url, { state: closet(now, forecast(now, -3)), now });
  // Ready without a tap, from the saved forecast, with no network or location.
  const first = await outfit(page);
  assert(first.ids?.length >= 4, "An outfit is on screen when the app opens.");
  assert(await page.locator(".outfit-figure").isVisible() && await page.locator("#logBtn").isVisible());
  assert(first.shell, "A freezing forecast dresses you for it.");
  assert.match(await page.locator("#weatherPill").innerText(), /27.34°/);
  assert.match(await page.locator("#outfitWhy").innerText(), /°/);
  const untouched = await closetBytes(page);
  await shot(page, `${engine}-today`);

  // It stays put when you come back.
  await page.reload({ waitUntil: "load" });
  assert.deepEqual((await outfit(page)).ids, first.ids, "Reopening shows the same outfit.");
  assert.deepEqual(await events(page), ["shown"], "A restored outfit is not a new suggestion.");

  // One-tap reasons.
  await page.locator('[data-reason="too_warm"]').click();
  const lighter = await outfit(page);
  assert(lighter.clo < first.clo, "Too warm gives something lighter.");
  await page.locator('[data-reason="too_cold"]').click();
  assert((await outfit(page)).clo > lighter.clo, "Too cold gives something warmer.");
  const beforeDressy = await outfit(page);
  await page.locator('[data-reason="too_dressy"]').click();
  const relaxed = await outfit(page);
  const kept = JSON.stringify(relaxed.ids) === JSON.stringify(beforeDressy.ids);
  assert(kept ? /most relaxed/.test(await page.locator("#toastText").innerText()) : relaxed.formality < beforeDressy.formality, "Too dressy gives something more relaxed, or says there is nothing.");
  const disliked = await outfit(page);
  await page.locator('[data-reason="dislike"]').click();
  assert.notDeepEqual((await outfit(page)).ids, disliked.ids);
  // "You won't see it for a month" must be true whatever the socks.
  const main = (ids) => page.evaluate((list) => list.map((id) => window.__fitRouletteTest.getState().wardrobe.find((item) => item.id === id)).filter((item) => ["top", "layer", "bottom", "shoes"].includes(item.category)).map((item) => item.id).sort().join("|"), ids);
  const gone = await main(disliked.ids);
  assert.equal(await page.evaluate((core) => { const list = window.__fitRouletteTest.getOutfits("casual").slice(0, 40); return list.some((entry) => entry.coreSignature === core); }, gone), false, "A disliked outfit stays away.");
  assert.equal(await closetBytes(page), untouched, "Trying outfits writes nothing to the closet or its history.");

  // In the wash: tap the reason, then the piece. Everything else stays.
  const dirty = await outfit(page);
  await page.locator('[data-reason="wash"]').click();
  assert.match(await page.locator(".stage-hint").innerText(), /in the wash/);
  await page.locator(`[data-item-id="${dirty.top}"][data-result-action="swap"]`).click();
  const clean = await outfit(page);
  assert(!clean.ids.includes(dirty.top), "The washed piece is out.");
  assert.equal(clean.ids.filter((id) => dirty.ids.includes(id)).length, dirty.ids.length - 1, "Only that piece changes.");
  assert.equal(await page.evaluate((id) => window.__fitRouletteTest.getState().wardrobe.find((item) => item.id === id).status, dirty.top), "unavailable");
  await page.locator("#toastAction").click();
  assert.deepEqual((await outfit(page)).ids, dirty.ids, "Undo brings the piece and the outfit back.");
  assert.equal(await page.evaluate((id) => window.__fitRouletteTest.getState().wardrobe.find((item) => item.id === id).status, dirty.top), "available");

  // Swipe for another, swipe back for the last one.
  const here = await outfit(page);
  const box = await page.locator("#stage").boundingBox();
  const swipe = async (distance) => {
    await page.mouse.move(box.x + 110, box.y + 200);
    await page.mouse.down();
    for (let step = 1; step <= 6; step += 1) await page.mouse.move(box.x + 110 + (distance * step) / 6, box.y + 201);
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("#outfitResult").getAttribute("aria-busy") !== "true");
    await page.waitForTimeout(120);
  };
  await swipe(-100);
  assert.notDeepEqual((await outfit(page)).ids, here.ids, "Swipe left shows another outfit.");
  await swipe(100);
  assert.deepEqual((await outfit(page)).ids, here.ids, "Swipe right returns to the last one.");
  assert.equal(await page.locator("#swapDialog").evaluate((node) => node.open), false, "A swipe is not a tap.");

  // The piece sheet: keep, swap, leave out.
  const layer = (await outfit(page)).shell;
  await page.locator(`.piece-button[data-item-id="${layer}"]`).click();
  await page.locator('[data-piece-action="remove"]').click();
  assert(!(await outfit(page)).ids.includes(layer), "A layer can be left out.");
  const shoes = await page.evaluate(() => window.__fitRouletteTest.getCurrentOutfit().items.find((item) => item.category === "shoes").id);
  await page.locator(`.piece-button[data-item-id="${shoes}"]`).click();
  const option = page.locator(".swap-choice").first();
  const chosen = await option.getAttribute("data-replacement-id");
  await option.click();
  assert((await outfit(page)).ids.includes(chosen));
  await page.locator(`.piece-button[data-item-id="${chosen}"]`).click();
  await page.locator('[data-piece-action="lock"]').click();
  for (let turn = 0; turn < 3; turn += 1) {
    await page.locator("#rerollBtn").click();
    await page.waitForFunction(() => !document.querySelector("#rerollBtn").disabled);
    assert((await outfit(page)).ids.includes(chosen), "A kept piece stays while the rest changes.");
  }

  // Wear it. Exactly one log, undoable, and remembered after a restart.
  const worn = await outfit(page);
  await page.locator("#logBtn").dblclick().catch(() => {});
  assert.equal(await logs(page), 1, "A double tap logs once.");
  assert.deepEqual([...await page.evaluate(() => window.__fitRouletteTest.getState().history[0].itemIds)].sort(), [...worn.ids].sort());
  assert.match(await page.locator(".stage-badge").innerText(), /Wearing it/);
  await shot(page, `${engine}-worn`);
  await page.waitForTimeout(650);
  await page.locator("#undoLogBtn").click();
  assert.equal(await logs(page), 0, "Undo removes the log.");
  await page.locator("#logBtn").click();
  await page.reload({ waitUntil: "load" });
  assert.match(await page.locator(".stage-badge").innerText(), /Wearing it/, "The app remembers what you are wearing.");
  assert.equal(await logs(page), 1);
  assert.equal(await page.evaluate(() => window.__locationRequests), 0);
  assert.deepEqual(page.issues, []);

  // Tomorrow is a new day, with new clothes, even if the app never closed.
  await page.clock.setFixedTime(at(8, 1));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const tomorrow = await outfit(page);
  assert.equal(await page.locator("#logBtn").isVisible(), true);
  assert(!tomorrow.ids.includes(worn.top), "Yesterday's top rests.");
  await page.context().close();
}

async function weatherFlow(browser, url) {
  const now = at(8);
  const reply = (feels, wetFrom) => (route) => {
    const record = forecast(now, feels, { wetFrom });
    const requested = new URL(route.request().url());
    assert.equal(requested.searchParams.get("latitude"), "12.35", "Only a rounded position leaves the device.");
    assert(requested.searchParams.get("hourly").includes("precipitation_probability"));
    route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({
      current: { time: "2026-10-14T12:00", temperature_2m: feels, apparent_temperature: feels, precipitation: 0, rain: 0, showers: 0, snowfall: 0, weather_code: 2, wind_speed_10m: 8, is_day: 1 },
      hourly: { time: record.hourly.feelsC.map((_, index) => new Date(Date.parse(record.hourly.start) + index * 3600000).toISOString().slice(0, 16)), apparent_temperature: record.hourly.feelsC, precipitation_probability: record.hourly.rainChance, precipitation: record.hourly.precipitationMm, snowfall: record.hourly.snowfallCm, wind_speed_10m: record.hourly.windKph }
    }) });
  };
  // An old warm forecast is on screen first, then the fresh cold one replaces it.
  const stale = closet(now, forecast(now, 24, { fetchedAt: new Date(now.getTime() - 3 * 3600000) }));
  const page = await open(browser, url, { state: stale, now, location: reply(-4, 15) });
  await page.locator("#outfitWhy").filter({ hasText: "Updated for the latest forecast" }).waitFor({ timeout: 5000 });
  const updated = await outfit(page);
  assert(updated.shell, "New weather replaces an outfit you have not touched.");
  assert(!/latitude|longitude|12\.3|45\.6/.test(await page.evaluate(() => JSON.stringify({ ...localStorage }))), "No position is stored anywhere.");
  await page.locator("#weatherPill").click();
  assert((await page.locator("#hourStrip li").count()) >= 5, "The sheet shows the rest of the day.");
  assert((await page.locator("#hourStrip .is-wet").count()) >= 1);
  await page.locator("#closeAdjustBtn").click();
  await page.context().close();

  // Offline in the afternoon, the morning's forecast still works.
  const offline = await open(browser, url, { state: closet(at(15), forecast(at(15), -3, { fetchedAt: at(7) })), now: at(15) });
  assert((await outfit(offline)).shell, "A forecast from this morning still dresses you this afternoon.");
  assert.deepEqual(offline.issues, []);
  await offline.context().close();

  // Rain, and every work shoe hates rain: it says so, also after a restart.
  const rainy = closet(now, forecast(now, 10, { wetFrom: 12 }));
  rainy.settings.defaultOccasion = "work";
  const stuck = await open(browser, url, { state: rainy, now });
  assert.match(await stuck.locator("#outfitWhy").innerText(), /every pair for Work \/ Office is marked no-rain/);
  await stuck.reload({ waitUntil: "load" });
  assert.match(await stuck.locator("#outfitWhy").innerText(), /marked no-rain/, "The reason survives a restart.");
  await stuck.context().close();

  // With no weather at all it says so, and dresses for a mild day.
  const none = await open(browser, url, { state: closet(now, null), now });
  assert.match(await none.locator("#outfitWhy").innerText(), /No weather yet/);
  await none.locator("#weatherPill").click();
  await none.locator("#manualTemperature").fill("20");
  await none.locator("#manualTemperature").dispatchEvent("input");
  await none.locator("#closeAdjustBtn").click();
  assert((await outfit(none)).shell, "Typing a temperature changes the outfit at once.");
  await none.context().close();
}

// Every top was shown with these bottoms, so the next outfit needs the others.
async function washAfterSeeing(browser, url) {
  const now = at(8);
  const state = closet(now);
  const casual = (category, count) => state.wardrobe.filter((item) => item.category === category && item.occasions.includes("casual")).slice(0, count);
  state.wardrobe = [...casual("top", 3), ...casual("bottom", 2), ...casual("shoes", 1)];
  const page = await open(browser, url, { state, now });
  const seen = await page.evaluate(() => {
    const api = window.__fitRouletteTest;
    const ids = () => api.getCurrentOutfit().items.map((item) => item.id).sort().join("|");
    const shown = [ids()];
    for (let count = 0; count < 2; count += 1) {
      const top = api.getCurrentOutfit().topId;
      api.applySwapChoice(top, api.validSwapChoices(api.getCurrentOutfit().items.find((item) => item.id === top)).find((choice) => !shown.join("|").includes(choice.replacementId)));
      shown.push(ids());
    }
    return shown;
  });
  await page.locator('[data-reason="wash"]').click();
  await page.locator(`[data-item-id="${(await outfit(page)).top}"][data-result-action="swap"]`).click();
  assert(!seen.includes((await outfit(page)).ids.sort().join("|")), "The wash brings back no outfit from earlier today.");
  await page.context().close();
}

async function backupFlow(browser, url) {
  const now = at(8);
  const page = await open(browser, url, { state: closet(now, forecast(now, 8)), now });
  await page.locator('[data-reason="wash"]').click();
  await page.locator(".piece-button").first().click();
  const washed = await page.evaluate(() => window.__fitRouletteTest.getSignals().washing);
  assert.equal(washed.length, 1);
  await page.locator("#logBtn").click();
  assert(await page.locator("#backupReminder").isVisible(), "A closet that was never backed up gets a reminder, after the outfit is done.");
  const download = page.waitForEvent("download");
  await page.locator('[data-backup="now"]').click();
  const text = fs.readFileSync(await (await download).path(), "utf8");
  assert.equal(await page.locator("#backupReminder").isVisible(), false);
  const backup = JSON.parse(text);
  assert(backup.pickerRecord.events.length >= 3 && !("today" in backup.pickerRecord), "The picker's record travels with the backup.");
  SmartCloset.migrateAndValidate(backup);

  // Restore on a new phone.
  const fresh = await open(browser, url, { state: null, now });
  assert.equal(await fresh.evaluate((raw) => window.__fitRouletteTest.importBackupText(raw, () => true).ok, text), true);
  const restored = await fresh.evaluate(() => ({ state: window.__fitRouletteTest.getState(), signals: window.__fitRouletteTest.getSignals() }));
  assert(!("pickerRecord" in restored.state), "The picker's record never enters the closet data.");
  assert.deepEqual(restored.signals.washing, washed);
  assert.equal(restored.state.history.length, 1);
  await fresh.locator('.tab-button[data-screen="closet"]').click();
  assert.match(await fresh.locator("#washShelf").innerText(), /In the wash/);
  await fresh.locator("#washShelf .text-button").click();
  assert.equal(await fresh.locator("#washShelf").isVisible(), false);
  // A backup from an older version has no such record and still imports.
  const { pickerRecord, ...older } = backup;
  assert.equal(await fresh.evaluate((raw) => window.__fitRouletteTest.importBackupText(raw, () => true).ok, JSON.stringify(older)), true);
  assert.deepEqual(fresh.issues, []);
  await page.context().close();
  await fresh.context().close();

  // If storage is full, "Wear it" fails cleanly and says so.
  const full = await open(browser, url, { state: closet(now, forecast(now, 8)), now });
  await full.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key === "fitRoulette.v1") throw new Error("Synthetic full disk"); return set.call(this, key, value); }; });
  const inMemory = () => full.evaluate(() => JSON.stringify(window.__fitRouletteTest.getState()));
  const unchanged = await inMemory();
  await full.locator("#logBtn").click();
  assert.equal(await logs(full), 0, "A failed save never pretends to have logged.");
  assert.equal(await full.locator("#logBtn").isVisible(), true);
  await full.evaluate(() => { window.confirm = () => true; const api = window.__fitRouletteTest; api.banOutfit(api.getCurrentOutfit()); });
  assert.equal(await full.locator("#feedbackDialog").evaluate((node) => node.open), false);
  await full.locator('.tab-button[data-screen="settings"]').click();
  await full.locator("#resetDemoBtn").click();
  assert.equal(await inMemory(), unchanged, "Nothing that failed to save may stay on screen.");
  await full.context().close();
}

// The taste test runs in a worker, reports honestly, and never blocks the page.
async function learningFlow(browser, url) {
  const now = at(8);
  const page = await open(browser, url, { state: closet(now, forecast(now, 8)), now });
  const result = await page.evaluate(async () => {
    const api = window.__fitRouletteTest;
    const signals = api.getSignals();
    const outfits = api.getOutfits("casual");
    // The shortlist changes with the day. Sampling every seventh outfit can
    // leave so few positive examples that always rejecting ties the learner.
    // Show both verdicts equally often, with a mix of other pieces in each.
    const likes = (outfit) => /navy|black/.test(outfit.items.find((item) => item.id === outfit.topId).primaryColor);
    const accepted = outfits.filter(likes);
    const passed = outfits.filter((outfit) => !likes(outfit));
    if (!accepted.length || !passed.length) throw new Error("The taste fixture requires both top-color groups.");
    const start = Date.now() - 60 * 86400000;
    for (let index = 0; index < 120; index += 1) {
      const group = index % 2 ? accepted : passed;
      const outfit = group[Math.floor(index / 2) % group.length];
      const liked = likes(outfit);
      signals.events.push({ at: new Date(start + index * 3600000).toISOString(), type: liked ? "wear" : "reject", ...(liked ? {} : { reason: "dislike" }), occasion: "casual", items: outfit.items.map((item) => item.id) });
    }
    const before = api.getOutfits("casual")[0].score;
    const started = performance.now();
    api.relearn();
    const blockedFor = performance.now() - started;
    for (let wait = 0; wait < 200 && !signals.taste; wait += 1) await new Promise((resolve) => setTimeout(resolve, 50));
    return { taste: signals.taste, blockedFor, changed: api.getOutfits("casual")[0].score !== before, stored: JSON.parse(localStorage.getItem("fitRoulette.signals.v1")).taste?.active };
  });
  assert.equal(result.taste?.choices, 120, "The worker must answer.");
  assert.equal(result.taste.active, true, "A preference this clear must pass the test.");
  assert(result.taste.tasteRate > result.taste.standardRate);
  assert(result.blockedFor < 400, `Learning blocked the page for ${Math.round(result.blockedFor)}ms.`);
  assert(result.changed && result.stored, "What was learned is stored and used for the next pick.");
  await page.locator('.tab-button[data-screen="settings"]').click();
  assert.match(await page.locator("#pickerPanel").innerText(), /On\. In tests on your own choices it was right \d+% of the time/);
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// Years of logs must not slow the launch, and must all stay reachable.
async function longHistory(browser, url) {
  const now = at(8);
  const state = closet(now, forecast(now, 8));
  const [top, bottom, shoes] = ["top", "bottom", "shoes"].map((category) => state.wardrobe.find((item) => item.category === category).id);
  state.history = Array.from({ length: 1500 }, (_, index) => ({ id: `log-${index}`, date: new Date(now.getTime() - (index + 3) * 86400000).toISOString(), occasion: "casual", itemIds: [top, bottom, shoes], itemSnapshots: [], source: "manual", note: "", context: null }));
  const page = await open(browser, url, { state, now });
  const started = Date.now();
  await page.reload({ waitUntil: "load" });
  await page.locator("#logBtn").waitFor({ state: "visible" });
  const ready = Date.now() - started;
  assert(ready < 3000, `Opening with 1,500 logs took ${ready}ms.`);
  await page.locator('.tab-button[data-screen="history"]').click();
  assert.equal(await page.locator(".history-card").count(), 30);
  await page.locator('[data-action="show-older"]').click();
  assert.equal(await page.locator(".history-card").count(), 90);
  assert.equal(await page.evaluate(() => document.activeElement?.closest("[data-log-id]")?.dataset.logId), "log-30", "Focus moves to the first newly shown outfit.");
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

async function freshStart(browser, url) {
  const page = await open(browser, url, { state: null });
  assert.match(await page.locator(".stage-empty").innerText(), /Start with your clothes/);
  await page.locator('[data-result-action="setup-sample"]').click();
  assert((await outfit(page)).ids.length >= 3, "The sample closet is dressed at once.");
  // A closet that cannot do the default occasion opens on one that works.
  await page.evaluate(() => { const api = window.__fitRouletteTest; const state = JSON.parse(JSON.stringify(api.getState())); state.wardrobe = state.wardrobe.filter((item) => item.occasions.includes("athletic")); state.settings.defaultOccasion = "work"; api.replaceState(state); });
  assert((await outfit(page)).ids?.length >= 3);
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// Every control has a name, sits inside the page, and is large enough to tap.
async function accessibility(browser, url) {
  for (const [scheme, width, size] of [["light", 320, 24], ["dark", 390, 16], ["light", 1280, 16]]) {
    const now = at(8);
    const page = await open(browser, url, { state: closet(now, forecast(now, 2, { wetFrom: 15 })), now, scheme, width });
    await page.evaluate((px) => { document.documentElement.style.fontSize = `${px}px`; }, size);
    for (const screen of ["generate", "closet", "history", "settings"]) {
      await page.locator(`.tab-button[data-screen="${screen}"]`).click();
      const report = await page.evaluate(() => {
        const visible = (node) => node.checkVisibility() && node.getBoundingClientRect().width > 1 && !node.closest("svg");
        const name = (node) => (node.getAttribute("aria-label") || node.labels?.[0]?.textContent || node.textContent || "").trim();
        const controls = [...document.querySelectorAll("button, select, input, summary, a")].filter(visible);
        return {
          unnamed: controls.filter((node) => !name(node)).map((node) => node.id || node.className),
          small: controls.filter((node) => { const box = node.getBoundingClientRect(); return box.height < 24 || box.width < 24; }).filter((node) => node.tagName !== "A").map((node) => `${node.id || node.className} ${Math.round(node.getBoundingClientRect().height)}`),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          headings: document.querySelectorAll("h1").length, exposedArt: document.querySelectorAll("svg:not([aria-hidden='true'])").length
        };
      });
      assert.deepEqual(report, { unnamed: [], small: [], overflow: 0, headings: 1, exposedArt: 0 }, `${scheme} ${width}px ${screen}`);
    }
    await page.context().close();
  }
  // Reduced motion really is still.
  const now = at(8);
  const still = await open(browser, url, { state: closet(now, forecast(now, 2)), now, reducedMotion: "reduce" });
  const longest = await still.evaluate(() => Math.max(...document.getAnimations().map((animation) => animation.effect.getComputedTiming().endTime || 0), 0));
  assert(longest < 20, `Reduced motion still animates for ${longest}ms.`);
  await still.context().close();
}

(async () => {
  const { chromium, webkit } = loadPlaywright();
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const engines = [["chromium", await chromium.launch({ executablePath: browserExecutable(), headless: true })]];
  if (fs.existsSync(webkit.executablePath())) engines.push(["webkit", await webkit.launch({ headless: true })]);
  try {
    for (const [name, browser] of engines) {
      await dailyFlow(browser, url, name);
      await freshStart(browser, url);
      if (name === "chromium") {
        await weatherFlow(browser, url);
        await backupFlow(browser, url);
        await washAfterSeeing(browser, url);
        await learningFlow(browser, url);
        await longHistory(browser, url);
        await accessibility(browser, url);
      }
    }
    console.log(JSON.stringify({ ok: true, engines: engines.map(([name]) => name), readyOnOpen: true, closetUnwrittenUntilWorn: true, backupRoundTrip: true }));
  } finally {
    for (const [, browser] of engines) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
