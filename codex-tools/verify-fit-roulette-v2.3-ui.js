// Synthetic weather only. Previews must leave even the optional picker record alone.
const assert = require("node:assert/strict");
const { maker } = require("./simulate-outfits.js");
const { serve, loadPlaywright } = require("./verify-fit-roulette-v1.6.2-ui.js");
const Smart = require("../smart-closet.js");
const evidence = process.env.FIT_ROULETTE_LAYER_EVIDENCE;
const now = new Date(2026, 9, 14, 8, 5);

function closet() {
  const make = maker();
  const state = Smart.createFreshState(now.toISOString());
  state.wardrobe = [
    make("t-shirt", "white", { name: "Cotton tee" }),
    make("hoodie", "gray", { name: "Heather hoodie" }),
    make("jacket", "olive", { name: "Rain shell", rainProtection: "protected" }),
    make("jeans", "navy", { name: "Indigo jeans", beltMode: "none" }),
    make("sneakers", "white", { name: "Court sneakers" }),
    make("casual socks", "white", { name: "Crew socks" })
  ];
  state.setup = { completed: true, choice: "existing" };
  state.settings.defaultOccasion = "casual";
  const hours = Array.from({ length: 48 }, (_, i) => i % 24);
  state.settings.weather = { automatic: true, unit: "f", legacyManual: null, cached: {
    temperatureC: -3, apparentTemperatureC: -3, condition: "cloudy", precipitationMm: 0, rainMm: 0,
    showersMm: 0, snowfallCm: 0, windKph: 5, isDay: true, observedAt: "", fetchedAt: now.toISOString(),
    hourly: {
      start: new Date(2026, 9, 14, 0).toISOString(), feelsC: hours.map((h) => h < 11 ? -3 : h < 16 ? 22 : 16),
      rainChance: hours.map((h) => h < 16 ? 0 : 90), precipitationMm: hours.map(() => 0),
      snowfallCm: hours.map(() => 0), windKph: hours.map(() => 7)
    }
  } };
  return state;
}

// Start opted out, then grant once from Today. The page has no access to
// real location or weather. Delay a response to exercise an in-flight edit.
async function automaticWeather(browser, url) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", reducedMotion: "reduce" });
  try {
    const state = closet();
    const { hourly } = state.settings.weather.cached;
    Object.assign(state.settings.weather, { automatic: false, cached: null });
    await context.addInitScript((payload) => {
      window.__FIT_ROULETTE_TESTING__ = true;
      if (!localStorage.getItem("fitRoulette.v1")) localStorage.setItem("fitRoulette.v1", payload);
      window.requests = 0;
      window.permission = "granted";
      Object.defineProperty(navigator, "permissions", { value: { query: async () => ({ state: window.permission }) } });
      navigator.geolocation.getCurrentPosition = (done) => {
        window.requests += 1;
        done({ coords: { latitude: 12.345678, longitude: 45.678912 } });
      };
    }, JSON.stringify(state));
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let calls = 0;
    let release;
    const delayed = new Promise((resolve) => { release = resolve; });
    await page.route("https://api.open-meteo.com/**", async (route) => {
      calls += 1;
      if (calls === 3) await delayed;
      await route.fulfill({ json: {
        current: { time: "2026-10-14T12:00", temperature_2m: -3, apparent_temperature: -3, precipitation: 0,
          rain: 0, showers: 0, snowfall: 0, weather_code: 2, wind_speed_10m: 5, is_day: 1 },
        hourly: {
          time: hourly.feelsC.map((_, i) => new Date(Date.parse(hourly.start) + i * 3600000).toISOString().slice(0, 16)),
          apparent_temperature: hourly.feelsC, precipitation_probability: hourly.rainChance,
          precipitation: hourly.precipitationMm, snowfall: hourly.snowfallCm, wind_speed_10m: hourly.windKph
        }
      } }).catch((error) => { if (calls !== 3) errors.push(error.message); });
    });
    const advance = (minutes) => page.clock.setFixedTime(new Date(now.getTime() + minutes * 60000));
    const resume = () => page.evaluate(() => {
      window.dispatchEvent(new Event("pageshow"));
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("online"));
    });
    await advance(0);
    await page.goto(url);
    assert.equal(await page.evaluate(() => window.requests), 0, "A browser grant alone is not opt-in.");
    await page.click("#weatherPill");
    if (evidence && browser.browserType().name() === "chromium") await page.screenshot({ path: evidence + "/07-opt-in.png" });
    await page.click("#enableForecastBtn");
    await page.locator("#weatherGenerateStatus").filter({ hasText: /Forecast updated/ }).waitFor();
    assert.equal(calls, 1);
    await page.click("#closeAdjustBtn");
    await page.waitForSelector("#layerPlanBtn");
    await advance(14);
    await page.reload();
    await resume();
    assert.equal(await page.evaluate(() => window.requests), 0, "A recent reading survives reload.");
    await advance(15);
    await page.reload();
    await page.waitForFunction((at) => JSON.parse(localStorage.getItem("fitRoulette.v1")).settings.weather.cached.fetchedAt === at,
      new Date(now.getTime() + 900000).toISOString());
    assert.equal(calls, 2, "An older reading refreshes on launch without a tap.");
    await page.click("#rerollBtn");
    assert.equal(await page.evaluate(() => window.requests), 1, "A reroll reuses weather.");
    await advance(180);
    await page.evaluate(() => { window.permission = "denied"; });
    await resume();
    await page.waitForFunction(() => window.__fitRouletteTest.getCurrentOutfit().day.hours[0].hour === 11);
    assert.equal(await page.evaluate(() => window.requests), 1, "Advance the forecast even when location is denied.");
    await page.evaluate(() => { window.permission = "granted"; });
    await resume();
    await page.waitForFunction(() => window.requests === 2);
    await page.click("#weatherPill");
    await page.selectOption("#contextMode", "manual");
    await page.fill("#manualTemperature", "86");
    release();
    await page.waitForFunction(() => !document.querySelector("#refreshWeatherBtn").disabled);
    assert.equal(await page.inputValue("#contextMode"), "manual");
    assert.equal(await page.inputValue("#manualTemperature"), "86");
    assert.equal(calls, 3);
    assert(!/latitude|longitude|12\.345|45\.678/.test(await page.evaluate(() => JSON.stringify({ ...localStorage }))));
    assert.deepEqual(errors, []);
    console.log("PASS automatic launch, resume, permission, manual override", browser.browserType().name());
  } finally { await context.close(); }
}

