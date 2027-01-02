# The picker

How Fit Roulette chooses an outfit, where its numbers come from, and what is still unproven.

| File | Job |
|---|---|
| `garments.js` | Facts about clothes: warmth, true color, layer, what cannot stack |
| `stylist.js` | Scores every outfit, finds swaps, decides what to show next |
| `signals.js` | The on-device record, laundry, backup reminders, learned taste |
| `learn-worker.js` | Tests learned taste off the main thread |
| `art.js` | Draws garments and outfits as SVG |
| `context-engine.js` | `deriveDay` turns the hourly forecast into today's cold, warm, wet, snow and wind |

None of these, except the worker, touches the page, storage or the network on its own. The same inputs always give the same answer.

## How a day is chosen

1. **The day.** `deriveDay` reads the hours you will be out: 7 am to 9 pm, or the next four hours in the evening. It keeps the coldest and warmest feels-like temperature, and whether rain is likely (40% or more in any hour, or 1 mm).
2. **Hard rules.** These remove pieces. They are not scores.
   - Shorts need a high of 20 °C and a low of 14 °C. Athletic shorts are allowed down to a 7 °C high, or indoors.
   - Sandals need a warm, dry day.
   - A piece marked to avoid rain is out when rain is likely.
   - A sweater never goes with a hoodie, a flannel or another sweater. Two outer layers never stack.
   - Never-pair rules, bans, occasions and availability hold everywhere, including swaps.
   - If a rule would leave no top, bottoms or shoes at all, the picker uses what exists and says so on screen. The same goes for a belt that the only suitable bottoms, or the bottoms you choose, need.
3. **Layers.** A base, a mid layer and an outer layer. Extra pieces need a reason such as warmth, rain, wind or a user lock. One layer that comes close beats two.
4. **Scoring.** Every top, bottom, shoe and layer combination gets a score for color, dress level, pattern, warmth, rest since last worn, and your saved likes. Above 420,000 combinations it scores a shortlist of the best bases and reports `exact: false`.
5. **Belt, socks, accessory.** Chosen after the outfit is final, to match it.
6. **Asking again.** Outfits already shown today stay away until the others run out, and their pieces lose points, so the next outfit really differs. This holds after a reopen, a new hour, new weather, an undone log, a deleted piece or a wash. Changing the occasion starts over. So does changing the weather settings or the piece you keep, until the next reopen, hour or forecast.

Warmth is judged twice: with all layers on at the coldest hour, and with layers off at the warmest.

## Ordered layers

Keep a sweater and the picker can put it against the skin or over a tee. Keep a roomy overshirt and it can be a mid under a jacket or go over a flannel. The picker checks the saved roles and the combined bulk of **everything** underneath. Swapping, restoring a pending outfit and generating use the same order. If several orders work, the thinner base and then the thinner mid go first, with stable garment IDs breaking ties. A lone dual-role jacket or coat goes outside. Other lone mid/outer pieces default to mid.

| Type | Space used | Room underneath |
|---|---:|---:|
| Standard shirt | 1 | 1 |
| Flannel | 2 | 1 |
| Overshirt | 2 | 3 |
| Sweater or hoodie | 4 | 1 |
| Jacket | 4 | 5 |
| Coat | 6 | 6 |
| Other | 1 for Top, 2 for Layer | 5 |

These are relative design estimates. They encode examples such as a tee plus hoodie fitting under a jacket (1 + 4 ≤ 5). They do not measure a particular garment. A sweater still cannot go with a hoodie or flannel. Two jackets or coats cannot stack, even with custom roles. Duplicate sweaters, hoodies, overshirts and flannels cannot stack either. Use **Never Pair** to exclude a specific tight combination. Prefer Together cannot override a hard rule. A manual log can still describe what someone actually wore.

**When to change.** For the chosen outfit, compare up to four states each hour. Keep both layers, either one, or neither. Exclude banned combinations. On wet hours prefer the best rain protection available on the exposed layer. Use the warmth curve with personal and exposure adjustments, account for wind, charge one point per extra layer and five per change (nine to change underneath the same shell). Keep the cheapest route to each state and show only the changes in the winning route. This avoids repeatedly asking someone to change for small temperature swings. The times are approximate. No usable hourly forecast means no invented timeline.

