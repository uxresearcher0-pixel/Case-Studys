// A11yLens — side panel keyboard & ARIA layer (UI only; no audit logic).
// Loaded after sidepanel.js. Adds: arrow-key tabs with roving tabindex,
// keyboard-operable expand/collapse controls, pressed states and
// hides decorative glyphs from assistive technology.
(function () {
  "use strict";

  // ---- Tabs: roving tabindex + Arrow/Home/End -------------------------------
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs [role="tab"]'));
  function syncTabs() {
    tabs.forEach(function (t) {
      var on = t.classList.contains("active");
      if (t.getAttribute("aria-selected") !== String(on)) t.setAttribute("aria-selected", String(on));
      var ti = on ? 0 : -1;
      if (t.tabIndex !== ti) t.tabIndex = ti;
      var panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel && panel.hidden === on) panel.hidden = !on;
    });
  }
  if (typeof window.switchTab === "function") {
    var originalSwitch = window.switchTab;
    window.switchTab = function (name) {
      originalSwitch(name);
      syncTabs();
    };
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("keydown", function (e) {
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      else if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === "Home") next = tabs[0];
      else if (e.key === "End") next = tabs[tabs.length - 1];
      if (!next) return;
      e.preventDefault();
      next.click();
      next.focus();
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  });
  syncTabs();

  // ---- Expand / collapse controls -------------------------------------------
  // The card and group chevrons become real buttons. Their click bubbles to the
  // existing header listeners in sidepanel.js, so behaviour is unchanged.
  function labelText(el, sel) {
    var t = el && el.querySelector(sel);
    return t ? t.textContent.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  }
  function asButton(el, expanded, label) {
    if (!el) return;
    if (el.getAttribute("role") !== "button") {
      el.setAttribute("role", "button");
      el.tabIndex = 0;
    }
    var exp = String(expanded);
    if (el.getAttribute("aria-expanded") !== exp) el.setAttribute("aria-expanded", exp);
    if (el.getAttribute("aria-label") !== label) el.setAttribute("aria-label", label);
  }
  function syncDisclosure() {
    syncTabs();
    document.querySelectorAll(".card").forEach(function (card) {
      var chev = card.querySelector(".card-chevron");
      if (!chev) return;
      var open = !card.classList.contains("is-collapsed");
      asButton(chev, open, (open ? "Collapse: " : "Expand: ") + labelText(card, ".title"));
    });
    document.querySelectorAll(".cat-group").forEach(function (grp) {
      var chev = grp.querySelector(".grp-chevron");
      if (!chev) return;
      var open = !grp.classList.contains("group-collapsed");
      asButton(chev, open, (open ? "Collapse group: " : "Expand group: ") + labelText(grp, ".cat-hdr-title"));
      var icon = grp.querySelector(".cat-hdr-left > span:first-child");
      if (icon && !icon.hasAttribute("aria-hidden")) icon.setAttribute("aria-hidden", "true");
    });
    ["grayBtn", "spacingBtn"].forEach(function (id) {
      var b = document.getElementById(id);
      if (!b) return;
      var on = String(b.classList.contains("is-on"));
      if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
    });
    document.querySelectorAll(".cat-chip").forEach(function (c) {
      var on = String(c.classList.contains("active"));
      if (c.getAttribute("aria-pressed") !== on) c.setAttribute("aria-pressed", on);
    });
    var inspect = document.getElementById("inspectEnableChk");
    var bar = document.querySelector(".inspect-bar");
    if (inspect && bar) bar.classList.toggle("is-off", !inspect.checked);
  }

  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (!t || t.getAttribute("role") !== "button" || t.tagName === "BUTTON") return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      t.click();
    }
  });

  // Keep focus on a chevron after its card/group re-renders.
  var pendingFocus = null;
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(".card-chevron, .grp-chevron");
    if (!t) return;
    var card = t.closest("[data-issue-idx]");
    var grp = t.closest(".cat-group");
    pendingFocus = card ? { sel: '[data-issue-idx="' + card.dataset.issueIdx + '"] .card-chevron' }
      : grp ? { title: labelText(grp, ".cat-hdr-title") } : null;
  }, true);

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      syncDisclosure();
      if (pendingFocus) {
        var el = null;
        if (pendingFocus.sel) el = document.querySelector(pendingFocus.sel);
        else document.querySelectorAll(".cat-group").forEach(function (g) {
          if (!el && labelText(g, ".cat-hdr-title") === pendingFocus.title) el = g.querySelector(".grp-chevron");
        });
        if (el && document.activeElement !== el) el.focus({ preventScroll: true });
        pendingFocus = null;
      }
    });
  }
  new MutationObserver(schedule).observe(document.body, {
    subtree: true, childList: true, attributes: true, attributeFilter: ["class"]
  });
  syncDisclosure();
})();
