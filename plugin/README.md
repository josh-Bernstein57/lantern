# Lantern plugin for Jellyfin

Gives everyone on a Jellyfin 12 server Lantern, installed and updated from Jellyfin's own plugin page. None of the
server's files change: turn the plugin off or remove it, and Jellyfin's own pages are back.

It's optional. Lantern also runs without it ([Windows](../deploy/windows/README.md), [Synology](../deploy/synology/README.md)).

## Install

1. In Jellyfin's dashboard, go to **Plugins → Manage Repositories** and add a repository:
   - Name: `Lantern`
   - Address: `https://github.com/josh-Bernstein57/lantern/releases/latest/download/manifest.json`
2. Find **Lantern** in the catalogue, install it, and restart Jellyfin.
3. Reload the page. Settings are under **Plugins → Lantern**.

For early builds, use `https://github.com/josh-Bernstein57/lantern/releases/download/web-beta/manifest.json` instead.

If you had pointed `JELLYFIN_WEB_DIR` at a Lantern folder, you can take that setting away again.

## What it adds

Everything below is off until you set it up.

| | What it does | Needs |
|---|---|---|
| **Household** | Where one of you is signed in, the others open their profiles without a password. The server checks PINs, and makes guessing slow. An administrator's profile only opens this way with a PIN. | Picking who's in it |
| **Requests** | Search also shows what isn't in the library, with a button to request it. Requests are made in each person's own name, with the limits Seerr has for them. | Seerr or Jellyseerr, with Jellyfin's users imported there |
| **Search by description** | "The one where they're stuck in a lighthouse" | An AI server with an embedding model |
| **Where was I?** | A reminder of the story up to where you stopped, from the subtitles. The model gets nothing past that point, nor the title. | An AI server with a chat model |
| **Missing subtitles** | Made at night from what is said. Expect some mistakes. | A speech recognition server |

### An AI server

Any server with an OpenAI-style API on your own network works. With [Ollama](https://ollama.com) on the same PC:

```sh
ollama pull embeddinggemma
```

```sh
ollama pull llama3.1:8b
```

Address: `http://localhost:11434`. Ollama can't make subtitles; that takes a speech recognition server with
`/v1/audio/transcriptions`, such as [Speaches](https://github.com/speaches-ai/speaches), or [whisper.cpp](https://github.com/ggml-org/whisper.cpp)'s
server, started with `--inference-path /v1/audio/transcriptions --convert -l auto`.

AI and video conversion share the graphics card. Reading descriptions and making subtitles wait until nobody is
watching, and stop when someone starts. Recaps wait while a video is being converted.

### What goes where

The plugin only talks to the addresses you enter. Seerr's key stays on the server. Posters of titles that aren't in the
library come from TMDB (`image.tmdb.org`), straight to the browser.

## Build

Needs the .NET 10 SDK and `zip`.

```sh
npm run build:production
npm run build:plugin
```

The result is `plugin/dist/lantern-plugin.zip`. To try it, unpack it into a folder `Lantern` in the server's `plugins`
folder and restart. Tests: [e2e/README.md](../e2e/README.md).
