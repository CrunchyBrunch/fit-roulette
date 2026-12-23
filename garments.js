(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FitRouletteGarments = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Facts about clothes: how warm a piece is, what color it really is, and
  // which layer it can be. Nothing here reads storage or the page.

  // Insulation in clo, from the ASHRAE 55 garment list as published by
  // pythermalcomfort, with Engineering Toolbox values for coats and jackets.
  const CLO = {
    tank: 0.06, "athletic top": 0.08, "t-shirt": 0.08, polo: 0.17, "button-down": 0.25, sweater: 0.36,
    jeans: 0.24, "dress pants": 0.2, chinos: 0.2, cargos: 0.24, "athletic shorts": 0.06, "casual shorts": 0.08,
    "drawstring bottoms": 0.28, "athletic pants": 0.24,
    "dress shoes": 0.02, sneakers: 0.03, "athletic/running shoes": 0.03, boots: 0.1, sandals: 0.02,
    hoodie: 0.34, flannel: 0.3, overshirt: 0.3, jacket: 0.4, coat: 0.6
  };
  const CATEGORY_CLO = { top: 0.15, bottom: 0.2, shoes: 0.03, layer: 0.35, socks: 0.03, belt: 0, accessory: 0 };
  const WARMTH_STEP = { very_light: 0, light: 1, medium: 2, warm: 3, very_warm: 4 };
  // The warmth each subtype's CLO value stands for. A different saved warmth
  // moves the value by 1.4x a step, so a "very warm" sweater beats a thin one.
  const REFERENCE_WARMTH = {
    tank: 0, "athletic top": 0, "t-shirt": 0, polo: 1, "button-down": 1, sweater: 3, "athletic shorts": 0,
    boots: 2, sandals: 0, hoodie: 3, flannel: 1, overshirt: 1, jacket: 2, coat: 4
  };
  const UNDERWEAR_CLO = 0.04;

  function cloOf(item) {
    if (!item) return 0;
    let base = CLO[item.subtype] ?? CATEGORY_CLO[item.category] ?? 0;
    if (!base) return 0;
    if (item.subtype === "t-shirt" && item.sleeveLength === "long") base = 0.12;
    if (item.subtype === "button-down" && item.sleeveLength === "short") base = 0.19;
    if (item.category === "bottom" && item.bottomLength === "short") base = Math.min(base, 0.08);
    const step = WARMTH_STEP[item.warmth];
    if (step === undefined) return base;
    const reference = REFERENCE_WARMTH[item.subtype] ?? 2;
    return Math.round(base * Math.pow(1.4, Math.max(-3, Math.min(3, step - reference))) * 1000) / 1000;
  }

  // sRGB values used both for drawing a garment and for judging color pairs.
  const COLOR_HEX = {
    black: "#1f2023", white: "#f6f5f2", "off-white": "#efeadf", cream: "#efe3c8", gray: "#9a9da3",
    charcoal: "#45484e", "dark gray": "#5f6369", navy: "#27334f", blue: "#3f6fb5", "light blue": "#a9c6e4",
    brown: "#6f4a35", tan: "#c19a6b", khaki: "#c8b48a", olive: "#6c6f45", green: "#3f7350", red: "#b8383d",
    burgundy: "#6d2434", pink: "#e7b1bd", purple: "#6f5492", orange: "#d67a3c", yellow: "#e3c04f",
    multicolor: "#8f8a86"
  };
  const COLOR_WORDS = [
    ["off white", "off-white"], ["ivory", "cream"], ["beige", "khaki"], ["sand", "khaki"], ["camel", "tan"],
    ["cognac", "tan"], ["chocolate", "brown"], ["rust", "orange"], ["coral", "orange"], ["mustard", "yellow"],
    ["gold", "yellow"], ["maroon", "burgundy"], ["wine", "burgundy"], ["silver", "gray"], ["slate", "dark gray"],
    ["indigo", "navy"], ["teal", "green"], ["sage", "green"], ["forest", "green"], ["mint", "green"],
    ["lavender", "purple"], ["lilac", "purple"], ["denim", "blue"], ["cerulean", "blue"], ["cobalt", "blue"]
  ];

  function canonicalColor(name) {
    const token = String(name || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/grey/g, "gray");
    if (!token) return "";
    if (Object.hasOwn(COLOR_HEX, token)) return token;
    if (/^dark (blue|jean|denim)/.test(token)) return "navy";
    if (/^(pale|baby|sky) blue/.test(token)) return "light blue";
    const alias = COLOR_WORDS.find(([word]) => token.includes(word));
    if (alias) return alias[1];
    // Longest known color word inside a custom name, such as "heather navy".
    return Object.keys(COLOR_HEX).filter((known) => token.includes(known)).sort((a, b) => b.length - a.length)[0] || "";
  }

  function hexFor(name) {
    return COLOR_HEX[canonicalColor(name)] || "#b9b4ac";
  }

  const lchCache = new Map();
  function lch(name) {
    const key = canonicalColor(name);
    if (!key || key === "multicolor") return null;
    if (!lchCache.has(key)) lchCache.set(key, hexToOklch(COLOR_HEX[key]));
    return lchCache.get(key);
  }

  function hexToOklch(hex) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return {
      l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      c: Math.hypot(A, B),
      h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360
    };
  }

  function roles(item) {
    const saved = Array.isArray(item?.layerRoles) ? item.layerRoles : [];
    const upper = ["top", "layer"].includes(item?.category);
    const base = item?.category === "top" && (saved.includes("base") || !saved.length);
    const shell = upper && saved.includes("outer");
    const mid = upper && (saved.includes("mid") || (item.category === "layer" && !saved.length));
    return { base, shell, mid, layer: mid || shell };
  }

  // Physical stacking limits. These hold for the picker, swaps and coverage.
  function cannotStack(a, b) {
    const kinds = [a?.subtype, b?.subtype];
    const has = (kind) => kinds.includes(kind);
    if (has("sweater") && (has("hoodie") || has("flannel"))) return true;
    if (kinds.every((kind) => ["jacket", "coat"].includes(kind))) return true;
    return kinds[0] === kinds[1] && ["sweater", "hoodie", "overshirt", "flannel"].includes(kinds[0]);
  }

  // Relative space occupied and room underneath, not measurements or clo.
  // A jacket can take a tee + hoodie. An overshirt can take a tee + flannel,
  // but not a sweater. Never Pair can rule out a particular real-world fit.
  const BULK = new Map([["flannel", 2], ["overshirt", 2], ["sweater", 4], ["hoodie", 4], ["jacket", 4], ["coat", 6]]);
  const ROOM = new Map([["flannel", 1], ["overshirt", 3], ["sweater", 1], ["hoodie", 1], ["jacket", 5], ["coat", 6]]);
  const bulk = (item) => item ? BULK.get(item.subtype) ?? (item.category === "layer" ? 2 : 1) : 0;
  const room = (item) => ROOM.get(item.subtype) ?? (item.subtype === "other" ? 5 : 1);

  // Resolve a set once, independent of the order saved by swaps or imports.
  // Try thinner bases first, then the least bulky mid. Never let the order
  // of wardrobe entries decide which of two flexible pieces is on the skin.
  function stackOf(uppers) {
    if (uppers.length > 3 || new Set(uppers.map((item) => item.id)).size !== uppers.length) return null;
    for (let i = 0; i < uppers.length; i += 1) for (let j = 0; j < i; j += 1) {
      if (cannotStack(uppers[i], uppers[j])) return null;
    }
    const ordered = [...uppers].sort((a, b) => bulk(a) - bulk(b) || (a.id < b.id ? -1 : 1));
    for (const top of ordered) {
      if (!roles(top).base) continue;
      const rest = ordered.filter((item) => item !== top);
      if (!rest.length) return { top, mid: null, shell: null };
      if (rest.length === 1) {
        const [item] = rest;
        const role = roles(item);
        if (bulk(top) > room(item)) continue;
        if (role.mid && !(role.shell && ["jacket", "coat"].includes(item.subtype))) return { top, mid: item, shell: null };
        if (role.shell) return { top, mid: null, shell: item };
        continue;
      }
      for (const mid of rest) {
        const shell = rest.find((item) => item !== mid);
        if (roles(mid).mid && roles(shell).shell && bulk(top) <= room(mid)
          && bulk(top) + bulk(mid) <= room(shell)) return { top, mid, shell };
      }
    }
    return null;
  }

  return { CLO, UNDERWEAR_CLO, COLOR_HEX, cloOf, canonicalColor, hexFor, lch, hexToOklch, roles, cannotStack, stackOf };
});
