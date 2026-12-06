# Mego Smarter IPTV

A fast, TV-friendly IPTV player for **Samsung Smart TVs (Tizen)**, made for the remote control.
It plays your own **Xtream Codes** account or **M3U** playlist. No content is included.

> The app shows as **Dina Smarter IPTV** on the TV.

## Features

- **Live TV, Movies, Series**, with an animated category menu, search in the top bar, and a channel preview with now/next programs
- **Master Search** across everything, in Arabic and English, tolerant of typos
- **Built-in Arabic / English keyboard** (the TV's own keyboard has no Arabic)
- **Sorting**: latest added, top rated, year, name A–Z / Z–A (remembered per section)
- **Series**: episode counts, "+N NEW" ribbons, episodes in a grid or list, oldest/newest first
- **Watched marks**: automatic at the end, or by hand per episode, season or movie
- **Home row** with new episodes of your favorite series
- **Hide, reorder and PIN-lock categories** (parental PIN)
- **Multiple playlists**, favorites, continue watching, resume
- **Player**: Samsung AVPlay (TS, HLS, MP4, MKV), audio and subtitle tracks, aspect ratio, speed, sleep timer, next-episode countdown
- **Careful with one-connection accounts**: the old stream is released before the next one opens, and a short countdown appears when you reopen the same video too soon

## Setup

1. Optional: copy `app/js/config.example.js` to `app/js/config.js` and fill in your playlist, so it loads on first start.
   `config.js` is in `.gitignore`, so your account stays on your PC.
2. Install Tizen Studio with the TV extensions and a Samsung certificate profile.
3. Turn on Developer Mode on the TV and run `Install-To-TV.bat`.

Full step-by-step guide: [SETUP-GUIDE.md](SETUP-GUIDE.md)

## Test in a browser

Run `Test-In-Browser.bat`, then open `http://localhost:8090`.
Keys: arrows move, Enter = OK, Esc/Backspace = Back, R / G / Y / B = color buttons.

## Project layout

```
app/            the TV app (config.xml, index.html, css/, js/, icons)
  js/api.js       playlist loading (Xtream / M3U), EPG, cache
  js/player.js    AVPlay / HTML5 player
  js/screens.js   all screens
  js/prefs.js     categories, PIN, watched marks
tools/          install scripts for the TV
```

## Disclaimer

This is only a player. It contains no channels, movies or series, and it does not provide any.
You are responsible for the content you load into it.
