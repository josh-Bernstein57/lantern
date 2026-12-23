# Lantern Server — Plan

Status: agreed on 2026-12-23 · The server is built in its own repository, `lantern-server` (private for now), whose
`docs/PLAN.md` is the up-to-date copy of this plan, with progress. This file is the version that was agreed.

**Lantern Server** would be a media server of our own, written from scratch in Rust, that replaces the Jellyfin
server. Together with the Lantern interface it makes one product, simply called **Lantern**.

What it should be, in order of priority:

1. **Works with what we have.** It speaks the same language (API) as a Jellyfin server, so the Lantern interface,
   the Lantern Android TV app and the existing Jellyfin apps on phones and TVs work with it unchanged.
2. **Does everything Jellyfin does.** The features people use stay. Speed is not the first goal: Rust gives us a
   good start, and we tune it later.
3. **Easy to set up for someone who isn't technical.** One installer, nothing else to download, a setup that finds
   your films by itself, and no settings you need to understand to get started. This is where we aim to be clearly
   better than Jellyfin.
4. **Ours.** Our own code and our own licence, not a translation of Jellyfin's.

---

## 1. What "compatible" means, in numbers

Measured on `main` at `ba64298`:

| | |
|---|---|
| Jellyfin's API (SDK `0.0.0-unstable.202611190623`) | about **360 endpoints** in **46 groups** |
| What the Lantern interface uses | **36** of those groups through the SDK, plus **104** calls through the older `jellyfin-apiclient` |
| The Lantern plugin's own endpoints | 9 routes under `/Lantern` (profiles, requests, search, recaps, settings) |
| The version to match | Jellyfin **12** (the stable server; `e2e/` already tests against `jellyfin/jellyfin:12`) |

We don't need all 360 on day one. Lantern itself needs the 36 groups; the other apps need a few more; most of the
admin endpoints can wait or be replaced (see §6).

Things the apps quietly depend on, which have to be copied exactly:

- JSON field names in `PascalCase` (`RunTimeTicks`, `UserData`), times in "ticks" (units of 100 nanoseconds), IDs as
  32-character hex without dashes, query parameters that ignore upper/lower case.
- The `Authorization: MediaBrowser Client="…", Device="…", DeviceId="…", Version="…", Token="…"` header (and the
  older `X-Emby-Token` / `api_key` forms).
- `/System/Info/Public` answering the way apps expect, so they accept the server.
- The live connection at `/socket` (session updates, "now playing", remote control, SyncPlay).
- Server discovery: apps send a broadcast on UDP port 7359 and expect an answer, so they find the server without
  anyone typing an address.
- `PlaybackInfo` and device profiles: each app says what it can play, the server decides whether to send the file
  as it is or convert it. This is the hardest part to get right (see §5, Phase 3).

## 2. Writing it ourselves, and the licence

Jellyfin's server is GPL-2.0. If we translated its C# code into Rust, our server would be a copy of it and would have
to stay GPL. To make it ours:

- **Write from scratch.** Don't copy or translate Jellyfin's source. Build from the published API description
  (OpenAPI), from Jellyfin's user documentation, and from watching what a real server answers (§7). Making a program
  that speaks the same API as another is normal practice; this is not legal advice, and a short check with a lawyer
  is cheap insurance before Lantern is distributed widely.
- **The Lantern interface stays GPL-2.0-or-later**, because it is a fork of `jellyfin-web`. Shipping it inside the
  same installer as a server with a different licence is fine: they are separate programs, and the interface's
  source is public.
- **The Lantern plugin's code** (`plugin/Lantern`) is our own work, so its ideas and logic can move into the new
  server freely.
- **FFmpeg** comes inside the installer. Its builds are GPL or LGPL, which allows this as long as we say which build
  it is and where its source is.
- **Film and TV information** from TMDB needs an API key and an attribution line on screen; their terms allow a free
  key for a non-commercial project.

## 3. How it's built (Rust)

