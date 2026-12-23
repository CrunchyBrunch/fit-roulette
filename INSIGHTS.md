# Closet Insights Foundation

## v2.1 Closet Replay

Replay runs when Insights opens. It analyzes all normalized history independently of the activity range and inventory filters. It copies displayed metadata into a serializable result, accesses no DOM, storage or network APIs and never feeds the picker. The app retains the example while filters change and invalidates it when the source data or local date changes. Existing Insights calculations remain unchanged.

**Closet Score** = 100 × qualifying distinct main trios / all eligible distinct main trios, rounded to a whole percentage. A trio is an ordered identity set: base top ID, bottom ID, shoes ID. A trio qualifies when another distinct logged trio contains exactly the same two identities and a different third identity. All three types of change count. Repeated logs, extra garments and inventory size add no points. Below three distinct trios or three eligible local logged days, display no percentage. This is a descriptive overlap rate, not a grade, readiness measure, confidence percentage, compatibility result or recommendation.

Sample size is separate. More logs and fewer possible combinations make a shared pair more likely; the score cannot rank wardrobes or establish style, quality or taste. A synthetic capsule and the same logs plus hundreds of unused garments must produce identical results. No trend or pressure to raise the score is presented.

Replay uses `Insights.normalizeHistoryDate` to group eligible entries by local date. Replay also checks the saved ISO date before timezone conversion to reject impossible dates such as February 30. Older activity tools may roll those dates forward. Neither path rewrites stored values. Replay excludes invalid and future local days, duplicate record identities, conflicting snapshots, ambiguous live references, unresolved categories and incomplete trios. It counts each item ID once per log. A usable snapshot takes precedence over current details, even after deletion or renaming. When no usable snapshot exists, Replay labels current details and counts the affected logs.

Upper-role assignment uses existing manual-slot roles (base/mid/outer). Accept a base top only if all valid assignments agree on its identity; no physical fit is inferred. A base-only tee plus a base/mid sweater can resolve clearly; two base/mid tops cannot. Legacy missing roles use the existing base-top/mid-layer defaults and are disclosed. Other logged layers/accessories remain listed in examples; they do not change the trio score.

Replay groups trios by each unchanged pair and the slot that changed. Every group with at least two distinct members contributes to the numerator. Each trio counts at most once. Examples use the earliest eligible log for each trio. Within a group, the first trio in stable ID order is compared with each subsequent one. Replay alternates among tops, bottoms and shoes, showing up to 24 examples. This display cap does not affect the percentage. Logs on one day retain separate identities without an implied time order. Names, dates and change labels carry the full comparison. Local garment drawings are decorative and never load saved image URLs. Availability and compatibility are outside the scope of Replay.

**Closet Personality:** a playful description of logs, never the person. With sparse evidence: “Still taking shape”. With no shared pairs: “Different starting points”. Otherwise a unique highest count of trio participation in shared-pair groups gives “Top switcher”, “Bottom switcher” or “Shoe switcher”; tied slots give “One-piece remixer”. The explanation exposes counts. The labels use no psychological, demographic or lifestyle inference and no model. They recompute from current evidence and can change after edits/imports; they are not persisted.

The last seven local days include today and the preceding six calendar dates. A first-time log means a combination first appears in eligible history during that window. It can be an old favorite. Travel or timezone changes can shift a timestamp into a different local day.

Browser checks capture storage and state before entering Insights. They verify navigation, filters, coverage, evaluation and offline reload against that baseline. Startup first restores a pending suggestion, which can clear its initial list of seen outfits. A separate control with the v2.0 app code reproduced this behavior. The test also waits for scheduled learning and checks the picker’s normalized storage on restore before requiring raw byte equality.

`verify-fit-roulette-v2.1-replay.js` and `verify-fit-roulette-v2.1-ui.js` run through `npm run verify`. They cover sparse and conflicting data, 256 possible subsets of eight combinations, archived and deleted pieces, a 12,000-log fixture and the display cap. Chromium and WebKit exercise both themes, widths from 320 to 1280 pixels, 200% text, keyboard navigation, reduced motion and forced colors. Both reload after the test server shuts down. Chromium also uses simulated offline mode. Physical iPhone Safari, installed PWA behavior, travel and screen reader use still need manual acceptance.

