<p align="center">
<img alt="Lantern" src="src/assets/img/brand/icon.svg" width="120"/>
</p>
<h1 align="center">Lantern</h1>
<p align="center">A modern web client for your Jellyfin server.</p>

---

Lantern is an **unofficial, independent fork** of [jellyfin-web](https://github.com/jellyfin/jellyfin-web).
It is not affiliated with or endorsed by the Jellyfin project. It works with standard, unmodified
Jellyfin servers and aims to give them a modern, cinematic interface for desktop, mobile and TV.

- Design plan and roadmap: [docs/DESIGN_PLAN.md](docs/DESIGN_PLAN.md)
- Plan for Lantern Server, a media server of our own in Rust (proposal): [docs/SERVER_PLAN.md](docs/SERVER_PLAN.md)
- Every upstream file Lantern changes: [CHANGES-FORK.md](CHANGES-FORK.md)
- **Install Lantern on a server you already have, as a plugin:** [plugin/README.md](plugin/README.md)
- **Run Jellyfin + Lantern on a Synology NAS:** [deploy/synology/README.md](deploy/synology/README.md)
- **Run Jellyfin + Lantern on a Windows PC with an NVIDIA GPU, media on a NAS:** [deploy/windows/README.md](deploy/windows/README.md)
- Testing on TV: [docs/TV_TESTING.md](docs/TV_TESTING.md)

Lantern regularly merges fixes from upstream jellyfin-web. Please report Lantern issues
[here](https://github.com/josh-Bernstein57/lantern/issues), not to the Jellyfin project.

## Build

### Dependencies

- [Node.js](https://nodejs.org/en/download) (version in [`.nvmrc`](.nvmrc))
- npm (included in Node.js)

### Getting started

1. Clone this repository.

   ```sh
   git clone https://github.com/josh-Bernstein57/lantern.git
   cd lantern
   ```

2. Install build dependencies.

   ```sh
   npm install
   ```

3. Run the web client with webpack for local development.

   ```sh
   npm start
   ```

   Open <http://localhost:8080> and add your Jellyfin server's address (e.g. `http://192.168.1.50:8096`).

4. Build the client with sourcemaps available.

   ```sh
   npm run build:development
   ```

5. Work on components in isolation with Storybook at <http://localhost:6006>.

   ```sh
   npm run storybook
   ```

## Syncing with upstream

```sh
git remote add upstream https://github.com/jellyfin/jellyfin-web.git
git fetch upstream
git switch -c sync/upstream-$(date +%F) main
git merge upstream/master
```

Resolve conflicts (use [CHANGES-FORK.md](CHANGES-FORK.md) as the checklist), run `npm run lint && npm test && npm run build:check`,
then merge the sync branch into `main`. Never rebase `main`.

## License

Lantern is licensed under the [GNU General Public License v2.0 or later](LICENSE), the same as jellyfin-web.
Jellyfin and the Jellyfin logo are trademarks of their respective owners; Lantern uses the name only to describe compatibility.