**Precedents.** [REI](https://www.rei.com/learn/expert-advice/layering-basics.html) describes adjusting insulation separately from weather protection. [Patagonia](https://www.patagonia.com/shop/mens/jackets-vests/hard-shell/hooded/l) describes leaving space underneath shells. [Stylebook](https://www.stylebookapp.com/stories/classic_capsule.html) builds alternatives around one selected garment. [Layercast](https://apps.apple.com/us/app/layercast-what-to-wear-today/id6825788684) describes hourly changes. Those are workflow references. The room table, change costs and predictions here are Fit Roulette heuristics with no validation on real bodies.

## Where the numbers come from

| Number | Source | Confidence |
|---|---|---|
| Garment insulation (clo) | [ASHRAE 55 list in pythermalcomfort](https://pythermalcomfort.readthedocs.io/en/latest/documentation/clothing.html); coats and jackets from [Engineering Toolbox](https://www.engineeringtoolbox.com/clo-clothing-thermal-insulation-d_732.html) | Good for typical garments. Yours differ. |
| Clothing people wear at a given temperature | UTCI clothing model, [Havenith et al. 2012](https://link.springer.com/article/10.1007/s00484-011-0451-4) | Coefficients come from a secondary source. The paper itself was not readable here. |
| Upper limit on mild days | Heat balance for someone walking (2 met) | Derived for this app |
| Forecast fields | [Open-Meteo](https://open-meteo.com/en/docs) | Documented |
| Color, dress, rest and layer weights | Judgment, then tuned against the simulation | Not measured on people |

## The simulation

`codex-tools/simulate-outfits.js` wears the first suggestion every day for a year. Weather is real 2025 data for Chicago, Seattle, Phoenix and London ([Open-Meteo](https://open-meteo.com/), CC BY 4.0). Closets are made up. `verify-fit-roulette-v2.0-picker.js` repeats it for five closets, 7,300 days in all, and fails if a promise breaks.

Same closet and weather, one year. v1.6.5 was told each day's coldest temperature and whether it would rain.

| | v1.6.5 Chicago | 2.0 Chicago | v1.6.5 Seattle | 2.0 Seattle |
|---|---|---|---|---|
| Coat or jacket on freezing days | 98 of 132 | 132 of 132 | 27 of 40 | 40 of 40 |
| Warm enough at 10 °C or below | 110 of 219 | 219 of 219 | 187 of 236 | 236 of 236 |
| Shorts in the cold | 14 | 0 | 14 | 0 |
| Sweater with hoodie | 56 | 0 | 46 | 0 |
| Same shoes two days running | 50 | 1 | 42 | 0 |
| Median time per pick | 373 ms | 6 ms | 421 ms | 5 ms |

"Warm enough" means within 0.25 clo of the curve above, so that row partly tests the picker against its own target. The other rows do not. Times are from one Windows computer, and the old figure includes drawing the screen. Counts for 2.0 can shift by a day or two as weights change; the verifier holds the limits.

Speed in Chromium slowed 4x, with 60 pieces, 2,400 logs and a freezing day. This is a stress test, not an iPhone measurement.

| Median of 5 | v1.6.5 | 2.0 |
|---|---|---|
| Open the app | 1.9 s | 0.9 s |
| Show another outfit | 7.2 s | 0.14 s |

Rain-avoid shoes were worn on 51 wet Chicago days by both versions. In that closet, every Work shoe is marked to avoid rain. 2.0 says so on those days.

## The record

`fitRoulette.signals.v1` holds what was shown, worn, passed and why, swapped, or washed, plus the temperatures of the day. It holds no location. It keeps the last 2,500 events. Your closet and history stay in `fitRoulette.v1`, which is written only when you wear, edit, wash or import something. Backups carry the record as `pickerRecord`; older versions ignore it.

Settings shows one number: how many of the last 14 days you wore the first suggestion with one swap at most. The December audit set the bar at 10 of 14.

## Learned taste

It stays off until it earns its place. Each choice is predicted only from earlier choices, once by the standard picker and once with taste added. Taste switches on when it wins by more than chance explains (a score above 2.5 over at least 30 choices). It is tested again after every outfit you wear, on your last 300 choices, and can switch off.

Laundry and weather taps never count as taste. Outfits logged by older versions do not count either, because they mostly repeat that picker's habits.

In simulation (`codex-tools/simulate-taste.js`):

| Simulated person | Switched on | Liked their outfits more when on |
|---|---|---|
| Chooses at random, 180 people | 0 | – |
| Chooses at random, tested 10 times over 120 days, 100 people | 0 | – |
| Clear preferences, 60 days | 8 of 24 | 8 of 8 |
| Clear preferences, 120 days | 13 of 24 | 13 of 13 |
| Strong preferences, 60 days | 19 of 24 | 19 of 19 |

These people like and dislike things in the same terms the model uses. Real taste is messier, so expect weaker results.

"Too warm" and "too cold" also set a small personal offset, at most 0.2 clo. It needs at least four taps that mostly agree.

## Known limits

- No test has used a real closet, a real person's taste or a physical iPhone.
- The picker knows color names, not shades. Two "blue" shirts look the same to it.
- Dresses and one-piece outfits do not fit the model.
- Insights Coverage checks compatible stacks under preset conditions. It has its own counting budget and does not apply the hourly ranking.
- The drawing shows a garment's type, color and pattern. It is not a picture of your piece.
