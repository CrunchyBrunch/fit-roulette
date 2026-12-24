# Security

Fit Roulette has no server, account or password. Your closet stays in your browser. This page says what protects it, what does not, and how to report a problem.

## Report a problem

Use **Security → Report a vulnerability** on the [GitHub repository](https://github.com/CrunchyBrunch/fit-roulette/security). If that button is missing, open an issue that asks for a private contact and leave out the details. Never attach a real closet export. Only the current release gets fixes.

## What we protect

| Asset | Main threat | Control | Check |
| --- | --- | --- | --- |
| Closet, history and recovery originals | A shared backup file that carries code | All closet text is escaped before display. Imports are validated before anything is replaced. | A hostile backup is imported and every screen is opened, with the policy turned off |
| The same data | Code that gets into the page anyway | A Content Security Policy blocks inline scripts and other origins. Background requests can go only to this site and Open-Meteo. | Scripts, uploads and image beacons are attempted and must fail |
| Location | Leaks through storage, caches or links | Opt-in, rounded to two decimals, sent only to Open-Meteo without a referrer, never stored | Context Engine checks |
| The offline app | Another page taking its place in the cache | Only a good response for the app page is kept | Other pages are visited, then the app is opened offline |
| The release | A hijacked package or GitHub Action | The app ships no packages. Tooling is locked by hash, install scripts are off, actions are pinned to commits, CI is read-only and has no secrets. | Workflow and lockfile checks |
| Your computer during development | The preview server sharing other files | It listens only on this computer, stays in the project and refuses dotfiles | Traversal and malformed requests |

Run the checks with `node codex-tools/verify-fit-roulette-v2.3.1-security.js`. They are also part of `npm run verify`.

## Known limits

- **Shared address.** Browsers separate storage by host, not by folder. Every GitHub Pages site under `crunchybrunch.github.io` can read this app's storage. A script flaw in any of those sites could reach the closet, and the policy here cannot stop it. A dedicated domain would fix this. It would also start with empty storage, so export a backup first.
- **No response headers.** GitHub Pages does not let a site set them, so the policy is a `<meta>` tag. It cannot stop other sites from framing the app. Current browsers give a framed app separate storage, which limits what a frame could reach.
- **Navigation is not restricted.** The policy makes it hard for code to get in. Code that runs anyway could still send data by opening another address, which no policy can block here.
- **Inline styles are allowed.** The app draws garment colors with them. Images and connections are still restricted.
- **Backups are plain text.** Anyone who has the JSON file can read it.
- **The device.** Someone with your unlocked phone, or a browser extension you gave access to, can read the closet.

## Maintaining it

- Treat every backup field as hostile, including saved snapshots. Use `escapeHtml` or `escapeAttribute`.
- Do not add an origin to the policy without the owner's approval.
- Changing the inline script changes its hash. The security check prints the new one.
- Dependabot proposes tool updates a week after release. Review them like any other PR.
- On GitHub, keep these on: a ruleset for `main` that requires a PR and the `verify` check, Dependabot alerts, secret scanning with push protection, private vulnerability reporting, and required commit pinning for actions.
