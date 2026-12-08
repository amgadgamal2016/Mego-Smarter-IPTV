/* Dina Smarter IPTV - persistent storage (saved on the TV, survives restarts) */
var Store = (function () {
  'use strict';
  var P = 'mego.';
  var LS = null;
  try { LS = window.localStorage; } catch (e) { LS = null; }
  var mem = {};

  function get(k, def) {
    try {
      var v = LS ? LS.getItem(P + k) : mem[k];
      return v == null ? def : JSON.parse(v);
    } catch (e) { return def; }
  }
  function set(k, v) {
    var s = JSON.stringify(v);
    try { if (LS) LS.setItem(P + k, s); else mem[k] = s; } catch (e) { console.warn('storage full', e); }
  }
  function del(k) { try { if (LS) LS.removeItem(P + k); else delete mem[k]; } catch (e) { /* ignore */ } }

  /* ---------- settings ---------- */
  var DEFAULTS = {
    aspect: 'auto',        // auto | letterbox | full | zoom
    subSize: 'medium',     // small | medium | large
    h24: false,
    autoNext: true,
    autoRefresh: 'off',    // off | start | daily
    seekStep: 10,          // seconds
    theme: 'classic',      // classic | dark | midnight | emerald | purple | burgundy | sunset | aurora | ramadan | eid | christmas
    newHours: 24           // movies / series added in the last N hours get a NEW ribbon
  };
  function settings() {
    var s = get('settings', {});
    Object.keys(DEFAULTS).forEach(function (k) { if (!(k in s)) s[k] = DEFAULTS[k]; });
    return s;
  }
  function setSetting(k, v) { var s = settings(); s[k] = v; set('settings', s); }

  /* ---------- playlists (several, one active; saved permanently) ----------
   * favorites / history / resume are kept per playlist (ids differ between providers) */
  var SCOPED = ['fav', 'recent', 'resume', 'watched', 'cats'];
  function migrate() {
    if (get('playlists', null)) return;
    var old = get('playlist', null);
    if (!old) { set('playlists', []); return; }
    old.id = old.id || 'p1';
    set('playlists', [old]);
    set('activePl', old.id);
    SCOPED.forEach(function (k) { var v = get(k, null); if (v != null) set(k + '.' + old.id, v); del(k); });
    del('playlist');
  }
  migrate();
  function playlists() { return get('playlists', []); }
  function activeId() { return get('activePl', null); }
  function playlist() {
    var list = playlists(), id = activeId();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0] || null;
  }
  function sk(k) { var p = playlist(); return k + '.' + (p ? p.id : 'none'); }
  /* add (no id) or update (same id); the saved playlist becomes the active one */
  function savePlaylist(pl) {
    var list = playlists(), found = false;
    if (!pl.id) pl.id = 'p' + Date.now().toString(36);
    for (var i = 0; i < list.length; i++) if (list[i].id === pl.id) { list[i] = pl; found = true; }
    if (!found) list.push(pl);
    set('playlists', list);
    set('activePl', pl.id);
    return pl;
  }
  function updatePlaylist(id, patch) {
    var list = playlists();
    list.forEach(function (p) { if (p.id === id) Object.keys(patch).forEach(function (k) { p[k] = patch[k]; }); });
    set('playlists', list);
  }
  function setActive(id) { set('activePl', id); }
  /* remove one playlist (default: the active one) with its favorites, history and cache */
  function removePlaylist(id) {
    id = id || activeId();
    var list = playlists().filter(function (p) { return p.id !== id; });
    set('playlists', list);
    SCOPED.forEach(function (k) { del(k + '.' + id); });
    if (activeId() === id) { if (list.length) set('activePl', list[0].id); else del('activePl'); }
    return cacheDel('content:' + id);
  }

  /* ---------- favorites ---------- */
  function favKey(type, id) { return type + ':' + id; }
  function favorites() { return get(sk('fav'), {}); }
  function isFav(type, id) { return !!favorites()[favKey(type, id)]; }
  function toggleFav(type, item) {
    var f = favorites(), k = favKey(type, item.id);
    if (f[k]) delete f[k];
    else f[k] = { type: type, id: item.id, name: item.name, logo: item.logo, t: Date.now() };
    set(sk('fav'), f);
    return !!f[k];
  }

  /* ---------- recently watched live channels ---------- */
  function recent() { return get(sk('recent'), []); }
  function addRecent(item) {
    var r = recent().filter(function (x) { return x.id !== item.id; });
    r.unshift({ id: item.id, name: item.name, logo: item.logo, t: Date.now() });
    set(sk('recent'), r.slice(0, 30));
  }

  /* ---------- continue watching (movies / episodes) ---------- */
  function resumeAll() { return get(sk('resume'), {}); }
  function clearHistory() { set(sk('resume'), {}); set(sk('recent'), []); }
  function getResume(key) { return resumeAll()[key] || null; }
  function setResume(key, pos, dur, meta) {
    var r = resumeAll();
    if (!dur || pos < 30000 || pos > dur - 60000) delete r[key];
    else r[key] = { pos: pos, dur: dur, t: Date.now(), meta: meta || (r[key] && r[key].meta) || {} };
    var keys = Object.keys(r).sort(function (a, b) { return r[b].t - r[a].t; });
    keys.slice(60).forEach(function (k) { delete r[k]; });
    set(sk('resume'), r);
  }

  /* ---------- big cache (playlist content, EPG) in IndexedDB ---------- */
  var dbp = null, memCache = {};
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      try {
        var req = window.indexedDB.open('mego', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('cache'); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbp;
  }
  function cacheGet(key) {
    return idb().then(function (db) {
      if (!db) return memCache[key] || null;
      return new Promise(function (resolve) {
        try {
          var r = db.transaction('cache', 'readonly').objectStore('cache').get(key);
          r.onsuccess = function () { resolve(r.result || null); };
          r.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }
  function cacheSet(key, val) {
    return idb().then(function (db) {
      if (!db) { memCache[key] = val; return; }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction('cache', 'readwrite');
          tx.objectStore('cache').put(val, key);
          tx.oncomplete = function () { resolve(); };
          tx.onerror = function () { memCache[key] = val; resolve(); };
        } catch (e) { memCache[key] = val; resolve(); }
      });
    });
  }
  function cacheDel(key) {
    delete memCache[key];
    return idb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction('cache', 'readwrite');
          tx.objectStore('cache').delete(key);
          tx.oncomplete = function () { resolve(); };
          tx.onerror = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    });
  }
  function cacheClear() {
    memCache = {};
    return idb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        var tx = db.transaction('cache', 'readwrite');
        tx.objectStore('cache').clear();
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    });
  }

  return {
    get: get, set: set, settings: settings, setSetting: setSetting,
    playlist: playlist, playlists: playlists, savePlaylist: savePlaylist, updatePlaylist: updatePlaylist,
    setActive: setActive, removePlaylist: removePlaylist, clearHistory: clearHistory,
    favorites: favorites, isFav: isFav, toggleFav: toggleFav,
    recent: recent, addRecent: addRecent,
    resumeAll: resumeAll, getResume: getResume, setResume: setResume,
    cacheGet: cacheGet, cacheSet: cacheSet, cacheDel: cacheDel, cacheClear: cacheClear
  };
})();
