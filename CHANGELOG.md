# Changelog

## Fit Roulette v2.3.2 &mdash; Reliable Reopen

- Asking for another outfit gives you another outfit. After a reopen, a new hour, new weather or an undone log, the app used to bring back the one on screen and then the ones you had passed.
- A slow or failing connection no longer keeps the app from opening. After 2.5 seconds the installed version opens instead. A release that only half arrives can no longer break the offline app.
- On a wet day, bottoms that need a belt are no longer ruled out because every belt is marked no-rain. The app uses the belt and says so.
- Schema 5, backups, weather permission, scoring and saved data are unchanged. Physical iPhone and installed app checks remain open.

## Fit Roulette v2.3.1 &mdash; Security Hardening

- A Content Security Policy limits the page to its own scripts. It blocks injected inline scripts, and background requests can go only to this site and Open-Meteo.
- Opening another file or a missing page on the site no longer replaces the app you see offline.
- The local preview server stays inside the project folder and survives a malformed address.
- New checks import a hostile backup, try to break the policy and reopen the app offline. See [SECURITY.md](SECURITY.md) for controls and known limits.
- Schema 5, backups, weather permission, the picker and saved data are unchanged. Physical iPhone and installed app checks remain open.

## Fit Roulette v2.3.0 &mdash; Layer Plan

- Set up local weather once from Today or Settings. On open or resume, Today advances the saved forecast and automatically refreshes readings at least 15 minutes old when permission and connectivity allow. Manual and ignored weather take priority.
- Open Layer plan on Today to see what goes on first and what to carry. Tap a forecast change to preview the outfit for that hour. Previews do not log or replace your outfit.
- The picker checks room for every piece underneath. Keeping a sweater allows it to work as a base or a mid. Set Never Pair between a mid and outer layer if yours feel tight together.
- Current Coverage counts compatible stacks when the selected conditions call for layers. The 50,000 candidate limit still applies.
- Schema 5, backups, location permissions and manual logging stay unchanged. Garment fit and comfort are estimates. Physical iPhone and installed app checks remain open.

## Fit Roulette v2.2.0 &mdash; Outfit Calendar

- Find logged outfits across dates by saved name, current name, type and color. Tap a piece to filter by its identity and combine pieces to see when they appeared together.
- Open a day to see each log. The calendar shows ordered top, bottom and shoe colors when available. The list works independently. Questionable dates stay available under Check dates.
- View timed logs in another time zone for a trip. Manually chosen dates stay fixed. The picker, Insights, schema 5 and backups are unchanged. No new location access or persisted filters.
- Physical iPhone Safari, VoiceOver, native controls, safe areas and installed-PWA upgrades and offline launches still need device checks.

## Fit Roulette v2.1.0 &mdash; Closet Replay

- Insights opens with a transparent Closet Score: the percentage of distinct logged top/bottom/shoe trios with a one-piece variation elsewhere in history. Withheld below three distinct trios or three local logged days; not a wardrobe grade.
- Replay actual logged examples with saved garment names, dates, illustrations, same/changed labels and other logged layers. Previous/Next works with keyboard and reduced motion.
- Descriptive Closet Personality and a last-seven-local-days observation explain their evidence. Existing inventory, activity, coverage and evaluation tools remain accessible.
- Replay uses saved garment details first. It excludes future, impossible, incomplete and ambiguous records. Existing activity reports retain their earlier date handling. Repeats and unused inventory add no points.
- Schema 5, primary/recovery keys, import/export and picker behavior are unchanged. No persisted analytics, requests or writes from Replay.
- Physical iPhone Safari and installed-PWA acceptance remains a separate manual check.

## Fit Roulette v2.0.0 &mdash; Ready When You Open It

**Today**
- One outfit is on screen when the app opens, with no tap and no network. It stays the same until you change it, the day changes, or new weather makes it wrong.
- The outfit is drawn as worn, in each piece's saved type, color and pattern.
- "Wear it" logs it once and can be undone. Six one-tap reasons replace it: too warm, too cold, in the wash, too dressy, too casual, don't like it.
- Swipe for another outfit and swipe back. Tap a piece to keep, swap, wash or leave it out.

