# Lantern — Design Plan

Status: Phases 4 and 5 merged to `main` (Phase 5: mini-player, Now playing and queue, video controls, remote and media keys); Phases 3, 4 and 5 awaiting TV-rig walkthrough · Repo: https://github.com/josh-Bernstein57/lantern · Based on upstream `jellyfin-web` 13.0.0 (commit `3bd64bb1`, 2026-12-14)

**Lantern** is an independent fork of `jellyfin-web`. It aims to give Jellyfin's web client a modern, cohesive, cinematic UI while
staying compatible with stock Jellyfin servers and staying close enough to upstream
to keep pulling in fixes.

---

## 1. Where the UI is today

Findings from reading the codebase, so the plan targets real seams instead of a rewrite:

| Area | Current state | Implication |
|---|---|---|
| **App shells** | `src/apps/` has `modern` (React + MUI), `legacy` (jQuery-era controllers + HTML templates), `dashboard`, `wizard`. | The "modern" shell exists but most content pages still render legacy HTML inside it. |
| **Routing** | `apps/modern/routes/asyncRoutes` (React pages: home, libraries, search, preferences…) and `legacyRoutes` (item **details**, **list**, **queue**, lyrics, login, server select, several preference pages). | The pages users see most — item details, login, play queue — are still legacy. |
| **Biggest legacy files** | `legacy/controllers/itemDetails/index.js` (~2.2k lines), `playback/video/index.js` (OSD, ~2.1k), `list.js` (~1.3k), `components/cardbuilder/cardBuilder.js` (~1.3k), `scripts/libraryMenu.js` (~870). | These are the five files that define the "feel" of the app. Replacing them is most of the visual win. |
| **Custom elements** | `src/elements/emby-*` (button, tabs, scroller, slider, select, input, toggle…) styled with SCSS. | Two component systems co-exist: `emby-*` and MUI. Visual inconsistency comes from here. |
| **Theming** | MUI 6 theme with CSS variables (`cssVarPrefix: 'jf'`, `[data-theme]` selector) in `src/themes/_base/theme.ts`; 10 color schemes; legacy SCSS themes in `src/themes/*/theme.scss`. | Good foundation: tokens can be defined once in the MUI theme and exposed as `--jf-*` vars to legacy SCSS. |
| **Styles** | 116 SCSS files; global sheets in `src/styles/` (`site.scss`, `librarybrowser.scss`, `videoosd.scss`…). | Lots of global CSS; new components should be scoped (Emotion/`sx`) and legacy sheets retired page by page. |
| **Layout modes** | `components/layoutManager.js` switches desktop / mobile / TV (`layout-tv`) with spatial focus (`focusManager.js`). | TV/remote navigation must keep working; every new component needs a focus story. |
| **Data** | `@jellyfin/sdk` + TanStack Query already used by modern routes; legacy uses `jellyfin-apiclient`. | New screens use SDK + React Query hooks only. |

## 2. Goals and non-goals

**Goals**
1. A single, coherent design system: one set of tokens, one component library (MUI themed), no visible seams between "old" and "new" pages.
2. Content-first, cinematic browsing: big artwork, backdrops, hero areas, less chrome.
3. Fast and fluid: skeletons instead of spinners, image blurhash placeholders (already a dependency), 60fps transitions, virtualised long lists.
4. First-class on every form factor: phone (bottom nav, thumb reach), desktop (slim top bar), TV (10-ft UI, D-pad focus).
5. Accessible by default: WCAG 2.2 AA contrast, visible focus, keyboard and screen-reader support, reduced-motion support.

**Non-goals (for now)**
- No server changes; the fork must work against an unmodified Jellyfin server.
- No dashboard/admin redesign in the first pass (it is already mostly React/MUI and rarely used).
- No new playback engine; the player internals (`components/playback`, hls.js, etc.) stay, only the OSD UI changes.

## 2a. Look and feel: Netflix-style, Lantern's own brand

**Decided (Phase 2):** Lantern follows the layout and feel of Netflix's apps, the streaming conventions people
already know, while keeping its own identity.

