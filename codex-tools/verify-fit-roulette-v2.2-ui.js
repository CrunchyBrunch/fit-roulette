const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const { loadPlaywright, fixture, serve } = require("./verify-fit-roulette-v1.6.2-ui.js");
const latest = fs.readFileSync(`${__dirname}/../app.js`, "utf8").match(/APP_VERSION = "([^"]+)"/)[1];

const bytes = (page) => page.evaluate(() => JSON.stringify(Object.fromEntries(
  Object.keys(localStorage).sort().map((key) => [key, localStorage.getItem(key)]))));
const history = (page) => page.locator('[data-screen="history"]').click();
const ids = (page) => page.locator("[data-log-id]").evaluateAll((cards) => cards.map((card) => card.dataset.logId));
const day = (page, key) => page.locator('[data-day="' + key + '"]');
const selected = (page) => page.evaluate(() => document.activeElement.dataset.day);

function examples() {
  const state = fixture();
  const timed = state.history[0];
  timed.date = "2026-09-02T02:30:00Z";
  timed.itemSnapshots[0].name = "Café polo";
  timed.itemSnapshots[0].imageUrl = "https://example.invalid/never-load";
  const extra = (id, date, name) => ({ ...timed, id, date, itemSnapshots: [{ ...timed.itemSnapshots[0], name }] });
  state.history.push(extra("old", "2024-02-29", "Travel polo"), extra("bad", "2026-02-30", "Bad date"),
    extra("future", "2026-09-08", "Future polo"), extra("duplicate", "2024-01-01", "First"),
    extra("duplicate", "2024-01-01", "Second"));
  return state;
}

async function open(browser, url, options, state = examples()) {
  const chromium = browser.browserType().name() === "chromium";
  const context = await browser.newContext({ ...options, reducedMotion: "reduce", timezoneId: chromium ? undefined : "America/Los_Angeles" });
  await context.addInitScript((state) => {
    if (!localStorage.getItem("fitRoulette.v1")) {
      localStorage.setItem("fitRoulette.v1", JSON.stringify(state));
      localStorage.setItem("fitRoulette.v1.recovery.schema5", "original\n  bytes");
    }
    window.__FIT_ROULETTE_TESTING__ = true;
    window.__calls = 0;
    navigator.geolocation.getCurrentPosition = () => { window.__calls++; };
  }, state);
  const page = await context.newPage();
  const cdp = chromium ? await context.newCDPSession(page) : null;
  await cdp?.send("Emulation.setTimezoneOverride", { timezoneId: "America/Los_Angeles" });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (request) => { if (!request.url().startsWith(url)) errors.push(request.url()); });
  await page.clock.setFixedTime(new Date("2026-09-05T18:00:00Z"));
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
  await page.reload();
  await page.waitForFunction(() => {
    const signals = window.__fitRouletteTest.getSignals();
    return !signals.events.length || Boolean(signals.taste);
  });
  return { page, context, errors, cdp };
}

async function fit(page) {
  const overflow = await page.evaluate(() => [...document.querySelectorAll("#screen-history, #screen-history *")]
    .filter((el) => el.clientWidth && !el.matches("input, select, .visually-hidden, svg, svg *") &&
      el.scrollWidth > el.clientWidth + 2).map((el) => [el.id || el.className, el.clientWidth, el.scrollWidth]));
  assert.deepEqual(overflow, []);
}