// Pause on either side of the provider boundary. Even a provider that ignores
// AbortSignal must not be able to commit a late result or throttle the retry.
async function interruptedWeather(browser, url) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", reducedMotion: "reduce" });
  try {
    await context.addInitScript((payload) => {
      window.__FIT_ROULETTE_TESTING__ = true;
      if (!localStorage.getItem("fitRoulette.v1")) localStorage.setItem("fitRoulette.v1", payload);
      Object.defineProperty(navigator, "permissions", { value: { query: async () => ({ state: "granted" }) } });
      window.locations = window.calls = 0;
      window.pause = "location";
      navigator.geolocation.getCurrentPosition = (done) => {
        window.locations++;
        const finish = () => done({ coords: { latitude: 12.345678, longitude: 45.678912 } });
        if (window.pause === "location") window.release = finish;
        else finish();
      };
      window.fetch = async (target) => {
        if (!String(target).startsWith("https://api.open-meteo.com/")) throw Error("Unexpected request");
        window.calls++;
        if (window.pause === "provider") await new Promise((resolve) => { window.release = resolve; });
        return { ok: true, json: async () => ({ current: { temperature_2m: 28, apparent_temperature: 28,
          precipitation: 0, rain: 0, showers: 0, snowfall: 0, weather_code: 0, wind_speed_10m: 1, is_day: 1 } }) };
      };
    }, JSON.stringify(closet()));
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.clock.setFixedTime(now);
    await page.goto(url);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("fitRoulette.signals.v1"))?.taste);
    const visible = (state) => page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
    const start = async (phase) => {
      await page.evaluate((value) => {
        window.release = null;
        window.pause = value;
        window.dispatchEvent(new Event("online"));
      }, phase);
      await page.waitForFunction(() => Boolean(window.release));
    };
    const saved = () => page.evaluate(() => localStorage.getItem("fitRoulette.v1"));
    let minute = 0;
    for (const phase of ["location", "provider"]) for (const reason of ["hidden", "insights"]) {
      minute += 20;
      const time = new Date(now.getTime() + minute * 60000);
      await page.clock.setFixedTime(time);
      await start(phase);
      if (reason === "hidden") await visible("hidden");
      else {
        await page.click('[data-screen="history"]');
        await page.click('#screen-history [data-segment="insights"]');
      }
      const snapshot = () => page.evaluate(() => [window.calls, localStorage.getItem("fitRoulette.v1"),
        localStorage.getItem("fitRoulette.signals.v1"), window.__fitRouletteTest.getCurrentOutfit().items.map((i) => i.id)]);
      const before = await snapshot();
      await page.evaluate(() => { window.pause = ""; window.release(); });
      await page.waitForFunction(() => !document.querySelector("#refreshWeatherBtn").disabled);
      assert.deepEqual(await snapshot(), before, phase + " interrupted by " + reason);
      if (reason === "hidden") await visible("visible");
      else await page.click('[data-screen="generate"]');
      await page.waitForFunction((at) => JSON.parse(localStorage.getItem("fitRoulette.v1")).settings.weather.cached.fetchedAt === at, time.toISOString());
      assert.equal(await page.evaluate(() => window.calls), before[0] + 1);
    }
    // A same-tab log during a refresh is retained. A different tab's save
    // invalidates weather in this tab even if the storage event arrives late.
    await page.clock.setFixedTime(new Date(now.getTime() + 100 * 60000));
    await start("provider");
    await page.click("#logBtn");
    await page.evaluate(() => window.release());
    await page.waitForFunction(() => !document.querySelector("#refreshWeatherBtn").disabled);
    const local = JSON.parse(await saved());
    assert.equal(local.history.length, 1);
    assert.equal(local.settings.weather.cached.fetchedAt, new Date(now.getTime() + 100 * 60000).toISOString());
    await page.waitForTimeout(650); // The app ignores accidental taps for 600 ms after logging.
    await page.click("#undoLogBtn");
    assert.equal(JSON.parse(await saved()).history.length, 0);
    const lateResponse = await context.newPage();
    await lateResponse.goto(url);
    await lateResponse.evaluate(() => { window.pause = "provider"; });
    await page.clock.setFixedTime(new Date(now.getTime() + 120 * 60000));
    await start("location");
    await lateResponse.evaluate(() => window.dispatchEvent(new Event("online")));
    await lateResponse.waitForFunction(() => Boolean(window.release));
    await page.clock.setFixedTime(new Date(now.getTime() + 100 * 60000));
    const other = await context.newPage();
    await other.goto(url);
    await other.click("#logBtn");
    await other.click('[data-screen="settings"]');
    await other.click("#disableWeatherBtn");
    const changed = await saved();
    assert.equal(JSON.parse(changed).history.length, 1);
    assert.equal(JSON.parse(changed).settings.weather.automatic, false);
    assert.equal(await lateResponse.evaluate(() => window.calls), 1);
    await lateResponse.evaluate(() => window.release());
    await lateResponse.waitForFunction(() => !window.__fitRouletteTest.getWeatherRefreshState().inFlight);
    assert.equal(await saved(), changed);
    const counts = () => page.evaluate(() => [window.locations, window.calls]);
    const before = await counts();
    await page.evaluate(() => { window.pause = ""; window.release(); });
    await page.waitForFunction(() => !window.__fitRouletteTest.getWeatherRefreshState().inFlight);
    await page.clock.setFixedTime(new Date(now.getTime() + 130 * 60000));
    await page.evaluate(() => window.__fitRouletteTest.ensureAutomaticWeather("visible-resume"));
    assert.deepEqual(await counts(), before);
    assert.equal(await saved(), changed);
    // A save in this older tab keeps the outfit logged in the other one.
    await page.click('[data-screen="settings"]');
    await page.selectOption("#themeSelect", "dark");
    const merged = JSON.parse(await saved());
    assert.equal(merged.settings.theme, "dark");
    assert.deepEqual(merged.history, JSON.parse(changed).history);
    assert.deepEqual(errors, []);
    console.log("PASS interrupted weather, resume and stale tab", browser.browserType().name());
  } finally { await context.close(); }
}

