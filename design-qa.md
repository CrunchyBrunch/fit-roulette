# Outfit Calendar visual check

All images use an isolated, synthetic wardrobe. These are captures from the app with the system font, reduced motion and a device scale factor of 1. Pixel dimensions equal the CSS viewport. The header, search field, calendar, selected date and first result were inspected together and at native size.

| Step | Evidence | Result |
| --- | --- | --- |
| 1. Open History | [Before](design/history/00-before.png) and [after](design/history/01-calendar.png), 393 × 852 light | The old list showed about three of 23 outfits. The new opening screen shows their most recent month, ordered colors, multi-log counts and a direct list switch. The first complete result takes more scrolling in calendar view. |
| 2. Choose a day | [September 21](design/history/02-day.png), 393 × 852 dark | Both outfits are distinct. Saved names and drawings remain legible. The date and count also appear in text. |
| 3. Find a combination | [Two filters](design/history/03-pair.png), 393 × 852 dark | Selecting the polo and boots returns three different outfits. Selected filters have text, a border and a removal control. |
| 4. Revisit a trip | [Travel controls](design/history/04-travel.png), 393 × 852 light | Tokyo is visible. The explanation distinguishes instants from fixed dates. The automated travel case also changes the date of a timed log. |
| 5. Move by keyboard | [Keyboard focus](design/history/05-keyboard.png), 320 × 852 light, 200% text | The focus ring on the 22nd is visible next to the logged 21st. Large controls wrap, leaving fewer weeks visible. |
| 6. Compare months and results | [Wide layout](design/history/06-desktop.png), 1100 × 880 dark | The month stays beside the list. The September grid shows two matching days. The third matching outfit is in August. |

## Findings and fixes

- The first desktop pass left the heading inset from the results. Aligned its edges with the workspace. The wide capture shows the correction.
- The first narrow capture clipped the prompt. WebKit also reported the month control wider than its label at 200% text. Shortened the prompt, constrained the native control and abbreviated the month where needed. The keyboard capture and layout tests confirm the fix.
- Selecting a piece initially focused the search input. Focus now moves to the view switch to avoid requesting a keyboard on touch screens.
- Retained the app's system typography, ink and teal actions, garment SVGs and rounded controls. The month uses short color strips only for single logs with known solid colors. The calendar button exposes the slot colors as text. Larger type uses additional vertical space. No external images or fonts are needed.

## Evidence limits

The local Chromium and WebKit checks cover focus movement, list and calendar navigation, search, empty results, travel dates and layout. No page errors appeared in these flows. Physical iPhone Safari, VoiceOver, native pickers, safe areas and installed-app updates and offline relaunch remain open. Synthetic examples cannot establish personal wardrobe speed or satisfaction.

final result: passed
