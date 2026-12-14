# Testing Lantern on TV

TV is a first-class target from Phase 3 (see [DESIGN_PLAN.md §6a](DESIGN_PLAN.md)). This guide sets up the three
levels of TV testing, from quickest to most realistic. Every phase from Phase 3 on ends with a **remote-only
walkthrough** on level 2 or 3.

> **Important finding (Phase 0):** in upstream jellyfin-web, the TV layout always uses the **legacy** app.
> `LegacyLayoutModes` in `src/constants/layoutMode.ts` contains `LayoutMode.Tv`, so `layout-tv` never reaches the
> React/MUI "modern" shell. Making TV first-class means teaching the modern app shell to run in TV mode in
> Phase 2/3 (new `AppShell` + `useFocusable`), not just restyling the legacy TV pages.

## Level 1 — Browser in TV layout (every day)

1. Start the dev server: `npm start` and open <http://localhost:8080>.
2. Force the TV layout. Either:
   - **Settings → Display → Display mode → TV**, or
   - in the browser console: `localStorage.setItem('layout', 'tv'); location.reload();`
   (`localStorage.removeItem('layout')` returns to automatic.)
3. Set the viewport to **1920×1080** (Chrome DevTools → device toolbar → responsive, 1920×1080, zoom to fit).
4. **Put the mouse away.** Navigate only with arrow keys, `Enter` (OK) and `Backspace`/`Escape` (Back).
5. Optional: emulate a TV user agent (DevTools → Network conditions → custom UA containing `Web0S` or `SmartTV`) so
   `browser.tv` is detected as it would be on a set.

Checklist for each screen:
- Can every action be reached with arrows + OK + Back?
- Is the focused element always obvious from across the room?
- Does Back always go up one level, never out of the app unexpectedly?
- Does focus come back to where you were when you return to a page?
- Is anything interactive inside the 5% title-safe margin?

## Level 2 — TV emulator

| Platform | Emulator | How Lantern gets onto it |
|---|---|---|
| LG webOS | webOS TV SDK emulator (VirtualBox image from LG's developer site) | The webOS Jellyfin app loads the web client **from your server**, so point the emulator's app at a server serving Lantern (see "Serving Lantern from a test server" below). |
| Samsung Tizen | Tizen Studio TV emulator | The Tizen Jellyfin app **bundles** jellyfin-web at build time; build its package against Lantern's `dist/`. |

Emulators are slow and imperfect, but catch D-pad, media-key and old-browser-engine problems that desktop Chrome hides.

## Level 3 — Real TV (before every phase ends)

At least one real set, ideally an older/low-end one, because TV SoCs are much slower than any laptop.
Measure: focus-move response (target ≤ 100 ms), row scroll smoothness, time to first content on Home.

## Serving Lantern from a test server

Use a **separate test Jellyfin server**, not your main one.

```sh
npm run build:production
# then point the test server at Lantern's build, e.g. with the server's web-dir option:
#   jellyfin --webdir /path/to/lantern/dist
# or the JELLYFIN_WEB_DIR environment variable (Docker: mount dist over /jellyfin/jellyfin-web)
```

Any client that loads the web UI from the server (browsers, webOS app, desktop app) will then show Lantern.

## Remote-only walkthrough (exit criterion for Phases 3–5)

Using only the remote/D-pad: sign in → Home → open a library → filter and sort → open a movie → play → change
subtitles and audio → seek with trickplay → stop → open a series → pick a season and episode → resume → search for
a title → return Home. Any step that needs a mouse or gets focus lost is a blocker.
