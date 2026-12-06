/* Dina Smarter IPTV - remote-control keys, spatial navigation, screens, menus */
var KEY = {
  LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, BACKSPACE: 8,
  PLAY: 415, PAUSE: 19, PLAYPAUSE: 10252, STOP: 413, FF: 417, RW: 412,
  CHUP: 427, CHDOWN: 428, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406, INFO: 457,
  PAGEUP: 33, PAGEDOWN: 34, DONE: 65376, CANCEL: 65385, SPACE: 32
};

/* Map a raw keyboard / remote event to a logical action */
function keyAction(e) {
  var k = e.keyCode;
  var typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if (typing) {
    if (k === KEY.DONE || k === KEY.CANCEL || k === KEY.ESC || k === KEY.BACK || k === KEY.UP || k === KEY.DOWN) return 'blur';
    if (k === KEY.ENTER) return 'blur';
    return null;
  }
  switch (k) {
    case KEY.LEFT: return 'left';
    case KEY.RIGHT: return 'right';
    case KEY.UP: return 'up';
    case KEY.DOWN: return 'down';
    case KEY.ENTER: return 'ok';
    case KEY.BACK: case KEY.ESC: case KEY.BACKSPACE: return 'back';
    case KEY.PLAYPAUSE: case KEY.SPACE: return 'playpause';
    case KEY.PLAY: return 'play';
    case KEY.PAUSE: return 'pause';
    case KEY.STOP: return 'stop';
    case KEY.FF: case 221: return 'ff';          // ]
    case KEY.RW: case 219: return 'rw';          // [
    case KEY.CHUP: case KEY.PAGEUP: return 'chup';
    case KEY.CHDOWN: case KEY.PAGEDOWN: return 'chdown';
    case KEY.RED: case 82: return 'red';         // R
    case KEY.GREEN: case 71: return 'green';     // G
    case KEY.YELLOW: case 89: return 'yellow';   // Y
    case KEY.BLUE: case 66: return 'blue';       // B
    case KEY.INFO: case 73: return 'info';       // I
  }
  if (k >= 48 && k <= 57) return 'digit' + (k - 48);
  if (k >= 96 && k <= 105) return 'digit' + (k - 96);
  return null;
}

