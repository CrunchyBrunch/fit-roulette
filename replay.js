(function (root, factory) {
  const api = factory(root?.FitRouletteInsights || (typeof require === "function" ? require("./insights.js") : null),
    root?.FitRouletteManualSlots || (typeof require === "function" ? require("./manual-slots.js") : null));
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FitRouletteReplay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Insights, Slots) {
  "use strict";

  const list = (value) => Array.isArray(value) ? value : [];
  const text = (value) => String(value ?? "").trim();
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const fields = ["name", "category", "subtype", "primaryColor", "secondaryColor", "pattern", "bottomLength", "sleeveLength"];
  const piece = (item, source) => ({ id: text(item.id), ...Object.fromEntries(fields.map((key) => [key, text(item[key])])), source });

  // Resolve all possible upper-slot assignments (at most 3!); only accept a
  // unique base identity. A flexible sweater beside a base-only tee is clear;
  // two base/mid tops are not. Do not infer physical fit or generator validity.
  function baseTop(items) {
    if (!items.length || items.length > 3) return null;
    const bases = new Set();
    function assign(index, occupied, base) {
      if (index === items.length) { if (base) bases.add(base); return; }
      for (const role of Slots.roles(items[index])) {
        if (!occupied.includes(role)) assign(index + 1, [...occupied, role], role === "base" ? items[index] : base);
      }
    }
    assign(0, [], null);
    return bases.size === 1 ? [...bases][0] : null;
  }

  function analyzeReplay(state, options = {}) {
    const now = options.now instanceof Date ? new Date(options.now) : new Date(options.now || Date.now());
    if (!Number.isFinite(now.getTime())) throw new TypeError("Replay requires a usable analysis date.");
    const today = Insights.normalizeHistoryDate(now, now);
    const wardrobe = list(state?.wardrobe);
    const history = list(state?.history);
    const live = new Map();
    const duplicateLive = new Set();
    wardrobe.forEach((item) => { const id = text(item?.id); if (live.has(id)) duplicateLive.add(id); live.set(id, item); });
    const recordIds = new Map();
    history.forEach((record) => { const id = text(record?.id); if (id) recordIds.set(id, (recordIds.get(id) || 0) + 1); });
    const excluded = { invalidDate: 0, futureDate: 0, duplicateRecord: 0, unresolved: 0, ambiguous: 0, partial: 0 };
    const eligible = [];
    for (const record of history) {
      // Check the saved calendar date before converting a timestamp to local
      // time. Date.parse can silently roll February 30 into March.
      const savedDay = text(record?.date).match(/^\d{4}-\d{2}-\d{2}(?=$|[Tt ])/)?.[0];
      const date = Insights.normalizeHistoryDate(record?.date, now);
      if (!date.valid || (savedDay && Insights.normalizeHistoryDate(savedDay, now).dateKey !== savedDay)) { excluded.invalidDate++; continue; }
      if (date.future) { excluded.futureDate++; continue; }
      if (recordIds.get(text(record?.id)) > 1) { excluded.duplicateRecord++; continue; }
      const ids = Insights.uniqueItemIds(record);
      const resolutions = [];
      let problem = "";
      const snapshots = new Map();
      list(record?.itemSnapshots).forEach((item) => {
        const id = text(item?.id);
        if (!snapshots.has(id)) snapshots.set(id, []);
        snapshots.get(id).push(item);
      });
      for (const id of ids) {
        const saved = snapshots.get(id) || [];
        if (saved.length > 1 && saved.some((item) => JSON.stringify(item) !== JSON.stringify(saved[0]))) { problem = "ambiguous"; break; }
        const resolved = Insights.resolveHistoricalItem(record, id, live);
        if (!resolved.item || !["top", "layer", "bottom", "shoes", "socks", "belt", "accessory"].includes(resolved.item.category)) { problem = "unresolved"; break; }
        if (resolved.source === "current" && duplicateLive.has(id)) { problem = "ambiguous"; break; }
        resolutions.push(resolved);
      }
      if (problem) { excluded[problem]++; continue; }
      const items = resolutions.map((entry) => entry.item);
      const upper = items.filter((item) => ["top", "layer"].includes(item.category));
      const bottoms = items.filter((item) => item.category === "bottom");
      const shoes = items.filter((item) => item.category === "shoes");
      const top = baseTop(upper);
      if (!upper.length || !bottoms.length || !shoes.length) { excluded.partial++; continue; }
      if (!top || bottoms.length !== 1 || shoes.length !== 1) { excluded.ambiguous++; continue; }
      const trio = [top, bottoms[0], shoes[0]].map((item) => piece(item, resolutions.find((entry) => entry.item === item).source));
      const signature = JSON.stringify(trio.map((item) => item.id));
      const extras = resolutions.filter((entry) => !trio.some((item) => item.id === entry.id)).map((entry) => piece(entry.item, entry.source));
      eligible.push({ id: text(record?.id), date: date.dateKey, day: date.epochDay, signature, trio, extras,
        fallback: resolutions.some((entry) => entry.source === "current"),
        legacyRoles: upper.some((item) => !list(item.layerRoles).length) });
    }
    eligible.sort((a, b) => a.day - b.day || compare(a.id, b.id) || compare(a.signature, b.signature));
    const trios = new Map();
    for (const entry of eligible) if (!trios.has(entry.signature)) trios.set(entry.signature, entry);
    const ordered = [...trios.values()].sort((a, b) => compare(a.signature, b.signature));
    const pairs = new Map();
    for (const entry of ordered) for (let changed = 0; changed < 3; changed++) {
      const key = JSON.stringify([changed, ...entry.trio.filter((_, slot) => slot !== changed).map((item) => item.id)]);
      if (!pairs.has(key)) pairs.set(key, { changed, entries: [] });
      pairs.get(key).entries.push(entry);
    }
    const remixed = new Set();
    const examplesBySlot = [[], [], []];
    const exampleLimit = 24;
    const changeCounts = [0, 0, 0];
    // Exact score uses every pair bucket. Examples alone are bounded; no
    // quadratic all-pairs expansion and no random sampling or extrapolation.
    for (const bucket of pairs.values()) if (bucket.entries.length > 1) {
      bucket.entries.forEach((entry) => remixed.add(entry.signature));
      changeCounts[bucket.changed] += bucket.entries.length;
      const slotExamples = examplesBySlot[bucket.changed];
      for (let i = 1; i < bucket.entries.length && slotExamples.length < exampleLimit; i++) {
        const records = [bucket.entries[0], bucket.entries[i]].sort((a, b) => a.day - b.day || compare(a.id, b.id));
        slotExamples.push({ changed: bucket.changed, before: records[0], after: records[1] });
      }
    }
    // A large group of shirt changes must not crowd out the only shoe swap.
    const examples = [];
    for (let i = 0; i < Math.max(...examplesBySlot.map((group) => group.length)); i++) {
      for (const group of examplesBySlot) {
        if (group[i] && examples.length < exampleLimit) examples.push(group[i]);
      }
    }
    const days = new Set(eligible.map((entry) => entry.date)).size;
    const enough = trios.size >= 3 && days >= 3;
    const score = enough ? Math.round(100 * remixed.size / trios.size) : null;
    const labels = ["tops", "bottoms", "shoes"];
    const most = Math.max(...changeCounts);
    const leaders = labels.filter((_, index) => changeCounts[index] === most);
    const personality = !enough
      ? { label: "Still taking shape", evidence: "Once you log three different combinations across three days, look here for the piece you switch most." }
      : remixed.size === 0
        ? { label: "Different starting points", evidence: `Your ${trios.size} combinations all differ by at least two pieces.` }
        : { label: leaders.length === 1 ? ["Top switcher", "Bottom switcher", "Shoe switcher"][changeCounts.indexOf(most)] : "One-piece remixer",
          evidence: leaders.length === 1
            ? `In ${most} of your ${trios.size} combinations, you kept the other two pieces and switched ${leaders[0]}. That’s your most common swap.`
            : `${leaders.join(" and ").replace(/^./, (letter) => letter.toUpperCase())} tie for your most common swap, each in ${most} of ${trios.size} combinations.` };
    const recent = eligible.filter((entry) => today.epochDay - entry.day < 7);
    const recentTrios = new Set(recent.map((entry) => entry.signature));
    const earlier = new Set(eligible.filter((entry) => today.epochDay - entry.day >= 7).map((entry) => entry.signature));
    const firstSeen = [...recentTrios].filter((signature) => !earlier.has(signature)).length;
    const start = new Date(now); start.setDate(start.getDate() - 6);
    return {
      score, numerator: remixed.size, denominator: trios.size, loggedDays: days, eligibleLogs: eligible.length, totalLogs: history.length,
      definition: "We compare the top, bottoms and shoes in each logged outfit. Two stay the same and one changes.",
      sample: `${trios.size} distinct ${trios.size === 1 ? "combination" : "combinations"} across ${days} logged ${days === 1 ? "day" : "days"}`,
      withheld: enough ? "" : "The score appears after 3 different combinations across 3 days. A blank score is not a low score.",
      excluded, fallbackLogs: eligible.filter((entry) => entry.fallback).length, legacyRoleLogs: eligible.filter((entry) => entry.legacyRoles).length,
      examples, personality,
      recent: { start: Insights.normalizeHistoryDate(start, now).dateKey, end: today.dateKey, logs: recent.length, days: new Set(recent.map((entry) => entry.date)).size, trios: recentTrios.size, firstSeen },
      limitations: ["This uses all logged history, regardless of the filters below.",
        "More logs and fewer possible combinations make matches more likely. The percentage measures overlap in your logs.",
        "Snapshots come first. Where snapshots are missing, current garment details are used and may differ from the past.",
        "Only a clearly resolved base top, bottom and shoes enter a trio. Layers and accessories stay visible in examples but do not affect the percentage.",
        "A blank day means no outfit was logged. The drawings are approximate. Check your closet for current availability."]
    };
  }
  return { analyzeReplay };
});
