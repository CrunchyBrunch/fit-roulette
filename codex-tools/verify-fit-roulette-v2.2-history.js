const assert = require("node:assert/strict");
const History = require("../history.js");
const { fixture, historyHeavyFixture } = require("./verify-fit-roulette-v1.6.2-ui.js");

const la = History.dates("America/Los_Angeles");
const ny = History.dates("America/New_York");
const tokyo = History.dates("Asia/Tokyo");
const midnight = "2026-01-01T06:15:00.000Z";
assert.equal(la.saved(midnight), "2025-12-31");
assert.equal(tokyo.saved(midnight), "2026-01-01");
assert.equal(la.saved("2026-01-01T15:15:00+09:00"), "2025-12-31");
assert.equal(tokyo.saved("2025-12-31T22:15:00-08:00"), "2026-01-01");
for (const dates of [la, ny, tokyo, History.dates("Pacific/Apia")]) {
  for (const raw of ["2024-02-29", "2024-02-29T12:00:00", "2011-12-30T12:00:00", "2026-03-08T02:30:00"]) {
    assert.equal(dates.saved(raw), raw.slice(0, 10));
  }
  for (const raw of ["", "2026-02-29", "2024-02-30T02:00:00Z", "2026-04-31T12:00:00", "2026-09-03T24:00", "2026-09-03T12:00:00+25:00", "not a date", "0000-01-01"]) {
    assert.equal(dates.saved(raw), "", raw);
  }
}
assert.equal(ny.saved("2026-03-08T04:59:59Z"), "2026-03-07");
assert.equal(ny.saved("2026-03-08T05:00:00Z"), "2026-03-08");
assert.equal(ny.saved("2026-03-09T04:00:00Z"), "2026-03-09");
assert.equal(ny.saved("2026-11-01T05:30:00Z"), "2026-11-01");
assert.equal(ny.saved("2026-11-01T06:30:00Z"), "2026-11-01");
assert.equal(ny.saved("2026-11-02T04:59:59Z"), "2026-11-01");
assert.equal(History.shift("2024-03-31", 0, -1), "2024-02-29");
assert.equal(History.shift("2024-02-29", 0, 12), "2025-02-28");
assert.equal(History.shift("2024-03-01", -1), "2024-02-29");
assert.equal(History.shift("2026-12-31", 1), "2027-01-01");
assert.equal(History.shift("9999-12-31", 1), "9999-12-31");
assert.equal(History.shift("0001-01-01", -1), "0001-01-01");

const state = fixture();
const now = new Date("2026-09-05T12:00:00Z");
const original = state.history[0];
original.itemSnapshots[0].name = "Café Polo";
state.history.push({ ...original, id: "same-fit" },
  { ...original, id: "future", date: "2026-09-06" },
  { ...original, id: "invalid", date: "2026-02-31" },
  { ...original, id: "deleted", date: "2025-01-01", itemIds: ["gone"], itemSnapshots: [{ id: "gone", name: "Café Polo" }] });
const before = JSON.stringify(state);
const { rows } = History.index(state, "America/New_York", now);
assert.equal(rows[0].pieces.at(-1).source, "unresolved");
assert.equal(rows[1].pieces[0].source, "current");
assert.equal(rows[0].pieces[0].source, "snapshot");
const all = History.filter(rows, "", []);
assert.deepEqual([...all.days.keys()], ["2026-09-01", "2026-08-30", "2025-01-01"]);
assert.deepEqual(all.days.get("2026-09-01").map((row) => row.record.id), ["log-generated", "same-day", "same-fit"]);
assert.deepEqual(all.flagged.map((row) => row.record.id), ["future", "invalid"]);
assert.equal(History.filter(rows, "cafe POLO", []).matches.length, 5);
assert.equal(History.filter(rows, "current renamed", []).matches.length, 4);
assert.equal(History.filter(rows, "polo khaki", []).matches.length, 4);
assert.equal(History.filter(rows, "Original note", []).matches.length, 0);
assert.equal(History.filter(rows, "", ["top-two", "top-one"]).matches.length, 0);
assert.equal(History.filter(rows, "Polo", ["gone"]).matches.length, 1);
assert.equal(History.filter(rows, "", ["top-one", "shoes"]).days.get("2026-09-01").length, 2);
const preview = rows[0].pieces;
assert.deepEqual(History.preview(preview), ["navy", "khaki", "brown"]);
assert.equal(History.preview(preview.slice(1)), null);
assert.equal(History.preview([...preview, preview[0]]), null);
for (const edit of [{ primaryColor: "multicolor" }, { primaryColor: "blue haze" }, { secondaryColor: "orange" }, { pattern: "striped" }]) {
  assert.equal(History.preview([{ item: { ...preview[0].item, ...edit } }, ...preview.slice(1)]), null);
}
assert.equal(JSON.stringify(state), before);
state.history.push(original);
assert.equal(History.index(state, "UTC", now).rows.filter((row) => row.duplicate).length, 2);
const heavy = historyHeavyFixture();
heavy.history.at(-1).itemSnapshots = [{ id: heavy.history.at(-1).itemIds[0], name: "One rare oxford" }];
const started = performance.now();
const many = History.index(heavy, "UTC", now);
const built = performance.now();
assert.equal(History.filter(many.rows, "rare oxford", []).matches[0].record.id, "history-2399");
console.log("PASS History dates, grouping, identity, colors, 2400 logs. Index ms", Math.round(built - started), "filter ms", Math.round(performance.now() - built));
