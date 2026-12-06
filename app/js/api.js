/* Dina Smarter IPTV - M3U playlist + XMLTV EPG loading, content cache */
var Api = (function () {
  'use strict';

  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function normUrl(u) {
    u = String(u || '').trim();
    if (u && !/^[a-z]+:\/\//i.test(u) && !/^(demo\/|\.\/|\/)/.test(u)) u = 'http://' + u;
    return u;
  }

  /* ---------- M3U parser ---------- */
  var ATTR_RE = /([\w-]+)="([^"]*)"/g;
  function parseAttrs(s) {
    var a = {}, m;
    ATTR_RE.lastIndex = 0;
    while ((m = ATTR_RE.exec(s))) a[m[1].toLowerCase()] = m[2];
    return a;
  }
  function extinfName(line) {
    var q = false;
    for (var i = 8; i < line.length; i++) {
      var c = line.charAt(i);
      if (c === '"') q = !q;
      else if (c === ',' && !q) return line.substring(i + 1).trim();
    }
    return '';
  }

  var VOD_EXT = /\.(mp4|mkv|avi|mov|wmv|m4v|flv|webm|mpg|mpeg)(\?|$)/i;
  var SE_RE = /^(.*?)[\s._\-|:]*\bS(\d{1,2})[\s._-]*E(\d{1,3})\b(.*)$/i;

  function parseM3U(text) {
    var lines = text.split(/\r?\n/);
    var header = {}, cur = null, entries = [];
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (!l) continue;
      if (l.indexOf('#EXTM3U') === 0) { header = parseAttrs(l); continue; }
      if (l.indexOf('#EXTINF') === 0) { cur = { a: parseAttrs(l), name: extinfName(l) }; continue; }
      if (l.indexOf('#EXTGRP:') === 0) { if (cur) cur.grp = l.substring(8).trim(); continue; }
      if (l.charAt(0) === '#') continue;
      if (!cur) cur = { a: {}, name: l.split('/').pop() };
      cur.url = l;
      entries.push(cur);
      cur = null;
    }
    if (!entries.length) throw new Error('No channels found. Is this a valid M3U link?');

    var out = {
      live: { cats: [], items: [] }, movie: { cats: [], items: [] }, series: { cats: [], items: [] },
      epgUrl: header['url-tvg'] || header['x-tvg-url'] || ''
    };
    var catSeen = { live: {}, movie: {}, series: {} };
    var seriesMap = {};
    var liveNum = 0;

    function addCat(type, name) {
      if (!catSeen[type][name]) { catSeen[type][name] = 1; out[type].cats.push({ id: name, name: name }); }
    }

    entries.forEach(function (e) {
      var a = e.a, url = e.url;
      var name = e.name || a['tvg-name'] || 'Unknown';
      var group = (a['group-title'] || e.grp || 'Uncategorized').trim() || 'Uncategorized';
      var logo = a['tvg-logo'] || a['logo'] || '';
      var low = url.toLowerCase();
      var se = name.match(SE_RE);
      var type;
      var tt = (a['tvg-type'] || '').toLowerCase();
      if (tt === 'movie' || tt === 'movies' || tt === 'vod') type = se ? 'series' : 'movie';
      else if (tt === 'series') type = 'series';
      else if (low.indexOf('/series/') >= 0) type = 'series';
      else if (low.indexOf('/movie/') >= 0) type = 'movie';
      else if (VOD_EXT.test(low) && !a['tvg-chno'] && !a['tvg-id']) type = se ? 'series' : 'movie';
      else type = 'live';
      if (type === 'series' && !se) type = 'movie';

      if (type === 'live') {
        liveNum++;
        addCat('live', group);
        out.live.items.push({
          id: hash(url + '|' + name), name: name, logo: logo, cat: group, url: url,
          epgId: a['tvg-id'] || '', epgName: a['tvg-name'] || name,
          num: parseInt(a['tvg-chno'], 10) || liveNum
        });
      } else if (type === 'movie') {
        addCat('movie', group);
        var y = name.match(/\((19|20)\d{2}\)/);
        out.movie.items.push({ id: hash(url), name: name, logo: logo, cat: group, url: url, year: y ? y[0].replace(/[()]/g, '') : '' });
      } else {
        addCat('series', group);
        var show = se[1].replace(/[\s._\-|:]+$/, '').trim() || name;
        var key = group + '|' + show.toLowerCase();
        var s = seriesMap[key];
        if (!s) {
          s = seriesMap[key] = { id: hash(key), name: show, logo: logo, cat: group, episodes: [] };
          out.series.items.push(s);
        }
        if (!s.logo && logo) s.logo = logo;
        s.episodes.push({
          id: hash(url), season: parseInt(se[2], 10), episode: parseInt(se[3], 10),
          title: (se[4] || '').replace(/^[\s._\-|:]+/, '').trim(), url: url, logo: logo
        });
      }
    });
    out.series.items.forEach(function (s) {
      s.episodes.sort(function (x, y) { return x.season - y.season || x.episode - y.episode; });
    });
    return out;
  }

  /* ---------- content cache (one M3U = live + movies + series) ---------- */
  var content = null;

  function plKey(pl) { return pl.type === 'xtream' ? 'x|' + xServer(pl) + '|' + pl.user : 'm|' + pl.url; }

  /* progress(text) is optional: shows what is downloading */
  function loadContent(force, progress) {
    if (content && !force) return Promise.resolve(content);
    var pl = Store.playlist();
    if (!pl) return Promise.reject(new Error('No playlist'));
    var p = force ? Promise.resolve(null) : Store.cacheGet('content:' + pl.id).then(function (c) {
      if (c) return c;
      return Store.cacheGet('content').then(function (old) {   // cache saved by version 1.0 (single playlist)
        if (old && old.plKey === plKey(pl)) Store.cacheSet('content:' + pl.id, old).then(function () { Store.cacheDel('content'); });
        return old;
      });
    });
    return p.then(function (c) {
      if (c && c.plKey === plKey(pl)) { content = c; saveCounts(pl, c); upgradeSeries(pl, c); upgradeAdded(pl, c); return c; }
      return downloadPlaylist(pl, progress);
    });
  }

  function downloadPlaylist(pl, progress) {
    var job = pl.type === 'xtream' ? xLoadAll(pl, progress) : U.http(normUrl(pl.url), 180000).then(parseM3U);
    return job.then(function (c) {
      c.plKey = plKey(pl);
      c.updated = Date.now();
      content = c;
      saveCounts(pl, c);
      return Store.cacheSet('content:' + pl.id, c).then(function () { return c; });
    });
  }

  function saveCounts(pl, c) {
    var a = c.account || {};
    Store.updatePlaylist(pl.id, { counts: { live: c.live.items.length, movie: c.movie.items.length, series: c.series.items.length, updated: c.updated, exp: a.exp_date || null } });
  }
  function getContent() { return content; }

  /* ---------- episode counts per series (saved on the TV, refreshed only when the series changes) ---------- */
  var epc = null, epcKey = null;
  function epcMap() {
    var k = 'epc.' + ((Store.playlist() || {}).id || '');
    if (epcKey !== k) { epcKey = k; epc = Store.get(k, {}); }
    return epc;
  }
  var epcSave = U.debounce(function () {
    var m = epcMap(), ks = Object.keys(m);
    if (ks.length > 4000) ks.sort(function (a, b) { return m[a].t - m[b].t; }).slice(0, ks.length - 4000).forEach(function (k) { delete m[k]; });
    Store.set(epcKey, m);
  }, 1500);
  function noteEpisodes(it, eps) {
    var m = epcMap(), old = m[it.id], seasons = {};
    eps.forEach(function (e) { seasons[e.season] = 1; });
    m[it.id] = { n: eps.length, s: Object.keys(seasons).length, last: eps.length ? eps[eps.length - 1] && ('S' + U.pad(eps[eps.length - 1].season) + 'E' + U.pad(eps[eps.length - 1].episode)) : '',
      lm: it.lm || 0, t: Date.now(), seen: old ? old.seen : null };
    epcSave();
  }
  /* -> {n, s, last, seen, fresh} or null */
  function epCount(it) {
    if (it.episodes) return { n: it.episodes.length, s: 1, fresh: true, seen: null };
    var c = epcMap()[it.id];
    if (!c) return null;
    c.fresh = it.lm ? c.lm === it.lm : Date.now() - c.t < 12 * 3600000;
    return c;
  }
  /* remember how many episodes the user has seen listed, for the "+N new" badge */
  function markSeen(it) {
    var c = epcMap()[it.id];
    if (c && c.seen !== c.n) { c.seen = c.n; epcSave(); }
  }
  /* small queue: at most 3 requests at once, newest request first (follows scrolling) */
  var epq = [], epRunning = 0;
  function queueEpisodes(it, done, stillWanted) {
    epq.unshift({ it: it, done: done, want: stillWanted });
    if (epq.length > 60) epq.length = 60;
    pumpEp();
  }
  function pumpEp() {
    while (epRunning < 3 && epq.length) {
      var j = epq.shift();
      if (j.want && !j.want()) continue;
      epRunning++;
      (function (j) {
        seriesInfo(j.it).then(function () { j.done(epCount(j.it)); }, function () { })
          .then(function () { epRunning--; pumpEp(); });
      })(j);
    }
  }
  /* caches saved before this version have no last_modified: fetch the series list once in the background */
  function upgradeSeries(pl, c) {
    if (pl.type !== 'xtream' || !c.series.items.length || 'lm' in c.series.items[0] || upgradeSeries.busy) return;
    upgradeSeries.busy = true;
    xJson(pl, 'get_series').then(function (list) {
      var lm = {};
      (list || []).forEach(function (s) { lm[String(s.series_id)] = +s.last_modified || 0; });
      c.series.items.forEach(function (it) { it.lm = lm[it.id] || 0; });
      return Store.cacheSet('content:' + pl.id, c);
    }).catch(function () { }).then(function () { upgradeSeries.busy = false; });
  }
  /* older saved playlists have no "date added" for movies / channels: fill it in quietly (used by Sort > Latest) */
  function upgradeAdded(pl, c) {
    if (pl.type !== 'xtream' || upgradeAdded.busy) return;
    var need = ['movie', 'live'].filter(function (t) { return c[t].items.length && !('ad' in c[t].items[0]); });
    if (!need.length) return;
    upgradeAdded.busy = true;
    var act = { movie: 'get_vod_streams', live: 'get_live_streams' };
    need.reduce(function (p, t) {
      return p.then(function () {
        return xJson(pl, act[t]).then(function (list) {
          var ad = {};
          (list || []).forEach(function (s) { ad[String(s.stream_id)] = +s.added || 0; });
          list = null;
          c[t].items.forEach(function (it) { it.ad = ad[it.id] || 0; });
        });
      });
    }, Promise.resolve()).then(function () { return Store.cacheSet('content:' + pl.id, c); })
      .catch(function () { }).then(function () { upgradeAdded.busy = false; });
  }
  function resetMemory() { content = null; epg = null; shortEpg = {}; }

  /* ---------- Xtream Codes API ---------- */
  function xServer(pl) {
    var s = normUrl(pl.server).replace(/\/+$/, '');
    return s.replace(/\/(player_api|get|xmltv)\.php.*$/i, '');
  }
  function xApi(pl, action, extra) {
    return xServer(pl) + '/player_api.php?username=' + encodeURIComponent(pl.user) + '&password=' + encodeURIComponent(pl.pass) +
      (action ? '&action=' + action : '') + (extra || '');
  }
  function xJson(pl, action, extra, progress, label) {
    return U.http(xApi(pl, action, extra), 300000, progress && function (bytes) {
      progress(label + ' ' + (bytes / 1048576).toFixed(1) + ' MB');
    }).then(function (t) {
      try { return JSON.parse(t); } catch (e) { throw new Error('Server sent an invalid reply'); }
    });
  }
  function cats(list) {
    return (list || []).map(function (c) { return { id: String(c.category_id), name: c.category_name }; });
  }

  function xLoadAll(pl, progress) {
    var out = { live: { cats: [], items: [] }, movie: { cats: [], items: [] }, series: { cats: [], items: [] }, epgUrl: '' };
    var say = progress || function () { };
    say('Signing in…');
    return xJson(pl, '').then(function (acc) {
      if (!acc || !acc.user_info || String(acc.user_info.auth) !== '1') throw new Error('Wrong username or password');
      out.account = acc.user_info;
      return Promise.all([xJson(pl, 'get_live_categories'), xJson(pl, 'get_vod_categories'), xJson(pl, 'get_series_categories')]);
    }).then(function (r) {
      out.live.cats = cats(r[0]); out.movie.cats = cats(r[1]); out.series.cats = cats(r[2]);
      return xJson(pl, 'get_live_streams', '', say, 'Downloading channels…');
    }).then(function (list) {
      out.live.items = (list || []).map(function (s, i) {
        return { id: String(s.stream_id), name: s.name || '', logo: s.stream_icon || '', cat: String(s.category_id),
          num: +s.num || i + 1, epgId: s.epg_channel_id || '', epgName: s.name, ad: +s.added || 0 };
      });
      return xJson(pl, 'get_vod_streams', '', say, 'Downloading movies…');
    }).then(function (list) {
      out.movie.items = (list || []).map(function (s) {
        var y = String(s.name || '').match(/\((19|20)\d{2}\)/);
        return { id: String(s.stream_id), name: s.name || '', logo: s.stream_icon || '', cat: String(s.category_id),
          ext: s.container_extension || 'mp4', rating: s.rating_5based ? +s.rating_5based : 0, year: y ? y[0].replace(/[()]/g, '') : '', ad: +s.added || 0 };
      });
      list = null;
      return xJson(pl, 'get_series', '', say, 'Downloading series…');
    }).then(function (list) {
      out.series.items = (list || []).map(function (s) {
        return { id: String(s.series_id), name: s.name || '', logo: s.cover || '', cat: String(s.category_id),
          rating: s.rating_5based ? +s.rating_5based : 0, year: s.releaseDate ? String(s.releaseDate).substr(0, 4) : '', lm: +s.last_modified || 0 };
      });
      say('Saving on the TV…');
      return out;
    });
  }

  /* URL to play an item */
  function streamUrl(kind, it) {
    if (it.url) return it.url;
    var pl = Store.playlist();
    var base = xServer(pl), up = encodeURIComponent(pl.user) + '/' + encodeURIComponent(pl.pass) + '/';
    if (kind === 'live') return base + '/live/' + up + it.id + '.' + (pl.liveExt || 'ts');
    if (kind === 'movie') return base + '/movie/' + up + it.id + '.' + (it.ext || 'mp4');
    return base + '/series/' + up + it.id + '.' + (it.ext || 'mp4');
  }

  function isXtream() { var pl = Store.playlist(); return !!(pl && pl.type === 'xtream'); }

  var infoCache = {};
  /* Episodes of a series -> Promise({episodes, info}) */
  function seriesInfo(it) {
    if (it.episodes) return Promise.resolve({ episodes: it.episodes, info: {} });
    var cached = infoCache['s' + it.id];
    if (cached && (!it.lm || cached.lm === it.lm)) return Promise.resolve(cached);
    return xJson(Store.playlist(), 'get_series_info', '&series_id=' + it.id).then(function (d) {
      var eps = [];
      var map = (d && d.episodes) || {};
      Object.keys(map).forEach(function (season) {
        (map[season] || []).forEach(function (e) {
          var inf = e.info || {};
          var title = String(e.title || '').replace(/^.*?S\d+\s*E\d+\s*[-:]?\s*/i, '').trim();
          if (title === it.name || /^(episode|ep|e|الحلقة)\s*\d+$/i.test(title)) title = '';
          eps.push({ id: String(e.id), season: +(e.season || season), episode: +e.episode_num || eps.length + 1, title: title,
            ext: e.container_extension || 'mp4', logo: inf.movie_image || '', plot: inf.plot || '', duration: inf.duration || '' });
        });
      });
      eps.sort(function (a, b) { return a.season - b.season || a.episode - b.episode; });
      var info = (d && d.info) || {};
      var res = { lm: it.lm || 0, episodes: eps, info: { plot: info.plot || '', genre: info.genre || '', cast: info.cast || '', rating: info.rating || '', year: info.releaseDate || info.release_date || '',
        backdrop: info.backdrop_path && info.backdrop_path[0] || '' } };
      infoCache['s' + it.id] = res;
      noteEpisodes(it, eps);
      return res;
    });
  }
  function movieInfo(it) {
    if (!isXtream()) return Promise.resolve({});
    if (infoCache['m' + it.id]) return Promise.resolve(infoCache['m' + it.id]);
    return xJson(Store.playlist(), 'get_vod_info', '&vod_id=' + it.id).then(function (d) {
      var i = (d && d.info) || {};
      var res = { plot: i.plot || i.description || '', genre: i.genre || '', cast: i.cast || i.actors || '', director: i.director || '',
        year: i.releasedate || i.release_date || '', duration: i.duration || '', rating: i.rating || '',
        backdrop: i.backdrop_path && i.backdrop_path[0] || '' };
      infoCache['m' + it.id] = res;
      return res;
    }).catch(function () { return {}; });
  }

  /* Short EPG from the Xtream server (per channel, cached 15 min) */
  var shortEpg = {};
  function fetchEpg(it) {
    if (!it || !isXtream() || xmltvPrograms(it).length) return Promise.resolve(false);
    var c = shortEpg[it.id];
    if (c && Date.now() - c.t < 900000) return Promise.resolve(false);
    shortEpg[it.id] = { t: Date.now(), list: c ? c.list : [] };
    return xJson(Store.playlist(), 'get_short_epg', '&stream_id=' + it.id + '&limit=8').then(function (d) {
      var list = ((d && d.epg_listings) || []).map(function (p) {
        return { start: +p.start_timestamp * 1000, end: +p.stop_timestamp * 1000, title: U.b64(p.title), desc: U.b64(p.description) };
      }).filter(function (p) { return p.start && p.end; });
      list.sort(function (a, b) { return a.start - b.start; });
      shortEpg[it.id] = { t: Date.now(), list: list };
      return list.length > 0;
    }).catch(function () { return false; });
  }
  function account() { return content && content.account || null; }
  var catNames = {};
  function catName(type, id) {
    if (!content) return id || '';
    var key = type + ':' + content.updated;
    if (!catNames[key]) { var m = {}; content[type].cats.forEach(function (c) { m[c.id] = c.name; }); catNames[key] = m; }
    return catNames[key][id] || id || '';
  }

  /* ---------- XMLTV EPG ---------- */
  var epg = null; // {map:{key:[[start,end,title,desc]]}, names:{displayname:id}, updated}

  function epgUrl() {
    var pl = Store.playlist();
    return (pl && pl.epg) || (content && content.epgUrl) || '';
  }

  function xmltvTime(s) {
    var m = String(s).match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/);
    if (!m) return 0;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    if (m[7]) {
      var sign = m[7].charAt(0) === '-' ? -1 : 1;
      t -= sign * (parseInt(m[7].substr(1, 2), 10) * 60 + parseInt(m[7].substr(3, 2), 10)) * 60000;
    }
    return t;
  }
  function decodeXml(s) {
    return String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }).replace(/&amp;/g, '&').trim();
  }

  function parseXmltv(text) {
    var now = Date.now(), from = now - 3 * 3600000, to = now + 48 * 3600000;
    var map = {}, names = {};
    var chRe = /<channel\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/channel>/g, m;
    while ((m = chRe.exec(text))) {
      var dn = m[2].match(/<display-name[^>]*>([\s\S]*?)<\/display-name>/);
      if (dn) names[decodeXml(dn[1]).toLowerCase()] = m[1];
    }
    var pRe = /<programme\s+([^>]*)>([\s\S]*?)<\/programme>/g;
    while ((m = pRe.exec(text))) {
      var a = parseAttrs(m[1]);
      var st = xmltvTime(a.start), en = xmltvTime(a.stop);
      if (!st || en < from || st > to) continue;
      var body = m[2];
      var t = body.match(/<title[^>]*>([\s\S]*?)<\/title>/);
      var d = body.match(/<desc[^>]*>([\s\S]*?)<\/desc>/);
      (map[a.channel] = map[a.channel] || []).push([st, en, t ? decodeXml(t[1]) : '', d ? decodeXml(d[1]).substring(0, 400) : '']);
    }
    Object.keys(map).forEach(function (k) { map[k].sort(function (x, y) { return x[0] - y[0]; }); });
    return { map: map, names: names, updated: Date.now() };
  }

  function fetchBytes(url) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.responseType = 'arraybuffer';
      x.timeout = 240000;
      x.onload = function () { if (x.status >= 200 && x.status < 300 || x.status === 0) resolve(x.response); else reject(new Error('EPG HTTP ' + x.status)); };
      x.onerror = function () { reject(new Error('EPG network error')); };
      x.ontimeout = function () { reject(new Error('EPG timed out')); };
      x.send();
    });
  }
  function bytesToText(buf) {
    var b = new Uint8Array(buf);
    if (b[0] === 0x1f && b[1] === 0x8b) {
      if (!window.DecompressionStream) return Promise.reject(new Error('EPG link is compressed (.gz). Use the uncompressed XML EPG link.'));
      var ds = new Blob([buf]).stream().pipeThrough(new window.DecompressionStream('gzip'));
      return new Response(ds).text();
    }
    return Promise.resolve(new TextDecoder('utf-8').decode(b));
  }

  function loadEpg(force) {
    var url = epgUrl();
    if (!url) return Promise.resolve(null);
    if (epg && !force && Date.now() - epg.updated < 6 * 3600000) return Promise.resolve(epg);
    if (/^demo\//.test(url)) { epg = demoEpg(); epg.url = url; return Promise.resolve(epg); }
    var p = force ? Promise.resolve(null) : Store.cacheGet('epg');
    return p.then(function (c) {
      if (c && c.url === url && Date.now() - c.updated < 12 * 3600000) { epg = c; return c; }
      return fetchBytes(normUrl(url)).then(bytesToText).then(function (txt) {
        var e = parseXmltv(txt);
        e.url = url;
        epg = e;
        return Store.cacheSet('epg', e).then(function () { return e; });
      });
    }).catch(function (err) { console.warn(err); if (force) throw err; return epg; });
  }

  /* demo guide generated around the current time (for the demo playlist only) */
  function demoEpg() {
    var shows = {
      'demo.news': ['Morning Headlines', 'World Report', 'Business Today', 'Weather Watch', 'Evening News', 'Tech Talk'],
      'demo.sports': ['Football Live', 'Match Highlights', 'Tennis Open', 'Sports Center', 'Basketball Night'],
      'demo.multi': ['Audio Test Program', 'Subtitle Test', 'Color Bars'],
      'demo.kids': ['Cartoon Time', 'Big Buck Bunny', 'Animal Friends', 'Kids Quiz'],
      'demo.docs': ['Planet Wild', 'Ocean Deep', 'History Files', 'Space Journey'],
      'demo.cinema': ['Sintel', 'Classic Cinema', 'Movie Night', 'Short Films']
    };
    var map = {}, base = Date.now() - (Date.now() % 1800000) - 3 * 3600000;
    Object.keys(shows).forEach(function (ch, ci) {
      var t = base, i = ci, list = [];
      while (t < base + 51 * 3600000) {
        var len = [30, 60, 90, 45, 60][(i + ci) % 5] * 60000;
        var title = shows[ch][i % shows[ch].length];
        list.push([t, t + len, title, 'Demo description for "' + title + '". Your real guide comes from your EPG link.']);
        t += len; i++;
      }
      map[ch] = list;
    });
    return { map: map, names: {}, updated: Date.now() };
  }

  /* programs for a channel: [{start,end,title,desc}] */
  function programs(item) {
    var x = xmltvPrograms(item);
    if (x.length || !item) return x;
    return shortEpg[item.id] ? shortEpg[item.id].list : [];
  }
  function xmltvPrograms(item) {
    if (!epg || !item) return [];
    var list = epg.map[item.epgId] || null;
    if (!list && item.epgName) {
      var id = epg.names[String(item.epgName).toLowerCase()] || epg.names[String(item.name).toLowerCase()];
      if (id) list = epg.map[id];
    }
    if (!list) return [];
    return list.map(function (p) { return { start: p[0], end: p[1], title: p[2], desc: p[3] }; });
  }
  function nowNext(item) {
    var now = Date.now(), list = programs(item), i;
    for (i = 0; i < list.length; i++) if (list[i].end > now) break;
    var cur = list[i] && list[i].start <= now ? list[i] : null;
    return { now: cur, next: cur ? list[i + 1] : list[i] };
  }
  function hasEpg() { return !!(epg && Object.keys(epg.map).length); }
  function liveEpgAvailable() { return !!epgUrl() || isXtream(); }

  return {
    parseM3U: parseM3U, loadContent: loadContent, getContent: getContent, resetMemory: resetMemory,
    loadEpg: loadEpg, programs: programs, nowNext: nowNext, hasEpg: hasEpg, epgUrl: epgUrl, normUrl: normUrl,
    streamUrl: streamUrl, isXtream: isXtream, seriesInfo: seriesInfo, epCount: epCount, markSeen: markSeen, queueEpisodes: queueEpisodes, movieInfo: movieInfo, fetchEpg: fetchEpg, account: account,
    liveEpgAvailable: liveEpgAvailable, xServer: xServer, catName: catName
  };
})();