async function check(browser, url, width, colorScheme) {
  const { page, context, errors, cdp } = await open(browser, url, { viewport: { width, height: 850 }, colorScheme });
  try {
    const before = await bytes(page);
    await history(page);
    if (width === 320) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await fit(page);
    assert.equal(await page.locator("#historyDays [tabindex='0']").count(), 1);
    const first = day(page, "2026-09-01");
    assert.match(await first.getAttribute("aria-label"), /2 outfits/);
    assert.equal(await first.locator(".history-tally").innerText(), "2");
    assert.equal(await page.locator("[data-log-id=duplicate] [data-action=delete-log]").count(), 0);
    assert.match(await page.locator("[data-log-id=log-generated]").innerText(), /Café polo/);
    assert.match(await page.locator("[data-log-id=log-generated]").innerText(), /Missing garment reference/);
    await first.focus();
    for (const [key, expected] of [["ArrowLeft", "2026-08-31"], ["Home", "2026-08-30"], ["End", "2026-09-05"],
      ["ArrowDown", "2026-09-12"], ["ArrowUp", "2026-09-05"], ["PageUp", "2026-08-05"],
      ["Shift+PageDown", "2027-08-05"], ["Shift+PageUp", "2026-08-05"], ["PageDown", "2026-09-05"]]) {
      await page.keyboard.press(key);
      assert.equal(await selected(page), expected);
    }
    await page.keyboard.press("Enter");
    assert.deepEqual(await ids(page), []);
    assert.match(await page.locator("#historyList").innerText(), /No outfits logged/);
    await first.click();
    assert.deepEqual(await ids(page), ["log-generated", "same-day"]);
    const selectedColors = () => first.evaluate(async (button) => {
      await new Promise(requestAnimationFrame);
      await Promise.all(button.getAnimations().map((animation) => animation.finished));
      const style = getComputedStyle(button);
      return [style.color, style.backgroundColor];
    });
    await page.mouse.move(1, 1);
    const colors = await selectedColors();
    await first.hover();
    assert.deepEqual(await selectedColors(), colors, "Hover must preserve the selected date's contrast");
    await page.click("#manualLogHistoryBtn");
    assert.equal(await page.inputValue("#manualLogDate"), "2026-09-01");
    await page.click("#closeManualLogBtn");
    await page.click("[data-log-id=log-generated] [data-piece=top-one]");
    assert((await ids(page)).includes("old"));
    assert(!(await ids(page)).includes("same-day"));
    await page.click("[data-log-id=log-generated] [data-piece=bottom]");
    assert.equal(await page.locator("#historyPins button").count(), 2);
    await page.fill("#historySearch", "cafe khaki");
    assert.deepEqual(await ids(page), ["log-generated"]);
    await fit(page);
    await first.click();
    await page.click("#historyWholeDay");
    assert.deepEqual(await ids(page), ["log-generated", "same-day"]);
    await page.fill("#historySearch", "cafe");
    await page.click("#historyLayout");
    assert.equal(await page.isVisible("#historyCalendar"), false);
    assert.deepEqual(await ids(page), ["log-generated"]);
    await page.fill("#historySearch", "unmatched");
    assert.match(await page.innerText("#historyList"), /No matches/);
    await page.click("#historyClear");
    await page.click("#historyFlagged");
    assert.deepEqual(await ids(page), ["future", "bad"]);
    await page.click("#historyLayout");
    await day(page, "2026-09-08").click();
    assert.deepEqual(await ids(page), ["future"]);
    assert.match(await page.innerText("#historyCount"), /0 outfits.*1 to check/);
    await page.selectOption("#historyMonth", "2024-02");
    assert.deepEqual(await ids(page), ["old"]);
    await page.click("#historyDates");
    await page.selectOption("#historyZone", "Asia/Tokyo");
    await fit(page);
    await day(page, "2026-09-01").click();
    assert.deepEqual(await ids(page), ["same-day"]);
    await day(page, "2026-09-02").click();
    assert.deepEqual(await ids(page), ["log-generated"]);
    assert.deepEqual(await bytes(page), before, "Searching and traveling are read only");
    assert.equal(await page.evaluate(() => window.__calls), 0);
    await page.click("[data-log-id=log-generated] [data-action=edit-log]");
    assert.equal(await page.inputValue("#manualLogDate"), "2026-09-01");
    assert.match(await page.innerText("#manualTravelNotice"), /2026-09-02/);
    await page.fill("#manualLogNote", "Only the note changed");
    if (cdp) {
      // Simulate arriving in a new zone with the editor still open.
      await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "Asia/Tokyo" });
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      assert.equal(await page.inputValue("#manualLogDate"), "2026-09-01");
    }
    await page.click("#manualLogSubmitBtn");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("fitRoulette.v1")).history[0]);
    assert.equal(saved.date, "2026-09-02T02:30:00Z");
    assert.equal(saved.context.temperatureC, 21);
    assert.equal(saved.note, "Only the note changed");
    assert(!((await bytes(page)).includes("Tokyo")));
    assert.deepEqual(await ids(page), ["log-generated"]);
    assert.deepEqual(errors, []);
    console.log("PASS History UI", browser.browserType().name(), width, colorScheme);
  } finally { await context.close(); }
}