One Rust workspace, split by job so each part can be tested on its own:

| Part | What it does | Main building blocks |
|---|---|---|
| `api` | Every HTTP endpoint, the `/socket` connection, discovery on UDP 7359 | `tokio`, `axum`, `serde` |
| `model` | Films, shows, episodes, music, people, users and the data types the apps see, generated from Jellyfin's API description so names and shapes match exactly | `serde`, code generated at build time |
| `db` | One SQLite file for everything, with upgrade steps between versions and an automatic backup before each update | `sqlx` |
| `scanner` | Walks media folders, notices changes, reads file details with `ffprobe`, sorts files into films, shows, seasons and episodes | `walkdir`, `notify` |
| `metadata` | Titles, plots, posters, cast: from `.nfo` files and pictures next to the media first, then TMDB, MusicBrainz and others | `reqwest` |
| `images` | Resizes and caches artwork, makes blurhash placeholders | `image`, `blurhash` |
| `playback` | Decides direct play or conversion, runs FFmpeg, serves HLS segments, finds and tests the graphics card | FFmpeg as a separate program |
| `tasks` | Scheduled jobs: library scans, chapter pictures, trickplay, subtitles at night | `tokio` |
| `setup` | The first-run setup and health checks (§4) | |
| `desktop` | Windows/macOS tray icon, starting at boot, the Windows service, the installer | `tray-icon`, `windows-service` |

Rules for the code:

- Every endpoint gets a test that compares its answer with a real Jellyfin server's (§7).
- No `unsafe` outside the few places that need the operating system (Windows network shares, the service).
- The server serves the Lantern interface itself, at `/web/`, like Jellyfin does today.

## 4. Easy setup: the headline feature

The aim: **someone who isn't technical installs Lantern and plays a film from their NAS in under 10 minutes, on their
own.** Everything below comes from the problems in our own guides (`deploy/windows`, `deploy/synology`).

**Install**

- One installer for each system: Windows (`.exe`, also through `winget`), macOS (`.dmg`), Synology (a Package Center
  package), Linux (`.deb`, `.rpm`), and a Docker image. FFmpeg and the Lantern interface are inside. Nothing else to
  download, no environment variables, no `JELLYFIN_WEB_DIR`.
- On Windows it runs as a proper background service that starts with the PC, even before anyone signs in. Today's
  guide has to avoid the service because a service can't use the NAS login; Lantern Server connects to the network
  share itself with the login you give it, so that problem goes away.
- The installer allows Lantern through Windows Firewall on private networks.
- When it finishes, it opens the setup page in the browser.

