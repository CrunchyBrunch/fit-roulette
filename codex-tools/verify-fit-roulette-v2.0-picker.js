// The picker's rules, then a simulated year in four cities. Every number below
// is a promise the app makes, judged without using the picker's own score.
const assert = require("node:assert/strict");
const ContextEngine = require("../context-engine.js");
const Garments = require("../garments.js");
const SmartCloset = require("../smart-closet.js");
const Stylist = require("../stylist.js");
const { auditCloset, randomCloset, wearYear, judge, maker, weather, START } = require("./simulate-outfits.js");

const make = maker();
const NOW = START;
const cold = { coldC: -4, warmC: 3, wet: false, snow: false, windy: false, exposure: "outdoors" };
const mild = { ...cold, coldC: 19, warmC: 23 };
const hot = { ...cold, coldC: 25, warmC: 32 };
const rainy = { ...cold, coldC: 12, warmC: 16, wet: true };
const pick = (wardrobe, options = {}) => Stylist.pick({ wardrobe, history: [], occasion: "casual", day: cold, now: NOW, ...options });
const has = (outfit, item) => outfit.items.some((entry) => entry.id === item.id);

// --- hard rules --------------------------------------------------------------
{
  const tee = make("t-shirt", "white");
  const sweater = make("sweater", "gray");
  const hoodie = make("hoodie", "navy");
  const coat = make("coat", "charcoal");
  const jeans = make("jeans", "navy");
  const shorts = make("casual shorts", "khaki");
  const sneakers = make("sneakers", "white");
  const suede = make("sneakers", "brown", { rainPolicy: "avoid", preference: "favorite" });
  const socks = make("casual socks", "gray");
  const closet = [tee, sweater, hoodie, coat, jeans, shorts, sneakers, suede, socks];

  const winter = pick(closet).outfits;
  assert(winter.length > 4);
  assert(winter.every((outfit) => !has(outfit, shorts)), "No shorts in the cold.");
  assert(winter.every((outfit) => !(has(outfit, sweater) && has(outfit, hoodie))), "Never a sweater with a hoodie.");
  assert(has(winter[0], coat), "Freezing weather needs the coat.");
  assert(winter[0].midId && winter[0].shellId, "Freezing weather uses a middle and an outer layer when the closet has both.");

  const wet = pick(closet, { day: rainy }).outfits;
  assert(wet.length && wet.every((outfit) => !has(outfit, suede)), "Rain-avoid means avoid, even for a favorite.");

  const summer = pick(closet, { day: hot }).outfits[0];
  assert(!summer.midId && !summer.shellId, "Hot days need no layers.");
  assert(has(summer, shorts));
  assert(pick(closet, { day: null }).outfits.every((outfit) => !outfit.midId && !outfit.shellId), "Without weather, layers would be a guess.");

  // The only shoes are wrong for rain: still dress the person, and say so.
  const stuck = pick([tee, jeans, suede, socks], { day: rainy });
  assert.equal(stuck.outfits.length, 1);
  assert.deepEqual(stuck.notices, [{ code: "rain", slot: "shoes" }]);

  // The same stacking rule holds for swaps and for Insights coverage.
  const request = { wardrobe: closet, history: [], occasion: "casual", day: cold, now: NOW };
  const layered = Stylist.evaluate(request, [tee, hoodie, coat, jeans, sneakers, socks]);
  const swaps = Stylist.alternatives(request, layered, tee.id).map((choice) => choice.replacementId);
  assert(!swaps.includes(sweater.id), "A swap cannot put a sweater under a hoodie.");
  assert(Stylist.alternatives(request, layered, hoodie.id).some((choice) => choice.replacementId === sweater.id), "Swapping the hoodie for the sweater is fine.");
  assert.equal(SmartCloset.semanticCompatibility([sweater, hoodie], "casual", {}).valid, false);
}

// --- belts and socks follow the outfit ---------------------------------------
{
  const base = [make("t-shirt", "white"), make("polo", "navy"), make("jeans", "navy"), make("chinos", "olive"), make("sneakers", "white"), make("sneakers", "brown"), make("boots", "black")];
  const extras = [make("casual belt", "brown"), make("casual socks", "brown")];
  const plain = [make("casual belt", "black"), make("casual socks", "black")];
  const order = (wardrobe) => pick(wardrobe, { day: mild }).outfits.map((outfit) => outfit.coreSignature);
  assert.deepEqual(order([...base, ...extras]), order([...base, ...plain]), "Belts and socks must not change which outfit wins.");
  const dress = [make("button-down", "white", { occasions: ["work"] }), make("dress pants", "navy"), make("dress shoes", "brown", { rainPolicy: "okay" }), make("dress belt", "black"), make("dress belt", "brown"), make("dress socks", "navy")];
  const work = pick(dress, { occasion: "work", day: mild }).outfits[0];
  assert.equal(work.items.find((item) => item.category === "belt").primaryColor, "brown", "The belt matches the shoes.");
}