var Nav = (function () {
  'use strict';
  var current = null;

  function visible(el) { return el.offsetParent !== null && !el.classList.contains('disabled'); }
  function root() { return Modal.top() || (Router.top() && Router.top().el) || document.body; }
  function focusables(r) { return U.$$('.f', r).filter(visible); }
  function first(r) {
    r = r || root();
    var pref = U.$('.f.autofocus', r);
    if (pref && visible(pref)) return pref;
    return focusables(r)[0] || null;
  }

  function ensureVisible(el) {
    var scale = App.scale || 1;
    var p = el.parentNode;
    while (p && p !== document.body) {
      if (p.classList && (p.classList.contains('scroll') || p.classList.contains('hscroll'))) {
        var er = el.getBoundingClientRect(), pr = p.getBoundingClientRect();
        /* Scrolling is smooth, so a fast key press arrives while the last scroll is still moving.
           Work in content coordinates and compare with where the scroll is GOING, not where it is now. */
        var now = Date.now();
        if (p.classList.contains('scroll')) {
          var curY = p.__ty != null && now - p.__tyAt < 700 ? p.__ty : p.scrollTop;
          var top = (er.top - pr.top) / scale + p.scrollTop, bot = top + er.height / scale, view = pr.height / scale;
          var mY = Math.min(60, view / 6), ny = curY;
          if (top - mY < curY) ny = top - mY;
          else if (bot + mY > curY + view) ny = bot + mY - view;
          ny = Math.max(0, Math.min(ny, p.scrollHeight - view));
          if (Math.abs(ny - curY) > 0.5) {
            p.style.scrollBehavior = now - (p.__tyAt || 0) < 400 ? 'auto' : '';   // fast / held keys: jump, never lag behind
            p.scrollTop = ny; p.__ty = ny; p.__tyAt = now;
          }
        }
        if (p.classList.contains('hscroll') && window.I18n && I18n.rtl) {
          /* right-to-left rows: browsers disagree on what scrollLeft means here, but in all of them
             a bigger scrollLeft shows content further right, so move by the visible difference */
          var mR = Math.min(60, pr.width / scale / 6) * scale, d = 0;
          if (er.left < pr.left + mR) d = er.left - (pr.left + mR);
          else if (er.right > pr.right - mR) d = er.right - (pr.right - mR);
          if (Math.abs(d) > 0.5) { p.style.scrollBehavior = 'auto'; p.scrollLeft += d / scale; }
        } else if (p.classList.contains('hscroll')) {
          var curX = p.__tx != null && now - p.__txAt < 700 ? p.__tx : p.scrollLeft;
          var left = (er.left - pr.left) / scale + p.scrollLeft, right = left + er.width / scale, vw = pr.width / scale;
          var mX = Math.min(60, vw / 6), nx = curX;
          if (left - mX < curX) nx = left - mX;
          else if (right + mX > curX + vw) nx = right + mX - vw;
          nx = Math.max(0, Math.min(nx, p.scrollWidth - vw));
          if (Math.abs(nx - curX) > 0.5) {
            p.style.scrollBehavior = now - (p.__txAt || 0) < 400 ? 'auto' : '';
            p.scrollLeft = nx; p.__tx = nx; p.__txAt = now;
          }
        }
      }
      p = p.parentNode;
    }
  }

  function focus(el) {
    if (!el) return;
    if (current && current !== el) current.classList.remove('focused');
    current = el;
    el.classList.add('focused');
    var g = el.closest('[data-group]');
    if (g) g.__last = el;
    ensureVisible(el);
    if (el.__onfocus) el.__onfocus(el);
  }

  /* rect of an element without its focus zoom (transform: scale) */
  function baseRect(el) {
    var r = el.getBoundingClientRect(), s = App.scale || 1;
    var w = el.offsetWidth * s, h = el.offsetHeight * s;
    if (!w || !h || (Math.abs(r.width - w) < 1 && Math.abs(r.height - h) < 1)) return r;
    var cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    return { left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2, width: w, height: h };
  }

  function pick(list, cr, dir, cur) {
    var cx = (cr.left + cr.right) / 2, cy = (cr.top + cr.bottom) / 2;
    var best = null, bestScore = Infinity, tol = 6 * (App.scale || 1);
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e === cur) continue;
      var r = baseRect(e);
      if (!r.width && !r.height) continue;
      // only items that are really beyond the current one in that direction
      if (dir === 'right' && r.left < cr.right - tol) continue;
      if (dir === 'left' && r.right > cr.left + tol) continue;
      if (dir === 'down' && r.top < cr.bottom - tol) continue;
      if (dir === 'up' && r.bottom > cr.top + tol) continue;
      var ex = (r.left + r.right) / 2, ey = (r.top + r.bottom) / 2;
      var primary, ov, secondary;
      if (dir === 'right' || dir === 'left') {
        if (dir === 'right' ? ex <= cx + 1 : ex >= cx - 1) continue;
        primary = dir === 'right' ? Math.max(0, r.left - cr.right) : Math.max(0, cr.left - r.right);
        ov = Math.min(r.bottom, cr.bottom) - Math.max(r.top, cr.top);
        secondary = ov > 0 ? 0 : Math.min(Math.abs(r.top - cr.bottom), Math.abs(cr.top - r.bottom));
        primary += Math.abs(ex - cx) * 0.02;
        secondary += Math.abs(ey - cy) * 0.05;
      } else {
        if (dir === 'down' ? ey <= cy + 1 : ey >= cy - 1) continue;
        primary = dir === 'down' ? Math.max(0, r.top - cr.bottom) : Math.max(0, cr.top - r.bottom);
        ov = Math.min(r.right, cr.right) - Math.max(r.left, cr.left);
        secondary = ov > 0 ? 0 : Math.min(Math.abs(r.left - cr.right), Math.abs(cr.left - r.right));
        primary += Math.abs(ey - cy) * 0.02;
        secondary += Math.abs(ex - cx) * 0.05;
      }
      var score = primary + secondary * 3;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  function move(dir) {
    var r = root();
    if (!current || !r.contains(current) || !visible(current)) { focus(first(r)); return true; }
    var list = focusables(r), cur = current, cr = baseRect(cur);
    var g = cur.closest('[data-group]');
    var inG = g ? list.filter(function (e) { return g.contains(e); }) : [];
    var best = g ? pick(inG, cr, dir, cur) : null;
    if (!best) {
      var out = g ? list.filter(function (e) { return !g.contains(e); }) : list;
      best = pick(out, cr, dir, cur);
      if (best) {
        var bg = best.closest('[data-remember]');
        if (bg && bg.__last && bg.__last !== best && bg.contains(bg.__last) && visible(bg.__last)) best = bg.__last;
      }
    }
    if (best) { focus(best); return true; }
    return false;
  }

  function activate() {
    var el = current;
    if (!el || !root().contains(el)) return;
    if (el.hasAttribute('data-kbd')) { Kbd.open(el); return; }
    if (el.tagName === 'INPUT') { el.focus(); return; }
    if (el.__action) el.__action(el);
    else el.click();
  }

  return {
    focus: focus, move: move, first: first, activate: activate,
    current: function () { return current; }, ensureVisible: ensureVisible
  };
})();

/* Bind an action (OK key / click) to an element */
function onOk(el, fn) { el.__action = fn; el.addEventListener('click', function () { Nav.focus(el); fn(el); }); return el; }

