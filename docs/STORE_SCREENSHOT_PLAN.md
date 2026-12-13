# ViewGrid — Store Screenshot Strategy & Plan (1.1.0)

> **Target Stores:** Chrome Web Store & Firefox Add-ons (AMO)  
> **Standard Dimensions:** `1280 × 800` px (16:10 aspect ratio, 24-bit RGB PNG, EXIF/metadata stripped)  
> **Live Test Target:** `https://castpost.app/en` (`https://castpost.app/tr` for `workspace-tr.png`)  
> **Asset Locations:** `release/chrome-screenshots/` and `website/public/screenshots/`

---

## Screenshot Philosophy

Each store screenshot highlights one verifiable ViewGrid 1.1.0 capability rendered live against `https://castpost.app` without artificial mockups or unverified performance numbers.

---

## Core Store Screenshots (1.1.0)

### 1. Redesigned Multi-Viewport Workspace (`workspace.png`)
- **File:** `release/chrome-screenshots/workspace.png` (and `website/public/screenshots/workspace.png`)
- **Caption:** **"See every breakpoint at once."**
- **Summary:** Phone, tablet, laptop, and desktop layouts side-by-side in one browser tab on ViewGrid 1.1.0's redesigned canvas with zoom, pan, focus mode, and board controls.

### 2. Device on the Page Overlay (`page-overlay.png`)
- **File:** `release/chrome-screenshots/page-overlay.png` (and `website/public/screenshots/page-overlay.png`)
- **Caption:** **"Inspect a phone viewport right over the page."**
- **Summary:** Draggable on-page device overlay opened directly above the visited site (`Alt+Shift+D`, toolbar panel, or context menu) with tab-scoped framing rules and quick handoff to the full workspace.

### 3. Visual Comparison, Pixel-Diff & Annotations (`compare.png`)
- **File:** `release/chrome-screenshots/compare.png` (and `website/public/screenshots/compare.png`)
- **Caption:** **"Compare layouts and exported designs."**
- **Summary:** Dual-split slider, proportional curtain overlay, pixel-diff image export, screenshot annotation editor, and local PNG/SVG design overlays (no Figma API integration required).

### 4. Local Page Analysis & Reports (`local-analysis.png`, `seo-accessibility.png`, `reports.png`)
- **Files:** `release/chrome-screenshots/local-analysis.png`, `seo-accessibility.png`, `reports.png`
- **Caption:** **"Local loading, SEO, and axe accessibility checks."**
- **Summary:** Mobile and desktop checks run locally in the browser without external analysis APIs, with clear passed/manual/unknown states and per-section Markdown copy and download.

### 5. Responsive Findings & Inspector (`audit.png`, `inspector.png`, `light-mode.png`, `benchmark.png`)
- **Files:** `release/chrome-screenshots/audit.png`, `inspector.png`, `light-mode.png`, `benchmark.png` (device picker with 32 built-in devices and 5 presets; `website/public/screenshots/device-frames.png`)
- **Localized Workspace Views:** `workspace-tr.png` (Türkçe) and `workspace-no.png` (Norsk bokmål).
- **Caption:** **"Spot overflow, clipped text, and small tap targets."**
- **Summary:** Grouped findings with device measurements and element highlighting, Inspector panel controls, light/dark themes, and 32 built-in device profiles.

---

## Promotional Graphic Tiles (Chrome Web Store)

- **Small Promo Tile (`440 × 280` px):** `release/chrome-promos/small-tile-440x280.png`
- **Marquee Promo Tile (`1400 × 560` px):** `release/chrome-promos/marquee-tile-1400x560.png`
- Note: Promo tiles and video cover thumbnails are prepared separately by Sinan.

---

## Store Upload Checklist

1. [ ] Log in to [Chrome Web Store Developer Console](https://chrome.google.com/webstore/devconsole).
2. [ ] Select **ViewGrid** → upload `release/viewgrid-1.1.0-chromium.zip`.
3. [ ] Under **Store listing → Screenshots**, upload the updated `1280 × 800` screenshots from `release/chrome-screenshots/` (`workspace.png`, `page-overlay.png`, `compare.png`, `local-analysis.png` / `seo-accessibility.png`, `audit.png` / `inspector.png`).
4. [ ] Under **Store listing → Promotional tiles**, upload the updated tiles when ready.
5. [ ] Log in to [Mozilla Add-on Developer Hub](https://addons.mozilla.org/developers/).
6. [ ] Select **ViewGrid** → upload `release/viewgrid-1.1.0-firefox.zip` and `release/viewgrid-1.1.0-source.zip` for review, and update listing images from `release/chrome-screenshots/`.
7. [ ] Use the matching localized copy in [STORE_LISTINGS.md](STORE_LISTINGS.md), save, and submit.
