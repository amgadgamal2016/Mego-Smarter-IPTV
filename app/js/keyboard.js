/* Dina Smarter IPTV - built-in on-screen keyboard (Arabic + English)
 * Used instead of the TV keyboard, which often has no Arabic layout installed.
 * Kbd.open(input) - text goes into the input and fires its 'input' event, so results update live. */
var Kbd = (function () {
  'use strict';
  var LAYOUT = {
    ar: ['1234567890', 'ضصثقفغعهخحج', 'شسيبلاتنمكط', 'ئءؤرىةوزظذد'.split('').concat(['لا'])],   // أ إ آ not needed: search treats them as ا
    en: ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm-']
  };
  var panel = null, inp = null, lang = 'ar', r = 1, c = 0, rows = [];

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'kbd';
    document.getElementById('stage').appendChild(panel);
    panel.addEventListener('click', function (e) {
      var k = e.target.closest && e.target.closest('.kb-key');
      if (!k) return;
      r = +k.getAttribute('data-r'); c = +k.getAttribute('data-c');
      paintFocus(); press();
    });
  }

  function render() {
    lang = Store.get('kbdLang', 'ar');
    rows = LAYOUT[lang].map(function (s, i) {
      var keys = typeof s === 'string' ? s.split('') : s.slice();   // a row can also be a list (for the two-letter key لا)
      if (lang === 'ar' && i > 0) keys.reverse();   // Arabic letters laid out right-to-left, like a real Arabic keyboard
      return keys.map(function (ch) { return { k: 'ch', v: ch, label: ch }; });
    });
    rows.push([
      { k: 'lang', label: lang === 'ar' ? 'ENGLISH' : 'عربي', w: 'w2 lang' },
      { k: 'space', label: 'Space', w: 'w4' },
      { k: 'del', label: '⌫', w: 'w2' },
      { k: 'clear', label: 'Clear', w: 'w2' },
      { k: 'done', label: '✓  Done', w: 'w3 done' }
    ]);
    panel.innerHTML = '<div class="kb-top"><div class="kb-text" dir="auto"></div><div class="kb-hint">Results update as you type  ·  BACK to close</div></div>' +
      '<div class="kb-rows">' + rows.map(function (row, ri) {
        return '<div class="kb-row">' + row.map(function (k, ci) {
          return '<div class="kb-key ' + (k.w || '') + '" data-r="' + ri + '" data-c="' + ci + '">' + U.esc(k.label) + '</div>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    if (r >= rows.length) r = rows.length - 1;
    if (c >= rows[r].length) c = rows[r].length - 1;
    paintText();
    paintFocus();
  }

  function keyEl(ri, ci) { return panel.querySelector('.kb-key[data-r="' + ri + '"][data-c="' + ci + '"]'); }
  function paintFocus() {
    var old = panel.querySelector('.kb-key.focused');
    if (old) old.classList.remove('focused');
    var k = keyEl(r, c);
    if (k) k.classList.add('focused');
  }
  function paintText() {
    var t = panel.querySelector('.kb-text');
    t.innerHTML = inp.value ? U.esc(inp.value) + '<i class="kb-caret"></i>' : '<span class="kb-ph">' + U.esc(inp.getAttribute('placeholder') || 'Type to search') + '</span><i class="kb-caret"></i>';
  }
  function setValue(v) {
    inp.value = v;
    paintText();
    var ev;
    try { ev = new Event('input', { bubbles: true }); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('input', true, true); }
    inp.dispatchEvent(ev);
  }
  function type(ch) { setValue(inp.value + ch); }

  function press() {
    var k = rows[r][c];
    if (k.k === 'ch') type(k.v);
    else if (k.k === 'space') { if (inp.value && !/ $/.test(inp.value)) type(' '); }
    else if (k.k === 'del') setValue(inp.value.slice(0, -1));
    else if (k.k === 'clear') setValue('');
    else if (k.k === 'lang') { Store.set('kbdLang', lang === 'ar' ? 'en' : 'ar'); render(); }
    else if (k.k === 'done') close(true);
  }

  function moveV(d) {
    var nr = r + d;
    if (nr < 0) { close(false, 'up'); return; }
    if (nr >= rows.length) return;
    var cur = keyEl(r, c), x = cur.offsetLeft + cur.offsetWidth / 2, best = 0, bd = 1e9;
    rows[nr].forEach(function (k, ci) {
      var e = keyEl(nr, ci), dx = Math.abs(e.offsetLeft + e.offsetWidth / 2 - x);
      if (dx < bd) { bd = dx; best = ci; }
    });
    r = nr; c = best;
    paintFocus();
  }
  function moveH(d) {
    var n = c + d;
    if (n < 0 || n >= rows[r].length) return;
    c = n;
    paintFocus();
  }

  function open(input) {
    build();
    inp = input;
    r = 1; c = 0;
    render();
    if (lang === 'ar') { c = rows[1].length - 1; paintFocus(); }   // start on the first Arabic letter (right side)
    panel.classList.add('on');
    document.body.classList.add('kbd-on');
    if (inp.__kbdOpen) inp.__kbdOpen();
  }

  /* done=true: move focus to the results; dir: 'up' when leaving from the top row */
  function close(done, dir) {
    if (!isOpen()) return;
    panel.classList.remove('on');
    document.body.classList.remove('kbd-on');
    var el = inp;
    if (el.__kbdDone) el.__kbdDone();
    if (el.__kbdNoMove) return;
    if (done) {
      var tp = Router.top();
      if (!(tp && tp.onKey && tp.onKey('down') === true)) Nav.move('down');
    } else if (dir === 'up') {
      Nav.focus(el);
    }
  }

  function isOpen() { return !!(panel && panel.classList.contains('on')); }

  /* returns true when the key was used */
  function onKey(e) {
    var k = e.keyCode;
    if (k === KEY.LEFT) { moveH(-1); return true; }
    if (k === KEY.RIGHT) { moveH(1); return true; }
    if (k === KEY.UP) { moveV(-1); return true; }
    if (k === KEY.DOWN) { moveV(1); return true; }
    if (k === KEY.ENTER) { press(); return true; }
    if (k === KEY.BACK || k === KEY.ESC || k === KEY.CANCEL) { var el0 = inp; el0.__kbdBack = true; close(false); if (!el0.__kbdNoMove) Nav.focus(el0); return true; }
    if (k === KEY.DONE) { close(true); return true; }
    if (k === KEY.BACKSPACE) { setValue(inp.value.slice(0, -1)); return true; }
    if (k === KEY.GREEN) { Store.set('kbdLang', lang === 'ar' ? 'en' : 'ar'); render(); return true; }  // GREEN = switch language
    if (k === KEY.YELLOW) { setValue(''); return true; }                                                 // YELLOW = clear
    if (k >= 48 && k <= 57 && !e.shiftKey) { type(String(k - 48)); return true; }                         // remote number keys
    if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey) { type(e.key === ' ' && /( |^)$/.test(inp.value) ? '' : e.key); return true; }
    return true;   // keep every other key inside the keyboard
  }

  return { open: open, close: close, isOpen: isOpen, onKey: onKey };
})();
