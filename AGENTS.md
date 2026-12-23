# Working in Fit Roulette

## Scope and architecture
- Read `README.md` for the current release and workflow. This is a static, local-first vanilla HTML/CSS/JavaScript PWA; npm dependencies support verification only.
- Keep changes scoped to the requested feature or fix. Use a task branch in the current checkout; do not rely on the original author's Windows path.
- Read `CONTEXT_ENGINE.md` when changing weather, layers, compatibility, or generation; read `PICKER.md` when changing outfit choice, the on-device record or learned taste; read `INSIGHTS.md` when changing analysis or coverage.

## How work moves
- Use Current Focus, Next Milestone and owner direction on the [Fit Roulette roadmap](https://app.notion.com/p/3d80c88d6b908159abeccab87d029ae0). Daily Use Notes are candidates until promoted. Track outcome, owner, PR, blockers and next decision there.
- Give one writer one testable outcome. For substantial work, define scope, risks and acceptance evidence before editing. Work directly or use a relevant specialist when authorized. Respect model choices and messaging permissions.
- GitHub holds the decision record. Follow the [release workflow](README.md#release-workflow) and [PR template](.github/pull_request_template.md) for web, CLI and agent submissions. No specific chat, handoff form or external audit file is required.

## Code Review Rules
Read [REVIEW.md](REVIEW.md) from the trusted base. Review the complete change and verify findings against surrounding code.
- Block partial saves, loss of recovery originals or location leakage. A failed optional picker write must still allow the primary action.
- Block invented wear history or Insights writes. Suggestions stay in picker signals. History reflects explicit logs.
- Flag broken offline launches or upgrades. Confirm the cached app can reopen without network access and preserve saved data.

## Contracts to preserve

- `fitRoulette.v1` is the user-data key, independent of app release numbering. Preserve schema, import/export, recovery-original bytes, and transactional writes unless a schema change is explicitly requested.
- Unsupported future schemas, malformed data, and prohibited location fields must remain protected. Never overwrite recovery originals or partially save a failed import/edit.
- Generated/viewed/rerolled outfits are not logged use. History edits preserve identity, provenance, snapshots, and missing references according to the existing contracts.
- Tests use synthetic fixtures and isolated browser contexts. Never inspect or commit personal closet exports, browser storage, real coordinates, or location history.
- `fitRoulette.signals.v1` is the picker's own record. Never put suggestions in history, and never let a failure to write this record block wearing, editing or importing. It holds no location.
- Outfit changes must pass `verify-fit-roulette-v2.0-picker.js`. If a hard rule needs an exception, change the rule and `PICKER.md`, not the limit in the check.
- Learned taste stays behind its test. Do not turn it on by default or lower its bar without simulation evidence that it stays off for random choices.
- Keep weather opt-in and foreground-only. Preserve offline/permission-denied fallback, location minimization, and read-only Insights behavior.

## Verification
- Setup: `npm ci --ignore-scripts`, then `npm run verify:install` (installs Chromium/WebKit and Linux browser dependencies).
- Canonical gate: `npm run verify`. It syntax-checks app/tool JavaScript and runs every retained `verify-fit-roulette-*.js` entry point, including browser/offline checks. New verifiers matching that pattern join automatically.
- Missing browser prerequisites and failing checks are failures; report the command, cause, and any blocked validation. Do not weaken assertions to obtain green CI.
- Historical migration/static entry points run current checks by default. `FIT_ROULETTE_RUN_V133_HARNESS=1` is only for intentionally investigating the old harness, never the release gate.
- Browser automation does not prove physical iPhone Safari, installed-PWA, native picker, or safe-area behavior. Keep the README's physical-device acceptance gate explicit.

## Release authority
The owner grants standing authorization to route and carry out scoped technical work through reviewed PRs under the [release workflow](README.md#release-workflow). Personal exports are optional and must stay private. Respect existing approval boundaries.

## Optional brand assets

The [Fit Roulette brand handoff](design/brand/ADMIN_HANDOFF.md) contains the vector artwork, tokens and adoption notes. Admin chooses whether and when to use them.

## Design capabilities

- For meaningful UI work, start with `design/brand/`, the existing interface and the assigned roadmap scope. Use OpenAI `frontend-skill` for hierarchy and frontend quality, and Product Design's audit/design-qa skills for screenshot-backed flow and accessibility review. Use ideation for approved design exploration.
- Taste Skill (`design-taste-frontend`) is supplementary. Project brand, native HTML/CSS/JavaScript architecture, accessibility, performance and functional contracts take precedence over its landing-page defaults, font choices, motion, frameworks and generated palettes. Use the existing user-level installation. Review any script before execution and follow owner approval rules for new hooks, plugins, services or external data access.
- Inspect rendered screenshots in both themes at narrow mobile and larger widths, including enlarged text, keyboard focus and relevant empty/error states. Keep reduced motion, offline behavior and physical-device limits visible. Use synthetic data. Avoid generic styling and decorative complexity.
- Select capabilities appropriate to the task. Availability does not authorize a redesign or change roadmap priority. See the brand handoff for the installation review and adoption recommendations.
