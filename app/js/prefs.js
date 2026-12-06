/* Dina Smarter IPTV - category preferences (hide / reorder / PIN lock), parental PIN, watched marks.
 * Everything is saved per playlist (ids differ between providers), except the PIN which is for the whole app. */
var Prefs = (function () {
  'use strict';
  function pid() { var p = Store.playlist(); return p ? p.id : 'none'; }
  function key(k) { return k + '.' + pid(); }

  /* ================= parental PIN ================= */
  var unlocked = false;                                   // PIN entered once -> locked categories open until the app closes
  function pin() { return Store.get('pin', null); }
  function setPin(v) { if (v) Store.set('pin', v); else { Store.set('pin', null); } unlocked = false; ver++; }
  function isUnlocked() { return unlocked || !pin(); }    // no PIN set -> locks cannot be enforced
  function lockAgain() { unlocked = false; ver++; }

  /* PIN pad dialog -> Promise(string|null). Works with the remote's number keys or the on-screen pad. */
  function pad(title, msg) {
    return new Promise(function (resolve) {
      var val = '', done = false;
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'del'];
      var html = '<div class="modal-title">' + U.esc(title) + '</div><div class="pin-msg">' + U.esc(msg || '') + '</div>' +
        '<div class="pin-dots"><i></i><i></i><i></i><i></i></div>' +
        '<div class="pin-pad" data-group="pad">' + keys.map(function (k) {
          return '<div class="pin-k f' + (k === '5' ? ' autofocus' : '') + '" data-k="' + k + '">' + (k === 'clr' ? 'Clear' : k === 'del' ? '⌫' : k) + '</div>';
        }).join('') + '</div>';
      var m = Modal.open(html, {
        cls: 'pin', onClose: function () { if (!done) resolve(null); },
        onKey: function (a) {
          if (a.indexOf('digit') === 0) { press(a.charAt(5)); return true; }
          return false;
        }
      });
      function paint() { U.$$('.pin-dots i', m.el).forEach(function (d, i) { d.classList.toggle('on', i < val.length); }); }
      function press(k) {
        if (k === 'clr') val = '';
        else if (k === 'del') val = val.slice(0, -1);
        else if (val.length < 4) val += k;
        paint();
        if (val.length === 4) setTimeout(function () { done = true; Modal.close(); resolve(val); }, 150);
      }
      U.$$('.pin-k', m.el).forEach(function (b) { onOk(b, function () { press(b.getAttribute('data-k')); }); });
    });
  }
  function shake() { U.toast('Wrong PIN'); }
  /* ask for the PIN (if one is set); resolves true when allowed */
  function requirePin(title) {
    if (!pin()) return Promise.resolve(true);
    return pad(title || 'Enter PIN', 'Enter your 4-digit PIN').then(function (v) {
      if (v == null) return false;
      if (v !== pin()) { shake(); return false; }
      unlocked = true; ver++;
      return true;
    });
  }
  /* create a new PIN (typed twice) -> Promise(bool) */
  function createPin() {
    return pad('Create a PIN', 'Choose 4 digits').then(function (a) {
      if (a == null) return false;
      return pad('Create a PIN', 'Type the same 4 digits again').then(function (b) {
        if (b == null) return false;
        if (a !== b) { U.toast('The two PINs were different, try again'); return false; }
        setPin(a); unlocked = true;
        U.toast('PIN saved');
        return true;
      });
    });
  }

  /* ================= categories ================= */
  var ver = 0, catMemo = {}, visMemo = {};
  function cats(type) {
    var mk = key('cats') + '|' + ver, c = catMemo[type];
    if (c && c.k === mk) return c.p;
    var all = Store.get(key('cats'), {}), p = all[type] || {};
    p = { hidden: p.hidden || {}, locked: p.locked || {}, order: p.order || [] };
    catMemo[type] = { k: mk, p: p };
    return p;
  }
  function saveCats(type, p) {
    var all = Store.get(key('cats'), {});
    all[type] = p;
    Store.set(key('cats'), all);
    ver++;
  }
  function isHidden(type, id) { return !!cats(type).hidden[id]; }
  function isLocked(type, id) { return !!cats(type).locked[id] && !!pin(); }
  /* items of hidden or (still) locked categories are left out of "All", search and the home rows */
  function blocked(type, catId) {
    var p = cats(type);
    return !!(p.hidden[catId] || (p.locked[catId] && !isUnlocked()));
  }
  function visibleItems(type, items) {
    var p = cats(type), open = isUnlocked();
    var any = Object.keys(p.hidden).length || (!open && Object.keys(p.locked).length);
    if (!any) return items;
    var mk = key('cats') + '|' + ver + '|' + open, v = visMemo[type];
    if (v && v.k === mk && v.src === items) return v.list;
    var list = items.filter(function (it) { return !p.hidden[it.cat] && (open || !p.locked[it.cat]); });
    visMemo[type] = { k: mk, src: items, list: list };
    return list;
  }
  /* provider categories in the user's order (moved ones first, the rest as the provider sends them) */
  function ordered(type, list) {
    var p = cats(type), pos = {};
    p.order.forEach(function (id, i) { pos[id] = i; });
    return list.map(function (c, i) { return { c: c, k: c.id in pos ? pos[c.id] : 100000 + i }; })
      .sort(function (a, b) { return a.k - b.k; })
      .map(function (x) { return x.c; });
  }

  /* ================= watched marks ================= */
  var wKey = null, wMap = null, wVer = 0, sMemo = null;
  function wm() {
    var k = key('watched');
    if (wKey !== k || !wMap) { wMap = Store.get(k, {}); wKey = k; wVer++; }
    return wMap;
  }
  function isWatched(k) { return !!wm()[k]; }
  /* entries: [{k: 'e:123' | 'm:55', s: seriesId}] */
  function setWatched(entries, on) {
    var m = wm(), now = Date.now();
    entries.forEach(function (e) {
      if (on) m[e.k] = { t: now, s: e.s || '' };
      else delete m[e.k];
      if (on) Store.setResume(e.k, 0, 0);                 // finished: leave "Continue watching"
    });
    var keys = Object.keys(m);
    if (keys.length > 6000) keys.sort(function (a, b) { return m[a].t - m[b].t; }).slice(0, keys.length - 6000).forEach(function (k) { delete m[k]; });
    Store.set(wKey, m);
    wVer++;
  }
  /* how many episodes of a series are marked watched */
  function seriesWatched(seriesId) {
    var m = wm();
    if (!sMemo || sMemo.v !== wVer || sMemo.k !== wKey) {
      var c = {};
      Object.keys(m).forEach(function (k) { var s = m[k].s; if (s) c[s] = (c[s] || 0) + 1; });
      sMemo = { v: wVer, k: wKey, c: c };
    }
    return sMemo.c[seriesId] || 0;
  }

  return {
    pin: pin, setPin: setPin, requirePin: requirePin, createPin: createPin, isUnlocked: isUnlocked, lockAgain: lockAgain,
    cats: cats, saveCats: saveCats, isHidden: isHidden, isLocked: isLocked, blocked: blocked, visibleItems: visibleItems, ordered: ordered,
    isWatched: isWatched, setWatched: setWatched, seriesWatched: seriesWatched
  };
})();
