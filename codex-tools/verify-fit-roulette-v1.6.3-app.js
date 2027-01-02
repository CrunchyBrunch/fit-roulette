// Keep the original storage and history comparisons. For the four intentional
// v2.3 changes below, pin the complete LF-normalized source for independent
// review. These fingerprints survive a squash without needing a branch object.
const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const root = path.resolve(__dirname, "..");
const baseline = "d17c9947e0ddf5bf4f1593d56fc810fb19541710"; // v1.6.4, the last release before v2.0's parent.
const read = (name) => fs.readFileSync(path.join(root, name), "utf8").replace(/\r\n/g, "\n");
const original = (name) => execFileSync("git", ["show", `${baseline}:${name}`], { cwd: root, encoding: "utf8", maxBuffer: 1e8 }).replace(/\r\n/g, "\n");

function functions(code) {
  const starts = [...code.matchAll(/^ {2}(?:async )?function (\w+)\(/gm)];
  return new Map(starts.map((match) => {
    const end = code.indexOf("\n  }\n", match.index);
    return [match[1], code.slice(match.index, end + 4)];
  }));
}

const hash = (source) => require("node:crypto").createHash("sha256").update(source).digest("hex");
const layerRelease = {
  insights: "81a7383b19be8e3e617dab0141954c3a806230df1e95ee7a73885b1c5cfd6b4f",
  canWearTogether: "c9458b379187acb5073b7d4043fdf8c2ce2ac955c1614cb594e9a7edecd873d4",
  ensureAutomaticWeather: "6a804a9c3167be3f7dd78567882948c26471ce2344102ff0786d78de78f251ba",
  disableAutomaticWeather: "0a29ab278799a6bf3075fa275912cfeefe38b11acf55b728eb79e5bcdd066540"
};
assert.equal(hash(read("insights.js")), layerRelease.insights, "Insights must match the complete layered Coverage revision.");

// Whole modules, except the functions v2.0 names here.
for (const [file, changed] of [
  ["context-engine.js", ["normalizeProviderResponse", "normalizeCachedWeather", "createWeatherClient"]],
  ["smart-closet.js", ["semanticCompatibility"]]
]) {
  const now = functions(read(file));
  for (const [name, source] of functions(original(file))) {
    assert(now.has(name), `${file}: ${name} was removed.`);
    if (file === "smart-closet.js" && name === "canWearTogether") assert.equal(hash(now.get(name)), layerRelease.canWearTogether);
    else if (!changed.includes(name)) assert.equal(now.get(name), source, `${file}: ${name} changed outside scope.`);
  }
}

// In the app, everything that reads, writes, protects or edits saved data.
const app = functions(read("app.js"));
const before = functions(original("app.js"));
// v2.2 opens a day from the calendar and captures the device day at editor
// entry. Describe the exact allowed edits to the released source. Keep both
// complete function comparisons, including every line of the write path.
const expected = new Map(before);
// v2.3 keeps an in-memory copy of the exact last successful write for weather.
// Pin the entire helper and every caller, including the transactional order.
// It refuses to write over bytes that another tab saved.
assert.equal(app.get("writePrimary"), [
  "  function writePrimary(bytes) {",
  "    if (changedElsewhere()) {",
  "      // The caller undoes its change first. Then a second try can work.",
  "      setTimeout(() => {",
  "        adoptOtherTab();",
  "        showToast(\"Your closet changed in another tab. Try again.\");",
  "      });",
  "      throw new Error(\"The closet changed in another tab.\");",
  "    }",
  "    localStorage.setItem(STORAGE_KEY, bytes);",
  "    primaryBytes = bytes;",
  "  }"
].join("\n"));
for (const name of ["loadState", "saveState", "persistEditorState"]) {
  expected.set(name, before.get(name).replaceAll("localStorage.setItem(STORAGE_KEY, JSON.stringify(", "writePrimary(JSON.stringify("));
}
expected.set("loadState", expected.get("loadState").replace(
  "const saved = localStorage.getItem(STORAGE_KEY);", "const saved = localStorage.getItem(STORAGE_KEY);\n    primaryBytes = saved;"
));
expected.set("openManualLogDialog", before.get("openManualLogDialog").replace(
  '    $("#manualLogDate").value = record ? dateOnly(record.date) : dateOnly(new Date().toISOString());',
  [
    '    // Keep the original comparison day even if the device zone changes mid-edit.',
    '    historyEditorDay = record ? (historyView ? historyView.localDay(record) : dateOnly(record.date)) : "";',
    '    $("#manualLogDate").value = record ? historyEditorDay : options.day || dateOnly(new Date());',
    '    const travel = $("#manualTravelNotice");',
    '    const viewDay = record && historyView?.viewDay(record);',
    '    travel.hidden = !viewDay || viewDay === historyEditorDay;',
    '    travel.textContent = travel.hidden ? "" : `Editing in device time. Your travel view shows ${viewDay}. Leave this date unchanged to keep the original time.`;'
  ].join("\n")
));
expected.set("saveManualLog", before.get("saveManualLog")
  .replace('const originalDateKey = original ? dateOnly(original.date) : "";', 'const originalDateKey = historyEditorDay;')
  .replace('      renderAll();', '      historyView?.reveal(nextRecord);\n      renderAll();')
  .replace(`querySelector("[data-action='edit-log']")?.focus?.({ preventScroll: true });`,
    `querySelector("[data-action='edit-log']")?.focus?.();`));
for (const name of [
  "loadState", "preserveRecoveryPayload", "loadFailureState", "saveState", "createDefaultState", "normalizeState",
  "importSchemaVersion", "protectedOriginals", "exportRecoveryPayload", "addHistoryRecord", "snapshotItem",
  "openManualLogDialog", "saveManualLog", "historyEditorSnapshot", "manualEditorItem", "requestHistoryEditorExit",
  "persistEditorState", "saveItemFromEditor", "collectItemFromForm", "validateItemIssues", "syncPairRelationships",
  "findLikelyDuplicate", "ensureAutomaticWeather", "disableAutomaticWeather", "readOnlyAnalysis", "runInsightsCoverage"
]) {
  assert(before.has(name), `Baseline is missing ${name}.`);
  if (name === "ensureAutomaticWeather" || name === "disableAutomaticWeather") assert.equal(hash(app.get(name)), layerRelease[name], name);
  else assert.equal(app.get(name), expected.get(name), `${name} changed outside scope.`);
}
require("./verify-fit-roulette-v1.6.3-slots.js");
console.log(JSON.stringify({ ok: true, dataProtectionUnchanged: true, schema: 5, layeredCoverageAndWeatherPinned: true }));
