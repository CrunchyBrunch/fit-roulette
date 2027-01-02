// Coming back to the app: "another outfit" is another outfit, a rainy day still
// gets dressed, and a bad connection still opens the app. Synthetic data only.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { loadPlaywright, browserExecutable, serve } = require("./verify-fit-roulette-v1.6.2-ui.js");
const SmartCloset = require("../smart-closet.js");
const Signals = require("../signals.js");
const Stylist = require("../stylist.js");
const { auditCloset } = require("./simulate-outfits.js");

const root = path.resolve(__dirname, "..");
const MAIN = ["top", "layer", "bottom", "shoes"];
const morning = (hour = 8) => { const date = new Date(); date.setHours(hour, 5, 0, 0); return date; };

function seenSurvivesSaving() {
  const seen = [["a", "b", "c"], ["d", "e", "f"], ["g", "h", "i"]];
  const today = { date: "2026-12-20", occasion: "casual", status: "ready", items: ["g", "h", "i"], seen };
  assert.deepEqual(Signals.normalize({ today }).today.seen, seen, "Outfits shown today must survive a reload whole.");
  const long = Array.from({ length: 200 }, (_, index) => [`top-${index}`, "bottom", "shoes"]);
  assert.deepEqual(Signals.normalize({ today: { ...today, seen: long } }).today.seen, long, "A long morning of choosing is remembered too.");
}

function beltsInTheRain() {
  const day = (wet) => ({ coldC: 10, warmC: 14, wet, snow: false, windy: false, exposure: "outdoors", hours: [] });
  const pick = (wardrobe, wet, pairRelationships = []) => Stylist.pick({ wardrobe, history: [], pairRelationships, bannedCombos: [], occasion: "work", day: day(wet), now: Date.parse("2026-12-20T13:00:00Z") });
  const needBelts = auditCloset().map((item) => (item.category === "bottom" && item.beltMode === "optional" ? { ...item, beltMode: "required" } : item));
  const noRain = needBelts.map((item) => (item.category === "belt" ? { ...item, rainPolicy: "avoid" } : item));
  const beltOf = (outfit) => outfit.items.find((item) => item.category === "belt");

  const stuck = pick(noRain, true);
  assert(stuck.outfits.length, "Belts marked no-rain must not leave a wet day without an outfit.");
  assert(stuck.outfits.every(beltOf), "Bottoms that need a belt still get one.");
  assert(stuck.notices.some((notice) => notice.slot === "belt" && notice.code === "rain"), "The picker says the belt is not a rain belt.");
  assert(!pick(noRain, false).notices.length, "A dry day has nothing to explain.");

  const swaps = (wardrobe, outfit) => Stylist.alternatives({ wardrobe, history: [], pairRelationships: [], bannedCombos: [], occasion: "work", day: day(true), now: 0 }, outfit, outfit.beltId);
  assert(swaps(noRain, stuck.outfits[0]).length, "One no-rain belt can be swapped for another.");
  const [kept] = noRain.filter((item) => item.category === "bottom" && item.occasions.includes("work"));
  const around = Stylist.pick({ wardrobe: noRain, history: [], pairRelationships: [], bannedCombos: [], occasion: "work", day: day(true), lockedId: kept.id, now: 0 });
  assert(around.outfits.length && around.outfits.every((outfit) => outfit.items.includes(kept) && beltOf(outfit)) && around.notices.some((notice) => notice.slot === "belt"), "Keeping those bottoms works the same way.");

  // One belt that can get wet is enough, and then the rule holds.
  const [spare] = noRain.filter((item) => item.category === "belt" && item.occasions.includes("work"));
  const oneDry = pick(noRain.map((item) => (item === spare ? { ...item, rainPolicy: "okay" } : item)), true);
  assert(oneDry.outfits.length && oneDry.outfits.every((outfit) => beltOf(outfit).id === spare.id), "A belt marked no-rain stays home while another works.");
  assert.equal(swaps(noRain.map((item) => (item === spare ? { ...item, rainPolicy: "okay" } : item)), oneDry.outfits[0]).length, 0, "It is not offered as a swap either.");
  assert(!oneDry.notices.some((notice) => notice.slot === "belt"));

  // Bottoms that need no belt come before a wet belt.
  const pants = noRain.filter((item) => item.category === "bottom" && item.occasions.includes("work"));
  const [free] = noRain.filter((item) => item.category === "bottom" && item.occasions.includes("work"));
  const beltless = pick(noRain.map((item) => (item === free ? { ...item, beltMode: "none" } : item)), true);
  assert(beltless.outfits.length && beltless.outfits.every((outfit) => outfit.items.some((item) => item.id === free.id)));

  const mixed = noRain.map((item) => (item.category === "bottom" && item !== pants[0] ? { ...item, beltMode: "none" } : item));
  const keptBelt = Stylist.pick({ wardrobe: mixed, history: [], pairRelationships: [], bannedCombos: [], occasion: "work", day: day(true), lockedId: spare.id, now: 0 });
  assert(keptBelt.outfits.length && keptBelt.outfits.every((outfit) => beltOf(outfit).id === spare.id), "Keeping a no-rain belt on a wet day still finds an outfit.");
  const soaked = pick(noRain.map((item) => (item.category !== "bottom" ? item : { ...item, rainPolicy: "avoid", ...(item === free ? { beltMode: "none", preference: "avoid" } : { preference: "favorite" }) })), true);
  assert(soaked.outfits.length && soaked.outfits.every((outfit) => outfit.items.some((item) => item.id === free.id)), "When no bottoms like rain, one without a wet belt still comes first.");

  // Rain can be excused. Never Pair and a closet with no belt cannot.
  const belts = noRain.filter((item) => item.category === "belt");
  const never = pants.flatMap((bottom) => belts.map((belt) => ({ type: "never", itemIds: [bottom.id, belt.id].sort() })));
  assert.deepEqual(pick(noRain, true, never).missing, ["bottom"]);
  assert.deepEqual(pick(noRain.filter((item) => item.category !== "belt"), true).missing, ["bottom"]);
}

