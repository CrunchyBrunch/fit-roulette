(function (root, factory) {
  const garments = root?.FitRouletteGarments || (typeof require === "function" ? require("./garments.js") : null);
  const api = factory(garments);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FitRouletteArt = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Garments) {
  "use strict";

  // Draws clothes as SVG in their saved color, pattern and cut. Every garment
  // shares one coordinate system, so an outfit stacks the way it is worn.
  // Output is decorative; callers provide the text.

  const CENTER = 160;
  let serial = 0;

  function channels(hex) {
    return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  }
  function mix(hex, other, amount) {
    const a = channels(hex);
    const b = channels(other);
    return `#${a.map((value, at) => Math.round(value + (b[at] - value) * amount).toString(16).padStart(2, "0")).join("")}`;
  }
  function paletteFor(name) {
    const hex = Garments.hexFor(name);
    const light = Garments.hexToOklch(hex).l;
    return {
      fill: hex,
      deep: mix(hex, "#000000", light < 0.4 ? 0.35 : 0.2),
      lift: mix(hex, "#ffffff", light < 0.4 ? 0.14 : 0.3),
      turn: mix(hex, "#ffffff", light < 0.55 ? 0.07 : 0.16),
      line: light < 0.42 ? mix(hex, "#ffffff", 0.3) : mix(hex, "#1b1410", light > 0.85 ? 0.28 : 0.38),
      light
    };
  }

  // Build a left-right symmetric outline from its right half. The half starts
  // and ends on the center line.
  function symmetric(start, segments) {
    const flip = (x) => Math.round((2 * CENTER - x) * 10) / 10;
    let path = `M${start[0]} ${start[1]}`;
    const points = [start];
    segments.forEach((segment) => {
      path += segment.length === 2 ? `L${segment.join(" ")}` : `C${segment.join(" ")}`;
      points.push(segment.slice(-2));
    });
    for (let at = segments.length - 1; at >= 0; at -= 1) {
      const segment = segments[at];
      const [x, y] = points[at];
      path += segment.length === 2 ? `L${flip(x)} ${y}` : `C${flip(segment[2])} ${segment[3]} ${flip(segment[0])} ${segment[1]} ${flip(x)} ${y}`;
    }
    return `${path}Z`;
  }
  function mirror(markup) {
    return `${markup}<g transform="matrix(-1 0 0 1 ${2 * CENTER} 0)">${markup}</g>`;
  }
  function line(path, tone, options = {}) {
    return `<path d="${path}" fill="none" stroke="${tone}" stroke-width="${options.width || 1.4}" stroke-linecap="round" stroke-linejoin="round"${options.opacity ? ` opacity="${options.opacity}"` : ""}${options.dash ? ` stroke-dasharray="${options.dash}"` : ""}/>`;
  }

  function patternFill(item, id, color) {
    const second = paletteFor(item.secondaryColor || (color.light > 0.6 ? "navy" : "off-white"));
    if (item.pattern === "striped") {
      return `<pattern id="${id}" width="40" height="17" patternUnits="userSpaceOnUse"><rect y="3" width="40" height="5.5" fill="${second.fill}"/></pattern>`;
    }
    if (item.pattern === "plaid") {
      return `<pattern id="${id}" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="translate(7 4)"><rect x="4" width="12" height="34" fill="${second.fill}" opacity=".42"/><rect y="4" width="34" height="12" fill="${second.fill}" opacity=".42"/><rect x="24" width="2" height="34" fill="${color.lift}" opacity=".75"/><rect y="24" width="34" height="2" fill="${color.lift}" opacity=".75"/></pattern>`;
    }
    if (item.pattern === "multicolored" || item.pattern === "other") {
      return `<pattern id="${id}" width="320" height="640" patternUnits="userSpaceOnUse"><rect y="128" width="320" height="512" fill="${second.fill}" opacity="${item.pattern === "other" ? 0.35 : 1}"/></pattern>`;
    }
    return "";
  }

  // One painted shape: color, pattern, then soft light from the upper left.
  function cloth(path, paint, options = {}) {
    return `<path d="${path}" fill="${options.fill || paint.color.fill}"/>${paint.pattern && !options.plain ? `<path d="${path}" fill="url(#${paint.pattern})"/>` : ""}`
      + `<path d="${path}" fill="url(#${paint.light})"/><path d="${path}" fill="none" stroke="${paint.color.line}" stroke-opacity=".42" stroke-width="1.2" stroke-linejoin="round"/>`;
  }

  const FOLD = { opacity: 0.34, width: 1.3 };

  const TEE = symmetric([160, 63], [[174, 63, 184, 55, 186, 41], [198, 45, 212, 50, 223, 57], [238, 67, 248, 92, 254, 124], [241, 131, 232, 134, 222, 135], [220, 122, 217, 112, 215, 103], [214, 150, 215, 200, 217, 251], [200, 256, 180, 257, 160, 257]]);
  const LONG = symmetric([160, 61], [[174, 61, 183, 54, 185, 41], [199, 45, 213, 49, 225, 57], [241, 68, 249, 110, 256, 160], [260, 196, 263, 222, 264, 247], [257, 251, 247, 252, 239, 250], [236, 214, 229, 164, 216, 112], [214, 156, 215, 204, 217, 253], [200, 258, 180, 259, 160, 259]]);
  const SHIRT = symmetric([160, 60], [[172, 60, 181, 54, 184, 42], [198, 45, 213, 49, 224, 57], [239, 68, 247, 110, 253, 160], [257, 196, 260, 222, 261, 246], [254, 250, 245, 251, 238, 249], [235, 214, 228, 164, 215, 112], [213, 156, 214, 198, 215, 238], [209, 252, 190, 264, 160, 264]]);
  const TANK = symmetric([160, 88], [[174, 88, 183, 74, 184, 44], [195, 43], [197, 78, 203, 96, 216, 108], [214, 150, 215, 200, 216, 251], [200, 256, 180, 257, 160, 257]]);
  const NECK_BACK = "M134.500 41C142 49 178 49 185.500 41C184 54 174 62 160 62C146 62 136 54 134.500 41Z";

  const tops = {
    "t-shirt": (p) => tee(p),
    "athletic top": (p) => tee(p) + mirror(line("M214 118C209 160 209 206 212 250", p.color.line, { opacity: 0.5 }) + line("M188 46C196 62 206 84 215 103", p.color.line, { opacity: 0.5 })),
    polo: (p) => neck(p) + cloth(TEE, p) + sleeveSeam(p) + mirror(line("M223 129C233 128 243 125 252.500 118", p.color.line, { opacity: 0.55 })) + folds(p)
      + line("M160 62V104", p.color.line, { opacity: 0.6 }) + line("M167 66V105H153V66", p.color.line, { opacity: 0.45 }) + dots([[160, 76], [160, 92]], p) + collar(p, 0.92),
    "button-down": (p, o) => {
      const short = o.item.sleeveLength === "short";
      return neck(p) + cloth(short ? TEE : SHIRT, p) + sleeveSeam(p) + folds(p) + (short ? "" : cuffs(p))
        + line("M160 62V262", p.color.line, { opacity: 0.55 }) + line("M166.500 66V262", p.color.line, { opacity: 0.28 }) + dots([82, 108, 134, 160, 186, 212, 238].map((y) => [160, y]), p)
        + line("M184 100H204V120C204 126 184 126 184 120Z", p.color.line, { opacity: 0.4 }) + collar(p, 1);
    },
    sweater: (p) => neck(p) + cloth(LONG, p) + knit(p, LONG) + sleeveSeam(p) + folds(p) + ribs(p) + neckband(p, 7),
    tank: (p) => `<path d="M136 43C144 60 176 60 184 43L183 60C176 76 144 76 137 60Z" fill="${p.color.deep}"/>` + cloth(TANK, p) + folds(p) + line("M136.500 46C137 76 146 88 160 88C174 88 183 76 183.500 46", p.color.line, { opacity: 0.6, width: 2 }),
    other: (p, o) => (o.item.sleeveLength === "long" ? neck(p) + cloth(LONG, p) + sleeveSeam(p) + folds(p) + neckband(p, 5) : tee(p))
  };

  function tee(p) {
    return neck(p) + cloth(TEE, p) + sleeveSeam(p) + folds(p) + mirror(line("M223.500 130C234 128.500 244 125 252.500 118.500", p.color.line, { opacity: 0.4, dash: "2.5 2.5" })) + line("M104.500 246.500C125 251.500 195 251.500 215.500 246.500", p.color.line, { opacity: 0.4, dash: "2.5 2.5" }) + neckband(p, 5) + graphic(p);
  }
  function neck(p) { return `<path d="${NECK_BACK}" fill="${p.color.deep}"/>`; }
  function neckband(p, width) {
    const path = "M135 41.500C136.500 54 146 61.500 160 61.500C174 61.500 183.500 54 185 41.500";
    return line(path, p.color.line, { width: width + 1.4, opacity: 0.4 }) + line(path, p.color.lift, { width });
  }
  function sleeveSeam(p) { return mirror(line("M222 57C213 72 211 90 215 108", p.color.line, { opacity: 0.42 })); }
  function folds(p) {
    return mirror(line("M212 124C202 134 194 138 186 140", p.color.line, FOLD) + line("M214 168C206 176 200 180 192 182", p.color.line, { opacity: 0.22 }) + line("M236 96C232 106 230 114 229 124", p.color.line, { opacity: 0.22 }));
  }
  function cuffs(p) { return mirror(line("M236.500 232C245 234 254 233 260.500 230", p.color.line, { opacity: 0.5 })) ; }
  function ribs(p) {
    const ticks = Array.from({ length: 19 }, (_, at) => `M${106 + at * 6} 243V255`).join("");
    return line("M103.500 242C125 247 195 247 216.500 242", p.color.line, { opacity: 0.5 }) + line(ticks, p.color.line, { opacity: 0.26, width: 1 })
      + mirror(line("M237 236C246 238 256 237 263 234", p.color.line, { opacity: 0.5 }) + line("M243 239V250M249 239.500V251M255 238.500V250", p.color.line, { opacity: 0.26, width: 1 }));
  }
  function knit(p, path) { return `<path d="${path}" fill="url(#${p.knit})" opacity=".5"/>`; }
  function dots(points, p) { return points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.100" fill="${p.color.lift}" stroke="${p.color.line}" stroke-width=".8" stroke-opacity=".7"/>`).join(""); }
  function collar(p, scale) {
    const half = `M184.500 40C178 49 168 57 160.500 62L${160 + 22 * scale} ${62 + 24 * scale}C${160 + 28 * scale} ${60 + 12 * scale} 192 54 190 43Z`;
    return mirror(cloth(half, p, { plain: true, fill: p.color.turn }));
  }
  function graphic(p) {
    if (p.item.pattern !== "graphic") return "";
    const second = paletteFor(p.item.secondaryColor || (p.color.light > 0.6 ? "navy" : "off-white"));
    return `<g opacity=".92"><circle cx="160" cy="124" r="23" fill="${second.fill}"/><path d="M137 124a23 23 0 0 0 46 0Z" fill="${mix(second.fill, p.color.fill, 0.45)}"/><rect x="139" y="154" width="42" height="4" rx="2" fill="${second.fill}"/></g>`;
  }

  // Open fronts. "Layered" leaves the middle clear so inner pieces show.
  const HOODIE = symmetric([160, 66], [[174, 66, 187, 58, 189, 44], [203, 48, 217, 52, 228, 60], [245, 72, 253, 112, 260, 162], [264, 198, 267, 224, 268, 249], [261, 254, 250, 255, 241, 253], [238, 216, 231, 166, 219, 116], [217, 158, 218, 206, 220, 256], [202, 262, 182, 263, 160, 263]]);
  function openPanel(hem, gap, flare = 0) {
    return `M186 42C200 46 216 50 229 58C247 70 256 112 263 164C267 200 270 226 271 252C264 257 252 258 243 256C240 218 233 168 221 118C220 160 ${220 + flare * 0.5} ${hem - 60} ${221 + flare} ${hem}C206 ${hem + 5} ${170 + gap} ${hem + 6} ${160 + gap} ${hem + 5}C${158 + gap} ${hem - 60} ${162 + gap * 0.7} 130 ${166 + gap * 0.3} 70Z`;
  }
  function lining(hem, p) {
    return `<path d="M136 42C146 50 174 50 184 42L200 60V${hem}H120V60Z" fill="${mix(p.color.deep, "#000000", 0.18)}"/>`;
  }
  const layers = {
    hoodie: (p) => `<path d="M128 50C126 22 142 12 160 12C178 12 194 22 192 50C186 66 174 74 160 74C146 74 134 66 128 50Z" fill="${p.color.fill}"/><path d="M128 50C126 22 142 12 160 12C178 12 194 22 192 50C186 66 174 74 160 74C146 74 134 66 128 50Z" fill="url(#${p.light})" stroke="${p.color.line}" stroke-opacity=".42" stroke-width="1.200"/><path d="M138 50C136 30 146 22 160 22C174 22 184 30 182 50C178 61 170 67 160 67C150 67 142 61 138 50Z" fill="${mix(p.color.deep, "#000000", 0.2)}"/>`
      + cloth(HOODIE, p) + mirror(line("M227 60C217 76 214 94 218 112", p.color.line, { opacity: 0.42 })) + folds(p) + ribs(p)
      + cloth("M160 190H188C194 190 197 194 199 200L207 236H160H113L121 200C123 194 126 190 132 190Z", p, { plain: true }) + mirror(line("M150 66C149 84 150 96 148 112", p.color.lift, { width: 2.6 }) + `<circle cx="148" cy="114" r="2.200" fill="${p.color.line}"/>`) + graphic(p),
    jacket: (p, o) => (o.layered ? "" : lining(258, p)) + mirror(cloth(openPanel(258, 17), p) + sleeveSeamOuter(p) + line("M177 72C176 130 176 200 177 260", p.color.lift, { width: 2.4 }) + line("M194 196L210 178", p.color.line, { opacity: 0.6, width: 1.8 }) + line("M176 248C192 250 208 249 221 246", p.color.line, { opacity: 0.45 }) + line("M243 244C252 246 262 245 270 242", p.color.line, { opacity: 0.45 })
      + cloth("M187 40C183 52 176 62 170 72L186 80C196 68 200 56 200 45Z", p, { plain: true, fill: p.color.turn })),
    overshirt: (p, o) => (o.layered ? "" : lining(262, p)) + mirror(cloth(openPanel(262, o.covered ? 3 : 15), p) + sleeveSeamOuter(p) + (o.covered ? "" : line("M180 76C179 130 179 206 181 264", p.color.line, { opacity: 0.4 })) + [100, 132, 164, 196, 228].map((y) => `<circle cx="${o.covered ? 168 : 174}" cy="${y}" r="2" fill="${p.color.lift}" stroke="${p.color.line}" stroke-width=".7"/>`).join("")
      + cloth("M187 104H212V130C212 136 187 136 187 130Z", p) + line("M187 112H212", p.color.line, { opacity: 0.5 }) + cloth("M187 40C182 50 174 58 168 64L184 86C194 72 198 58 198 45Z", p, { plain: true, fill: p.color.turn })),
    coat: (p, o) => (o.layered ? "" : lining(340, p)) + mirror(cloth(openPanel(342, 12, 10), p) + sleeveSeamOuter(p) + line("M196 222L214 218V226L197 230Z", p.color.line, { opacity: 0.55 }) + [176, 214, 252].map((y) => `<circle cx="183" cy="${y}" r="2.800" fill="${p.color.deep}" stroke="${p.color.line}" stroke-width=".8" stroke-opacity=".7"/>`).join("")
      + line("M226 270C224 290 224 316 228 338", p.color.line, { opacity: 0.2 }) + cloth("M188 40C182 58 174 108 171 158L196 112L189 100L208 96C206 76 203 58 201 46Z", p, { plain: true, fill: p.color.turn })),
    other: (p, o) => layers.jacket(p, o)
  };
  layers.flannel = layers.overshirt;
  function sleeveSeamOuter(p) { return line("M228 58C218 74 215 96 220 116", p.color.line, { opacity: 0.42 }) + line("M250 130C246 142 244 150 244 160", p.color.line, { opacity: 0.22 }); }

  const LEG = (hemOuter, hemInner, hemY) => symmetric([160, 236], [[207, 236], [214, 300, 213, 400, hemOuter, hemY], [hemInner, hemY + 2], [hemInner - 1, 430, 168, 366, 160, 322]]);
  const SHORTS = (length, flare) => symmetric([160, 236], [[207, 236], [212, 280, 214, 320, 214 + flare, length], [168, length + 4], [167, 346, 164, 332, 160, 322]]);
  function waist(p) { return line("M112.500 250C130 253 190 253 207.500 250", p.color.line, { opacity: 0.5 }) + line("M160 251V292C160 300 168 296 168 290V252", p.color.line, { opacity: 0.4 }) + `<circle cx="160" cy="243.500" r="2.400" fill="${p.color.lift}" stroke="${p.color.line}" stroke-width=".8"/>`; }
  function slash(p) { return mirror(line("M196 252C200 264 205 272 211 278", p.color.line, { opacity: 0.5 })); }
  const bottoms = {
    jeans: (p) => cloth(LEG(206, 172, 506), p) + waist(p) + mirror(line("M186 252C188 270 198 276 211 276", mix(p.color.fill, "#d9a066", 0.55), { width: 1.5, opacity: 0.9 }) + line("M209 290C209 360 206 430 202.500 504", p.color.line, { opacity: 0.35 }) + line("M172.500 499H206", mix(p.color.fill, "#d9a066", 0.5), { opacity: 0.8 }) + line("M186 344C192 348 198 348 204 345M185 356C191 359 197 359 203 357", p.color.line, { opacity: 0.25 }) + `<path d="M183 310C196 330 197 420 189 480C182 420 179 350 183 310Z" fill="#fff" opacity="${p.color.light < 0.35 ? 0.05 : 0.13}"/>`),
    "dress pants": (p) => cloth(LEG(203, 174, 508), p) + waist(p) + slash(p) + mirror(line("M186 256C189 340 190 430 188.500 507", p.color.line, { opacity: 0.45, width: 1.2 })),
    chinos: (p) => cloth(LEG(205, 173, 506), p) + waist(p) + slash(p) + mirror(line("M173 498H205", p.color.line, { opacity: 0.4 }) + line("M184 346C191 350 198 350 204 347", p.color.line, { opacity: 0.22 })),
    cargos: (p) => cloth(LEG(210, 170, 506), p) + waist(p) + slash(p) + mirror(cloth("M192 350L214 347L213 396L192 398Z", p) + line("M191.500 362L214 359", p.color.line, { opacity: 0.6 }) + line("M170 497H210", p.color.line, { opacity: 0.4 })),
    "casual shorts": (p) => cloth(SHORTS(374, 2), p) + waist(p) + slash(p) + mirror(line("M168 369L215 365", p.color.line, { opacity: 0.45 })),
    "athletic shorts": (p) => cloth(SHORTS(362, 8), p) + elastic(p) + mirror(line("M208 252C213 290 217 326 219 360", p.color.lift, { width: 4, opacity: 0.8 })),
    "drawstring bottoms": (p) => cloth(LEG(203, 174, 500), p) + elastic(p) + slash(p) + ankleRib(p),
    "athletic pants": (p) => cloth(LEG(203, 174, 504), p) + elastic(p) + mirror(line("M207 252C212 330 210 420 200 502", p.color.lift, { width: 3.6, opacity: 0.85 })),
    other: (p) => cloth(LEG(205, 173, 506), p) + waist(p) + slash(p)
  };
  function elastic(p) {
    return line(Array.from({ length: 16 }, (_, at) => `M${115 + at * 6} 238V249`).join(""), p.color.line, { opacity: 0.3, width: 1 }) + line("M112.500 251C130 254 190 254 207.500 251", p.color.line, { opacity: 0.5 }) + mirror(line("M156 250C153 264 154 272 151 282", p.color.lift, { width: 2.2 }));
  }
  function ankleRib(p) { return mirror(line("M174 488H204", p.color.line, { opacity: 0.5 }) + line("M179 490V501M185 490V501M191 490V501M197 490V501", p.color.line, { opacity: 0.28, width: 1 })); }

  // Shoes are drawn side-on, as a pair, in their own 0-150 by 0-72 box.
  const RUBBER = "#f3f1ec";
  const shoes = {
    sneakers: (p) => sole("M4 50C5 46 10 46 14 47L136 49C143 49 146 53 145 58C144 64 139 66 132 66H18C8 66 3 58 4 50Z", RUBBER)
      + cloth("M8 49C6 40 11 34 22 32C40 29 52 21 63 10C67 5 74 5 78 9L86 15C97 21 112 17 123 10C129 7 134 11 135 19C137 31 139 41 138 50Z", p) + second(p, "M118 12C124 8 133 8 135 19C137 31 139 41 138 50H114C116 36 117 24 118 12Z")
      + line("M40 47C42 39 37 33 27 31", p.color.line, { opacity: 0.5 }) + line("M54 22L66 30M60 16L73 25M48 27L59 34", "#ffffff", { width: 2.6, opacity: 0.9 }) + line("M4 56H145", "#1b1410", { opacity: 0.18 }),
    "athletic/running shoes": (p) => sole("M4 46C10 43 20 47 34 49L120 44C132 42 144 40 148 45C150 54 146 62 136 64C112 68 48 68 22 67C8 66 2 56 4 46Z", RUBBER)
      + cloth("M6 47C5 38 12 32 25 29C42 25 54 17 64 8C69 4 75 6 79 10C90 18 108 18 122 8C130 4 137 8 138 18C139 28 142 36 145 42C118 50 60 54 34 50C22 48 12 46 6 47Z", p) + line("M62 46C78 38 92 30 108 18M74 46C90 38 104 30 118 18", p.color.lift, { width: 3 })
      + line("M50 22L62 31M56 16L69 25", "#ffffff", { width: 2.4, opacity: 0.9 }) + line("M8 58C50 62 110 62 146 54", "#1b1410", { opacity: 0.2 }),
    "dress shoes": (p) => sole("M4 54C20 58 70 59 96 58L100 64H140V52L4 50Z", "#2a211c") + cloth("M5 53C3 44 12 38 28 36C44 34 56 27 66 18C71 13 78 14 82 18C94 26 112 24 124 16C130 13 135 17 136 24L140 54C96 58 40 58 5 53Z", p)
      + line("M38 35C44 41 46 48 45 56", p.color.line, { opacity: 0.6 }) + line("M60 23L72 31M66 19L78 27", p.color.line, { width: 2, opacity: 0.8 }) + `<path d="M12 46C18 41 26 40 32 40" stroke="#fff" stroke-width="3" opacity=".28" fill="none" stroke-linecap="round"/>`,
    boots: (p) => sole("M4 52C24 56 80 57 100 57V62H142V50L4 48Z", "#2f2721") + cloth("M5 51C3 41 12 35 28 33C44 31 56 24 64 12C67 2 66 -14 66 -30C86 -35 112 -35 134 -30C133 -6 136 24 141 52C96 56 40 56 5 51Z", p)
      + line("M66 -24C88 -29 112 -29 134 -24", p.color.line, { opacity: 0.5 }) + line("M65 -12L86 -8M66 -1L86 4M63 10L82 16M56 20L74 28", p.color.lift, { width: 2.6 }) + line("M36 33C42 38 44 46 43 54", p.color.line, { opacity: 0.5 }) + `<path d="M113 -31C112 -43 123 -43 122 -32" stroke="${p.color.line}" stroke-width="2.400" fill="none"/>`,
    sandals: (p) => sole("M4 56C20 50 60 54 100 50C124 48 144 50 146 56C146 64 136 66 120 66H22C10 66 3 62 4 56Z", mix(p.color.deep, "#caa77d", 0.4)) + cloth("M26 54C34 34 50 28 62 28L74 52C58 52 42 53 26 54Z", p) + cloth("M92 51C96 30 112 18 126 18L134 50C120 48 106 49 92 51Z", p),
    other: (p) => shoes.sneakers(p)
  };
  function sole(path, fill) { return `<path d="${path}" fill="${fill}"/><path d="${path}" fill="none" stroke="#1b1410" stroke-opacity=".25" stroke-width="1.100"/>`; }
  function second(p, path) {
    if (p.item.pattern === "solid" || !p.item.secondaryColor) return "";
    return `<path d="${path}" fill="${Garments.hexFor(p.item.secondaryColor)}"/>`;
  }
  function shoePair(p, kind) {
    const draw = (shoes[kind] || shoes.other)(p);
    return `<g transform="translate(46 -9)">${draw}<rect x="-4" y="-50" width="160" height="126" fill="#000" opacity="0"/></g><g>${draw}</g>`;
  }

  const small = {
    belt: (p) => cloth("M34 150C34 118 92 100 160 100C228 100 286 118 286 150C286 182 228 200 160 200C150 200 140 199.500 130 199V179C140 179.500 150 180 160 180C220 180 264 166 264 150C264 134 220 120 160 120C100 120 56 134 56 150C56 160 74 169 102 174.500V195C62 188 34 172 34 150Z", p)
      + `<rect x="92" y="166" width="46" height="42" rx="8" fill="none" stroke="#b9b6ae" stroke-width="7"/><path d="M96 187H132" stroke="#d8d5cd" stroke-width="5" stroke-linecap="round"/>`,
    socks: (p) => {
      const tall = p.item.subtype !== "no-show socks";
      const y = tall ? 60 : 128;
      const sock = `M110 ${y}H162V166C162 180 154 188 142 196L104 222C88 232 68 218 74 200C77 190 88 186 96 178C106 168 110 160 110 148Z`;
      return `<g transform="translate(52 -6)">${cloth(sock, p)}</g>${cloth(sock, p)}${line(`M110 ${y + 18}H162`, p.color.line, { opacity: 0.5 })}${line(Array.from({ length: 8 }, (_, at) => `M${114 + at * 6} ${y + 2}V${y + 16}`).join(""), p.color.line, { opacity: 0.3, width: 1 })}${line("M76 198C84 202 92 210 94 224", p.color.line, { opacity: 0.45 })}`;
    },
    hat: (p) => cloth("M84 170C80 96 112 62 160 62C208 62 240 96 236 170Z", p) + cloth("M76 166C76 158 82 154 90 154H230C238 154 244 158 244 166V186C244 194 238 198 230 198H90C82 198 76 194 76 186Z", p, { fill: p.color.lift }) + line(Array.from({ length: 13 }, (_, at) => `M${88 + at * 12} 160V192`).join(""), p.color.line, { opacity: 0.35 }) + `<circle cx="160" cy="54" r="15" fill="${p.color.lift}"/>`,
    scarf: (p) => cloth("M96 96C96 66 224 66 224 96C224 122 206 130 186 134L196 246H150L158 138C120 136 96 124 96 96Z", p) + cloth("M120 92C128 78 192 78 200 92C192 104 128 104 120 92Z", p, { fill: p.color.deep }) + line("M154 232H194M158 246V258M166 246V258M174 246V258M182 246V258M190 246V258", p.color.line, { opacity: 0.6 }),
    watch: (p) => cloth("M134 40H186L182 108H138ZM138 192H182L186 260H134Z", p) + `<circle cx="160" cy="150" r="48" fill="#d9d7d1"/><circle cx="160" cy="150" r="40" fill="${p.color.light > 0.6 ? "#20242c" : "#f7f5f0"}"/><path d="M160 124V150L178 160" stroke="${p.color.light > 0.6 ? "#f7f5f0" : "#20242c"}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="208" y="143" width="9" height="14" rx="3" fill="#bdbab2"/>`,
    bag: (p) => line("M120 110C120 56 200 56 200 110", p.color.line, { width: 7 }) + cloth("M82 108H238L250 236C250 246 244 250 236 250H84C76 250 70 246 70 236Z", p) + line("M78 146H242", p.color.line, { opacity: 0.45 }),
    jewelry: () => `<path d="M100 70C100 150 130 182 160 182C190 182 220 150 220 70" fill="none" stroke="#c9a45c" stroke-width="5" stroke-dasharray="1 8" stroke-linecap="round"/><circle cx="160" cy="200" r="17" fill="#d8b66f" stroke="#a9853f" stroke-width="2"/>`,
    other: (p) => `<circle cx="160" cy="150" r="62" fill="${p.color.fill}"/><circle cx="160" cy="150" r="62" fill="url(#${p.light})"/><circle cx="160" cy="150" r="26" fill="none" stroke="${p.color.line}" stroke-opacity=".6" stroke-width="3"/>`
  };

  function paintFor(item) {
    serial += 1;
    const id = `fra${serial}`;
    const reach = { bottom: [90, 220, 240, 520], shoes: [-10, -30, 210, 80] }[item.category] || [70, 20, 250, 290];
    const color = paletteFor(item.primaryColor);
    const defs = `<linearGradient id="${id}l" gradientUnits="userSpaceOnUse" x1="${reach[0]}" y1="${reach[1]}" x2="${reach[2]}" y2="${reach[3]}"><stop offset="0" stop-color="#fff" stop-opacity="${color.light < 0.35 ? 0.17 : 0.3}"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${color.light > 0.85 ? 0.1 : 0.2}"/></linearGradient>`
      + (item.subtype === "sweater" ? `<pattern id="${id}k" width="6" height="7" patternUnits="userSpaceOnUse"><path d="M0 1L3 5L6 1" fill="none" stroke="${color.line}" stroke-width=".9" stroke-opacity=".35"/></pattern>` : "")
      + (item.pattern && item.pattern !== "solid" ? patternFill(item, `${id}p`, color) : "");
    return { item, color, defs, light: `${id}l`, knit: `${id}k`, pattern: defs.includes(`id="${id}p"`) ? `${id}p` : "" };
  }

  function drawing(item, options = {}) {
    const paint = paintFor(item);
    const set = { top: tops, layer: layers, bottom: bottoms }[item.category];
    if (item.category === "shoes") return { paint, markup: shoePair(paint, item.subtype) };
    if (item.category === "belt" || item.category === "socks") return { paint, markup: small[item.category](paint) };
    if (item.category === "accessory") return { paint, markup: (small[item.subtype] || small.other)(paint) };
    const draw = (set || tops)[item.subtype] || (set || tops).other;
    return { paint, markup: draw(paint, { ...options, item }) };
  }

  const FRAMES = {
    top: "34 20 252 252", layer: "28 0 264 280", bottom: "66 222 188 300", shoes: "-8 -18 212 98", belt: "14 80 292 148", socks: "46 42 190 196", accessory: "50 34 220 236"
  };
  function frameFor(item) {
    if (item.subtype === "coat") return "14 26 292 330";
    if (item.category === "bottom" && item.bottomLength === "short") return "84 224 152 160";
    if (item.subtype === "boots") return "-12 -58 220 136";
    return FRAMES[item.category] || "34 20 252 252";
  }

  // One garment on its own, for tiles and lists.
  function piece(item = {}) {
    const { paint, markup } = drawing(item);
    return `<svg class="garment-art" viewBox="${frameFor(item)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs>${paint.defs}</defs>${markup}</svg>`;
  }

  // A whole outfit, dressed from the skin out. slots: top, mid, shell, bottom,
  // shoes, belt, accessory.
  function figure(slots) {
    const defs = [];
    serial += 1;
    const tuck = `fra${serial}t`;
    const inner = `fra${serial}i`;
    const collared = ["button-down", "polo"].includes(slots.top?.subtype);
    const tucked = Boolean(slots.belt && slots.top && !slots.mid && collared);
    const short = slots.bottom?.bottomLength === "short";
    const boots = slots.shoes?.subtype === "boots";
    const floor = short ? (boots ? 430 : 404) : (boots ? 541 : 528);
    const part = (item, kind, options = {}) => {
      if (!item) return "";
      const { paint, markup } = drawing(item, options);
      defs.push(paint.defs);
      // A collar stays visible over a sweater, as it does in life.
      const overlay = options.showCollar ? `<g class="figure-piece figure-collar">${collar(paint, 0.92)}</g>` : "";
      const held = options.clip ? `<g clip-path="url(#${options.clip})">${markup}</g>` : (options.move ? `<g transform="${options.move}">${markup}</g>` : markup);
      return { body: `<g class="figure-piece figure-${kind}" data-figure-id="${escapeId(item.id)}">${held}</g>`, overlay };
    };
    const covered = Boolean(slots.mid || slots.shell);
    const top = part(slots.top, "top", { clip: tucked ? (covered ? `${inner}t` : tuck) : (covered ? inner : ""), showCollar: collared && slots.mid?.subtype === "sweater" });
    // Under a jacket, an open shirt is worn closer so it still shows.
    const mid = part(slots.mid, "mid", { layered: true, covered: Boolean(slots.shell), clip: slots.shell ? `${inner}m` : "" });
    const shell = part(slots.shell, "shell", { layered: true });
    const bottom = part(slots.bottom, "bottom");
    const shoes = part(slots.shoes, "shoes", { move: `translate(72 ${floor}) scale(.92)` });
    const scarf = slots.accessory?.subtype === "scarf" ? part(slots.accessory, "accessory", { move: "translate(64 2) scale(.6)" }) : null;
    const belt = tucked ? beltBand(slots.belt) : "";
    const order = [boots ? shoes.body : "", tucked ? top.body : "", bottom.body, belt, tucked ? "" : top.body, mid.body, top.overlay, shell.body, scarf?.body, boots ? "" : shoes.body];
    return `<svg class="outfit-figure" viewBox="34 0 252 ${short ? 480 : 602}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs>${defs.join("")}<clipPath id="${tuck}"><path d="M0 0H320V300H217V241H103V300H0Z"/></clipPath><clipPath id="${inner}"><rect x="103" width="114" height="249"/></clipPath><clipPath id="${inner}t"><rect x="103" width="114" height="241"/></clipPath><clipPath id="${inner}m"><rect x="101" width="118" height="${slots.shell?.subtype === "coat" ? 266 : 256}"/></clipPath></defs>${order.filter(Boolean).join("")}</svg>`;
  }

  function beltBand(item) {
    const color = paletteFor(item.primaryColor);
    return `<g class="figure-piece figure-belt" data-figure-id="${escapeId(item.id)}"><path d="M112.500 238C130 241 190 241 207.500 238V249C190 252.500 130 252.500 112.500 249Z" fill="${color.fill}" stroke="${color.line}" stroke-opacity=".5"/><rect x="150" y="237.500" width="20" height="15" rx="3" fill="none" stroke="#cfccc3" stroke-width="2.800"/><path d="M160 245H168" stroke="#cfccc3" stroke-width="2"/></g>`;
  }

  function escapeId(value) {
    return String(value ?? "").replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);
  }

  return { piece, figure, mix, paletteFor };
});
