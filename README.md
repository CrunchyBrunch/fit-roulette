# Fit Roulette

Fit Roulette is a free, static, local-first outfit picker PWA. It uses vanilla HTML, CSS, and JavaScript, stores closet data in `localStorage`, and works without a backend, account, paid API, or database server.

Current release: **1.6.5 - Generation Scoring Cache**

Generation reuses deterministic scoring work within each synchronous candidate build while preserving random draws and matching rules. See [generation performance](GENERATION_PERFORMANCE.md) for cache validity, exact-baseline parity checks, measured gains and remaining main-thread blocking. Cooperative scheduling is deferred.

## Run Locally

You can open `index.html` directly for a quick look, but PWA features such as the service worker work best from a local web server.

From this folder:

```powershell
python -m http.server 4173
```

Then open:

```text
http://127.0.0.1:4173/
```

If Python is not available, any static file server works.

## Deploy To GitHub Pages

1. Create a GitHub repository.
2. Copy every file in this folder into the repository root:
   - `index.html`
   - `styles.css`
   - `context-engine.js`
   - `smart-closet.js`
   - `insights.js`
   - `manual-slots.js`
   - `app.js`
   - `manifest.json`
   - `sw.js`
   - `icons/`
   - `.nojekyll`
   - `README.md`
   - `INSIGHTS.md`
   - `CHANGELOG.md`
3. Commit and push to GitHub.
4. In GitHub, open the repository settings.
5. Go to Pages.
6. Set Source to `Deploy from a branch`.
7. Choose the branch, usually `main`, and the folder `/root`.
8. Save.

Your app will be available at a URL like:

```text
https://your-username.github.io/your-repo-name/
```

The app uses relative paths (`./index.html`, `icons/...`, `app.js`, `styles.css`), so it works when hosted from a GitHub Pages project path such as `/your-repo-name/`.

## Update The App

1. Edit the static files.
2. If you change cached files, update `APP_VERSION` in `app.js` and keep `CACHE_NAME` in `sw.js` synchronized, for example `fit-roulette-v1.6.5`.
3. Commit and push.
4. Open the deployed app once while online so the service worker can cache the new version.

Installed PWA copies may need a refresh after deployment because iOS Safari can keep older service worker assets briefly.

You can confirm the deployed version from the app:

1. Open Fit Roulette.
2. Go to Data.
3. Check the visible app version under the settings controls.

The Data screen stores daily-use preferences including:

- `Default Occasion` chooses the initial Generate occasion without changing manual occasion selections during a session.
- `After Logging` controls whether a logged outfit remains visible or is cleared.
- `Temperature Unit` controls Fahrenheit/Celsius display without changing context scoring.

Build Around uses a category selector followed by a short item selector. Reroll tracks combinations viewed only for the current in-memory generation context, prefers unseen fits first, and enables controlled repeats after the valid pool is exhausted. `Reset viewed fits` restarts that temporary session without changing outfit history.

## Closet Insights

Insights is the fifth top-level section. Its default surface now presents four plain-language hero statistics and text-equivalent visual summaries for closet mix, saved colors, most-logged pieces, and occasion mix. Precise sources, denominators, snapshot behavior, date quality, and limitations remain available through accessible details disclosures. The underlying v1.6 analysis contracts are unchanged: current inventory, explicitly logged history, metadata readiness, and current compatibility remain separate evidence types. Current Coverage and Closet Evaluation still run only after an explicit user action. Opening, filtering, or running Insights does not write `fitRoulette.v1`, recovery keys, settings, timestamps, matching state, or analytical results.

Logged Activity defaults to All logged history and offers transient 30-day and 90-day ranges. Multiple records on one date are multiple logged outfits but one logged day. Snapshot metadata is preferred for historical analysis; the current garment is only a fallback when a usable saved snapshot is absent, and unresolved references remain visible evidence. Invalid and future dates are flagged and excluded from time calculations without changing the saved date. Generated, viewed, rerolled, or suggested outfits receive no logged-use credit unless a history record exists.

Current Coverage reuses the released availability, occasion, compatibility, pair-rule, exact-ban, belt, sock, single-layer, context, and Build Around rules. It deterministically evaluates at most 50,000 candidate tuples. Results within the budget are exact; a larger search stops and reports `At least N valid combinations` plus `Analysis capped for performance`, without extrapolation or random sampling. Coverage never recommends a purchase and never changes generation. Closet Evaluation composes the same evidence into optional cards with no grade, score, user comparison, or purchasing pressure.

All analysis remains local. Insights does not request location, call Open-Meteo, send telemetry, load external analytics, or invoke an external model. Metric contracts, provenance, limitations, privacy guarantees, and deferred scope are documented in [`INSIGHTS.md`](INSIGHTS.md).

