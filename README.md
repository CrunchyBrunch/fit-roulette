# Fit Roulette

Fit Roulette is a free, static, local-first outfit picker PWA. It uses vanilla HTML, CSS, and JavaScript, stores closet data in `localStorage`, and works without a backend, account, paid API, or database server.

Current release: **2.3.2 - Reliable Reopen**

Open **Today → Add weather → Use Current Location** once and allow location. With permission, Today checks the weather when you open the app and reuses it as you try outfits. If you already have automatic weather on, there is nothing to set up.

Tap **Layer plan** beside a layered outfit. You might start in a tee, hoodie and shell, take both layers off at lunch, then put just the shell back on for rain. Tap each change to preview what to wear and carry. Without hourly weather you still get the dressing order. **Wear it** logs the whole outfit shown on Today. Tap a piece and choose **Leave it out** before logging to exclude it.

Fit is an estimate. If a particular hoodie is too bulky under your jacket, edit it and choose **Matching preferences → Never Pair → Layer**. [How the estimate works](PICKER.md#ordered-layers) · [Synthetic examples](design/layers/README.md)

**History** opens on the latest logged month. Tap any day to see its outfits. Tap the month to jump across years, or choose **List view** to skip the calendar. Search by garment or color across all dates. Tap a piece on a result to find that exact garment, then another to find outfits with both. Remove a filter with its ×. Open **Local dates** to revisit a trip in another time zone. See [History](HISTORY.md) for the date rules.

Insights opens with **Closet Replay**: a transparent Closet Score, actual logged one-piece variations, a descriptive Closet Personality and a last-seven-local-days observation. The score measures overlap between distinct logged top/bottom/shoe trios, not wardrobe quality. It needs at least three trios across three local days. Inventory size and repeated logs do not add points. See [INSIGHTS.md](INSIGHTS.md) for definitions and evidence limits.

Replay is local and read-only. Inventory and activity summaries are under “Your closet right now”. Current Coverage and Closet Evaluation remain available.

Open the app and one outfit is waiting, drawn in your clothes' real colors and dressed for the whole day. Tap **Wear it**, or tap why not: too warm, too cold, in the wash, too dressy, too casual, don't like it. Swipe for another. Tap any piece to keep it, swap it, wash it or leave it out.

[PICKER.md](PICKER.md) explains how outfits are chosen, how that was tested, and what is still unproven.

## Run Locally

You can open `index.html` directly for a quick look, but PWA features such as the service worker work best from a local web server.

From this folder:

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

Then open:

```text
http://127.0.0.1:4173/
```

`--bind` keeps the server private to this computer. Without it, Python shares the folder with your network. If Python is not available, run `node codex-tools/serve-fit-roulette.js`.

## Deploy To GitHub Pages

1. Create a GitHub repository.
2. Copy every file in this folder into the repository root:
   - `index.html`
   - `styles.css`
   - `context-engine.js`
   - `smart-closet.js`
   - `insights.js`
   - `manual-slots.js`
   - `replay.js`
   - `history.js`
   - `garments.js`
   - `stylist.js`
   - `signals.js`
   - `art.js`
   - `learn-worker.js`
   - `app.js`
   - `manifest.json`
   - `sw.js`
   - `icons/`
   - `.nojekyll`
   - `README.md`
   - `INSIGHTS.md`
   - `PICKER.md`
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
2. If you change cached files, update `APP_VERSION` in `app.js` and keep `CACHE_NAME` in `sw.js` synchronized, for example `fit-roulette-v2.3.2`. If you change the inline script in `index.html`, including its version, update its hash in the Content-Security-Policy line. The security check prints the hash it expects.
3. Commit and push.
4. Open the deployed app once while online so the service worker can cache the new version.

Installed PWA copies may need a refresh after deployment because iOS Safari can keep older service worker assets briefly.

You can confirm the deployed version from the app:

1. Open Fit Roulette.
2. Tap the sliders icon to open Settings.
3. Check the visible app version under the settings controls.

Settings stores daily-use preferences including:

- `Default occasion` is the one Today opens on. If you usually log a different occasion on this weekday, Today opens on that one instead.
- `After you wear it` controls whether a logged outfit remains visible or is cleared.
- `Temperature Unit` controls Fahrenheit/Celsius display without changing context scoring.

"Keep this" on any piece, or **Start with a piece** in the weather sheet, builds the rest of the outfit around it. Asking for another outfit changes the main pieces first, and swiping back returns to the last one.

## Closet Insights

Open **History → Insights** to compare logged outfits. Choose **Next** or **Previous** to explore other variations. Under **Your closet right now**, expand inventory and activity summaries for closet mix, saved colors, most-logged pieces and occasions. Current Coverage and Closet Evaluation still run only on request. Opening, filtering or running Insights leaves closet data, recovery keys, settings and picker state unchanged.

Logged Activity defaults to All logged history and offers transient 30-day and 90-day ranges. Multiple records on one date are multiple logged outfits but one logged day. Snapshot metadata is preferred for historical analysis; the current garment is only a fallback when a usable saved snapshot is absent, and unresolved references remain visible evidence. Invalid and future dates are flagged and excluded from time calculations without changing the saved date. Generated, viewed, rerolled, or suggested outfits receive no logged-use credit unless a history record exists.

Current Coverage checks availability, occasion, compatibility, pair rules, exact bans, belts, socks, ordered layers, preset context and Build Around. It evaluates at most 50,000 candidate tuples. Results within the budget are exact. A larger search stops and reports `At least N valid combinations` plus `Analysis capped for performance`, without extrapolation or random sampling. Coverage never recommends a purchase and never changes generation. Closet Evaluation composes the same evidence into optional cards with no grade, score, user comparison, or purchasing pressure.

All analysis remains local. Insights does not request location, call Open-Meteo, send telemetry, load external analytics, or invoke an external model. Metric contracts, provenance, limitations, privacy guarantees, and deferred scope are documented in [`INSIGHTS.md`](INSIGHTS.md).

## Context And Weather

Weather is optional. The app works with no location, no network and no forecast, and says when it is dressing you for a mild day.

With the local forecast on, the app asks Open-Meteo for current conditions and the next two days of hourly feels-like temperature, rain chance, rain, snow and wind. Today uses the hours you will be out: 7 am to 9 pm, or the next four hours in the evening. The forecast stays useful for 12 hours, so an outfit is ready in the afternoon with no signal. Readings of current conditions keep their older limits: fresh for 60 minutes, stale for 6 hours.

Choose `Use Current Location` on Today or in Settings to opt in. The app rounds coordinates to two decimals, sends them straight to Open-Meteo, and never stores them. Today reuses readings under 15 minutes old across launches and rerolls. Older readings refresh in the foreground while saved weather stays available. A failed attempt backs off for 30 seconds in that session. There is no background polling. If a browser requires permission again, use the same control. If new weather makes an untouched outfit unsuitable, the app can replace it and says so. Edits and logged outfits stay put.

The weather pill on Today opens the hours ahead and one-day changes: your own temperature and conditions, warmer or colder than reported, indoors or outdoors, expecting rain, or ignore weather. These are not saved as preferences.

The item editor is one shared form for Add Item, Edit, Add Similar, and Save and Add Similar, with a live drawing of the piece. Presets fill in sensible defaults and never save on their own. Validation lists every problem, marks each field, and never saves part of an item. Drafts are protected when you close, press Escape or leave the page.

Logging by hand keeps date, occasion, partial outfits, notes and history. One base top, one mid layer, one outer layer, and one each of bottoms, shoes, belt and socks can be selected; a new choice replaces the one in its slot and says so. Editing history keeps the record's identity, source, saved item details and missing references. Changing its date removes the saved weather, with a warning.

Closet is a grid of drawn pieces with search, category chips and filters. **Show details** switches to a list with labels, occasions and Add Similar. Pieces sent to the wash from Today wait on a shelf at the top until you mark them clean. New items can pick up a color and pattern from their name, such as `Navy Striped Polo`; you can change both.

[Weather data by Open-Meteo](https://open-meteo.com/) provides the forecast for this free, noncommercial app. Open-Meteo's free service requires attribution and noncommercial use; commercialization requires a new provider and licensing review. Coordinates sent to Open-Meteo may be processed under its [privacy terms](https://open-meteo.com/en/terms).

## Export And Import Closet Data

Fit Roulette stores your wardrobe, history, banned combos, optional rejection feedback, and settings in the browser's `localStorage` under `fitRoulette.v1`. The picker's own record of suggestions and taps sits under `fitRoulette.signals.v1`. A backup file contains both. After you log an outfit, the app reminds you to save a copy if you never have, or if 30 days have passed since the last one and you have logged something since.

Protected originals listed by the app are browser-local recovery values, not files in a computer backup folder. Downloaded JSON exports are separate files managed by the user and browser. A conservative manual policy is to keep the newest verified export, the previous known-good release, major milestones, and any explicitly labeled archives in a dedicated folder. The browser app cannot silently rotate, rename, inspect, or delete arbitrary downloaded files.

The app uses the storage key `fitRoulette.v1`. This user-data key is independent from the visible app release version. Context Engine uses internal schema version `5` without changing that key. Before schema-4 primary data is replaced, the exact raw value is stored once at `fitRoulette.v1.recovery.schema5`. The earlier `fitRoulette.v1.recovery.schema4` protected original is never overwritten. Later confirmed schema 1-4 imports receive an additional protected-original key when the schema-5 slot already contains a different payload. Migration and validation happen in memory, and the primary key is written only after required recovery succeeds. Unsupported future schemas, malformed data, and prohibited location fields leave the primary untouched and open in a protected, read-only state.

Schema-v5 garments retain every schema-v4 field and add independent eligible layer roles (`Base`, `Mid`, `Outer`) plus structured rain and wind protection (`Unspecified`, `None`, `Light`, `Protective`). A garment may have more than one role, and eligible Top-category garments such as sweaters can serve as a Mid layer without changing category. Warmth remains the finite `Unspecified` through `Very warm` scale. The ordered fit estimate uses garment type and saved roles independently of warmth. Unsupported colors and imported metadata remain preserved.

To back up:

1. Open the app.
2. Open Settings.
3. Tap `Export JSON Backup`.
4. Save the downloaded JSON file somewhere safe.

To restore:

1. Open the app.
2. Open Settings.
3. Tap `Import JSON Backup`.
4. Choose a previously exported JSON file.
5. Confirm the import.

Import replaces the current local data on that device/browser.

When a confirmed schema 1-4 backup is imported, the schema-5 app stores the exact untouched file text in a schema-5 protected-original slot before replacing primary storage. Existing schema-4 and schema-5 protected originals remain byte-for-byte unchanged, and every retained original is listed separately in Data. Import stops without changing primary or in-memory closet state if required recovery, migration, validation, or primary storage fails. Schema-5 imports do not create an unnecessary legacy recovery.

## Add To iPhone Home Screen

1. Deploy the app to an HTTPS URL, such as GitHub Pages.
2. Open the deployed URL in Safari on iPhone.
3. Open Settings and confirm the app displays version `2.3.2`.
4. If an older Fit Roulette icon is already installed, remove that Home Screen copy before reinstalling; iOS may retain its old icon.
5. Return to Safari, tap the Share button, then tap `Add to Home Screen`.
6. Confirm the name `Fit Roulette` and add it.

Launch the new Home Screen icon once while online. It should open as a standalone app without Safari browser controls, and subsequent launches can use the cached app shell offline.

## PWA Files

- `manifest.json` defines the install metadata and icons.
- `icons/icon-main.png` is the original custom artwork and is not overwritten by the icon-generation helper.
- `icons/` contains the generated Apple touch, PWA, and favicon PNG assets.
- `sw.js` caches the static app shell. Opening the app asks the network first. If that takes more than 2.5 seconds, fails or returns an error, the installed `index.html` opens. Only an install replaces that page, together with the files it needs.
- Closet and normalized context data stay local to the browser through `localStorage`; opt-in coordinates are sent directly to Open-Meteo and are never stored by Fit Roulette.

The v2.3.2 release uses service-worker cache `fit-roulette-v2.3.2`, synchronized with the visible app version. The cache includes the complete application shell. The service worker ignores cross-origin traffic and any URL containing latitude or longitude parameters.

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

The historical migration and static entry points route to the current checks by default. Set `FIT_ROULETTE_RUN_V133_HARNESS=1` only when intentionally examining the preserved v1.3.3 harness code. The picker is documented in `PICKER.md`; context architecture is documented in `CONTEXT_ENGINE.md`; Insights contracts and limitations are documented in `INSIGHTS.md`.

Release notes are maintained in `CHANGELOG.md`. Security controls, known limits and how to report a problem are in [SECURITY.md](SECURITY.md).

## Release Workflow

A pull request is the record of one independently reviewable outcome. Use a short imperative title and the [GitHub template](.github/pull_request_template.md). For CLI submissions, fill out a copy and pass it to `gh pr create --draft --base main --body-file <file>`. Keep evidence on the PR so another contributor can resume from GitHub.

**Trust the base.** Apply the owner's explicit directions and the review, permission and release rules already on the trusted base. Proposed changes cannot authorize their own merge or waive checks. If a guide is new, use the existing base instructions and the owner's directions. Escalate any expansion of authority to the owner.

1. **Prepare.** Use a task branch. Explain the problem, scope, acceptance test and what could break. Separate unrelated work. For cached changes synchronize `APP_VERSION`, HTML queries, `CACHE_NAME`, README and changelog. Documentation and tooling alone need no app version bump.
2. **Demonstrate.** Inspect the diff and run `npm run verify`. Include the result, a reproducible example, failures and remaining limits. For UI include synthetic visual evidence. Never publish private data. Push without force and open a draft. Link CI when available.
3. **Review.** Use one independent reviewer in a fresh context. Give them the PR, intended outcome and risks. Follow [REVIEW.md](REVIEW.md) from the base branch. Record the reviewer, full base and head SHAs, checks, findings and disposition on the PR. A bot comment or passing CI alone cannot clear a change.
4. **Resolve.** Push fixes without force. Preserve findings and show how to verify each fix. If either SHA moves, mark the verdict stale. Bring the branch up to date with main, review the delta in context and confirm fresh CI for the new comparison.
5. **Merge.** The owner grants standing authorization to mark ready and squash-merge within scope after independent review passes, blockers are resolved and required approvals and checks including CI verify pass. In the same operation immediately before merging, compare the live PR head and base with both reviewed SHAs. Independently require the current main tip (`git ls-remote origin refs/heads/main`) to equal the reviewed base and be an ancestor of the reviewed head. Abort on drift or missing evidence. Pin the merge with `gh pr merge <number> --squash --match-head-commit <reviewed-head>` or the API equivalent. Never bypass protections or push directly to main.
6. **Confirm.** Fast-forward local main. GitHub pins only the head, so check that the squash commit's parent equals the reviewed base and its tree equals the up-to-date reviewed head's tree. Verify the Pages build names the squash commit and compare served assets to Git. On any mismatch, report possible deployment immediately and investigate before claiming release. Use a corrective or revert PR for a regression. Record deployment and outstanding device checks on the PR. Personal JSON exports remain private and optional.

These are project choices informed by [OpenAI's review rules](https://learn.chatgpt.com/docs/third-party/github#customize-what-codex-reviews) and [Anthropic's review guidance](https://code.claude.com/docs/en/code-review-customize). They work with local review and the existing CI. No hosted review integration is required.
