/* Dina Smarter IPTV - small helpers */
var U = (function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

  function h(html) {
    var d = document.createElement('div');
    d.innerHTML = html.trim();
    return d.firstChild;
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtDur(ms) {
    var s = Math.max(0, Math.floor((ms || 0) / 1000));
    var hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return (hh ? hh + ':' + pad(mm) : mm) + ':' + pad(ss);
  }

  function fmtClock(d, h24) {
    d = d || new Date();
    var hh = d.getHours(), mm = d.getMinutes();
    if (h24) return pad(hh) + ':' + pad(mm);
    var ap = window.I18n && I18n.rtl ? (hh >= 12 ? 'م' : 'ص') : hh >= 12 ? 'pm' : 'am';
    hh = hh % 12; if (hh === 0) hh = 12;
    return pad(hh) + ':' + pad(mm) + ' ' + ap;
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  if (window.I18n && I18n.rtl) {
    MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  }
  function fmtDate(d) { d = d || new Date(); if (window.I18n && I18n.rtl) return pad(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); return MONTHS[d.getMonth()] + ' ' + pad(d.getDate()) + ', ' + d.getFullYear(); }
  function fmtShortDate(ts) { var d = new Date(ts); return pad(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function fmtDay(d) { return DAYS[d.getDay()] + ' ' + pad(d.getDate()) + ' ' + MONTHS[d.getMonth()]; }

  function debounce(fn, ms) {
    var t;
    return function () {
      var a = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, a); }, ms);
    };
  }

  var toastTimer;
  function toast(msg, ms) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2600);
  }

  function loader(show, text) {
    var l = $('#loader');
    if (text) $('.loader-text', l).textContent = text;
    l.classList.toggle('show', !!show);
  }

  /* HTTP via XHR (reliable timeouts on Tizen) */
  function b64(s) {
    if (!s) return '';
    try { return decodeURIComponent(escape(atob(s))); } catch (e) { try { return atob(s); } catch (e2) { return String(s); } }
  }

  function http(url, timeoutMs, onProgress) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.timeout = timeoutMs || 60000;
      if (onProgress) x.onprogress = function (e) { onProgress(e.loaded || 0); };
      x.onload = function () {
        if (x.status >= 200 && x.status < 300 || (x.status === 0 && x.responseText)) resolve(x.responseText);
        else reject(new Error('HTTP ' + x.status));
      };
      x.onerror = function () { reject(new Error('Network error (check the link and your internet)')); };
      x.ontimeout = function () { reject(new Error('Request timed out')); };
      x.send();
    });
  }

  var ICONS = {
    lock: '<svg viewBox="0 0 64 64"><rect x="12" y="28" width="40" height="28" rx="7" fill="currentColor"/><path d="M21 28v-7a11 11 0 0 1 22 0v7" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>',
    grid: '<svg viewBox="0 0 64 64"><rect x="8" y="8" width="20" height="20" rx="5" fill="currentColor"/><rect x="36" y="8" width="20" height="20" rx="5" fill="currentColor"/><rect x="8" y="36" width="20" height="20" rx="5" fill="currentColor"/><rect x="36" y="36" width="20" height="20" rx="5" fill="currentColor"/></svg>',
    sortAsc: '<svg viewBox="0 0 64 64"><path d="M18 52V12M8 22l10-10 10 10" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 16h10M36 32h16M36 48h22" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
    sortDesc: '<svg viewBox="0 0 64 64"><path d="M18 12v40M8 42l10 10 10-10" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 16h22M36 32h16M36 48h10" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
    tv: '<svg viewBox="0 0 64 64"><path d="M22 6l10 10 10-10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22" cy="6" r="3" fill="currentColor"/><circle cx="42" cy="6" r="3" fill="currentColor"/><rect x="6" y="18" width="52" height="38" rx="9" fill="none" stroke="currentColor" stroke-width="5"/></svg>',
    play: '<svg viewBox="0 0 64 64"><path d="M22 14l30 18-30 18z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 64 64"><rect x="16" y="14" width="11" height="36" rx="2" fill="currentColor"/><rect x="37" y="14" width="11" height="36" rx="2" fill="currentColor"/></svg>',
    playCircle: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" stroke-width="5"/><path d="M26 19l19 13-19 13z" fill="currentColor"/></svg>',
    clapper: '<svg viewBox="0 0 64 64"><rect x="8" y="26" width="48" height="30" rx="3" fill="none" stroke="currentColor" stroke-width="5"/><path d="M8 26l-2-12 46-8 2 12z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M18 12l6 10M30 10l6 10M42 8l6 10" stroke="currentColor" stroke-width="4"/><path d="M8 36h48" stroke="currentColor" stroke-width="4"/></svg>',
    guide: '<svg viewBox="0 0 64 64"><path d="M6 14c8-4 18-4 26 2 8-6 18-6 26-2v38c-8-4-18-4-26 2-8-6-18-6-26-2z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M32 16v38" stroke="currentColor" stroke-width="4"/><path d="M15 26h9M15 34h9M41 26h9M41 34h9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" stroke-width="5"/><rect x="29" y="28" width="6" height="20" rx="2" fill="currentColor"/><circle cx="32" cy="19" r="4" fill="currentColor"/></svg>',
    star: '<svg viewBox="0 0 64 64"><path d="M32 6l7.6 16.4 17.9 2.1-13.2 12.2 3.5 17.7L32 45.5l-15.8 8.9 3.5-17.7L6.5 24.5l17.9-2.1z" fill="currentColor"/></svg>',
    starO: '<svg viewBox="0 0 64 64"><path d="M32 6l7.6 16.4 17.9 2.1-13.2 12.2 3.5 17.7L32 45.5l-15.8 8.9 3.5-17.7L6.5 24.5l17.9-2.1z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>',
    search: '<svg viewBox="0 0 64 64"><circle cx="27" cy="27" r="17" fill="none" stroke="currentColor" stroke-width="6"/><path d="M40 40l16 16" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>',
    refresh: '<svg viewBox="0 0 64 64"><path d="M52 26A21 21 0 0 0 13 22M12 38a21 21 0 0 0 39 4" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M53 12v15H38M11 52V37h15" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    youtube: '<svg viewBox="0 0 64 64"><rect x="4" y="13" width="56" height="38" rx="12" fill="#ff0033"/><path d="M27 23v18l15-9z" fill="#fff"/></svg>',
    plus: '<svg viewBox="0 0 64 64"><path d="M32 12v40M12 32h40" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>',
    swap: '<svg viewBox="0 0 64 64"><path d="M10 22h40l-10-10M54 42H14l10 10" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    edit: '<svg viewBox="0 0 64 64"><path d="M12 52l4-14 28-28 10 10-28 28z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M38 16l10 10" stroke="currentColor" stroke-width="5"/></svg>',
    gear: '<svg viewBox="0 0 64 64"><path d="M27 4h10l2 8 6 3 7-4 7 7-4 7 3 6 8 2v10l-8 2-3 6 4 7-7 7-7-4-6 3-2 8H27l-2-8-6-3-7 4-7-7 4-7-3-6-8-2V27l8-2 3-6-4-7 7-7 7 4 6-3z" fill="currentColor"/><circle cx="32" cy="32" r="10" fill="#0b1030"/></svg>',
    back: '<svg viewBox="0 0 64 64"><path d="M40 10L18 32l22 22" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    rew: '<svg viewBox="0 0 64 64"><path d="M30 14L6 32l24 18zM58 14L34 32l24 18z" fill="currentColor"/></svg>',
    ff: '<svg viewBox="0 0 64 64"><path d="M34 14l24 18-24 18zM6 14l24 18-24 18z" fill="currentColor"/></svg>',
    prev: '<svg viewBox="0 0 64 64"><rect x="10" y="14" width="7" height="36" fill="currentColor"/><path d="M54 14L22 32l32 18z" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 64 64"><rect x="47" y="14" width="7" height="36" fill="currentColor"/><path d="M10 14l32 18-32 18z" fill="currentColor"/></svg>',
    audio: '<svg viewBox="0 0 64 64"><path d="M8 24h12l16-12v40L20 40H8z" fill="currentColor"/><path d="M44 22a14 14 0 0 1 0 20M50 14a24 24 0 0 1 0 36" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
    cc: '<svg viewBox="0 0 64 64"><rect x="5" y="12" width="54" height="40" rx="8" fill="none" stroke="currentColor" stroke-width="5"/><path d="M28 26a7 7 0 1 0 0 12M46 26a7 7 0 1 0 0 12" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
    aspect: '<svg viewBox="0 0 64 64"><rect x="5" y="12" width="54" height="40" rx="5" fill="none" stroke="currentColor" stroke-width="5"/><path d="M14 30v-9h10M50 34v9H40" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
    speed: '<svg viewBox="0 0 64 64"><path d="M10 46a24 24 0 1 1 44 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M32 42l12-16" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="42" r="5" fill="currentColor"/></svg>',
    moon: '<svg viewBox="0 0 64 64"><path d="M44 46A22 22 0 0 1 26 8a24 24 0 1 0 30 30 22 22 0 0 1-12 8z" fill="currentColor"/></svg>',
    list: '<svg viewBox="0 0 64 64"><path d="M20 16h36M20 32h36M20 48h36" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="9" cy="16" r="4" fill="currentColor"/><circle cx="9" cy="32" r="4" fill="currentColor"/><circle cx="9" cy="48" r="4" fill="currentColor"/></svg>',
    clock: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 16v17l11 7" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
    trash: '<svg viewBox="0 0 64 64"><path d="M10 16h44M24 16V9h16v7M15 16l3 40h28l3-40" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 64 64"><path d="M12 33l13 13 27-28" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    restart: '<svg viewBox="0 0 64 64"><path d="M14 32a18 18 0 1 0 6-13" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M14 8v13h13" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function icon(name, cls) { return '<span class="ic ' + (cls || '') + '">' + (ICONS[name] || '') + '</span>'; }

  function logoHTML() {
    return '<div class="brand">' +
      '<div class="brand-icon">' + ICONS.tv + '<span class="brand-m">M</span></div>' +
      '<div class="brand-text"><div class="brand-main">DINA SMARTER</div><div class="brand-sub">IPTV</div></div>' +
      '</div>';
  }

  /* Image with graceful fallback (initials) */
  function imgHTML(src, alt, cls) {
    var initials = esc(String(alt || '?').replace(/[^\w؀-ۿ ]/g, '').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase() || '?');
    if (!src) return '<div class="ph ' + (cls || '') + '"><span>' + initials + '</span></div>';
    return '<div class="ph ' + (cls || '') + '"><span>' + initials + '</span><img data-src="' + esc(src) + '" alt=""></div>';
  }

  var io = null;
  function lazyImages(root) {
    var imgs = $$('img[data-src]', root);
    function load(img) {
      var s = img.getAttribute('data-src');
      img.removeAttribute('data-src');
      img.onload = function () { img.classList.add('ok'); };
      img.onerror = function () { img.remove(); };
      img.decoding = 'async';                      // decode posters off the main thread: scrolling stays smooth
      img.src = s;
    }
    if (!window.IntersectionObserver) { imgs.forEach(load); return; }
    if (!io) io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } });
    }, { rootMargin: '700px' });
    imgs.forEach(function (i) { io.observe(i); });
  }

  return {
    $: $, $$: $$, esc: esc, h: h, pad: pad, fmtDur: fmtDur, fmtClock: fmtClock, fmtDate: fmtDate,
    fmtShortDate: fmtShortDate, fmtDay: fmtDay, debounce: debounce, toast: toast, loader: loader, http: http, b64: b64,
    icon: icon, ICONS: ICONS, logoHTML: logoHTML, imgHTML: imgHTML, lazyImages: lazyImages
  };
})();