## Context And Weather

Outfit context is optional. Generation remains functional with no location permission, no network connection, no cached weather, or an expired reading. Manual temperature, broad conditions, warmer/colder adjustment, rain expectation, indoor/outdoor exposure, and Ignore Weather are session controls; manual overrides are not saved as preferences.

`Use Current Location` is the explicit action for first-time permission. Once automatic weather is enabled, startup, Generate/Reroll, visible resume, `pageshow`, and connectivity recovery share one foreground resolver: fresh cache is immediate, while stale, expired, or missing data is refreshed when permission allows. A successful automatic refresh has a 15-minute throttle; a failed refresh instead receives a separate 30-second backoff and may recover later in the same session without requiring routine manual Refresh. Permission prompt or denied states retain the saved opt-in and visibly fall back without blocking, prompting repeatedly, or duplicating generation. Browsers without the Permissions API use the same bounded failure backoff rather than a permanent session guard. No repeating retry timer, background polling, or background location was added. Fit Roulette rounds coordinates before sending them directly to Open-Meteo and does not store coordinates, accuracy, location history, raw provider payloads, or coordinate-bearing request URLs. Closet contents, history, garment data, and identity are never sent to the provider.

Persistent Automatic Weather configuration, temperature unit, provider status, refresh, and disable actions live in Data. Generate keeps the effective context the next roll will use, a compact attention message when fallback is relevant, and session-only Manual Context, stale-cache awareness, adjustment, exposure, rain, and Ignore Weather controls. Manual, Ignore Weather, provider failure, and neutral fallback therefore never make an enabled automatic preference appear disabled or hide the context that will affect generation.

Footwear-aware reconciliation adds a compatible available sock after shoes are selected. Sandals and explicitly sockless footwear remain sockless; sneakers, running shoes, boots, and conservative custom footwear expect socks; dress shoes prefer dress socks. If no compatible sock or complete alternate shoe exists, generation remains usable and identifies the missing sock instead of inventing one. Generated results display in stable wear order without changing scoring, history, signatures, or saved item order.

The item editor is one shared workflow across Add Item, Edit, Add Similar, and Save and Add Similar. New items may start from an optional garment preset, whose visible and accessible state distinguishes an exact preset from a customized draft. Presets never save automatically and are hidden during ordinary Edit and Similar flows. New drafts use ordinary validation rather than migration-review messaging; genuine imported or migrated review reasons remain visible until a valid review/save clears them. Multiple validation issues receive a summary, inline explanations, accessible invalid state, and first-error focus without partially saving. Opening any editor mode focuses its heading instead of summoning a text keyboard; pointer opening suppresses only the heading's native rectangle, while keyboard opening retains an app-themed focus indicator. Modified drafts remain protected across Close, Escape, backdrop, navigation where supported, and reload/tab close. Exact high-confidence identity matches receive a non-blocking Possible Duplicate decision with Review Existing, Save Anyway, and Continue Editing; intentional identical garments remain valid and no warning state is persisted. Prefer Together and Never Pair remain independent lazy disclosures, and native segmented inputs stay accessible without widening the editor at 320px and 359px.

The editor follows the same user-facing order in every mode: identity, garment details, appearance, occasions and formality, weather and layering, matching preferences, then advanced/administrative details. Pattern precedes its conditional Secondary Color. Primary and applicable Secondary Color use text-labeled swatches as the visible selection interaction. The visually hidden native controls retain one authoritative state path without duplicate announcements; canonical values, independent primary/secondary state, validation, custom color strings, and stored semantics are unchanged. Warmth, rainwear, protection, and eligible layer roles remain grouped without changing stored data or matching semantics.

Manual outfit logging retains date, occasion, partial outfits, notes, provenance, and history behavior with structured garment search, a live selected count, and a removable selected-garment summary. Category disclosures keep selected names visible while collapsed, and search never clears selections. History Edit uses the same form transactionally: it preserves record identity, source, saved item snapshots, missing references, and same-date context; changing the date removes the old context snapshot with an explicit warning because the app cannot reconstruct historical conditions.

Manual Log and History Edit share deterministic slot guardrails in `manual-slots.js`: one base top plus at most one eligible mid/outer layer, and one bottom, shoe item, belt, and sock item. Flexible Base/Mid garments can fill either upper slot. Selecting a replacement updates only the affected draft slot and announces the removed names. Accessories and unknown metadata receive no invented occupancy model. These rules do not change generator eligibility or scoring.

Existing historical conflicts are identified but never silently repaired on open. Note/date-only edits preserve the original logged IDs and snapshots; existing conflicts (or subsets) may remain. Selecting a replacement resolves only its own slot group, keeping unrelated historical conflicts and missing references. Historical metadata is snapshot-first. Save remains transactional, and discard does not write. Physical layer fit and multiple optional layers are not modeled.

