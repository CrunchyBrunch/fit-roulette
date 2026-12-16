# Fit Roulette brand toolkit

**Version 1.0.0 · December 2, 2026**

Fit Roulette’s shirt, wheel and pointer are available as independent vector artwork. Use the transparent mark beside an existing product title, the horizontal lockup when the artwork supplies the name, and the square tile for launcher icons.

![Fit Roulette brand contact sheet with light, reversed, one-color, favicon and interface examples](previews/contact-sheet.png)

| Resource | Contents |
| --- | --- |
| [SVG masters](assets/svg/) | Transparent mark and horizontal lockup in four color treatments, an opaque app tile, and an optically simplified favicon. The lockup includes custom vector lettering. |
| [PNG exports](assets/png/) | Browser icons at 16 and 32 px, app tiles at 48, 180, 192 and 512 px. Each is rendered from its corresponding master. |
| [Color and layout definitions](tokens.json) | Versioned brand palette, semantic light and dark themes, typography and spacing. |
| [Optional CSS properties](tokens.css) | Matching custom properties under the `--fr-` prefix, scoped to `[data-fit-brand]`. |
| [Brand guidelines](BRAND_GUIDELINES.md) | Palette roles, contrast, sizes, spacing and background choices. |
| [Admin handoff](ADMIN_HANDOFF.md) | Independent adoption options and PWA integration considerations. |

## Choosing artwork

In `assets/svg/`, the filenames begin with `fit-roulette-`. Both `mark` and `lockup` have four suffixes. Use `light` on a light background, `dark` on a dark background, `mono` for solid black and `reverse` for solid white. The background remains transparent. For a browser tab, use `fit-roulette-favicon.svg` or its size-specific PNG. For a home screen, use `fit-roulette-app-tile.svg` or its PNG exports.

The SVGs open directly in a browser or vector editor. Every stroke, letter and shape is in the file. For a linked logo without adjacent text, give the link a destination-specific accessible name such as “Fit Roulette home.” Alongside a visible Fit Roulette heading, use empty alternative text on the image.

## Provenance

The December 2 review covered the local Fit Roulette checkout and its GitHub default branch. The 192 px icon and raster master matched their GitHub blobs byte for byte. The installed artwork depicts a light shirt and segmented wheel on a dark tile, with a coral sector and an overhead pointer. The old resizing script produces the 32, 180, 192 and 512 px delivery sizes from the raster master. The 1.0.0 artwork redraws the geometry, introduces custom horizontal lettering and supplies a favicon-sized construction. [Original artwork](https://github.com/CrunchyBrunch/fit-roulette/blob/main/icons/icon-main.png) · [Existing icon generator](https://github.com/CrunchyBrunch/fit-roulette/blob/main/codex-tools/generate-fit-roulette-icons.ps1)

The coral, paper and ink identity colors and both UI palettes come from the application. Its layout uses compact cards, a narrow mobile shell, an Inter/system sans stack and separate light and dark controls. The manifest declares the 192 and 512 px icons for general use. HTML references the 180 px Apple touch icon and 32 px favicon. [Application styles](https://github.com/CrunchyBrunch/fit-roulette/blob/main/styles.css) · [Manifest](https://github.com/CrunchyBrunch/fit-roulette/blob/main/manifest.json) · [HTML](https://github.com/CrunchyBrunch/fit-roulette/blob/main/index.html)

Reference Git blob IDs for this edition are `e8d1278aa06fd809616238870c8b9359234c540b` (raster master), `33d4f6404b056288217d23fff02222055625fe1f` (192 px icon) and `d4a30ccb267b7042cf88984c813652a2856546a8` (application CSS on GitHub).