| Adopt (common streaming patterns) | Don't copy (Netflix's own marks and trade dress) |
|---|---|
| Dark, artwork-first screens with almost no chrome | The Netflix name, the "N" logo or anything resembling them |
| Full-bleed spotlight ("billboard") at the top of Home with title art, a bold Play button and More info | Netflix red as the brand colour (Lantern keeps its amber brand and blue accent, §4.1) |
| Horizontal rows of wide (16:9) thumbnails as the main browse unit; posters where artwork needs it | The Netflix Sans typeface (Lantern uses Noto Sans) |
| Desktop: slim top bar with text links over the spotlight, turning solid on scroll; "Browse" menu on narrow windows | "N SERIES"/"TOP 10" badge designs, sounds, intro animation, marketing copy |
| Desktop cards that grow on hover and open a preview with quick actions (Phase 3) | Screens traced from screenshots: layouts are rebuilt from Lantern tokens and components |
| Phone: bottom tabs; TV: left icon rail that expands on focus, spotlight that follows the focused card | |
| "Who's watching?" user picker (maps onto Jellyfin users), My List (maps onto Favourites) | |

Netflix features that need server data Jellyfin doesn't have (e.g. global popularity "Top 10") are out of scope;
equivalents use what the server provides (recently added, next up, favourites, genres).

## 3. Design principles

1. **Artwork is the interface.** Chrome recedes; posters, backdrops and logos carry the hierarchy.
2. **One action, one place.** Primary action (Play/Resume) is always the most prominent element on a screen.
3. **Calm motion.** Short, purposeful transitions (150–250 ms, standard easing); nothing animates without a reason; honour `prefers-reduced-motion`.
4. **Progressive density.** Comfortable by default, with a user "density" setting (comfortable / compact) instead of per-page hacks.
5. **Same component, every layout.** Components adapt to desktop / mobile / TV via props and container queries, not separate implementations.

## 4. Design system

All tokens live in the MUI theme (`src/themes/_base/theme.ts`) and are emitted as `--jf-*` CSS variables so legacy SCSS can consume them during the transition.

