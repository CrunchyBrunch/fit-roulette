# Fit Roulette admin handoff

**Toolkit 1.0.0 · December 2, 2026**

The portfolio needed sharp artwork at sizes beyond the existing icon exports. This local toolkit gives Fit Roulette its own vector masters and preserves the established shirt, roulette dial, coral highlight and light/dark interface palette. The [contact sheet](previews/contact-sheet.png) shows the primary lockup, alternate treatments, tab sizes and an illustrative Generate header.

Fit Roulette Admin decides whether and when to adopt any part of this kit. Its version identifies the artwork independently of the PWA release number.

| Optional use | Asset and integration detail |
| --- | --- |
| App header | Use the 24 px or larger transparent mark beside the product heading. Give a decorative image empty alt text. Pick the background-appropriate variant for each theme. |
| README or release notes | Use the horizontal lockup on a solid background or supply light/dark sources in a picture element. Use a product-name alternative when the image stands alone. |
| Browser and PWA icons | Source 16/32 px favicons from the dedicated master. The 180 px opaque tile fits the existing Apple touch icon slot. The 192/512 px opaque tiles fit the current manifest’s `purpose: any` entries. |
| Social preview | Place the horizontal lockup on paper or ink and reserve the remaining room for the release headline. The sheet includes both background treatments. |
| UI theme or future release | Trial a single semantic pair using the opt-in CSS properties. Existing accent and status values are available in both themes. |

For a future icon release, use the project’s existing service-worker versioning and cache checks. The current icon generator resizes a single raster image, while this kit’s favicon has its own geometry. Preserve that difference in any future export process. A platform-specific maskable icon would need a separate safe-zone check. Confirm appearance in an installed PWA and on the target phone before making a release decision.

All artwork, exports, tokens and usage guidance travel together with this directory. The application can use a local copy of any asset. Start with the [inventory and provenance](README.md) or the [color and sizing rules](BRAND_GUIDELINES.md).

## Capability review — December 4, 2026

Existing user-level resources were reused.

| Resource | Verified availability | Intended use |
| --- | --- | --- |
| OpenAI Frontend Skill | Readable at `~/.codex/skills/frontend-skill/SKILL.md` | App hierarchy, spacing, restrained frontend polish within an assigned feature. |
| OpenAI Product Design | Plugin discovery reports installed and globally enabled. Cached version 0.1.56 contains audit, design-qa and ideation skills. | Screenshot-backed flow/accessibility review and scoped exploration for future Insights or History work. |
| Taste Skill | Version 2.5.1 is installed and enabled through the user marketplace. A user-level `design-taste-frontend` copy and legacy v1 copy also already exist. | Supplementary critique. Prefer the enabled current plugin and avoid loading multiple copies for one assignment. |

The installation guidance and existing manifests were checked against the [OpenAI frontend article](https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4), [Product Design source](https://github.com/openai/plugins/tree/main/plugins/product-design) and [Taste installation instructions](https://github.com/leonxlnx/taste-skill#install). No new installation, dependency, hook or permission was needed. Skill files are readable now. If automatic skill discovery in an existing chat omits them, start a fresh Codex session as Taste's instructions recommend.

Taste's executable surface includes Node scripts, browser subprocesses, screenshot/report writes, temporary-profile cleanup and a Stop-hook declaration. Photo/icon helpers can fetch remote assets. Its documented runtime requires Node 22+ and Chrome/Edge/Chromium, with optional ffmpeg. The installed manifest declares no connector capabilities. This review inspected the manifest, skill entry point and script operations, rather than providing a full security certification of the bundle. Use guidance selectively and review the exact helper and output/network scope before running it. Product Design can use connected design or hosting tools when the task authorizes them.

## Adoption priorities

The contact sheet preserves the shirt, wheel and coral accent and provides usable light/dark and small-size variants. Use it and the tokens as references during the current mobile Generate repair. Keep that repair focused on layout and scroll behavior.

For the planned Insights and History work, reuse semantic light/dark pairs, the existing system font stack, 52 px tap targets and 4 px spacing rhythm where they fit the design. Inspect rendered screens before accepting a change. Coral against paper is only 2.49:1, so it is unsuitable for small text or a sole control boundary. Use the supplied action/text pairs and non-color state cues.

The vector lockup is a useful candidate for future documentation artwork. Icon replacement belongs in a separately scoped release with service-worker cache checks and physical installed-PWA verification. The favicon has dedicated geometry and should retain its own export path. These opportunities do not change the roadmap order.