**Setup page** (in Lantern's look, a few screens, each with one question):

1. **Your name and a password.** The first person is the administrator.
2. **Where are your films and shows?** It lists the drives and folders on this computer that contain video, and the
   NAS boxes and shared folders it finds on the network. Pick one, type the NAS login if it needs one, and it checks
   the login straight away, saying in plain words what's wrong if it fails. It guesses films, shows or music from
   what's in each folder; you only correct it if it's wrong.
3. **Your graphics card.** It finds the card, runs a few seconds of test conversion, and turns on hardware
   conversion if it works. If the driver is too old, it says so and links to the download.
4. **Your other devices.** It shows the address and a QR code to scan on a phone, and explains that TV apps find
   the server by themselves.
5. **Done.** The library fills in on Home while it scans, with progress shown.

**After setup**

- **Updates happen by themselves**, from Lantern's releases (stable or beta), with a backup first and a way back to
  the previous version.
- **A health page** says in plain words when something is wrong (can't reach the NAS, disk nearly full, graphics
  driver too old, PC going to sleep) with a button to fix it where one can.
- **Settings are in plain language**, with sensible defaults; the expert settings are behind "Advanced".
- **Moving over from Jellyfin** (Phase 7): point Lantern at an existing Jellyfin server and it brings over users,
  what each person has watched and where they stopped, favourites, playlists and libraries.

## 5. Roadmap

Each phase ends with something we can actually use, and the Lantern interface keeps working with Jellyfin
throughout, so Jellyfin stays the safety net until Lantern Server is ready.

| Phase | Scope | Done when |
|---|---|---|
| **0 · Groundwork** | New repository (§10), Rust workspace, CI building and testing on Windows, macOS and Linux, data types generated from Jellyfin 12's API description, the comparison tests from §7 running against a real Jellyfin. Licence and name decided. | CI is green and the comparison tests run. |
| **1 · Plays a film** | Public info, discovery, users, sign-in and tokens, one films library from a folder, file details from `ffprobe`, posters from the folder, browsing and item queries, playing files as they are (no conversion), resume position, `/socket`. A Windows installer built by CI from the start, even if it's bare. | The Lantern interface signs in, shows the film on Home and plays it; the Jellyfin Android app finds the server by itself and plays it too. |
| **2 · A real library** | TV shows (series, seasons, episodes, specials), basic music, information from `.nfo` files and TMDB, people, genres, studios, sorting, filters and search, watched, favourites, Continue watching, Next up, Recently added, resized artwork with blurhash, rescans (also of network shares, which don't announce changes), several users with permissions. | Lantern's browser tests (`e2e/`, desktop, phone and TV) pass against Lantern Server, apart from the ones that need conversion. |
| **3 · Every device plays** | `PlaybackInfo` and device profiles, HLS conversion, hardware conversion (NVIDIA first, as on our own PC; then Intel, AMD and Apple), HDR tone mapping, subtitles (external, built in, burnt in, converted to WebVTT), audio track choice, several versions of one film, bitrate limits, chapters, chapter pictures, trickplay, skip intro (media segments). | Films play on the Lantern interface, the Lantern Android TV app and the Jellyfin apps for Android, iOS, Android TV, Roku and LG/Samsung TVs, with the graphics card doing the converting. |
| **4 · Easy setup** | Everything in §4 except moving over from Jellyfin: all installers, the Windows service with network shares, firewall, the setup page, graphics card test, automatic updates with backups, the health page. | Someone who isn't technical installs it on a fresh Windows PC and plays a film from a NAS in under 10 minutes without help. We watch, we don't help. |
| **5 · Everything else Jellyfin has** | Full music (albums, artists, lyrics, instant mix), books, photos, home videos, collections, playlists, watching together (SyncPlay), Live TV and recordings (HDHomeRun, M3U, XMLTV, series recordings), Quick Connect, parental controls and schedules, activity log, devices, API keys. The admin pages rebuilt in Lantern for Lantern Server (§6). | Every Lantern browser test passes against Lantern Server, and the TV-rig walkthrough passes. |
| **6 · Lantern's extras built in** | What the plugin does today, as part of the server: household profiles with the PIN checked by the server, requests through Seerr (Seerr signs in to and reads the library from a Jellyfin-style server, so those endpoints must work for it), search by description, recaps, subtitles made at night. | `e2e/plugin` passes against Lantern Server without any plugin. |
| **7 · Moving over, then 1.0** | The import from Jellyfin; our own household uses it day to day as the beta; a security review before anyone opens it to the internet; release 1.0. | A month of everyday use at home without falling back to Jellyfin. |
| **Later** | Speed work, measured against Jellyfin: library scan time, memory, start-up time, time until the picture starts. Safe access from outside the home. Downloads to phones. DLNA, sign-in through LDAP or single sign-on, webhooks. | |

## 6. What we deliberately don't copy

- **Jellyfin plugins.** They are .NET programs written against Jellyfin's internals; they can't run in a Rust
  server. The popular ones' features (intro skipping, subtitles download, Lantern's own plugin) get built in
  instead, in Phases 3, 5 and 6.
- **The admin dashboard's API, endpoint for endpoint.** The dashboard is part of the web interface (Lantern), and
  Lantern Server's settings are different (simpler) anyway. We build its admin pages in Lantern, against Lantern
  Server's own settings endpoints, and only copy the admin endpoints that other apps, Seerr and our own tests (§7)
  actually call.
- **Settings nobody needs.** Where Jellyfin has a setting because something is hard to detect, we detect it instead.

## 7. How we check it's compatible

- **Comparison tests.** The same made-up media (`e2e/server/media.mjs` already makes films, shows and music with
  chapters, several audio and subtitle tracks, 4K HDR and lyrics) is loaded into a real Jellyfin 12 and into Lantern
  Server. The same requests go to both, and the answers must match in shape: same fields, same types, same order
  of results. Requests are recorded from the real apps while they're used, so we test what apps actually send.
- **Lantern's own browser tests.** `e2e/` can already start a server program instead of Docker (`JELLYFIN_BIN`). It
  passes Jellyfin's command-line options (`--datadir`, `--configdir`, `--webdir`, `--ffmpeg`…) and sets the server
  up through Jellyfin's setup and admin endpoints (`/Startup/*`, `/Users/New`, adding libraries, running scheduled
  tasks). Lantern Server accepts the same options and those endpoints from Phase 1, so the whole existing suite
  becomes the acceptance test for each phase without rewriting it.
