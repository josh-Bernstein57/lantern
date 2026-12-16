# Jellyfin + Lantern on a Synology NAS

This sets up two things on your NAS, in one go, from one file:

- **Jellyfin server** (official, stable version 12). It stores your library and does the streaming.
  TV and phone Jellyfin apps connect to this.
- **Lantern**: this project's web interface, running in front of that server.

You need **DSM 7.2 or newer** and about **15 minutes**. No command line.

> **Have a Windows PC with an NVIDIA graphics card?** It can transcode far more video than most NAS models.
> See [Windows PC + NAS storage](../windows/README.md) to run Jellyfin there and keep only your media on the NAS.

---

## 1. Check your NAS can run containers

1. Open **Package Center** and search for **Container Manager**.
2. If it shows up, click **Install**. Installing it also creates a shared folder called **docker**.
3. If it doesn't show up, your model can't run containers (mostly older or ARMv7 models). Stop here.

## 2. Make the folders

Open **File Station** and, inside the **docker** shared folder, create:

```
docker
├── jellyfin
│   ├── config      ← Jellyfin's settings and database
│   └── cache       ← temporary files
└── lantern         ← holds the setup file
```

(Right-click → **Create folder**. The names must match exactly, all lowercase.)

## 3. Find where your media is

In File Station, find the folder with your films and shows, for example `video`.
Right-click it → **Properties**. The **Location** line shows the full path, such as `/volume1/video`.
Write it down.

## 4. Create the project

1. Open **Container Manager** → **Project** → **Create**.
2. Fill in:
   - **Project name:** `lantern`
   - **Path:** click **Set Path** and choose `docker/lantern`
   - **Source:** **Create docker-compose.yml**
3. Paste the contents of [`compose.yaml`](compose.yaml) into the box.
4. Edit two things in the pasted text:
   - **Media:** in the line `- /volume1/video:/media/video:ro`, change `/volume1/video` to the path from step 3.
     To add more folders, copy that line and change both sides, e.g. `- /volume1/music:/media/music:ro`.
   - **Time zone:** change `TZ=Etc/UTC` to yours, e.g. `TZ=Europe/London`
     ([list of time zones](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)).
5. Click **Next**. If you're asked about **Web portal settings**, leave them off and click **Next**.
6. Click **Done**. Container Manager downloads everything and starts it. This takes a few minutes the first time.

When it finishes, both **jellyfin** and **lantern** should show as **Running** (green) under **Container**.

## 5. Set up Jellyfin (first time only)

1. Find your NAS's address: **Control Panel** → **Network** → **Network Interface** (e.g. `192.168.1.50`).
2. In a browser, open `http://192.168.1.50:8096`, using your own address.
3. Follow the setup wizard:
   - Create your **admin username and password**.
   - **Add Media Library**: choose the content type (Movies, Shows…), click **+** next to Folders and pick
     `/media/video` (or the other `/media/...` folders you added).
   - Leave the other options as they are and click **Finish**.
4. Jellyfin starts scanning your library. Large libraries take a while; you can carry on meanwhile.

## 6. Open Lantern

Open `http://192.168.1.50:8097` and sign in with the same username and password.

- `:8097` is **Lantern**.
- `:8096` is the **official Jellyfin interface**, always there as a fallback. Both show the same library,
  watch history and users.

> Lantern is built from Jellyfin's in-development web code, so a few features may not work yet with the stable
> 12.x server. If something's broken in Lantern, use `:8096` for it.

---

## Updating

- **Container Manager** → **Image**: anything with an update shows **Update available**. Click it, then **Update**.
- Lantern publishes a new image each time the project's `main` branch changes. Jellyfin stays on version 12.x
  until you change `jellyfin/jellyfin:12` in the project.

## Troubleshooting

| Problem | Fix |
|---|---|
| Project won't start: "bind source path does not exist" | A folder from step 2 is missing or misspelt. Check the names under `docker/jellyfin`. |
| Library is empty | The media path in step 4 is wrong. Container Manager → Project → `lantern` → **YAML**, fix the path, then **Action → Build**. |
| Can't open `:8096` / `:8097` | If the Synology firewall is on: **Control Panel** → **Security** → **Firewall** → allow ports 8096 and 8097 from your local network. |
| Videos stutter or the NAS CPU is maxed | Video is being converted on the fly. On Intel models with built-in graphics, enable hardware transcoding (see the comment in `compose.yaml`). Models without a graphics chip (e.g. RS818+/RS818RP+, DS1618+, AMD and ARM models) convert on the CPU: use apps/devices that can play the file as-is, pick "Original" quality, and avoid burned-in subtitles. |

## Watching away from home

Keep this local-only to start with. Don't forward ports 8096/8097 on your router. When you want remote access,
a private network tool like Tailscale (available in Package Center) is the simplest safe option.

## For the maintainer

The Lantern image is built, smoke-tested and published by `.github/workflows/lantern-image.yml` to
`ghcr.io/josh-bernstein57/lantern` (amd64 + arm64) on every push to `main`. The package is public (it inherits the
repository's visibility), so the NAS downloads it without logging in.