**Picker**
- Rebuilt. It scores every combination instead of sampling at random, uses the rest of the day's forecast, and wears up to three layers.
- Hard rules: no shorts in the cold, no sweater with a hoodie, and rain-avoid pieces stay home in the rain unless that slot has nothing else. The app says when that happens.
- Belts and socks are chosen last and no longer pick your shoes. This was the cause of the repeated brown sneakers.
- See [PICKER.md](PICKER.md) for sources, the year-long simulation and known limits.

**Record, learning and backups**
- The app records what it showed and what you tapped, on this device, under its own key.
- Learned taste switches on only after it beats the standard picker on your own past choices.
- Reminders to back up, and backups now include the picker's record. Installed iPhone apps use the share sheet.

**Interface**
- Three tabs. Settings moved to the header and Insights sits beside History.
- New light and dark themes, sheets, closet grid, laundry shelf and color picker.

**Fixed**
- Closing Add Item and "Continue Editing" return focus in Safari-based browsers. This was the known Windows WebKit failure.

Schema stays `5`. Storage keys, recovery originals, import rules, history records and Insights calculations are unchanged. The reroll counter, "Reset viewed fits" and the generated-outfit score cache from v1.6.5 are gone with the old generator. Physical iPhone and installed-app checks are still open.

## Fit Roulette v1.6.5 &mdash; Generation Scoring Cache

- Reuse deterministic outfit scores and recency ages within synchronous candidate-pool construction. Discard caches when construction finishes, including failures.
- Preserve score arithmetic, candidate order/caps and each randomized comparison's original draw. Context and local-day changes use separate cache entries or clear cached ages.
- Add seeded exact-baseline differential verification of scoring, candidate pools, chosen outfits, random draws, context transitions and synthetic primary/recovery storage.
- Keep cooperative scheduling separate: this release reduces repeated work but does not make candidate construction asynchronous.

App/cache `1.6.5`; schema `5`, storage/recovery keys, import/export, matching rules, weather and logged-history contracts remain unchanged. Windows WebKit focus restoration and physical iPhone/PWA acceptance remain open limitations.

## Fit Roulette v1.6.4 &mdash; Mobile Generate Repair

- Corrected generated garment rows to allocate separate tile, flexible text and single-action columns. Layer/Belt dual actions share an explicit full-width action row.
- Kept long garment and custom-color names contained without truncating saved text. Actions retain usable touch targets and keyboard behavior.
- Measured the sticky header when scrolling to a result, so enlarged text and safe-area padding contribute to the offset.
- Added synthetic rendered regression coverage at 320px, 359px, tablet and desktop in both themes and enlarged text. Physical iPhone Safari/installed-PWA acceptance remains required.
- Documented SHA-bound, two-stage independent audit routing without changing standing release authority or optional JSON exports.

App/cache `1.6.4`; schema `5`, storage/recovery keys, matching, generation selection, Insights and import/export contracts remain unchanged. Generation-lag profiling and brand adoption are separate work.

## Fit Roulette v1.6.3 &mdash; Interface Cohesion &amp; History Guardrails

- Matched Manual Log and History Edit heading-focus treatment to pointer/keyboard entry, retaining announcements, dirty-exit decisions, and invoker focus restoration.
- Hardened native date containment through shrinkable grids and field boundaries without removing the native picker. Chromium narrow/enlarged-text checks are automated; physical iPhone Safari and installed-PWA acceptance remains required where WebKit automation is unavailable.
- Added shared role-aware manual slot guardrails: one base plus one optional layer, single bottom/shoe/belt/sock occupancy, deterministic replacement announcements, and no new accessory model or generator changes.
- Preserved imported/historical conflicts on open and note/date-only save. Explicit replacement resolves only its own draft group; snapshots, missing references, provenance, context rules, transactional saves, and protected originals remain intact.
- Reused a larger local category/color/pattern tile across Closet and Generate with textual meaning and custom/unknown fallbacks, plus restrained near-black/paper/coral brand accents.
- Added transient compact/detailed Closet presentation and a clearer native Filters disclosure; consolidated duplicate Add Item controls into one labeled global action.
- Added a pending-only, reduced-motion-aware generation pulse without artificial delays or changes to matching, randomness, weather, or recency.
- Simplified default Insights wording while retaining exact calculations, denominators, snapshot-first evidence, detailed caveats, deterministic caps, and read-only behavior.

