/* Dina Smarter IPTV - screens */
var Screens = (function () {
  'use strict';
  var esc = U.esc;
  var CHUNK = 60;

  function topbar(title, ic) {
    return '<div class="topbar">' +
      '<div class="tb-back f" data-group="top">' + U.icon('back') + '</div>' +
      '<div class="tb-title">' + (ic ? U.icon(ic) : '') + '<span>' + esc(title) + '</span></div>' +
      '<div class="tb-right"><span class="clock-time"></span><span class="clock-date"></span></div>' +
      '</div>';
  }
  function bindTop(el) { var b = U.$('.tb-back', el); if (b) onOk(b, function () { Router.back(); }); }
  function hints(list) {
    return '<div class="hintbar">' + list.map(function (h) {
      return '<span class="hint"><i class="key ' + h[0] + '">' + (h[0] === 'ok' ? 'OK' : '') + '</i>' + esc(h[1]) + '</span>';
    }).join('') + '</div>';
  }
  function content() { return Api.getContent() || { live: { cats: [], items: [] }, movie: { cats: [], items: [] }, series: { cats: [], items: [] } }; }
  function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function expiry() {
    var a = Api.account();
    if (!a || !a.exp_date || a.exp_date === 'null') return 'Unlimited';
    return U.fmtShortDate(+a.exp_date * 1000);
  }
  function findById(type, id) {
    var items = content()[type].items;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }

  var idMaps = {};
  function idMap(type) {
    var items = content()[type].items, m = idMaps[type];
    if (m && m.src === items) return m.map;
    var map = {};
    items.forEach(function (it) { map[it.id] = it; });
    idMaps[type] = { src: items, map: map };
    return map;
  }
  function ago(sec) {
    if (!sec) return '';
    var d = Math.floor((Date.now() - sec * 1000) / 86400000);
    return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago';
  }
  /* newest n items without sorting the whole list (fast on big playlists) */
  var topMemo = {};
  function newest(type, n) {
    var items = Prefs.visibleItems(type, content()[type].items), mk = Prefs.cats(type), t = topMemo[type];
    if (t && t.src === items && t.mk === mk) return t.list;
    var val = function (x) { return (x.ad || x.lm || 0) * 1e7 + (+x.id || 0) / 1e3; };
    var top = [];
    for (var i = 0; i < items.length; i++) {
      var v = val(items[i]);
      if (top.length < n || v > top[top.length - 1].v) {
        var j = top.length;
        while (j > 0 && top[j - 1].v < v) j--;
        top.splice(j, 0, { v: v, it: items[i] });
        if (top.length > n) top.pop();
      }
    }
    var list = top.map(function (x) { return x.it; });
    topMemo[type] = { src: items, mk: mk, list: list };
    return list;
  }
  function openManage(type) {
    Prefs.requirePin('Manage categories').then(function (ok) { if (ok) Router.push(manageCats, { type: type }); });
  }
  var CHECK = '<span class="w-badge">' + U.icon('check') + '</span>';
  /* how long something counts as NEW (Settings > Mark as NEW for) */
  function isNewTs(sec) { return !!sec && Date.now() - sec * 1000 < (Store.settings().newHours || 24) * 3600000; }
  var NEW_RIBBON = '<div class="ep-badge ep-ribbon"><span>NEW</span></div>';
  var NEW_OPTS = [[12, '12 hours'], [24, '1 day'], [48, '2 days'], [72, '3 days'], [168, '7 days'], [336, '14 days']];
  var THEMES = [['classic', 'Classic'], ['dark', 'Dark'], ['midnight', 'Midnight Blue'], ['emerald', 'Emerald'], ['purple', 'Royal Purple'], ['burgundy', 'Burgundy'], ['sunset', 'Sunset'], ['aurora', 'Aurora'],
    ['ramadan', 'Ramadan'], ['eid', 'Eid'], ['christmas', 'Christmas']];
  function themeLabel(t) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i][0] === t) return THEMES[i][1]; return 'Classic'; }
  function newLabel(h) { for (var i = 0; i < NEW_OPTS.length; i++) if (NEW_OPTS[i][0] === h) return NEW_OPTS[i][1]; return h + ' hours'; }

  function loaderProgress(t) { U.loader(true, t); }

  function refreshPlaylist(then) {
    U.loader(true, 'Updating playlist…');
    return Api.loadContent(true, loaderProgress).then(function () {
      if (!Api.epgUrl()) return;
      U.loader(true, 'Loading TV guide…');
      return Api.loadEpg(true).catch(function (e) { U.toast(e.message, 4000); });
    }).then(function () {
      U.loader(false);
      U.toast('Playlist updated');
      if (then) then();
    }).catch(function (e) { U.loader(false); U.toast('Update failed: ' + e.message, 5000); });
  }

  /* Save a playlist, download everything, go home */
  function applyPlaylist(newPl, restore) {
    U.loader(true, 'Connecting…');
    Store.savePlaylist(newPl);
    Api.resetMemory();
    return Api.loadContent(true, loaderProgress).then(function (c) {
      if (!Api.epgUrl()) return c;
      U.loader(true, 'Loading TV guide…');
      return Api.loadEpg(true).catch(function (e) { U.toast(e.message, 4500); }).then(function () { return c; });
    }).then(function (c) {
      U.loader(false);
      U.toast('Loaded ' + fmtNum(c.live.items.length) + ' channels, ' + fmtNum(c.movie.items.length) + ' movies, ' + fmtNum(c.series.items.length) + ' series', 4000);
      Router.reset(home);
    }).catch(function (e) {
      U.loader(false);
      if (restore) restore();
      Api.resetMemory();
      if (Store.playlist()) Api.loadContent(false).catch(function () { });
      U.toast('Could not load playlist: ' + e.message, 6000);
      throw e;
    });
  }

  /* Make a saved playlist the active one (uses its cache when there is one) */
  function switchPlaylist(id) {
    var prev = Store.playlist();
    Store.setActive(id);
    Api.resetMemory();
    U.loader(true, 'Opening ' + ((Store.playlist() || {}).name || 'playlist') + '…');
    return Api.loadContent(false, loaderProgress).then(function () {
      U.loader(false);
      Router.reset(home);
      U.toast('Now using: ' + Store.playlist().name);
      Api.loadEpg(false).then(function () { });
    }).catch(function (e) {
      U.loader(false);
      if (prev) Store.setActive(prev.id);
      Api.resetMemory();
      Api.loadContent(false).catch(function () { });
      U.toast('Could not open playlist: ' + e.message, 6000);
    });
  }

  /* =============== SETUP / EDIT PLAYLIST =============== */
  function setup(params) {
    params = params || {};
    var first = !Store.playlists().length;
    var saved = params.add ? null : (params.pl || Store.playlist());
    var editing = !!saved;
    var pl = saved || (first ? (window.DEFAULT_PLAYLIST || {}) : {});
    var mode = pl.type === 'm3u' || (pl.url && !pl.server) ? 'm3u' : 'xtream';
    var el = U.h('<div class="setup">' +
      '<div class="setup-left">' + U.logoHTML() +
      '<div class="setup-tag">Your channels, movies and series.<br>All your playlists, saved on your TV.</div>' +
      '<ul class="setup-points"><li>' + U.icon('check') + 'Add your playlist once – it stays saved</li><li>' + U.icon('check') + 'Live TV, Movies, Series & TV Guide</li><li>' + U.icon('check') + 'Favorites & Continue watching</li></ul></div>' +
      '<div class="setup-card">' +
      '<div class="setup-title">' + (editing ? 'Edit playlist' : first ? 'Add your playlist' : 'Add another playlist') + '</div>' +
      '<div class="seg" data-group="seg"><div class="seg-btn f" data-m="xtream">Xtream Codes</div><div class="seg-btn f" data-m="m3u">M3U URL</div></div>' +
      '<label>Playlist name</label><input class="f inp" id="pl-name" type="text" placeholder="My IPTV" value="' + esc(pl.name || '') + '">' +
      '<div class="mode-x"><label>Server URL</label><input class="f inp" id="pl-server" type="url" placeholder="http://server.com:8080" value="' + esc(pl.server || '') + '">' +
      '<div class="row2"><div><label>Username</label><input class="f inp" id="pl-user" type="text" value="' + esc(pl.user || '') + '"></div>' +
      '<div><label>Password</label><input class="f inp" id="pl-pass" type="text" value="' + esc(pl.pass || '') + '"></div></div></div>' +
      '<div class="mode-m"><label>M3U playlist URL</label><input class="f inp" id="pl-url" type="url" placeholder="http://server:port/get.php?username=...&password=...&type=m3u_plus" value="' + esc(pl.url || '') + '">' +
      '<label>EPG (XMLTV) URL <em>optional – used for the TV Guide</em></label><input class="f inp" id="pl-epg" type="url" placeholder="http://server:port/xmltv.php?..." value="' + esc(pl.epg || '') + '"></div>' +
      '<div class="setup-btns" data-group="sbtn">' +
      '<div class="btn f" id="pl-save">' + U.icon('check') + 'Save & Load</div>' +
      (first ? '<div class="btn ghost f" id="pl-demo">Try demo</div>' : '<div class="btn ghost f" id="pl-cancel">Cancel</div>') +
      '</div><div class="setup-note">Tip: press OK on a field to open the TV keyboard.</div></div></div>');
    var $ = function (s) { return U.$(s, el); };

    function setMode(m) {
      mode = m;
      el.classList.toggle('is-m3u', m === 'm3u');
      U.$$('.seg-btn', el).forEach(function (b) { b.classList.toggle('selected', b.getAttribute('data-m') === m); });
    }
    U.$$('.seg-btn', el).forEach(function (b) { onOk(b, function () { setMode(b.getAttribute('data-m')); }); });
    setMode(mode);

    function save(demo) {
      var name = $('#pl-name').value.trim(), newPl;
      if (demo) newPl = { type: 'm3u', name: 'Demo', url: 'demo/demo.m3u', epg: 'demo/demo-epg.xml' };
      else if (mode === 'xtream') {
        newPl = { type: 'xtream', name: name || 'My IPTV', server: $('#pl-server').value.trim(), user: $('#pl-user').value.trim(), pass: $('#pl-pass').value.trim(),
          liveExt: (saved && saved.liveExt) || pl.liveExt || 'ts' };
        if (!newPl.server || !newPl.user || !newPl.pass) { U.toast('Please fill server, username and password'); return; }
        if (!name) newPl.name = hostName(newPl.server);
      } else {
        newPl = { type: 'm3u', name: name || 'My IPTV', url: $('#pl-url').value.trim(), epg: $('#pl-epg').value.trim() };
        if (!newPl.url) { U.toast('Please enter the M3U playlist URL'); Nav.focus($('#pl-url')); return; }
      }
      var prevActive = Store.playlist(), restore;
      if (saved) {
        var backup = JSON.parse(JSON.stringify(saved));
        newPl.id = saved.id;
        newPl.added = saved.added || Date.now();
        newPl.counts = saved.counts;
        restore = function () { Store.savePlaylist(backup); if (prevActive) Store.setActive(prevActive.id); };
      } else {
        newPl.added = Date.now();
        restore = function () { Store.removePlaylist(newPl.id); if (prevActive) Store.setActive(prevActive.id); };
      }
      applyPlaylist(newPl, restore).catch(function () { });
    }
    onOk($('#pl-save'), function () { save(false); });
    if (first) onOk($('#pl-demo'), function () { save(true); });
    else onOk($('#pl-cancel'), function () { Router.back(); });
    return { el: el, initialFocus: function () { return $('#pl-save'); } };
  }

  /* Open the TV's YouTube app (Mego keeps running in the background; BACK/HOME returns) */
  function openYouTube() {
    var ids = ['111299001912', '9Ur5IzDKqV.TizenYouTube'];
    function tryNext(i) {
      if (i >= ids.length) { U.toast('YouTube app not found on this TV'); return; }
      try {
        tizen.application.launch(ids[i], function () { }, function () { tryNext(i + 1); });
      } catch (e) {
        if (typeof tizen === 'undefined') U.toast('YouTube opens on the TV (not in browser test mode)');
        else tryNext(i + 1);
      }
    }
    U.toast('Opening YouTube…');
    tryNext(0);
  }

  /* =============== HOME =============== */
  function home() {
    var c = content(), pl = Store.playlist() || {};
    var el = U.h('<div class="home"><div class="home-scroll scroll">' +
      '<div class="home-head">' + U.logoHTML() +
      '<div class="hh-clock"><span class="clock-time"></span><span class="clock-date"></span></div>' +
      '<div class="hh-search f" data-group="head">' + U.icon('search') + '<span>Master Search</span></div>' +
      '<div class="hh-icons" data-group="head">' +
      '<div class="round-btn f yt" id="h-youtube" title="YouTube">' + U.icon('youtube') + '</div>' +
      '<div class="round-btn f" id="h-refresh" title="Refresh">' + U.icon('refresh') + '</div>' +
      '<div class="round-btn f" id="h-edit" title="Playlists">' + U.icon('swap') + '</div>' +
      '<div class="round-btn f" id="h-settings" title="Settings">' + U.icon('gear') + '</div>' +
      '</div></div>' +
      '<div class="tile live f" id="t-live">' + U.icon('tv', 'tile-ic') + '<div class="tile-name">LIVE TV</div><div class="tile-count">' + fmtNum(c.live.items.length) + ' channels</div>' + '</div>' +
      '<div class="tile movies f" id="t-movies">' + U.icon('playCircle', 'tile-ic') + '<div class="tile-name">MOVIES</div><div class="tile-count">' + fmtNum(c.movie.items.length) + ' movies</div>' + '</div>' +
      '<div class="tile series f" id="t-series">' + U.icon('clapper', 'tile-ic') + '<div class="tile-name">SERIES</div><div class="tile-count">' + fmtNum(c.series.items.length) + ' series</div>' + '</div>' +
      '<div class="small-btn f" id="b-epg">' + U.icon('guide') + '<span>Live with EPG</span></div>' +
      '<div class="small-btn f" id="b-account">' + U.icon('info') + '<span>ACCOUNT</span></div>' +
      '<div class="small-btn f" id="b-fav">' + U.icon('star') + '<span>FAVORITES</span><span class="fav-count"></span></div>' +
      '<div class="home-foot"><span>Expiration : ' + expiry() + '</span>' +
      '</div>' +
      '<div class="home-rows"></div>' +
      '</div></div>');
    var $ = function (s) { return U.$(s, el); };
    var hs = $('.home-scroll'), rowsBox = $('.home-rows'), rows = [];
    // the top part (header, tiles) always shows from the very top
    U.$$('.f', el).forEach(function (n) { n.__onfocus = function () { hs.scrollTop = 0; hs.__ty = 0; hs.__tyAt = Date.now(); }; });

    function homeRows() {
      var out = [], r = Store.resumeAll(), mv = idMap('movie'), sr = idMap('series');
      // 2) new episodes of your favorite series
      var fav = Store.favorites(), ne = [];
      Object.keys(fav).forEach(function (k) {
        var f = fav[k];
        if (f.type !== 'series') return;
        var se = sr[f.id];
        if (!se || Prefs.blocked('series', se.cat)) return;
        var c = Api.epCount(se), n = c && c.seen != null && c.n > c.seen ? c.n - c.seen : 0;
        var fresh = isNewTs(se.lm);
        if (!n && !fresh) return;
        ne.push({ lm: se.lm || 0, logo: se.logo, title: cleanTitle(se.name), badge: n ? '+' + n + ' NEW' : 'NEW',
          sub: n ? n + ' new episode' + (n > 1 ? 's' : '') : 'Updated ' + ago(se.lm), open: function () { Router.push(seriesDetail, { item: se }); } });
      });
      ne.sort(function (a, b) { return b.lm - a.lm; });
      if (ne.length) out.push({ title: 'New Episodes of Your Series', ic: 'star', items: ne.slice(0, 20) });
      return out;
    }
    function hcard(x, ri, i) {
      return '<div class="hcard f" data-r="' + ri + '" data-i="' + i + '">' + U.imgHTML(x.logo, x.title, 'poster') +
        (x.badge ? '<div class="ep-badge ep-ribbon"><span>' + x.badge + '</span></div>' : '') + (x.watched ? CHECK : '') +
        (x.pct ? '<div class="card-prog"><i style="width:' + Math.round(x.pct * 100) + '%"></i></div>' : '') +
        '<div class="card-title" dir="auto">' + esc(x.title) + '</div><div class="card-sub">' + esc(x.sub || '') + '&nbsp;</div></div>';
    }
    function renderRows() {
      rows = homeRows();
      rowsBox.innerHTML = rows.map(function (r, ri) {
        return '<div class="hrow"><div class="hrow-title">' + U.icon(r.ic) + '<span>' + esc(r.title) + '</span></div>' +
          '<div class="hrow-list hscroll" data-group="hr' + ri + '" data-remember="1">' + r.items.map(function (x, i) { return hcard(x, ri, i); }).join('') + '</div></div>';
      }).join('');
      U.$$('.hcard', rowsBox).forEach(function (n) {
        onOk(n, function () { rows[+n.getAttribute('data-r')].items[+n.getAttribute('data-i')].open(); });
      });
      U.lazyImages(rowsBox);
    }
    renderRows();
    onOk($('#t-live'), function () { Router.push(browse, { type: 'live' }); });
    onOk($('#t-movies'), function () { Router.push(browse, { type: 'movie' }); });
    onOk($('#t-series'), function () { Router.push(browse, { type: 'series' }); });
    ['#h-refresh'].forEach(function (s) {
      onOk($(s), function () { refreshPlaylist(function () { Router.reset(home); }); });
    });
    onOk($('#b-epg'), function () { Router.push(guide); });
    onOk($('#b-account'), function () { Router.push(account); });
    onOk($('#b-fav'), function () { Router.push(favorites); });
    onOk($('.hh-search'), function () { Router.push(search); });
    onOk($('#h-edit'), function () { Router.push(playlists); });
    onOk($('#h-settings'), function () { Router.push(settings); });
    onOk($('#h-youtube'), openYouTube);
    function favCount() {
      var f = Store.favorites(), n = 0;
      Object.keys(f).forEach(function (k) { var x = f[k]; if (findById(x.type, x.id)) n++; });
      $('.fav-count').textContent = n ? fmtNum(n) : '';
    }
    favCount();
    return {
      el: el, initialFocus: function () { return $('#t-live'); },
      onShow: function (back) {
        if (!back) return;
        favCount();
        var lf = this.lastFocus, ri = lf && rowsBox.contains(lf) ? lf.getAttribute('data-r') : null, ii = lf ? lf.getAttribute('data-i') : null;
        renderRows();
        if (ri != null) this.lastFocus = U.$('.hcard[data-r="' + ri + '"][data-i="' + ii + '"]', rowsBox) || U.$('.hcard[data-r="' + ri + '"]', rowsBox) || U.$('.hcard', rowsBox) || $('#t-live');
      },
      onKey: function (a) { if (a === 'green' || a === 'yellow') { Router.push(search); return true; } return false; }
    };
  }

  /* "EGYPT SERIES NEW" -> "Egypt Series" + NEW tag; "FEED || LIVE EVENT ||" -> "Feed Live Event" */
  var KEEP_UP = /^(TV|HD|FHD|UHD|SD|4K|8K|UK|USA|US|MBC|OSN|BBC|CNN|ART|DAZN|NBA|NFL|UFC|WWE|VIP|PPV|24\/7|24H|AR|EN|FR|TR|DE)$/;
  function catLabel(name) {
    var t = String(name || '').replace(/[|•▶►★☆]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    var isNew = /(^|\s)NEW(\s|$)/i.test(t);
    if (isNew) t = t.replace(/(^|\s)NEW(?=\s|$)/ig, ' ').replace(/\s{2,}/g, ' ').trim();
    if (/[A-Z]/.test(t) && t === t.toUpperCase()) {
      t = t.split(' ').map(function (w) {
        return KEEP_UP.test(w) || /\d/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase();
      }).join(' ');
    }
    t = t || String(name || '');
    if (I18n.rtl) t = I18n.cat(t);                                       // Arabic interface: word glossary
    var m = t.match(/[A-Za-z\u0621-\u064A0-9]/);
    return { text: t, isNew: isNew, letter: m ? m[0].toUpperCase() : '•' };
  }
  function hueOf(str) {
    var h = 0;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
    return h;
  }

  /* =============== BROWSE (Live / Movies / Series) =============== */
  /* ---- sorting (only orders the provider really gives us data for: there is no "most viewed" in Xtream) ---- */
  var SORTS = {
    def: { label: 'Default order', short: 'Default' },
    added: { label: 'Latest added', short: 'Latest' },
    updated: { label: 'Recently updated', short: 'Updated' },
    rating: { label: 'Top rated', short: 'Top rated' },
    year: { label: 'Release year (newest)', short: 'Year' },
    az: { label: 'Name A → Z', short: 'A → Z' },
    za: { label: 'Name Z → A', short: 'Z → A' }
  };
  var SORT_OPTS = { live: ['def', 'added', 'az', 'za'], movie: ['def', 'added', 'rating', 'year', 'az', 'za'], series: ['def', 'updated', 'rating', 'year', 'az', 'za'] };
  var SORT_NAMES = window.WeakMap ? new WeakMap() : null;
  function sortKeyName(it) {
    var v = SORT_NAMES && SORT_NAMES.get(it);
    if (v == null) { v = cleanTitle(it.name).toLowerCase(); if (SORT_NAMES) SORT_NAMES.set(it, v); }
    return v;
  }
  function sortList(list, by) {
    if (!by || by === 'def' || list.length < 2) return list;
    var cmp;
    if (by === 'added' || by === 'updated') cmp = function (a, b) { return ((b.ad || b.lm || 0) - (a.ad || a.lm || 0)) || (+b.id - +a.id); };
    else if (by === 'rating') cmp = function (a, b) { return ((b.rating || 0) - (a.rating || 0)) || ((+b.year || 0) - (+a.year || 0)); };
    else if (by === 'year') cmp = function (a, b) { return ((+b.year || 0) - (+a.year || 0)) || ((b.ad || b.lm || 0) - (a.ad || a.lm || 0)); };
    else {
      var d = by === 'za' ? -1 : 1;
      cmp = function (a, b) { var x = sortKeyName(a), y = sortKeyName(b); return x < y ? -d : x > y ? d : 0; };
    }
    return list.slice().sort(cmp);
  }

  function browse(params) {
    var type = params.type, data = content()[type];
    var sortBy = Store.get('sort.' + type, 'def');
    if (SORT_OPTS[type].indexOf(sortBy) < 0) sortBy = 'def';
    var TITLES = { live: 'LIVE TV', movie: 'MOVIES', series: 'SERIES' };
    var counts = {};
    data.items.forEach(function (it) { counts[it.cat] = (counts[it.cat] || 0) + 1; });
    var cats = [], prefsRef = null;
    function buildCats() {
      prefsRef = Prefs.cats(type);
      var mine = Prefs.ordered(type, data.cats).filter(function (c) { return !prefsRef.hidden[c.id]; });
      cats = [{ id: '__all', name: type === 'live' ? 'All Channels' : 'All', n: Prefs.visibleItems(type, data.items).length },
        { id: '__fav', name: 'Favorites' },
        { id: '__recent', name: type === 'live' ? 'Recently Watched' : 'Continue Watching' }]
        .concat(mine.map(function (c) { return { id: c.id, name: c.name, n: counts[c.id] || 0, locked: Prefs.isLocked(type, c.id) }; }));
    }
    buildCats();

    var isLive = type === 'live';
    var searchBox = '<div class="tb-search">' + U.icon('search') + '<input class="f inp" id="br-q" type="text" readonly data-kbd="1" dir="auto" data-group="bsearch" placeholder="Search ' + (isLive ? 'channels' : type === 'movie' ? 'movies' : 'series') + '…"><span class="br-sr-n"></span></div>';
    var sortBtn = '<div class="tb-sort f" data-group="bsort">' + U.icon('sortDesc') + '<span class="tbs-l">Sort</span><b class="tbs-v"></b></div>';
    var el = U.h('<div class="browse ' + type + '">' + topbar(TITLES[type], isLive ? 'tv' : type === 'movie' ? 'playCircle' : 'clapper').replace('<div class="tb-right">', searchBox + sortBtn + '<div class="tb-right">') +
      '<div class="br-body">' +
      '<div class="cats scroll" data-group="cats" data-remember="1"></div>' +
      (isLive ? '<div class="chs scroll" data-group="items" data-remember="1"></div><div class="preview"></div>'
        : '<div class="grid scroll" data-group="items" data-remember="1"></div>') +
      '</div>' + hints([['ok', isLive ? 'Watch' : 'Open'], ['red', 'Favorite'], ['green', 'Search here'], ['yellow', 'Master Search'], ['blue', 'Sort']]) + '</div>');
    bindTop(el);
    var catBox = U.$('.cats', el), box = U.$(isLive ? '.chs' : '.grid', el), prev = U.$('.preview', el);
    var curList = [], rendered = 0, curCat = null, lastCatIdx = 0;
    var inp = U.$('#br-q', el), srN = U.$('.br-sr-n', el);

    function paintMenu() {
    catBox.innerHTML = cats.map(function (c, i) {
      var n = '<span class="cat-n">' + (c.n != null ? fmtNum(c.n) : '') + '</span><span class="cat-go">›</span>';
      if (i < 3) {
        var sp = ['sp-all', 'sp-fav', 'sp-rec'][i], ic = [U.icon('list'), U.icon('star'), U.icon(isLive ? 'clock' : 'play')][i];
        return '<div class="cat sp f ' + sp + '" data-i="' + i + '"><span class="cat-ic">' + ic + '</span><span class="cat-name">' + esc(c.name) + '</span>' + n + '</div>';
      }
      var lb = catLabel(c.name), h = hueOf(c.name);
      return (i === 3 ? '<div class="cats-div"><span>Categories</span><b>' + (cats.length - 3) + '</b></div>' : '') +
        '<div class="cat f' + (c.locked ? ' is-locked' : '') + '" data-i="' + i + '"><span class="cat-av" style="background:linear-gradient(135deg,hsl(' + h + ',82%,60%),hsl(' + ((h + 45) % 360) + ',78%,44%))">' + (c.locked ? U.icon('lock') : esc(lb.letter)) + '</span>' +
        '<span class="cat-name" dir="auto">' + esc(lb.text) + (lb.isNew ? '<i class="cat-tag">NEW</i>' : '') + '</span>' + n + '</div>';
    }).join('') +
      '<div class="cat sp sp-edit f cat-manage"><span class="cat-ic">' + U.icon('gear') + '</span><span class="cat-name">Manage categories</span></div>';
    bindMenu();
    }

    function listFor(cat) {
      if (cat.id === '__all') return Prefs.visibleItems(type, data.items);
      if (cat.id === '__fav') {
        var f = Store.favorites();
        return data.items.filter(function (it) { return f[type + ':' + it.id]; });
      }
      if (cat.id === '__recent') {
        if (isLive) return Store.recent().map(function (r) { return findById('live', r.id); }).filter(Boolean);
        var r = Store.resumeAll();
        var keys = Object.keys(r).sort(function (a, b) { return r[b].t - r[a].t; });
        var out = [], seen = {};
        keys.forEach(function (k) {
          var m = r[k].meta || {};
          var id = type === 'movie' ? (m.kind === 'movie' ? m.id : null) : (m.kind === 'episode' ? m.seriesId : null);
          if (id && !seen[id]) { seen[id] = 1; var it = findById(type, id); if (it) out.push(it); }
        });
        return out;
      }
      return data.items.filter(function (it) { return it.cat === cat.id; });
    }

    /* ---- sort ---- */
    var sortEl = U.$('.tb-sort', el), sortMemo = {};
    function paintSort() {
      U.$('.tbs-v', sortEl).textContent = SORTS[sortBy].short;
      sortEl.classList.toggle('on', sortBy !== 'def');
    }
    function openSort() {
      Modal.menu('Sort ' + (isLive ? 'channels' : type === 'movie' ? 'movies' : 'series') + ' by', SORT_OPTS[type].map(function (k) {
        return { label: SORTS[k].label, value: k, checked: k === sortBy };
      })).then(function (v) {
        if (!v || v === sortBy) return;
        sortBy = v;
        Store.set('sort.' + type, v);                 // remembered until changed again
        paintSort();
        if (curCat && curCat.id !== '__search') { var c = curCat; curCat = null; showCat(cats.indexOf(c)); }
        U.toast('Sorted: ' + SORTS[v].label);
      });
    }
    onOk(sortEl, openSort);
    paintSort();

    function itemHTML(it, i) {
      var fav = Store.isFav(type, it.id) ? '<span class="fav-badge">' + U.icon('star') + '</span>' : '';
      if (isLive) {
        var nn = Api.nowNext(it);
        return '<div class="ch f" data-i="' + i + '"><span class="ch-num">' + it.num + '</span>' + U.imgHTML(it.logo, it.name, 'ch-logo') +
          '<span class="ch-txt"><span class="ch-name">' + esc(it.name) + '</span>' + (nn.now ? '<span class="ch-now">' + esc(nn.now.title) + '</span>' : '') + '</span>' + fav + '</div>';
      }
      var prog = '';
      if (type === 'movie') {
        var r = Store.getResume('m:' + it.id);
        if (r) prog = '<div class="card-prog"><i style="width:' + Math.round(r.pos / r.dur * 100) + '%"></i></div>';
      }
      // only the first screen of a fresh list animates in; cards added while scrolling appear at once (no lag)
      var anim = i < 12 ? ' style="animation-delay:' + (i * 20) + 'ms"' : ' style="animation:none"';
      var head = '<div class="card f" data-i="' + i + '"' + anim + '>' + U.imgHTML(it.logo, it.name, 'poster') + posterChips(it) + fav;
      var title = '<div class="card-title" dir="auto">' + esc(cleanTitle(it.name)) + '</div>';
      if (type === 'series') {
        var ec = Api.epCount(it), allSeen = ec && ec.n && Prefs.seriesWatched(it.id) >= ec.n;
        return head + seriesBadge(it) + (allSeen ? CHECK : '') + title + '<div class="card-sub">' + seriesSub(it) + '</div>' + '</div>';
      }
      if (Prefs.isWatched('m:' + it.id)) prog = CHECK;
      else if (isNewTs(it.ad)) prog += NEW_RIBBON;                       // added recently (Settings > Mark as NEW for)
      return head + prog + title + '<div class="card-sub">' + (it.year || '&nbsp;') + '</div>' + '</div>';
    }

    function renderMore() {
      if (rendered >= curList.length) return;
      var end = Math.min(curList.length, rendered + CHUNK), html = '';
      for (var i = rendered; i < end; i++) html += itemHTML(curList[i], i);
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      var nodes = Array.prototype.slice.call(tmp.children);
      nodes.forEach(function (n) {
        box.appendChild(n);
        onOk(n, function () { openItem(+n.getAttribute('data-i')); });
        n.__onfocus = function () {
          var idx = +n.getAttribute('data-i');
          if (idx > rendered - 25) renderMore();
          if (isLive) showPreview(idx);
        };
      });
      rendered = end;
      U.lazyImages(box);
      if (type === 'series') watchCounts(nodes);
    }

    /* episode counts load for the cards on screen only */
    var countIO = null;
    function watchCounts(nodes) {
      if (!Api.isXtream()) return;
      if (!window.IntersectionObserver) { nodes.slice(0, 15).forEach(needCount); return; }
      if (!countIO) countIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { countIO.unobserve(e.target); needCount(e.target); } });
      }, { root: box, rootMargin: '300px' });
      nodes.forEach(function (n) { countIO.observe(n); });
    }
    function needCount(n) {
      var it = curList[+n.getAttribute('data-i')];
      if (!it) return;
      var c = Api.epCount(it);
      if (c && c.fresh) return;
      Api.queueEpisodes(it, function () {
        if (box.contains(n) && curList[+n.getAttribute('data-i')] === it) paintCount(n, it);
      }, function () { return box.contains(n); });
    }
    function paintCount(n, it) {
      var sub = U.$('.card-sub', n), b = U.$('.ep-badge', n);
      if (sub) sub.innerHTML = seriesSub(it);
      if (b) b.parentNode.removeChild(b);
      var nb = seriesBadge(it);
      if (nb) n.insertAdjacentHTML('beforeend', nb);
    }

    function showCat(i) {
      var cat = cats[i];
      if (curCat === cat) return;
      curCat = cat;
      lastCatIdx = i;
      if (inp.value) { inp.value = ''; srN.textContent = ''; }
      U.$$('.cat', catBox).forEach(function (c) { c.classList.toggle('selected', +c.getAttribute('data-i') === i); });
      if (cat.locked && !Prefs.isUnlocked()) {
        curList = []; rendered = 0; box.__last = null;
        box.innerHTML = '<div class="empty cat-locked">' + U.icon('lock') + '<div>This category is locked</div><div class="cl-sub">Press OK to enter your PIN</div></div>';
        if (prev) prev.innerHTML = '';
        return;
      }
      curList = listFor(cat);
      if (cat.id === '__fav') curList = sortList(curList, sortBy);
      else if (cat.id !== '__recent') {                                  // "recent" keeps its watch order
        var sk = cat.id + '|' + sortBy + '|' + Prefs.isUnlocked();      // big lists are sorted once, then reused
        curList = sortMemo[sk] || (sortMemo[sk] = sortList(curList, sortBy));
      }
      rendered = 0;
      box.innerHTML = '';
      box.scrollTop = 0;
      box.__last = null;
      if (!curList.length) {
        box.innerHTML = '<div class="empty">' + (cat.id === '__fav' ? 'No favorites yet. Press the RED button on an item to add it.' : 'Nothing here yet.') + '</div>';
        if (prev) prev.innerHTML = '';
        return;
      }
      renderMore();
      if (isLive) showPreview(0);
    }

    var showPreview = U.debounce(function (idx) {
      var it = curList[idx];
      if (!it || !prev) return;
      Api.fetchEpg(it).then(function (changed) { if (changed && curList[idx] === it) showPreview(idx); });
      var nn = Api.nowNext(it), h24 = Store.settings().h24;
      var pr = '';
      if (nn.now) {
        var pct = Math.round((Date.now() - nn.now.start) / (nn.now.end - nn.now.start) * 100);
        pr += '<div class="pv-prog"><div class="pv-label"><span class="tag live">NOW</span>' + U.fmtClock(new Date(nn.now.start), h24) + ' - ' + U.fmtClock(new Date(nn.now.end), h24) + '</div>' +
          '<div class="pv-ptitle">' + esc(nn.now.title) + '</div><div class="epg-bar"><i style="width:' + pct + '%"></i></div>' +
          (nn.now.desc ? '<div class="pv-desc">' + esc(nn.now.desc) + '</div>' : '') + '</div>';
      }
      if (nn.next) pr += '<div class="pv-prog next"><div class="pv-label"><span class="tag">NEXT</span>' + U.fmtClock(new Date(nn.next.start), h24) + '</div><div class="pv-ptitle">' + esc(nn.next.title) + '</div></div>';
      if (!pr) pr = '<div class="pv-none">' + (Api.liveEpgAvailable() ? 'No program information for this channel' : 'Add an EPG link in Settings to see program info') + '</div>';
      prev.innerHTML = '<div class="pv-logo">' + U.imgHTML(it.logo, it.name, 'pv-img') + '</div><div class="pv-name">' + esc(it.name) + '</div>' +
        '<div class="pv-cat">' + esc(catLabel(Api.catName('live', it.cat)).text) + (Store.isFav('live', it.id) ? '  ·  ★ Favorite' : '') + '</div>' + pr;
      U.lazyImages(prev);
    }, 180);

    function openItem(idx) {
      var it = curList[idx];
      if (!it) return;
      if (searching()) Search.remember(inp.value);
      if (isLive) Router.push(PlayerScreen, { kind: 'live', list: curList, index: idx, listName: String(curCat.id).charAt(0) === '_' ? curCat.name : catLabel(curCat.name).text });
      else if (type === 'movie') Router.push(movieDetail, { item: it });
      else Router.push(seriesDetail, { item: it });
    }

    /* ---- search inside this section ---- */
    function showList(list, emptyMsg) {
      curList = list;
      rendered = 0;
      box.innerHTML = '';
      box.scrollTop = 0;
      box.__last = null;
      if (!curList.length) { box.innerHTML = '<div class="empty">' + emptyMsg + '</div>'; if (prev) prev.innerHTML = ''; return; }
      renderMore();
      if (isLive) showPreview(0);
    }
    function runSearch() {
      var q = inp.value.trim();
      if (Search.norm(q).length < 2) {
        srN.textContent = '';
        if (curCat && curCat.id === '__search') { curCat = null; showCat(lastCatIdx); }
        return;
      }
      var res = Search.find(type, q, 300);
      curCat = { id: '__search', name: 'Search: ' + q };
      U.$$('.cat', catBox).forEach(function (c) { c.classList.remove('selected'); });
      srN.textContent = res.total ? fmtNum(res.total) + (res.total === 1 ? ' result' : ' results') : '0';
      showList(res, 'No results for "' + esc(q) + '"');
    }
    inp.addEventListener('input', U.debounce(runSearch, 300));
    function searching() { return curCat && curCat.id === '__search'; }

    var catFocus = U.debounce(function (i) { showCat(i); }, 350);
    function bindMenu() {
      U.$$('.cat', catBox).forEach(function (c) {
        if (c.classList.contains('cat-manage')) { onOk(c, function () { openManage(type); }); return; }
        var i = +c.getAttribute('data-i');
        c.__onfocus = function () { catFocus(i); };
        onOk(c, function () {
          var cat = cats[i];
          if (cat.locked && !Prefs.isUnlocked()) {
            Prefs.requirePin('Unlock ' + catLabel(cat.name).text).then(function (ok) {
              if (!ok) return;
              rebuildMenu(cat.id);
              var f = U.$('.f', box); if (f) Nav.focus(f);
            });
            return;
          }
          showCat(i); var f = U.$('.f', box); if (f) Nav.focus(f);
        });
      });
    }
    /* categories changed (manage screen, PIN): redraw the menu, keep the shown category when possible */
    function rebuildMenu(keepId) {
      buildCats(); paintMenu(); updateCounts();
      var idx = 0;
      cats.forEach(function (c, i) { if (c.id === keepId) idx = i; });
      curCat = null; sortMemo = {};
      showCat(idx);
      return idx;
    }
    paintMenu();

    function toggleFavFocused() {
      var cur = Nav.current();
      if (!cur || !box.contains(cur)) return;
      var it = curList[+cur.getAttribute('data-i')];
      var on = Store.toggleFav(type, it);
      U.toast(on ? '★ Added to favorites' : 'Removed from favorites');
      var badge = U.$('.fav-badge', cur);
      if (on && !badge) cur.insertAdjacentHTML('beforeend', '<span class="fav-badge">' + U.icon('star') + '</span>');
      if (!on && badge) badge.parentNode.removeChild(badge);
      if (isLive) showPreview(+cur.getAttribute('data-i'));
      updateCounts();
    }

    function updateCounts() {
      [1, 2].forEach(function (i) {
        var n = listFor(cats[i]).length, b = U.$('.cat[data-i="' + i + '"] .cat-n', catBox);
        if (b) b.textContent = fmtNum(n);
      });
    }
    updateCounts();
    showCat(0);

    return {
      el: el,
      initialFocus: function () { return U.$('.cat', catBox); },
      onShow: function (back) {
        if (back && Prefs.cats(type) !== prefsRef) {
          var keep = curCat && curCat.id !== '__search' ? curCat.id : '__all';
          var ni = rebuildMenu(keep);
          this.lastFocus = U.$('.cat[data-i="' + ni + '"]', catBox);
          return;
        }
        if (back) updateCounts();
        if (back && type === 'series') U.$$('.card', box).forEach(function (n) { var it = curList[+n.getAttribute('data-i')]; if (it) paintCount(n, it); });
        if (back && curCat && (curCat.id === '__fav' || curCat.id === '__recent')) {
          var c = curCat; curCat = null; showCat(cats.indexOf(c));
        }
      },
      onKey: function (a) {
        var cur0 = Nav.current();
        if (cur0 === inp && (a === 'down' || a === I18n.fwd) && searching()) {
          var f0 = U.$('.f', box);
          if (f0) { Nav.focus(f0); return true; }
        }
        if (a === I18n.fwd && catBox.contains(Nav.current())) {
          var t = box.__last && box.contains(box.__last) ? box.__last : U.$('.f', box);
          if (t) Nav.focus(t);
          return true;
        }
        if (a === 'red') { toggleFavFocused(); return true; }
        if (a === 'green') { Nav.focus(inp); Kbd.open(inp); return true; }
        if (a === 'yellow') { Router.push(search); return true; }
        if (a === 'blue') { openSort(); return true; }
        if (a === 'chup' || a === 'chdown') {
          var cur = Nav.current(), step = a === 'chup' ? -8 : 8;
          if (cur && box.contains(cur)) {
            var t = U.$('[data-i="' + Math.max(0, Math.min(rendered - 1, +cur.getAttribute('data-i') + step)) + '"]', box);
            if (t) Nav.focus(t);
            return true;
          }
        }
        return false;
      }
    };
  }

  /* "HD", "FHD", "4K" taken from the provider's name, shown as a tag instead of in the title */
  var Q_RE = /^\s*(4K|UHD|FHD|HD|SD)(?![a-z0-9])\s*[-|:]?\s*|\s*[-|(\[]?\s*\b(4K|UHD|FHD|HD|SD)\s*[)\]]?\s*$/i;
  function quality(name) {
    var m = String(name || '').match(Q_RE);
    if (!m) return '';
    var q = (m[1] || m[2]).toUpperCase();
    return q === 'UHD' ? '4K' : q;
  }
  function cleanTitle(name) {
    var t = String(name || '').replace(Q_RE, '').trim();
    return t || name;
  }
  function posterChips(it) {
    var q = quality(it.name), r = +it.rating;
    if (!q && !r) return '';
    return '<div class="pchips">' + (q ? '<span class="q-chip q-' + q.toLowerCase() + '">' + q + '</span>' : '<span></span>') +
      (r ? '<span class="r-chip">★ ' + (Math.round(r * 10) / 10) + '</span>' : '') + '</div>';
  }

  /* series card text: "3 seasons · 42 episodes"; corner ribbon: "+2 NEW" since last opened, or "NEW" when updated in the last 24 hours */
  function seriesSub(it) {
    var c = Api.epCount(it);
    if (!c) return [it.year, it.rating ? '★ ' + it.rating : ''].filter(Boolean).join('  ·  ') || '&nbsp;';
    return '<span class="ep-n">' + (c.s > 1 ? c.s + ' seasons  ·  ' : '') + fmtNum(c.n) + (c.n === 1 ? ' episode' : ' episodes') + '</span>';
  }
  function seriesBadge(it) {
    var c = Api.epCount(it);
    var label = '';
    if (c && c.seen != null && c.n > c.seen) label = '+' + (c.n - c.seen) + ' NEW';                 // new since you last opened it
    else if (isNewTs(it.lm)) label = 'NEW';                                                         // episode added recently (Settings > Mark as NEW for)
    return label ? '<div class="ep-badge ep-ribbon"><span>' + label + '</span></div>' : '';
  }

  /* =============== MOVIE DETAIL =============== */
  function metaChips(list) { return list.filter(Boolean).map(function (m) { return '<span>' + esc(m) + '</span>'; }).join(''); }
  function catName(type, id) {
    var cs = content()[type].cats;
    for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return catLabel(cs[i].name).text;
    return id;
  }

  function movieDetail(params) {
    var it = params.item;
    var el = U.h('<div class="detail">' +
      '<div class="dt-bg"' + (it.logo ? ' style="background-image:url(\'' + esc(it.logo) + '\')"' : '') + '></div><div class="dt-shade"></div>' +
      topbar('MOVIES', 'playCircle') +
      '<div class="dt-body"><div class="dt-poster">' + U.imgHTML(it.logo, it.name, 'poster') + '</div>' +
      '<div class="dt-info"><div class="dt-title">' + esc(it.name) + '</div>' +
      '<div class="dt-meta">' + metaChips([it.year, it.rating ? '★ ' + it.rating : '', catName('movie', it.cat)]) + '</div>' +
      '<div class="dt-plot" dir="auto"></div><div class="dt-extra"></div>' +
      '<div class="dt-resume"></div>' +
      '<div class="dt-btns" data-group="dbtn"></div></div></div></div>');
    bindTop(el);
    Api.movieInfo(it).then(function (i) {
      if (!i || !el.parentNode) return;
      if (i.backdrop) U.$('.dt-bg', el).style.backgroundImage = "url('" + i.backdrop.replace(/'/g, '%27') + "')";
      U.$('.dt-meta', el).innerHTML = metaChips([i.year || it.year, i.duration, it.rating ? '★ ' + it.rating : '', i.genre || catName('movie', it.cat)]);
      U.$('.dt-plot', el).textContent = i.plot || '';
      U.$('.dt-extra', el).innerHTML = (i.director ? '<div><b>Director:</b> ' + esc(i.director) + '</div>' : '') + (i.cast ? '<div><b>Cast:</b> ' + esc(i.cast) + '</div>' : '');
    });
    function render() {
      var r = Store.getResume('m:' + it.id), b = U.$('.dt-btns', el);
      U.$('.dt-resume', el).innerHTML = r ? '<div class="res-label">Watched ' + U.fmtDur(r.pos) + ' of ' + U.fmtDur(r.dur) + '</div><div class="card-prog wide"><i style="width:' + Math.round(r.pos / r.dur * 100) + '%"></i></div>' : '';
      b.innerHTML = '';
      function add(cls, ic, label, fn) { var x = U.h('<div class="btn f ' + cls + '">' + U.icon(ic) + esc(label) + '</div>'); onOk(x, fn); b.appendChild(x); return x; }
      if (r) {
        add('autofocus', 'play', 'Resume ' + U.fmtDur(r.pos), function () { Router.push(PlayerScreen, { kind: 'movie', list: [it], index: 0, start: r.pos }); });
        add('ghost', 'restart', 'Play from start', function () { Router.push(PlayerScreen, { kind: 'movie', list: [it], index: 0, start: 0 }); });
      } else add('autofocus', 'play', 'Play', function () { Router.push(PlayerScreen, { kind: 'movie', list: [it], index: 0, start: 0 }); });
      var fv = Store.isFav('movie', it.id);
      add('ghost fav-btn', fv ? 'star' : 'starO', fv ? 'In favorites' : 'Add to favorites', function () {
        U.toast(Store.toggleFav('movie', it) ? '★ Added to favorites' : 'Removed from favorites');
        render(); Nav.focus(U.$('.fav-btn', el));
      });
      var wd = Prefs.isWatched('m:' + it.id);
      add('ghost w-btn' + (wd ? ' on' : ''), 'check', wd ? 'Watched' : 'Mark as watched', function () {
        Prefs.setWatched([{ k: 'm:' + it.id }], !wd);
        U.toast(wd ? 'Marked as not watched' : 'Marked as watched');
        render(); Nav.focus(U.$('.w-btn', el));
      });
    }
    render();
    return { el: el, onShow: function (back) { if (back) { render(); Nav.focus(U.$('.dt-btns .btn', el)); } } };
  }

  /* =============== SERIES DETAIL =============== */
  function seriesDetail(params) {
    var it = params.item, eps = [], seasons = [], curSeason = null;
    // episode order and layout are remembered until the user changes them again
    var epSort = Store.get('epSort', 'asc'), epView = Store.get('epView', 'grid');
    var el = U.h('<div class="detail series-detail">' +
      '<div class="dt-bg"' + (it.logo ? ' style="background-image:url(\'' + esc(it.logo) + '\')"' : '') + '></div><div class="dt-shade"></div>' +
      topbar('SERIES', 'clapper') +
      '<div class="sd-head"><div class="dt-poster small">' + U.imgHTML(it.logo, it.name, 'poster') + '</div>' +
      '<div class="dt-info"><div class="dt-title">' + esc(it.name) + '</div>' +
      '<div class="dt-meta">' + metaChips([it.year, it.rating ? '★ ' + it.rating : '', catName('series', it.cat)]) + '</div>' +
      '<div class="dt-plot short" dir="auto"></div>' +
      '<div class="dt-btns" data-group="dbtn"><div class="btn ghost f">Loading episodes…</div></div></div></div>' +
      '<div class="seasons hscroll" data-group="seasons" data-remember="1"></div>' +
      '<div class="ep-tools" data-group="eptools"><div class="ep-tool f t-watch">' + U.icon('check') + '<span>Watched</span><i class="key yellow"></i></div><div class="ep-tool f t-sort"></div><div class="ep-tool f t-view"></div></div>' +
      '<div class="eps scroll" data-group="eps" data-remember="1"></div></div>');

    function renderTools() {
      U.$('.t-sort', el).innerHTML = U.icon(epSort === 'asc' ? 'sortAsc' : 'sortDesc') + '<span>' + (epSort === 'asc' ? 'Oldest first' : 'Newest first') + '</span>';
      U.$('.t-view', el).innerHTML = U.icon(epView === 'grid' ? 'grid' : 'list') + '<span>' + (epView === 'grid' ? 'Grid' : 'List') + '</span>';
      U.$('.eps', el).classList.toggle('eps-grid', epView === 'grid');
    }
    onOk(U.$('.t-sort', el), function () {
      epSort = epSort === 'asc' ? 'desc' : 'asc';
      Store.set('epSort', epSort);
      U.toast(epSort === 'asc' ? 'Episodes: oldest first' : 'Episodes: newest first');
      renderTools(); renderSeasons(); renderEps();
    });
    onOk(U.$('.t-view', el), function () {
      epView = epView === 'grid' ? 'list' : 'grid';
      Store.set('epView', epView);
      renderTools(); renderEps();
    });
    renderTools();
    bindTop(el);

    /* ---- watched marks ---- */
    function wkey(e) { return 'e:' + e.id; }
    function mark(list, on) {
      Prefs.setWatched(list.map(function (e) { return { k: wkey(e), s: it.id }; }), on);
      var cur = Nav.current(), ci = cur && cur.classList.contains('ep') ? cur.getAttribute('data-i') : null;
      renderEps(); renderBtns();
      var f = ci != null ? U.$('.ep[data-i="' + ci + '"]', el) : null;
      if (f) Nav.focus(f);
      U.toast(on ? '✓ Marked as watched' : 'Marked as not watched');
    }
    function seasonEps(s) { return eps.filter(function (e) { return e.season === s; }); }
    function seasonMenu() {
      if (!eps.length) return;
      var items = [{ label: 'Mark season ' + curSeason + ' as watched', value: 'sw' }, { label: 'Mark season ' + curSeason + ' as not watched', value: 'su' }];
      if (seasons.length > 1) items.push({ label: 'Mark all seasons as watched', value: 'aw' }, { label: 'Mark all seasons as not watched', value: 'au' });
      Modal.menu('Watched', items).then(function (v) {
        if (v === 'sw') mark(seasonEps(curSeason), true);
        if (v === 'su') mark(seasonEps(curSeason), false);
        if (v === 'aw') mark(eps, true);
        if (v === 'au') mark(eps, false);
      });
    }
    function epMenu(i) {
      var e = eps[i], w = Prefs.isWatched(wkey(e));
      Modal.menu('Episode ' + e.episode, [
        { label: w ? 'Mark as not watched' : 'Mark as watched', value: 't' },
        { label: 'Mark all before this as watched', value: 'b' },
        { label: 'Mark season ' + e.season + ' as watched', value: 'sw' },
        { label: 'Mark season ' + e.season + ' as not watched', value: 'su' }
      ]).then(function (v) {
        if (v === 't') mark([e], !w);
        if (v === 'b') mark(eps.slice(0, i + 1), true);
        if (v === 'sw') mark(seasonEps(e.season), true);
        if (v === 'su') mark(seasonEps(e.season), false);
      });
    }
    onOk(U.$('.t-watch', el), seasonMenu);

    function lastWatched() {
      var r = Store.resumeAll(), best = null;
      eps.forEach(function (e, i) { var x = r['e:' + e.id]; if (x && (!best || x.t > best.t)) best = { i: i, t: x.t, pos: x.pos }; });
      return best;
    }
    function play(i, start) { Router.push(PlayerScreen, { kind: 'episode', list: eps, index: i, start: start, seriesName: it.name, seriesLogo: it.logo, seriesId: it.id }); }

    function renderBtns() {
      var b = U.$('.dt-btns', el), lw = lastWatched();
      b.innerHTML = '';
      function add(cls, ic, label, fn) { var x = U.h('<div class="btn f ' + cls + '">' + U.icon(ic) + esc(label) + '</div>'); onOk(x, fn); b.appendChild(x); }
      if (eps.length) {
        if (lw) add('autofocus', 'play', 'Continue S' + U.pad(eps[lw.i].season) + 'E' + U.pad(eps[lw.i].episode), function () { play(lw.i, lw.pos); });
        else add('autofocus', 'play', 'Play S' + U.pad(eps[0].season) + 'E' + U.pad(eps[0].episode), function () { play(0, 0); });
      }
      var fv = Store.isFav('series', it.id);
      add('ghost fav-btn', fv ? 'star' : 'starO', fv ? 'In favorites' : 'Add to favorites', function () {
        U.toast(Store.toggleFav('series', it) ? '★ Added to favorites' : 'Removed from favorites');
        renderBtns(); Nav.focus(U.$('.fav-btn', el));
      });
    }
    function renderSeasons() {
      var box = U.$('.seasons', el);
      var list = epSort === 'desc' ? seasons.slice().reverse() : seasons;
      box.innerHTML = list.map(function (s) { return '<div class="season f' + (s === curSeason ? ' selected' : '') + '" data-s="' + s + '">Season ' + s + '</div>'; }).join('');
      U.$$('.season', box).forEach(function (n) {
        var s = +n.getAttribute('data-s');
        n.__onfocus = function () { if (s !== curSeason) { curSeason = s; U.$$('.season', box).forEach(function (x) { x.classList.toggle('selected', x === n); }); renderEps(); } };
        onOk(n, function () { var f = U.$('.ep', el); if (f) Nav.focus(f); });
      });
    }
    function renderEps() {
      var box = U.$('.eps', el), r = Store.resumeAll();
      box.__last = null;
      box.scrollTop = 0;
      if (!eps.length) { box.innerHTML = '<div class="empty">No episodes available.</div>'; return; }
      var idx = [];
      eps.forEach(function (e, i) { if (e.season === curSeason) idx.push(i); });
      if (epSort === 'desc') idx.reverse();
      var grid = epView === 'grid';
      box.innerHTML = idx.map(function (i, n) {
        var e = eps[i], x = r['e:' + e.id], pct = x && x.dur ? Math.round(x.pos / x.dur * 100) : 0, done = Prefs.isWatched('e:' + e.id) || pct >= 92;
        if (done) x = null;
        if (grid) {
          return '<div class="ep epc f" data-i="' + i + '" style="' + (n < 8 ? 'animation-delay:' + n * 20 + 'ms' : 'animation:none') + '">' +
            '<div class="epc-thumb">' + U.imgHTML(e.logo || it.logo, it.name, 'epc-img') +
            '<span class="epc-num">E' + U.pad(e.episode) + '</span>' + (done ? '<span class="epc-done">' + U.icon('check') + 'Watched</span>' : '') +
            U.icon('playCircle', 'epc-play') + (x && !done ? '<div class="card-prog"><i style="width:' + pct + '%"></i></div>' : '') + '</div>' +
            '<div class="epc-title" dir="auto">' + (e.title && !/^episode\s*\d+$/i.test(e.title) ? esc(e.title) : I18n.T('Episode ' + e.episode)) + '</div>' +
            '<div class="epc-sub">S' + U.pad(e.season) + ' · E' + U.pad(e.episode) + (e.duration ? '  ·  ' + esc(e.duration) : '') + (x && !done ? '  ·  ' + U.fmtDur(x.pos) : '') + '</div></div>';
        }
        return '<div class="ep f" data-i="' + i + '">' + U.imgHTML(e.logo || it.logo, it.name, 'ep-thumb') +
          '<div class="ep-txt"><div class="ep-title">' + (done ? '<span class="ep-w">' + U.icon('check') + '</span>' : '') + 'Episode ' + e.episode + (e.title ? ' · ' + esc(e.title) : '') + '</div>' +
          '<div class="ep-sub">S' + U.pad(e.season) + 'E' + U.pad(e.episode) + (e.duration ? '  ·  ' + esc(e.duration) : '') + (x ? '  ·  ' + U.fmtDur(x.pos) + ' watched' : '') + '</div>' +
          (x ? '<div class="card-prog wide"><i style="width:' + Math.round(x.pos / x.dur * 100) + '%"></i></div>' : '') + '</div>' + U.icon('playCircle', 'ep-play') + '</div>';
      }).join('');
      U.$$('.ep', box).forEach(function (n) { onOk(n, function () { play(+n.getAttribute('data-i')); }); });
      U.lazyImages(box);
    }

    Api.seriesInfo(it).then(function (res) {
      Api.markSeen(it);
      eps = res.episodes || [];
      seasons = [];
      eps.forEach(function (e) { if (seasons.indexOf(e.season) < 0) seasons.push(e.season); });
      curSeason = epSort === 'desc' ? seasons[seasons.length - 1] : seasons[0];
      var i = res.info || {};
      if (i.backdrop) U.$('.dt-bg', el).style.backgroundImage = "url('" + i.backdrop.replace(/'/g, '%27') + "')";
      U.$('.dt-meta', el).innerHTML = metaChips([i.year ? String(i.year).substr(0, 4) : it.year, seasons.length + ' season' + (seasons.length === 1 ? '' : 's'), eps.length + ' episodes', it.rating ? '★ ' + it.rating : '', i.genre || catName('series', it.cat)]);
      U.$('.dt-plot', el).textContent = i.plot || '';
      var hadFocus = el.contains(Nav.current());
      renderBtns(); renderSeasons(); renderEps();
      if (hadFocus && Router.top() && Router.top().el === el && !Modal.isOpen()) Nav.focus(U.$('.dt-btns .btn', el));
      if (params.playEp != null) {                                 // opened from "Continue Watching" on home
        var pe = String(params.playEp), pi = -1;
        params.playEp = null;
        eps.forEach(function (e, k) { if (e.id === pe) pi = k; });
        if (pi >= 0 && Router.top() && Router.top().el === el) play(pi);
      }
    }).catch(function (e) {
      renderBtns();
      U.$('.eps', el).innerHTML = '<div class="empty">Could not load episodes: ' + esc(e.message) + '</div>';
      if (Router.top() && Router.top().el === el) Nav.focus(U.$('.dt-btns .btn', el));
    });

    return {
      el: el,
      onShow: function (back) { if (back && eps.length) { renderBtns(); renderEps(); Nav.focus(U.$('.dt-btns .btn', el)); } },
      onKey: function (a) {
        if (a !== 'yellow') return false;
        var cur = Nav.current();
        if (cur && cur.classList.contains('ep')) epMenu(+cur.getAttribute('data-i')); else seasonMenu();
        return true;
      }
    };
  }

  /* =============== MANAGE CATEGORIES (hide / reorder / lock) =============== */
  function manageCats(params) {
    var type = params.type || 'live', moving = null, NAMES = { live: 'Live TV', movie: 'Movies', series: 'Series' };
    var el = U.h('<div class="settings manage">' + topbar('MANAGE CATEGORIES', 'list') +
      '<div class="mc-tabs" data-group="mctabs">' + ['live', 'movie', 'series'].map(function (t) { return '<div class="mc-tab f" data-t="' + t + '">' + NAMES[t] + '</div>'; }).join('') +
      '<div class="mc-help">Hidden categories disappear everywhere (menu, All, search, home). Locked ones need your PIN.</div></div>' +
      '<div class="mc-list scroll" data-group="mc"></div>' +
      hints([['ok', 'Options'], ['red', 'Hide / show'], ['green', 'Move'], ['yellow', 'Lock / unlock']]) + '</div>');
    bindTop(el);
    var box = U.$('.mc-list', el), cnt = {};
    function counts() {
      if (cnt[type]) return cnt[type];
      var c = {};
      content()[type].items.forEach(function (it) { c[it.cat] = (c[it.cat] || 0) + 1; });
      return (cnt[type] = c);
    }
    function list() { return Prefs.ordered(type, content()[type].cats); }
    function saveOrder(arr) { var p = Prefs.cats(type); p.order = arr.map(function (c) { return c.id; }); Prefs.saveCats(type, p); }
    function rowById(id) { var r = null; U.$$('.mc-row', box).forEach(function (n) { if (n.getAttribute('data-id') === id) r = n; }); return r; }
    function render(focusId) {
      var p = Prefs.cats(type), cn = counts(), arr = list();
      U.$$('.mc-tab', el).forEach(function (b) { b.classList.toggle('selected', b.getAttribute('data-t') === type); });
      box.innerHTML = arr.length ? arr.map(function (c, i) {
        var lb = catLabel(c.name), h = hueOf(c.name), hid = !!p.hidden[c.id], lk = !!p.locked[c.id];
        return '<div class="mc-row f' + (hid ? ' is-hidden' : '') + (moving === c.id ? ' moving' : '') + '" data-id="' + esc(c.id) + '">' +
          '<span class="mc-pos">' + (i + 1) + '</span>' +
          '<span class="cat-av" style="background:linear-gradient(135deg,hsl(' + h + ',82%,60%),hsl(' + ((h + 45) % 360) + ',78%,44%))">' + (lk ? U.icon('lock') : esc(lb.letter)) + '</span>' +
          '<span class="mc-name" dir="auto">' + esc(lb.text) + '</span>' +
          (moving === c.id ? '<span class="mc-chip mv">▲ ▼  Move</span>' : '') +
          (hid ? '<span class="mc-chip hid">Hidden</span>' : '') + (lk ? '<span class="mc-chip lk">Locked</span>' : '') +
          '<span class="cat-n">' + fmtNum(cn[c.id] || 0) + '</span></div>';
      }).join('') : '<div class="empty">No categories in this section</div>';
      U.$$('.mc-row', box).forEach(function (n) { onOk(n, function () { rowOk(n.getAttribute('data-id')); }); });
      var f = focusId != null ? rowById(focusId) : null;
      if (f) Nav.focus(f);
    }
    function toggleHide(id) {
      var p = Prefs.cats(type);
      if (p.hidden[id]) delete p.hidden[id]; else p.hidden[id] = 1;
      Prefs.saveCats(type, p);
      U.toast(p.hidden[id] ? 'Category hidden' : 'Category shown');
      render(id);
    }
    function toggleLock(id) {
      var p = Prefs.cats(type);
      if (p.locked[id]) { delete p.locked[id]; Prefs.saveCats(type, p); U.toast('Lock removed'); render(id); return; }
      (Prefs.pin() ? Promise.resolve(true) : Prefs.createPin()).then(function (ok) {
        if (!ok) return;
        var q = Prefs.cats(type); q.locked[id] = 1; Prefs.saveCats(type, q);
        U.toast('Category locked with your PIN');
        render(id);
      });
    }
    function moveTo(id, where) {
      var arr = list(), i = -1;
      arr.forEach(function (c, k) { if (c.id === id) i = k; });
      if (i < 0) return;
      var c = arr.splice(i, 1)[0];
      if (where === 'top') arr.unshift(c); else arr.splice(Math.max(0, Math.min(arr.length, where)), 0, c);
      saveOrder(arr);
      render(id);
    }
    function rowOk(id) {
      if (moving) { moving = null; render(id); U.toast('Order saved'); return; }
      var p = Prefs.cats(type);
      Modal.menu('Category options', [
        { label: 'Move (Up / Down, then OK)', value: 'move' },
        { label: 'Move to top', value: 'top' },
        { label: p.hidden[id] ? 'Show this category' : 'Hide this category', value: 'hide' },
        { label: p.locked[id] ? 'Remove PIN lock' : 'Lock with PIN', value: 'lock' },
        { label: 'Reset to provider order', value: 'reset' }
      ]).then(function (v) {
        if (v === 'move') { moving = id; render(id); U.toast('Up / Down to move · OK to finish'); }
        if (v === 'top') { moveTo(id, 'top'); U.toast('Moved to top'); }
        if (v === 'hide') toggleHide(id);
        if (v === 'lock') toggleLock(id);
        if (v === 'reset') { var q = Prefs.cats(type); q.order = []; Prefs.saveCats(type, q); render(id); U.toast('Provider order restored'); }
      });
    }
    U.$$('.mc-tab', el).forEach(function (b) {
      onOk(b, function () { type = b.getAttribute('data-t'); moving = null; render(); Nav.focus(b); });
    });
    render();
    return {
      el: el,
      initialFocus: function () { return U.$('.mc-row', box) || U.$('.mc-tab', el); },
      onKey: function (a) {
        var cur = Nav.current(), id = cur && cur.classList.contains('mc-row') ? cur.getAttribute('data-id') : null;
        if (moving) {
          if (a === 'up' || a === 'down') {
            var arr = list(), i = -1;
            arr.forEach(function (c, k) { if (c.id === moving) i = k; });
            var j = i + (a === 'up' ? -1 : 1);
            if (i >= 0 && j >= 0 && j < arr.length) moveTo(moving, j);
            return true;
          }
          if (a === 'ok' || a === 'back') { var m = moving; moving = null; render(m); U.toast('Order saved'); return true; }
          return true;
        }
        if (!id) return false;
        if (a === 'red') { toggleHide(id); return true; }
        if (a === 'green') { moving = id; render(id); U.toast('Up / Down to move · OK to finish'); return true; }
        if (a === 'yellow') { toggleLock(id); return true; }
        return false;
      }
    };
  }

  /* =============== EPG GUIDE (timeline) =============== */
  function guide() {
    var PX = 8, SPAN = 180, CHW = 380; // px per minute, minutes visible, channel column
    var data = content().live;
    var catList = [{ id: '__all', name: 'All Channels' }, { id: '__fav', name: 'Favorites' }].concat(data.cats);
    var cat = catList[0], channels = [], rendered = 0;
    function gcName(c) { return String(c.id).charAt(0) === '_' ? c.name : catLabel(c.name).text; }
    var winStart = 0;
    function resetWindow() { var n = Date.now(); winStart = n - (n % 1800000) - 1800000; }
    resetWindow();

    var el = U.h('<div class="guide">' + topbar('TV GUIDE', 'guide') +
      '<div class="gd-bar"><div class="btn ghost f gd-cat" data-group="gbar"></div><div class="gd-day"></div>' +
      '<div class="gd-nav" data-group="gbar"><div class="btn ghost f gd-prev">' + U.icon('rew') + 'Earlier</div><div class="btn ghost f gd-now">Now</div><div class="btn ghost f gd-next">Later' + U.icon('ff') + '</div></div></div>' +
      '<div class="gd-times"></div>' +
      '<div class="gd-rows scroll"></div><div class="gd-nowline"></div>' +
      '<div class="gd-info"></div>' +
      hints([['ok', 'Watch / details'], ['red', 'Favorite']]) + '</div>');
    bindTop(el);
    var rowsBox = U.$('.gd-rows', el);

    function chanList() {
      if (cat.id === '__all') return data.items;
      if (cat.id === '__fav') { var f = Store.favorites(); return data.items.filter(function (c) { return f['live:' + c.id]; }); }
      return data.items.filter(function (c) { return c.cat === cat.id; });
    }

    function renderTimes() {
      var html = '', h24 = Store.settings().h24;
      for (var m = 0; m < SPAN; m += 30) html += '<span style="left:' + (CHW + m * PX) + 'px">' + U.fmtClock(new Date(winStart + m * 60000), h24) + '</span>';
      U.$('.gd-times', el).innerHTML = html;
      U.$('.gd-day', el).textContent = U.fmtDay(new Date(winStart));
      var nl = U.$('.gd-nowline', el), off = (Date.now() - winStart) / 60000;
      nl.style.display = off >= 0 && off <= SPAN ? 'block' : 'none';
      nl.style.left = (CHW + 40 + off * PX) + 'px';
    }

    function rowHTML(c, i) {
      var winEnd = winStart + SPAN * 60000, progs = Api.programs(c), now = Date.now(), html = '';
      progs.forEach(function (p, j) {
        if (p.end <= winStart || p.start >= winEnd) return;
        var s = Math.max(p.start, winStart), e = Math.min(p.end, winEnd);
        var left = (s - winStart) / 60000 * PX, w = Math.max(6, (e - s) / 60000 * PX - 4);
        var live = p.start <= now && p.end > now;
        html += '<div class="gp f' + (live ? ' now' : '') + (p.end <= now ? ' past' : '') + '" data-c="' + i + '" data-p="' + j + '" style="left:' + left + 'px;width:' + w + 'px">' +
          '<span class="gp-t">' + esc(p.title) + '</span><span class="gp-time">' + U.fmtClock(new Date(p.start), Store.settings().h24) + '</span></div>';
      });
      if (!html) html = '<div class="gp f none" data-c="' + i + '" data-p="-1" style="left:0;width:' + (SPAN * PX - 4) + 'px"><span class="gp-t">No program information</span></div>';
      return '<div class="gd-row" data-group="row' + i + '"><div class="gd-ch f" data-c="' + i + '"><span class="ch-num">' + c.num + '</span>' + U.imgHTML(c.logo, c.name, 'ch-logo') +
        '<span class="ch-name">' + esc(c.name) + '</span>' + (Store.isFav('live', c.id) ? '<span class="fav-badge">' + U.icon('star') + '</span>' : '') + '</div><div class="gd-progs">' + html + '</div></div>';
    }

    function bindRow(row) {
      U.$$('.f', row).forEach(function (n) {
        var ci = +n.getAttribute('data-c');
        n.__onfocus = function () { if (ci > rendered - 15) renderMore(); showInfo(n); epgAround(ci); };
        onOk(n, function () { openProg(n); });
      });
    }
    var epgAround = U.debounce(function (ci) {
      if (!Api.isXtream()) return;
      for (var i = Math.max(0, ci - 2); i < Math.min(channels.length, ci + 8); i++) (function (i) {
        Api.fetchEpg(channels[i]).then(function (changed) { if (changed) replaceRow(i); });
      })(i);
    }, 400);
    function replaceRow(i) {
      var row = U.$$('.gd-row', rowsBox)[i];
      if (!row) return;
      var cur = Nav.current(), wasHere = row.contains(cur), wasCh = wasHere && cur.classList.contains('gd-ch');
      var tmp = document.createElement('div'); tmp.innerHTML = rowHTML(channels[i], i);
      var nr = tmp.firstChild;
      row.parentNode.replaceChild(nr, row);
      bindRow(nr);
      U.lazyImages(nr);
      if (wasHere) { if (wasCh) Nav.focus(U.$('.gd-ch', nr)); else focusRow(i); }
    }
    function renderMore() {
      var end = Math.min(channels.length, rendered + 50), html = '';
      for (var i = rendered; i < end; i++) html += rowHTML(channels[i], i);
      var tmp = document.createElement('div'); tmp.innerHTML = html;
      Array.prototype.slice.call(tmp.children).forEach(function (r) { rowsBox.appendChild(r); bindRow(r); });
      rendered = end;
      U.lazyImages(rowsBox);
    }
    function renderAll(keepRow) {
      U.$('.gd-cat', el).innerHTML = U.icon('list') + esc(gcName(cat)) + '  (' + channels.length + ')';
      renderTimes();
      var need = Math.max(rendered, 50);
      rowsBox.innerHTML = ''; rendered = 0;
      if (!channels.length) { rowsBox.innerHTML = '<div class="empty">No channels in this category.</div>'; return; }
      while (rendered < Math.min(need, channels.length)) renderMore();
      if (keepRow != null) focusRow(keepRow);
    }
    function focusRow(ci, preferNow) {
      var row = U.$$('.gd-row', rowsBox)[ci];
      if (!row) return;
      var t = U.$('.gp.now', row) || U.$('.gp:not(.past)', row) || U.$('.gp', row);
      Nav.focus(t);
    }
    function progOf(n) {
      var c = channels[+n.getAttribute('data-c')], pj = n.getAttribute('data-p');
      return { c: c, p: pj != null && +pj >= 0 ? Api.programs(c)[+pj] : null };
    }
    function showInfo(n) {
      var x = progOf(n), box = U.$('.gd-info', el), h24 = Store.settings().h24;
      if (!x.c) return;
      if (x.p) box.innerHTML = '<div class="gi-title">' + esc(x.p.title) + '</div><div class="gi-time">' + esc(x.c.name) + '  ·  ' + U.fmtDay(new Date(x.p.start)) + '  ' + U.fmtClock(new Date(x.p.start), h24) + ' - ' + U.fmtClock(new Date(x.p.end), h24) + '</div><div class="gi-desc">' + esc(x.p.desc || '') + '</div>';
      else { var nn = Api.nowNext(x.c); box.innerHTML = '<div class="gi-title">' + esc(x.c.name) + '</div><div class="gi-time">' + (nn.now ? 'Now: ' + esc(nn.now.title) : esc(Api.catName('live', x.c.cat))) + '</div>'; }
    }
    function openProg(n) {
      var ci = +n.getAttribute('data-c'), x = progOf(n);
      if (!x.p || n.classList.contains('gd-ch') || (x.p.start <= Date.now() && x.p.end > Date.now())) {
        Router.push(PlayerScreen, { kind: 'live', list: channels, index: ci });
        return;
      }
      Modal.menu(x.p.title, [{ label: 'Watch ' + x.c.name + ' now', value: 'watch' }, { label: 'Close', value: 'close' }]).then(function (v) {
        if (v === 'watch') Router.push(PlayerScreen, { kind: 'live', list: channels, index: ci });
      });
    }
    function shift(mins) {
      var cur = Nav.current(), ci = cur && cur.getAttribute('data-c');
      var n = Date.now(), min = n - (n % 1800000) - 3 * 3600000, max = n + 44 * 3600000;
      winStart = Math.max(min, Math.min(max, winStart + mins * 60000));
      renderAll(ci != null ? +ci : null);
    }
    function pickCat() {
      Modal.menu('Category', catList.map(function (c, i) { return { label: gcName(c), value: i, checked: c === cat }; })).then(function (i) {
        if (i == null) return;
        cat = catList[i]; channels = chanList(); rendered = 0; rowsBox.scrollTop = 0;
        renderAll(0);
      });
    }
    onOk(U.$('.gd-cat', el), pickCat);
    onOk(U.$('.gd-prev', el), function () { shift(-60); });
    onOk(U.$('.gd-next', el), function () { shift(60); });
    onOk(U.$('.gd-now', el), function () { resetWindow(); var c = Nav.current(); renderAll(0); });

    var nlTimer = setInterval(renderTimes, 60000);
    channels = chanList();
    var inst = {
      el: el,
      initialFocus: function () { return U.$('.gp', rowsBox) || U.$('.gd-cat', el); },
      destroy: function () { clearInterval(nlTimer); },
      onKey: function (a) {
        var cur = Nav.current();
        var inRow = cur && rowsBox.contains(cur);
        if (a === 'red' && inRow) {
          var c = channels[+cur.getAttribute('data-c')];
          U.toast(Store.toggleFav('live', c) ? '★ Added to favorites' : 'Removed from favorites');
          return true;
        }
        if (inRow && cur.classList.contains('gp') && (a === 'left' || a === 'right')) {
          var sib = a === 'right' ? cur.nextElementSibling : cur.previousElementSibling;
          if (sib) { Nav.focus(sib); return true; }
          if (a === 'left') {
            if (winStart > Date.now() - 3 * 3600000 + 1800000) { shift(-60); return true; }
            Nav.focus(U.$('.gd-ch', cur.parentNode.parentNode)); return true;
          }
          shift(60); return true;
        }
        if (inRow && (a === 'up' || a === 'down')) {
          var rows = U.$$('.gd-row', rowsBox), ci = +cur.getAttribute('data-c'), ni = ci + (a === 'down' ? 1 : -1);
          if (ni < 0) return false;
          if (ni >= rendered) renderMore();
          var row = U.$$('.gd-row', rowsBox)[ni];
          if (!row) return true;
          if (cur.classList.contains('gd-ch')) { Nav.focus(U.$('.gd-ch', row)); return true; }
          var cr = cur.getBoundingClientRect(), cx = (cr.left + cr.right) / 2, best = null, bd = Infinity;
          U.$$('.gp', row).forEach(function (g) { var r = g.getBoundingClientRect(); var d = cx < r.left ? r.left - cx : cx > r.right ? cx - r.right : 0; if (d < bd) { bd = d; best = g; } });
          Nav.focus(best);
          return true;
        }
        return false;
      }
    };
    if (Api.isXtream()) {
      renderAll();
    } else if (!Api.epgUrl()) {
      setTimeout(function () { U.toast('No EPG link set. Add one in Settings > Edit playlist to see programs.', 5000); }, 300);
      renderAll();
    } else if (!Api.hasEpg()) {
      renderAll();
      U.loader(true, 'Loading TV guide…');
      Api.loadEpg().then(function () { U.loader(false); renderAll(0); }).catch(function (e) { U.loader(false); U.toast(e.message, 5000); });
    } else renderAll();
    return inst;
  }

  /* =============== FAVORITES & CONTINUE WATCHING =============== */
  function favorites() {
    var el = U.h('<div class="favs">' + topbar('FAVORITES', 'star') + '<div class="fv-body scroll"></div></div>');
    bindTop(el);
    var body = U.$('.fv-body', el);
    function row(title, items, kind) {
      if (!items.length) return '';
      return '<div class="fv-sec"><div class="fv-title">' + esc(title) + '<span>' + items.length + '</span></div><div class="fv-row hscroll" data-group="' + kind + '" data-remember="1">' +
        items.map(function (x, i) {
          return '<div class="fv-card f ' + kind + '" data-k="' + kind + '" data-i="' + i + '">' + U.imgHTML(x.logo, x.name, kind === 'live' ? 'fv-logo' : 'poster') +
            (x.pct != null ? '<div class="card-prog"><i style="width:' + x.pct + '%"></i></div>' : '') +
            '<div class="card-title">' + esc(x.name) + '</div>' + (x.sub ? '<div class="card-sub">' + esc(x.sub) + '</div>' : '') + '</div>';
        }).join('') + '</div></div>';
    }
    var sets = {};
    function render() {
      var f = Store.favorites(), r = Store.resumeAll();
      sets.resume = Object.keys(r).sort(function (a, b) { return r[b].t - r[a].t; }).map(function (k) {
        var m = r[k].meta || {};
        return { key: k, name: m.name || '', sub: m.sub || '', logo: m.logo, pct: Math.round(r[k].pos / r[k].dur * 100), meta: m, pos: r[k].pos };
      });
      ['live', 'movie', 'series'].forEach(function (t) {
        sets[t] = Object.keys(f).map(function (k) { return f[k]; }).filter(function (x) { return x.type === t; })
          .map(function (x) { return findById(t, x.id); }).filter(Boolean);
      });
      var html = row('Continue Watching', sets.resume, 'resume') + row('Favorite Channels', sets.live, 'live') +
        row('Favorite Movies', sets.movie, 'movie') + row('Favorite Series', sets.series, 'series');
      body.innerHTML = html || '<div class="empty big">' + U.icon('starO') + '<div>No favorites yet</div><small>Press the RED button on any channel, movie or series to add it here.</small></div>';
      U.$$('.fv-card', body).forEach(function (n) { onOk(n, function () { open(n.getAttribute('data-k'), +n.getAttribute('data-i')); }); });
      U.lazyImages(body);
    }
    function open(k, i) {
      if (k === 'live') return Router.push(PlayerScreen, { kind: 'live', list: sets.live, index: i });
      if (k === 'movie') return Router.push(movieDetail, { item: sets.movie[i] });
      if (k === 'series') return Router.push(seriesDetail, { item: sets.series[i] });
      var x = sets.resume[i], m = x.meta;
      if (m.kind === 'movie') { var mv = findById('movie', m.id); if (mv) Router.push(PlayerScreen, { kind: 'movie', list: [mv], index: 0, start: x.pos }); else U.toast('No longer in your playlist'); }
      else {
        var s = findById('series', m.seriesId);
        if (!s) { U.toast('No longer in your playlist'); return; }
        U.loader(true, 'Loading…');
        Api.seriesInfo(s).then(function (res) {
          U.loader(false);
          var list = res.episodes;
          for (var j = 0; j < list.length; j++) if (list[j].id === m.id) { Router.push(PlayerScreen, { kind: 'episode', list: list, index: j, start: x.pos, seriesName: s.name, seriesLogo: s.logo, seriesId: s.id }); return; }
          U.toast('Episode no longer available');
        }).catch(function (e) { U.loader(false); U.toast(e.message); });
      }
    }
    render();
    return {
      el: el,
      initialFocus: function () { return U.$('.fv-card', body) || U.$('.tb-back', el); },
      onShow: function (back) { if (back) { render(); Nav.focus(U.$('.fv-card', body) || U.$('.tb-back', el)); } },
      onKey: function (a) {
        var cur = Nav.current();
        if (a === 'red' && cur && cur.classList.contains('fv-card')) {
          var k = cur.getAttribute('data-k'), i = +cur.getAttribute('data-i');
          if (k === 'resume') { Store.setResume(sets.resume[i].key, 0, 0); U.toast('Removed from Continue Watching'); }
          else { Store.toggleFav(k, sets[k][i]); U.toast('Removed from favorites'); }
          render(); Nav.focus(U.$('.fv-card', body) || U.$('.tb-back', el));
          return true;
        }
        return false;
      }
    };
  }

  function hostName(u) { var m = String(u || '').match(/^(?:\w+:\/\/)?([^\/:?#]+)/); return m ? m[1] : 'My IPTV'; }

  function confirmRemove(pl) {
    if (!pl) return;
    Modal.confirm('Remove playlist', 'Remove "' + pl.name + '" with its favorites and history from this TV?', 'Remove').then(function (ok) {
      if (!ok) return;
      var wasActive = Store.playlist() && Store.playlist().id === pl.id;
      Store.removePlaylist(pl.id).then(function () {
        U.toast('Playlist removed');
        if (!Store.playlists().length) { Api.resetMemory(); Router.reset(setup); return; }
        if (wasActive) { switchPlaylist(Store.playlist().id); return; }
        var top = Router.top();
        if (top && top.refresh) top.refresh();
      });
    });
  }

  /* =============== PLAYLISTS (manager) =============== */
  function playlists() {
    var el = U.h('<div class="playlists">' + topbar('PLAYLISTS', 'swap') +
      '<div class="pls-list scroll" data-group="pls" data-remember="1"></div>' +
      hints([['ok', 'Open / options'], ['green', 'Add playlist']]) + '</div>');
    bindTop(el);
    var box = U.$('.pls-list', el);

    function info(p) {
      var c = p.counts, parts = [];
      if (c) {
        parts.push(fmtNum(c.live) + ' channels', fmtNum(c.movie) + ' movies', fmtNum(c.series) + ' series');
      } else parts.push('Not loaded yet');
      return parts.join('  ·  ');
    }
    function expTxt(p) {
      var c = p.counts;
      if (!c || p.type !== 'xtream') return '';
      return !c.exp || c.exp === 'null' ? 'Unlimited' : 'Expires ' + U.fmtShortDate(+c.exp * 1000);
    }
    function render() {
      var list = Store.playlists(), act = Store.playlist() || {};
      box.innerHTML = list.map(function (p, i) {
        var on = p.id === act.id;
        return '<div class="pl-card f' + (on ? ' active' : '') + '" data-i="' + i + '">' +
          '<div class="pl-ic">' + U.icon(p.type === 'xtream' ? 'tv' : 'list') + '</div>' +
          '<div class="pl-main"><div class="pl-name">' + esc(p.name || 'Playlist') + (on ? '<span class="pl-badge">In use</span>' : '') + '</div>' +
          '<div class="pl-sub">' + (p.type === 'xtream' ? 'Xtream Codes · ' + esc(hostName(p.server)) + ' · ' + esc(p.user || '') : 'M3U · ' + esc(hostName(p.url))) + '</div>' +
          '<div class="pl-sub">' + info(p) + '</div></div>' +
          '<div class="pl-exp">' + esc(expTxt(p)) + '</div></div>';
      }).join('') +
        '<div class="pl-card add f" data-add="1"><div class="pl-ic">' + U.icon('plus') + '</div><div class="pl-main"><div class="pl-name">Add playlist</div><div class="pl-sub">Xtream Codes login or M3U link</div></div></div>';
      U.$$('.pl-card', box).forEach(function (n) {
        onOk(n, function () {
          if (n.getAttribute('data-add')) { Router.push(setup, { add: true }); return; }
          options(Store.playlists()[+n.getAttribute('data-i')]);
        });
      });
    }
    function options(p) {
      var on = (Store.playlist() || {}).id === p.id;
      var items = [];
      if (!on) items.push({ label: 'Use this playlist', value: 'use' });
      else items.push({ label: 'Refresh now', value: 'refresh' });
      items.push({ label: 'Edit', value: 'edit' }, { label: 'Remove', value: 'remove' });
      Modal.menu(p.name, items).then(function (v) {
        if (v === 'use') switchPlaylist(p.id);
        else if (v === 'refresh') refreshPlaylist(function () { render(); });
        else if (v === 'edit') Router.push(setup, { pl: p });
        else if (v === 'remove') confirmRemove(p);
      });
    }
    render();
    return {
      el: el,
      refresh: render,
      initialFocus: function () { return U.$('.pl-card.active', box) || U.$('.pl-card', box); },
      onShow: function (back) { if (back) render(); },
      onKey: function (a) {
        if (a === 'green') { Router.push(setup, { add: true }); return true; }
        return false;
      }
    };
  }

  /* =============== ACCOUNT (playlist info) =============== */
  function account() {
    var c = content(), pl = Store.playlist() || {};
    function row(k, v) { return '<div class="ac-row"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; }
    var a = Api.account();
    var xrows = a ? row('Username', a.username || pl.user || '') +
      row('Max connections', (a.max_connections || '-') + '   (active now: ' + (a.active_cons || 0) + ')') +
      row('Trial account', String(a.is_trial) === '1' ? 'Yes' : 'No') +
      (a.created_at ? row('Created', U.fmtShortDate(+a.created_at * 1000)) : '') +
      row('Server', Api.xServer(pl)) : '';
    var el = U.h('<div class="account">' + topbar('ACCOUNT', 'info') +
      '<div class="ac-card scroll"><div class="ac-head">' + U.icon('info') + '<div><div class="ac-name">' + esc(pl.name || 'Playlist') + '</div><div class="ac-status"><i></i>' + esc(a && a.status ? a.status : 'Active') + ' · Saved on this TV</div></div></div>' +
      row('Expiration', expiry()) +
      row('Playlist type', pl.type === 'xtream' ? 'Xtream Codes' : 'M3U') + xrows +
      row('Live channels', fmtNum(c.live.items.length) + '  in ' + c.live.cats.length + ' categories') +
      row('Movies', fmtNum(c.movie.items.length) + '  in ' + c.movie.cats.length + ' categories') +
      row('Series', fmtNum(c.series.items.length) + '  in ' + c.series.cats.length + ' categories') +
      row('Last updated', c.updated ? U.fmtShortDate(c.updated) + ' ' + U.fmtClock(new Date(c.updated), Store.settings().h24) : '—') +
      (pl.type === 'xtream' ? '' : row('TV guide (EPG)', Api.epgUrl() ? (Api.hasEpg() ? 'Loaded' : 'Not loaded yet') : 'No EPG link')) +
      row('Video engine', hasAvPlay() ? 'Samsung AVPlay (native)' : 'HTML5 (browser test mode)') +
      row('App version', 'Dina Smarter IPTV 1.0.0') +
      '<div class="ac-btns" data-group="ab"><div class="btn f autofocus" id="ac-refresh">' + U.icon('refresh') + 'Refresh playlist</div><div class="btn ghost f" id="ac-edit">' + U.icon('edit') + 'Edit playlist</div></div>' +
      '</div></div>');
    bindTop(el);
    onOk(U.$('#ac-refresh', el), function () { refreshPlaylist(function () { Router.reset(home); }); });
    onOk(U.$('#ac-edit', el), function () { Router.push(setup); });
    return { el: el };
  }

  /* =============== SETTINGS =============== */
  function settings() {
    var el = U.h('<div class="settings">' + topbar('SETTINGS', 'gear') + '<div class="st-list scroll" data-group="st"></div></div>');
    bindTop(el);
    var box = U.$('.st-list', el);
    var ASP = { auto: 'Auto', letterbox: 'Original (fit)', full: 'Stretch to screen', zoom: 'Zoom / crop' };
    function rows() {
      var s = Store.settings(), pl = Store.playlist() || {};
      return [
        { ic: 'info', label: 'Interface language', val: I18n.lang === 'ar' ? 'العربية' : 'English  (الإنجليزية)', fn: function () {
          Modal.menu('Interface language', [{ label: 'العربية', value: 'ar', checked: I18n.lang === 'ar' }, { label: 'English  (الإنجليزية)', value: 'en', checked: I18n.lang !== 'ar' }]).then(function (v) {
            if (!v || v === I18n.lang) return;
            Store.set('lang', v);
            U.loader(true, v === 'ar' ? 'جاري تغيير اللغة…' : 'Changing the language…');
            setTimeout(function () { location.reload(); }, 150);        // the whole app restarts in the new language
          });
        } },
        { ic: 'swap', label: 'Playlists', val: (pl.name || '') + (Store.playlists().length > 1 ? '  (' + Store.playlists().length + ' saved)' : ''), fn: function () { Router.push(playlists); } },
        { ic: 'edit', label: 'Playlist name', val: pl.name || '', fn: function () { renamePlaylist(pl); } },
        { ic: 'edit', label: 'Edit playlist login / link', val: '', fn: function () { Router.push(setup); } },
        { ic: 'refresh', label: 'Refresh playlist now', val: '', fn: function () { refreshPlaylist(); } },
        pl.type === 'xtream' ? { ic: 'tv', label: 'Live stream format', val: (pl.liveExt || 'ts') === 'ts' ? 'MPEG-TS (.ts)' : 'HLS (.m3u8)', fn: function () {
          Modal.menu('Live stream format', [{ label: 'MPEG-TS (.ts) – recommended', value: 'ts', checked: (pl.liveExt || 'ts') === 'ts' }, { label: 'HLS (.m3u8)', value: 'm3u8', checked: pl.liveExt === 'm3u8' }]).then(function (v) {
            if (!v) return; pl.liveExt = v; Store.savePlaylist(pl); render();
          });
        } } :
        { ic: 'guide', label: 'Refresh TV guide (EPG) now', val: Api.epgUrl() ? '' : 'No EPG link', fn: function () {
          if (!Api.epgUrl()) { U.toast('Add an EPG link first (Edit playlist)'); return; }
          U.loader(true, 'Loading TV guide…');
          Api.loadEpg(true).then(function () { U.loader(false); U.toast('TV guide updated'); }).catch(function (e) { U.loader(false); U.toast(e.message, 5000); });
        } },
        { ic: 'clock', label: 'Auto refresh playlist', val: { off: 'Off', start: 'Every app start', daily: 'Once a day' }[s.autoRefresh], fn: function () {
          choose('Auto refresh playlist', 'autoRefresh', [['off', 'Off'], ['start', 'Every app start'], ['daily', 'Once a day']]);
        } },
        { ic: 'aspect', label: 'Default aspect ratio', val: ASP[s.aspect], fn: function () { choose('Default aspect ratio', 'aspect', [['auto', ASP.auto], ['letterbox', ASP.letterbox], ['full', ASP.full], ['zoom', ASP.zoom]]); } },
        { ic: 'cc', label: 'Subtitle size', val: s.subSize, fn: function () { choose('Subtitle size', 'subSize', [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]); } },
        { ic: 'ff', label: 'Seek step (Left / Right)', val: s.seekStep + ' seconds', fn: function () { choose('Seek step', 'seekStep', [[5, '5 seconds'], [10, '10 seconds'], [15, '15 seconds'], [30, '30 seconds']]); } },
        { ic: 'next', label: 'Auto-play next episode', val: s.autoNext ? 'On' : 'Off', fn: function () { Store.setSetting('autoNext', !s.autoNext); render(); } },
        { ic: 'search', label: 'Search keyboard language', val: Store.get('kbdLang', 'ar') === 'ar' ? 'العربية (Arabic)' : 'English', fn: function () {
          var cur = Store.get('kbdLang', 'ar');
          Modal.menu('Search keyboard language', [{ label: 'العربية (Arabic)', value: 'ar', checked: cur === 'ar' }, { label: 'English', value: 'en', checked: cur === 'en' }]).then(function (v) {
            if (!v) return; Store.set('kbdLang', v); render();
          });
        } },
        { ic: 'star', label: 'Theme', val: themeLabel(s.theme), fn: function () {
          var cur = Store.settings().theme || 'classic';
          Modal.menu('Theme', THEMES.map(function (o) { return { label: o[1], value: o[0], checked: o[0] === cur }; })).then(function (v) {
            if (!v || v === cur) return;
            Store.setSetting('theme', v); App.setTheme(v); render();
            U.toast(I18n.T('Theme changed'));
          });
        } },
        { ic: 'star', label: 'Mark as NEW (movies & series)', val: newLabel(s.newHours || 24), fn: function () { choose('Mark as NEW for', 'newHours', NEW_OPTS); } },
        { ic: 'list', label: 'Manage categories', val: 'Hide · reorder · lock', fn: function () {
          Modal.menu('Manage categories', [{ label: 'Live TV', value: 'live' }, { label: 'Movies', value: 'movie' }, { label: 'Series', value: 'series' }]).then(function (v) { if (v) openManage(v); });
        } },
        { ic: 'lock', label: 'Parental PIN', val: Prefs.pin() ? 'On' : 'Off', fn: pinMenu },
        { ic: 'clock', label: 'Time format', val: s.h24 ? '24-hour' : '12-hour', fn: function () { Store.setSetting('h24', !s.h24); App.tick(); render(); } },
        { ic: 'trash', label: 'Clear watch history', val: '', fn: function () {
          Modal.confirm('Clear history', 'Remove Continue Watching and Recently Watched?', 'Clear').then(function (ok) {
            if (ok) { Store.clearHistory(); U.toast('History cleared'); }
          });
        } },
        { ic: 'trash', label: 'Remove this playlist', val: '', fn: function () { confirmRemove(Store.playlist()); } },
        { ic: 'info', label: 'About', val: 'Dina Smarter IPTV 1.0.0', fn: function () { U.toast('Dina Smarter IPTV 1.0.0 · Made for Samsung Smart TV'); } }
      ];
    }
    function pinMenu() {
      if (!Prefs.pin()) { Prefs.createPin().then(function () { render(); }); return; }
      Prefs.requirePin('Parental PIN').then(function (ok) {
        if (!ok) return;
        Modal.menu('Parental PIN', [{ label: 'Change PIN', value: 'c' }, { label: 'Lock categories again now', value: 'l' }, { label: 'Turn off PIN (locked categories open)', value: 'r' }]).then(function (v) {
          if (v === 'c') Prefs.createPin().then(function () { render(); });
          if (v === 'l') { Prefs.lockAgain(); U.toast('Locked categories are locked again'); }
          if (v === 'r') Modal.confirm('Turn off PIN', 'Locked categories will open without a PIN. Continue?', 'Turn off').then(function (y) {
            if (y) { Prefs.setPin(null); U.toast('PIN turned off'); render(); }
          });
        });
      });
    }
    /* rename with the Mego keyboard (no reload needed) */
    function renamePlaylist(pl) {
      if (!pl || !pl.id) return;
      var inp = document.createElement('input');
      inp.value = pl.name || '';
      inp.setAttribute('placeholder', 'Playlist name');
      inp.__kbdNoMove = true;
      inp.__kbdDone = function () {
        if (inp.__kbdBack) return;   // BACK = cancel
        var name = inp.value.trim();
        if (name && name !== pl.name) { Store.updatePlaylist(pl.id, { name: name }); U.toast('Playlist renamed to: ' + name); }
        render();
      };
      Kbd.open(inp);
    }
    function choose(title, key, opts) {
      var cur = Store.settings()[key];
      Modal.menu(title, opts.map(function (o) { return { label: o[1], value: o[0], checked: o[0] === cur }; })).then(function (v) {
        if (v == null) return;
        Store.setSetting(key, v); render();
      });
    }
    function render() {
      var idx = Nav.current() && box.contains(Nav.current()) ? +Nav.current().getAttribute('data-i') : 0;
      var list = rows();
      box.innerHTML = list.map(function (r, i) {
        return '<div class="st-row f" data-i="' + i + '">' + U.icon(r.ic) + '<span class="st-label">' + esc(r.label) + '</span><span class="st-val">' + esc(r.val) + '</span></div>';
      }).join('');
      U.$$('.st-row', box).forEach(function (n) { onOk(n, function () { list[+n.getAttribute('data-i')].fn(); }); });
      var f = U.$('[data-i="' + idx + '"]', box);
      if (f && Router.top() && Router.top().el === el) Nav.focus(f);
    }
    render();
    return { el: el, initialFocus: function () { return U.$('.st-row', box); }, onShow: function (back) { if (back) render(); } };
  }

  /* =============== MASTER SEARCH =============== */
  function search(params) {
    var TABS = [['all', 'All'], ['live', 'Live TV'], ['movie', 'Movies'], ['series', 'Series']];
    var el = U.h('<div class="search">' + topbar('MASTER SEARCH', 'search') +
      '<div class="sr-box">' + U.icon('search') + '<input class="f inp" id="sr-q" type="text" readonly data-kbd="1" dir="auto" data-group="q" placeholder="Search channels, movies and series - عربي or English"></div>' +
      '<div class="sr-tabs" data-group="tabs" data-remember="1">' + TABS.map(function (t) {
        return '<div class="sr-tab f" data-t="' + t[0] + '"><span>' + t[1] + '</span><i class="sr-tn"></i></div>';
      }).join('') + '</div>' +
      '<div class="sr-results scroll"></div>' +
      hints([['ok', 'Open'], ['green', 'Keyboard'], ['yellow', 'Clear']]) + '</div>');
    bindTop(el);
    var inp = U.$('#sr-q', el), res = U.$('.sr-results', el), tab = 'all', sets = {};
    if (params && params.q) inp.value = params.q;

    function card(k, x, i) {
      return '<div class="fv-card f ' + k + '" data-k="' + k + '" data-i="' + i + '">' + U.imgHTML(x.logo, x.name, k === 'live' ? 'fv-logo' : 'poster') +
        '<div class="card-title">' + esc(x.name) + '</div>' +
        (k !== 'live' && x.year ? '<div class="card-sub">' + esc(x.year) + '</div>' : '') + '</div>';
    }
    function setTab(t) {
      tab = t;
      U.$$('.sr-tab', el).forEach(function (b) { b.classList.toggle('selected', b.getAttribute('data-t') === t); });
      render();
    }
    function showRecent() {
      var r = Search.recent();
      U.$$('.sr-tn', el).forEach(function (n) { n.textContent = ''; });
      U.$$('.sr-tab', el).forEach(function (b) { b.classList.remove('none'); });
      if (!r.length) { res.innerHTML = '<div class="empty big">' + U.icon('search') + 'Type a name in Arabic or English<small>Spelling mistakes, missing hamza and word order are handled for you</small></div>'; return; }
      res.innerHTML = '<div class="fv-title">Recent searches</div><div class="sr-chips" data-group="chips">' +
        r.map(function (q, i) { return '<div class="sr-chip f" data-i="' + i + '">' + U.icon('search') + '<span>' + esc(q) + '</span></div>'; }).join('') +
        '<div class="sr-chip clear f"><span>Clear history</span></div></div>';
      U.$$('.sr-chip', res).forEach(function (c) {
        onOk(c, function () {
          if (c.classList.contains('clear')) { Search.clearRecent(); showRecent(); Nav.focus(inp); return; }
          inp.value = r[+c.getAttribute('data-i')];
          run();
          var f = U.$('.fv-card', res); if (f) Nav.focus(f);
        });
      });
    }
    function run() {
      var q = inp.value.trim();
      if (Search.norm(q).length < 2) { sets = {}; showRecent(); return; }
      ['live', 'movie', 'series'].forEach(function (k) { sets[k] = Search.find(k, q, 200); });
      var tot = 0;
      ['live', 'movie', 'series'].forEach(function (k) { tot += sets[k].total; });
      U.$$('.sr-tab', el).forEach(function (b) {
        var t = b.getAttribute('data-t'), n = t === 'all' ? tot : sets[t].total;
        U.$('.sr-tn', b).textContent = fmtNum(n);
        b.classList.toggle('none', !n);
      });
      render();
    }
    function render() {
      if (!sets.live) return;
      var q = inp.value.trim(), html = '';
      if (tab === 'all') {
        [['live', 'Live Channels'], ['movie', 'Movies'], ['series', 'Series']].forEach(function (t) {
          var hits = sets[t[0]];
          if (!hits.length) return;
          html += '<div class="fv-sec"><div class="fv-title">' + t[1] + '<span>' + fmtNum(hits.total) + '</span></div><div class="fv-row hscroll" data-group="s' + t[0] + '">' +
            hits.slice(0, 30).map(function (x, i) { return card(t[0], x, i); }).join('') +
            (hits.total > 30 ? '<div class="fv-card f more ' + t[0] + '" data-more="' + t[0] + '"><div class="more-box"><b>' + fmtNum(hits.total) + '</b><span>See all</span></div></div>' : '') +
            '</div></div>';
        });
      } else if (sets[tab].length) {
        html = '<div class="sr-grid ' + tab + '" data-group="grid">' + sets[tab].map(function (x, i) { return card(tab, x, i); }).join('') + '</div>' +
          (sets[tab].total > sets[tab].length ? '<div class="empty">Showing the best ' + sets[tab].length + ' - type more letters to narrow down</div>' : '');
      }
      res.innerHTML = html || '<div class="empty big">' + U.icon('search') + 'No results for "' + esc(q) + '"<small>Try fewer letters or another spelling</small></div>';
      res.scrollTop = 0;
      U.$$('.fv-card', res).forEach(function (n) {
        onOk(n, function () {
          var more = n.getAttribute('data-more');
          if (more) { setTab(more); var f = U.$('.fv-card', res); if (f) Nav.focus(f); return; }
          var k = n.getAttribute('data-k'), i = +n.getAttribute('data-i');
          Search.remember(inp.value);
          if (k === 'live') Router.push(PlayerScreen, { kind: 'live', list: sets.live, index: i, listName: 'Search: ' + inp.value.trim() });
          else if (k === 'movie') Router.push(movieDetail, { item: sets.movie[i] });
          else Router.push(seriesDetail, { item: sets.series[i] });
        });
      });
      U.lazyImages(res);
    }
    U.$$('.sr-tab', el).forEach(function (b) { onOk(b, function () { setTab(b.getAttribute('data-t')); }); });
    inp.addEventListener('input', U.debounce(run, 300));
    inp.__kbdDone = function () { Search.remember(inp.value); };
    setTab('all');
    run();
    return {
      el: el,
      initialFocus: function () { return inp; },
      onShow: function (back) { if (!back) setTimeout(function () { if (Nav.current() === inp && Router.top() && Router.top().el === el) Kbd.open(inp); }, 150); },
      onKey: function (a) {
        var cur = Nav.current();
        if (cur === inp && a === 'down') {
          var t = U.$('.sr-tab.selected', el); if (sets.live && t) { Nav.focus(t); return true; }
          var c = U.$('.sr-chip', res); if (c) { Nav.focus(c); return true; }
        }
        if (cur && cur.classList.contains('sr-tab') && a === 'down') { var f = U.$('.f', res); if (f) Nav.focus(f); return true; }
        if (a === 'green') { Nav.focus(inp); Kbd.open(inp); return true; }
        if (a === 'yellow') { inp.value = ''; run(); Nav.focus(inp); return true; }
        return false;
      }
    };
  }

  return { setup: setup, playlists: playlists, switchPlaylist: switchPlaylist, home: home, browse: browse, guide: guide, favorites: favorites, account: account, settings: settings, search: search };
})();