function forecast(now, feels, rain = 5) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const all = (value) => Array.from({ length: 48 }, () => value);
  return {
    temperatureC: feels, apparentTemperatureC: feels, condition: "cloudy", precipitationMm: 0, rainMm: 0, showersMm: 0, snowfallCm: 0, windKph: 8, isDay: true, observedAt: "", fetchedAt: now.toISOString(),
    hourly: { start: start.toISOString(), feelsC: all(feels).map((value, hour) => value + (hour % 24) / 12), rainChance: all(rain), precipitationMm: all(0), snowfallCm: all(0), windKph: all(8) }
  };
}

async function openCloset(browser, url, feels, { rain, change = () => {} } = {}) {
  const now = morning();
  const state = SmartCloset.createFreshState(now.toISOString());
  state.wardrobe = auditCloset();
  state.setup = { completed: true, choice: "existing" };
  state.settings.defaultOccasion = "casual";
  if (feels !== null) state.settings.weather = { automatic: true, unit: "f", cached: forecast(now, feels, rain), legacyManual: null };
  change(state);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await context.addInitScript((payload) => {
    window.__FIT_ROULETTE_TESTING__ = true;
    if (localStorage.getItem("fitRoulette.v1") === null) localStorage.setItem("fitRoulette.v1", payload);
    if (navigator.permissions) navigator.permissions.query = async () => ({ state: "prompt" });
  }, JSON.stringify(state));
  const page = await context.newPage();
  page.issues = [];
  page.on("pageerror", (error) => page.issues.push(error.message));
  await page.clock.setFixedTime(now);
  await page.route("https://api.open-meteo.com/**", (route) => { page.issues.push("unexpected weather request"); return route.abort(); });
  await page.goto(url);
  return page;
}

const shown = (page) => page.evaluate((main) => window.__fitRouletteTest.getCurrentOutfit().items.filter((item) => main.includes(item.category)).map((item) => item.id).sort().join("|"), MAIN);
async function another(page) {
  await page.locator("#rerollBtn").click();
  await page.waitForFunction(() => document.querySelector("#outfitResult").getAttribute("aria-busy") !== "true");
  return shown(page);
}

// Each way the in-memory list of shown outfits used to be lost.
const RETURNS = {
  "a reopen": (page) => page.reload(),
  "a swap and a reopen": async (page) => {
    await page.locator(".piece-button").first().click();
    await page.locator(".swap-choice").first().click();
    await page.reload();
  },
  "the next hour": (page) => page.clock.setFixedTime(morning(9)),
  "an undone log": async (page) => {
    await page.locator("#logBtn").click();
    await page.evaluate(() => { const at = performance.now() + 700; while (performance.now() < at); });
    await page.locator("#undoLogBtn").click();
  },
  "letting a kept piece go": async (page) => {
    const piece = page.locator(".piece-button").first();
    await piece.click();
    await page.locator('[data-piece-action="lock"]').click();
    await piece.click();
    await page.locator('[data-piece-action="lock"]').click();
  }
};

