# Jellyfin + Lantern on a Windows PC with an NVIDIA GPU, media on a Synology NAS

This setup splits the work:

| | Synology NAS | Windows PC |
|---|---|---|
| Your films, shows and music | ✅ stored here, shared on your network | reads them from the NAS (read-only) |
| Jellyfin server, its database and cache | | ✅ |
| Hardware transcoding (NVIDIA NVENC) | | ✅ |
| Lantern, this project's web interface | | ✅ served by Jellyfin itself |

Use this when your NAS has no graphics chip for transcoding (for example an RS818+/RS818RP+, DS1618+ or any
AMD or ARM model) and you have a PC with an NVIDIA GeForce card. Jellyfin runs straight on Windows, without
Docker, because that's where its NVIDIA support works best.

You need **Windows 10 or 11 (64-bit)**, an **NVIDIA GeForce GTX 1050 or newer** (not a GT 1030 or an MX
laptop chip, which can't transcode), a wired network for both machines, and about **30 minutes**.

The examples use `192.168.1.20` for the NAS. Replace it with your NAS's address everywhere (DSM:
**Control Panel → Network → Network Interface**).

> **Tip:** in your router, reserve a fixed address for the NAS and the PC. If an address changes, Jellyfin
> loses the library and your devices lose the server.

---

## 1. On the NAS: share the media

1. **Control Panel → File Services → SMB**: make sure **Enable SMB service** is ticked (it is by default).
2. **Control Panel → User & Group → Create**: make a user called `jellyfin` with a strong password.
   - On **Assign shared folders permissions**, tick **Read only** for your media folders (for example `video`,
     `music`) and **No access** for everything else.
   - On **Assign application permissions**, you can deny everything except **SMB**.
3. Your media folders are now reachable at `\\192.168.1.20\video`, `\\192.168.1.20\music` and so on.

If you followed the [Synology guide](../synology/README.md) earlier, you don't need its containers any more:
in **Container Manager → Project**, select `jellyfin`, **Stop**, then **Delete**. Your media isn't touched.

## 2. On the PC: save the NAS login

Windows needs to log in to the NAS on Jellyfin's behalf.

1. Open the Start menu, search for **Credential Manager**, open it and choose **Windows Credentials**.
2. Click **Add a Windows credential** and fill in:
   - **Internet or network address:** `192.168.1.20`
   - **User name:** `jellyfin`
   - **Password:** the password from step 1
3. Test it: press **Windows + R**, type `\\192.168.1.20\video` and press **Enter**. The folder should open
   without asking for a password.

Use these `\\192.168.1.20\...` paths in Jellyfin. Don't use mapped drive letters (like `Z:`): Jellyfin can't
always see them.

## 3. Update the NVIDIA driver