This release uses app version `1.6.3`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.6.3`. No dependency, persisted display preference, migration, or import/export change is introduced.

## Fit Roulette v1.6.2 &mdash; Daily Workflow Stabilization

- Added transactional History Edit for date, occasion, logged garments, and notes while preserving record identity, source provenance, same-date context snapshots, retained item snapshots, missing references, and multiple same-day records. Date changes explicitly remove the old context snapshot rather than reconstructing it.
- Reworked Manual Log and History Edit garment groups as accessible disclosures with selected counts and names that remain visible when collapsed; search remains transient and never clears selections.
- Added compact, transient Closet filters for subtype, exact saved color, pattern, formality, occasion, and status while keeping Search prominent and leaving stored closet data untouched.
- Replaced letter category marks with dependency-free garment icons while retaining textual category labels and independent saved-color/pattern swatches.
- Added conservative, deterministic new-item name suggestions for canonical colors and explicit pattern words. Suggestions remain editable, never run during Edit or Add Similar, never persist separately, and never invent custom-color families.
- Stabilized long dialogs around one scroll owner with sticky header/actions, safe-area padding, predictable reset, and Swap focus restoration.
- Added an announced generation progress state and transient history/candidate indexes that remove repeated recency scans without changing candidate order, scores, randomness, matching rules, or persisted state.
- Retained the v1.6.1 Automatic Weather foreground resolver and precipitation fields without provider, permission, schema, storage, or background-behavior changes.

This release uses app version `1.6.2`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.6.2`.

## Fit Roulette v1.6.1 &mdash; Insights Experience &amp; Daily Polish

- Reframed Insights around plain-language hero statistics and compact text-equivalent visual summaries, while keeping detailed sources, denominators, provenance, and limitations available through accessible progressive disclosure.
- Moved persistent Automatic Weather setup, unit, provider status, refresh, and disable actions to Data; Generate retains the effective next-roll context, attention-only fallback status, and session-only Manual Context and Ignore Weather controls.
- Replaced redundant visible native color dropdowns with accessible text-labeled swatch selection, retaining one hidden authoritative state control, canonical and custom values, independent Primary/Secondary behavior, validation, and all editor entry modes.
- Added small category marks plus saved-color/pattern swatches to Closet cards without replacing textual category or color information.
- Hardened Manual Log date sizing with explicit logical-width containment and added narrow rendered regression coverage.
- Added concise Data-screen backup guidance that distinguishes browser-local protected originals from downloaded JSON files and makes clear that the browser cannot manage arbitrary downloaded files.
- Preserved the released automatic-refresh state machine after deterministic startup, Generate/Reroll, resume, `pageshow`, online, throttle, backoff, permission, failure, deduplication, reload, and fallback verification found no bounded implementation defect.
- Retained schema 5, `fitRoulette.v1`, every recovery key/prefix, import/export shape, local-only read-only Insights, current-observation weather, matching behavior, and all deferred v1.7+ boundaries.

This release uses app version `1.6.1`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.6.1`.

## Fit Roulette v1.6.0 &mdash; Closet Insights Foundation

- Added a fifth top-level Insights section with separate Data Readiness, current Closet Composition, explicitly Logged Activity, Current Coverage, and user-initiated Closet Evaluation groups.
- Added a deterministic pure-analysis module that accepts state and explicit options, returns serializable evidence with denominators and limitations, never reads or writes browser storage, and does not affect generation.
- Added snapshot-first historical metadata, unique-per-log item and pair counts, local calendar-day date ranges, future/invalid-date flags, current-utilization denominators, exact logged repetition, source/context provenance, and lower-confidence legacy recency labels.
- Added exact current-coverage enumeration with stable ordering, released availability/occasion/compatibility/pair/ban/belt/sock/single-layer/Build Around rules, explicit context assumptions, stale-result protection, and a hard 50,000-tuple deterministic lower-bound cap.
- Added a nonjudgmental on-demand Closet Evaluation built from the same evidence cards, with no overall grade, persisted analytics, purchase recommendation, personality inference, or automatic matching changes.
- Added accessible text-first cards, lists, and breakdowns; five-section 320px/359px navigation; screen-reader current state; forced-color boundaries; status announcements; long-name wrapping; and light/dark/responsive rendered verification.
- Preserved invalid saved history dates through normalization so Insights can flag them instead of silently treating them as current, while retaining schema 5 and the stored history shape.
- Added 24 deterministic analytical fixtures, read-only state-equivalence checks, exact/capped performance coverage, provenance/date/snapshot regression checks, rendered accessibility and offline tests, and synchronized deployment verification.

This release uses app version `1.6.0`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.6.0`. Insights remains local-only and makes no network request.

