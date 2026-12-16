// Does the taste test tell real preferences from noise? Simulated people use
// the app for months. Some have real likes and dislikes. Some choose at random.
const Garments = require("../garments.js");
const Signals = require("../signals.js");
const Stylist = require("../stylist.js");
const { auditCloset, randomCloset, dayFor, occasionFor, random, START } = require("./simulate-outfits.js");

// Likes come from the person and the thing, never from the order they are met,
// so the same person can be run twice and compared.
function gaussian(key) {
  return Math.sqrt(-2 * Math.log(1 - Stylist.hash(`${key}:a`) * 0.999999)) * Math.cos(2 * Math.PI * Stylist.hash(`${key}:b`));
}

// Hidden likes: per color, per kind of garment and per item. Strength is how
// far, in picker points, a typical like or dislike moves the person.
function person(seed, strength) {
  const next = random(seed * 7919 + 13);
  const memory = new Map();
  const like = (key, spread) => { if (!memory.has(key)) memory.set(key, gaussian(`${seed}:${key}`) * spread * strength); return memory.get(key); };
  const opinion = (items) => items.filter((item) => !["belt", "socks", "accessory"].includes(item.category))
    .reduce((sum, item) => sum + like(`c:${item.category}:${Garments.canonicalColor(item.primaryColor)}`, 0.8) + like(`k:${item.subtype}`, 0.6) + like(`i:${item.id}`, 0.5), 0);
  return { next, opinion };
}

// Lives with the app for a number of days. Returns the same records the app
// would have stored.
function live(closet, seed, strength, days, taste = null) {
  const who = person(seed, strength);
  const state = Signals.fresh();
  const history = [];
  let delight = 0;
  let firstPicks = 0;
  for (let index = 0; index < days; index += 1) {
    const now = START + index * 86400000;
    const occasion = occasionFor(index);
    const request = { wardrobe: closet, history, occasion, day: dayFor("chicago", index + 90), now, taste };
    const { outfits } = Stylist.pick(request);
    const seen = [];
    for (let turn = 0; turn < 6; turn += 1) {
      const outfit = Stylist.next(outfits, seen);
      if (!outfit) break;
      const at = new Date(now + turn * 60000).toISOString();
      const items = outfit.items.map((item) => item.id);
      // The app records what the standard picker thought at that moment.
      const score = Stylist.evaluate({ ...request, taste: null }, outfit.items)?.score;
      Signals.record(state, { at, type: "shown", occasion, items, score });
      const opinion = who.opinion(outfit.items);
      const wears = turn === 5 || who.next() < (strength ? 1 / (1 + Math.exp(-(opinion + 0.2))) : 0.5);
      if (wears) {
        Signals.record(state, { at, type: "wear", occasion, items, score });
        history.push({ id: `l${index}`, date: at, occasion, itemIds: items, source: "generated" });
        delight += opinion;
        if (!turn) firstPicks += 1;
        break;
      }
      Signals.record(state, { at, type: who.next() < 0.5 ? "another" : "reject", reason: "dislike", occasion, items, score });
      seen.push(outfit);
    }
  }
  return { state, history, delight: delight / days, firstPicks: firstPicks / days, who };
}

function learnFrom(closet, lived) {
  const list = Signals.choices(lived.state, { wardrobe: closet, history: lived.history });
  return Signals.learnTaste({ choices: list, pairRelationships: [] });
}

function run({ strength, people, days, offset = 0 }) {
  let opened = 0;
  let choices = 0;
  const lift = [];
  const firsts = [];
  for (let at = 1; at <= people; at += 1) {
    const seed = at + offset;
    const closet = at % 2 ? auditCloset() : randomCloset(seed * 31);
    const lived = live(closet, seed, strength, days);
    const learned = learnFrom(closet, lived);
    choices += learned.choices;
    if (!learned.active) continue;
    opened += 1;
    // Same person, same days, with and without what was learned.
    const plain = live(closet, seed, strength, 60);
    const taught = live(closet, seed, strength, 60, { weights: learned.weights });
    lift.push((taught.delight - plain.delight) / strength);
    firsts.push(taught.firstPicks - plain.firstPicks);
  }
  const mean = (list) => (list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : 0);
  return { strength, people, days, opened, choices: Math.round(choices / people), better: lift.filter((value) => value > 0).length, delightLift: Math.round(mean(lift) * 100) / 100, firstPickLift: Math.round(mean(firsts) * 100) / 100 };
}

module.exports = { run, live, learnFrom };

if (require.main === module) {
  for (const strength of [0, 0.5, 1, 2]) for (const days of [30, 60, 120]) console.log(JSON.stringify(run({ strength, people: strength ? 24 : 60, days })));
}