Install the latest **Game Ready** or **Studio** driver from the NVIDIA App or
[nvidia.com/drivers](https://www.nvidia.com/Download/index.aspx). If your local AI tools need a particular
driver, a recent one that still suits them is fine; very old drivers make Jellyfin's transcoding fail.

## 4. Install Jellyfin

1. Download the Windows installer from [jellyfin.org/downloads/windows](https://jellyfin.org/downloads/windows)
   and run it.
2. Keep the **standard install**. Don't choose **Install as a Service**: a service runs as a system account that
   can't use the NAS login you saved in step 2, so your libraries would be empty.
3. When it finishes, a Jellyfin icon appears in the system tray (bottom right; click **^** if you don't see it).
   Right-click it and make sure **Autostart** is ticked, so Jellyfin starts whenever you sign in.
4. If Windows Firewall asks whether to allow Jellyfin, allow it on **Private networks**. Your network must be set
   to Private: **Settings → Network & internet → Ethernet → Network profile type → Private network**.
5. Open [http://localhost:8096](http://localhost:8096) and follow the setup wizard:
   - Create your admin user.
   - **Add Media Library**: pick the content type, click **+** next to **Folders** and type the NAS path, for
     example `\\192.168.1.20\video\Movies`.
6. Stop the PC from going to sleep: **Settings → System → Power → Screen and sleep**, set the sleep options to
   **Never** (turning the screen off is fine).

Jellyfin runs while you're signed in to Windows, including while the screen is locked. After a restart, sign
in once and it starts on its own.

## 5. Turn on hardware transcoding

In Jellyfin, open **Dashboard → Playback → Transcoding** and set:

| Setting | Value |
|---|---|
| **Hardware acceleration** | **NVIDIA NVENC** |
| **Enable hardware decoding for** | tick **H264**, **HEVC**, **MPEG2**, **VC1**, **VP8**, **VP9**, **HEVC 10bit** and **VP9 10bit** |
| **AV1** | tick it only on an RTX 30-series card or newer; leave it off on a GTX 16 or RTX 20 card (such as a 2080 Ti) |
| **Enable enhanced NVDEC decoder** | on (needed for Dolby Vision) |
| **Enable hardware encoding** | on |
| **Allow encoding in HEVC format** | on |
| **Allow encoding in AV1 format** | only on an RTX 40-series card or newer |
| **Enable tone mapping** | on: HDR films then look right on screens without HDR |

Leave everything else as it is, scroll down and click **Save**.

**Check that it works:** play a film, open the settings (gear icon) in the player and pick a low quality such
as 4 Mbps. Then open **Task Manager → Performance → GPU**: **Video Decode** and **Video Encode** should be busy.
**Dashboard** also shows the stream with a note that it's being transcoded.

## 6. Install Lantern

Lantern replaces Jellyfin's web interface. Jellyfin serves it itself, at the same address, from a folder you
choose.

1. Open the Start menu, search for **PowerShell**, open it (not as administrator) and paste this:

   ```powershell
   $ProgressPreference = 'SilentlyContinue'
   $dir = "$env:LOCALAPPDATA\Lantern"
   Invoke-WebRequest https://github.com/josh-Bernstein57/lantern/releases/latest/download/lantern-web.zip -OutFile "$env:TEMP\lantern-web.zip"
   Remove-Item "$dir\web" -Recurse -Force -ErrorAction SilentlyContinue
   Expand-Archive "$env:TEMP\lantern-web.zip" -DestinationPath $dir
   [Environment]::SetEnvironmentVariable('JELLYFIN_WEB_DIR', "$dir\web", 'User')
   ```

   This downloads Lantern, unpacks it to `%LOCALAPPDATA%\Lantern\web`, and tells Jellyfin to use that folder.
2. **Sign out of Windows and sign back in** (or restart the PC), so Jellyfin starts with the new setting.
3. Open [http://localhost:8096](http://localhost:8096). You should see the Lantern logo. If you still see the
   old look, press **Ctrl + F5**.

**Update Lantern** whenever you like: right-click the Jellyfin tray icon, choose **Exit**, paste the same
PowerShell lines again, then start Jellyfin from the Start menu.

**Go back a version:** every stable version stays on the
[releases page](https://github.com/josh-Bernstein57/lantern/releases). Paste the same lines with
`latest/download` replaced by the version you want, such as `download/lantern-v0.6.0`.

**Try the beta:** replace `latest/download` with `download/web-beta`. It changes with every improvement, before
it has been tried on real TVs, so keep it off the server your household relies on.

**Updating Jellyfin** works as normal: right-click the tray icon, **Exit**, then run the new installer.
Lantern stays in place.

**Go back to Jellyfin's own interface:** run this in PowerShell, then sign out and back in:

```powershell
[Environment]::SetEnvironmentVariable('JELLYFIN_WEB_DIR', $null, 'User')
```

## 7. Use it

- **In a browser:** `http://<PC address>:8096` from any device on your network (find the PC's address with
  `ipconfig` in PowerShell, under **IPv4 Address**).
- **Jellyfin apps on phones and TVs:** add the server with that same address. The Android and iOS "Jellyfin"
  apps show Lantern, because they display the server's web interface. TV apps (Android TV, Fire TV, Roku, LG,
  Samsung) and Swiftfin have their own built-in look, and they use the hardware transcoding all the same.

## Sharing the GPU with local AI

Transcoding uses the GPU's video engines, which AI models don't use, so the two mostly don't slow each other
down. What they do share is **graphics memory**: each stream being transcoded needs roughly 0.3–1 GB, more for
4K with tone mapping. If an AI model fills the card's memory, a video that needs transcoding fails to start.

- Keep **1–2 GB of GPU memory free** when you load models. **Task Manager → Performance → GPU** shows
  **Dedicated GPU memory** in use.
- If your AI tool keeps models loaded all the time, set it to unload them when idle, or use slightly smaller
  models.
- Tone mapping also uses the GPU's main cores, so heavy AI work and HDR transcoding together are each a little
  slower.

## If something goes wrong

| Problem | Fix |
|---|---|
| The library is empty, or Jellyfin says "path not found" | Check `\\192.168.1.20\video` opens in File Explorer without a password prompt (step 2). The address saved in Credential Manager must be exactly the one you typed in Jellyfin: IP address in both, or NAS name in both. |
| Other devices can't connect | Make sure the PC isn't asleep. Set the network to **Private** and allow Jellyfin in Windows Firewall (step 4). Check the PC's address with `ipconfig`. |
| Still the old Jellyfin look | Sign out of Windows and back in. In a new PowerShell window, `$env:JELLYFIN_WEB_DIR` should print the Lantern folder, and that folder should contain `index.html`. Press **Ctrl + F5** in the browser. |
| Video doesn't start or stops when transcoding | Update the NVIDIA driver. Check GPU memory isn't full (see "Sharing the GPU with local AI"). In **Dashboard → Logs**, the newest `FFmpeg.Transcode` log shows the error. |
| The GPU isn't being used | **Hardware acceleration** must be **NVIDIA NVENC** (step 5). If you also have Intel graphics in the PC, that doesn't matter: Jellyfin still uses the NVIDIA card. |
| New films don't show up | Jellyfin can't see changes on a network share by itself. Click **Dashboard → Scan All Libraries**, or set how often it scans in **Dashboard → Scheduled Tasks → Scan Media Library**. |
| Something in Lantern breaks after a big Jellyfin update | Go back to Jellyfin's own interface (end of step 6) until Lantern catches up, and report it in this repository's issues. |