var Router = (function () {
  'use strict';
  var stack = [];

  function top() { return stack[stack.length - 1] || null; }

  function push(factory, params) {
    var prev = top();
    if (prev) {
      prev.lastFocus = Nav.current();
      prev.el.classList.add('hidden');
      if (prev.onHide) prev.onHide();
    }
    var inst = factory(params || {});
    stack.push(inst);
    inst.el.classList.add('screen', 'enter');
    U.$('#app').appendChild(inst.el);
    setTimeout(function () { inst.el.classList.remove('enter'); }, 30);
    U.lazyImages(inst.el);
    if (window.App && App.tick) App.tick();
    Nav.focus(inst.initialFocus ? inst.initialFocus() : Nav.first(inst.el));
    if (inst.onShow) inst.onShow(false);
    return inst;
  }

  function pop() {
    var t = stack.pop();
    if (!t) return;
    if (t.destroy) t.destroy();
    t.el.parentNode && t.el.parentNode.removeChild(t.el);
    var p = top();
    if (!p) return;
    p.el.classList.remove('hidden');
    if (p.onShow) p.onShow(true);
    Nav.focus(p.lastFocus && p.el.contains(p.lastFocus) ? p.lastFocus : Nav.first(p.el));
  }

  function back() {
    var t = top();
    if (t && t.onBack && t.onBack() === true) return;
    if (stack.length <= 1) { App.exit(); return; }
    pop();
  }

  function reset(factory, params) {
    while (stack.length) {
      var t = stack.pop();
      if (t.destroy) t.destroy();
      t.el.parentNode && t.el.parentNode.removeChild(t.el);
    }
    return push(factory, params);
  }

  return { push: push, pop: pop, back: back, reset: reset, top: top, size: function () { return stack.length; } };
})();

/* Modal menus and confirm dialogs (navigated with the remote) */
var Modal = (function () {
  'use strict';
  var stack = [];

  function top() { var m = stack[stack.length - 1]; return m ? m.el : null; }

  function open(html, opts) {
    opts = opts || {};
    var prevFocus = Nav.current();
    var el = U.h('<div class="modal-backdrop"><div class="modal ' + (opts.cls || '') + '">' + html + '</div></div>');
    U.$('#modal-layer').appendChild(el);
    var m = { el: el, prevFocus: prevFocus, onClose: opts.onClose, onKey: opts.onKey };
    stack.push(m);
    setTimeout(function () { el.classList.add('show'); }, 10);
    U.lazyImages(el);
    Nav.focus(Nav.first(el));
    return m;
  }

  function close(result) {
    var m = stack.pop();
    if (!m) return;
    m.el.parentNode.removeChild(m.el);
    if (m.prevFocus && document.body.contains(m.prevFocus)) Nav.focus(m.prevFocus);
    if (m.onClose) m.onClose(result);
  }

  /* items: [{label, value, checked, hint}] -> Promise(value|undefined) */
  function menu(title, items, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var html = '<div class="modal-title">' + U.esc(title) + '</div><div class="menu-list scroll" data-group="menu">' +
        items.map(function (it, i) {
          return '<div class="menu-item f' + (it.checked ? ' checked autofocus' : '') + '" data-i="' + i + '">' +
            '<span class="mi-check">' + (it.checked ? U.icon('check') : '') + '</span>' +
            '<span class="mi-label">' + U.esc(it.label) + '</span>' +
            (it.hint ? '<span class="mi-hint">' + U.esc(it.hint) + '</span>' : '') + '</div>';
        }).join('') + '</div>';
      var done = false;
      var m = open(html, { cls: 'menu ' + (opts.cls || ''), onClose: function () { if (!done) resolve(undefined); } });
      U.$$('.menu-item', m.el).forEach(function (el) {
        onOk(el, function () {
          done = true;
          var v = items[+el.getAttribute('data-i')].value;
          close();
          resolve(v);
        });
      });
    });
  }

  function confirm(title, msg, okLabel) {
    return new Promise(function (resolve) {
      var html = '<div class="modal-title">' + U.esc(title) + '</div><div class="modal-msg">' + U.esc(msg) + '</div>' +
        '<div class="modal-btns" data-group="btns"><div class="btn f autofocus" data-v="1">' + U.esc(okLabel || 'OK') + '</div><div class="btn ghost f" data-v="0">Cancel</div></div>';
      var done = false;
      var m = open(html, { cls: 'confirm', onClose: function () { if (!done) resolve(false); } });
      U.$$('.btn', m.el).forEach(function (b) {
        onOk(b, function () { done = true; close(); resolve(b.getAttribute('data-v') === '1'); });
      });
    });
  }

  /* give the top dialog first look at a key (e.g. number keys in the PIN pad) */
  function key(a) { var m = stack[stack.length - 1]; return !!(m && m.onKey && m.onKey(a) === true); }

  return { open: open, close: close, menu: menu, confirm: confirm, top: top, key: key, isOpen: function () { return stack.length > 0; } };
})();