async function importedIds(browser, url) {
  const state = fixture();
  const idsByTop = new Map([["top-one", "shirt\r1"], ["top-two", "shirt\n1"]]);
  for (const item of state.wardrobe) item.id = idsByTop.get(item.id) || item.id;
  for (const [i, row] of state.history.entries()) {
    row.id = i === 0 ? "log\r1" : "log\n1";
    row.itemIds = row.itemIds.map((id) => idsByTop.get(id) || id);
    for (const item of row.itemSnapshots) item.id = idsByTop.get(item.id) || item.id;
  }
  const { page, context, errors } = await open(browser, url, { viewport: { width: 393, height: 852 } }, state);
  try {
    await history(page);
    assert.deepEqual(await ids(page), ["log\r1", "log\n1", "log\n1"]);
    await page.getByRole("button", { name: /Filter by Saved Navy Top/ }).click();
    assert.deepEqual(await ids(page), ["log\r1"]);
    await page.locator("#historyPins button").click();
    assert.equal(await page.locator("[data-action=edit-log]").count(), 1);
    await page.click("[data-action=edit-log]");
    assert.equal(await page.inputValue("#manualLogNote"), "Original note");
    assert.equal(await page.locator("[data-remove-manual-item]").first().getAttribute("data-remove-manual-item"), "shirt\r1");
    assert.equal(await page.locator("input[name=manualItem]:checked").first().getAttribute("value"), "shirt\r1");
    await page.click("#closeManualLogBtn");
    assert.equal(await page.locator("[data-action=delete-log]").count(), 1);
    page.once("dialog", (dialog) => dialog.accept());
    await page.click("[data-action=delete-log]");
    assert.deepEqual(await ids(page), ["log\n1", "log\n1"]);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("fitRoulette.v1")).history.map((row) => row.note)),
      ["Second same-day record", "Legacy occasion"]);
    assert.deepEqual(errors, []);
    console.log("PASS imported identities", browser.browserType().name());
  } finally { await context.close(); }
}

// Serve the actual prior shell, then swap only the server's responses. An
// existing installation must be able to cache the new module at a project path.
async function upgrade(browser, server, version, revision) {
  const current = server.listeners("request")[0];
  const prefix = "/fit-roulette/";
  const files = new Map();
  let old = true;
  function release(req, res) {
    if (!req.url.startsWith(prefix)) { res.writeHead(404); res.end(); return; }
    req.url = req.url.slice(prefix.length - 1);
    if (!old) return current(req, res);
    const file = new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    if (!/^(?:icons\/[\w-]+\.png|[\w-]+\.(js|css|html|json))$/.test(file)) { res.writeHead(404); res.end(); return; }
    if (!files.has(file)) files.set(file, execFileSync("git", ["show", revision + ":" + file]));
    const mime = { html: "text/html", js: "text/javascript", css: "text/css", png: "image/png", json: "application/json" };
    res.writeHead(200, { "Content-Type": mime[file.split(".").pop()], "Cache-Control": "no-store" });
    res.end(files.get(file));
  }
  server.removeListener("request", current).on("request", release);
  const url = "http://127.0.0.1:" + server.address().port + prefix;
  const { page, context, errors } = await open(browser, url, { viewport: { width: 393, height: 852 } });
  try {
    assert.deepEqual(await page.evaluate(() => caches.keys()), ["fit-roulette-v" + version]);
    const primary = () => page.evaluate(() => [localStorage.getItem("fitRoulette.v1"), localStorage.getItem("fitRoulette.v1.recovery.schema5")]);
    const before = await primary();
    old = false;
    await page.reload();
    await page.waitForFunction((v) => navigator.serviceWorker.controller?.state === "activated" &&
      navigator.serviceWorker.controller.scriptURL.endsWith(`sw.js?v=${v}`), latest);
    assert.deepEqual(await page.evaluate(() => caches.keys()), ["fit-roulette-v" + latest]);
    await context.setOffline(true);
    await page.close();
    const offline = await context.newPage();
    await offline.goto(url);
    await history(offline);
    await offline.fill("#historySearch", "travel polo");
    assert.deepEqual(await ids(offline), ["old"]);
    assert.deepEqual(await offline.evaluate(() => [localStorage.getItem("fitRoulette.v1"), localStorage.getItem("fitRoulette.v1.recovery.schema5")]), before);
    assert.deepEqual(errors, []);
    console.log("PASS", version, "installation to 2.3, offline new tab, data preserved");
  } finally {
    await context.close();
    server.removeListener("request", release).on("request", current);
  }
}

(async () => {
  const server = await serve();
  const url = "http://127.0.0.1:" + server.address().port + "/";
  try {
    const { chromium, webkit } = loadPlaywright();
    for (const type of [chromium, webkit]) {
      const browser = await type.launch();
      try {
        await importedIds(browser, url);
        await check(browser, url, 320, "dark");
        await check(browser, url, 1080, "light");
        if (type === chromium) {
          await upgrade(browser, server, "2.1.0", "963e0d0e1972b1ba4c1474c77ec54f1b2208a915");
          await upgrade(browser, server, "2.2.0", "467c1f50fb18a46f376b6444a6d9d3147a144da2");
          await upgrade(browser, server, "2.3.0", "72b24542f54350ee001ddeaf6fa28ce0f099cb83");
        }
      } finally { await browser.close(); }
    }
  } finally { server.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
