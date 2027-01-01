---
name: store-assets
description: Regenerate the App Store and Google Play images in store-assets/ (screenshots for iPhone, iPad, Android phone and tablet, the Play feature graphic and Play icon) from the live app. Use when the user asks to regenerate, refresh or update store screenshots or store assets, or after UI changes that the store images should show.
---

# Regenerate the store images

The images are real screenshots of the app, captured by Playwright from the Vite dev server and then framed with headlines. All the code is in `scripts/store-assets/`.

## Run

```bash
pnpm store-assets              # everything, about 2 minutes
pnpm store-assets ios/iphone   # one set (matches the folder name)
pnpm store-assets extras       # only the feature graphic and Play icon
```

The script starts its own dev server on port 5288 and stops it when it finishes. To use a server that is already running, set `APP_URL`, for example `APP_URL=http://localhost:5173/ pnpm store-assets`.

In a cloud session, set `CHROMIUM_PATH=/opt/pw-browsers/chromium` to use the browser already there, and `STUB_AUDIO=1` if everyayah.com is blocked: the playing screens then use silent 6-second recitations.

On a fresh machine, run `pnpm install` and `pnpm exec playwright install chromium` first.

## Check the result

Open `store-assets/preview-all.png` with the Read tool and look at every slide. Watch for:
- a screen that didn't reach the right state, such as a sheet that didn't open or a Play button that wasn't pressed (`capture.cjs` prints the scene name and error when an action fails);
- an enlarged detail cropping the wrong part of the screen after a layout change, above all through a line of Quran text;
- the enlarged detail's own source showing twice, above or below it. (Text too long for its line stops the script with an error.)

Tell the user what changed and anything that looks off. Don't commit unless they ask.

## Where things live

| File | What it does |
| :-- | :-- |
| `run.cjs` | Entry point: starts the server, captures, composes, builds the preview |
| `capture.cjs` | `scenes`: the app state for each screen, seeded into localStorage (surah, range, mode, playlists, memorization), plus the clicks to make. |
| `compose.cjs` | `SLIDES`: order, file names, colour block (`theme`), headline (the two lines of `h`), subline (`p`), and the `detail` to enlarge, in CSS pixels of the phone (440x902) and tablet (834x1092) captures. `SETS` holds each store size's layout. It also draws the device frames, feature graphic and Play icon |
| `../mark.cjs` | The app's mark and its colours, shared with the app icons (`pnpm icons`) and the demo video |
| `overview.cjs` | Builds `preview-all.png` |

**Common edits:**
- Change a headline: edit `SLIDES` in `compose.cjs`.
- Change what a screen shows: edit its scene in `capture.cjs`.
- Add a slide: add a scene in `capture.cjs`, add its name to `SCENES` in `run.cjs`, and add an entry to `SLIDES`.
- If the app's localStorage keys or button labels change, update `capture.cjs` to match.

## Store rules the output keeps

- **Sizes:** iPhone 6.9" is 1320x2868, iPad 13" is 2064x2752, Android phone is 1080x1920, Android tablet is 1440x2560, the feature graphic is 1024x500, and the Play icon is 512x512.
- **Transparency:** screenshots and the feature graphic have no alpha channel (Apple rejects alpha). The Play icon is a 32-bit PNG with alpha.
- **Limits:** Google Play allows at most 8 screenshots per device.
- **Order:** Apple indexes caption text, and most shoppers see only the first 3, so the strongest ideas go first.
