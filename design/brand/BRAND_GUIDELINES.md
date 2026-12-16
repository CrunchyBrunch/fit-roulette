# Fit Roulette brand guidelines

**Version 1.0.0**

The shirt identifies the closet. The wheel and stationary pointer describe selecting an outfit. One coral sector supplies movement while the shirt remains the largest uninterrupted shape. A gap between the collar and the pointer keeps both legible as the artwork shrinks.

## Logo and spacing

The [horizontal lockup](assets/svg/fit-roulette-lockup-light.svg) is the primary signature. Its compact lettering shares the wheel’s round shoulders and the shirt’s square hem. The capital F and R preserve the two words at small sizes. Use the [standalone mark](assets/svg/fit-roulette-mark-light.svg) when the name is already present.

| Use | Minimum displayed size | Placement |
| --- | --- | --- |
| Transparent mark | 24 × 24 CSS px | Leave at least one eighth of the mark’s width around its box. Allow 8 px at a 64 px mark. |
| Horizontal lockup | 144 CSS px wide | Preserve its full viewBox and proportions. Leave one eighth of the mark’s height on every side. |
| Favicon | 16 × 16 px | Use the dedicated favicon at 16 and 32 px. A continuous rim and coral pointer simplify the original dial. |
| App tile | 48 × 48 px | Use the opaque square master. The outer margin allows launcher rounding. |

Center the mark against the title’s visible line box. Scale the entire asset at one ratio and retain the supplied gap between symbol and lettering. Give busy imagery a solid paper or ink field beneath the artwork. The black and white variants suit single-ink reproduction.

## Palette

| Role | Swatch | Use |
| --- | --- | --- |
| Primary neutral | Ink `#19191C` | Shirt, wheel and name on light backgrounds. Ground for the app tile. |
| Primary neutral | Paper `#FFF9F2` | Reverse artwork and warm identity surfaces. |
| Primary accent | Coral `#F47E70` | Selected wheel sector, favicon pointer and occasional highlights. |
| Secondary accent | Teal `#18786F` | Light-theme actions and links. |
| Secondary accent | Mint `#4FB2A7` | Dark-theme actions and links. |

The interface has its own working neutrals. Light canvas, surface and text are `#F7F8F5`, `#FFFFFF` and `#15171C`. Dark equivalents are `#101316`, `#181C20` and `#F3F6F5`. The semantic sets also define muted copy, dividers, strong actions, success, danger and information. Closet-item swatches remain separate product data.

## Readability

| Pair | Contrast |
| --- | --- |
| Ink / paper | 16.78:1 |
| Coral / ink | 6.74:1 |
| Coral / paper | 2.49:1 |
| White label / light teal action | 5.31:1 |
| Dark label / mint action | 7.33:1 |
| Muted copy / canvas, light and dark | 5.06:1 and 8.11:1 |

Use ink for small text on paper or coral. Coral on paper works as a decorative sector, with the pointer and shirt carrying recognition. Use the semantic action pair for interactive controls. Give selected, successful or failed states a text label, icon or shape as well as color. Subtle divider colors are suited to decorative separation. Controls that depend on an outline need a higher-contrast boundary.

## Typography and rhythm

Retain the app’s locally available Inter/system sans stack. It resolves to the platform sans when Inter is absent. Body copy starts at 16 px with 1.45 line height. Short headings use a 1.1 line height and bold weight, with the existing compact uppercase eyebrow where it identifies context. Start layout spacing on a 4 px grid and preserve the app’s generous 52 px tap target and 8 px control radius. The horizontal logo supplies its own lettering and needs no font installation.

## Using tokens

The JSON file is the source for plain values. Its `palette`, `themes.light`, `themes.dark`, `typography` and `layout` groups map to the accompanying CSS properties. To try the CSS, load it in an independently approved component and place `data-fit-brand` on its root. For a manual theme, add `data-theme="light"` or `data-theme="dark"` to that same element. With automatic mode, omit `data-theme` and the CSS follows the device preference. A button can use `var(--fr-action)` with `var(--fr-on-action)`.
