# Generation scoring cache

v1.6.5 keeps candidate construction synchronous. `buildCandidatePool` owns three transient maps for deterministic scores, semantic compatibility and recency ages. A `finally` restores the previous scope, including on failure. Nothing is persisted or retained in a reroll session.

The input snapshot is the synchronous operation's read-only view of normalized wardrobe, settings, relationships and history. No event handler can mutate those inputs while it is on the stack. This assumption must be revisited before introducing an `await`, worker or callback into candidate construction. Do not extend these caches across asynchronous work.

Keys preserve ordered item IDs (not an unordered combination), occasion and Build Around override. Score keys also include the complete effective context. A changed local day clears score/age entries. Other source inputs are constant within the synchronous scope; a new scope always starts empty after any edit/import/status/history/rule change. Semantic result consumers only read the cached result.

The retained calculation preserves arithmetic order. Only its deterministic result is reused. Every valid randomized invocation consumes the original `Math.random() * 16` draw in the original position, including comparator calls. Invalid semantic combinations return before consuming randomness. Attempt caps, candidate/iteration order, ties, constraints and selection remain unchanged. Direct scoring outside construction follows the original calculation.

## Verification

`node codex-tools/verify-fit-roulette-v1.6.5-parity.js` compares the exact v1.6.4 baseline `9664351a12db301c27e59ba689acc87a658ac97e` with current code. It compares score traces, RNG traces, full candidate signatures/scores and selections for three seeds and three contexts across ordinary, pair-rule, banned, Build Around and missing-slot fixtures. It also checks synthetic primary/recovery bytes, cache disposal, local-day rollover and changed source data between generations. Historical source assertions still check exact arithmetic and compatibility rules after renaming the cache seams. They are not substitutes for differential execution.

## Measured performance

Windows x64 / Ryzen AI9 HX370; Chromium153.0.8010.12 and WebKit26.6; viewport359x800; three Generate/Reroll pairs per cell. Synthetic66-item closet:24 tops,12 bottoms,6 sneakers,6 socks,6 belts,12 layers;2400 manual logs. Neutral weather or manual0°C outdoors. Fixed random seed42. Baseline timings come from the preceding exact-revision investigation; candidate measurements ran without concurrent verification. Timing includes button dispatch, generation and two animation frames, not physical touch/compositor latency.

| Browser / CPU / context | Baseline median ms | Cache median ms | Cache range ms | Improvement | Largest heartbeat gap ms |
|---|---:|---:|---|---:|---:|
| Chromium / native / neutral |2043|692|630–781|66%|772|
| Chromium / native / cold |6935|1635|1628–1783|76%|1781|
| Chromium /4x/ neutral |22441|4438|3721–4838|80%|4831|
| Chromium /4x/ cold |58107|10999|8793–11475|81%|11461|
| WebKit / native / neutral |1733|822|747–1027|53%|1007|
| WebKit / native / cold |6051|2024|1760–2609|67%|2593|

These small samples establish the requested improvement budget on these fixtures, not universal performance promises. CPU throttling is a stress test, not an iPhone simulation. Fine-grained instrumentation and an earlier concurrently tested prototype are excluded from these latency claims.

Cached-Reroll acceptance remains **inconclusive**. Two isolated Chromium4x controls each measured20 cached rerolls per revision. Baseline-first: baseline median74ms (50–132), candidate76ms (53–338). Reversed order: candidate121ms (81–223), baseline75ms (55–113). Neither reused roll rebuilt the candidate pool. The candidate's first-run338ms outlier and reversed-order increase are retained; no GC/host-noise cause has been established. Do not claim no Reroll regression or release readiness from these measurements. Further controlled attribution is required before accepting that condition.

## Separate scheduling decision

Caching does not meet a responsive-interaction budget: the maximum4x heartbeat gap remains over11 seconds. Cooperative scheduling remains warranted as a separate assignment. Require immutable run inputs, a revision/context token checked before each continuation and publication, cancellation/stale-result disposal after edits/context changes/navigation, deduplicated rapid actions, no partial outfit publication and unchanged candidate/RNG order. Target maximum100ms heartbeat gaps at documented4x throttle. A loading animation is not a fix. No scheduling, new lifecycle behavior, schema change, persistence or matching-rule change is included here.

R1 remains the pre-existing Windows WebKit Quick Add focus failure; retain its assertion. R2 remains physical iPhone Safari/installed-PWA acceptance. No personal closet or real location is required for these tests.