The global **Add Item** action is the single editor entry point from every section. Closet defaults to a compact scanning view; **Show details** reveals optional labels and occasion chips without hiding status or review warnings. This display choice is transient. Closet and Generate share a decorative category/color/pattern tile, with adjacent text and honest custom/unknown fallbacks. Filters retain native disclosure semantics with an explicit chevron. Generation has a restrained pending-only pulse that respects reduced motion; no artificial delay or new generation call is added.

Manual dialogs retain heading focus for announcements, with a visible indicator for keyboard entry and no pointer-only heading rectangle. Native date fields use explicitly shrinkable grid, label, and dialog boundaries. Automated Chromium checks cover 320px/359px, enlarged text, light/dark and forced colors. WebKit is unavailable in the verification environment: a physical iPhone Safari **and installed-home-screen PWA** date-dialog check remains required after deployment. Desktop viewport emulation does not prove native iOS picker or nonzero safe-area behavior; existing viewport-fit and bottom safe-area padding are retained.

Closet keeps Search prominent and places exact saved color, subtype, pattern, formality, occasion, and status filters in a transient disclosure. Garment cards use small dependency-free category icons plus color/pattern swatches while keeping category and color text. New Add Item drafts may recognize conservative canonical color and explicit pattern words in the name, such as `Navy Striped Polo`; suggestions are editable, local, and disabled for Edit and Add Similar.

Generation announces a visible busy state before expensive work and uses in-memory indexes for wardrobe eligibility, exact bans, and logged-recency lookups. These indexes are invalidated after relevant data changes and are never exported or persisted. Candidate order, scoring, random selection, matching, weather behavior, and history semantics are unchanged.

Fresh cached current conditions are at most 60 minutes old. A reading older than 60 minutes and no more than 6 hours old is labeled stale and requires explicit awareness before it affects a roll. Older readings are expired and cannot influence generation. Failed refreshes retain the last valid normalized cache. Provider readings are modeled current conditions, not live sensors or safety advice.