async function anotherIsAnother(browser, url, temperatures) {
  for (const feels of temperatures) for (const [name, leave] of Object.entries(RETURNS)) {
    const page = await openCloset(browser, url, feels);
    const seen = [await shown(page)];
    for (let tap = 0; tap < 3; tap += 1) seen.push(await another(page));
    assert.equal(new Set(seen).size, 4);
    await leave(page);
    const here = await shown(page);
    if (!seen.includes(here)) seen.push(here);
    for (let tap = 0; tap < 4; tap += 1) {
      const next = await another(page);
      assert(!seen.includes(next), `After ${name} at ${feels} °C, tap ${tap + 1} brought back outfit ${seen.indexOf(next) + 1} of ${seen.length}.`);
      seen.push(next);
    }
    assert.deepEqual(page.issues, []);
    await page.context().close();
  }
}

// The wet belt is explained beside the outfit, and the outfit stays put.
async function wetBeltOnScreen(browser, url) {
  const page = await openCloset(browser, url, 10, { rain: 90, change(state) {
    state.settings.defaultOccasion = "work";
    state.wardrobe.forEach((item) => {
      if (item.category === "bottom") item.beltMode = "required";
      if (item.category === "belt") item.rainPolicy = "avoid";
      if (item.category === "shoes") item.rainPolicy = "okay";
    });
  } });
  const first = await shown(page);
  assert.match(await page.locator("#outfitWhy").innerText(), /every belt that goes with these bottoms is marked no-rain/);
  await page.clock.setFixedTime(morning(9));
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await page.waitForTimeout(200);
  assert.equal(await shown(page), first, "An hour passing must not reshuffle an untouched outfit over its belt.");
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// A closet with few outfits runs out. It must say so by repeating, not stop.
async function smallCloset(browser, url) {
  const page = await openCloset(browser, url, null);
  await page.evaluate(() => {
    const api = window.__fitRouletteTest;
    const state = JSON.parse(JSON.stringify(api.getState()));
    const casual = (category, count) => state.wardrobe.filter((item) => item.category === category && item.occasions.includes("casual")).slice(0, count);
    state.wardrobe = [...casual("top", 1), ...casual("bottom", 2), ...casual("shoes", 1)];
    localStorage.setItem("fitRoulette.v1", JSON.stringify(state));
  });
  await page.reload();
  const first = await shown(page);
  const second = await another(page);
  assert.notEqual(second, first);
  await page.reload();
  assert.equal(await shown(page), second);
  assert.equal(await another(page), first, "With two outfits, another is the other one.");
  assert.equal(await another(page), second);
  await page.locator("#previousOutfitBtn").click();
  const back = await shown(page);
  assert.notEqual(await another(page), back, "After going back, another is still not the one on screen.");
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// An outfit made by a swap and then passed is remembered after a reopen too.
async function passedSwap(browser, url) {
  const page = await openCloset(browser, url, null, { change(state) {
    const casual = (category) => state.wardrobe.find((item) => item.category === category && item.occasions.includes("casual"));
    const top = casual("top");
    state.wardrobe = [top, ...["b", "c", "d"].map((id) => ({ ...top, id })), casual("bottom"), casual("shoes")];
  } });
  const seen = [await shown(page)];
  await page.locator(".piece-button").first().click();
  await page.locator(".swap-choice").first().click();
  seen.push(await shown(page), await another(page));
  assert.equal(new Set(seen).size, 3);
  await page.reload();
  assert(!seen.includes(await another(page)), "The fourth outfit is the one left.");
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// Deleting the piece you wear starts a new outfit, not the whole day.
async function deletedPiece(browser, url) {
  const page = await openCloset(browser, url, null, { change(state) {
    const casual = (category) => state.wardrobe.find((item) => item.category === category && item.occasions.includes("casual"));
    const top = casual("top");
    state.wardrobe = [top, ...["b", "c", "d"].map((id) => ({ ...top, id, name: `Top ${id}` })), casual("bottom"), casual("shoes")];
  } });
  const seen = [await shown(page)];
  for (let tap = 0; tap < 2; tap += 1) seen.push(await another(page));
  assert.equal(new Set(seen).size, 3);
  page.on("dialog", (dialog) => dialog.accept());
  await page.evaluate(() => {
    const api = window.__fitRouletteTest;
    api.openItemDialog(api.getCurrentOutfit().items.find((item) => item.category === "top").id);
    document.querySelector("#permanentDeleteBtn").closest("details").open = true;
  });
  await page.locator("#permanentDeleteBtn").click();
  await page.waitForFunction(() => window.__fitRouletteTest.getState().wardrobe.length === 5);
  assert(!seen.includes(await shown(page)), "After deleting a piece, an outfit already shown came back.");
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// Rain that arrives while the app is closed. Only an outfit you never touched
// gives way; one you picked stays, with the reason beside it.
async function dryThenWet(browser, url) {
  for (const touched of [false, true]) {
    const page = await openCloset(browser, url, 10, { rain: 5, change(state) {
      state.settings.defaultOccasion = "work";
      state.wardrobe.forEach((item) => {
        if (item.category === "bottom") item.beltMode = "optional";
        item.rainPolicy = item.category === "belt" ? "avoid" : "okay";
      });
    } });
    if (touched) await another(page);
    const before = await shown(page);
    const belts = () => page.evaluate(() => window.__fitRouletteTest.getCurrentOutfit().items.filter((item) => item.category === "belt").length);
    assert.equal(await belts(), 1);
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem("fitRoulette.v1"));
      state.settings.weather.cached.hourly.rainChance.fill(90);
      localStorage.setItem("fitRoulette.v1", JSON.stringify(state));
    });
    await page.reload();
    const why = await page.locator("#outfitWhy").innerText();
    if (touched) {
      assert.equal(await shown(page), before, "An outfit you picked stays.");
      assert.match(why, /is marked no-rain/);
    } else {
      assert.equal(await belts(), 0, "An optional no-rain belt stays home when it rains.");
      assert(!/no-rain/.test(why), why);
    }
    assert.deepEqual(page.issues, []);
    await page.context().close();
  }
}

// Asking twice for a first outfit gives the same one and clears the list. The
// outfit on screen still counts as shown.
async function onScreenCounts(browser, url) {
  const page = await openCloset(browser, url, null, { change(state) {
    const casual = (category) => state.wardrobe.find((item) => item.category === category && item.occasions.includes("casual"));
    const top = casual("top");
    state.wardrobe = [top, { ...top, id: "second-top" }, casual("bottom"), casual("shoes")];
  } });
  const first = await shown(page);
  await page.evaluate(() => window.__fitRouletteTest.generateAndRender({ mode: "generate" }));
  assert.equal(await shown(page), first);
  await page.locator('[data-reason="too_cold"]').click();
  assert.equal(await shown(page), first, "Nothing warmer, so the outfit stays.");
  assert.notEqual(await another(page), first, "Another brought back the outfit on screen.");
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// Two lines must still name every piece that should not get wet.
async function everyWetPieceNamed(browser, url) {
  const page = await openCloset(browser, url, 10, { rain: 90, change(state) {
    state.settings.defaultOccasion = "work";
    state.wardrobe.forEach((item) => {
      if (item.category === "bottom") item.beltMode = "required";
      if (["top", "bottom", "shoes", "belt"].includes(item.category)) item.rainPolicy = "avoid";
    });
    const top = state.wardrobe.find((item) => item.category === "top" && item.occasions.includes("work"));
    state.wardrobe.push({ ...top, id: "kept-sweater", name: "Kept sweater", subtype: "sweater", layerRoles: ["mid"] });
  } });
  const named = async (count) => {
    const names = await page.evaluate(() => window.__fitRouletteTest.getCurrentOutfit().items.filter((item) => item.rainPolicy === "avoid").map((item) => item.name));
    assert.equal(names.length, count);
    const why = await page.locator("#outfitWhy").innerText();
    names.forEach((name) => assert.equal(why.split(name).length, 2, `${name} should be named once in: ${why}`));
    return names;
  };
  await named(4);
  // A kept sweater is a top as well, and is not the same top.
  await page.evaluate(() => {
    const choose = (id, value) => { const select = document.querySelector(id); select.value = value; select.dispatchEvent(new Event("change")); };
    const groups = [...document.querySelector("#buildAroundCategorySelect").options].map((option) => option.value);
    for (const group of groups) {
      choose("#buildAroundCategorySelect", group);
      if (document.querySelector('#buildAroundSelect option[value="kept-sweater"]')) return choose("#buildAroundSelect", "kept-sweater");
    }
  });
  assert((await named(5)).includes("Kept sweater"));
  assert.deepEqual(page.issues, []);
  await page.context().close();
}

// Three outfits, so a forgotten one shows up at once.
async function threeOutfits(browser, url) {
  const steps = {
    "swap, reopen": async (page, swap) => { await swap(); await page.reload(); },
    "reopen, swap": async (page, swap) => { await page.reload(); await swap(); }
  };
  for (const [name, run] of Object.entries(steps)) {
    const page = await openCloset(browser, url, null, { change(state) {
      const casual = (category) => state.wardrobe.find((item) => item.category === category && item.occasions.includes("casual"));
      const top = casual("top");
      state.wardrobe = [top, { ...top, id: "second-top" }, { ...top, id: "third-top" }, casual("bottom"), casual("shoes")];
    } });
    const seen = [await shown(page)];
    await run(page, async () => {
      await page.locator(".piece-button").first().click();
      await page.locator(".swap-choice").first().click();
      seen.push(await shown(page));
    });
    assert(!seen.includes(await another(page)), `After ${name}, the third outfit is the one left.`);
    // A disliked outfit stays away even when there is little else.
    const disliked = await shown(page);
    await page.locator('[data-reason="dislike"]').click();
    for (let tap = 0; tap < 4; tap += 1) assert.notEqual(await another(page), disliked, "A disliked outfit came back.");
    assert.deepEqual(page.issues, []);
    await page.context().close();
  }
}

// A host that can release a new version, drop files, fail, stall or move away.
function host() {
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };
  const current = fs.readFileSync(path.join(root, "app.js"), "utf8").match(/APP_VERSION = "([^"]+)"/)[1];
  const state = { mode: "", version: current };
  const hash = (html) => `'sha256-${crypto.createHash("sha256").update(html.replace(/\r\n/g, "\n").match(/<script>([\s\S]*?)<\/script>/)[1]).digest("base64")}'`;
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://127.0.0.1");
    const name = pathname === "/" ? "/index.html" : pathname;
    const file = path.join(root, path.normalize(name));
    const page = name === "/index.html";
    if (state.mode === "stall" && page) return;
    if (state.mode === "half a page" && page) { response.writeHead(200, { "content-type": "text/html" }); response.write("<!doctype html><title>Half</title>"); return; }
    if (state.mode === "no scripts" && name.endsWith(".js")) { request.socket.destroy(); return; }
    if (state.mode === "fail" && page) { response.writeHead(503, { "content-type": "text/html" }); response.end("<title>Unavailable</title>"); return; }
    if (state.mode === "short address" && pathname === "/index.html") { response.writeHead(301, { location: "/" }); response.end(); return; }
    if (state.mode === "moved" && page) { response.writeHead(301, { location: "/icons/favicon-32.png" }); response.end(); return; }
    if (!file.startsWith(root) || !fs.existsSync(file)) { response.writeHead(404); response.end(); return; }
    let body = fs.readFileSync(file);
    if (/\.(html|js)$/.test(name)) {
      const before = body.toString().replace(/\r\n/g, "\n");
      let text = before.replaceAll(current, page && state.mode === "old page" ? current : state.version);
      if (page) text = text.replace(hash(before), hash(text));
      body = Buffer.from(text);
    }
    response.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    response.end(body);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, state, current, url: `http://127.0.0.1:${server.address().port}/` })));
}