- **Real apps on real devices** at the end of Phases 1, 3 and 5: the Jellyfin apps for Android, iOS, Android TV,
  Roku and LG/Samsung TVs, Swiftfin, Jellyfin Media Player, and the Lantern Android TV app.

## 8. What happens to the rest of Lantern

- **The Lantern interface** keeps working with both Jellyfin and Lantern Server. When it sees Lantern Server, it
  shows the setup page, the health page and the new admin pages; with Jellyfin, it carries on as today.
- **The plugin** stays for people who keep Jellyfin, until Lantern Server makes it unnecessary.
- **The Windows and Synology guides** get much shorter: download, install, follow the setup page.

## 9. Risks

- **It's a very big job.** Jellyfin is many people's work over many years. Each phase must leave something usable,
  and Jellyfin stays the safety net, so stopping halfway costs nothing at home.
- **Behaviour nobody wrote down.** Apps rely on details of how Jellyfin answers that aren't in any document. The
  comparison tests (§7) exist to find these.
- **Jellyfin moves.** Its API changes between versions (12 now, 13 coming). We match one version at a time and
  follow its release notes, as the design plan already does for the interface.
- **Video conversion is hard.** Building the right FFmpeg commands for every graphics card, HDR format and app is the
  deepest part of Jellyfin. Start with NVIDIA on our own PC, keep a fall back to converting on the processor, and
  test each card type on real hardware before calling it done.
- **Network shares on a Windows service.** Doable (the service connects to the share with the saved login itself),
  but it must be tried on Windows 10, 11 and Server early, in Phase 1, not discovered in Phase 4.
- **Security.** A media server is reachable by every device on the network, sometimes from the internet. Rust rules
  out a whole class of memory bugs, but not mistakes in sign-in, permissions or file paths. Limits on password
  guessing, no way to reach files outside the libraries, and a security review before 1.0.
- **Three projects to keep up.** The interface, the Android TV app and now a server. The interface's upstream merges
  stay as they are; the server has no upstream to merge.
- **The name.** "Lantern" is already used by other software (for example a well-known VPN). Check it before
  distributing widely, as the design plan already says.

## 10. Decisions

1. ~~Where the server lives?~~ **Decided:** its own repository, `lantern-server`, like `lantern-androidtv`. This
   repository is a GPL fork of `jellyfin-web`; a separate one keeps the server's licence and history clearly ours.
2. ~~The server's licence?~~ **Decided:** AGPL-3.0, so every copy stays open, including copies others only run as a
   service.
3. ~~First system?~~ **Decided:** Windows, since that's where our own server runs. Linux and Docker come almost for
   free from CI; macOS and Synology in Phase 4.
4. ~~Which TV apps must work first?~~ **Decided:** the apps on the TVs at home. Which apps those are still needs
   writing down before Phase 3.
