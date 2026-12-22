/* Markwell case study. Progressive enhancement only: without JavaScript every screen
   group is shown in sequence and the theme and reading-settings buttons stay hidden. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');

  function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }

  /* ---------- Theme ---------- */
  var themeBtn = document.getElementById('theme-toggle');
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function currentTheme() { var t = root.getAttribute('data-theme'); return t || (mq && mq.matches ? 'dark' : 'light'); }
  function syncTheme() {
    var dark = currentTheme() === 'dark';
    themeBtn.textContent = dark ? 'Light theme' : 'Dark theme';
    themeBtn.setAttribute('aria-label', 'Switch to ' + (dark ? 'light' : 'dark') + ' theme');
  }
  if (themeBtn) {
    themeBtn.hidden = false;
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next); set('a11ylens-cs-theme', next); syncTheme();
    });
    if (mq && mq.addEventListener) mq.addEventListener('change', syncTheme);
    syncTheme();
  }

  /* ---------- Reading settings ---------- */
  var SIZES = [1, 1.25, 1.5, 1.75, 2];
  var prefs = {};
  try { prefs = JSON.parse(get('a11ylens-cs-prefs')) || {}; } catch (e) { prefs = {}; }
  var wrap = document.getElementById('prefs');
  var toggle = document.getElementById('prefs-toggle');
  var panel = document.getElementById('prefs-panel');
  var out = document.getElementById('size-out');
  var cls = { spacing: 'spacing', motion: 'reduce-motion' };

  function apply() {
    var i = Math.max(0, Math.min(SIZES.length - 1, prefs.size || 0));
    root.style.setProperty('--scale', SIZES[i]);
    if (out) out.textContent = Math.round(SIZES[i] * 100) + '%';
    Object.keys(cls).forEach(function (k) {
      root.classList.toggle(cls[k], !!prefs[k]);
      var box = document.querySelector('[data-pref="' + k + '"]');
      if (box) box.checked = !!prefs[k];
    });
    document.querySelectorAll('[data-size]').forEach(function (b) {
      var d = Number(b.getAttribute('data-size'));
      b.disabled = (d < 0 && i === 0) || (d > 0 && i === SIZES.length - 1);
    });
  }
  function save() { set('a11ylens-cs-prefs', JSON.stringify(prefs)); apply(); }
  function openPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) { var f = panel.querySelector('button:not([disabled]), input'); if (f) f.focus(); }
  }
  if (wrap && toggle && panel) {
    wrap.hidden = false;
    toggle.addEventListener('click', function () { openPanel(panel.hidden); });
    document.getElementById('prefs-done').addEventListener('click', function () { openPanel(false); toggle.focus(); });
    document.getElementById('prefs-reset').addEventListener('click', function () { prefs = {}; save(); });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { openPanel(false); toggle.focus(); } });
    document.addEventListener('click', function (e) { if (!panel.hidden && !wrap.contains(e.target)) openPanel(false); });
    panel.querySelectorAll('[data-size]').forEach(function (b) {
      b.addEventListener('click', function () {
        prefs.size = Math.max(0, Math.min(SIZES.length - 1, (prefs.size || 0) + Number(b.getAttribute('data-size'))));
        save();
        if (b.disabled) { var o = panel.querySelector('[data-size]:not([disabled])'); if (o) o.focus(); }
      });
    });
    panel.querySelectorAll('[data-pref]').forEach(function (box) {
      box.addEventListener('change', function () { prefs[box.getAttribute('data-pref')] = box.checked; save(); });
    });
  }
  apply();

  /* ---------- Tabs (WAI-ARIA, automatic activation) ---------- */
  document.querySelectorAll('[role="tablist"]').forEach(function (list) {
    list.hidden = false;
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') n = tabs[0];
        else if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    select(tabs[0], false);
  });

  /* ---------- Expand screens (native dialog, focus returns to the opener) ---------- */
  var dlg = document.getElementById('lightbox');
  var dlgImg = document.getElementById('lightbox-img');
  var dlgCap = document.getElementById('lightbox-cap');
  var opener = null;
  if (dlg && typeof dlg.showModal === 'function') {
    document.querySelectorAll('main figure img').forEach(function (img) {
      var frame = img.parentNode;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'zoom-button';
      b.setAttribute('aria-label', 'Expand: ' + img.alt);
      if (img.dataset.scheme) b.setAttribute('data-scheme', img.dataset.scheme);
      frame.insertBefore(b, img);
      b.appendChild(img);
      var hint = document.createElement('span');
      hint.className = 'zoom-hint';
      hint.setAttribute('aria-hidden', 'true');
      hint.textContent = 'Expand screen ↗';
      if (!frame.nextSibling || !frame.nextSibling.classList || !frame.nextSibling.classList.contains('zoom-hint')) frame.parentNode.insertBefore(hint, frame.nextSibling);
      b.addEventListener('click', function () {
        opener = b;
        dlgImg.src = img.currentSrc || img.src;
        dlgImg.alt = img.alt;
        var fig = img.closest('figure');
        var cap = fig ? fig.querySelector(':scope > figcaption') : null;
        dlgCap.textContent = cap ? cap.textContent : '';
        document.documentElement.classList.add('modal-open');
        dlg.showModal();
        document.getElementById('lightbox-close').focus();
      });
    });
    document.getElementById('lightbox-close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { document.documentElement.classList.remove('modal-open'); dlgImg.src = 'data:,'; if (opener) opener.focus(); });
  }

  /* ---------- Chapter timeline: mark the chapter in view ---------- */
  var track = document.querySelector('.cycle-track');
  if (track) {
    var edge = function () {
      var max = track.scrollWidth - track.clientWidth;
      var l = track.scrollLeft > 2, r = track.scrollLeft < max - 2;
      if (max <= 2) track.removeAttribute('data-more');
      else track.setAttribute('data-more', l && r ? 'both' : (l ? 'start' : 'end'));
    };
    track.addEventListener('scroll', edge, { passive: true });
    window.addEventListener('resize', edge);
    if (window.ResizeObserver) new ResizeObserver(edge).observe(track.querySelector('ol') || track);
    edge();
    // Drag to scroll with a mouse; touch and trackpads scroll natively.
    var down = false, moved = false, startX = 0, startLeft = 0;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || track.scrollWidth <= track.clientWidth) return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add('dragging'); }
      if (moved) { track.scrollLeft = startLeft - dx; e.preventDefault(); }
    });
    window.addEventListener('pointerup', function () {
      if (!down) return; down = false;
      setTimeout(function () { track.classList.remove('dragging'); }, 0);
    });
    track.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });
    var drag = function () { track.classList.toggle('can-drag', track.scrollWidth > track.clientWidth + 2); };
    window.addEventListener('resize', drag); drag();
  }
  var links = Array.prototype.slice.call(document.querySelectorAll('.cycle-track a'));
  if ('IntersectionObserver' in window && links.length) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && byId[en.target.id]) {
          links.forEach(function (a) { a.removeAttribute('aria-current'); });
          byId[en.target.id].setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* Move focus to the target section when an in-page link is used. */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function () {
      var t = document.getElementById(a.getAttribute('href').slice(1));
      if (!t) return;
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      window.setTimeout(function () { t.focus({ preventScroll: true }); }, 0);
    });
  });

  /* ---------- Reading progress ---------- */
  var bar = document.createElement('div');
  bar.className = 'reading-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  function progress() { var total = root.scrollHeight - window.innerHeight; bar.style.width = (total > 0 ? 100 * window.scrollY / total : 0) + '%'; }
  window.addEventListener('scroll', progress, { passive: true });
  progress();
})();
