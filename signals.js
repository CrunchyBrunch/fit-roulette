(function (root, factory) {
  const stylist = root?.FitRouletteStylist || (typeof require === "function" ? require("./stylist.js") : null);
  const api = factory(stylist);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FitRouletteSignals = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Stylist) {
  "use strict";

  // What the picker showed and what you did about it. This is a separate
  // record from your closet and your outfit history. It stays on this device
  // unless you export a backup. It never holds a location.

  const KEY = "fitRoulette.signals.v1";
  const UNREADABLE_KEY = "fitRoulette.signals.v1.unreadable";
  const VERSION = 1;
  const MAX_EVENTS = 2500;
  const MAX_SEEN = 240; // As many as the picker keeps.
  const TYPES = ["shown", "wear", "undo", "reject", "another", "swap", "remove", "wash", "clean", "log", "backup"];
  const REASONS = ["too_warm", "too_cold", "too_dressy", "too_casual", "wash", "dislike"];
  const DAY_MS = 86400000;
  const BACKUP_AFTER_DAYS = 30;

  function fresh() {
    return { version: VERSION, events: [], washing: [], lastBackupAt: "", backupSnoozedAt: "", today: null, taste: null, warmth: null };
  }

  function text(value, limit = 80) {
    return typeof value === "string" ? value.slice(0, limit) : "";
  }
  function ids(value, limit = 14) {
    return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === "string" && id).map((id) => id.slice(0, 120)))].slice(0, limit) : [];
  }
  function number(value, low, high) {
    return typeof value === "number" && value >= low && value <= high ? Math.round(value * 100) / 100 : null;
  }

  // Only known fields survive, so nothing unexpected can be stored or exported.
  function cleanEvent(event) {
    const time = Date.parse(event?.at);
    if (!TYPES.includes(event?.type) || Number.isNaN(time)) return null;
    const result = { at: new Date(time).toISOString(), type: event.type };
    if (text(event.occasion)) result.occasion = text(event.occasion, 20);
    if (ids(event.items).length) result.items = ids(event.items);
    if (ids(event.offered).length) result.offered = ids(event.offered, 12);
    if (result.offered && Array.isArray(event.offeredScores) && event.offeredScores.length === result.offered.length) {
      const scores = event.offeredScores.map((score) => number(score, -2000, 2000));
      if (!scores.includes(null)) result.offeredScores = scores;
    }
    if (REASONS.includes(event.reason)) result.reason = event.reason;
    if (text(event.out)) result.out = text(event.out, 120);
    if (text(event.in)) result.in = text(event.in, 120);
    if (text(event.ref)) result.ref = text(event.ref, 120);
    for (const [key, low, high] of [["coldC", -90, 70], ["warmC", -90, 70], ["clo", 0, 5], ["place", 1, 500], ["score", -2000, 2000]]) {
      const value = number(event[key], low, high);
      if (value !== null) result[key] = value;
    }
    if (event.wet === true) result.wet = true;
    return result;
  }

  function normalize(raw) {
    const state = fresh();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return state;
    state.events = (Array.isArray(raw.events) ? raw.events : []).map(cleanEvent).filter(Boolean).slice(-MAX_EVENTS);
    state.washing = ids(raw.washing, 500);
    for (const key of ["lastBackupAt", "backupSnoozedAt"]) if (!Number.isNaN(Date.parse(raw[key]))) state[key] = new Date(raw[key]).toISOString();
    const today = raw.today;
    if (today && /^\d{4}-\d{2}-\d{2}$/.test(today.date || "")) {
      state.today = {
        date: today.date, occasion: text(today.occasion, 20), status: today.status === "worn" ? "worn" : "ready", logId: text(today.logId, 120),
        touched: today.touched === true, lockedId: text(today.lockedId, 120),
        warmthShift: number(today.warmthShift, -1, 1) || 0, formalityShift: number(today.formalityShift, -3, 3) || 0,
        items: ids(today.items), seen: (Array.isArray(today.seen) ? today.seen : []).map((entry) => ids(entry)).filter((entry) => entry.length).slice(-MAX_SEEN)
      };
    }
    const taste = raw.taste;
    if (taste && typeof taste === "object") {
      const weights = Object.entries(taste.weights && typeof taste.weights === "object" ? taste.weights : {})
        .filter(([key, value]) => key.length < 160 && typeof value === "number" && Number.isFinite(value)).slice(0, 1200).map(([key, value]) => [key, Math.max(-60, Math.min(60, value))]);
      state.taste = {
        choices: number(taste.choices, 0, 1e6) || 0, needed: MIN_CHOICES, tested: number(taste.tested, 0, 1e6) || 0, score: number(taste.score, -1e3, 1e3) || 0,
        standardRate: number(taste.standardRate, 0, 1) || 0, tasteRate: number(taste.tasteRate, 0, 1) || 0,
        active: taste.active === true && weights.length > 0, weights: weights.length ? Object.fromEntries(weights) : null
      };
    }
    if (raw.warmth && typeof raw.warmth === "object") state.warmth = { taps: number(raw.warmth.taps, 0, 1e6) || 0, active: raw.warmth.active === true, shift: raw.warmth.active === true ? number(raw.warmth.shift, -0.2, 0.2) || 0 : 0 };
    return state;
  }

  function load(storage) {
    let raw = null;
    try {
      raw = storage.getItem(KEY);
      return raw === null ? fresh() : normalize(JSON.parse(raw));
    } catch (error) {
      // Keep a damaged record for inspection, then start a clean one.
      try { if (raw !== null && storage.getItem(UNREADABLE_KEY) === null) storage.setItem(UNREADABLE_KEY, raw); } catch (ignored) { /* storage is full */ }
      return fresh();
    }
  }

  // Recording must never get in the way of wearing an outfit, so a full disk
  // drops the oldest half and tries once more.
  function save(storage, state) {
    try {
      storage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      try {
        const events = state.events.slice(-Math.floor(state.events.length / 2));
        storage.setItem(KEY, JSON.stringify({ ...state, events }));
        state.events = events;
        return true;
      } catch (second) { return false; }
    }
  }

  function record(state, event) {
    const clean = cleanEvent({ at: new Date().toISOString(), ...event });
    if (!clean) return null;
    state.events.push(clean);
    if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
    return clean;
  }

  function dayKey(value) {
    const date = new Date(value);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  // Outfits turned down with "Don't like it" in the last month, by their main
  // pieces. Other socks do not make it a different outfit.
  function quietOutfits(state, now, isMain = () => true) {
    return new Set(state.events.filter((event) => event.type === "reject" && event.reason === "dislike" && event.items && now - Date.parse(event.at) < 30 * DAY_MS)
      .map((event) => event.items.filter(isMain).sort().join("|")));
  }

  // The one number that matters: did you wear the first thing it showed you,
  // with at most one swap? Days without a suggestion do not count.
  function firstPickRate(state, now, days = 14) {
    const byDay = new Map();
    const since = now - days * DAY_MS;
    state.events.forEach((event) => {
      if (Date.parse(event.at) < since) return;
      const key = dayKey(event.at);
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(event);
    });
    let worn = 0;
    let first = 0;
    byDay.forEach((events) => {
      if (!events.some((event) => event.type === "shown")) return;
      const at = events.findLastIndex((event) => event.type === "wear");
      if (at < 0 || events.slice(at).some((event) => event.type === "undo")) return;
      worn += 1;
      const before = events.slice(0, at);
      if (!before.some((event) => ["reject", "another", "wash"].includes(event.type)) && before.filter((event) => ["swap", "remove"].includes(event.type)).length <= 1) first += 1;
    });
    return { days: worn, first };
  }

  function backupStatus(state, closet, now) {
    const size = closet.wardrobe.length;
    const last = Date.parse(state.lastBackupAt);
    const snoozed = Date.parse(state.backupSnoozedAt);
    const since = Number.isNaN(last) ? null : Math.floor((now - last) / DAY_MS);
    const newLogs = closet.history.filter((entry) => Number.isNaN(last) || Date.parse(entry.date) > last).length;
    const worthSaving = closet.setup?.choice !== "sample" && (size >= 8 || closet.history.length >= 5);
    const due = worthSaving && (since === null || (since >= BACKUP_AFTER_DAYS && newLogs > 0)) && !(now - snoozed < 7 * DAY_MS);
    return { due, daysSince: since, newLogs, items: size };
  }

  // ---------------------------------------------------------------- taste ---

  // Three kinds of evidence, each scored so that someone who chooses at random
  // leaves no trace:
  //   - "verdict": an outfit was shown and you wore it or passed. Laundry and
  //     weather passes are left out, because they say nothing about taste.
  //   - "swap": the piece you chose, against the others on the same list.
  //   - "log": an outfit you put together and logged yourself, against other
  //     outfits your closet allowed. Outfits logged from older versions of the
  //     picker are left out, because they mostly repeat its habits.
  function choices(state, closet, options = {}) {
    const byId = new Map(closet.wardrobe.map((item) => [item.id, item]));
    const items = (list) => (list || []).map((id) => byId.get(id)).filter((item) => item && !["belt", "socks", "accessory"].includes(item.category));
    const complete = (list) => ["top", "bottom", "shoes"].every((category) => list.some((item) => item.category === category));
    const result = [];
    state.events.forEach((event, at) => {
      const outfit = items(event.items);
      const passed = event.type === "another" || (event.type === "reject" && ["dislike", "too_dressy", "too_casual"].includes(event.reason));
      const kept = event.type === "wear" && !(state.events[at + 1]?.type === "undo");
      if ((passed || kept) && complete(outfit)) result.push({ kind: "verdict", at: event.at, occasion: event.occasion, yes: kept, options: [outfit], scores: [event.score ?? null] });
      if (event.type === "swap" && byId.has(event.in)) {
        const rest = outfit.filter((item) => item.id !== event.in);
        const others = (event.offered || []).map((id, index) => ({ id, score: event.offeredScores?.[index] ?? null })).filter(({ id }) => id !== event.in && byId.has(id));
        const own = event.offeredScores?.[(event.offered || []).indexOf(event.in)] ?? null;
        if (outfit.some((item) => item.id === event.in) && others.length) {
          result.push({ kind: "swap", at: event.at, occasion: event.occasion, options: [outfit, ...others.map(({ id }) => [...rest, byId.get(id)])], scores: [own, ...others.map(({ score }) => score)] });
        }
      }
    });
    if (options.alternatives) closet.history.forEach((entry) => {
      const time = Date.parse(entry.date);
      const outfit = items(entry.itemIds);
      if (entry.source !== "manual" || Number.isNaN(time) || !complete(outfit)) return;
      const others = options.alternatives(entry, outfit);
      if (others.length) result.push({ kind: "log", at: new Date(time).toISOString(), occasion: entry.occasion, options: [outfit, ...others] });
    });
    return result.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-MAX_CHOICES);
  }

  const MAX_CHOICES = 300;
  const SCALE = 12;
  const MIN_CHOICES = 30;

  // Turns choices into numbered features so the fit stays fast on a phone.
  function vectorize(list, standard) {
    const keys = [];
    const index = new Map();
    const sets = list.map((choice) => {
      const occasion = Stylist.OCCASIONS[choice.occasion] || Stylist.OCCASIONS.casual;
      return {
        kind: choice.kind, yes: choice.yes,
        options: choice.options.map((items) => ({
          base: standard(items, choice) / SCALE,
          pieces: items.map((item) => Object.entries(Stylist.tasteFeatures([item], occasion)).map(([key, value]) => {
            if (!index.has(key)) { index.set(key, keys.length); keys.push(key); }
            return [index.get(key), value];
          }))
        })).map((option) => ({ ...option, features: option.pieces.flat() }))
      };
    });
    return { sets, keys };
  }

  function utility(option, weights, trust, limited) {
    let total = option.base * trust;
    if (!weights) return total;
    if (!limited) {
      for (const [at, value] of option.features) total += weights[at] * value;
      return total;
    }
    // Exactly what the picker will do: each piece is held to the same limit.
    const limit = (Stylist.TASTE_LIMIT / SCALE) * trust;
    for (const piece of option.pieces) {
      let sum = 0;
      for (const [at, value] of piece) sum += weights[at] * value;
      total += Math.max(-limit, Math.min(limit, sum));
    }
    return total;
  }

  // How likely the model thinks each possible answer was. Answer 0 is what
  // really happened.
  function odds(set, weights, trust, lean, limited = false) {
    if (set.kind === "verdict") {
      const yes = 1 / (1 + Math.exp(-(lean + utility(set.options[0], weights, trust, limited))));
      return set.yes ? [yes, 1 - yes] : [1 - yes, yes];
    }
    const values = set.options.map((option) => utility(option, weights, trust, limited));
    const top = Math.max(...values);
    const raw = values.map((value) => Math.exp(value - top));
    const sum = raw.reduce((total, value) => total + value, 0);
    return raw.map((value) => value / sum);
  }

  function baseline(sets) {
    const verdicts = sets.filter((set) => set.kind === "verdict");
    const yes = verdicts.filter((set) => set.yes).length;
    const lean = Math.log((yes + 1) / (verdicts.length - yes + 1));
    const middle = verdicts.length ? verdicts.reduce((sum, set) => sum + set.options[0].base, 0) / verdicts.length : 0;
    // Give the standard picker its best showing: try several levels of trust in
    // its score, including none, and keep the one that predicts best.
    let best = { trust: 0, lean, loss: Infinity };
    [0, 0.25, 0.5, 1, 1.5, 2].forEach((trust) => {
      const shifted = lean - trust * middle;
      const loss = sets.reduce((sum, set) => sum - Math.log(Math.max(1e-6, odds(set, null, trust, shifted)[0])), 0);
      if (loss < best.loss - 1e-9) best = { trust, lean: shifted, loss };
    });
    // Taste is added on top of the standard score, so the taught picker always
    // keeps some trust in it. This is the model that gets tested and used.
    const held = Math.max(0.25, best.trust);
    return { ...best, taught: { trust: held, lean: lean - held * middle } };
  }

  // Strong shrinkage keeps every weight near zero until the same preference
  // shows up again and again. The step size stays below the steepest possible
  // curve, so the fit settles instead of overshooting.
  function fit(sets, keys, { trust, lean }, start, rounds) {
    const weights = start ? Float64Array.from(start) : new Float64Array(keys.length);
    const shrink = Float64Array.from(keys, (key) => (key.startsWith("item:") ? 4 : 2.5));
    const rate = 1 / (4 + sets.length * 1.6);
    const slope = new Float64Array(keys.length);
    const pull = (option, amount) => { for (const [at, value] of option.features) slope[at] += amount * value; };
    for (let round = 0; round < rounds; round += 1) {
      slope.fill(0);
      for (const set of sets) {
        const now = odds(set, weights, trust, lean);
        if (set.kind === "verdict") pull(set.options[0], (set.yes ? 1 : -1) * now[1]);
        else set.options.forEach((option, at) => pull(option, (at === 0 ? 1 : 0) - now[at]));
      }
      for (let at = 0; at < weights.length; at += 1) weights[at] += rate * (slope[at] - shrink[at] * weights[at]);
    }
    return weights;
  }

  // Walk forward in time. Each choice is predicted only from earlier ones, by
  // the standard picker and by the picker plus taste. Taste is used only when
  // it wins by more than chance would explain.
  function learn(list, standard) {
    const { sets, keys } = vectorize(list, standard);
    const result = { choices: sets.length, needed: MIN_CHOICES, active: false, weights: null, tested: 0, score: 0, standardRate: 0, tasteRate: 0 };
    if (sets.length < MIN_CHOICES) return result;
    const warmup = Math.max(10, Math.floor(sets.length * 0.3));
    const gains = [];
    let weights = null;
    let base = null;
    const right = (answer) => {
      const high = Math.max(...answer);
      return answer[0] >= high - 1e-9 ? 1 / answer.filter((value) => value >= high - 1e-9).length : 0;
    };
    for (let at = warmup; at < sets.length; at += 1) {
      if ((at - warmup) % 4 === 0) {
        const known = sets.slice(0, at);
        base = baseline(known);
        weights = fit(known, keys, base.taught, weights, weights ? 60 : 200);
      }
      const plain = odds(sets[at], null, base.trust, base.lean);
      const taught = odds(sets[at], weights, base.taught.trust, base.taught.lean, true);
      gains.push(Math.log(Math.max(1e-6, taught[0])) - Math.log(Math.max(1e-6, plain[0])));
      result.standardRate += right(plain);
      result.tasteRate += right(taught);
    }
    result.tested = gains.length;
    result.standardRate /= gains.length;
    result.tasteRate /= gains.length;
    const mean = gains.reduce((sum, gain) => sum + gain, 0) / gains.length;
    const spread = Math.sqrt(gains.reduce((sum, gain) => sum + (gain - mean) ** 2, 0) / Math.max(1, gains.length - 1));
    result.score = spread > 0 ? Math.round((mean / (spread / Math.sqrt(gains.length))) * 100) / 100 : 0;
    result.active = result.score > 2.5 && result.tasteRate > result.standardRate;
    if (result.active) {
      const { taught } = baseline(sets);
      const learned = fit(sets, keys, taught, weights, 200);
      // Into points on the standard scale, which keeps the tested ranking.
      result.weights = Object.fromEntries(keys.map((key, at) => [key, Math.round((learned[at] * SCALE * 100) / taught.trust) / 100]).filter(([, value]) => Math.abs(value) > 0.1));
    }
    return result;
  }

  // The whole test in one call, for the page or for learn-worker.js. The
  // standard picker is judged on the score it really gave at the time, with
  // that day's weather and wear history. Outfits you logged by hand have no
  // such score, so every option in that set is scored the same plain way.
  function learnTaste({ choices: list, pairRelationships }) {
    const request = { wardrobe: [], history: [], pairRelationships, day: null, now: 0 };
    return learn(list, (items, choice) => {
      const known = choice.scores && !choice.scores.includes(null) ? choice.scores[choice.options.indexOf(items)] : null;
      return known ?? Stylist.evaluate({ ...request, occasion: choice.occasion }, items)?.score ?? -60;
    });
  }

  // "Too warm" and "too cold" taps set a personal offset in clo. Each day has
  // one vote, so one odd morning changes nothing. It needs four days that
  // mostly agree, and the earlier days must predict the later ones.
  function learnWarmth(state) {
    const days = new Map();
    state.events.filter((event) => event.type === "reject" && ["too_warm", "too_cold"].includes(event.reason))
      .forEach((event) => days.set(dayKey(event.at), (days.get(dayKey(event.at)) || 0) + (event.reason === "too_warm" ? -1 : 1)));
    const taps = [...days.values()].map(Math.sign).filter(Boolean);
    const result = { taps: taps.length, shift: 0, active: false };
    if (taps.length < 4) return result;
    let right = 0;
    let tested = 0;
    let sum = 0;
    taps.forEach((tap, at) => {
      if (at >= 2 && sum !== 0) { tested += 1; if (Math.sign(sum) === tap) right += 1; }
      sum += tap;
    });
    const lean = sum / (taps.length + 3);
    if (tested >= 2 && right / tested >= 0.7 && Math.abs(sum) >= 3) {
      result.active = true;
      result.shift = Math.round(Math.max(-0.2, Math.min(0.2, lean * 0.28)) * 100) / 100;
    }
    return result;
  }

  return {
    KEY, UNREADABLE_KEY, VERSION, MAX_EVENTS, TYPES, REASONS, MIN_CHOICES, BACKUP_AFTER_DAYS,
    fresh, normalize, load, save, record, dayKey, quietOutfits, firstPickRate, backupStatus, choices, learn, learnTaste, learnWarmth
  };
});
