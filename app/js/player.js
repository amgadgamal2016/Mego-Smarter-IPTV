/* Dina Smarter IPTV - video player
 * Engine: Samsung AVPlay on the TV (plays TS, HLS, MP4, MKV, multi audio, subtitles),
 * HTML5 <video> fallback when testing in a desktop browser. */

var LANGS = { eng: 'English', en: 'English', ara: 'Arabic', ar: 'Arabic', fre: 'French', fra: 'French', fr: 'French',
  ger: 'German', deu: 'German', de: 'German', spa: 'Spanish', es: 'Spanish', ita: 'Italian', it: 'Italian',
  tur: 'Turkish', tr: 'Turkish', por: 'Portuguese', pt: 'Portuguese', rus: 'Russian', ru: 'Russian',
  hin: 'Hindi', hi: 'Hindi', urd: 'Urdu', per: 'Persian', fas: 'Persian', dut: 'Dutch', nld: 'Dutch',
  jpn: 'Japanese', kor: 'Korean', chi: 'Chinese', zho: 'Chinese', und: 'Unknown' };
function langName(code) { if (!code) return ''; var c = String(code).toLowerCase(); return LANGS[c] || code.toUpperCase(); }

/* ---------------- AVPlay engine ---------------- */
function AvEngine() {
  var av = webapis.avplay, cb = {}, subTimer = null;
  var MODES = { auto: 'PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO', letterbox: 'PLAYER_DISPLAY_MODE_LETTER_BOX', full: 'PLAYER_DISPLAY_MODE_FULL_SCREEN', zoom: 'PLAYER_DISPLAY_MODE_ZOOM_16_9' };
  var self = this;
  this.name = 'avplay';
  this.speeds = [1, 2, 4, 8, 16];
  this.aspects = ['auto', 'letterbox', 'full', 'zoom'];

  this.open = function (url, start, callbacks, aspect) {
    cb = callbacks;
    self.close();
    try {
      av.open(url);
      av.setListener({
        onbufferingstart: function () { cb.onBuffer(true); },
        onbufferingprogress: function (p) { if (cb.onBufferProgress) cb.onBufferProgress(p); },
        onbufferingcomplete: function () { cb.onBuffer(false); },
        oncurrentplaytime: function () { },
        onstreamcompleted: function () { cb.onEnd(); },
        onerror: function (e) { cb.onError('Playback error: ' + e); },
        onevent: function () { },
        onsubtitlechange: function (dur, text) {
          cb.onSubtitle(text || '');
          clearTimeout(subTimer);
          subTimer = setTimeout(function () { cb.onSubtitle(''); }, Math.max(800, +dur || 3000));
        },
        ondrmevent: function () { }
      });
      av.setDisplayRect(0, 0, 1920, 1080);
      self.setAspect(aspect || 'auto');
      try { if (/\.m3u8|\/hls\//i.test(url)) av.setStreamingProperty('ADAPTIVE_INFO', 'STARTBITRATE=HIGHEST'); } catch (e) { /* optional */ }
      av.prepareAsync(function () {
        var go = function () { try { av.play(); cb.onReady(); } catch (e) { cb.onError(String(e)); } };
        if (start > 0) av.seekTo(start, go, go); else go();
      }, function (err) { cb.onError('Could not open stream (' + err + ')'); });
    } catch (e) { cb.onError('Could not open stream (' + (e.message || e) + ')'); }
  };
  this.play = function () { try { av.play(); } catch (e) { } };
  this.pause = function () { try { av.pause(); } catch (e) { } };
  this.paused = function () { try { return av.getState() === 'PAUSED'; } catch (e) { return false; } };
  this.time = function () { try { return av.getCurrentTime(); } catch (e) { return 0; } };
  this.duration = function () { try { return av.getDuration(); } catch (e) { return 0; } };
  this.seek = function (ms) { try { av.seekTo(Math.max(0, Math.floor(ms)), function () { }, function () { }); } catch (e) { } };
  this.close = function () {
    clearTimeout(subTimer);
    try { var s = av.getState(); if (s !== 'NONE' && s !== 'IDLE') av.stop(); } catch (e) { }
    try { av.close(); } catch (e) { }
  };
  this.tracks = function () {
    var res = { audio: [], text: [] }, cur = {};
    try {
      (av.getCurrentStreamInfo() || []).forEach(function (t) { cur[t.type] = t.index; });
      (av.getTotalTrackInfo() || []).forEach(function (t) {
        var x = {};
        try { x = JSON.parse(t.extra_info); } catch (e) { }
        if (t.type === 'AUDIO') res.audio.push({ index: t.index, label: (langName(x.language) || 'Track ' + (res.audio.length + 1)) + (x.fourCC ? ' · ' + x.fourCC : '') + (x.channels ? ' · ' + x.channels + 'ch' : ''), active: cur.AUDIO === t.index });
        if (t.type === 'TEXT') res.text.push({ index: t.index, label: langName(x.track_lang) || 'Subtitle ' + (res.text.length + 1), active: cur.TEXT === t.index });
      });
    } catch (e) { }
    return res;
  };
  this.setAudio = function (i) { av.setSelectTrack('AUDIO', i); };
  this.setText = function (i) {
    if (i < 0) { av.setSilentSubtitle(true); cb.onSubtitle(''); return; }
    av.setSelectTrack('TEXT', i); av.setSilentSubtitle(false);
  };
  this.setAspect = function (a) {
    try { av.setDisplayMethod(MODES[a] || MODES.auto); return true; }
    catch (e) { try { av.setDisplayMethod(MODES.auto); } catch (e2) { } return false; }
  };
  this.setSpeed = function (s) { av.setSpeed(s); };
  this.suspend = function () { try { av.suspend(); } catch (e) { } };
  this.restore = function () { try { av.restore(); } catch (e) { } };
}

/* ---------------- HTML5 engine (browser testing) ---------------- */
function HtmlEngine(container) {
  var v = document.createElement('video'), cb = {}, self = this, textOn = -1;
  v.className = 'html-video';
  v.setAttribute('playsinline', '');
  container.appendChild(v);
  this.name = 'html5';
  this.speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
  this.aspects = ['auto', 'letterbox', 'full', 'zoom'];
  function on(ev, fn) { v.addEventListener(ev, fn); }
  on('waiting', function () { cb.onBuffer && cb.onBuffer(true); });
  on('playing', function () { cb.onBuffer && cb.onBuffer(false); });
  on('canplay', function () { cb.onBuffer && cb.onBuffer(false); });
  on('ended', function () { cb.onEnd && cb.onEnd(); });
  on('error', function () {
    var hls = /\.m3u8/i.test(v.src) && !v.canPlayType('application/vnd.apple.mpegurl');
    cb.onError && cb.onError(hls ? 'This browser cannot play HLS (.m3u8). It will play on the TV.' : (/\.ts(\?|$)/i.test(v.src) ? 'Browsers cannot play .ts live streams. It will play on the TV.' : 'Playback error (format or link not supported)'));
  });
  this.open = function (url, start, callbacks, aspect) {
    cb = callbacks;
    v.src = url;
    self.setAspect(aspect || 'auto');
    cb.onBuffer(true);
    var once = function () {
      v.removeEventListener('loadedmetadata', once);
      if (start > 0) v.currentTime = start / 1000;
      var p = v.play();
      if (p && p.catch) p.catch(function () { });
      cb.onReady();
    };
    v.addEventListener('loadedmetadata', once);
  };
  this.play = function () { var p = v.play(); if (p && p.catch) p.catch(function () { }); };
  this.pause = function () { v.pause(); };
  this.paused = function () { return v.paused; };
  this.time = function () { return (v.currentTime || 0) * 1000; };
  this.duration = function () { return isFinite(v.duration) ? v.duration * 1000 : 0; };
  this.seek = function (ms) { v.currentTime = Math.max(0, ms / 1000); };
  this.close = function () { v.pause(); v.removeAttribute('src'); try { v.load(); } catch (e) { } };
  this.tracks = function () {
    var res = { audio: [], text: [] }, i;
    if (v.audioTracks) for (i = 0; i < v.audioTracks.length; i++) res.audio.push({ index: i, label: langName(v.audioTracks[i].language) || v.audioTracks[i].label || 'Track ' + (i + 1), active: v.audioTracks[i].enabled });
    for (i = 0; i < v.textTracks.length; i++) res.text.push({ index: i, label: v.textTracks[i].label || langName(v.textTracks[i].language) || 'Subtitle ' + (i + 1), active: textOn === i });
    return res;
  };
  this.setAudio = function (idx) { for (var i = 0; i < v.audioTracks.length; i++) v.audioTracks[i].enabled = i === idx; };
  this.setText = function (idx) { textOn = idx; for (var i = 0; i < v.textTracks.length; i++) v.textTracks[i].mode = i === idx ? 'showing' : 'disabled'; };
  this.setAspect = function (a) { v.style.objectFit = { auto: 'contain', letterbox: 'contain', full: 'fill', zoom: 'cover' }[a] || 'contain'; return true; };
  this.setSpeed = function (s) { v.playbackRate = s; };
  this.suspend = function () { };
  this.restore = function () { };
  this.destroy = function () { self.close(); v.parentNode && v.parentNode.removeChild(v); };
}

function hasAvPlay() { return !!(window.webapis && window.webapis.avplay); }

/* Provider rule (measured): reopening a movie/episode within ~20s of leaving it gets that stream blocked (403)
   for about a minute, and every early try extends the block. Other episodes are not affected.
   So we remember when each stream was last played and wait before reopening the same one. */
var STREAM_LOG = {};                 // url -> { closed: ms, blockedUntil: ms }
var SAME_STREAM_GAP = 50000, BLOCK_WAIT = 60000;   // measured: 30s fails, 45s works
function streamWait(url) {
  var r = STREAM_LOG[url];
  if (!r) return 0;
  var t = Math.max((r.closed || 0) + SAME_STREAM_GAP, r.blockedUntil || 0) - Date.now();
  return t > 0 ? t : 0;
}
function streamLog(url) { return STREAM_LOG[url] || (STREAM_LOG[url] = {}); }

/* ---------------- Player screen ----------------
 * params: { kind: 'live'|'movie'|'episode', list: [...], index, seriesName, seriesLogo } */
function PlayerScreen(params) {
  var S = Store.settings();
  var kind = params.kind, list = params.list || [], index = params.index || 0;
  var isLive = kind === 'live';
  var el = U.h(
    '<div class="player">' +
    '<div class="pl-video"></div>' +
    '<div class="pl-subs sub-' + S.subSize + '"><span></span></div>' +
    '<div class="pl-center"><div class="spinner big"></div><div class="pl-buf"></div><div class="pl-wait"><div class="pw-n"></div><div class="pw-t">Getting it ready…</div><div class="pw-h">Your provider needs a short pause before opening the same video again</div></div></div>' +
    '<div class="pl-flash"></div>' +
    '<div class="pl-seekhint"><div class="sh-time"></div><div class="sh-bar"><i></i></div></div>' +
    '<div class="pl-osd">' +
    '  <div class="pl-top"><div class="pl-logo"></div><div class="pl-titles"><div class="pl-title"></div><div class="pl-sub"></div></div><div class="pl-clock"></div></div>' +
    '  <div class="pl-bottom">' +
    '    <div class="pl-epg"></div>' +
    '    <div class="pl-progress-row"><span class="pl-cur">0:00</span><div class="pl-progress f" data-group="prog"><div class="pl-buffered"></div><div class="pl-fill"></div><div class="pl-knob"></div></div><span class="pl-dur">0:00</span></div>' +
    '    <div class="pl-meta"></div>' +
    '    <div class="pl-ctl" data-group="ctl"></div>' +
    '  </div>' +
    '</div>' +
    '<div class="pl-chlist"><div class="pl-chhead"></div><div class="pl-chitems scroll" data-group="ch"></div></div>' +
    '<div class="pl-numbox"></div>' +
    '<div class="pl-error"><div class="pe-icon">!</div><div class="pe-msg"></div><div class="pe-btns" data-group="err"><div class="btn f pe-retry">Retry</div><div class="btn ghost f pe-back">Back</div></div></div>' +
    '<div class="pl-nextup"><div class="nu-label">Next episode</div><div class="nu-title"></div><div class="nu-count"></div><div class="btn f nu-play">Play now</div></div>' +
    '</div>');
  var $ = function (s) { return U.$(s, el); };
  var engine = hasAvPlay() ? new AvEngine() : new HtmlEngine($('.pl-video'));
  var osdTimer = null, uiTimer = null, saveTimer = null, sleepTimer = null, sleepAt = 0;
  var pendingSeek = null, seekTimer = null, numBuf = '', numTimer = null, nextTimer = null;
  var aspect = S.aspect, speed = 1, retries = 0, ready = false, chOpen = false, osdOn = false, errOn = false, nextOn = false;
  /* Providers often allow only 1 connection: the old stream must be fully released before the next opens.
     loadGen makes every older open/callback ignored, so quick Next/Prev presses only open the last choice. */
  var loadGen = 0, openTimer = null, opened = false, lastPos = 0, RETRY_DELAYS = [1500, 2500, 4000, 6000];
  var curUrl = null, cdTimer = null;
  // remember that this stream was really played, so reopening it waits for the provider
  function markClosed() {
    if (curUrl && ready) streamLog(curUrl).closed = Date.now();
    curUrl = null;
  }
  function stopCountdown() { clearInterval(cdTimer); cdTimer = null; el.classList.remove('waiting'); }
  function countdown(ms) {
    var end = Date.now() + ms;
    el.classList.add('waiting');
    var tick = function () { $('.pw-n').textContent = Math.max(1, Math.ceil((end - Date.now()) / 1000)); };
    tick();
    clearInterval(cdTimer);
    cdTimer = setInterval(tick, 250);
  }
  var item = null;

  document.documentElement.classList.add('playing');
  if (isLive) el.classList.add('is-live');

  function resumeKey(it) { return (kind === 'movie' ? 'm:' : 'e:') + it.id; }

  /* ---------- controls ---------- */
  function btn(name, ic, label, fn) {
    var b = U.h('<div class="pl-btn f" data-b="' + name + '">' + U.icon(ic) + '<span class="pl-btn-label">' + label + '</span></div>');
    onOk(b, function () { fn(); showOsd(); });
    return b;
  }
  function buildControls() {
    var c = $('.pl-ctl');
    c.innerHTML = '';
    if (isLive) {
      c.appendChild(btn('prevch', 'prev', 'Prev', function () { switchTo(index - 1); }));
      c.appendChild(btn('pp', 'pause', 'Pause', togglePlay));
      c.appendChild(btn('nextch', 'next', 'Next', function () { switchTo(index + 1); }));
      c.appendChild(btn('channels', 'list', 'Channels', openChannels));
      c.appendChild(btn('fav', Store.isFav('live', item.id) ? 'star' : 'starO', 'Favorite', toggleFav));
    } else {
      c.appendChild(btn('restart', 'restart', 'Restart', function () { engine.seek(0); }));
      c.appendChild(btn('rew', 'rew', '-' + S.seekStep * 3 + 's', function () { seekBy(-S.seekStep * 3000); }));
      c.appendChild(btn('pp', 'pause', 'Pause', togglePlay));
      c.appendChild(btn('ff', 'ff', '+' + S.seekStep * 3 + 's', function () { seekBy(S.seekStep * 3000); }));
      if (kind === 'episode') {
        c.appendChild(btn('prevep', 'prev', 'Prev Ep', function () { switchTo(index - 1); }));
        c.appendChild(btn('nextep', 'next', 'Next Ep', function () { switchTo(index + 1); }));
      }
      c.appendChild(btn('speed', 'speed', 'Speed', speedMenu));
    }
    c.appendChild(btn('audio', 'audio', 'Audio', audioMenu));
    c.appendChild(btn('subs', 'cc', 'Subtitles', subsMenu));
    c.appendChild(btn('aspect', 'aspect', 'Aspect', aspectMenu));
    c.appendChild(btn('sleep', 'moon', 'Sleep', sleepMenu));
  }
  function setPPIcon() {
    var b = U.$('[data-b="pp"]', el);
    if (!b) return;
    var p = engine.paused();
    U.$('.ic', b).innerHTML = U.ICONS[p ? 'play' : 'pause'];
    U.$('.pl-btn-label', b).textContent = p ? 'Play' : 'Pause';
    el.classList.toggle('paused', p);
  }

  /* ---------- load / play ---------- */
  function load(i, startMs, opts) {
    if (i < 0 || i >= list.length) return;
    opts = opts || {};
    if (!opts.retry) retries = 0;
    markClosed();                                      // before `ready` is reset: was the old stream really playing?
    index = i;
    item = list[index];
    ready = false;
    hideError(); hideNext();
    setTitles();
    buildControls();
    el.classList.add('buffering');
    $('.pl-subs span').textContent = '';
    var start = startMs || 0;
    if (!isLive && startMs == null) {
      var r = Store.getResume(resumeKey(item));
      if (r) start = r.pos;
    }
    if (isLive && !opts.retry) Store.addRecent(item);
    lastPos = start;
    var gen = ++loadGen, url = Api.streamUrl(kind, item);
    clearTimeout(openTimer);
    stopCountdown();
    engine.close();                                    // release the old connection first
    var delay = opts.delay != null ? opts.delay : (opened ? 1200 : 0);
    var wait = isLive ? 0 : streamWait(url);
    if (wait > delay) { delay = wait; countdown(wait); }
    else if (retries) $('.pl-buf').textContent = 'Connecting… (' + (retries + 1) + ')';
    function live(fn) { return function () { if (gen === loadGen) fn.apply(null, arguments); }; }
    openTimer = setTimeout(function () {
      if (gen !== loadGen || Router.top() !== inst) return;
      stopCountdown();
      opened = true;
      curUrl = url;
      engine.open(url, start, {
        onReady: live(function () { ready = true; retries = 0; $('.pl-buf').textContent = ''; el.classList.remove('buffering'); setPPIcon(); if (speed !== 1) { try { engine.setSpeed(speed); } catch (e) { } } }),
        onBuffer: live(function (b) { el.classList.toggle('buffering', b); if (!b) $('.pl-buf').textContent = ''; }),
        onBufferProgress: live(function (p) { $('.pl-buf').textContent = p + '%'; }),
        onEnd: live(onEnded),
        onError: live(onError),
        onSubtitle: live(function (t) { $('.pl-subs span').innerHTML = U.esc(t).replace(/\n/g, '<br>'); })
      }, aspect);
    }, delay);
    showOsd();
  }

  function setTitles() {
    var logo = isLive ? item.logo : (kind === 'episode' ? (item.logo || params.seriesLogo) : item.logo);
    $('.pl-logo').innerHTML = logo ? '<img src="' + U.esc(logo) + '" onerror="this.remove()">' : '';
    if (isLive) {
      $('.pl-title').textContent = item.num + '  ·  ' + item.name;
      $('.pl-sub').textContent = I18n.cat(Api.catName('live', item.cat));
    } else if (kind === 'episode') {
      $('.pl-title').textContent = params.seriesName || '';
      $('.pl-sub').textContent = 'S' + U.pad(item.season) + ' E' + U.pad(item.episode) + (item.title ? '  ·  ' + item.title : '');
    } else {
      $('.pl-title').textContent = item.name;
      $('.pl-sub').textContent = I18n.cat(Api.catName('movie', item.cat));
    }
    renderEpg();
  }

  function renderEpg() {
    var box = $('.pl-epg');
    if (!isLive) { box.innerHTML = ''; return; }
    var forItem = item;
    Api.fetchEpg(item).then(function (changed) { if (changed && forItem === item) renderEpg(); });
    var nn = Api.nowNext(item);
    if (!nn.now && !nn.next) { box.innerHTML = '<div class="epg-none">No program information</div>'; return; }
    var h24 = S.h24, html = '';
    if (nn.now) {
      var pct = Math.min(100, Math.max(0, (Date.now() - nn.now.start) / (nn.now.end - nn.now.start) * 100));
      html += '<div class="epg-now"><span class="tag live">NOW</span><span class="epg-t">' + U.esc(nn.now.title) + '</span><span class="epg-time">' +
        U.fmtClock(new Date(nn.now.start), h24) + ' - ' + U.fmtClock(new Date(nn.now.end), h24) + '</span></div>' +
        '<div class="epg-bar"><i style="width:' + pct + '%"></i></div>' +
        (nn.now.desc ? '<div class="epg-desc">' + U.esc(nn.now.desc) + '</div>' : '');
    }
    if (nn.next) html += '<div class="epg-next"><span class="tag">NEXT</span><span class="epg-t">' + U.esc(nn.next.title) + '</span><span class="epg-time">' + U.fmtClock(new Date(nn.next.start), h24) + '</span></div>';
    box.innerHTML = html;
  }

  function onEnded() {
    saveResume(true);
    if (isLive) { onError('Stream ended'); return; }
    if (kind === 'episode' && index < list.length - 1 && S.autoNext) { showNext(); return; }
    Router.back();
  }

  function onError(msg) {
    if (!isLive) { vodError(msg); return; }
    // live: retry quietly, the provider may still be closing the previous connection
    if (retries < RETRY_DELAYS.length) {
      var pos = isLive ? 0 : (ready ? (engine.time() || lastPos) : lastPos);
      if (!isLive && ready) saveResume();
      var d = RETRY_DELAYS[retries];
      retries++;
      ready = false;
      el.classList.add('buffering');
      load(index, pos, { retry: true, delay: d });
      return;
    }
    showFail(msg);
  }
  /* movies / episodes: hammering a refused stream keeps it blocked, so: one quick retry (the old connection
     may still be closing), then one patient retry after the provider's block window, then give up. */
  function vodError(msg) {
    var url = curUrl, pos = ready ? (engine.time() || lastPos) : lastPos;
    if (ready) saveResume();
    // a stream we played recently is refused on purpose: a quick retry only makes the block longer
    var recent = url && STREAM_LOG[url] && STREAM_LOG[url].closed && Date.now() - STREAM_LOG[url].closed < 5 * 60000;
    if (retries === 0 && !recent) {
      retries = 1;
      load(index, pos, { retry: true, delay: 3000 });
      return;
    }
    if (retries <= 1 && url) {
      retries = 2;
      streamLog(url).blockedUntil = Date.now() + BLOCK_WAIT;
      load(index, pos, { retry: true });
      return;
    }
    showFail(msg);
  }
  function showFail(msg) {
    clearTimeout(openTimer);
    stopCountdown();
    markClosed();
    engine.close();
    el.classList.remove('buffering');
    errOn = true;
    $('.pe-msg').textContent = msg || 'Playback error';
    el.classList.add('error');
    hideOsd();
    Nav.focus($('.pe-retry'));
  }
  function hideError() { errOn = false; el.classList.remove('error'); }

  /* ---------- next episode countdown ---------- */
  function showNext() {
    nextOn = true;
    var n = list[index + 1], left = 10;
    $('.nu-title').textContent = 'S' + U.pad(n.season) + ' E' + U.pad(n.episode) + (n.title ? ' · ' + n.title : '');
    el.classList.add('nextup');
    hideOsd();
    Nav.focus($('.nu-play'));
    var tick = function () {
      $('.nu-count').textContent = 'Starting in ' + left + 's';
      if (left-- <= 0) { hideNext(); load(index + 1, 0); return; }
      nextTimer = setTimeout(tick, 1000);
    };
    tick();
  }
  function hideNext() { nextOn = false; clearTimeout(nextTimer); el.classList.remove('nextup'); }

  /* ---------- playback actions ---------- */
  function togglePlay() {
    if (engine.paused()) { engine.play(); flash('play'); } else { engine.pause(); flash('pause'); }
    setTimeout(setPPIcon, 150);
  }
  function flash(ic) {
    var f = $('.pl-flash');
    f.innerHTML = U.ICONS[ic] || ic;
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }
  function seekBy(delta) {
    if (isLive || !ready) return;
    var dur = engine.duration();
    var base = pendingSeek != null ? pendingSeek : engine.time();
    pendingSeek = Math.max(0, Math.min(dur ? dur - 3000 : base + delta, base + delta));
    el.classList.add('seeking');
    updateProgress();
    clearTimeout(seekTimer);
    seekTimer = setTimeout(function () {
      engine.seek(pendingSeek);
      pendingSeek = null;
      setTimeout(function () { el.classList.remove('seeking'); }, 600);
    }, 700);
  }
  function switchTo(i) {
    if (!list.length) return;
    if (isLive) i = (i + list.length) % list.length;
    if (i < 0 || i >= list.length) { U.toast(i < 0 ? 'This is the first one' : 'This is the last one'); return; }
    saveResume();
    load(i, isLive ? 0 : null);
  }
  function toggleFav() {
    var on = Store.toggleFav('live', item);
    U.toast(on ? '★ Added to favorites' : 'Removed from favorites');
    buildControls();
    Nav.focus(U.$('[data-b="fav"]', el));
  }

  /* ---------- menus ---------- */
  function audioMenu() {
    var t = engine.tracks().audio;
    if (!t.length) { U.toast('No alternative audio tracks'); return; }
    Modal.menu('Audio track', t.map(function (a) { return { label: a.label, value: a.index, checked: a.active }; })).then(function (v) {
      if (v == null) return;
      try { engine.setAudio(v); U.toast('Audio changed'); } catch (e) { U.toast('Could not change audio'); }
    });
  }
  function subsMenu() {
    var t = engine.tracks().text;
    var items = [{ label: 'Off', value: -1, checked: !t.some(function (x) { return x.active; }) }].concat(
      t.map(function (s) { return { label: s.label, value: s.index, checked: s.active }; }));
    items.push({ label: 'Subtitle size: ' + S.subSize, value: 'size' });
    Modal.menu(t.length ? 'Subtitles' : 'Subtitles (none in this stream)', items).then(function (v) {
      if (v == null) return;
      if (v === 'size') {
        Modal.menu('Subtitle size', ['small', 'medium', 'large'].map(function (s) { return { label: s.charAt(0).toUpperCase() + s.slice(1), value: s, checked: s === S.subSize }; })).then(function (sz) {
          if (!sz) return;
          S.subSize = sz; Store.setSetting('subSize', sz);
          $('.pl-subs').className = 'pl-subs sub-' + sz;
        });
        return;
      }
      try { engine.setText(v); U.toast(v < 0 ? 'Subtitles off' : 'Subtitles on'); } catch (e) { U.toast('Could not change subtitles'); }
    });
  }
  var ASPECT_LABEL = { auto: 'Auto', letterbox: 'Original (fit)', full: 'Stretch to screen', zoom: 'Zoom / crop' };
  function aspectMenu() {
    Modal.menu('Aspect ratio', engine.aspects.map(function (a) { return { label: ASPECT_LABEL[a], value: a, checked: a === aspect }; })).then(function (v) {
      if (!v) return;
      if (engine.setAspect(v)) { aspect = v; U.toast('Aspect: ' + ASPECT_LABEL[v]); }
      else U.toast('Not supported for this stream');
    });
  }
  function speedMenu() {
    Modal.menu('Playback speed', engine.speeds.map(function (s) { return { label: s + 'x' + (s === 1 ? ' (Normal)' : ''), value: s, checked: s === speed }; })).then(function (v) {
      if (v == null) return;
      try { engine.setSpeed(v); speed = v; U.toast('Speed ' + v + 'x'); } catch (e) { U.toast('Speed not supported for this stream'); }
    });
  }
  function sleepMenu() {
    var opts = [0, 15, 30, 45, 60, 90, 120];
    var left = sleepAt ? Math.ceil((sleepAt - Date.now()) / 60000) : 0;
    Modal.menu('Sleep timer' + (left ? ' (' + left + ' min left)' : ''), opts.map(function (m) { return { label: m ? m + ' minutes' : 'Off', value: m, checked: m === 0 && !sleepAt }; })).then(function (v) {
      if (v == null) return;
      clearTimeout(sleepTimer); sleepAt = 0;
      if (v) {
        sleepAt = Date.now() + v * 60000;
        sleepTimer = setTimeout(function () { U.toast('Sleep timer: playback stopped'); Router.back(); }, v * 60000);
        U.toast('Player will stop in ' + v + ' minutes');
      } else U.toast('Sleep timer off');
    });
  }

  /* ---------- live channel list ---------- */
  function openChannels() {
    chOpen = true;
    hideOsd();
    $('.pl-chhead').textContent = (params.listName || 'Channels') + '  (' + list.length + ')';
    var box = $('.pl-chitems');
    box.innerHTML = list.map(function (c, i) {
      var nn = Api.nowNext(c);
      return '<div class="pl-ch f' + (i === index ? ' active' : '') + '" data-i="' + i + '"><span class="ch-num">' + c.num + '</span>' +
        U.imgHTML(c.logo, c.name, 'ch-logo') + '<span class="ch-txt"><span class="ch-name">' + U.esc(c.name) + '</span>' +
        (nn.now ? '<span class="ch-now">' + U.esc(nn.now.title) + '</span>' : '') + '</span></div>';
    }).join('');
    U.$$('.pl-ch', box).forEach(function (r) { onOk(r, function () { closeChannels(); switchTo(+r.getAttribute('data-i')); }); });
    el.classList.add('chlist');
    U.lazyImages(box);
    Nav.focus(U.$('.pl-ch.active', box) || U.$('.pl-ch', box));
  }
  function closeChannels() { chOpen = false; el.classList.remove('chlist'); }

  function numberKey(d) {
    if (!isLive) return;
    numBuf = (numBuf + d).slice(-4);
    var nb = $('.pl-numbox');
    nb.textContent = numBuf;
    nb.classList.add('show');
    clearTimeout(numTimer);
    numTimer = setTimeout(function () {
      var n = parseInt(numBuf, 10);
      numBuf = '';
      nb.classList.remove('show');
      for (var i = 0; i < list.length; i++) if (list[i].num === n) { switchTo(i); return; }
      U.toast('Channel ' + n + ' not found in this list');
    }, 1500);
  }

  /* ---------- OSD ---------- */
  function showOsd(focusEl) {
    if (errOn || nextOn || chOpen) return;
    var wasOff = !osdOn;
    osdOn = true;
    el.classList.add('osd');
    if (wasOff || !el.contains(Nav.current()) || !U.$('.pl-osd', el).contains(Nav.current())) Nav.focus(focusEl || U.$('[data-b="pp"]', el));
    updateProgress();
    renderEpg();
    clearTimeout(osdTimer);
    osdTimer = setTimeout(function () { if (!engine.paused() && !Modal.isOpen()) hideOsd(); }, 6000);
  }
  function hideOsd() { osdOn = false; el.classList.remove('osd'); clearTimeout(osdTimer); }

  function updateProgress() {
    $('.pl-clock').textContent = U.fmtClock(new Date(), S.h24);
    if (isLive) return;
    var dur = engine.duration(), t = pendingSeek != null ? pendingSeek : engine.time();
    var pct = dur ? Math.min(100, t / dur * 100) : 0;
    $('.pl-fill').style.width = pct + '%';
    $('.pl-knob').style.left = pct + '%';
    $('.pl-cur').textContent = U.fmtDur(t);
    $('.pl-dur').textContent = dur ? U.fmtDur(dur) : '--:--';
    $('.pl-meta').textContent = dur ? 'Ends at ' + U.fmtClock(new Date(Date.now() + (dur - t) / (speed || 1)), S.h24) + '   ·   ' + U.fmtDur(dur - t) + ' left' : '';
    $('.sh-time').textContent = U.fmtDur(t) + (dur ? ' / ' + U.fmtDur(dur) : '');
    U.$('.sh-bar i', el).style.width = pct + '%';
  }

  function saveResume(ended) {
    if (isLive || !item || !ready) return;
    var dur = engine.duration(), pos = ended ? dur : engine.time();
    Store.setResume(resumeKey(item), pos, dur, {
      kind: kind, id: item.id, name: kind === 'episode' ? params.seriesName : item.name,
      sub: kind === 'episode' ? 'S' + U.pad(item.season) + ' E' + U.pad(item.episode) : '',
      logo: kind === 'episode' ? (params.seriesLogo || item.logo) : item.logo, seriesId: params.seriesId
    });
    var wk = resumeKey(item);
    if (dur && (ended || pos >= dur * 0.92) && !Prefs.isWatched(wk)) Prefs.setWatched([{ k: wk, s: kind === 'episode' ? params.seriesId : '' }], true);
  }

  function onVisibility() { if (document.hidden) { saveResume(); engine.suspend(); } else engine.restore(); }

  /* ---------- keys ---------- */
  function onKey(a) {
    if (errOn) {
      if (a === 'back') { Router.back(); return true; }
      return false;
    }
    if (nextOn) {
      if (a === 'back') { hideNext(); Router.back(); return true; }
      return false;
    }
    if (chOpen) {
      if (a === 'back' || a === 'left' || a === 'right') { closeChannels(); return true; }
      return false;
    }
    if (a === 'playpause') { togglePlay(); showOsd(); return true; }
    if (a === 'play') { engine.play(); setTimeout(setPPIcon, 150); showOsd(); return true; }
    if (a === 'pause') { engine.pause(); setTimeout(setPPIcon, 150); showOsd(); return true; }
    if (a === 'stop') { Router.back(); return true; }
    if (a === 'ff') { if (isLive) switchTo(index + 1); else seekBy(S.seekStep * 3000); return true; }
    if (a === 'rw') { if (isLive) switchTo(index - 1); else seekBy(-S.seekStep * 3000); return true; }
    if (a === 'chup') { if (isLive || kind === 'episode') switchTo(index + 1); return true; }
    if (a === 'chdown') { if (isLive || kind === 'episode') switchTo(index - 1); return true; }
    if (a === 'red') { audioMenu(); return true; }
    if (a === 'green') { subsMenu(); return true; }
    if (a === 'yellow') { aspectMenu(); return true; }
    if (a === 'blue') { if (isLive) openChannels(); else speedMenu(); return true; }
    if (a === 'info') { if (osdOn) hideOsd(); else showOsd(); return true; }
    if (a.indexOf('digit') === 0) { numberKey(a.charAt(5)); return true; }

    if (!osdOn) {
      if (a === 'back') { Router.back(); return true; }
      if (a === 'ok') { showOsd(); return true; }
      if (isLive) {
        if (a === 'up') { switchTo(index - 1); return true; }
        if (a === 'down') { switchTo(index + 1); return true; }
        if (a === 'left') { openChannels(); return true; }
        if (a === 'right') { showOsd(); return true; }
      } else {
        if (a === 'left') { seekBy(-S.seekStep * 1000); return true; }
        if (a === 'right') { seekBy(S.seekStep * 1000); return true; }
        if (a === 'up' || a === 'down') { showOsd(); return true; }
      }
      return true;
    }
    // OSD visible
    if (a === 'back') { hideOsd(); return true; }
    if (Nav.current() === $('.pl-progress') && (a === 'left' || a === 'right')) {
      seekBy((a === 'left' ? -1 : 1) * S.seekStep * 1000); showOsd($('.pl-progress')); return true;
    }
    showOsd();
    return false; // default navigation between buttons
  }

  var inst = {
    el: el,
    onKey: onKey,
    initialFocus: function () { return U.$('[data-b="pp"]', el); },
    onShow: function () { },
    destroy: function () {
      loadGen++; clearTimeout(openTimer); stopCountdown();
      saveResume();
      markClosed();
      clearTimeout(osdTimer); clearInterval(uiTimer); clearInterval(saveTimer); clearTimeout(sleepTimer);
      clearTimeout(seekTimer); clearTimeout(numTimer); clearTimeout(nextTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (engine.destroy) engine.destroy(); else engine.close();
      document.documentElement.classList.remove('playing');
    }
  };

  // Retry = clean restart: close everything, wait 2 seconds so the provider frees the connection, open again
  onOk($('.pe-retry'), function () { retries = 0; load(index, isLive ? 0 : lastPos, { delay: 2000 }); });
  onOk($('.pe-back'), function () { Router.back(); });
  onOk($('.nu-play'), function () { hideNext(); load(index + 1, 0); });
  document.addEventListener('visibilitychange', onVisibility);
  uiTimer = setInterval(function () { if (osdOn || pendingSeek != null || el.classList.contains('seeking')) updateProgress(); }, 500);
  saveTimer = setInterval(function () { saveResume(); }, 10000);

  load(index, params.start);
  return inst;
}