async function check(browser, url, colorScheme, width, size) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme, reducedMotion: "reduce" });
  try {
    const errors = [];
    const state = closet();
    const [, hoodie, shell] = state.wardrobe;
    await context.addInitScript((payload) => {
      window.__FIT_ROULETTE_TESTING__ = true;
      if (!localStorage.getItem("fitRoulette.v1")) localStorage.setItem("fitRoulette.v1", payload);
      navigator.geolocation.getCurrentPosition = () => { throw Error("Unexpected location request"); };
      if (navigator.permissions) navigator.permissions.query = async () => ({ state: "prompt" });
    }, JSON.stringify(state));
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (req) => { if (req.url().startsWith("https:")) errors.push("external request"); });
    page.setDefaultTimeout(7000);
    const shot = async (name) => {
      if (evidence && browser.browserType().name() === "chromium") {
        await page.waitForTimeout(300);
        await page.screenshot({ path: evidence + "/" + name + ".png" });
      }
    };
    const bytes = () => page.evaluate(() => [localStorage.getItem("fitRoulette.v1"), localStorage.getItem("fitRoulette.signals.v1")]);
    const ids = () => page.evaluate(() => window.__fitRouletteTest.getCurrentOutfit().items.map((i) => i.id));
    const press = (id) => page.locator('.piece-button[data-item-id="' + id + '"]').click();
    await page.clock.setFixedTime(now);
    await page.goto(url);
    await page.evaluate((px) => { document.documentElement.style.fontSize = px + "px"; }, size);
    const button = page.locator("#layerPlanBtn");
    await button.waitFor();
    // Let the scheduled startup taste test finish before taking a byte baseline.
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("fitRoulette.signals.v1"))?.taste);
    assert.equal(await page.locator("#outfitResult .piece-button").count(), 6);
    const saved = await bytes();
    const full = await ids();
    if (width === 390) await shot("01-today");
    await button.focus();
    await page.keyboard.press("Enter");
    const times = page.locator("#layerTimes button");
    assert.equal(await times.count(), 3);
    const order = page.locator("#layerOrder");
    assert.deepEqual(await order.locator("ol li").allTextContents(), ["BaseCotton tee", "MidHeather hoodie", "OuterRain shell"]);
    if (width === 390) await shot("02-morning");
    await times.nth(1).focus();
    await page.keyboard.press("Space");
    assert.deepEqual(await order.locator("ul li").allTextContents(), ["Heather hoodie", "Rain shell"]);
    assert.equal(await page.locator("#layerFigure .figure-mid, #layerFigure .figure-shell").count(), 0);
    if (width === 390) await shot("03-midday");
    if (width === 320) await shot("05-large-text");
    if (width > 900) await shot("06-desktop");
    await times.last().click();
    assert.equal(await page.locator("#layerFigure .figure-shell").count(), 1);
    assert.deepEqual(await order.locator("ul li").allTextContents(), ["Heather hoodie"]);
    if (width === 390) await shot("04-rain");
    assert.deepEqual(await page.evaluate(() => {
      const nodes = document.querySelectorAll("#layerDialog .item-form, #layerLook, #layerTimes button, #stage");
      return [...nodes].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.id || el.className);
    }), []);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement.id === "layerPlanBtn");
    assert.deepEqual(await bytes(), saved);
    assert.deepEqual(await ids(), full);

    if (width === 390) {
      await press(shell.id);
      await page.locator('[data-piece-action="remove"]').click();
      await page.reload();
      await button.click();
      assert(!/Rain shell/.test(await order.innerText()));
      await page.click("#closeLayerBtn");
      assert.deepEqual(await ids(), full.filter((id) => id !== shell.id));
      await page.evaluate(() => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === "fitRoulette.signals.v1") throw new Error("optional write failed");
          write.call(this, key, value);
        };
      });
      await page.click("#logBtn");
      const logs = JSON.parse((await bytes())[0]).history;
      assert.equal(logs.length, 1);
      assert.deepEqual(logs[0].itemIds, full.filter((id) => id !== shell.id));
      assert.equal(await button.isVisible(), false);
    } else if (width > 900) {
      await press(hoodie.id);
      await page.click('[data-piece-action="edit"]');
      assert(await page.locator("#matchingDetails").evaluate((el) => el.open));
      await page.click("#neverDetails summary");
      await page.selectOption("#neverItemsGroup", "layer");
      await page.check('#neverItemsChoices [data-relationship-item-id="' + shell.id + '"]');
      await page.click('#itemForm button[type="submit"]');
      await page.waitForSelector("#itemDialog", { state: "hidden" });
      const edited = JSON.parse((await bytes())[0]);
      assert.equal(edited.pairRelationships[0].type, "never");
      assert.equal(edited.history.length, 0);
      await page.reload();
      const next = await ids();
      assert(!(next.includes(hoodie.id) && next.includes(shell.id)));
    }
    assert.deepEqual(errors, []);
    console.log("PASS Layer plan", browser.browserType().name(), width, colorScheme, size);
  } finally { await context.close(); }
}

(async () => {
  const server = await serve();
  const url = "http://127.0.0.1:" + server.address().port + "/";
  try {
    const { chromium, webkit } = loadPlaywright();
    for (const engine of [chromium, webkit]) {
      const browser = await engine.launch();
      try {
        await automaticWeather(browser, url);
        await interruptedWeather(browser, url);
        await check(browser, url, "light", 390, 16);
        await check(browser, url, "dark", 320, 32);
        await check(browser, url, "dark", 1080, 16);
      } finally { await browser.close(); }
    }
  } finally { server.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
