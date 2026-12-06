/* Dina Smarter IPTV - smart search (Arabic + English)
 * - Arabic normalisation: أ إ آ ٱ -> ا, ة -> ه, ى/ئ -> ي, ؤ -> و, no tashkeel / tatweel, Arabic digits -> 0-9
 * - English: case and accents ignored, "spider-man" == "spider man" == "spiderman"
 * - words in any order, typo tolerance, best matches first */
var Search = (function () {
  'use strict';

  var AR_MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ڤ': 'ف', 'گ': 'ك', 'ک': 'ك', 'ی': 'ي' };
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  var hasNFD = !!String.prototype.normalize;

  function norm(s) {
    s = String(s || '').toLowerCase();
    if (hasNFD) { try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { } }
    s = s.replace(/[ً-ٰٟۖ-ۭـ]/g, '')             // tashkeel + tatweel
      .replace(/[أإآٱةىئؤڤگکی]/g, function (c) { return AR_MAP[c]; })
      .replace(/[٠-٩]/g, function (c) { return String(AR_DIGITS.indexOf(c)); })
      .replace(/[^a-z0-9ء-ي]+/g, ' ')                                  // keep latin, digits, arabic letters
      .trim();
    return s;
  }

  /* index per type, rebuilt when the playlist changes */
  var idx = {};
  function index(type) {
    var c = Api.getContent();
    if (!c) return null;
    var key = type + ':' + c.updated + ':' + c[type].items.length;
    if (idx[type] && idx[type].key === key) return idx[type];
    var items = c[type].items, names = new Array(items.length), packed = new Array(items.length);
    for (var i = 0; i < items.length; i++) {
      var n = norm(items[i].name);
      names[i] = ' ' + n + ' ';
      packed[i] = n.replace(/ /g, '');
    }
    idx[type] = { key: key, items: items, names: names, packed: packed };
    return idx[type];
  }

  /* edit distance with early exit (transpositions count as 1) */
  function within(a, b, max) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return false;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= lb; j++) prev[j] = j;
    for (i = 1; i <= la; i++) {
      cur = [i];
      var rowMin = i;
      for (j = 1; j <= lb; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return false;
      prev2 = prev; prev = cur;
    }
    return prev[lb] <= max;
  }

  /* fuzzy: every query word matches some title word (prefix or 1-2 typos) */
  function fuzzyWords(name, words) {
    var tw = name.trim().split(' ');
    for (var q = 0; q < words.length; q++) {
      var w = words[q], ok = false, max = w.length >= 9 ? 2 : 1;
      if (w.length < 3 || /^\d+$/.test(w)) { if (name.indexOf(' ' + w) < 0) return false; continue; }
      for (var t = 0; t < tw.length && !ok; t++) {
        var x = tw[t];
        if (x.indexOf(w) === 0) ok = true;
        else if (x.charAt(0) === w.charAt(0) || x.charAt(1) === w.charAt(1)) {
          if (within(w, x.length > w.length + max ? x.substr(0, w.length + 1) : x, max)) ok = true;
        }
      }
      if (!ok) return false;
    }
    return true;
  }

  /* -> [{item, score}] best first */
  function find(type, query, limit) {
    var ix = index(type);
    var q = norm(query);
    if (!ix || !q) return [];
    limit = limit || 200;
    var words = q.split(' '), qp = q.replace(/ /g, ''), phrase = ' ' + q;
    var res = [], names = ix.names, packed = ix.packed, n = names.length, i, j, s, name;
    for (i = 0; i < n; i++) {
      name = names[i];
      s = 0;
      if (name === ' ' + q + ' ') s = 1000;
      else if (name.indexOf(phrase) === 1) s = 900;                       // starts with the query
      else if (name.indexOf(phrase) > 0) s = 750;                         // a word starts with the query
      else if (name.indexOf(q) >= 0) s = 600;                             // contains
      else {
        var all = true, wordStarts = 0;
        for (j = 0; j < words.length; j++) {
          var p = name.indexOf(words[j]);
          if (p < 0) { all = false; break; }
          if (name.charAt(p - 1) === ' ') wordStarts++;
        }
        if (all) s = 450 + wordStarts * 20;                               // all words, any order
        else if (qp.length >= 4 && packed[i].indexOf(qp) >= 0) s = 400;   // spiderman / spider man
      }
      if (s) res.push({ i: i, s: s - Math.min(80, name.length / 4) });
    }
    // typo tolerance when there are few direct hits
    if (res.length < 25 && qp.length >= 4) {
      var seen = {};
      res.forEach(function (r) { seen[r.i] = 1; });
      for (i = 0; i < n && res.length < 400; i++) {
        if (seen[i]) continue;
        if (fuzzyWords(names[i], words)) res.push({ i: i, s: 200 - Math.min(80, names[i].length / 4) });
      }
    }
    res.sort(function (a, b) { return b.s - a.s; });
    var out = [], hidden = 0, it;
    for (i = 0; i < res.length; i++) {
      it = ix.items[res[i].i];
      if (window.Prefs && Prefs.blocked(type, it.cat)) { hidden++; continue; }
      if (out.length < limit) out.push(it);
    }
    out.total = res.length - hidden;
    return out;
  }

  /* recent searches */
  function recent() { return Store.get('searches', []); }
  function remember(q) {
    q = String(q || '').trim();
    if (q.length < 2) return;
    var r = recent().filter(function (x) { return norm(x) !== norm(q); });
    r.unshift(q);
    Store.set('searches', r.slice(0, 10));
  }
  function clearRecent() { Store.set('searches', []); }

  return { norm: norm, find: find, index: index, recent: recent, remember: remember, clearRecent: clearRecent };
})();
