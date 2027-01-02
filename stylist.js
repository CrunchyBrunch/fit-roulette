(function (root, factory) {
  const garments = root?.FitRouletteGarments || (typeof require === "function" ? require("./garments.js") : null);
  const api = factory(garments);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FitRouletteStylist = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Garments) {
  "use strict";

  // The picker. It scores every top, bottom, shoe and layer combination, then
  // adds a belt, socks and any accessory. Those last pieces never change which
  // outfit wins. The same inputs always give the same answer.

  const OCCASIONS = {
    work: { target: 4, belt: true }, friday: { target: 3, belt: true }, casual: { target: 2, belt: true },
    date: { target: 3, belt: true, accessory: true }, athletic: { target: 1, belt: false }, gym: { target: 1, belt: false }
  };
  const MAX_EXACT = 420000;
  const KEEP = 240;
  const INDOOR_C = 21;
  // Every layer has to earn its place, or extra pieces would win on matching
  // colors alone.
  const LAYER_COST = 7;

  // How much clothing a day asks for, in clo. The first curve is the UTCI
  // clothing model: what people wear outdoors at a given air temperature. The
  // second is a dry heat balance for someone walking (2 met). Taking the lower
  // one stops the picker overdressing people on mild days.
  function needFor(celsius) {
    const t = Math.max(-25, Math.min(40, celsius));
    const observed = 1.372 - 0.01866 * t - 0.0004849 * t * t - 0.000009333 * t * t * t;
    const balance = (33 - t) / 13.5 - 0.4;
    return Math.max(0.2, Math.min(1.75, observed, balance));
  }

  function rules(day, occasion) {
    const known = Boolean(day && Number.isFinite(day.coldC));
    const coldC = known ? day.coldC : 20;
    const warmC = known ? day.warmC : 20;
    const active = ["athletic", "gym"].includes(occasion);
    const indoors = day?.exposure === "indoors";
    return {
      known, coldC, warmC, indoors,
      wet: Boolean(day?.wet),
      snow: Boolean(day?.snow),
      windy: Boolean(day?.windy) && !indoors,
      noShorts: known && (active ? (!indoors && warmC < 7) : (warmC < 20 || coldC < 14)),
      noSandals: (known && (warmC < 18 || coldC < 10)) || Boolean(day?.wet)
    };
  }

  // Why a single piece is wrong for today, or "" when it is fine.
  function unfit(item, rule) {
    if (rule.wet && item.rainPolicy === "avoid") return "rain";
    if (item.category === "bottom" && item.bottomLength === "short" && rule.noShorts) return "cold";
    if (item.category === "shoes" && item.subtype === "sandals" && rule.noSandals) return rule.wet ? "rain" : "cold";
    return "";
  }

  const ATHLETIC = new Set(["athletic top", "athletic shorts", "athletic pants", "athletic/running shoes", "tank"]);
  const TAILORED = new Set(["dress pants", "dress shoes", "button-down"]);
  const BOLD = new Set(["striped", "plaid", "graphic", "multicolored"]);
  const UPPER = ["top", "mid", "shell"];

  function colorsOf(item) {
    return [item.primaryColor, item.pattern === "solid" ? "" : item.secondaryColor].filter(Boolean);
  }

  // One color against another, from about -8 (clash) to +5 (works well).
  function colorHarmony(nameA, nameB) {
    const a = Garments.lch(nameA);
    const b = Garments.lch(nameB);
    if (!a || !b) return 0;
    const light = Math.abs(a.l - b.l);
    const mutedA = a.c < 0.07;
    const mutedB = b.c < 0.07;
    if (mutedA && mutedB) return light > 0.18 ? 5 : (light < 0.04 ? 1 : 3);
    if (mutedA || mutedB) return light > 0.12 ? 5 : 2;
    const hue = Math.min(Math.abs(a.h - b.h), 360 - Math.abs(a.h - b.h));
    const loud = Math.min(a.c, b.c) > 0.075 && Math.max(a.c, b.c) > 0.1;
    // Shades of one color need clear contrast, or they look like a near miss.
    if (hue < 28) return light > 0.2 ? 5 : (loud ? -4 : (light < 0.05 ? -2 : 1));
    if (hue < 70) return loud ? -3 : 2;
    if (hue < 125) return loud ? -8 : 0;
    return loud ? -5 : 3;
  }

  function itemHarmony(a, b) {
    const first = colorsOf(a);
    const second = colorsOf(b);
    if (!first.length || !second.length) return 0;
    // The main color leads. A second color can only nudge the result, so a
    // two-tone shoe has no more chances to win than a plain one.
    const main = colorHarmony(first[0], second[0]);
    const extra = [];
    if (first[1]) extra.push(colorHarmony(first[1], second[0]));
    if (second[1]) extra.push(colorHarmony(first[0], second[1]));
    return extra.length ? main * 0.8 + 0.2 * Math.min(...extra) : main;
  }

  const PAIR_WEIGHT = {
    "bottom|top": 1.2, "bottom|shoes": 0.9, "shoes|top": 0.35, "mid|top": 0.9, "bottom|mid": 1, "mid|shoes": 0.35,
    "shell|top": 0.4, "bottom|shell": 0.6, "shell|shoes": 0.35, "mid|shell": 0.6
  };

  function pairStyle(a, kindA, b, kindB, context) {
    const role = (kind) => (kindA === kind ? a : (kindB === kind ? b : null));
    const shell = role("shell");
    const bottom = role("bottom");
    const shoes = role("shoes");
    const top = role("top");
    const mid = role("mid");
    let score = itemHarmony(a, b) * (PAIR_WEIGHT[[kindA, kindB].sort().join("|")] || 0.4);
    const gap = Math.abs(a.formality - b.formality);
    score -= gap * gap * (shell ? 0.6 : 1.7);
    if (BOLD.has(a.pattern) && BOLD.has(b.pattern)) score -= 12;
    if ((ATHLETIC.has(a.subtype) && TAILORED.has(b.subtype)) || (ATHLETIC.has(b.subtype) && TAILORED.has(a.subtype))) score -= 30;
    if (bottom && shoes) {
      if (Garments.canonicalColor(bottom.primaryColor) === "black" && ["brown", "tan"].includes(Garments.canonicalColor(shoes.primaryColor))) score -= 5;
      if (bottom.bottomLength === "short" && ["dress shoes", "boots"].includes(shoes.subtype)) score -= 18;
      if (bottom.subtype === "dress pants" && shoes.subtype === "sneakers") score -= 5;
    }
    if (bottom && top) {
      const topColor = Garments.canonicalColor(top.primaryColor);
      if (Garments.canonicalColor(bottom.primaryColor) === topColor && !["black", "navy", "gray"].includes(topColor)) score -= 7;
      if (top.sleeveLength === "long" && bottom.bottomLength === "short") score -= 4;
      const days = context.pairDays.get(pairKey(top.id, bottom.id));
      if (days !== undefined) score -= 24 * Math.exp(-days / 10);
    }
    if (bottom?.bottomLength === "short" && (mid || shell)) score -= 8;
    if (mid && top) {
      if (mid.subtype === "hoodie" && ["button-down", "polo"].includes(top.subtype)) score -= 7;
      if (mid.subtype === "sweater" && top.subtype === "button-down") score += 3;
      if (mid.subtype === "sweater" && ["tank", "athletic top"].includes(top.subtype)) score -= 12;
    }
    if (context.relations.get(pairKey(a.id, b.id)) === "prefer") score += 14;
    return score + (context.legacyPair ? context.legacyPair(a, b) : 0);
  }

  function pairKey(a, b) {
    return String(a) < String(b) ? `${a}|${b}` : `${b}|${a}`;
  }

  // [points lost when worn today, days for that to fade]
  const REST = { top: [40, 4], mid: [18, 3], shell: [4, 2], bottom: [18, 2], shoes: [16, 2] };
  const PREFERENCE = { avoid: -26, neutral: 0, like: 6, favorite: 10 };

  function soloStyle(item, kind, rule, context, occasion) {
    let score = item.id === context.lockedId ? 0 : (PREFERENCE[item.preference] || 0);
    const gap = Math.abs(item.formality - (occasion.target + context.formalityShift));
    score -= gap * gap * (kind === "shell" ? 0.5 : (kind === "mid" ? 1.2 : 2.2));
    const days = context.itemDays.get(String(item.id));
    const [cost, span] = REST[kind];
    if (days !== undefined) score -= cost * Math.exp(-days / span);
    // Bring back pieces that have been sitting. The bonus is small and capped.
    score += days === undefined ? 2 : Math.min(3, Math.max(0, (days - 14) / 14));
    if (rule.wet) {
      if (kind === "shoes") score += { preferred: 8, okay: 4 }[item.rainPolicy] || 0;
      if (kind === "shoes" && rule.snow && item.subtype === "boots") score += 10;
    }
    if (kind === "shell" || kind === "mid") score -= LAYER_COST;
    if (kind === "shell" && rule.coldC > 10 && Garments.cloOf(item) > 0.5) score -= 10;
    return score;
  }

  // A jacket covers the clothes beneath it. Never count their protection twice.
  function protection(item, rule) {
    const rain = rule.wet ? { protected: 12, light: 6, none: -4 }[item?.rainProtection] || 0 : 0;
    const wind = rule.windy ? { protected: 5, light: 2 }[item?.windProtection] || 0 : 0;
    return rain + wind;
  }

  // Cold is judged with every layer on at the coldest hour. Heat is judged
  // with layers off at the warmest hour. That is what layers are for.
  function warmthCost(full, stripped, need) {
    const cold = Math.max(0, need.cold - full - 0.12);
    const heavy = Math.max(0, full - need.cold - 0.15);
    const hot = Math.max(0, stripped - need.warm - 0.14);
    return 90 * cold + 200 * cold * cold + 40 * heavy + 110 * heavy * heavy + 60 * hot + 160 * hot * hot;
  }

  // A layer is only offered when the rest of the outfit is not warm enough
  // without it, or when it keeps the rain off.
  function layerWanted(base, midClo, shellClo, protects, need) {
    if (!midClo && !shellClo) return true;
    // One layer that comes close beats two.
    if (midClo && shellClo && base + shellClo >= need.cold - 0.3) return false;
    if (shellClo) return protects || base + midClo < need.cold - (midClo ? 0.2 : 0.08);
    return protects || base < need.cold - 0.08;
  }

  function needOf(rule, shift) {
    const warmest = rule.indoors ? Math.max(rule.warmC, INDOOR_C) : rule.warmC;
    return {
      cold: Math.max(0.2, needFor(rule.coldC) - (rule.indoors ? 0.25 : 0) + shift),
      warm: Math.max(0.2, needFor(warmest) + shift)
    };
  }

  // The outfit is fixed. Find the least disruptive way to wear its layers
  // across the forecast. Four possible states per hour, at most 16 transitions.
  // No new garment, location, stored event or guessed clock time.
  function layerPlan(outfit, day, shift = 0, bannedCombos = []) {
    const layers = [outfit.midId, outfit.shellId].map((id) => outfit.items.find((item) => item.id === id)).filter(Boolean);
    if (!layers.length) return [];
    if (!day?.hours?.length) return [{ wear: layers, carry: [], hour: null, feelsC: day?.coldC, wet: day?.wet }];
    const banned = new Set(bannedCombos.map((combo) => combo.itemIds.map(String).sort().join("|")));
    const options = [];
    for (let mask = 0; mask < (1 << layers.length); mask += 1) {
      const wear = layers.filter((_, i) => mask & (1 << i));
      const carry = layers.filter((item) => !wear.includes(item));
      const items = outfit.items.filter((item) => !carry.includes(item));
      if (banned.size && (banned.has(signatureOf(items))
        || banned.has(signatureOf(items.filter((item) => ["top", "layer", "bottom", "shoes"].includes(item.category)))))) continue;
      const clo = wear.reduce((sum, item) => sum + Garments.cloOf(item), outfit.baseClo);
      options.push({ wear, carry, clo, outside: wear.at(-1) });
    }
    let paths = [{ cost: 0, steps: [] }];
    for (const hour of day.hours) {
      const rule = rules({ ...hour, coldC: hour.feelsC, warmC: hour.feelsC, exposure: day.exposure }, outfit.occasion);
      const need = needOf(rule, shift).cold;
      const rainCover = (item) => ({ light: 1, protected: 2 }[item?.rainProtection] || 0);
      const bestRain = hour.wet ? Math.max(...options.map((option) => rainCover(option.outside))) : 0;
      paths = options.map(({ wear, carry, clo, outside }) => {
        if (rainCover(outside) < bestRain) return null;
        const cost = warmthCost(clo, clo, { cold: need, warm: need }) + wear.length
          - (rule.windy ? protection(outside, { windy: true }) : 0);
        let best = null;
        for (const path of paths) {
          const last = path.steps.at(-1);
          const changed = last && last.wear !== wear;
          // Changing a mid under a shell means taking the shell off and back on.
          const underShell = changed && outside && last.wear.at(-1) === outside;
          const total = path.cost + cost + (changed ? (underShell ? 9 : 5) : 0);
          if (!best || total < best.cost) {
            const step = { hour: hour.hour, feelsC: hour.feelsC, wet: hour.wet, wear, carry };
            best = { cost: total, steps: !last || changed ? [...path.steps, step] : path.steps };
          }
        }
        return best;
      }).filter(Boolean);
    }
    return paths.sort((a, b) => a.cost - b.cost)[0]?.steps || [];
  }

  // Repeats are judged by the main pieces. New socks do not make a new outfit.
  function historyIndex(history, now, minor = new Set()) {
    const today = localDay(now);
    const itemDays = new Map();
    const pairDays = new Map();
    const outfitDays = new Map();
    const note = (map, key, days) => { if (!map.has(key) || map.get(key) > days) map.set(key, days); };
    (history || []).forEach((record) => {
      const day = localDay(record.date);
      if (day === null || day > today || today - day > 400) return;
      const days = today - day;
      const ids = [...new Set((record.itemIds || []).map(String))];
      ids.forEach((id, at) => {
        note(itemDays, id, days);
        for (let other = at + 1; other < ids.length; other += 1) note(pairDays, pairKey(id, ids[other]), days);
      });
      note(outfitDays, ids.filter((id) => !minor.has(id)).sort().join("|"), days);
    });
    return { itemDays, pairDays, outfitDays };
  }

  function localDay(value) {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return Date.parse(`${value}T00:00:00Z`) / 86400000;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  }

  function hash(text) {
    let value = 2166136261;
    for (let at = 0; at < text.length; at += 1) value = Math.imul(value ^ text.charCodeAt(at), 16777619);
    value = Math.imul(value ^ (value >>> 15), 2246822507);
    value = Math.imul(value ^ (value >>> 13), 3266489909);
    return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
  }

  function buildContext(request, now) {
    const minor = new Set((request.wardrobe || []).filter((item) => ["belt", "socks", "accessory"].includes(item.category)).map((item) => String(item.id)));
    const index = historyIndex(request.history, now, minor);
    // Closets from older versions may know a last-worn date but have no log.
    (request.wardrobe || []).forEach((item) => {
      const day = item.lastWorn && !index.itemDays.has(String(item.id)) ? localDay(item.lastWorn) : null;
      if (day !== null && day <= localDay(now)) index.itemDays.set(String(item.id), localDay(now) - day);
    });
    return {
      ...index,
      relations: new Map((request.pairRelationships || []).map((record) => [pairKey(record.itemIds[0], record.itemIds[1]), record.type])),
      banned: new Set((request.bannedCombos || []).map((combo) => combo.itemIds.map(String).sort().join("|"))),
      quiet: request.quiet || new Set(),
      legacyPair: request.legacyPair,
      legacyBlocked: request.legacyBlocked,
      lockedId: request.lockedId || "",
      formalityShift: request.formalityShift || 0
    };
  }

  function neverPair(a, b, context) {
    return a.id !== b.id && (context.relations.get(pairKey(a.id, b.id)) === "never" || Boolean(context.legacyBlocked?.(a, b)));
  }

  // True when these bottoms need a belt and every one they can take avoids rain.
  function wetBeltOnly(bottom, usable, rule, context) {
    if (bottom?.beltMode !== "required") return false;
    const belts = usable.filter((item) => item.category === "belt" && !neverPair(bottom, item, context));
    return belts.length > 0 && belts.every((belt) => unfit(belt, rule));
  }

  function fillsSlot(item, kind) {
    const role = Garments.roles(item);
    if (kind === "top") return role.base;
    if (kind === "mid") return role.mid;
    if (kind === "shell") return role.shell;
    return item.category === kind;
  }

  // request: wardrobe, history, pairRelationships, bannedCombos, occasion, day,
  // lockedId, now, warmthShift, formalityShift, limits, quiet, taste,
  // legacyPair, legacyBlocked
  function pick(request) {
    const occasion = OCCASIONS[request.occasion];
    if (!occasion) return failure("occasion");
    const now = request.now === undefined ? Date.now() : request.now;
    const rule = rules(request.day, request.occasion);
    const need = needOf(rule, request.warmthShift || 0);
    const usable = (request.wardrobe || []).filter((item) => item.status === "available" && item.occasions.includes(request.occasion));
    const locked = request.lockedId ? usable.find((item) => item.id === request.lockedId) : null;
    if (request.lockedId && !locked) return failure("locked");
    const context = buildContext(request, now);
    const lockedRole = locked ? Garments.roles(locked) : null;
    const lockedUpper = locked && ["layer", "top"].includes(locked.category);

    const notices = [];
    // A bottom that needs a belt is out when no belt can go with it. Shoes that
    // need socks drop back when there are none, so bare options come first.
    const wearableWith = (category, item) => usable.some((other) => other.category === category && !unfit(other, rule) && !neverPair(item, other, context));
    // A belt you asked to keep is your choice, whatever the weather.
    const wetBelt = (item) => locked?.category !== "belt" && wetBeltOnly(item, usable, rule, context);
    const beltless = (item) => item.category === "bottom" && item.beltMode === "required" && !wearableWith("belt", item) && !wetBeltOnly(item, usable, rule, context);
    const sockless = (item) => item.category === "shoes" && item.subtype !== "sandals" && !wearableWith("socks", item);
    const choices = (kind, required) => {
      if (locked && !lockedUpper && fillsSlot(locked, kind)) {
        if (wetBelt(locked)) notices.push({ code: "rain", slot: "belt" });
        return [locked];
      }
      const pool = usable.filter((item) => fillsSlot(item, kind) && !beltless(item));
      const suited = pool.filter((item) => item === locked || !unfit(item, rule));
      const fit = suited.filter((item) => !wetBelt(item));
      if (fit.length || !required || !pool.length) return fit;
      // Say so when nothing in this slot suits the day. Never hide it.
      if (!suited.length) notices.push({ code: unfit(pool[0], rule), slot: kind });
      const rest = suited.length ? suited : pool;
      const dry = rest.filter((item) => !wetBelt(item));
      if (dry.length) return dry;
      notices.push({ code: "rain", slot: "belt" });
      return rest;
    };
    const tops = choices("top", true);
    const bottoms = choices("bottom", true);
    const shoes = choices("shoes", true);
    // With no weather to go on, adding layers would be a guess.
    const layering = rule.known || rule.wet || rule.windy;
    const mids = layering ? choices("mid", false) : (lockedRole?.mid ? [locked] : []);
    const shells = layering ? choices("shell", false) : (lockedRole?.shell ? [locked] : []);
    const missing = [["top", tops], ["bottom", bottoms], ["shoes", shoes]].filter(([, list]) => !list.length).map(([slot]) => slot);
    if (missing.length) return failure("missing", { missing });

    const layers = [[null, null]];
    mids.forEach((mid) => layers.push([mid, null]));
    shells.forEach((shell) => layers.push([null, shell]));
    mids.forEach((mid) => shells.forEach((shell) => {
      if (mid.id !== shell.id && !neverPair(mid, shell, context) && !Garments.cannotStack(mid, shell)) layers.push([mid, shell]);
    }));

    const taste = request.taste?.weights || null;
    const all = [];
    const add = (item, kind) => {
      all.push({
        item, kind, clo: Garments.cloOf(item),
        solo: soloStyle(item, kind, rule, context, occasion) - (sockless(item) ? 60 : 0) + (taste ? tasteOf([item], taste, occasion) : 0)
      });
      return all.length - 1;
    };
    const T = tops.map((item) => add(item, "top"));
    const B = bottoms.map((item) => add(item, "bottom"));
    const S = shoes.map((item) => add(item, "shoes"));
    const midIndex = new Map(mids.map((item) => [item, add(item, "mid")]));
    const shellIndex = new Map(shells.map((item) => [item, add(item, "shell")]));
    const size = all.length;
    const pair = new Float32Array(size * size);
    for (let i = 0; i < size; i += 1) {
      for (let j = i + 1; j < size; j += 1) {
        const a = all[i];
        const b = all[j];
        const impossible = a.kind === b.kind || a.item.id === b.item.id || neverPair(a.item, b.item, context)
          || (UPPER.includes(a.kind) && UPPER.includes(b.kind) && Garments.cannotStack(a.item, b.item));
        const value = impossible ? -1e6 : pairStyle(a.item, a.kind, b.item, b.kind, context);
        pair[i * size + j] = value;
        pair[j * size + i] = value;
      }
    }

    // Compute fit once per upper stack, outside the bottoms × shoes search.
    // Holding a multi-role piece pins its identity, not its position.
    const byTop = T.map(() => []);
    for (const [midItem, shellItem] of layers) {
      const mid = midItem ? midIndex.get(midItem) : -1;
      const shell = shellItem ? shellIndex.get(shellItem) : -1;
      const outside = shellItem || midItem;
      const cover = protection(outside, rule);
      const layer = {
        mid, shell,
        score: cover + (mid >= 0 ? all[mid].solo : 0) + (shell >= 0 ? all[shell].solo : 0) + (mid >= 0 && shell >= 0 ? pair[mid * size + shell] : 0),
        midClo: mid >= 0 ? all[mid].clo : 0,
        shellClo: shell >= 0 ? all[shell].clo : 0,
        held: locked && midItem === locked ? "mid" : (locked && shellItem === locked ? "shell" : ""),
        protects: cover > 0 && outside !== locked
      };
      for (const t of T) {
        const top = all[t].item;
        if (lockedUpper && top !== locked && !layer.held) continue;
        if ((mid >= 0 && pair[t * size + mid] < -1e5) || (shell >= 0 && pair[t * size + shell] < -1e5)) continue;
        const stack = Garments.stackOf([top, midItem, shellItem].filter(Boolean));
        if (stack && stack.top === top && stack.mid === midItem && stack.shell === shellItem) byTop[t].push(layer);
      }
    }

    let cores = [];
    let combinations = 0;
    for (const t of T) for (const b of B) for (const s of S) {
      const score = pair[t * size + b] + pair[t * size + s] + pair[b * size + s];
      if (score <= -1e5 || !byTop[t].length) continue;
      cores.push({ t, b, s, score: score + all[t].solo + all[b].solo + all[s].solo });
      combinations += byTop[t].length;
    }
    const exact = combinations <= MAX_EXACT;
    if (!exact) {
      cores.sort((x, y) => y.score - x.score);
      let remaining = MAX_EXACT;
      cores = cores.filter(({ t }) => {
        if (remaining <= 0) return false;
        remaining -= byTop[t].length;
        return true;
      });
    }

    const limits = request.limits || {};
    const dressLimited = limits.maxFormality !== undefined || limits.minFormality !== undefined;
    const day = localDay(now);
    const heap = createHeap(KEEP);
    let considered = 0;
    let overLimit = 0;
    for (const { t, b, s, score: coreScore } of cores) {
      const base = all[t].clo + all[b].clo + all[s].clo + Garments.UNDERWEAR_CLO + 0.03;
      for (const { mid, shell, score: layerScore, midClo, shellClo, held, protects } of byTop[t]) {
        const fixed = held === "mid" ? midClo : (held === "shell" ? shellClo : 0);
        if (!layerWanted(base + fixed, held === "mid" ? 0 : midClo, held === "shell" ? 0 : shellClo, protects, need)) continue;
        let score = coreScore + layerScore;
        if (mid >= 0) score += pair[t * size + mid] + pair[b * size + mid] + pair[s * size + mid];
        if (shell >= 0) score += pair[t * size + shell] + pair[b * size + shell] + pair[s * size + shell];
        if (score < -1e5) continue;
        considered += 1;
        const full = base + midClo + shellClo;
        if (full > (limits.maxClo ?? 9) || full < (limits.minClo ?? 0)) { overLimit += 1; continue; }
        if (dressLimited) {
          const formal = (all[t].item.formality + all[b].item.formality + all[s].item.formality + (mid >= 0 ? all[mid].item.formality : 0)) / (mid >= 0 ? 4 : 3);
          if (formal > (limits.maxFormality ?? 9) || formal < (limits.minFormality ?? 0)) { overLimit += 1; continue; }
        }
        score -= warmthCost(full, base, need);
        if (rule.wet && shell < 0 && mid < 0) score -= 4;
        if (score + 2.5 <= heap.floor()) continue;
        // A nudge that changes daily, so near-ties do not repeat forever.
        score += (hash(`${day}:${all[t].item.id}:${all[b].item.id}:${all[s].item.id}:${mid}:${shell}`) - 0.5) * 5;
        heap.push({ score, t, b, s, mid, shell, full, base });
      }
    }

    const used = new Set();
    const outfits = heap.sorted().map((entry) => {
      const itemAt = (index) => (index >= 0 ? all[index].item : null);
      const core = [entry.t, entry.mid, entry.shell, entry.b, entry.s].map(itemAt).filter(Boolean);
      const finished = finish(core, { usable, rule, occasion, context, locked });
      if (!finished) return null;
      const signature = signatureOf(finished.items);
      const coreSignature = signatureOf(core);
      if (context.banned.has(signature) || context.banned.has(coreSignature) || used.has(signature)) return null;
      used.add(signature);
      const worn = context.outfitDays.get(coreSignature);
      const shellId = itemAt(entry.shell)?.id || "";
      return {
        ...finished, signature, coreSignature, topId: itemAt(entry.t).id, midId: itemAt(entry.mid)?.id || "", shellId,
        clo: round(entry.full), baseClo: round(entry.base), formality: meanFormality(core, shellId),
        score: entry.score - (worn === undefined ? 0 : 60 * Math.exp(-worn / 14))
      };
    }).filter(Boolean).sort((a, b) => b.score - a.score || (a.signature < b.signature ? -1 : 1));
    if (!outfits.length) return failure(overLimit ? "limits" : "rules", { notices });
    // Outfits you turned down stay away while anything else is left.
    const welcome = outfits.filter((outfit) => !context.quiet.has(outfit.coreSignature));
    return { outfits: welcome.length ? welcome : outfits, notices, need, rule, considered, exact };
  }

  function failure(code, detail = {}) {
    return { outfits: [], notices: [], error: code, ...detail };
  }

  function round(value) {
    return Math.round(value * 100) / 100;
  }

  function signatureOf(items) {
    return items.map((item) => String(item.id)).sort().join("|");
  }

  function meanFormality(items, shellId) {
    const counted = items.filter((item) => item.id !== shellId);
    return counted.length ? counted.reduce((sum, item) => sum + item.formality, 0) / counted.length : 0;
  }

  // Belt, socks and accessory, chosen to suit an outfit that is already final.
  function finish(core, { usable, rule, occasion, context, locked }) {
    const bottom = core.find((item) => item.category === "bottom");
    const shoes = core.find((item) => item.category === "shoes");
    const items = [...core];
    const result = { items, beltId: "", sockId: "", accessoryId: "", missing: [] };
    const clear = (item) => items.every((other) => !neverPair(item, other, context));
    const liked = (item) => items.filter((other) => context.relations.get(pairKey(item.id, other.id)) === "prefer").length * 14;
    const best = (category, score, test = () => true, anyWeather = false) => usable
      .filter((item) => item.category === category && test(item) && (anyWeather || !unfit(item, rule)) && clear(item))
      .map((item) => ({ item, score: score(item) + liked(item) - restCost(item, context) + (PREFERENCE[item.preference] || 0) * 0.4 }))
      .sort((a, b) => b.score - a.score || (String(a.item.id) < String(b.item.id) ? -1 : 1))[0];
    const take = (item, field) => { items.push(item); result[field] = item.id; };
    const lockedIn = (category) => locked?.category === category;

    if (lockedIn("belt")) {
      if (bottom.beltMode === "none" || !clear(locked)) return null;
      take(locked, "beltId");
    } else if (bottom.beltMode !== "none") {
      // Bottoms that need a belt get a no-rain one only when that is all there is.
      const belt = best("belt", (item) => beltMatch(item, shoes), undefined, wetBeltOnly(bottom, usable, rule, context));
      if (belt && (bottom.beltMode === "required" || (occasion.belt && belt.score > 0))) take(belt.item, "beltId");
      else if (bottom.beltMode === "required") return null;
    }

    if (lockedIn("socks")) {
      if (shoes.subtype === "sandals" || !clear(locked)) return null;
      take(locked, "sockId");
    } else if (shoes.subtype !== "sandals") {
      const socks = best("socks", (item) => sockMatch(item, shoes, bottom));
      if (socks) take(socks.item, "sockId");
      else result.missing.push("socks");
    }

    if (lockedIn("accessory")) {
      if (!clear(locked)) return null;
      take(locked, "accessoryId");
    } else {
      const winter = rule.known && rule.coldC < 5 && !rule.indoors;
      if (winter || occasion.accessory) {
        const extra = best("accessory", (item) => core.reduce((sum, other) => sum + itemHarmony(item, other), 0) / core.length
          - Math.abs(item.formality - meanFormality(core, "")) * 2, (item) => (winter ? ["scarf", "hat"].includes(item.subtype) : item.subtype !== "scarf"));
        if (extra) take(extra.item, "accessoryId");
      }
    }
    return result;
  }

  function restCost(item, context) {
    const days = context.itemDays.get(String(item.id));
    return days === undefined ? 0 : (item.category === "socks" ? 12 : 1.5) * Math.exp(-days / 3);
  }

  const LEATHER = ["brown", "tan", "khaki", "burgundy"];
  function beltMatch(belt, shoes) {
    const beltColor = Garments.canonicalColor(belt.primaryColor);
    const shoeColor = Garments.canonicalColor(shoes.primaryColor);
    const gap = Math.abs(belt.formality - shoes.formality);
    if (beltColor === shoeColor) return 10 - gap;
    if (LEATHER.includes(beltColor) && LEATHER.includes(shoeColor)) return 7 - gap;
    return (["dress shoes", "boots"].includes(shoes.subtype) ? -8 : 2) - gap;
  }

  const SOCK_ORDER = {
    "dress shoes": ["dress socks", "casual socks"], "athletic/running shoes": ["athletic socks", "no-show socks", "casual socks"],
    boots: ["casual socks", "dress socks", "athletic socks"], sneakers: ["casual socks", "no-show socks", "athletic socks", "dress socks"]
  };
  function sockMatch(sock, shoes, bottom) {
    const order = SOCK_ORDER[shoes.subtype] || ["casual socks", "athletic socks", "dress socks", "no-show socks"];
    const rank = order.indexOf(sock.subtype);
    const target = bottom.bottomLength === "short" ? shoes : bottom;
    const same = Garments.canonicalColor(sock.primaryColor) === Garments.canonicalColor(target.primaryColor);
    return -(rank < 0 ? order.length + 1 : rank) * 9 + (same ? 5 : colorHarmony(sock.primaryColor, target.primaryColor) * 0.4);
  }

  function createHeap(limit) {
    const entries = [];
    const swap = (a, b) => { const held = entries[a]; entries[a] = entries[b]; entries[b] = held; };
    return {
      floor: () => (entries.length < limit ? -Infinity : entries[0].score),
      push(entry) {
        if (entries.length >= limit) {
          if (entry.score <= entries[0].score) return;
          entries[0] = entry;
          for (let at = 0; ;) {
            let low = at;
            for (const child of [at * 2 + 1, at * 2 + 2]) if (child < entries.length && entries[child].score < entries[low].score) low = child;
            if (low === at) return;
            swap(at, low);
            at = low;
          }
        }
        entries.push(entry);
        for (let at = entries.length - 1; at && entries[(at - 1) >> 1].score > entries[at].score; at = (at - 1) >> 1) swap(at, (at - 1) >> 1);
      },
      sorted: () => entries.slice().sort((a, b) => b.score - a.score)
    };
  }

  // The next outfit to show. Pieces already seen today cost points, so asking
  // again changes the outfit and not just one sock.
  function next(outfits, seen = []) {
    const seenSignatures = new Set(seen.map((entry) => entry.coreSignature));
    const cost = new Map();
    seen.forEach((entry, at) => entry.items.forEach((item) => {
      const weight = { top: 13, bottom: 8, shoes: 9, layer: 4 }[item.category] || 0;
      cost.set(item.id, (cost.get(item.id) || 0) + weight * Math.pow(0.8, seen.length - 1 - at));
    }));
    let best = null;
    let bestScore = -Infinity;
    outfits.forEach((outfit) => {
      if (seenSignatures.has(outfit.coreSignature)) return;
      const score = outfit.score - outfit.items.reduce((sum, item) => sum + (cost.get(item.id) || 0), 0);
      if (score > bestScore) { best = outfit; bestScore = score; }
    });
    return best;
  }

  // Which piece is the top, the mid layer and the shell in a set of items.
  function assign(items) {
    const bottom = items.filter((item) => item.category === "bottom");
    const shoes = items.filter((item) => item.category === "shoes");
    const uppers = items.filter((item) => ["top", "layer"].includes(item.category));
    const stack = Garments.stackOf(uppers);
    if (bottom.length > 1 || shoes.length > 1 || !stack) return null;
    return { ...stack, bottom: bottom[0] || null, shoes: shoes[0] || null };
  }

  // Score one fixed set of items. Returns null when a hard rule forbids it.
  // replacementId is the new piece; only that piece is checked against today's
  // weather, so a swap is never blocked by something already being worn.
  function evaluate(request, items, replacementId = "") {
    const now = request.now === undefined ? Date.now() : request.now;
    const occasion = OCCASIONS[request.occasion];
    const slots = assign(items);
    if (!occasion || !slots || !slots.bottom || !slots.shoes) return null;
    if (items.some((item) => item.status !== "available" || !item.occasions.includes(request.occasion))) return null;
    if (request.lockedId && !items.some((item) => item.id === request.lockedId)) return null;
    const rule = rules(request.day, request.occasion);
    const context = buildContext(request, now);
    for (let i = 0; i < items.length; i += 1) for (let j = i + 1; j < items.length; j += 1) {
      if (neverPair(items[i], items[j], context) || Garments.cannotStack(items[i], items[j])) return null;
    }
    const replacement = items.find((item) => item.id === replacementId);
    if (replacement && unfit(replacement, rule)) {
      const usable = (request.wardrobe || []).filter((item) => item.status === "available" && item.occasions.includes(request.occasion));
      if (replacement.category !== "belt" || !wetBeltOnly(slots.bottom, usable, rule, context)) return null;
    }
    const belt = items.find((item) => item.category === "belt");
    const socks = items.find((item) => item.category === "socks");
    if (belt && slots.bottom?.beltMode === "none") return null;
    if (socks && slots.shoes?.subtype === "sandals") return null;
    const signature = signatureOf(items);
    if (context.banned.has(signature) || context.banned.has(signatureOf(Object.values(slots).filter(Boolean)))) return null;

    const entries = ["top", "mid", "shell", "bottom", "shoes"].map((kind) => [kind, slots[kind]]).filter(([, item]) => item);
    let score = 0;
    let base = Garments.UNDERWEAR_CLO + 0.03;
    entries.forEach(([kind, item], at) => {
      score += soloStyle(item, kind, rule, context, occasion) + (request.taste?.weights ? tasteOf([item], request.taste.weights, occasion) : 0);
      entries.slice(at + 1).forEach(([otherKind, other]) => { score += pairStyle(item, kind, other, otherKind, context); });
      if (!["mid", "shell"].includes(kind)) base += Garments.cloOf(item);
    });
    const full = base + Garments.cloOf(slots.mid) + Garments.cloOf(slots.shell);
    score += protection(slots.shell || slots.mid, rule);
    if (rule.wet && !slots.shell && !slots.mid) score -= 4;
    score -= warmthCost(full, base, needOf(rule, request.warmthShift || 0));
    const core = entries.map(([, item]) => item);
    if (belt && slots.shoes) score += beltMatch(belt, slots.shoes) * 0.3;
    if (socks && slots.shoes && slots.bottom) score += sockMatch(socks, slots.shoes, slots.bottom) * 0.3;
    return {
      items, replacementId, score, signature, coreSignature: signatureOf(core), clo: round(full), baseClo: round(base),
      topId: slots.top?.id || "", midId: slots.mid?.id || "", shellId: slots.shell?.id || "",
      beltId: belt?.id || "", sockId: socks?.id || "", accessoryId: items.find((item) => item.category === "accessory")?.id || "",
      missing: [], formality: meanFormality(core, slots.shell?.id || "")
    };
  }

  // Swap options for one piece, with the main pieces held still. A new bottom
  // or shoe refits the belt and socks, because those follow the outfit.
  function alternatives(request, outfit, itemId) {
    const current = outfit.items.find((item) => item.id === itemId);
    const occasion = OCCASIONS[request.occasion];
    if (!current || !occasion) return [];
    const slot = itemId === outfit.shellId ? "shell" : (itemId === outfit.midId ? "mid" : current.category);
    const usable = request.wardrobe.filter((item) => item.status === "available" && item.occasions.includes(request.occasion));
    const now = request.now === undefined ? Date.now() : request.now;
    const context = buildContext(request, now);
    const rule = rules(request.day, request.occasion);
    const held = outfit.items.filter((item) => item.id !== itemId);
    const refit = ["bottom", "shoes"].includes(slot);
    return usable
      .filter((item) => !outfit.items.some((worn) => worn.id === item.id))
      .filter((item) => (slot === "shell" || slot === "mid" ? Garments.roles(item).layer : fillsSlot(item, slot)))
      .map((item) => {
        let items = [...held, item];
        let missing = [];
        if (refit) {
          const core = items.filter((piece) => ["top", "layer", "bottom", "shoes"].includes(piece.category));
          if (!core.some((piece) => piece.category === "bottom") || !core.some((piece) => piece.category === "shoes")) return null;
          const locked = held.find((piece) => piece.id === request.lockedId) || null;
          const finished = finish(core, { usable, rule, occasion, context, locked });
          if (!finished) return null;
          const extras = held.filter((piece) => piece.category === "accessory" && !finished.items.includes(piece) && !finished.accessoryId);
          items = [...finished.items, ...extras];
          missing = finished.missing;
        }
        const result = evaluate(request, items, item.id);
        return result && { ...result, missing };
      })
      .filter(Boolean).sort((a, b) => b.score - a.score || (a.signature < b.signature ? -1 : 1));
  }

  // What learned taste adds. Weights come from signals.js and only arrive
  // here after they pass their test against the standard picker.
  function tasteFeatures(items, occasion) {
    const features = {};
    const add = (key, value) => { features[key] = (features[key] || 0) + value; };
    items.forEach((item) => {
      if (["belt", "socks", "accessory"].includes(item.category)) return;
      add(`item:${item.id}`, 1);
      add(`kind:${item.subtype}`, 1);
      const color = Garments.canonicalColor(item.primaryColor);
      if (color) add(`color:${item.category}:${color}`, 1);
      if (item.pattern && item.pattern !== "solid") add("pattern", 1);
      add("dressy", (item.formality - occasion.target) / 4);
    });
    return features;
  }

  // In points, at most 20 a piece, so taste can never outvote the weather.
  // signals.js tests taste with this same limit.
  const TASTE_LIMIT = 20;
  function tasteOf(items, weights, occasion) {
    return items.reduce((sum, item) => {
      const features = tasteFeatures([item], occasion);
      let points = 0;
      for (const key in features) points += (weights[key] || 0) * features[key];
      return sum + Math.max(-TASTE_LIMIT, Math.min(TASTE_LIMIT, points));
    }, 0);
  }

  return {
    OCCASIONS, TASTE_LIMIT, needFor, needOf, rules, unfit, colorHarmony, itemHarmony, pick, next, alternatives, evaluate, assign, layerPlan,
    tasteFeatures, tasteOf, historyIndex, localDay, pairKey, signatureOf, hash, beltMatch, sockMatch
  };
});