async function badConnections(browser) {
  const { server, state, current, url } = await host();
  const installed = async (mode = "") => {
    Object.assign(state, { mode, version: current });
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
    await page.evaluate(() => { localStorage.setItem("kept", "yes"); });
    return { context, page };
  };
  const version = (page) => page.evaluate(() => document.querySelector("#screenTitle")?.textContent === "Today" && document.querySelector(".stage-empty") && document.querySelector('script[src*="app.js"]').src.split("v=")[1]);
  const opens = async (page, expected, message) => {
    assert.equal(await version(page), expected, message);
    assert.equal(await page.evaluate(() => localStorage.getItem("kept")), "yes");
  };
  try {
    {
      const { context, page } = await installed();
      state.mode = "fail";
      await page.reload();
      await opens(page, current, "A failing host must not replace the app with an error page.");
      await context.close();
    }
    for (const mode of ["stall", "half a page"]) {
      const { context, page } = await installed();
      state.mode = mode;
      const started = Date.now();
      await page.reload({ timeout: 15000 });
      await opens(page, current, "A stalled connection must still open the app.");
      assert(Date.now() - started < 6000, `Opening on a stalled connection took ${Date.now() - started} ms.`);
      await context.close();
    }
    {
      // A release that only half arrives must leave the working version in place.
      const { context, page } = await installed();
      Object.assign(state, { mode: "no scripts", version: "99.0.0" });
      await page.reload().catch(() => {});
      await page.waitForTimeout(300);
      await context.setOffline(true);
      await page.reload();
      await opens(page, current, "After a release half arrived, the app must still open offline.");
      // Back on a good connection the release shows at once, then works offline.
      await context.setOffline(false);
      state.mode = "";
      await page.reload();
      await opens(page, "99.0.0", "A good connection must show the release on the first open.");
      await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated" && navigator.serviceWorker.controller.scriptURL.endsWith("sw.js?v=99.0.0"));
      assert.deepEqual(await page.evaluate(() => caches.keys()), ["fit-roulette-v99.0.0"]);
      await context.setOffline(true);
      await page.reload();
      await opens(page, "99.0.0", "The release must open offline.");
      await context.close();
    }
    {
      // New files with the last release's page must not be installed together.
      const { context, page } = await installed();
      Object.assign(state, { mode: "old page", version: "99.0.0" });
      await page.reload();
      await page.evaluate(() => navigator.serviceWorker.register("./sw.js?v=99.0.0", { updateViaCache: "none" }).then((registration) => new Promise((resolve) => {
        const worker = registration.installing;
        if (!worker) resolve();
        else worker.addEventListener("statechange", () => { if (["redundant", "activated"].includes(worker.state)) resolve(); });
      })));
      await context.setOffline(true);
      await page.reload();
      await opens(page, current, "A mixed release must not replace the working app.");
      await context.close();
    }
    {
      // Some hosts redirect index.html to the folder that holds it.
      const { context, page } = await installed("short address");
      await context.setOffline(true);
      await page.reload();
      await opens(page, current, "The app must open offline on a host that redirects index.html.");
      await context.close();
    }
    {
      // If the site moves to its own address, the old one must let go.
      const { context, page } = await installed();
      state.mode = "moved";
      await page.reload();
      assert.match(page.url(), /favicon-32\.png$/, "A redirect must be followed.");
      await context.close();
    }
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

(async () => {
  const failures = [];
  const run = async (name, check) => {
    try { await check(); console.log("PASS", name); }
    catch (error) { failures.push(name); console.error("FAIL", name, "-", error.message.split("\n")[0]); }
  };
  await run("outfits shown today survive saving", seenSurvivesSaving);
  await run("belts in the rain", beltsInTheRain);
  const { chromium, webkit } = loadPlaywright();
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/`;
  try {
    for (const type of [chromium, webkit]) {
      const browser = await type.launch({ headless: true, ...(type === chromium ? { executablePath: browserExecutable() } : {}) });
      try {
        await run(`another outfit, ${type.name()}`, () => anotherIsAnother(browser, url, type === chromium ? [null, -3, 12, 24] : [12]));
        await run(`a wet belt on screen, ${type.name()}`, () => wetBeltOnScreen(browser, url));
        await run(`three outfits, ${type.name()}`, () => threeOutfits(browser, url));
        await run(`a small closet, ${type.name()}`, () => smallCloset(browser, url));
        await run(`a passed swap, ${type.name()}`, () => passedSwap(browser, url));
        await run(`a deleted piece, ${type.name()}`, () => deletedPiece(browser, url));
        await run(`dry, then wet, ${type.name()}`, () => dryThenWet(browser, url));
        await run(`the one on screen, ${type.name()}`, () => onScreenCounts(browser, url));
        await run(`every wet piece named, ${type.name()}`, () => everyWetPieceNamed(browser, url));
        // Playwright drives service workers and offline mode only in Chromium.
        if (type === chromium) await run("bad connections", () => badConnections(browser));
      } finally { await browser.close(); }
    }
  } finally { server.close(); }
  if (failures.length) throw new Error(`Failed: ${failures.join(", ")}`);
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
