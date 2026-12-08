/* Dina Smarter IPTV - boot, key handling, clock */
var App = (function () {
  'use strict';
  var app = { scale: 1 };

  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    app.scale = s;
    var st = document.getElementById('stage');
    st.style.transform = 'scale(' + s + ')';
    st.style.left = Math.round((window.innerWidth - 1920 * s) / 2) + 'px';
    st.style.top = Math.round((window.innerHeight - 1080 * s) / 2) + 'px';
  }

  function registerKeys() {
    try {
      var keys = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind',
        'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'Info',
        '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
      keys.forEach(function (k) { try { tizen.tvinputdevice.registerKey(k); } catch (e) { } });
    } catch (e) { /* not on a TV */ }
  }

  function onKeyDown(e) {
    if (Kbd.isOpen()) { e.preventDefault(); Kbd.onKey(e); return; }
    var a = keyAction(e);
    if (!a) return;
    if (a === 'blur') {
      e.preventDefault();
      var inp = document.activeElement;
      inp.blur();
      var dir = (e.keyCode === KEY.DOWN || e.keyCode === KEY.DONE || e.keyCode === KEY.ENTER) ? 'down' : e.keyCode === KEY.UP ? 'up' : null;
      if (inp.__onDone) inp.__onDone();
      if (dir) {
        var tp = Router.top();
        if (!(tp && tp.onKey && tp.onKey(dir) === true)) Nav.move(dir);
      }
      return;
    }
    e.preventDefault();
    if (Modal.isOpen()) {
      if (Modal.key(a)) return;
      if (a === 'back') Modal.close();
      else if (a === 'ok') Nav.activate();
      else if (a === 'left' || a === 'right' || a === 'up' || a === 'down') Nav.move(a);
      return;
    }
    var top = Router.top();
    if (top && top.onKey && top.onKey(a) === true) return;
    if (a === 'left' || a === 'right' || a === 'up' || a === 'down') Nav.move(a);
    else if (a === 'ok') Nav.activate();
    else if (a === 'back') Router.back();
  }

  function tick() {
    var h24 = Store.settings().h24, d = new Date();
    U.$$('.clock-time').forEach(function (el) { el.textContent = U.fmtClock(d, h24); });
    U.$$('.clock-date').forEach(function (el) { el.textContent = U.fmtDate(d); });
  }

  function exit() {
    Modal.confirm('Exit', 'Do you want to exit Dina Smarter IPTV?', 'Exit').then(function (ok) {
      if (!ok) return;
      try { tizen.application.getCurrentApplication().exit(); } catch (e) { U.toast('Exit is available on the TV'); }
    });
  }

  function start() {
    I18n.start();
    App.setTheme(Store.settings().theme);
    fit();
    window.addEventListener('resize', fit);
    registerKeys();
    document.addEventListener('keydown', onKeyDown);
    // mouse / pointer: follow hover ONLY for a real, recent mouse movement.
    // (The TV browser fires fake mouse events while lists scroll, which used to steal focus.)
    var lastX = -1, lastY = -1, lastMove = 0;
    document.addEventListener('keydown', function () { lastMove = 0; }, true);
    document.addEventListener('mousemove', function (e) {
      if (Math.abs(e.screenX - lastX) + Math.abs(e.screenY - lastY) > 3) { lastMove = Date.now(); }
      lastX = e.screenX; lastY = e.screenY;
    });
    document.addEventListener('mouseover', function (e) {
      if (Date.now() - lastMove > 150) return;
      var f = e.target.closest && e.target.closest('.f');
      var root = Modal.top() || (Router.top() && Router.top().el);
      if (f && root && root.contains(f) && f !== Nav.current()) Nav.focus(f);
    });
    tick();
    setInterval(tick, 10000);

    var pl = Store.playlist();
    if (!pl && window.DEFAULT_PLAYLIST && (DEFAULT_PLAYLIST.server || DEFAULT_PLAYLIST.url)) {
      pl = JSON.parse(JSON.stringify(DEFAULT_PLAYLIST));
      pl.added = Date.now();
      Store.savePlaylist(pl);
    }
    if (!pl) { Router.reset(Screens.setup); return; }
    U.loader(true, 'Loading your playlist…');
    var s = Store.settings();
    var progress = function (t) { U.loader(true, t); };
    Api.loadContent(false, progress).then(function (c) {
      var stale = s.autoRefresh === 'start' || (s.autoRefresh === 'daily' && Date.now() - c.updated > 86400000);
      return stale ? Api.loadContent(true, progress).catch(function () { return c; }) : c;
    }).then(function () {
      U.loader(false);
      Router.reset(Screens.home);
      Api.loadEpg(false).then(function () { /* ready in background */ });
    }).catch(function (e) {
      U.loader(false);
      U.toast('Could not load playlist: ' + e.message, 6000);
      Router.reset(Screens.setup);
    });
  }

  /* Settings > Theme: a class on <html>, applied at once (no restart) */
  function setTheme(t) {
    var h = document.documentElement;
    h.className = h.className.replace(/(^|\s)theme-\S+/g, ' ').trim();
    if (/^(dark|midnight|emerald|purple|burgundy|sunset|aurora|ramadan|eid|christmas)$/.test(t)) h.classList.add('theme-' + t);   // removed / unknown themes fall back to Classic
  }
  app.setTheme = setTheme;
  app.exit = exit;
  app.tick = tick;
  app.start = start;
  return app;
})();

window.addEventListener('load', App.start);
