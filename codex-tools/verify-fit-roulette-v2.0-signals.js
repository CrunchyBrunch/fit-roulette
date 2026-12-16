// The on-device record: what it keeps, what it refuses, and when learning may
// switch on.
const assert = require("node:assert/strict");
const Signals = require("../signals.js");
const { run } = require("./simulate-taste.js");

const DAY = 86400000;
const now = Date.parse("2026-10-14T13:00:00Z");
const memory = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (key) => (data.has(key) ? data.get(key) : null), setItem: (key, value) => { data.set(key, String(value)); } };
};

// --- storage -----------------------------------------------------------------
{
  const state = Signals.fresh();
  Signals.record(state, { type: "shown", occasion: "casual", items: ["a", "b", "c"], clo: 0.9, coldC: 4, warmC: 12, latitude: 40.1, note: "private" });
  assert.deepEqual(Object.keys(state.events[0]).sort(), ["at", "clo", "coldC", "items", "occasion", "type", "warmC"], "Unknown fields never reach the record.");
  assert.equal(Signals.record(state, { type: "unknown" }), null);
  for (let at = 0; at < Signals.MAX_EVENTS + 50; at += 1) Signals.record(state, { type: "another", items: ["a"] });
  assert.equal(state.events.length, Signals.MAX_EVENTS, "The record is capped.");

  const storage = memory();
  assert.equal(Signals.save(storage, state), true);
  assert.deepEqual(Signals.load(storage), Signals.normalize(state));
  assert.deepEqual([...storage.data.keys()], [Signals.KEY], "The record uses its own key.");

  const broken = memory({ [Signals.KEY]: "{ not json" });
  assert.deepEqual(Signals.load(broken), Signals.fresh());
  assert.equal(broken.getItem(Signals.UNREADABLE_KEY), "{ not json", "A damaged record is kept aside.");

  const cut = { getItem: () => null, setItem: () => { throw new Error("full"); } };
  const held = state.events.length;
  Signals.save(cut, state);
  assert.equal(state.events.length, held, "A failed save must not drop events from memory.");

  let room = 1;
  const full = { getItem: () => null, setItem: () => { if (room-- <= 0) return; throw new Error("full"); } };
  const before = state.events.length;
  assert.equal(Signals.save(full, state), true, "A full disk drops old events instead of failing.");
  assert(state.events.length < before);
  assert.equal(Signals.save({ getItem: () => null, setItem: () => { throw new Error("full"); } }, state), false, "It never throws.");
  for (const bad of [null, 4, [], { events: "x", washing: {}, today: { date: "soon" }, taste: { active: true, weights: { a: "b" } } }]) {
    const clean = Signals.normalize(bad);
    assert.deepEqual(clean.events, []);
    assert.equal(clean.today, null);
    assert(!clean.taste?.active);
  }
}

// --- the number that matters --------------------------------------------------
{
  const state = Signals.fresh();
  const on = (day, ...types) => types.forEach((type, at) => Signals.record(state, { type, at: new Date(now - day * DAY + at * 1000).toISOString(), items: ["a", "b", "c"] }));
  on(1, "shown", "wear");
  on(2, "shown", "swap", "wear");
  on(3, "shown", "swap", "swap", "wear");
  on(4, "shown", "another", "shown", "wear");
  on(5, "shown", "reject", "shown", "wear");
  on(6, "shown");
  on(7, "shown", "wear", "undo");
  on(20, "shown", "wear");
  assert.deepEqual(Signals.firstPickRate(state, now), { days: 5, first: 2 }, "First pick, one swap at most, last 14 days.");
}

// --- backups ------------------------------------------------------------------
{
  const closet = (items, logs, choice = "existing") => ({ setup: { choice }, wardrobe: Array.from({ length: items }, () => ({})), history: Array.from({ length: logs }, (_, at) => ({ date: new Date(now - at * DAY).toISOString() })) });
  const due = (state, data) => Signals.backupStatus({ ...Signals.fresh(), ...state }, data, now).due;
  assert.equal(due({}, closet(20, 0)), true);
  assert.equal(due({}, closet(3, 1)), false, "Nothing worth saving yet.");
  assert.equal(due({}, closet(20, 10, "sample")), false, "The sample closet needs no backup.");
  assert.equal(due({ lastBackupAt: new Date(now - 10 * DAY).toISOString() }, closet(20, 10)), false);
  assert.equal(due({ lastBackupAt: new Date(now - 40 * DAY).toISOString() }, closet(20, 10)), true);
  assert.equal(due({ lastBackupAt: new Date(now - 40 * DAY).toISOString() }, closet(20, 0)), false, "No new outfits, no reminder.");
  assert.equal(due({ backupSnoozedAt: new Date(now - 2 * DAY).toISOString() }, closet(20, 10)), false, "Later means later.");
}

