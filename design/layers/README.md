# Layer Plan acceptance

A synthetic six-piece closet starts at 27°F, warms to 72°F and ends at 61°F with rain. The original [Today screen](01-before.png) listed everything with a weather sentence. The new plan shows when to change.

| Step | What to check | Capture |
|---|---|---|
| 1 | Open Today. Wear it stays one tap away. | [Today](01-today.png) |
| 2 | Open Layer plan. The tee, hoodie and shell appear in dressing order. | [Morning](02-morning.png) |
| 3 | Select 11 AM. The drawing sheds both layers, now listed under Carry. | [Midday](03-midday.png) |
| 4 | Select 4 PM. The rain shell comes back over the tee. | [Rain](04-rain.png) |
| 5 | Focus a change with the keyboard. At 320 px with 200% text, scroll down for the full list. | [Large text](05-large-text.png) · [Desktop](06-desktop.png) |
| 6 | On a fresh setup, open Add weather to allow automatic forecasts. | [Opt-in](07-opt-in.png) |

The preview has no write action. Escape returns to Layer plan. A long stack used to risk clipping controls in a fixed-height area. Today grows to fit the list. The narrow sheet reflows to keep Done legible. The larger text case requires vertical scrolling.

Run `node codex-tools/verify-fit-roulette-v2.3-ui.js` with `FIT_ROULETTE_LAYER_EVIDENCE` set to an output directory for the current Chromium captures. The 2.2 baseline uses the same fixture. Both Chromium and WebKit run the interaction checks in temporary contexts. They use simulated weather and permissions. No personal data, live coordinates, native screen reader, installed upgrade or real garment fit is represented here.
