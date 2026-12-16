// Wears the picker's first suggestion every day for a year and counts what went
// wrong. Closets are synthetic. Weather is real 2025 data for four cities.
const path = require("node:path");
const Garments = require("../garments.js");
const SmartCloset = require("../smart-closet.js");
const Stylist = require("../stylist.js");
const weather = require("./fixtures/weather-2025.json");

const START = Date.UTC(2025, 0, 1, 17);
const CREATED = "2025-01-01T12:00:00.000Z";

function random(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function maker() {
  let count = 0;
  return (subtype, color, overrides = {}) => SmartCloset.createItem({
    id: `${subtype.replace(/\W/g, "")}_${count += 1}`, name: `${color} ${subtype}`, ...SmartCloset.SUBTYPE_TEMPLATES[subtype], primaryColor: color, ...overrides
  }, { now: CREATED });
}

// The 62-piece closet from the December audit, including the two-tone
// rain-avoid sneaker that v1.6 kept suggesting.
function auditCloset() {
  const make = maker();
  const many = (subtype, ...colors) => colors.map((color) => make(subtype, color));
  return [
    ...many("t-shirt", "white", "black", "navy", "gray", "olive", "red", "light blue", "burgundy"), ...many("polo", "navy", "white", "green", "burgundy", "black"),
    ...many("button-down", "white", "light blue", "blue", "pink", "gray"), ...many("sweater", "gray", "navy", "cream", "green"),
    ...many("jeans", "navy", "blue", "black", "light blue"), ...many("chinos", "khaki", "navy", "olive", "gray"), ...many("dress pants", "charcoal", "navy"),
    ...many("cargos", "olive"), ...many("casual shorts", "khaki", "navy"), ...many("sneakers", "white", "black", "gray"),
    make("sneakers", "brown", { name: "Two-tone suede sneaker", secondaryColor: "cream", pattern: "multicolored", rainPolicy: "avoid" }),
    ...many("boots", "tan", "black"), ...many("dress shoes", "brown", "black"), ...many("hoodie", "gray", "black", "navy"), ...many("jacket", "black", "olive"),
    ...many("overshirt", "tan"), ...many("flannel", "red"), ...many("coat", "charcoal", "navy"), ...many("dress belt", "brown", "black"), ...many("casual belt", "brown"),
    ...many("dress socks", "navy", "black"), ...many("casual socks", "white", "gray", "black")
  ];
}

function randomCloset(seed) {
  const make = maker();
  const next = random(seed);
  const colors = SmartCloset.COLOR_PALETTE.filter((color) => color !== "multicolor");
  const plan = [["t-shirt", 6], ["polo", 3], ["button-down", 4], ["sweater", 3], ["jeans", 3], ["chinos", 3], ["dress pants", 2], ["casual shorts", 2], ["sneakers", 3],
    ["boots", 2], ["dress shoes", 2], ["hoodie", 2], ["jacket", 2], ["coat", 2], ["casual belt", 1], ["dress belt", 1], ["casual socks", 3], ["dress socks", 2]];
  return plan.flatMap(([subtype, count]) => Array.from({ length: count + Math.floor(next() * 3) - 1 || 1 }, () => make(subtype, colors[Math.floor(next() * colors.length)])));
}

function dayFor(city, index) {
  const [coldC, warmC, wet, snow, windy] = weather.cities[city][index % 365];
  return { coldC, warmC, wet: Boolean(wet), snow: Boolean(snow), windy: Boolean(windy), exposure: "outdoors" };
}

function occasionFor(index) {
  return ["work", "work", "friday", "casual", index % 14 < 7 ? "casual" : "date", "work", "work"][index % 7]; // 1 January 2025 was a Wednesday.
}

function wearYear(wardrobe, city, options = {}) {
  const history = [];
  const days = [];
  const from = options.from || 0;
  for (let offset = 0; offset < (options.days || 365); offset += 1) {
    const index = from + offset;
    const now = START + index * 86400000;
    const day = dayFor(city, index);
    const occasion = options.occasion || occasionFor(index);
    const started = performance.now();
    const request = { wardrobe, history, pairRelationships: [], bannedCombos: [], occasion, day, now };
    const result = Stylist.pick(request);
    const outfit = result.outfits[0];
    days.push({ index, occasion, day, outfit, notices: result.notices, error: result.error, ms: performance.now() - started, considered: result.considered });
    if (outfit) history.push({ id: `log_${index}`, date: new Date(now).toISOString(), itemIds: outfit.items.map((item) => item.id) });
  }
  return days;
}

// Judge finished days without using the picker's own score.
function judge(days, wardrobe) {
  const report = {
    days: days.length, noOutfit: 0, freezing: 0, freezingWithCoat: 0, coldEnough: 0, coldDays: 0, shortsInCold: 0, sweaterAndHoodie: 0,
    wetDays: 0, rainAvoidWorn: 0, topAgainWithin3Days: 0, shoesNextDay: 0, outfitAgainWithin14Days: 0, tooHotAtNoon: 0, offOccasion: 0
  };
  const shoes = new Map();
  const used = new Set();
  const recent = [];
  days.forEach(({ outfit, day, occasion }) => {
    if (!outfit) { report.noOutfit += 1; recent.push(null); return; }
    const has = (subtype) => outfit.items.some((item) => item.subtype === subtype);
    const top = outfit.items.find((item) => item.category === "top" && item.id !== outfit.midId) || outfit.items.find((item) => item.category === "top");
    const shoe = outfit.items.find((item) => item.category === "shoes");
    const clothes = outfit.items.filter((item) => item.category !== "belt" && item.category !== "accessory");
    const total = clothes.reduce((sum, item) => sum + Garments.cloOf(item), Garments.UNDERWEAR_CLO);
    // What is left once layers come off. A sweater over a shirt comes off too.
    const core = clothes.filter((item) => item.category !== "layer" && item.category !== "socks" && item.id !== outfit.midId);
    if (day.coldC <= 0) { report.freezing += 1; if (has("coat") || has("jacket")) report.freezingWithCoat += 1; }
    if (day.coldC <= 10) { report.coldDays += 1; if (total >= Stylist.needFor(day.coldC) - 0.25) report.coldEnough += 1; }
    if (day.warmC < 18 && outfit.items.some((item) => item.bottomLength === "short")) report.shortsInCold += 1;
    if (has("sweater") && has("hoodie")) report.sweaterAndHoodie += 1;
    if (day.wet) { report.wetDays += 1; if (outfit.items.some((item) => item.rainPolicy === "avoid")) report.rainAvoidWorn += 1; }
    if (day.warmC >= 26 && core.reduce((sum, item) => sum + Garments.cloOf(item), 0) > 0.6) report.tooHotAtNoon += 1;
    if (Math.abs(clothes.filter((item) => !["layer", "socks"].includes(item.category)).reduce((sum, item, at, list) => sum + item.formality / list.length, 0) - Stylist.OCCASIONS[occasion].target) > 1.25) report.offOccasion += 1;
    const signature = Stylist.signatureOf(clothes.filter((item) => item.category !== "socks"));
    if (recent.slice(-3).some((past) => past?.top === top.id)) report.topAgainWithin3Days += 1;
    if (recent.at(-1)?.shoe === shoe.id) report.shoesNextDay += 1;
    if (recent.slice(-14).some((past) => past?.signature === signature)) report.outfitAgainWithin14Days += 1;
    recent.push({ top: top.id, shoe: shoe.id, signature });
    shoes.set(shoe.name, (shoes.get(shoe.name) || 0) + 1);
    outfit.items.forEach((item) => used.add(item.id));
  });
  report.topShoe = [...shoes].sort((a, b) => b[1] - a[1])[0] || null;
  report.closetWorn = `${used.size}/${wardrobe.length}`;
  report.closetShare = used.size / wardrobe.length;
  const times = days.map((day) => day.ms).sort((a, b) => a - b);
  report.medianMs = Math.round(times[Math.floor(times.length / 2)] * 10) / 10;
  report.slowestMs = Math.round(times.at(-1) * 10) / 10;
  report.combinations = Math.max(...days.map((day) => day.considered || 0));
  return report;
}

module.exports = { auditCloset, randomCloset, wearYear, judge, dayFor, occasionFor, maker, random, weather, START };

if (require.main === module) {
  const closet = auditCloset();
  for (const city of Object.keys(weather.cities)) {
    const days = wearYear(closet, city);
    console.log(city, JSON.stringify(judge(days, closet)));
    if (process.argv.includes("--show")) days.filter((day) => day.index % 12 === 0).forEach(({ index, day, occasion, outfit }) => {
      console.log(`  day ${index} ${occasion.padEnd(8)} ${String(day.coldC).padStart(5)}..${String(day.warmC).padEnd(5)}${day.wet ? " wet" : "    "}${day.snow ? " snow" : ""} ${outfit ? `${outfit.items.map((item) => item.name).join(" + ")} (${outfit.clo})` : "none"}`);
    });
  }
  console.log(path.basename(__filename), "done");
}