### 4.1 Color
- **Surfaces as elevation steps**, not borders: `bg.base` (#0b0b0f), `bg.raised` (+4% lightness), `bg.overlay` (+8%), `bg.scrim` (black @ 60–80% for text over art).
- **Launch with two schemes: Dark (default) and Light.** Both are designed together and contrast-checked against every surface step, rather than spreading effort across all 10 current schemes.
  - The other 8 schemes (Apple TV, Blue Radiance, Purple Haze, WMC, 4× Catppuccin) stay in the codebase untouched (keeps upstream merges clean) and keep working for legacy pages while the "New interface" flag is off, but are hidden from the theme picker in the new UI.
  - Users with a hidden scheme selected fall back automatically: Catppuccin Latte → Light, everything else → Dark. Their saved setting is not overwritten, so it returns when that scheme is re-added.
  - All token names are scheme-agnostic so other schemes can be re-added later as pure token mappings (see Phase 7).
- **Accent**: keep Jellyfin blue-to-purple identity as the default accent in both schemes.
- **Dynamic accent (opt-in):** derive an accent from the current item's backdrop (via the blurhash/average color) on details and now-playing screens.
- Text: `text.primary` / `text.secondary` / `text.disabled` with AA contrast checked against every surface step.

### 4.2 Typography
- Keep Noto Sans (CJK coverage is already bundled) but add a clearer type scale: Display (hero titles) · H1–H4 · Body L/M/S · Label · Caption, defined in `rem` with fluid sizing (`clamp()`) for TV.
- Tabular numerals for runtimes, timestamps, progress.

### 4.3 Spacing, shape, elevation
- 4-px spacing grid. **Decided in Phase 1:** MUI's `spacing` unit stays 8px so existing `sx` layouts don't move; use half-steps (`1.5` = 12px) for 4px increments.
- Radius scale: `sm 6 / md 10 / lg 16 / pill`. Posters use `md`.
- Elevation through surface color + soft shadow; no hard 1-px dividers except in dense lists.

### 4.4 Motion
- Tokens: `duration.fast 120ms`, `duration.base 200ms`, `duration.slow 320ms`; `easing.standard`, `easing.emphasized`.
- Shared-element style transition from card → details hero (View Transitions API where supported, cross-fade fallback).

### 4.5 Iconography
- Standardise on one icon set (`@mui/icons-material`, Rounded variant) and retire `material-design-icons-iconfont` usage as pages migrate.

## 5. Core components

Build these in `src/components/ui/` (new), each with desktop / mobile / TV focus behaviour and a test:

| Component | Replaces | Notes |
|---|---|---|
| `MediaCard` (poster, landscape, square, circle/person) | `cardbuilder/cardBuilder.js` | Blurhash placeholder, progress bar, watched badge, hover/focus scale, overflow menu, multi-select. |
| `MediaRow` (horizontal shelf) | `emby-scroller` + `homesections` | Snap scrolling, arrow buttons on desktop, D-pad on TV, virtualised. |
| `HeroBanner` | home "featured"/backdrop | Rotating spotlight with logo art, Play / More info. |
| `MediaGrid` | `list.js`, library tab grids | Virtualised grid, sticky filter/sort bar, A–Z jump rail. |
| `FilterBar` / `SortMenu` | `filterdialog`, `filtermenu`, `alphaPicker` | Chips + bottom sheet on mobile. |
| `ActionBar` | detail-page button rows | Primary Play/Resume + secondary icon actions. |
| `NowPlayingBar` | `nowPlayingBar/nowPlayingBar.js` | Mini-player that expands into full-screen now playing. |
| `PlayerOSD` | `playback/video/index.js` UI | Auto-hiding overlay, scrubber with trickplay thumbnails, chapter markers, track/quality sheets. |
| `AppShell` (side rail / bottom nav / TV rail) | `scripts/libraryMenu.js`, `AppToolbar`, `drawers` | One navigation model across layouts. |
| `Sheet` / `Dialog` | `actionSheet`, `dialogHelper` | Bottom sheet on mobile, centered dialog on desktop. |
| Form primitives | `emby-input/select/toggle/checkbox/slider` | Thin wrappers over themed MUI inputs. |

## 6. Screen-by-screen redesign

**Navigation shell.** Desktop: slim top bar with the logo and text links (Home, Search, libraries, Favorites), search/user/settings at the end; it lays over the spotlight with a dark scrim and turns solid on scroll, and folds the links into a "Browse" menu on narrower windows (built in Phase 2). Mobile: bottom navigation (Home, Search, Libraries, Me) with the mini-player docked above it. TV: left icon rail that expands over the page on focus.

**Home.** Netflix-style billboard spotlight (resumable or recently added item; muted trailer where the item has a local trailer, falling back to the backdrop) → "Continue watching" → "Next up" → per-library "Recently added" shelves, mostly as rows of wide thumbnails. On desktop, hovering a card for ~400 ms grows it into a preview with Play, My List, played and More info. Users can reorder/hide shelves (maps onto existing home-section display preferences, so it stays server-compatible).

**Library.** Sticky header with library name, view toggle (grid/list), sort, filter chips; virtualised `MediaGrid`; A–Z rail; tabs (Movies / Collections / Genres…) become a segmented control.

**Item details** (highest-impact page). Full-bleed backdrop with gradient scrim, logo or title, metadata line (year · rating · runtime · resolution/HDR/audio badges), `ActionBar`, overview with "more". Below: seasons/episodes (episode list with thumbnails and progress), cast row, "More like this", extras, media info in a collapsible panel.

**Search.** Instant results as you type, grouped by type, with recent searches and genre shortcuts when empty.

**Player.** Minimal OSD: title top-left, controls bottom, large scrubber with trickplay previews and chapter ticks, skip-intro/credits button (when segments exist), side sheet for audio/subtitles/quality/speed. Music: full-screen now playing with blurred artwork background and lyrics panel.

**Login / server select.** Centered card over a blurred backdrop, user avatars as large tappable tiles, Quick Connect visible as a first-class option.

**Preferences.** Single settings page with left-hand section list (desktop) / drill-down (mobile); live preview for theme and density.

## 6a. TV (10-foot) experience — first-class from Phase 3

TV is a launch target alongside desktop and mobile, not a later pass. Where this web client runs on TVs: the browser `layout-tv` mode (`components/layoutManager.js`) and the webOS / Tizen apps that wrap jellyfin-web. Each Browse/Details/Playback phase ships for all three layouts at once.

**Layout & sizing**
- Design at 1920×1080 with a 5% title-safe margin on every edge (~96 px horizontal, ~54 px vertical); nothing interactive inside the margin.
- Type scale bumps via a `tv` theme variant: body ≥ 24 px, row titles ≥ 32 px, hero title ≥ 64 px. Minimum focus target ~ 80 px tall.
- No hover-only affordances, no tiny icon buttons, no dense lists; TV always uses the "comfortable" density.

**Focus & navigation**
- One spatial-navigation model for all new components: a `useFocusable` hook built on (or wrapping) the existing `focusManager.js`, so legacy and new pages behave the same with a remote.
- Focus is always visible: scale (1.05–1.08) + accent outline/glow + raised shadow, animated at `duration.fast`. Never rely on colour alone.
- Predictable D-pad rules: rows scroll horizontally and keep the focused card at a fixed anchor column; Up/Down moves between rows and **remembers the last column per row**; Back always goes up one level (close sheet → leave page → open rail), never exits unexpectedly.
- Left from the first column opens the nav rail; the rail collapses to icons when focus leaves.
- Focus restoration: returning to a page puts focus back on the item you came from.

**Screens on TV**
- **Home:** hero spotlight fills the top ~60% and updates its backdrop as you move along the first row (debounced ~300 ms); rows below.
- **Details:** Play/Resume is focused on arrival; seasons are a horizontal tab row, episodes a horizontal row of landscape cards.
- **Library:** grid with an on-screen A–Z rail reachable by Left; filters/sort open as a side sheet.
- **Search:** on-screen keyboard grid plus voice-friendly input (the platform IME where available) with results to the right.
- **Player:** OSD appears on any key; Left/Right seeks with accelerating steps and trickplay preview; Up opens track/quality sheet; Down shows chapters; OK toggles pause. Media keys (play/pause/stop/ff/rw) handled everywhere.

**Performance on TV hardware**
- TV SoCs are slow: cap simultaneous animations, avoid `backdrop-filter` blur on TV (use pre-blurred/scaled images), keep rows virtualised, request images at TV-appropriate sizes, and target ≤ 100 ms focus-move response.

## 7. Technical approach

1. **Strangler pattern, page by page.** Keep `legacyRoutes` working; move a route from `legacyRoutes/*.ts` to `asyncRoutes/*.ts` only when its React replacement reaches parity. Never big-bang.
2. **Tokens first.** Phase 1 lands tokens in the MUI theme and maps legacy SCSS variables onto `--jf-*` so old pages immediately look closer to new ones.
3. **Data layer.** New screens use `@jellyfin/sdk` + TanStack Query hooks (pattern already in `apps/modern/features/libraries/hooks`). No new `jellyfin-apiclient` usage.
4. **A way out.** Until Phase 10 the new pages sat behind a switch ("Lantern interface"). Now they are the interface; the previous one remains as a layout (Settings → Display → Layout → "classic interface"), per device.
5. **Independent fork that still tracks upstream fixes.** The fork is developed independently; nothing is planned to be contributed back. To keep receiving upstream bug fixes, translations, playback fixes and support for new server versions:
   - Remotes: `origin` = the fork, `upstream` = `jellyfin/jellyfin-web`. The fork's own default branch is `main`; upstream's `master` is never committed to directly.
   - **Merge** (not rebase) `upstream/master` into a `sync/upstream-YYYY-MM-DD` branch on a regular cadence (every 2 weeks, plus immediately for security fixes), resolve conflicts there, then merge to `main`. Rebasing published history would break everyone tracking the fork.
   - Put new code in new directories (`src/components/ui/`, `src/apps/modern/routes/...`); touch upstream files only where needed and log each one in `CHANGES-FORK.md` so merge conflicts are predictable.
   - Once a legacy page is fully replaced and the flag is removed (Phase 6), the fork may delete that upstream code; from then on, upstream changes to it are ignored and only behaviour fixes are ported by hand.
   - Not bound by upstream conventions (PR rules, Weblate workflow, style choices) for fork-only code, but keep upstream's lint/test setup so merges stay safe.
6. **Licensing.** jellyfin-web is GPL-2.0-or-later, so the fork is too: keep `LICENSE` and existing copyright notices, publish source for any build you distribute, and mark modified files as changed (`CHANGES-FORK.md` covers this).
7. **Quality gates.** Existing lint/stylelint/vitest stay green; add Storybook (or Ladle) for the component library, visual-regression snapshots, and axe accessibility checks in CI.
8. **Performance budget.** LCP < 2.0 s on home over LAN, no layout shift on cards (fixed aspect ratios), lists virtualised above ~100 items.

## 7a. Branding — Lantern

The name comes from the *magic lantern*, an early image projector: warm light in a dark room, which matches the dark-first, cinematic, living-room direction.

**Identity**
- Name: **Lantern**. Tagline direction: "A modern client for your Jellyfin server."
- Icon: a simple lantern/light-beam glyph that reads at 16 px (favicon) and 512 px (TV launcher), with a monochrome variant for the TV rail and notifications.
- Brand accent: a warm amber glow used sparingly (logo, focus glow on TV, loading states) alongside the default blue-purple UI accent — final palette decided in Phase 1.

**Relationship to Jellyfin (trademarks)**
- Lantern must not use the Jellyfin name or logo as its own branding, or imply it is official.
- Describing compatibility is fine and helpful: "works with Jellyfin servers", "a fork of jellyfin-web". Strings like "Jellyfin server" in login/server-select stay, because that is what the user is connecting to.
- README states it is an unofficial, independent fork, links to upstream, and keeps the GPL notice.

**What to rename** (Phase 0)
| Where | Today | Change to |
|---|---|---|
| `package.json` `name` / `description` | `jellyfin-web`, "Web interface for Jellyfin" | `lantern-web`, "Lantern — a modern client for Jellyfin servers" |
| `src/manifest.json` `name` / `short_name` / `description` | "Jellyfin", "The Free Software Media System" | "Lantern" / "Lantern" / tagline |
| `src/index.html` `<title>`, `application-name` | "Jellyfin" | "Lantern" |
| Favicons / touch icons in `src/index.html` | from `@jellyfin/ux-web/favicons` | Lantern icons in `src/assets/img/brand/` |
| Logos in header/login/splash | from `@jellyfin/ux-web` | Lantern logo |
| `src/components/apphost.js` `appName` | "Jellyfin Web" | "Lantern" (this is the client name shown in the server's Devices/Activity list) |
| UI strings in `src/strings/*.json` (21 in `en-us.json` mention Jellyfin) | "Jellyfin" | **No change needed:** on review, every one refers to the server, not the app |

Keep these renames in a small number of files and list them in `CHANGES-FORK.md`; they will conflict on almost every upstream merge, so resolving them should be routine.

## 8. Roadmap

| Phase | Scope | Exit criteria |
|---|---|---|
| **0 · Setup** ✅ *(mostly done)* | Fork ✅, Lantern rename and placeholder icon (§7a) ✅, CI on fork ✅, Storybook ✅, `CHANGES-FORK.md` ✅, TV testing guide ✅ ([TV_TESTING.md](TV_TESTING.md)), Synology server setup ✅ ([deploy/synology](../deploy/synology/README.md)). Remaining: run it on a real server; TV emulator/device. | `npm start` runs against a real server; CI green; app loads on the TV rig. |
| **1 · Foundations** ✅ *(branch `phase-1/foundations`)* | Tokens (`src/themes/lantern/tokens.ts`), type scale, new Dark + Light schemes, fallback for hidden schemes, icon set, motion tokens, legacy SCSS mapped to tokens. | Every existing page picks up the new palette/type without layout changes, in both Dark and Light, with AA contrast. |
| **2 · Components** ✅ *(branch `phase-2/components`)* | `MediaCard` ✅, `MediaRow` ✅, `MediaGrid` ✅ (virtualised `VirtualMediaGrid` added in Phase 3), `Sheet` ✅, form primitives ✅ (themed MUI inputs), `AppShell` ✅ (Netflix-style top bar, bottom tabs, TV rail), `useRovingFocus` D-pad hook ✅ (works with the app's spatial navigation), `tv` theme variant ✅. | Components in Storybook with desktop/mobile/TV stories, a11y checks and D-pad focus tests. |
| **3 · Browse** *(branch `phase-3/browse`)* | "Lantern interface (beta)" flag ✅ (Settings → Display, per device; turns TV over to the modern app), new shell ✅ (libraries from the server, existing SyncPlay/cast/search/user buttons), Home ✅ billboard + rows in the user's Settings → Home order (Continue watching/listening/reading, Next up, My List, Recently added per library, My Media), Library ✅ (`VirtualMediaGrid`: only rows near the screen render, D-pad moves through the whole list at any speed, Home/End jump; the existing toolbar keeps sort, filters, paging and list view), Search ✅ (one large field, suggestions with artwork before typing, a row per kind of result, scoped to a library when opened from one), TV rail ✅ (entering it no longer moves the page; Right goes back to the card you came from), Live TV ✅ (links to Programmes/Guide/Channels/Recordings/Schedule/Series, then an On Now row with air time, channel and how far through each programme is; Active Recordings row with a red dot; both refresh every minute and only show with Live TV access), hover previews ✅ (desktop mouse only, after 0.4 s: wide artwork, Play/Resume, My List, played, More info, ⋮ menu, facts and synopsis; kept inside the window; closes on leave, scroll or Escape). Lantern cards don't yet support multi-select (the legacy Select mode). Desktop, mobile **and TV**. | Feature-flagged; parity with legacy home sections and filters; full remote-only walkthrough passes on the TV rig. |
| **4 · Details** *(branch `phase-4/details`)* | React item-details page (movies, series/seasons/episodes, music albums/artists, people) for all three layouts. `details` route moved to `asyncRoutes` ✅: with the flag on, films, episodes and other videos get Lantern's page ✅, everything else keeps the existing page until its slice. Films and episodes ✅: full-bleed artwork with logo, facts line (years, age rating, length, community and critics ratings, 4K/HD, HDR/Dolby Vision, 5.1/7.1/Atmos, ends at), Play/Resume, Start over, Trailer, My List, watched and ⋮ menu; version, audio and subtitle pickers that Play uses; synopsis with Show more, credits and genre/studio links; rows for the rest of the season, cast, guest stars, extras and More like this. The page is always dark, like a cinema, whatever the scheme. On TV, Play has focus on arrival (also after Back, when the page opens at the top), the artwork stays put while focus is in it, and Up/Down stay on the page. Shows and seasons ✅: one page for both (a season's link opens its show on that season); Play/Resume goes to the next episode ("Resume S1 · E3", with its progress), Shuffle; number of seasons in the facts; season buttons (specials listed but not counted), opening on the season asked for, else the next episode's, else the first real one; episodes as a list with still, number, name, length and synopsis on desktop and phones, as a row of cards on TV; the last season's episodes stay on screen while the next loads. Albums and artists ✅: one music page; cover (square) or photo (round) beside the name over the artist's backdrop, or a blurred copy of the cover; album artists as links; year, number of songs and total length; Play, Shuffle, My List, ⋮ (with Instant mix). Albums: track list (number, name, guest artists, length, own ⋮ menu; picking a track plays the album from it; a heading per disc), then More from the artist and More like this. Artists: biography, Albums (newest first), Appears on, More like this. Cards without artwork show a note or a person rather than a film. People ✅: round photo, born, died with age, birthplace, biography; films, shows, and episodes of shows not already listed (guest spots), newest first; My List and ⋮ (nothing to play, so on TV the first button takes focus). Still on the existing page: collections, playlists, single tracks, books, photos, channels and programmes, which later phases can take on. Exit still needs the remote-only walkthrough on the TV rig. | `details` route moved from `legacyRoutes` to `asyncRoutes`; remote-only walkthrough passes. |
| **5 · Playback** *(branch `phase-5/playback`)* | New video OSD, now-playing bar, full-screen music player, queue, remote/media-key controls. Mini-player ✅: one shared player state for all Lantern controls (follows whichever player is active, this device or a remote one; position twice a second). Desktop: a bar along the bottom with artwork, song and artist links (or show and episode), shuffle, previous (back to the start after 5 s), play/pause, next, repeat (all → one → off), a seek bar with times, lyrics when the song has them, mute and volume (wide windows), My List, ⋮ and Now playing. Phones: a card floating above the tabs (it used to cover them) with artwork, name, play/pause, next and a progress line; tapping it opens Now playing. It hides on pages without media controls (Now playing, the video player), for video on this device, and on TV, which gets the full-screen player next. The existing bar isn't loaded with the flag on. Now playing and queue ✅: `queue` moved to a React route; with the flag on, Lantern's full-screen player (the existing page with the flag off). The artwork large over a copy of it blurred by the server (cheap enough for TVs), the song, artist and album links, a seek bar with times, shuffle/previous/play-pause/next/repeat, volume where the player takes it, My List and ⋮. The queue beside it: every track, the playing one marked and kept in view, played ones dimmed; pick one to play it, move up/down (no dragging, so it works by remote), remove, Clear queue (keeps the playing track) and Save as playlist. Lyrics as a second panel when the song has them: synced lyrics follow the song and a line can be picked to play from there; the mini-player's Lyrics button opens it (the existing `#/lyrics` page stays). Desktop: over the whole window, the queue/lyrics in a column; phones: full screen with the artwork, queue or lyrics in the middle and buttons to switch; Space plays/pauses; it closes when playback ends, as before. TV: the playback screen, inside the rail, Play/Pause focused on arrival, a seek bar that Left/Right move by 10 s, every control and the queue reachable by D-pad, Back leaves. How TV reaches it (it has no mini-player): it opens when music starts (not for theme songs), and while music plays the rail has a Now playing entry, Lantern's version of the existing TV header's music button. Video controls ✅: with the flag on, the video player is Lantern's (the existing page with it off, and for live TV, whose programme-time controls, guide info and record button only it has). The picture with a bar along the top (Back, title, and the show with season, episode and name, or the film's year; SyncPlay and cast) and one along the bottom: position, a bar with chapter marks, length or time left (pick to switch, remembered as before); play/pause, back and forward by the user's skip lengths, previous/next when the queue has more, volume (desktop), "Ends at"; chapters back/forward, Audio and subtitles, Settings (the existing menu: quality, speed, aspect ratio, repeat, playback info, subtitle offset), My List, AirPlay, picture in picture, full screen. Hovering or dragging the bar shows the trickplay frame (or the chapter's picture), the chapter's name and the time. Audio and subtitles in a panel at the side, secondary subtitles where the player has them. Controls hide 3 s after the last movement or key, stay while paused, seeking or in a menu; the existing Up next card (episodes, and when the credits segment starts), skip-intro button, subtitle offset slider, playback info and SyncPlay status still show. Keys as before (Space/K, J/L and arrows, Up/Down volume, F, M, Home/End, PageUp/PageDown, digits, comma/period, Shift+N/P). Desktop: click pauses, double-click goes full screen, the wheel sets the volume, Escape hides the controls. Phones: tap shows or hides them; back, play/pause and forward large in the middle. TV: Play/Pause focused on arrival; with the controls hidden Left/Right open them on the bar and seek, faster when held (the user's step ×3 after three presses, ×6 after six) with the landing frame shown, seeking once the presses stop; OK pauses; Back hides the controls, then leaves (stopping playback, as before); the page closes when playback ends unless another video follows. Remote and media keys ✅: media keys (play/pause, play, pause, stop, next/previous, fast-forward/rewind, volume/mute where sent) were already handled app-wide by the existing code: the browser's media session on desktop and phones, and keyboardNavigation → inputManager → playbackManager on TVs, including the webOS/Tizen codes (Pause 19, Play 415, Stop 413, Rewind 412, Fast-forward 417, Play/Pause 10252, previous/next 10232/10233, Back 461/10009); they act on whichever player is active, this device or a remote one. Lantern's screens add no key handler of their own for them (no double handling): the video controls only come up on a media command, and Back follows the order below. TV video remote, with the controls hidden: Up opens Audio and subtitles (with "Quality, speed and more" at the bottom: the existing settings menu, focus back on Play/Pause after it), Down opens the chapter list (picture where the server made chapter images, name, start time; the playing one focused; OK plays from there), or brings the controls back when there are no chapters; desktop and TV have a Chapters button beside chapter back/forward. Back closes a panel or menu, then drops a seek in progress, then hides the controls, then leaves. Video on another device: Now playing is its remote control too (the existing page only for live TV on another device, and with the flag off): the picture wide, the show or film, seek bar, transport, volume, My List, ⋮, "Playing on <device>" at the top, and an Audio and subtitles panel beside Up next (a button for it on phones) that switches the other device's tracks. For the TV-rig walkthrough (the public demo has no chapters, subtitles, alternate audio, intro markers or second device): chapters list and marks, subtitles and audio switching (here and on another device), Up next, skip intro, SyncPlay status and group controls, a real remote's media keys on webOS/Tizen/Android TV, and casting from a phone to the TV and back. | Subtitles, audio tracks, trickplay, chapters, SyncPlay controls all work, including with a TV remote. |

The plan was revised after Phase 5. From here:

| Phase | Scope | State |
|---|---|---|
| **6 · Reliable** *(branch `phase-6/reliable`)* | Browser tests against a real Jellyfin server with made-up media (`e2e/`), on desktop, phone and TV layouts, in CI; releases with a stable and a beta channel. | ✅ Built. The stable release workflow has not been run yet. |
| **7 · Polish** *(branch `phase-7/polish`)* | Sign-in and server pages, settings, transitions, start-up size with a budget (`npm run build:size`). | ✅ |
| **8 · Everyday wins** *(branch `phase-8/everyday`)* | Smaller conveniences around Home, playback and watching together. | ✅ |
| **9 · TV playback** *(repository `lantern-androidtv`)* | An Android TV app with a native player, for formats a browser can't play. | ✅ Built and tried on an emulator. A trial on a real TV remains (`docs/TV_TRIAL.md` there). |
| **10 · One Lantern everywhere** *(branch `phase-10/one-lantern`)* | Lantern pages for lists, collections, playlists, songs, books, photos, channels, programmes and series recordings; a TV guide; libraries without numbered pages; search by genre and tag; watch party links (`#/party?id=`); profiles with a PIN; the switch removed. | ✅ Music genres and a few rare kinds still open the existing page. |
| **11 · Plugin** *(branch `phase-11/plugin`, [plugin/](../plugin/README.md))* | An optional server plugin: installed from Lantern's own releases, household profiles with the PIN checked by the server, requests through Seerr, search by description, recaps, subtitles. Lantern keeps working with a server that doesn't have it. | ✅ Built, and tested on a real server with stand-ins for Seerr and the AI servers. Trying it with the real ones remains. |
| **Later** | Offline viewing on phones, gapless music, more colour schemes, matching the TV's refresh rate. | |

**Profiles with a PIN** keep people in a household out of each other's profiles by accident or curiosity. They are not security: the PIN is checked in the browser, and people who have signed in on a device stay signed in there until they sign out. A password still protects the account. With the plugin, the server checks the PIN when someone opens a profile that isn't signed in on that device.

## 9. Risks

- **Upstream churn.** Upstream is actively migrating to React too; big edits to shared files will conflict. Mitigate with new-directory code, `CHANGES-FORK.md`, and fortnightly merge branches.
- **Drift.** As an independent fork, the further it diverges the more expensive syncing gets. Watch upstream release notes each sync for server API changes, since server compatibility is the one thing the fork cannot drop.
- **TV currently means the legacy app.** Upstream's TV layout is in `LegacyLayoutModes`, so `layout-tv` never reaches the React/MUI shell. Phase 2/3 must make the modern `AppShell` run in TV mode (see [TV_TESTING.md](TV_TESTING.md)).
- **Server version.** `main` tracks upstream `master` (API 13, unreleased server). The stable server is 12.x; it connects (minimum is 10.10) but some new features may fail until server 13 ships. The Synology setup runs stable 12.x with the official UI on :8096 as a fallback.
- **TV / remote navigation.** Easy to break with new components. Every component ships with a focus test in `layout-tv`, and every phase ends with a remote-only walkthrough.
- **TV hardware performance.** Older webOS/Tizen sets have weak CPUs/GPUs and older browser engines; check the build's browser targets cover them and profile on a real device each phase.
- **Route folders are bundled whole.** `AsyncRoute` imports pages with a template path, so webpack bundles every file under `src/apps/*/routes/`. Tests for route components must live elsewhere, or the test runner ends up in the production build (and fails `escheck`).
- **Known upstream bugs seen during Phase 1 testing (not Lantern changes):** the TanStack Query devtools panel crashes against the web-components polyfill when opened in dev mode; `emby-scrollbuttons` throws `scrollHandler is not a function` if a row is removed before its first animation frame (fast navigation).
- **Feature parity on details/player.** These pages hide many edge cases (live TV, recordings, multi-version media, external players). Keep the legacy page reachable behind the flag until parity is proven.
- **Plugins & custom CSS.** Users' custom CSS and some plugins target legacy class names. Document breaking changes; keep key class names where cheap.

## 10. Open questions

1. ~~Desktop + mobile first, or TV first-class from Phase 3?~~ **Decided:** TV is first-class from Phase 3 (see §6a).
2. ~~Keep all 10 color schemes, or ship dark + light first?~~ **Decided:** Dark + Light first; others re-added in Phase 7 (see §4.1).
3. ~~Contribute parts back, or keep the fork independent?~~ **Decided:** independent; track upstream fixes by merging (see §7.5).
4. ~~Name/branding for the fork?~~ **Decided:** Lantern (see §7a). Before publishing, check the name is free on GitHub, npm and app stores, and do a trademark search if distributing widely.
