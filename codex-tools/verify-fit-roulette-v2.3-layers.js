// Independent examples of what fits, including the order after a reload or swap.
const assert = require("node:assert/strict");
const { maker, START } = require("./simulate-outfits.js");
const Garments = require("../garments.js");
const Stylist = require("../stylist.js");
const Smart = require("../smart-closet.js");
const Insights = require("../insights.js");
const Manual = require("../manual-slots.js");

const make = maker();
const tee = make("t-shirt", "white");
const knit = make("sweater", "cream");
const hoodie = make("hoodie", "gray");
const over = make("overshirt", "olive");
const flannel = make("flannel", "red");
const shell = make("jacket", "navy", { rainProtection: "protected" });
const coat = make("coat", "tan");
const fixed = [make("jeans", "black", { beltMode: "none" }), make("sneakers", "white"), make("casual socks", "white")];
const wardrobe = [tee, knit, hoodie, over, flannel, shell, coat, ...fixed];
const day = { coldC: -3, warmC: 22, wet: true, exposure: "outdoors" };
const request = { wardrobe, day, occasion: "casual", now: START };
const ids = (items) => items.map((item) => item.id);
const bySlot = (o) => [o.topId, o.midId, o.shellId].filter(Boolean);
function orders(items) {
  return items.length ? items.flatMap((item) => orders(items.filter((x) => x !== item)).map((rest) => [item, ...rest])) : [[]];
}
for (const stack of [[tee, hoodie, shell], [tee, knit, coat], [tee, flannel, over], [tee, over, shell], [knit, coat]]) {
  for (const order of orders(stack)) {
    const result = Stylist.evaluate(request, [...fixed, ...order]);
    assert.deepEqual(bySlot(result), ids(stack));
  }
}
for (const stack of [[knit, over], [knit, hoodie], [knit, flannel], [tee, hoodie, over],
  [tee, shell, coat], [tee, flannel, hoodie], [tee, over, over], [tee, knit, over, shell]]) {
  assert.equal(Stylist.evaluate(request, [...fixed, ...stack]), null);
}
assert.equal(Garments.stackOf([{ ...knit, warmth: "very_light" }, over]), null, "Warmth cannot make a sweater less bulky.");
assert.deepEqual(Manual.conflicts([knit, hoodie]), [], "An intentional log can differ from a recommendation.");
assert(Smart.canWearTogether(hoodie, shell));
assert(!Smart.canWearTogether(shell, coat));
const never = [{ itemIds: Smart.canonicalPair(shell.id, hoodie.id), type: "never" }];
assert.equal(Smart.semanticCompatibility([tee, hoodie, shell], "casual", { pairRelationships: never }).valid, false);
assert.equal(Smart.semanticCompatibility([knit, over], "casual", {}).valid, false);
const worn = Stylist.evaluate(request, [...fixed, tee, hoodie, shell]);
assert(!Stylist.alternatives(request, worn, shell.id).some((o) => o.replacementId === over.id));
assert(!Stylist.alternatives({ ...request, pairRelationships: never }, worn, tee.id).length);
assert(!Stylist.evaluate(request, [...fixed, { ...tee, status: "unavailable" }, shell]));
assert(!Stylist.evaluate(request, [...fixed, tee, { ...shell, occasions: ["work"] }]));
for (const lockedId of ["", ...ids(wardrobe)]) {
  const req = { ...request, lockedId, pairRelationships: never };
  const { outfits } = Stylist.pick(req);
  assert(outfits.length > 0);
  assert.equal(new Set(outfits.map((o) => o.signature)).size, outfits.length);
  for (const choice of outfits) {
    assert(!lockedId || ids(choice.items).includes(lockedId));
    assert(!(choice.items.includes(hoodie) && choice.items.includes(shell)));
    assert.deepEqual(bySlot(Stylist.evaluate(req, [...choice.items].reverse())), bySlot(choice));
  }
  if (lockedId === knit.id) {
    assert(outfits.some((o) => o.midId === knit.id));
    assert(outfits.some((o) => o.topId === knit.id));
  }
  if (lockedId === over.id) assert(outfits.some((o) => o.shellId === over.id && o.midId === flannel.id));
}
const stuck = { ...request, wardrobe: [knit, over, ...fixed] };
assert.equal(Stylist.pick({ ...stuck, lockedId: over.id }).outfits.length, 0);
assert.deepEqual(bySlot(Stylist.pick(stuck).outfits[0]), [knit.id], "Incompatible layers never block the base.");
const customMid = { ...flannel, subtype: "other", category: "top", layerRoles: ["mid", "outer"] };
const customOuter = { ...over, subtype: "other", layerRoles: ["mid", "outer"] };
const flexible = [tee, customMid, customOuter];
const ordered = Garments.stackOf(flexible);
assert(ordered.mid && ordered.shell);
for (const order of orders(flexible)) assert.deepEqual(Garments.stackOf(order), ordered);

// One cold outing, then a warm dry spell, then mild rain. Check both
// directions without assuming the coldest hour comes first.
const hours = [-3, -3, 22, 22, 16, 16].map((feelsC, i) => ({ hour: 8 + i, feelsC, wet: i >= 4 }));
const before = JSON.stringify(worn);
const plan = Stylist.layerPlan(worn, { ...day, hours });
assert.deepEqual(plan.map((p) => [p.hour, ids(p.wear), ids(p.carry)]), [
  [8, ids([hoodie, shell]), []], [10, [], ids([hoodie, shell])], [12, [shell.id], [hoodie.id]]
]);
assert.deepEqual(Stylist.layerPlan(worn, { ...day, hours: [...hours].reverse() }).map((p) => ids(p.wear)),
  [[shell.id], [], ids([hoodie, shell])]);
assert.equal(Stylist.layerPlan(worn, null)[0].hour, null);
assert.equal(Stylist.layerPlan(worn, day)[0].hour, null);
const banned = [{ itemIds: ids([tee, fixed[0], fixed[1]]) }];
assert(Stylist.layerPlan(worn, { ...day, hours }, 0, banned).every((step) => step.wear.length));
const drift = [14, 14.1, 13.9, 14.2].map((feelsC, hour) => ({ hour, feelsC, wet: false }));
assert.equal(Stylist.layerPlan(worn, { ...day, hours: drift }).length, 1);
assert.equal(JSON.stringify(worn), before);

const state = { wardrobe: [tee, hoodie, shell, ...fixed], history: [], pairRelationships: [], bannedCombos: [] };
const coverage = (options = {}) => Insights.analyzeCoverage(state, { occasion: { id: "casual", slots: [] },
  context: Insights.coverageContextPreset("cold"), ...options });
const saved = JSON.stringify(state);
assert.equal(coverage().validCount, 4, "Base, mid, shell, and both.");
assert.equal(coverage({ buildAroundId: hoodie.id }).validCount, 2);
assert.equal(coverage({ tupleLimit: 2 }).attemptedTuples, 2);
assert.equal(JSON.stringify(state), saved);
state.pairRelationships = never;
assert.equal(coverage().validCount, 3);
console.log("PASS ordered layers, constraints, timing, swaps, read-only coverage");
