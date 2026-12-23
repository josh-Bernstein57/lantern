# Lantern fork changes

Every **upstream file** Lantern modifies is listed here, so upstream merges have a predictable conflict checklist
and the GPL requirement to mark modified files is met. New Lantern-only files are listed separately.

Upstream base: `jellyfin/jellyfin-web` `master` @ `3bd64bb1` (2026-12-14).

## Modified upstream files

| File | Change | Why |
|---|---|---|
| `README.md` | Replaced with Lantern README | Fork identity |
| `package.json` | `name` → `lantern-web`, `description`, `repository` → fork; removed `@jellyfin/ux-web`; added Storybook deps and `storybook` / `build:storybook` scripts; `@storybook/addon-a11y` and `axe-core` for accessibility checks | Branding, tooling |
| `package-lock.json` | Regenerated for the `package.json` changes above | Matches `package.json` |
| `tsconfig.json` | `moduleResolution` `node` → `bundler` | Storybook's packages only publish types via `exports`; `bundler` matches how webpack/Vite resolve anyway. Type check, tests and build verified unchanged. |
| `eslint.config.mjs` | Ignore `storybook-static` | Storybook build output |
| `.gitignore` | Ignore `storybook-static` | Storybook build output |
| `src/types/assets.d.ts` | Declare `*.svg` imports | Brand SVGs imported in stories |
| `src/themes/_base/theme.ts` | Type scale, radius, motion and component overrides from Lantern tokens; `brand` palette color; TV variant (larger type and targets under `html.layout-tv`) | Phase 1 foundations, Phase 2 TV variant |
| `src/strings/en-us.json` | Added `LanternBrowse`, `LanternClearSearch`, `LanternPercentWatched`, `LanternSearchPlaceholder`, `LanternSeeAll`, `LanternInterface`, `LanternInterfaceHelp`, `LanternMoreInfo`, `LanternMyList`, `LanternAddToMyList`, `LanternRemoveFromMyList`, `LanternPercentAired`, `LanternRecordingNow`, `LanternActions`, `LanternCast`, `LanternOneSeason`, `LanternPlayEpisode`, `LanternSeasonCount`, `LanternStartOver`, `LanternTimeLeft`, `LanternNowPlaying`, `LanternPosition`, `LanternVolume`, `LanternNothingPlaying`, `LanternSaveAsPlaylist`, `LanternUpNext`, `LanternAudioAndSubtitles`, `LanternToggleRemaining`, `LanternQualityAndMore`, `LanternRemoteVideo` (other languages fall back to English) | Phase 2 components, Phase 3 Home, Phase 5 Playback |
| `src/index.ts` | With the flag on, the existing now-playing bar isn't loaded (Lantern has its own mini-player) | Phase 5 Playback |
| `src/scripts/settings/appSettings.js` | `lanternInterface()` device setting (default off) | Phase 3 feature flag |
| `src/components/layoutManager.js` | `lantern` property; with the flag on, the TV layout uses the modern app | Phase 3: TV on the new shell |
| `src/apps/modern/AppLayout.tsx` | With the flag on, renders the Lantern shell instead of the toolbar/drawer (sign-in pages and the player stay bare), with pages anchored below the library toolbar | Phase 3 shell |
| `src/apps/modern/features/libraries/components/ItemsView.tsx` | With the flag on, grid views use Lantern's virtualised grid of cards (list view unchanged); keeps cards clear of the A–Z picker | Phase 3 Library |
| `src/apps/legacy/routes/search.tsx` | With the flag on, `/search` renders Lantern's Search | Phase 3 Search |
| `src/apps/modern/routes/asyncRoutes/user.ts`, `src/apps/modern/routes/legacyRoutes/user.ts`, `src/apps/modern/routes/details/index.tsx` (new) | `details` moved from the legacy routes to a React route that shows Lantern's pages for films, episodes, shows, seasons, albums, artists and people with the flag on, and the existing page (same controller and view) otherwise | Phase 4 Details |
| `src/apps/modern/routes/video/index.tsx` | With the flag on, the video player shows Lantern's controls (lazy-loaded); the existing page with the flag off and for live TV | Phase 5 Playback |
| `src/apps/modern/routes/asyncRoutes/user.ts`, `src/apps/modern/routes/legacyRoutes/user.ts`, `src/apps/modern/routes/queue/index.tsx` (new) | `queue` (Now playing) moved from the legacy routes to a React route that shows Lantern's player (also the remote control of a video on another device) with the flag on, and the existing page (same controller, view and options) otherwise and for live TV on another device | Phase 5 Playback |
| `src/apps/modern/routes/home.tsx` | With the flag on, `/home` renders Lantern's Home; My List (`?tab=1`) keeps the existing favourites tab | Phase 3 Home |
| `src/apps/modern/features/preferences/*` (`DisplayPreferences.tsx`, `useDisplaySettings.ts`, `useDisplaySettingForm.ts`, `displaySettingsValues.ts`) | "Lantern interface (beta)" checkbox; the app reloads when it changes | Phase 3 feature flag |
| `src/themes/_base/_theme.scss` | Scrollbar colors made themable (`$scrollbar-thumb`, `$scrollbar-track`, defaults unchanged) | Phase 1 foundations |
| `src/themes/dark/*`, `src/themes/light/*` | Rebuilt from Lantern tokens | Phase 1 Dark + Light schemes |
| `src/themes/styles.d.ts` | `brand` palette type | Phase 1 foundations |
| `src/hooks/useThemes.ts`, `src/scripts/themeManager.js` | Theme pickers list only Dark and Light | Phase 1: other schemes hidden |
| `src/components/ThemeCss.tsx`, `src/components/displaySettings/displaySettings.js`, `src/apps/modern/features/preferences/hooks/useDisplaySettings.ts` | Hidden schemes display as the closest Lantern scheme (saved setting untouched unless the user re-saves Display settings) | Phase 1: fallback |
| `src/index.html` | `<title>`, `application-name`, favicons/touch icons point to `src/assets/img/brand/`; added SVG favicon | Branding |
| `src/manifest.json` | `name`, `short_name`, `description` | Branding (installed PWA name) |
| `webpack.common.js` | Touch icons copied from `src/assets/img/brand/favicons` instead of `@jellyfin/ux-web` | Branding |
| `src/styles/site.scss` | Splash logo → Lantern icon / banner | Branding |
| `src/themes/_base/_theme.scss` | Default page-title logo → Lantern banner / icon | Branding |
| `src/apps/modern/components/drawers/DrawerHeaderLink.tsx` | Drawer icon → Lantern icon | Branding |
| `src/components/toolbar/ServerButton.tsx` | Toolbar icon → Lantern icon | Branding |
| `src/plugins/htmlVideoPlayer/style.scss` | Subtitles move up while Lantern's player controls show | Playback |
| `src/plugins/logoScreensaver/plugin.js` | Screensaver logo → Lantern icon | Branding |
| `src/components/apphost.js` | `appName` → `Lantern` (client name shown in the server's Devices/Activity) | Branding |
| `src/scripts/libraryMenu.js` | Default document title → `Lantern` | Branding |

### Deliberately unchanged
- **UI strings (`src/strings/*.json`)** that say "Jellyfin": all of them refer to the *server* (restart Jellyfin, Jellyfin needs write access…), so they stay.
- Fallback labels `'Jellyfin'` in `DrawerHeaderLink.tsx` / `ServerButton.tsx`: shown in place of the *server's* name, so they stay.
- **Upstream GitHub workflows** (`.github/workflows/*`): left untouched. They trigger on `master`/`release*` and use Jellyfin secrets, so they do not run on Lantern's `main`. Lantern CI is `.github/workflows/lantern-ci.yml`.

## Lantern-only files

| File | Purpose |
|---|---|
| `CHANGES-FORK.md` | This file |
| `docs/DESIGN_PLAN.md` | Design plan and roadmap |
| `docs/SERVER_PLAN.md` | Plan for Lantern Server, a Jellyfin-compatible media server of our own in Rust (proposal) |
| `src/assets/img/brand/*` | Placeholder Lantern icon, banners, favicons, touch icons |
| `.github/workflows/lantern-ci.yml` | Lint, stylelint, type check, tests, builds and Storybook build on `main` and PRs |
| `.github/workflows/lantern-image.yml` | Builds, smoke-tests and publishes the Lantern container to `ghcr.io` |
| `.storybook/*` | Storybook config: MUI theme, Dark/Light and Desktop/Mobile/TV toolbar |
| `src/stories/*` | Storybook stories: foundations (brand, tokens, form controls) and components, each in desktop/mobile/TV |
| `src/components/ui/*` | Lantern component library: `AppShell` (exports `BOTTOM_NAV_HEIGHT`), `MediaCard`, `MediaRow`, `MediaGrid`, `VirtualMediaGrid`, `HoverPreview`, `Sheet`, D-pad focus hook, layout hook, with tests |
| `src/apps/modern/features/lantern/*` | Lantern interface screens: shell, Home (billboard, rows), Library grid, Search, Live TV and recordings rows, item card with hover preview, item details pages (films, episodes, shows and seasons, albums and artists, people), mini-player, Now playing with queue and lyrics, the TV rail's Now playing entry, the video player's controls with audio/subtitle and chapter panels (`player/video/`), and shared player and queue state (`player/`), home and search queries, image/text/nav/shape helpers, with tests |
| `.storybook/shims/*` | Storybook stand-ins for app-wide modules (translations, scroll manager) |
| `src/themes/lantern/*` | Lantern tokens (TS + SCSS), scheme builder, scheme fallback, contrast and sync tests |
| `plugin/*`, `scripts/pack-plugin.mjs` | The optional Lantern plugin for Jellyfin servers, and what packs it with the web build |
| `e2e/*`, `playwright*.config.ts`, `.github/workflows/lantern-e2e.yml` | Browser tests against a real server, with and without the plugin |
| `docs/TV_TESTING.md` | TV testing guide |
| `deploy/docker/*`, `.dockerignore` | Lantern container: nginx serving `/web/`, proxying everything else to Jellyfin |
| `deploy/synology/*` | Synology NAS setup: compose file and step-by-step guide |
| `deploy/windows/*` | Windows + NVIDIA setup guide (Jellyfin on Windows, media on a NAS, Lantern via `JELLYFIN_WEB_DIR`) |