Fit Roulette v1.6.0 added a local-only, read-only analytical boundary without changing schema 5, storage keys, import/export shape, recovery behavior, matching, or generation. Fit Roulette v1.6.1 simplified presentation, and v1.6.2 retains those contracts while stabilizing adjacent daily workflows. `insights.js` contains deterministic pure functions; `app.js` owns transient controls and accessible rendering. Derived results are never persisted.

## Presentation boundary

Version 1.6.3 uses **Closet setup**, **Inside your closet**, and **What your logs include** for the default disclosure headings. **Available pieces in your logs** is the same current-utilization metric, not a new definition. Precise evidence labels, snapshot/source caveats, unresolved-reference counts, denominators, and limitations remain in the expanded details. The analytical module is byte-equivalent to v1.6.2; copy and decorative palette changes do not modify results or generation.

The v1.6 hero statistics and text-equivalent summaries for closet mix, exact saved colors, most-logged pieces, and saved occasion mix remain under “Your closet right now”. These are alternate renderings of the same v1.6 results, not new metrics. Detailed evidence type, denominator, selected range, snapshots, provenance, data-quality flags, and limitations remain available through accessible details disclosures.

Visual bars are decorative and paired with visible labels and counts. Empty and sparse states describe available evidence. The presentation layer never persists or transmits analytical results.

## Evidence and provenance

Every result is classified as one of four evidence types:

- **Current inventory:** normalized garments as they exist now, with an explicit All current garments or Currently Available denominator.
- **Logged history:** normalized history records only. Generated, viewed, rerolled, swapped, or suggested outfits receive no logged-use credit unless a history record exists.
- **Metadata:** review readiness, legacy fallback, unresolved imports, saved field completeness, and reference health. Missing metadata is not a wardrobe deficiency.
- **Compatibility:** a deterministic analysis of current inventory under explicit occasion, context, and optional Build Around assumptions. Compatibility is not proof of physical fit, user preference, or wardrobe need.

Historical item metadata is snapshot-first. A usable `itemSnapshots` entry wins over the current garment even after rename, recategorization, recoloring, formality edits, archive, or deletion. Current live metadata is used only when no usable snapshot exists. If neither source is available, the history occurrence remains logged evidence while its metadata is unresolved. Duplicate item IDs in one malformed record are counted once for garment use and co-appearance.

Legacy history records without an explicit manual source normalize as generated, so source cards disclose that older generated counts may contain that fallback. Context is counted only when a stored coordinate-free context snapshot exists. Ignored context is separate, and weather is never inferred for a manual log without context.

## Date contract

`normalizeHistoryDate` is the centralized analytical date parser. It does not rewrite a stored value.

- A timezone-less `YYYY-MM-DD` value is interpreted at local noon.
- Manual local-noon date-times retain their local analytical day.
- Generated UTC timestamps use the browser's local display day, matching History presentation.
- Invalid dates remain logged evidence but are excluded from time calculations and reported as invalid.
- Future dates remain logged evidence but are excluded from time calculations and reported as future.
- Multiple records on one local analytical date are multiple logged outfits and one logged day.
- A blank day means no outfit was logged; it does not prove that no outfit was used.

The selected Logged Activity range is session-only and defaults to All logged history. Last 30 days includes today and the previous 29 local calendar dates; Last 90 days includes today and the previous 89. Composition and Current Coverage do not use the history range.

## Metric contracts

| Metric | Numerator | Denominator and exclusions |
| --- | --- | --- |
| Logged outfits | Normalized history records with usable, nonfuture dates inside the selected range | No closet denominator; manual/generated, partial, imported, and same-day duplicates are included |
| Logged days | Distinct local analytical dates represented by selected records | Invalid and future dates excluded |
| Garment logged use | Selected history records containing the unique garment ID | One appearance maximum per record; wording is “Appears in N logged outfits” |
| Last logged use | Latest usable selected date containing the garment ID | Recomputed from history; current `lastWorn` cannot override it |
| Days since last logged use | Local epoch-day difference between today and last logged use | Future logs excluded; no time-of-day arithmetic |
| Highest/lowest logged counts | Logged-use counts for Currently Available garments | Ties retained; zero uses “No logged appearances in this range,” never “never worn” |
| Exact repetition | Repeated canonical sets of unique item IDs | Each history record remains a separate logged occurrence |
| Co-appearance | Each unordered pair present in a selected record | At most once per pair per record; not preference or compatibility proof |
| Occasion distribution | Saved normalized history occasion | Occasion is never inferred from garments; legacy Gym / Errands stays labeled |
| Source distribution | `manual` versus normalized `generated` | Includes legacy-source caveat |
| Category appearances | Snapshot-first category for each logged item occurrence | Unresolved categories separate; counts are garment appearances, not outfits |
| Layer/belt/sock activity | Logged records actually containing those categories | Removed or originally suggested items are not reconstructed |
| Context coverage | Selected records with stored context snapshots | Ignored context separate; no inferred historical weather |
| Current utilization | Currently Available garment IDs appearing in selected logged history | All Currently Available garments, including needs-review, form the denominator; unavailable/archived excluded |

