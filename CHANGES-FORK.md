# Lantern fork changes

Every **upstream file** Lantern modifies is listed here, so upstream merges have a predictable conflict checklist
and the GPL requirement to mark modified files is met. New Lantern-only files are listed separately.

Upstream base: `jellyfin/jellyfin-web` `master` @ `3bd64bb1` (2026-12-14).

## Modified upstream files

| File | Change | Why |
|---|---|---|
| `README.md` | Replaced with Lantern README | Fork identity |
| `package.json` | `name` → `lantern-web`, `description`, `repository` → fork | Branding |
| `package-lock.json` | Root `name` → `lantern-web` | Matches `package.json` |
| `src/index.html` | `<title>`, `application-name`, favicons/touch icons point to `src/assets/img/brand/`; added SVG favicon | Branding |
| `src/manifest.json` | `name`, `short_name`, `description` | Branding (installed PWA name) |
| `webpack.common.js` | Touch icons copied from `src/assets/img/brand/favicons` instead of `@jellyfin/ux-web` | Branding |
| `src/styles/site.scss` | Splash logo → Lantern icon / banner | Branding |
| `src/themes/_base/_theme.scss` | Default page-title logo → Lantern banner / icon | Branding |
| `src/apps/modern/components/drawers/DrawerHeaderLink.tsx` | Drawer icon → Lantern icon | Branding |
| `src/components/toolbar/ServerButton.tsx` | Toolbar icon → Lantern icon | Branding |
| `src/plugins/logoScreensaver/plugin.js` | Screensaver logo → Lantern icon | Branding |
| `src/components/apphost.js` | `appName` → `Lantern` (client name shown in the server's Devices/Activity) | Branding |
| `src/scripts/libraryMenu.js` | Default document title → `Lantern` | Branding |

### Deliberately unchanged
- **UI strings (`src/strings/*.json`)** that say "Jellyfin": all of them refer to the *server* (restart Jellyfin, Jellyfin needs write access…), so they stay.
- Fallback labels `'Jellyfin'` in `DrawerHeaderLink.tsx` / `ServerButton.tsx`: shown in place of the *server's* name, so they stay.
- **Upstream GitHub workflows** (`.github/workflows/*`): left untouched. They trigger on `master`/`release*` and use Jellyfin secrets, so they do not run on Lantern's `main`. Lantern CI is `.github/workflows/lantern-ci.yml`.
- `@jellyfin/ux-web` stays in `package.json` for now (no longer imported); remove it when Node is available to regenerate the lockfile.

## Lantern-only files

| File | Purpose |
|---|---|
| `CHANGES-FORK.md` | This file |
| `docs/DESIGN_PLAN.md` | Design plan and roadmap |
| `src/assets/img/brand/*` | Placeholder Lantern icon, banners, favicons, touch icons |
| `.github/workflows/lantern-ci.yml` | Lint, stylelint, tests and build on `main` and PRs |