## Fit Roulette v1.5.4 &mdash; Daily Workflow Field Fixes

- Separated the 15-minute successful automatic-refresh throttle from a 30-second failure backoff, preserving one-request deduplication, same-session recovery, exactly-once Generate/Reroll, saved opt-in state, last valid cache, and coordinate privacy.
- Centralized foreground weather resolution across startup, Generate/Reroll, visible resume, `pageshow`, and `online` without timers, background polling, unsolicited permission prompts, or lifecycle-triggered outfit generation.
- Reused one native-select-backed Primary/Secondary canonical color control with labeled swatches, independent selection state, non-color selected indicators, forced-color boundaries, custom-string preservation, and responsive wrapping.
- Retained programmatic editor-title focus and mobile-keyboard avoidance while replacing the pointer-open native rectangle with a narrowly scoped, app-themed keyboard-opening indicator.
- Added an advisory exact-identity duplicate decision covering every item-entry save path, including read-only review, Continue Editing, and transactional Save Anyway without fuzzy matching, merging, or persisted warning state.
- Added structured Manual Log search, persistent selection state, live count, and a removable selected-garment summary without changing partial logs, provenance, recency, history, or schema.

This release uses app version `1.5.4`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.5.4`.

## Fit Roulette v1.5.3 &mdash; Item Entry Polish

- Unified Add Item around one shared editor with an optional `Start with a garment preset` launcher, accessible exact/customized preset feedback, semantic color and occasion shortcut states, and no persisted preset identity.
- Corrected the false migration-style Review Requested notice on new and Similar drafts while retaining genuine imported/migrated review reasons and existing valid review-save behavior.
- Reordered item entry into identity, garment details, appearance, occasions/formality, weather/layering, matching, and advanced/administrative groups without changing serialization, search, matching, generation, or custom-color strings.
- Replaced intrusive Similar-mode Name focus with deliberate dialog-heading focus and retained validation focus, dirty-exit protection, and native close restoration.
- Added multi-issue transactional validation with a linked summary, inline actionable messages, `aria-invalid`, `aria-describedby`, non-color-only styling, disclosure opening, correction clearing, and first-error focus.
- Separated Automatic Weather preference, current-condition availability, and next-roll/used context communication while leaving provider, permission, cache, fallback, privacy, and scoring behavior unchanged.
- Added concise generator-trust copy and deterministic UI coverage for workflow, review provenance, selection semantics, validation, weather state communication, contrast, and the retained v1.5.2 narrow-layout matrix.

This release uses app version `1.5.3`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.5.3`.

## Fit Roulette v1.5.2 &mdash; Narrow Editor Hotfix

- Constrained the visually hidden native segmented-control inputs so global form-control sizing can no longer widen the item editor, and aligned narrow sticky header/action insets with the form's responsive padding.
- Preserved native checkbox semantics, label association, pointer and keyboard activation, checked styling, and visible focus treatment.
- Added rendered 320px and 359px overflow coverage across Quick Add, Add Item, Edit Item, Add Similar, Save and Add Similar, expanded matching disclosures, long content, validation, and two-digit relationship counts.