[Weather data by Open-Meteo](https://open-meteo.com/) is used through the current-conditions endpoint for this free, noncommercial app. Open-Meteo's free service requires attribution and noncommercial use; commercialization requires a new provider and licensing review. Coordinates sent to Open-Meteo may be processed under its [privacy terms](https://open-meteo.com/en/terms).

## Export And Import Closet Data

Fit Roulette stores your wardrobe, history, banned combos, optional rejection feedback, and settings in the browser's `localStorage`.

Protected originals listed by the app are browser-local recovery values, not files in a computer backup folder. Downloaded JSON exports are separate files managed by the user and browser. A conservative manual policy is to keep the newest verified export, the previous known-good release, major milestones, and any explicitly labeled archives in a dedicated folder. The browser app cannot silently rotate, rename, inspect, or delete arbitrary downloaded files.

The app uses the storage key `fitRoulette.v1`. This user-data key is independent from the visible app release version. Context Engine uses internal schema version `5` without changing that key. Before schema-4 primary data is replaced, the exact raw value is stored once at `fitRoulette.v1.recovery.schema5`. The earlier `fitRoulette.v1.recovery.schema4` protected original is never overwritten. Later confirmed schema 1-4 imports receive an additional protected-original key when the schema-5 slot already contains a different payload. Migration and validation happen in memory, and the primary key is written only after required recovery succeeds. Unsupported future schemas, malformed data, and prohibited location fields leave the primary untouched and open in a protected, read-only state.

Schema-v5 garments retain every schema-v4 field and add independent eligible layer roles (`Base`, `Mid`, `Outer`) plus structured rain and wind protection (`Unspecified`, `None`, `Light`, `Protective`). A garment may have more than one role, and eligible Top-category garments such as sweaters can serve as a Mid layer without changing category. Warmth remains the finite `Unspecified` through `Very warm` scale and is interpreted as a compositional contribution across the selected outfit. Category/subtype, style pair rules, layer role, warmth, and physical fit are separate concerns; physical bulk compatibility and ordered multi-layer sequences remain deferred. Unsupported colors and imported metadata remain preserved.

To back up:

1. Open the app.
2. Go to Data.
3. Tap `Export JSON Backup`.
4. Save the downloaded JSON file somewhere safe.

To restore:

1. Open the app.
2. Go to Data.
3. Tap `Import JSON Backup`.
4. Choose a previously exported JSON file.
5. Confirm the import.

Import replaces the current local data on that device/browser.

When a confirmed schema 1-4 backup is imported, the schema-5 app stores the exact untouched file text in a schema-5 protected-original slot before replacing primary storage. Existing schema-4 and schema-5 protected originals remain byte-for-byte unchanged, and every retained original is listed separately in Data. Import stops without changing primary or in-memory closet state if required recovery, migration, validation, or primary storage fails. Schema-5 imports do not create an unnecessary legacy recovery.

## Add To iPhone Home Screen

1. Deploy the app to an HTTPS URL, such as GitHub Pages.
2. Open the deployed URL in Safari on iPhone.
3. Open Data and confirm the app displays version `1.6.5`.
4. If an older Fit Roulette icon is already installed, remove that Home Screen copy before reinstalling; iOS may retain its old icon.
5. Return to Safari, tap the Share button, then tap `Add to Home Screen`.
6. Confirm the name `Fit Roulette` and add it.

Launch the new Home Screen icon once while online. It should open as a standalone app without Safari browser controls, and subsequent launches can use the cached app shell offline.

## PWA Files

- `manifest.json` defines the install metadata and icons.
- `icons/icon-main.png` is the original custom artwork and is not overwritten by the icon-generation helper.
- `icons/` contains the generated Apple touch, PWA, and favicon PNG assets.
- `sw.js` caches the static app shell and serves `index.html` for navigation while offline.
- Closet and normalized context data stay local to the browser through `localStorage`; opt-in coordinates are sent directly to Open-Meteo and are never stored by Fit Roulette.

The v1.6.5 release uses service-worker cache `fit-roulette-v1.6.5`, synchronized with the visible app version. The cache includes the complete application shell, including `context-engine.js`, `smart-closet.js`, `insights.js`, and `manual-slots.js`. The service worker ignores cross-origin traffic and any URL containing latitude or longitude parameters.

## Verify

Verification uses Node.js 22 LTS (22.13 or newer). The app itself stays dependency-free; the npm manifest and lockfile pin development tooling only.

First-time setup (repeat browser installation after a Playwright update):

```bash
npm ci --ignore-scripts
npm run verify:install
```

Run the same complete gate locally and in GitHub Actions:

```bash
npm run verify
```

The runner syntax-checks every root application JavaScript file and JavaScript under `codex-tools/`, tests its own failure handling, and executes every retained `codex-tools/verify-fit-roulette-*.js` entry point in a separate process. This includes migration, static, application, deployment-asset, layout, Chromium UI/offline, and the current WebKit presentation checks. The deployment verifier checks local files; it does not deploy. New verifiers matching the filename pattern join automatically. Failures identify the check and stop with a nonzero exit; each step has a three-minute timeout.

The canonical gate requires both Playwright Chromium and WebKit. `verify:install` downloads them and, on Linux, installs their system dependencies (which may require administrator privileges). By default the runner supplies Playwright's Chromium path to the retained harnesses. Set `FIT_ROULETTE_BROWSER` (or `CHROME_PATH`) to explicitly use another Chrome/Edge/Chromium executable. Individual verifier scripts remain runnable with `node codex-tools/<filename>.js`; those targeted runs do not replace the complete gate. Tests use isolated synthetic browser contexts, never personal browser storage or real location.

`.github/workflows/ci.yml` runs this command for pull requests and pushes to `main`, with read-only repository permissions and no deployment steps. A successful CI run is independent evidence for review; it does not configure branch protection or authorize publication.

Before release acceptance, check **physical iPhone Safari and the installed-home-screen PWA**, including native date dialogs, nonzero safe areas, update behavior, and offline relaunch. Chromium emulation and Linux WebKit cannot prove those device behaviors.

The historical migration and static entry points route to the current checks by default. Set `FIT_ROULETTE_RUN_V133_HARNESS=1` only when intentionally examining the preserved v1.3.3 harness code. Context architecture is documented in `CONTEXT_ENGINE.md`; Insights contracts and limitations are documented in `INSIGHTS.md`.

Release notes are maintained in `CHANGELOG.md`.

## Release Workflow

1. Make all changes on a task branch inside the current cloned repository.
2. Run `npm run verify` for syntax, migration, static behavior, deployment assets/icons, browser, and offline verification.
3. For cached app changes, update `APP_VERSION` in `app.js`, HTML asset query versions, and the service-worker `CACHE_NAME` to the same release. Tooling/documentation-only changes do not require an app version bump.
4. Update `CHANGELOG.md` for app releases.
5. Review `git diff` and confirm only intended files changed.
6. Commit the verified release.
7. Push the release branch without force-pushing and open a draft pull request.
8. Document the scope, verification evidence, review findings, and outstanding manual checks in the PR. A personal JSON export is optional at every stage.
9. The owner grants standing authorization to mark a reviewed PR ready and squash-merge once its current head passes remote checks and meets the documented scope. Synchronize local `main` and verify GitHub Pages deployed the exact merge commit. Carry outstanding device checks into release acceptance.