// --- pair rules, bans, locks, limits and repeatability -----------------------
{
  const closet = auditCloset();
  const first = pick(closet).outfits;
  assert.deepEqual(pick(closet).outfits.map((outfit) => [outfit.signature, outfit.score]), first.map((outfit) => [outfit.signature, outfit.score]), "The same day gives the same answer.");
  const [a, b] = first[0].items;
  const never = [{ type: "never", itemIds: SmartCloset.canonicalPair(a.id, b.id) }];
  assert(pick(closet, { pairRelationships: never }).outfits.every((outfit) => !(has(outfit, a) && has(outfit, b))), "Never pair holds everywhere.");
  assert(pick(closet, { bannedCombos: [{ itemIds: first[0].items.map((item) => item.id) }] }).outfits.every((outfit) => outfit.signature !== first[0].signature), "A banned outfit stays banned.");
  for (const subtype of ["t-shirt", "casual shorts", "boots", "jacket", "flannel", "casual belt", "casual socks"]) {
    const item = closet.find((entry) => entry.subtype === subtype && entry.occasions.includes("casual"));
    const locked = pick(closet, { lockedId: item.id }).outfits;
    assert(locked.length && locked.every((outfit) => has(outfit, item)), `Keeping a ${subtype} must hold in every outfit.`);
  }
  const core = first[0].coreSignature;
  const mainIds = core.split("|");
  const rested = [{ id: "x", date: new Date(NOW - 86400000).toISOString(), itemIds: [first[0].sockId] }];
  assert(pick(closet, { bannedCombos: [{ itemIds: mainIds }], history: rested }).outfits.every((outfit) => outfit.coreSignature !== core), "New socks cannot bring a banned outfit back.");
  assert(pick(closet, { quiet: new Set([core]), history: rested }).outfits.every((outfit) => outfit.coreSignature !== core), "An outfit you turned down stays away.");
  const lighter = pick(closet, { limits: { maxClo: first[0].clo - 0.07 } }).outfits;
  assert(lighter.length && lighter.every((outfit) => outfit.clo < first[0].clo), "Too warm gives something lighter.");
  // Asking again changes the main pieces, not one sock.
  const seen = [];
  for (let turn = 0; turn < 6; turn += 1) seen.push(Stylist.next(first, seen));
  assert.equal(new Set(seen.map((outfit) => outfit.coreSignature)).size, 6);
  for (let at = 1; at < seen.length; at += 1) assert.notEqual(seen[at].topId, seen[at - 1].topId, "Each new outfit changes the top.");
  assert(new Set(seen.map((outfit) => outfit.items.find((item) => item.category === "shoes").id)).size >= 3, "Asking again also moves the shoes around.");
  assert.equal(pick(closet.filter((item) => item.category !== "shoes")).error, "missing");
}

// --- the rest of the day, not only right now ---------------------------------
{
  const at = (hour) => new Date(2026, 9, 14, hour, 5);
  const hourly = (fill) => {
    const start = new Date(2026, 9, 14, 0);
    const value = (key) => Array.from({ length: 48 }, (_, index) => fill(new Date(start.getTime() + index * 3600000).getHours())[key]);
    return { start: start.toISOString(), feelsC: value("feels"), rainChance: value("rain"), precipitationMm: value("mm"), snowfallCm: value("snow"), windKph: value("wind") };
  };
  const now = at(8);
  const cached = {
    temperatureC: 6, apparentTemperatureC: 5, condition: "clear", precipitationMm: 0, rainMm: 0, showersMm: 0, snowfallCm: 0, windKph: 5, isDay: true, observedAt: "", fetchedAt: at(7).toISOString(),
    hourly: hourly((hour) => ({ feels: hour < 10 ? 5 : 19, rain: hour === 17 ? 80 : 0, mm: 0, snow: 0, wind: 5 }))
  };
  const day = (when, input = {}) => ContextEngine.deriveDay({ now: when.getTime(), cachedWeather: cached, context: ContextEngine.deriveEffectiveContext({ mode: "automatic", cachedWeather: cached, now: when.getTime(), ...input }) });
  const morning = day(now);
  assert.deepEqual([morning.coldC, morning.warmC, morning.wet, morning.wetFromHour], [5, 19, true, 17], "An evening shower is known in the morning.");
  assert.equal(day(at(18)).coldC, 19, "By evening the cold morning no longer counts.");
  assert.equal(day(now, { adjustment: "colder" }).coldC, 2);
  assert.equal(day(now, { ignore: true }), null);
  assert.equal(day(at(15)).source, "forecast", "A morning forecast still works in the afternoon, with no signal.");
  assert.equal(ContextEngine.deriveDay({ now: at(20).getTime(), cachedWeather: cached, context: ContextEngine.deriveEffectiveContext({ mode: "automatic", cachedWeather: cached, now: at(20).getTime() }) }), null, "A forecast older than 12 hours is not used.");
  const damaged = ContextEngine.normalizeCachedWeather({ ...cached, hourly: { ...cached.hourly, feelsC: ["warm"] } });
  assert(damaged && !damaged.hourly, "A damaged forecast is dropped without losing the reading.");
  assert(!/latitude|longitude|timezone/i.test(JSON.stringify(ContextEngine.normalizeCachedWeather({ ...cached, latitude: 1 }))));
}