This hotfix uses app version `1.5.2`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.5.2`.

## Fit Roulette v1.5.1 &mdash; Context and Daily-Use Field Fixes

- Resolved automatic context exactly once before candidate construction, sharing eligible in-flight weather refreshes and retaining the saved opt-in plus visible fallback across permission, network, provider, timeout, and storage failures.
- Added centralized footwear-aware sock reconciliation across every existing occasion, including dress-sock preference, sockless sandals, compatible alternate-shoe preference, nonblocking missing-sock explanations, and swap/reroll reconciliation.
- Centralized dirty editor exits across Close, Escape, backdrop, navigation, and unload paths with Save, Discard, and Continue Editing outcomes and transactional single-save behavior.
- Added deterministic presentation-only outfit ordering so Base, the single automatic layer, Bottom, Belt, Socks, Shoes, and Accessories match DOM reading order without mutating generation or history state.
- Added native nested disclosure affordances and lazy independent Prefer Together/Never Pair rendering with live counts, plus a transactional Save and Add Similar workflow with safe item-specific resets.
- Corrected dark-theme primary-button text contrast through centralized theme tokens and added automated WCAG AA assertions.
- Corrected future legacy inference so Athletic Socks wins before generic Socks, while leaving existing schema-5 garments untouched.
- Expanded deterministic regression coverage for context resolution, every footwear/sock policy, editor exit safety, disclosure behavior, stable ordering, history recency, variant resets, and warm/cold Tank behavior.

This release uses app version `1.5.1`, unchanged data schema `5`, primary key `fitRoulette.v1`, unchanged recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.5.1`.

## Fit Roulette v1.5.0 &mdash; Context Engine

- Added opt-in current conditions through a small Open-Meteo adapter with explicit location consent, bounded/deduplicated no-store requests, provider attribution, normalized coordinate-free caching, and manual/offline fallback.
- Added centralized fresh, stale, and expired context policy plus session-only manual temperature, condition, warmer/colder, expected-rain, indoor/outdoor, and Ignore Weather controls.
- Moved closet data to schema 5 with exact pre-migration recovery at `fitRoulette.v1.recovery.schema5`, retained schema-4 protected originals, additional protected originals for later confirmed legacy imports, and transactional failure behavior.
- Added independent multi-value Base/Mid/Outer layer roles, compositional warmth, structured rain protection, and structured wind protection while retaining category, subtype, rain wear policy, pair rules, and imported metadata.
- Added context-aware outfit scoring and at most one compatible automatic Mid/Outer layer, with honest warmth shortfall text and one-action removal that preserves belt, logging, recency, swap, and ban semantics.
- Added compact coordinate-free history context snapshots recording only the effective roll context and whether an automatic layer was removed.
- Added Athletic for new exercise and training assignments, preserved ambiguous legacy Gym / Errands values for explicit review, and retained Friday Jeans after confirming Work plus Build Around Jeans is not behaviorally equivalent.
- Expanded deterministic migration, recovery, provider, privacy, freshness, context, layer, history, occasion, application, service-worker, PWA, and deployment verification.

This release uses app version `1.5.0`, data schema `5`, primary key `fitRoulette.v1`, recovery keys rooted at `fitRoulette.v1.recovery.schema4` and `fitRoulette.v1.recovery.schema5`, and service-worker cache `fit-roulette-v1.5.0`. Open-Meteo use is limited to the app's current noncommercial deployment and requires visible attribution; commercialization requires a provider/licensing review.

## Fit Roulette v1.4.2 &mdash; Smart Closet Field Fixes

- Made garment saves transactional, single-write, and reliably closing only after successful persistence, with focused validation feedback, scroll reset, and unsaved-change protection.
- Grouped Prefer Together and Never Pair candidates by wearable category, excluded impossible same-slot pairs, and kept stored exceptions visible and removable without letting them influence matching.
- Replaced unrestricted color fields with canonical selectors plus an explicit custom-color route, and made Solid use the schema-4 absent-secondary value without bulk rewriting existing closets.
- Expanded Closet search across structured garment fields with predictable case-insensitive multi-term matching while leaving outfit scoring unchanged.
- Made Optional Belt generate a compatible belt by default, added one-action removal, and ensured removal is respected by logging, recency, and unrelated swaps; Required and No Belt remain strict.
- Retained the v1.4.1 protected-original import transaction and added regression coverage across the complete maintenance scope.

This release keeps data schema version 4, storage key `fitRoulette.v1`, and recovery key `fitRoulette.v1.recovery.schema4`.

## Fit Roulette v1.4.1 &mdash; Smart Closet Stabilization