Garment-level `lastWorn` is exposed only as labeled lower-confidence legacy recency when selected history contains no corresponding record. It never replaces history-derived evidence.

## Composition contract

Composition describes current normalized state by status, review readiness, category, subtype, exact saved primary color, applicable exact saved secondary color, pattern, formality, occasion, layer role, warmth, rain/wind protection, item preference, and pair-rule count. Each breakdown names its denominator.

Canonical colors may retain existing visual treatment, but every count is textual. Custom colors remain exact saved strings. A family view groups them only as `Custom / Unclassified`; it never invents a canonical family. Empty categories, unequal counts, metadata gaps, or a small wardrobe are not labeled deficiencies.

## Current Coverage contract

Coverage runs only after explicit user action. Inputs are occasion, a local preset context assumption, and an optional eligible Build Around garment. No location or provider request is made.

The analysis uses currently available and occasion-eligible garments, base-top role eligibility, released semantic compatibility, Prefer Together/Never Pair records, exact bans, belt policy, footwear/sock reconciliation, explicit context and Build Around eligibility. When the preset calls for layering, Coverage checks zero, one and two extra pieces with the picker's [ordered fit estimate](PICKER.md#ordered-layers). A held layer counts even in neutral conditions. Each distinct set of IDs counts once. Item preference affects generator ranking but is not a hard validity rule. The count does not predict hourly wear, measured room, comfort or which outfit will win.

Candidate tuples are visited in stable ID order. The hard budget is 50,000 tuples per run:

- At or below the budget, the result is exact.
- Above the budget, enumeration stops deterministically.
- The result says `At least N valid combinations` and `Analysis capped for performance`.
- No extrapolation, random sampling, or generator attempt/pool cap is presented as a total.
- For an exact run, Build Around bottlenecks mean zero, one, or two valid combinations under the selected assumptions. Per-garment zero/few classifications are omitted after a capped run because they would not be authoritative.

The UI yields before synchronous bounded analysis, uses a run token to suppress stale results after options change, and invalidates results when wardrobe, history, rules, bans, unresolved records, or the local date changes. Results stay in memory only.

## Closet Evaluation contract

Closet Evaluation is a user-initiated concise report composed from the same readiness, composition, activity, and optional coverage outputs. It may describe review readiness, formality range, saved weather properties, logged utilization, and selected compatibility evidence.

It has no overall grade, numeric score, user ranking, gender/lifestyle/occupation/income inference, purchasing pressure, or automatic effect on generation. A wider range, larger closet, or greater variety is not treated as inherently better. When exact selected coverage is nonzero with required slots represented, it may conclude: `Current coverage appears sufficient for the selected needs.`

## Read-only and privacy guarantees

Analysis functions do not access the DOM, browser storage, provider clients, network APIs, randomness, or service workers. The application compares serialized state before and after every analysis in development and test paths. Automated and rendered tests compare the `fitRoulette.v1` byte string and recovery-key inventory before and after opening Insights, changing ranges, running coverage, running Closet Evaluation, navigating away, and reloading.

Insights does not change settings, timestamps, review state, pair rules, bans, generated outfit state, reroll state, or recency. It does not request location, call Open-Meteo, send telemetry, or transmit closet/history data. Ordinary service-worker application-asset behavior remains unchanged.

## Empty and limited evidence

Empty, no-history, sparse, all-archived, broken-reference, custom-color, context-free, and capped states state what is present and what cannot be concluded. There is no opaque accuracy percentage. Nearby language includes sample sizes and limitations such as:

- `Based on 24 logged outfits across 18 logged days.`
- `Some metadata is incomplete.`
- `Weather context is available for 8 of 16 logs.`
- `Some older records may have been normalized as generated.`
- `Not logged in this range.`

Shopping recommendations, saved analytics and analytics-driven generation remain outside this release.