// --- names that collide with built-in object keys ----------------------------
for (const color of ["constructor", "__proto__", "toString", "Plum Smoke", "", null]) {
  assert.doesNotThrow(() => Garments.hexFor(color), `A color named ${color} must not break the screen.`);
  assert.match(require("../art.js").piece({ category: "top", subtype: "polo", primaryColor: color }), /^<svg/);
}

// --- warmth numbers ----------------------------------------------------------
for (let t = -20; t < 35; t += 1) assert(Stylist.needFor(t) >= Stylist.needFor(t + 1), "Colder never asks for less clothing.");
assert(Garments.cloOf(make("sweater", "gray", { warmth: "very_warm" })) > Garments.cloOf(make("sweater", "gray")), "A saved warmth changes the estimate.");

// --- a year of outfits -------------------------------------------------------
const totals = { days: 0, freezing: 0, cold: 0, wet: 0 };
const closets = [["audit", auditCloset()], ...[97, 194, 291, 388].map((seed) => [`random ${seed}`, randomCloset(seed)])];
const slowest = [];
for (const [name, closet] of closets) for (const city of Object.keys(weather.cities)) {
  const days = wearYear(closet, city);
  const report = judge(days, closet);
  const where = `${name} closet in ${city}`;
  assert.equal(report.noOutfit, 0, `${where}: every day needs an outfit.`);
  assert.equal(report.freezingWithCoat, report.freezing, `${where}: a coat or jacket every freezing day.`);
  assert(report.coldEnough >= report.coldDays * 0.97, `${where}: warm enough on cold days (${report.coldEnough}/${report.coldDays}).`);
  assert.equal(report.shortsInCold, 0, where);
  assert.equal(report.sweaterAndHoodie, 0, where);
  // Rain-avoid pieces appear only when that slot had nothing else.
  days.filter((day) => day.day.wet && day.outfit.items.some((item) => item.rainPolicy === "avoid")).forEach((day) => {
    const slots = new Set(day.notices.filter((notice) => notice.code === "rain").map((notice) => notice.slot));
    assert(day.outfit.items.filter((item) => item.rainPolicy === "avoid").every((item) => slots.has(item.category)), `${where}: rain-avoid worn without a reason on day ${day.index}.`);
  });
  assert(report.tooHotAtNoon <= 3, `${where}: overdressed on ${report.tooHotAtNoon} hot days.`);
  assert(report.topAgainWithin3Days <= 8, `${where}: tops repeat too soon.`);
  assert(report.outfitAgainWithin14Days <= 4, `${where}: outfits repeat too soon.`);
  assert(report.offOccasion <= 8, `${where}: wrong dress level.`);
  assert(report.closetShare >= 0.9, `${where}: only ${report.closetWorn} pieces ever worn.`);
  totals.days += report.days;
  totals.freezing += report.freezing;
  totals.cold += report.coldDays;
  totals.wet += report.wetDays;
  slowest.push(report.slowestMs);
}

// --- a closet far larger than usual ------------------------------------------
{
  const make2 = maker();
  const colors = SmartCloset.COLOR_PALETTE.filter((color) => color !== "multicolor");
  const large = [["t-shirt", 30], ["polo", 15], ["button-down", 20], ["sweater", 12], ["jeans", 12], ["chinos", 12], ["sneakers", 12], ["boots", 6], ["hoodie", 10], ["jacket", 8], ["coat", 6], ["casual socks", 10]]
    .flatMap(([subtype, count]) => Array.from({ length: count }, (_, index) => make2(subtype, colors[(index * 5) % colors.length])));
  const started = performance.now();
  const result = pick(large);
  const ms = performance.now() - started;
  assert(result.outfits.length && result.exact === false, "Very large closets use a shortlist and say so.");
  assert(ms < 1500, `Large closet took ${Math.round(ms)}ms.`);
}

console.log(JSON.stringify({ ok: true, simulatedDays: totals.days, freezingDays: totals.freezing, coldDays: totals.cold, wetDays: totals.wet, slowestPickMs: Math.max(...slowest) }));