- Confirmed legacy JSON imports now store the exact untouched file text as the protected original before replacing primary closet storage.
- Imports stop without changing primary or in-memory closet data when required recovery creation fails.
- Existing protected originals are never overwritten by later imports and remain associated with the earlier recovery payload.
- Migration, validation, and primary-storage failures preserve current closet state while retaining any protected original created for the attempted import.
- Added focused regression coverage for legacy recovery ordering, exact raw preservation, repeated imports, failure paths, future schemas, and schema-v4 imports.

This release keeps data schema version 4, storage key `fitRoulette.v1`, and recovery key `fitRoulette.v1.recovery.schema4`.

## Fit Roulette v1.4.0 &mdash; Smart Closet Foundation

- Added transactional schema-v4 migration with a one-time untouched recovery copy before legacy data is replaced.
- Added structured garment categories, controlled subtypes, primary and secondary colors, patterns, sleeve and bottom lengths, five-level formality, occasions, warmth, and rain policy.
- Added distinct Available, Unavailable, and Archived item states plus Avoid, Neutral, Like, and Favorite preferences.
- Replaced tag-dependent defaults with explainable structured matching while preserving occasion eligibility, exact global bans, and conservative semantic compatibility.
- Added canonical bidirectional Prefer together and Never pair item relationships.
- Renamed Raw Tags to Labels for search and organization; Labels do not affect structured matching.
- Added item-level legacy matching fallback and a nonblocking review queue for inferred, incomplete, ambiguous, or unfamiliar migrated settings.
- Added Quick Add, a progressive mobile editor, and Add Similar with safe status, timestamp, history, and relationship resets.
- Made logged history authoritative for wear recency and isolated Generate, Reroll, Swap, and viewed-fit resets from long-term wear history.
- Expanded Swap to every eligible replacement and added concise explanations for status, occasion, and matching exclusions.
- Added generalized fresh-install choices and a history-derived acknowledgment when today's outfit was manually logged.
- Preserved supported older imports, history, exact bans, feedback, settings, custom values, labels, notes, images, timestamps, legacy matching fields, and unfamiliar recoverable data.

This release keeps the existing `fitRoulette.v1` localStorage key and uses internal data schema version 4.

## Fit Roulette v1.3.3 &mdash; Interaction Polish

- Grouped Build Around selection by closet category so mobile item menus stay short and scannable.
- Centralized Generate, Reroll, and post-log state transitions so new results never inherit stale confirmation state.
- Fixed native manual-log date sizing and related form shrink constraints on narrow phone viewports.
- Made reroll and Swap changes easier to follow with a gentler highlight and dependent belt-change notes.
- Added an in-memory unseen-first reroll session with viewed counts, exhaustion messaging, controlled repeats, and an explicit reset.

This release keeps the existing `fitRoulette.v1` localStorage key and adds no persistent data fields.

## Fit Roulette v1.3.2 &mdash; Field Fixes

- Fixed guided matching and quick-tag chips so selection, deselection, and saved state stay synchronized without duplicate values.
- Added configurable post-log behavior with confirmation-and-keep as the backward-compatible default.
- Added a persistent Default Occasion setting.
- Strengthened exact-outfit and top/bottom-pair recency scoring without turning recent wear into a hard ban.
- Removed automatic Add/Edit Item name focus so mobile keyboards open only after a deliberate tap.
- Made the sticky item editor header show the current item name as it changes.
- Grouped archived closet items in a clearly labeled section above active items when Show Archived is enabled.

This release keeps the existing `fitRoulette.v1` localStorage key. New settings are optional and normalized safely for existing installs and older JSON backups.

## 1.3.1 - Home Screen Polish

- Replaced the generated placeholder icons with the custom Fit Roulette artwork.
- Added dedicated 180x180 Apple touch, 192x192 PWA, 512x512 PWA, and 32x32 favicon PNG assets.
- Audited standalone iPhone installation metadata and GitHub Pages-safe relative paths.
- Declared install icons with `purpose: "any"` and removed the stale maskable declaration.
- Synchronized the service-worker cache name with app version `1.3.1`.

App release versions are independent from the local user-data schema. This release continues to use the unchanged `fitRoulette.v1` localStorage key and does not migrate or reset saved data.