{
  const state = Signals.fresh();
  Signals.record(state, { type: "reject", reason: "dislike", items: ["top", "jeans", "shoe", "sock"], at: new Date(now - DAY).toISOString() });
  Signals.record(state, { type: "reject", reason: "dislike", items: ["old"], at: new Date(now - 31 * DAY).toISOString() });
  assert.deepEqual([...Signals.quietOutfits(state, now, (id) => id !== "sock")], ["jeans|shoe|top"], "A disliked outfit is remembered by its main pieces, for a month.");
}

// --- what counts as a choice ---------------------------------------------------
{
  const item = (id, category, subtype) => ({ id, category, subtype, primaryColor: "navy", pattern: "solid", formality: 2, layerRoles: category === "top" ? ["base"] : [], occasions: ["casual"], status: "available" });
  const wardrobe = [item("t1", "top", "t-shirt"), item("t2", "top", "t-shirt"), item("t3", "top", "polo"), item("b", "bottom", "jeans"), item("s", "shoes", "sneakers")];
  const state = Signals.fresh();
  const outfit = (top) => [top, "b", "s"];
  const add = (event) => Signals.record(state, { at: new Date(now + state.events.length * 1000).toISOString(), occasion: "casual", ...event });
  add({ type: "reject", reason: "too_warm", items: outfit("t1") });
  add({ type: "wash", out: "t1", items: outfit("t1") });
  add({ type: "reject", reason: "dislike", items: outfit("t1") });
  add({ type: "swap", out: "t2", in: "t3", items: outfit("t3"), offered: ["t1", "t3"], offeredScores: [4, 9] });
  add({ type: "wear", items: outfit("t3") });
  const history = [{ id: "g", source: "generated", date: new Date(now).toISOString(), itemIds: outfit("t1") }, { id: "m", source: "manual", date: new Date(now - DAY).toISOString(), occasion: "casual", itemIds: outfit("t2") }];
  const found = Signals.choices(state, { wardrobe, history }, { alternatives: () => [[wardrobe[0], wardrobe[3], wardrobe[4]]] });
  assert.deepEqual(found.map((choice) => [choice.kind, choice.yes]), [["log", undefined], ["verdict", false], ["swap", undefined], ["verdict", true]], "Laundry, weather and old generated logs say nothing about taste.");
  assert.equal(found[2].options.length, 2, "A swap compares the choice with the other offers only.");
  assert.deepEqual(found[2].scores, [9, 4], "The standard picker is judged on the scores it really gave.");
}

// --- warmth learns slowly ------------------------------------------------------
{
  const tapped = (reasons, step = DAY) => Signals.learnWarmth({ events: reasons.map((reason, at) => ({ type: "reject", reason, at: new Date(now + at * step).toISOString() })) });
  assert.equal(tapped(["too_warm", "too_warm"]).active, false);
  assert.equal(tapped(Array(8).fill("too_cold"), 1000).active, false, "One cold morning is one vote, however many taps.");
  const warm = tapped(Array(6).fill("too_warm"));
  assert(warm.active && warm.shift < 0 && warm.shift >= -0.2);
  assert.equal(tapped(["too_warm", "too_cold", "too_warm", "too_cold", "too_warm", "too_cold"]).active, false, "Mixed taps mean the picker is about right.");
}

// --- taste must earn its place -------------------------------------------------
const noise = run({ strength: 0, people: 24, days: 60, offset: 900 });
assert.equal(noise.opened, 0, "Learning must stay off for people who choose at random.");
const keen = run({ strength: 2, people: 8, days: 90, offset: 40 });
assert(keen.opened >= 5, `Learning should notice clear preferences (${keen.opened}/8).`);
assert.equal(keen.better, keen.opened, "When learning is on, people must like what they get more.");
assert(keen.firstPickLift > 0.2, `First picks should land more often (${keen.firstPickLift}).`);

console.log(JSON.stringify({ ok: true, falseStarts: `${noise.opened}/${noise.people}`, noticed: `${keen.opened}/${keen.people}`, firstPickLift: keen.firstPickLift }));
