const assert = require("node:assert/strict");
const { performance } = require("node:perf_hooks");
const { analyzeReplay } = require("../replay.js");
const Smart = require("../smart-closet.js");
const NOW = new Date("2026-12-21T12:00:00");
function item(id, category, extra = {}) {
  return Smart.createItem({ id, name: id, category, subtype: { top: "t-shirt", bottom: "chinos", shoes: "sandals", layer: "jacket" }[category],
    primaryColor: "navy", pattern: "solid", formality: 2, occasions: ["casual"], status: "available", layerRoles: category === "top" ? ["base"] : category === "layer" ? ["outer"] : [], ...extra }, { now: NOW.toISOString() });
}
function fixture() {
  const state = Smart.createFreshState(NOW.toISOString());
  state.setup = { completed: true, choice: "synthetic" };
  state.wardrobe = [item("t1", "top", { name: "Navy everyday tee" }), item("t2", "top", { name: "Terracotta overshirt", primaryColor: "rust" }),
    item("b1", "bottom", { name: "Sand chinos", primaryColor: "khaki" }), item("b2", "bottom", { name: "Indigo denim", primaryColor: "navy" }),
    item("s1", "shoes", { name: "Canvas low tops", primaryColor: "white" }), item("s2", "shoes", { name: "Chestnut everyday shoes", primaryColor: "brown" })];
  state.history = [["t1", "b1", "s1"], ["t2", "b1", "s1"], ["t1", "b2", "s1"]].map((ids, index) => log(state, ids, `2026-12-${18 + index}`, `r${index}`));
  return state;
}
function log(state, ids, date, id) { return { id, date: `${date}T12:00:00`, itemIds: ids, itemSnapshots: ids.map((key) => state.wardrobe.find((value) => value.id === key)).filter(Boolean).map((value) => JSON.parse(JSON.stringify(value))), source: "manual", occasion: "casual" }; }
function freeze(value) { if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
const run = (state, options = {}) => analyzeReplay(state, { now: NOW, ...options });

function verify() {
  let cases = 0;
  const test = (name, fn) => { fn(); cases++; console.log(`PASS ${name}`); };
  test("empty, inventory-only, and sparse states withhold a percentage", () => {
    assert.equal(run({}).score, null);
    const state = fixture(); state.history = [];
    assert.equal(run(state).score, null);
    state.history = fixture().history.slice(0, 1);
    assert.equal(run(state).score, null);
    assert.match(run(state).withheld, /not a low score/);
  });
  test("capsule score, exact neighbors, nonmatching trio, stable ordering", () => {
    const state = fixture(); const result = run(state);
    assert.equal(result.score, 100); assert.equal(result.numerator, 3); assert.equal(result.denominator, 3);
    state.history.push(log(state, ["t2", "b2", "s2"], "2026-12-21", "separate"));
    assert.equal(run(state).score, 75);
    assert.deepEqual(run({ ...state, history: [...state.history].reverse() }), run(state));
    result.examples.forEach(({ before, after, changed }) => {
      assert.notEqual(before.id, after.id);
      assert.equal(before.trio.filter((value, slot) => value.id === after.trio[slot].id).length, 2);
      assert.notEqual(before.trio[changed].id, after.trio[changed].id);
    });
  });
  test("large closet, status and existing filters do not inflate or affect score", () => {
    const small = fixture(); const large = fixture();
    large.wardrobe.push(...Array.from({ length: 300 }, (_, i) => item(`unused${i}`, "top")));
    large.wardrobe.forEach((piece) => piece.status = "archived");
    assert.deepEqual(run(small), run(large, { range: "30", scope: "available" }));
  });
  test("every subset of a two-by-two-by-two closet agrees with direct comparison", () => {
    const state = fixture();
    const combinations = [];
    for (const t of ["t1", "t2"]) for (const b of ["b1", "b2"]) for (const s of ["s1", "s2"]) combinations.push([t, b, s]);
    for (let mask = 0; mask < 256; mask++) {
      const selected = combinations.filter((_, i) => mask & (1 << i));
      state.history = selected.map((ids, i) => log(state, ids, `2026-12-${10 + i}`, `case${i}`));
      const expected = selected.filter((a) => selected.some((b) => a.filter((id, i) => id !== b[i]).length === 1)).length;
      const result = run(state);
      assert.equal(result.numerator, expected);
      assert.equal(result.score, selected.length < 3 ? null : Math.round(100 * expected / selected.length));
    }
  });
  test("the example cap preserves every swap type and never caps the score", () => {
    const state = fixture();
    for (let i = 0; i < 40; i++) {
      state.wardrobe.push(item(`a${i}`, "top"));
      state.history.push(log(state, [`a${i}`, "b1", "s1"], "2026-12-20", `shirt${i}`));
    }
    state.history.push(log(state, ["t1", "b1", "s2"], "2026-12-21", "shoes"));
    const result = run(state);
    assert.equal(result.examples.length, 24);
    assert.equal(result.numerator, 44);
    assert.deepEqual(result.examples.slice(0, 3).map((example) => example.changed), [0, 1, 2]);
  });
  test("repeated trios, duplicate item IDs and multiple records on one local day", () => {
    const state = fixture(); const original = run(state);
    state.history.push(...Array.from({ length: 30 }, (_, i) => ({ ...state.history[0], id: `repeat${i}` })));
    state.history[0].itemIds.push("t1");
    assert.equal(run(state).score, original.score); assert.equal(run(state).denominator, 3);
    state.history.forEach((entry) => entry.date = "2026-12-20T12:00:00");
    assert.equal(run(state).score, null); assert.equal(run(state).loggedDays, 1);
  });
  test("duplicate record identity is excluded, never a source of false evidence", () => {
    const state = fixture(); state.history[1].id = state.history[0].id;
    assert.equal(run(state).excluded.duplicateRecord, 2); assert.equal(run(state).score, null);
  });
  test("invalid, rollover, future and partial logs excluded", () => {
    const state = fixture();
    for (const [id, date] of [["invalid", "invalid"], ["rollover", "2026-02-30T12:00:00"], ["future", "2026-12-22T12:00:00"]]) state.history.push({ ...state.history[0], id, date });
    state.history.push({ id: "partial", date: "2026-12-20", itemIds: ["t1"] });
    const result = run(state);
    assert.equal(result.score, 100); assert.equal(result.excluded.invalidDate, 2); assert.equal(result.excluded.futureDate, 1); assert.equal(result.excluded.partial, 1);
    for (const [date, eligible] of [["2026-02-29", 0], ["2024-02-29", 1], ["2024-02-29T23:45:00-07:00", 1]]) {
      const single = run({ ...state, history: [{ ...state.history[0], date }] });
      assert.equal(single.eligibleLogs, eligible);
      assert.equal(single.excluded.invalidDate, 1 - eligible);
    }
  });
  test("snapshot-first names/categories/colors survive edits and deletion", () => {
    const state = fixture(); const original = run(state);
    state.wardrobe = [item("t1", "shoes", { name: "New identity", primaryColor: "pink" })];
    assert.deepEqual(run(state), original);
    state.history[0].itemSnapshots[0] = { id: "t1", name: "Partial snapshot" };
    assert.equal(run(state).excluded.unresolved, 1);
  });
  test("fallback disclosed, missing and conflicting references excluded", () => {
    const state = fixture(); state.history[0].itemSnapshots = [];
    assert.equal(run(state).fallbackLogs, 1);
    state.wardrobe = state.wardrobe.filter((value) => value.id !== "t1");
    assert.equal(run(state).excluded.unresolved, 1);
    const conflict = fixture(); conflict.history[0].itemSnapshots.push({ ...conflict.history[0].itemSnapshots[0], category: "shoes" });
    assert.equal(run(conflict).excluded.ambiguous, 1);
  });
  test("multiple layers retain evidence; unique feasible base only", () => {
    const state = fixture();
    state.wardrobe.push(item("mid", "top", { name: "Flexible knit", layerRoles: ["base", "mid"] }), item("outer", "layer"));
    state.history[0] = log(state, ["t1", "mid", "outer", "b1", "s1"], "2026-12-18", "layered");
    const result = run(state); assert.equal(result.score, 100);
    assert.equal(result.examples[0].before.extras.length, 2);
    state.history[0].itemSnapshots.find((value) => value.id === "t1").layerRoles = ["base", "mid"];
    assert.equal(run(state).excluded.ambiguous, 1);
  });
  test("ambiguous bottoms/shoes and unresolved optional item are conservative", () => {
    const state = fixture(); state.history[0] = log(state, ["t1", "b1", "b2", "s1"], "2026-12-18", "two-bottoms");
    state.history[1].itemIds.push("unknown");
    assert.equal(run(state).excluded.ambiguous, 1); assert.equal(run(state).excluded.unresolved, 1);
  });
  test("last seven calendar days includes today, uses six preceding dates, first logged is not first worn", () => {
    const state = fixture(); state.history.push(log(state, ["t1", "b1", "s1"], "2026-12-14", "old"));
    state.history.push(log(state, ["t2", "b2", "s2"], "2026-12-15", "edge"));
    const recent = run(state).recent;
    assert.equal(recent.start, "2026-12-15"); assert.equal(recent.end, "2026-12-21");
    assert.equal(recent.logs, 4); assert.equal(recent.firstSeen, 3);
  });
  test("personality is descriptive, deterministic and withheld when sparse", () => {
    assert.equal(run(fixture()).personality.label, "One-piece remixer");
    const state = fixture(); state.history = state.history.slice(0, 1);
    assert.equal(run(state).personality.label, "Still taking shape");
  });
  test("deep-frozen input, serialization and no retained source references", () => {
    const state = freeze(fixture()); const before = JSON.stringify(state); const result = run(state);
    assert.equal(JSON.stringify(state), before); assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
    result.examples[0].before.trio[0].name = "changed output";
    assert.equal(JSON.stringify(state), before);
  });
  test("large history exact result without quadratic pair expansion", () => {
    const state = fixture();
    state.history = Array.from({ length: 12000 }, (_, i) => ({ ...state.history[i % 3], id: `long${i}` }));
    const times = [];
    for (let i = 0; i < 5; i++) { const start = performance.now(); const result = run(state); times.push(performance.now() - start); assert.equal(result.score, 100); assert.equal(result.denominator, 3); }
    console.log(`TIMING 12,000 logs, 5 repetitions: ${times.map((ms) => ms.toFixed(1)).join(", ")} ms`);
  });
  console.log(`PASS ${cases} Closet Replay contracts`);
}
if (require.main === module) verify();
module.exports = { fixture, item, log, NOW };
