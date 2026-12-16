// v2.0 replaced the generator on purpose. Everything that protects saved data,
// history and Insights must still match the code released before it.
const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const root = path.resolve(__dirname, "..");
const baseline = "9664351a12db301c27e59ba689acc87a658ac97e"; // v1.6.4, the last release before v2.0's parent.
const read = (name) => fs.readFileSync(path.join(root, name), "utf8").replace(/\r\n/g, "\n");
const original = (name) => execFileSync("git", ["show", `${baseline}:${name}`], { cwd: root, encoding: "utf8", maxBuffer: 1e8 }).replace(/\r\n/g, "\n");

function functions(code) {
  const starts = [...code.matchAll(/^ {2}(?:async )?function (\w+)\(/gm)];
  return new Map(starts.map((match) => {
    const end = code.indexOf("\n  }\n", match.index);
    return [match[1], code.slice(match.index, end + 4)];
  }));
}

assert.equal(read("insights.js"), original("insights.js"), "Insights calculations must not change.");

// Whole modules, except the functions v2.0 names here.
for (const [file, changed] of [
  ["context-engine.js", ["normalizeProviderResponse", "normalizeCachedWeather", "createWeatherClient"]],
  ["smart-closet.js", ["semanticCompatibility"]]
]) {
  const now = functions(read(file));
  for (const [name, source] of functions(original(file))) {
    assert(now.has(name), `${file}: ${name} was removed.`);
    if (!changed.includes(name)) assert.equal(now.get(name), source, `${file}: ${name} changed outside scope.`);
  }
}

// In the app, everything that reads, writes, protects or edits saved data.
const app = functions(read("app.js"));
const before = functions(original("app.js"));
for (const name of [
  "loadState", "preserveRecoveryPayload", "loadFailureState", "saveState", "createDefaultState", "normalizeState",
  "importSchemaVersion", "protectedOriginals", "exportRecoveryPayload", "addHistoryRecord", "snapshotItem",
  "openManualLogDialog", "saveManualLog", "historyEditorSnapshot", "manualEditorItem", "requestHistoryEditorExit",
  "persistEditorState", "saveItemFromEditor", "collectItemFromForm", "validateItemIssues", "syncPairRelationships",
  "findLikelyDuplicate", "ensureAutomaticWeather", "disableAutomaticWeather", "readOnlyAnalysis", "runInsightsCoverage"
]) {
  assert(before.has(name), `Baseline is missing ${name}.`);
  assert.equal(app.get(name), before.get(name), `${name} changed outside scope.`);
}
require("./verify-fit-roulette-v1.6.3-slots.js");
console.log(JSON.stringify({ ok: true, dataProtectionUnchanged: true, schema: 5, insightsCalculationsUnchanged: true, weatherResolverUnchanged: true }));
