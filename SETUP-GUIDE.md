# Mego Smarter IPTV – Setup & Install Guide

The app is built for **Samsung UA65TU7000 (2020, Tizen 5.5)** and works on most Samsung TVs from 2017 onwards.

## What you need

| # | Item | Why |
|---|------|-----|
| 1 | ~~Playlist~~ **Already built in** | Put your own playlist in `app/js/config.js` (copy `config.example.js`). The app opens straight to your channels with nothing to type. |
| 2 | A free **Samsung account** | Samsung requires every app installed on a TV to be signed with a certificate tied to your account. |
| 3 | **Tizen Studio** on this PC (free, about 2 GB) | Packages, signs and installs the app. |
| 4 | The PC and the TV on the **same Wi‑Fi/network** | The installer sends the app to the TV over the network. |

Your playlist is saved on the TV, so you add it once. Streams still need internet; "offline" means you never have to type the playlist again.

---

## Step 1 – Test it on your PC first (2 minutes)

Double‑click **`Test-In-Browser.bat`** (Python is already installed on this PC). The app opens at http://localhost:8090.
Your account loads automatically (7,241 channels, 48,734 movies, 14,532 series).

| Keyboard | TV remote |
|---|---|
| Arrow keys | Arrows |
| Enter | OK |
| Esc / Backspace | Back |
| Space | Play/Pause |
| R / G / Y / B | Red / Green / Yellow / Blue |
| I | Info |
| Page Up / Page Down | Channel + / − |
| `[` / `]` | Rewind / Fast‑forward |

> Browser limits: Chrome can't play `.ts` live streams, and many IPTV servers block browser access (CORS). **Both work on the TV.** The browser is only for checking the interface.

---

## Step 2 – Install Tizen Studio (one time)

1. Download **Tizen Studio with IDE installer** for Windows from https://developer.tizen.org/development/tizen-studio/download and install it to `C:\tizen-studio` (the default). It installs its own Java.
2. When it finishes, the **Package Manager** opens. In the **Extension SDK** tab install:
   - **Samsung Certificate Extension**
   - **Samsung TV Extensions** (any 5.x / 6.x)

## Step 3 – Turn on Developer Mode on the TV (one time)

1. On this PC, find your IP: run `ipconfig` and note the **IPv4 Address** (e.g. 192.168.1.20).
2. On the TV open **Apps**.
3. On the Apps screen press **1 2 3 4 5** on the remote. (On the Smart Remote, use the on‑screen number pad: press the **123** button.)
4. Switch **Developer mode = ON**, enter **this PC's IP**, press OK.
5. **Restart the TV:** hold the Power button until the TV turns off and on again.
6. Note the **TV's IP**: Settings › General › Network › Network Status › IP Settings.

## Step 4 – Create your Samsung certificate (one time)

1. In Tizen Studio open **Tools › Device Manager**, click **Remote Device Manager › +**, enter the **TV IP**, port **26101**, and switch **Connection = ON**. Your TV (UA65TU7000) appears in the list.
2. Open **Tools › Certificate Manager** › **+** › choose **Samsung** › **TV** › name the profile, for example `MegoCert`.
3. **Create a new author certificate**: enter a name and a password, sign in with your Samsung account when asked.
4. **Distributor certificate**: choose **Public** privilege. Keep the **DUID of the connected TV** (added automatically from Device Manager), then finish and sign in again if asked.
5. In Certificate Manager, make sure `MegoCert` is the **active** profile (check mark).

## Step 5 – Install the app on the TV

Double‑click **`Install-To-TV.bat`** and answer the two questions:

1. **TV IP address**, e.g. `192.168.1.35`
2. **Certificate profile name**, e.g. `MegoCert`

The script connects to the TV, signs the app, installs it and launches it. It remembers your answers, so next time you just press Enter twice.
The signed package is also saved as `dist\MegoSmarterIPTV.wgt`.

**Mego Smarter IPTV** is now in the TV's **Apps** list. You can move it to the home bar (Apps › select app › Move/Add to Home).

---

## Using the app

- **First launch:** your built‑in account loads automatically and is saved on the TV. Loading the first time takes about 20–40 seconds because of the large lists; after that the app opens instantly from the saved copy. To use another account: header **⇄** icon or Settings › Edit playlist (Xtream Codes or M3U URL).
- **Home:** Live TV · Movies · Series · Live with EPG (TV Guide) · Account · Favorites · Master Search. Header icons: refresh playlist, edit playlist, settings.
- **Live TV:** categories on the left, channels in the middle, now/next program on the right. **OK** = watch, **RED** = favorite.
- **Movies/Series:** poster grid. Series show seasons and episodes, with **Continue** from where you stopped.
- **TV Guide:** timeline grid. **OK** on a channel or a current program = watch; Earlier/Later/Now buttons change the time.
- **Favorites:** Continue Watching, favorite channels, movies and series. **RED** removes an item.

### Player controls

| Key | Live TV | Movies / Episodes |
|---|---|---|
| OK | Show controls | Show controls |
| Up / Down | Previous / next channel | Show controls |
| Left | Channel list | Rewind 10s (holds and adds up) |
| Right | Show controls | Forward 10s |
| Play/Pause, Stop | ✓ | ✓ |
| ⏪ / ⏩ | Channel − / + | −30s / +30s |
| CH + / − | Channel + / − | Next / previous episode |
| Number keys | Jump to channel number | – |
| RED | Audio track | Audio track |
| GREEN | Subtitles (+ size) | Subtitles (+ size) |
| YELLOW | Aspect ratio | Aspect ratio |
| BLUE | Channel list | Playback speed |
| INFO | Show/hide info | Show/hide info |
| Back | Hide controls, then exit | Hide controls, then exit (position saved) |

The controls bar also has: Restart, Previous/Next episode, Speed, **Sleep timer**, and Favorite for live channels. The player resumes movies and episodes where you stopped, plays the next episode automatically (can be turned off in Settings), reconnects dropped live streams and shows a buffering indicator.

### Settings

Edit playlist & EPG link · Refresh playlist / TV guide · Auto refresh (off / every start / daily) · Default aspect ratio · Subtitle size · Seek step · Auto‑play next episode · 12/24‑hour clock · Clear history · Reset app.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Installer: "TV not connected" | Developer Mode must have **this PC's IP**; restart the TV; PC and TV on the same network; try again. |
| Installer: packaging failed | Check the profile name in Certificate Manager and that it is active. |
| Install fails with a certificate/DUID error | The certificate was made without this TV's DUID. Recreate the **distributor** certificate with the TV connected. |
| App disappears after some weeks | Developer certificates and Developer Mode can expire. Run `Install-To-TV.bat` again (renew the certificate if needed). |
| TV Guide is empty | Your current provider sends almost no guide data (only 1 of 7,241 channels has a guide ID). The guide fills in automatically for any channel the provider adds data for. With an M3U playlist, add an **uncompressed XML** EPG link (not `.gz`). |
| Live channel won't start | Settings › **Live stream format** › try **HLS (.m3u8)** instead of TS. Your account allows **1 connection**, so close the stream on other devices first. |
| A channel won't play | Test the same link in VLC. If it plays there, try **Retry**. Some providers limit the number of connections. |
