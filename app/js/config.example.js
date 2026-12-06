/* Dina Smarter IPTV - built-in default playlist (optional).
 * Copy this file to config.js and fill in your own playlist to have it load automatically on first launch.
 * config.js is ignored by git, so your account never ends up in the repository.
 * Without config.js the app simply opens the "Add playlist" screen. */
var DEFAULT_PLAYLIST = {
  type: 'xtream',            // 'xtream' (server + username + password) or 'm3u' (url)
  name: 'My IPTV',
  server: '',                // e.g. http://example.com:8080
  user: '',
  pass: '',
  url: '',                   // for type 'm3u': the playlist link
  liveExt: 'ts'              // live stream format: 'ts' or 'm3u8'
};
