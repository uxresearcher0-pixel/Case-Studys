/* Markwell case study — progressive enhancement only. Without JS, every screen
   group is shown in sequence and the reading-settings button stays hidden. */
(function () {
  'use strict';
  var body = document.body;
  var STORE = 'mw-case-study-prefs';

  /* ---------- Safe storage ---------- */
  function load() {
    try { return JSON.parse(window.localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function save(p) {
    try { window.localStorage.setItem(STORE, JSON.stringify(p)); } catch (e) { /* storage unavailable */ }
  }

  /* ---------- Reading settings ---------- */
  var prefs = load();
  var prefsWrap = document.getElementById('prefs');
  if (prefsWrap) prefsWrap.hidden = false;
  var SIZES = [1, 1.25, 1.5, 1.75, 2];
  var toggle = document.getElementById('prefs-toggle');
  var panel = document.getElementById('prefs-panel');
  var out = document.getElementById('size-out');
  var classes = { contrast: 'is-contrast', spacing: 'is-spacing', motion: 'is-reduced' };

  function apply() {
    var i = Math.max(0, Math.min(SIZES.length - 1, prefs.size || 0));
    body.style.setProperty('--mw-scale', SIZES[i]);
    body.classList.toggle('is-large', SIZES[i] >= 1.5);
    if (out) out.textContent = Math.round(SIZES[i] * 100) + '%';
    Object.keys(classes).forEach(function (k) {
      body.classList.toggle(classes[k], !!prefs[k]);
      var box = document.querySelector('[data-pref="' + k + '"]');
      if (box) box.checked = !!prefs[k];
    });
    document.querySelectorAll('[data-size]').forEach(function (b) {
      var d = Number(b.getAttribute('data-size'));
      b.disabled = (d < 0 && i === 0) || (d > 0 && i === SIZES.length - 1);
    });
  }

  function openPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) { var first = panel.querySelector('button:not([disabled]), input'); if (first) first.focus(); }
  }

  if (toggle && panel) {
    toggle.addEventListener('click', function () { openPanel(panel.hidden); });
    document.getElementById('prefs-done').addEventListener('click', function () { openPanel(false); toggle.focus(); });
    document.getElementById('prefs-reset').addEventListener('click', function () { prefs = {}; save(prefs); apply(); });
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { openPanel(false); toggle.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!panel.hidden && !panel.contains(e.target) && e.target !== toggle && !toggle.contains(e.target)) openPanel(false);
    });
    panel.querySelectorAll('[data-size]').forEach(function (b) {
      b.addEventListener('click', function () {
        prefs.size = Math.max(0, Math.min(SIZES.length - 1, (prefs.size || 0) + Number(b.getAttribute('data-size'))));
        save(prefs); apply();
        if (b.disabled) { var other = panel.querySelector('[data-size]:not([disabled])'); if (other) other.focus(); }
      });
    });
    panel.querySelectorAll('[data-pref]').forEach(function (box) {
      box.addEventListener('change', function () { prefs[box.getAttribute('data-pref')] = box.checked; save(prefs); apply(); });
    });
  }
  apply();

  /* ---------- Tabs (WAI-ARIA tabs pattern, automatic activation) ---------- */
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
    select(tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0], false);
  });

  /* ---------- Lightbox (native dialog; focus returns to the opener) ---------- */
  var dlg = document.getElementById('lightbox');
  var dlgImg = document.getElementById('lightbox-img');
  var dlgCap = document.getElementById('lightbox-cap');
  var opener = null;
  if (dlg && typeof dlg.showModal === 'function') {
    document.querySelectorAll('.mw-zoom').forEach(function (btn) {
      var img = btn.querySelector('img');
      btn.setAttribute('aria-label', 'Enlarge: ' + (btn.getAttribute('data-caption') || img.alt));
      btn.addEventListener('click', function () {
        opener = btn;
        dlgImg.src = btn.getAttribute('data-full');
        dlgImg.alt = img.alt;
        dlgCap.textContent = btn.getAttribute('data-caption') || '';
        dlg.showModal();
        document.getElementById('lightbox-close').focus();
      });
    });
    document.getElementById('lightbox-close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { dlgImg.src = ''; if (opener) opener.focus(); });
  } else {
    /* No dialog support: each image opens in the same tab instead. */
    document.querySelectorAll('.mw-zoom').forEach(function (btn) {
      btn.addEventListener('click', function () { window.location.href = btn.getAttribute('data-full'); });
    });
  }

  /* ---------- Table of contents: mark the section in view ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll('.mw-toc a'));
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
    }, { rootMargin: '-30% 0px -60% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* Move focus to the target heading's section when a TOC or skip link is used. */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function () {
      var t = document.getElementById(a.getAttribute('href').slice(1));
      if (t && t.tagName !== 'MAIN' && !t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      if (t) window.setTimeout(function () { t.focus({ preventScroll: true }); }, 0);
    });
  });
})();
