(function () {
  if (window.__a11yLensV15Loaded) return;
  window.__a11yLensV15Loaded = true;

  let overlayContainer = null;
  let srBar = null;
  let dockHost = null;
  let dockShadow = null;
  let inspectHost = null;
  let inspectShadow = null;
  let inspectModeActive = false;
  let inspectBlockClick = true;
  let inspectAutoSavePng = false;
  let lastInspectionPayload = null;
  let drawerOpen = false;
  let drawerCollapsed = false;
  let drawerPushPage = false;
  let drawerWidth = 420;
  let pillDismissed = false;
  let lastKnownCount = null;
  let srListenerActive = false;
  let srStyle = "NVDA";
  let srSpeakEnabled = false;
  let srHistory = [];

  try {
    chrome.storage.local.get(["a11ylens_sr_history"], (res) => {
      if (Array.isArray(res.a11ylens_sr_history)) srHistory = res.a11ylens_sr_history;
    });
  } catch (e) {}

  // --- Privacy redaction (v15.2, levels and per-site settings v15.3) -------
  // Levels: "off", "standard" (default) and "strict". Standard drops URL query
  // strings, masks long numbers and email addresses, keeps only opening tags in
  // snippets and blurs form fields in screenshots. Strict also masks page text
  // quoted in findings and blurs all page text in screenshots except the target.
  // Settings live in a11ylens_settings_v1: { redactLevel, sites: { origin: {...} } }.
  let redactLevel = "standard";
  let redactMode = true;
  let autoScanAllowed = false;
  function applySettings(v) {
    const sites = (v && v.sites) || {};
    const site = sites[location.origin] || {};
    let lvl = site.redact || (v && v.redactLevel) || (v && v.redact === false ? "off" : "standard");
    redactLevel = ["off", "standard", "strict"].includes(lvl) ? lvl : "standard";
    redactMode = redactLevel !== "off";
    autoScanAllowed = Boolean(site.autoScan);
    maybeStartAutoScan();
  }
  try {
    chrome.storage.local.get(["a11ylens_settings_v1"], (res) => applySettings(res.a11ylens_settings_v1));
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.a11ylens_settings_v1) applySettings(changes.a11ylens_settings_v1.newValue);
    });
  } catch (e) {}
  function redactText(v) {
    if (!redactMode || typeof v !== "string") return v;
    return v
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
      .replace(/\+?\d[\d ()-]{6,}\d/g, m => (m.replace(/\D/g, "").length >= 7 ? "NNN" : m))
      .replace(/\d{5,}/g, "NNN");
  }
  // Text that may quote the page (summaries, root causes, screen reader text).
  // Strict mode masks quoted page text and element text, keeping lowercase
  // tokens such as attribute values ("email", "button").
  function redactPageText(v) {
    v = redactText(v);
    if (redactLevel !== "strict" || typeof v !== "string") return v;
    return v
      .replace(/(["\u201c])([^"\u201d\n]{1,160})(["\u201d])/g, (m, a, t, b) => (/^[a-z0-9_.:#\/=-]*$/.test(t) ? m : `${a}[text]${b}`))
      .replace(/>([^<>]*[A-Za-z][^<>]*)</g, ">[text]<");
  }
  function redactUrl(u) {
    if (!redactMode) return u;
    try {
      const x = new URL(u);
      const hashRoute = x.hash && x.hash.startsWith("#/") ? x.hash.split("?")[0] : "";
      return redactText(x.origin + x.pathname + hashRoute);
    } catch (e) { return redactText(String(u || "")); }
  }
  function pageHref() { return redactUrl(location.href); }
  function pageRoute() {
    const full = (location.pathname || "/") + (location.search || "") + (location.hash || "");
    if (!redactMode) return full;
    const hashRoute = location.hash && location.hash.startsWith("#/") ? location.hash.split("?")[0] : "";
    return redactText((location.pathname || "/") + hashRoute);
  }
  function redactSnippet(el) {
    const html = (el && el.outerHTML) || "";
    if (!redactMode) return html.slice(0, 240);
    if (redactLevel === "strict") return redactText(`<${(el && el.tagName || "").toLowerCase()}>`);
    const open = (html.match(/^<[^>]*>/) || [""])[0]
      .replace(/\s(value|data-value|title|placeholder|aria-valuetext)="[^"]*"/gi, "")
      .replace(/\shref="([^"?#]*)[^"]*"/gi, ' href="$1"');
    return redactText(open).slice(0, 240);
  }

  function applyShotRedaction(targetEl) {
    if (!redactMode) return;
    ensureHelperStyles();
    document.documentElement.classList.add("__a11ylens_redact_shot__");
    if (redactLevel === "strict") {
      document.documentElement.classList.add("__a11ylens_redact_strict__");
      if (targetEl && targetEl.classList && targetEl !== document.documentElement && targetEl !== document.body) targetEl.classList.add("__a11ylens_keep__");
    }
  }
  function removeShotRedaction() {
    document.documentElement.classList.remove("__a11ylens_redact_shot__", "__a11ylens_redact_strict__");
    document.querySelectorAll(".__a11ylens_keep__").forEach(n => n.classList.remove("__a11ylens_keep__"));
  }

  function saveSrHistory() {
    try {
      chrome.storage.local.set({ a11ylens_sr_history: srHistory.slice(0, 250) });
    } catch (e) {}
  }

  function ensureOverlayContainer() {
    if (overlayContainer && document.body.contains(overlayContainer)) return overlayContainer;
    overlayContainer = document.createElement("div");
    overlayContainer.id = "__a11ylens_overlays__";
    overlayContainer.setAttribute("aria-hidden", "true");
    overlayContainer.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;pointer-events:none;z-index:2147483645;";
    document.body.appendChild(overlayContainer);
    return overlayContainer;
  }

  function clearOverlays() {
    if (overlayContainer) overlayContainer.innerHTML = "";
    document.documentElement.classList.remove("__a11ylens_grayscale__", "__a11ylens_spacing__");
  }

  function ensureHelperStyles() {
    if (document.getElementById("__a11ylens_helper_styles__")) return;
    const st = document.createElement("style");
    st.id = "__a11ylens_helper_styles__";
    st.textContent = `
      html.__a11ylens_grayscale__ { filter: grayscale(100%) !important; }
      html.__a11ylens_spacing__ * {
        line-height: 1.5 !important;
        letter-spacing: 0.12em !important;
        word-spacing: 0.16em !important;
      }
      html.__a11ylens_spacing__ p { margin-bottom: 2em !important; }
      html.__a11ylens_redact_shot__ input:not([type=button]):not([type=submit]):not([type=reset]):not([type=checkbox]):not([type=radio]),
      html.__a11ylens_redact_shot__ textarea,
      html.__a11ylens_redact_shot__ select,
      html.__a11ylens_redact_shot__ [contenteditable="true"],
      html.__a11ylens_redact_shot__ [data-private],
      html.__a11ylens_redact_shot__ [data-phi] { filter: blur(6px) !important; }
      html.__a11ylens_redact_strict__ :is(p, td, th, li, dd, dt, h1, h2, h3, h4, h5, h6, a, button, label, span, figcaption, blockquote, caption, legend, img, svg, video, canvas):not(.__a11ylens_keep__):not(.__a11ylens_keep__ *):not(:has(.__a11ylens_keep__)) { filter: blur(6px) !important; }
    `;
    document.head.appendChild(st);
  }

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.id && el.id.startsWith('__a11ylens')) return false;
    if (srBar && srBar.contains(el)) return false;
    if (overlayContainer && overlayContainer.contains(el)) return false;
    if (dockHost && (el === dockHost || dockHost.contains(el))) return false;
    if (inspectHost && (el === inspectHost || inspectHost.contains(el))) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
    if (el.tagName !== "BODY" && el.tagName !== "HTML" && el.offsetParent === null && cs.position !== "fixed" && cs.position !== "sticky") {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  // --- LIVE DIALOG & POPOVER FOCUS WATCHER (feeds rule 21) ---
  const OVERLAY_SELECTOR = "dialog, [role='dialog'], [role='alertdialog'], [aria-modal='true'], [popover]";
  const overlayWatch = { events: [], shown: new Map(), lastFocus: null, lastPointer: null, lastPointerAt: 0, opened: 0, started: false, focusHistory: [] };

  function isOwnUiNode(el) {
    if (!el || el.nodeType !== 1) return false;
    if ((el.id || "").startsWith("__a11ylens")) return true;
    return Boolean((dockHost && (el === dockHost || dockHost.contains(el))) ||
      (inspectHost && (el === inspectHost || inspectHost.contains(el))) ||
      (overlayContainer && overlayContainer.contains(el)) ||
      (srBar && srBar.contains(el)));
  }
  function isOverlayShown(el) {
    if (el.tagName === "DIALOG" && !el.open) return false;
    if (el.hasAttribute("popover")) { try { if (!el.matches(":popover-open")) return false; } catch (e) {} }
    if (el.getAttribute("aria-hidden") === "true") return false;
    return isVisible(el);
  }
  function overlayKind(el) {
    const role = (el.getAttribute("role") || "").toLowerCase();
    if (el.hasAttribute("popover") && !role) return "popover";
    let modal = el.getAttribute("aria-modal") === "true";
    try { modal = modal || (el.tagName === "DIALOG" && el.matches(":modal")); } catch (e) {}
    if (role === "alertdialog") return "alert dialog";
    return modal ? "modal dialog" : "dialog";
  }
  function describeNode(el) {
    if (!el || el.nodeType !== 1) return "<body>";
    const name = (getAccessibleName(el) || "").slice(0, 40);
    return `<${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}>${name ? ` "${name}"` : ""}`;
  }
  function recordOverlayEvent(ev) {
    ev.at = Date.now();
    ev.desc = describeNode(ev.el);
    if (ev.trigger) ev.triggerDesc = describeNode(ev.trigger);
    overlayWatch.events.push(ev);
    if (overlayWatch.events.length > 40) overlayWatch.events.shift();
  }
  function checkOverlayOpened(el) {
    if (!isOverlayShown(el)) return;
    const kind = overlayKind(el);
    if (kind === "popover") return;
    const ae = document.activeElement;
    if (!(ae && el.contains(ae))) recordOverlayEvent({ type: "focus-not-moved", el, kind });
  }
  function checkOverlayClosed(el, rec) {
    if (!rec.hadFocus) return;
    const ae = document.activeElement;
    const kind = rec.kind || overlayKind(el);
    const onBody = !ae || ae === document.body || ae === document.documentElement;
    const trig = rec.trigger;
    if (trig && trig.isConnected && ae && (ae === trig || trig.contains(ae))) return;
    if (onBody) { recordOverlayEvent({ type: "focus-not-returned", el, kind, trigger: trig, landed: "the top of the page (<body>)" }); return; }
    if (Date.now() - overlayWatch.lastPointerAt < 800 && !el.contains(overlayWatch.lastPointer)) return;
    recordOverlayEvent({ type: "focus-moved-elsewhere", el, kind, trigger: trig, landed: describeNode(ae) });
  }
  function scanOverlays() {
    const now = new Set();
    document.querySelectorAll(OVERLAY_SELECTOR).forEach(el => { if (!isOwnUiNode(el) && isOverlayShown(el)) now.add(el); });
    now.forEach(el => {
      if (overlayWatch.shown.has(el)) return;
      const before = overlayWatch.focusHistory.slice().reverse().find(n => n && n.isConnected && !el.contains(n) && n !== document.body);
      const trigger = before || (overlayWatch.lastPointer && !el.contains(overlayWatch.lastPointer) ? overlayWatch.lastPointer : null);
      overlayWatch.shown.set(el, { trigger, hadFocus: el.contains(document.activeElement), kind: overlayKind(el) });
      overlayWatch.opened++;
      setTimeout(() => {
        const rec = overlayWatch.shown.get(el);
        if (rec && el.contains(document.activeElement)) rec.hadFocus = true;
        checkOverlayOpened(el);
      }, 400);
    });
    [...overlayWatch.shown.keys()].forEach(el => {
      if (now.has(el)) return;
      const rec = overlayWatch.shown.get(el);
      overlayWatch.shown.delete(el);
      setTimeout(() => checkOverlayClosed(el, rec), 400);
    });
  }
  function startOverlayWatch() {
    if (overlayWatch.started || !document.documentElement) return;
    overlayWatch.started = true;
    let pending = null;
    const queue = () => { if (pending) return; pending = setTimeout(() => { pending = null; try { scanOverlays(); } catch (e) {} }, 120); };
    document.addEventListener("focusin", e => {
      const t = e.target;
      if (isOwnUiNode(t)) return;
      let inside = false;
      overlayWatch.shown.forEach((rec, el) => { if (el.contains(t)) { rec.hadFocus = true; inside = true; } });
      if (!inside) overlayWatch.lastFocus = t;
      overlayWatch.focusHistory.push(t);
      if (overlayWatch.focusHistory.length > 6) overlayWatch.focusHistory.shift();
    }, true);
    document.addEventListener("pointerdown", e => {
      const t = e.target && e.target.closest ? e.target.closest("a[href], button, [role='button'], input, select, textarea, [tabindex]") : null;
      if (t && !isOwnUiNode(t)) { overlayWatch.lastPointer = t; overlayWatch.lastPointerAt = Date.now(); }
    }, true);
    document.addEventListener("toggle", queue, true);
    new MutationObserver(queue).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["open", "class", "style", "hidden", "aria-hidden", "aria-modal", "role", "popover"] });
    scanOverlays();
  }

  function getCssSelector(el) {
    if (!el || el.nodeType !== 1) return "";
    if (el.id) return "#" + el.id;
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === "string" && el.className.trim()
      ? "." + el.className.trim().split(/\s+/).filter(c => !c.startsWith("__a11ylens")).slice(0, 2).join(".")
      : "";
    return tag + cls;
  }

  function getDomPath(el) {
    if (!el || el.nodeType !== 1) return "";
    const parts = [];
    let cur = el;
    let depth = 0;
    while (cur && cur.nodeType === 1 && cur !== document.body && depth < 5) {
      let seg = cur.tagName.toLowerCase();
      if (cur.id) {
        seg += "#" + cur.id;
        parts.unshift(seg);
        break;
      }
      if (typeof cur.className === "string" && cur.className.trim()) {
        const c = cur.className.trim().split(/\s+/)[0];
        if (c && !c.startsWith("__a11ylens")) seg += "." + c;
      } else if (cur.parentElement) {
        const sibs = [...cur.parentElement.children].filter(x => x.tagName === cur.tagName);
        if (sibs.length > 1) seg += `:nth-of-type(${sibs.indexOf(cur) + 1})`;
      }
      parts.unshift(seg);
      cur = cur.parentElement;
      depth++;
    }
    return parts.join(" > ") || (el.tagName ? el.tagName.toLowerCase() : "document");
  }

  function getUniqueSelector(el) {
    if (!el || el.nodeType !== 1) return "document";
    if (el === document.documentElement) return "html";
    if (el === document.body) return "body";
    if (el.id) {
      const idSel = "#" + CSS.escape(el.id);
      try {
        if (document.querySelectorAll(idSel).length === 1) return idSel;
      } catch (e) {}
    }
    const tag = el.tagName.toLowerCase();
    for (const attr of ["data-testid", "data-cy", "data-qa", "name", "aria-label"]) {
      const v = el.getAttribute(attr);
      if (v && v.trim() && v.length < 64) {
        const attrSel = `${tag}[${attr}="${CSS.escape(v.trim())}"]`;
        try {
          if (document.querySelectorAll(attrSel).length === 1) return attrSel;
        } catch (e) {}
      }
    }
    const segments = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      if (cur.id) {
        const idSel = "#" + CSS.escape(cur.id);
        try {
          if (document.querySelectorAll(idSel).length === 1) {
            segments.unshift(idSel);
            break;
          }
        } catch (e) {}
      }
      let seg = cur.tagName.toLowerCase();
      if (cur !== document.body && cur.parentElement) {
        const idx = [...cur.parentElement.children].indexOf(cur) + 1;
        seg += `:nth-child(${idx})`;
      }
      segments.unshift(seg);
      const candidate = segments.join(" > ");
      try {
        if (document.querySelectorAll(candidate).length === 1) return candidate;
      } catch (e) {}
      if (cur === document.body) break;
      cur = cur.parentElement;
    }
    return segments.join(" > ") || tag;
  }

  function getXPath(el) {
    if (!el || el.nodeType !== 1) return "/";
    if (el === document.documentElement) return "/html";
    if (el === document.body) return "/html/body";
    if (el.id) {
      try {
        if (document.querySelectorAll("#" + CSS.escape(el.id)).length === 1) {
          return `//*[@id="${el.id}"]`;
        }
      } catch (e) {}
    }
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.id && cur !== el) {
        try {
          if (document.querySelectorAll("#" + CSS.escape(cur.id)).length === 1) {
            parts.unshift(`//*[@id="${cur.id}"]`);
            return parts.join("/");
          }
        } catch (e) {}
      }
      const tag = cur.tagName.toLowerCase();
      if (cur.parentElement) {
        const sameTagSibs = [...cur.parentElement.children].filter(x => x.tagName === cur.tagName);
        const pos = sameTagSibs.indexOf(cur) + 1;
        parts.unshift(sameTagSibs.length > 1 ? `${tag}[${pos}]` : tag);
      } else {
        parts.unshift(tag);
      }
      cur = cur.parentElement;
    }
    return "/" + parts.join("/");
  }

  function getUiRegion(el) {
    if (!el || el.nodeType !== 1 || el === document.documentElement || el === document.body) {
      return "Document / Global Level";
    }
    if (el.closest("dialog, [role='dialog'], [role='alertdialog']")) return "Modal / Dialog (<dialog>)";
    if (el.closest("header, [role='banner']")) return "Header / Banner (<header>)";
    if (el.closest("nav, [role='navigation']")) return "Navigation (<nav>)";
    if (el.closest("form, [role='form'], [role='search']")) return "Form / Search (<form>)";
    if (el.closest("aside, [role='complementary']")) return "Sidebar / Complementary (<aside>)";
    if (el.closest("footer, [role='contentinfo']")) return "Footer (<footer>)";
    if (el.closest("main, [role='main']")) return "Main Content (<main>)";
    return "Page Body / Unlandmarked Section";
  }

  function classifySrCategory(text, roleHint) {
    const t = String(text || "").toLowerCase();
    const r = String(roleHint || "").toLowerCase();
    if (t.includes("[non-action") || t.includes("clickable") || t.includes("(unlabeled)")) {
      return "Warnings (Clickable / Unlabeled)";
    }
    if (r === "heading" || t.includes("heading") || /level [1-6]/.test(t)) {
      return "Headings (H1–H6)";
    }
    if (["textbox", "searchbox", "combobox", "listbox", "checkbox", "radio", "switch", "slider", "spinbutton"].includes(r) || /(edit|combobox|checkbox|radio)/.test(t)) {
      return "Forms & Inputs";
    }
    if (["button", "link", "tab", "menuitem"].includes(r) || /(button|link|tab)/.test(t)) {
      return "Buttons & Links";
    }
    if (["list", "listitem", "table"].includes(r) || /(list|out of list|table)/.test(t)) {
      return "Lists & Tables";
    }
    return "Document & Landmarks";
  }

  function getUiLocation(el) {
    if (!el || el.nodeType !== 1 || el === document.documentElement || el === document.body) {
      return "Document / Page Level";
    }
    const landmarkEl = el.closest("nav, main, header, footer, aside, form, section, dialog, [role='navigation'], [role='main'], [role='banner'], [role='contentinfo'], [role='dialog'], [role='region'], [role='search']");
    let lmDesc = "Body";
    if (landmarkEl) {
      const lmTag = landmarkEl.tagName.toLowerCase();
      const lmId = landmarkEl.id ? `#${landmarkEl.id}` : "";
      const lmAria = landmarkEl.getAttribute("aria-label") ? ` "${landmarkEl.getAttribute("aria-label").trim()}"` : "";
      lmDesc = `<${lmTag}${lmId}${lmAria}>`;
    }

    // Find nearest contextual heading inside ancestor card/section
    let headingCtx = "";
    let probe = el;
    let steps = 0;
    while (probe && probe !== document.body && steps < 5) {
      if (/^H[1-6]$/.test(probe.tagName)) {
        headingCtx = (probe.innerText || "").replace(/\s+/g, " ").trim().slice(0, 36);
        break;
      }
      const prevH = probe.parentElement ? probe.parentElement.querySelector("h1, h2, h3, h4, h5, h6") : null;
      if (prevH && (prevH.innerText || "").trim()) {
        headingCtx = (prevH.innerText || "").replace(/\s+/g, " ").trim().slice(0, 36);
        break;
      }
      probe = probe.parentElement;
      steps++;
    }

    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + window.scrollX);
    const y = Math.round(r.top + window.scrollY);
    const w = Math.round(r.width);
    const h = Math.round(r.height);
    const secPart = headingCtx ? ` → "${headingCtx}"` : "";
    return `${lmDesc}${secPart} @ (x:${x}, y:${y}, ${w}×${h}px)`;
  }

  function getAccessibleNameInfo(el) {
    if (!el || el.nodeType !== 1) return { name: "", source: "none" };
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel && ariaLabel.trim()) return { name: ariaLabel.trim(), source: "aria-label" };

    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const parts = labelledBy.split(/\s+/).map(id => {
        const ref = document.getElementById(id);
        return ref ? (ref.innerText || ref.textContent || "").trim() : "";
      }).filter(Boolean);
      if (parts.length) return { name: parts.join(" "), source: "aria-labelledby" };
    }

    if (el.id) {
      const lbls = [...document.querySelectorAll(`label[for="${CSS.escape(el.id)}"]`)];
      const txt = lbls.map(l => (l.innerText || l.textContent || "").trim()).filter(Boolean).join(" ");
      if (txt) return { name: txt, source: "label[for]" };
    }

    const parentLabel = el.closest("label");
    if (parentLabel) {
      const clone = parentLabel.cloneNode(true);
      clone.querySelectorAll("input, select, textarea").forEach(n => n.remove());
      const txt = (clone.textContent || "").trim();
      if (txt) return { name: txt, source: " wrapping <label>" };
    }

    if (el.tagName === "IMG" && el.hasAttribute("alt")) {
      return { name: el.getAttribute("alt").trim(), source: "alt" };
    }

    if (el.tagName === "INPUT" && ["button", "submit", "reset"].includes((el.type || "").toLowerCase())) {
      const v = (el.value || "").trim();
      if (v) return { name: v, source: "value" };
    }

    const svgTitle = el.querySelector && el.querySelector("svg title");
    if (svgTitle && svgTitle.textContent.trim()) {
      return { name: svgTitle.textContent.trim(), source: "svg <title>" };
    }

    const imgInside = el.querySelector && el.querySelector("img[alt]");
    if (imgInside && imgInside.getAttribute("alt").trim()) {
      const comb = ((el.innerText || "").trim() + " " + imgInside.getAttribute("alt").trim()).trim();
      if (comb) return { name: comb.slice(0, 100), source: "innerText + img[alt]" };
    }

    if (el.tagName === "TABLE") {
      const cap = el.querySelector("caption");
      if (cap && (cap.innerText || "").trim()) return { name: cap.innerText.trim().slice(0, 100), source: "<caption>" };
    }
    if (el.tagName === "FIELDSET") {
      const leg = el.querySelector("legend");
      if (leg && (leg.innerText || "").trim()) return { name: leg.innerText.trim().slice(0, 100), source: "<legend>" };
    }

    const authorOnlyTags = new Set(["INPUT", "SELECT", "TEXTAREA", "NAV", "MAIN", "HEADER", "FOOTER", "ASIDE", "SECTION", "FORM", "UL", "OL", "DL", "TABLE", "TBODY", "THEAD", "TR", "DIV", "ARTICLE", "DIALOG"]);
    const explicitRole = (el.getAttribute("role") || "").trim().toLowerCase();
    const contentAllowedRoles = new Set(["button", "link", "heading", "cell", "gridcell", "columnheader", "rowheader", "listitem", "menuitem", "option", "radio", "checkbox", "switch", "tab", "tooltip", "treeitem"]);

    if (!authorOnlyTags.has(el.tagName) || contentAllowedRoles.has(explicitRole)) {
      const inner = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
      if (inner) return { name: inner.slice(0, 100), source: "textContent" };
    }

    if (el.getAttribute("title") && el.getAttribute("title").trim()) {
      return { name: el.getAttribute("title").trim(), source: "title" };
    }
    if (el.getAttribute("placeholder") && el.getAttribute("placeholder").trim()) {
      return { name: el.getAttribute("placeholder").trim(), source: "placeholder" };
    }
    return { name: "", source: "none" };
  }

  function getAccessibleName(el) {
    return getAccessibleNameInfo(el).name;
  }

  function getEffectiveRole(el) {
    const explicit = el.getAttribute("role");
    if (explicit) return explicit.trim().split(/\s+/)[0].toLowerCase();
    const tag = el.tagName.toLowerCase();
    if (tag === "a" && el.hasAttribute("href")) return "link";
    if (tag === "button") return "button";
    if (tag === "select") return el.multiple || el.size > 1 ? "listbox" : "combobox";
    if (tag === "textarea") return "textbox";
    if (tag === "input") {
      const t = (el.getAttribute("type") || "text").toLowerCase();
      if (["button", "submit", "reset"].includes(t)) return "button";
      if (t === "checkbox") return "checkbox";
      if (t === "radio") return "radio";
      if (t === "range") return "slider";
      if (t === "number") return "spinbutton";
      if (t === "search") return "searchbox";
      return "textbox";
    }
    if (/^h[1-6]$/.test(tag)) return "heading";
    if (tag === "img") return "graphic";
    if (tag === "hr") return "separator";
    if (tag === "header") return el.closest("article, section, main, aside, nav") ? "generic" : "banner";
    if (tag === "nav") return "navigation";
    if (tag === "main") return "main";
    if (tag === "footer") return el.closest("article, section, main, aside, nav") ? "generic" : "contentinfo";
    if (tag === "aside") return "complementary";
    if (tag === "form") return getAccessibleName(el) ? "form" : "generic";
    if (tag === "section") return getAccessibleName(el) ? "region" : "generic";
    if (tag === "ul" || tag === "ol") return "list";
    if (tag === "li") return "listitem";
    if (tag === "table") return "table";
    if (tag === "dialog") return "dialog";
    return tag;
  }

  function getActionHint(el) {
    const role = getEffectiveRole(el);
    if (role === "link") return "Enter → Navigate";
    if (role === "button") return "Enter / Space → Activate";
    if (role === "checkbox" || role === "radio" || role === "switch") return "Space → Toggle";
    if (role === "combobox" || role === "listbox") return "Enter / Alt+↓ → Expand";
    if (role === "textbox" || role === "searchbox") return "Type text";
    if (role === "tab") return "Arrow Keys → Switch Tab";
    return "Tab / Focus";
  }

  function hasOwnClickableCue(el) {
    if (!el || el.nodeType !== 1) return { clickable: false, reason: "" };
    if (el.hasAttribute("onclick") || typeof el.onclick === "function") {
      return { clickable: true, reason: "inline onclick handler" };
    }
    const fwAttrs = ["ng-click", "@click", "v-on:click", "data-action", "data-toggle", "data-bs-toggle"];
    for (const a of fwAttrs) {
      if (el.hasAttribute(a)) return { clickable: true, reason: `${a} attribute` };
    }
    const cs = getComputedStyle(el);
    if (cs.cursor === "pointer") {
      const pCs = el.parentElement ? getComputedStyle(el.parentElement) : null;
      if (!pCs || pCs.cursor !== "pointer") {
        return { clickable: true, reason: "CSS cursor: pointer" };
      }
    }
    return { clickable: false, reason: "" };
  }

  function generateSrScript(el, style) {
    if (!el || el === document.body || el === document.documentElement) return "";
    const role = getEffectiveRole(el);
    const name = getAccessibleName(el) || "(unlabeled)";
    const states = [];

    const interactiveRoles = new Set(["button", "link", "checkbox", "radio", "switch", "combobox", "listbox", "textbox", "searchbox", "tab", "menuitem", "option", "slider", "spinbutton"]);
    if (!interactiveRoles.has(role) && hasOwnClickableCue(el).clickable) {
      states.push("clickable");
    }

    if (role === "link") {
      const href = el.getAttribute("href") || "";
      if (href.startsWith("#")) states.push("same page");
      if (el.getAttribute("target") === "_blank") states.push("opens new window");
    }

    if (el.disabled || el.getAttribute("aria-disabled") === "true") states.push("unavailable");
    if (el.required || el.getAttribute("aria-required") === "true") states.push("required");
    if (el.getAttribute("aria-invalid") === "true") states.push("invalid entry");

    const exp = el.getAttribute("aria-expanded");
    if (exp === "true") states.push("expanded");
    else if (exp === "false") states.push("collapsed");

    if (el.tagName === "INPUT" && (el.type === "checkbox" || el.type === "radio")) {
      states.push(el.checked ? "checked" : "not checked");
    } else if (el.getAttribute("aria-checked") === "true") states.push("checked");
    else if (el.getAttribute("aria-checked") === "false") states.push("not checked");

    if (el.getAttribute("aria-selected") === "true") states.push("selected");
    if (el.getAttribute("aria-pressed") === "true") states.push("pressed");
    if (el.getAttribute("aria-current")) states.push(`current (${el.getAttribute("aria-current")})`);

    if ((el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "reset"].includes((el.type || "").toLowerCase())) || el.tagName === "TEXTAREA") {
      if (el.value) states.push(redactMode ? `value "[redacted]"` : `value "${el.value.slice(0, 40)}"`);
      else states.push("blank");
    }
    if (el.tagName === "SELECT" && el.selectedOptions && el.selectedOptions[0]) {
      states.push(`"${el.selectedOptions[0].text.trim()}"`);
    }

    const headingLevel = /^H[1-6]$/.test(el.tagName)
      ? `level ${el.tagName[1]}`
      : (role === "heading" && el.getAttribute("aria-level") ? `level ${el.getAttribute("aria-level")}` : "");

    const landmarkSet = new Set(["banner", "navigation", "main", "complementary", "contentinfo", "form", "region", "search"]);
    const roleLabel = (role === "textbox" || role === "searchbox")
      ? "edit"
      : (landmarkSet.has(role) ? `${role} landmark` : role);
    const displayName = (landmarkSet.has(role) && name === "(unlabeled)") ? "(unlabeled)" : name;

    if (style === "JAWS") return [displayName, roleLabel, headingLevel, ...states].filter(Boolean).join(", ");
    return [displayName, roleLabel, headingLevel, ...states].filter(Boolean).join("  •  ");
  }

  // --- FULL-PAGE NVDA / JAWS VIRTUAL BUFFER TRANSCRIPT ---
  function generateFullPageTranscript(style) {
    const useStyle = style || srStyle || "NVDA";
    const out = [];
    const sep = useStyle === "JAWS" ? ", " : "  •  ";

    out.push({
      time: new Date().toLocaleTimeString(),
      url: pageHref(),
      style: useStyle,
      selector: "document <title>",
      srCategory: "Document & Landmarks",
      text: `${document.title || "Untitled Page"}${sep}document`
    });

    const landmarkRoles = new Set(["banner", "navigation", "main", "complementary", "contentinfo", "form", "region", "search"]);
    const visited = new Set();

    function walk(node) {
      if (!node || node.nodeType !== 1) return;
      if (visited.has(node)) return;
      if (node.getAttribute("aria-hidden") === "true") return;
      if (!isVisible(node) && node !== document.body) return;
      visited.add(node);

      const role = getEffectiveRole(node);
      const tag = node.tagName.toLowerCase();

      if (landmarkRoles.has(role)) {
        const lmName = getAccessibleNameInfo(node);
        const prefix = (lmName.source !== "textContent" && lmName.name) ? `${lmName.name} ` : "";
        out.push({
          time: new Date().toLocaleTimeString(),
          url: pageHref(),
          style: useStyle,
          selector: getCssSelector(node),
          srCategory: "Document & Landmarks",
          text: `${prefix}${role} landmark`
        });
      }

      if (role === "list") {
        const items = [...node.children].filter(c => c.tagName === "LI" || c.getAttribute("role") === "listitem");
        out.push({
          time: new Date().toLocaleTimeString(),
          url: pageHref(),
          style: useStyle,
          selector: getCssSelector(node),
          srCategory: "Lists & Tables",
          text: `list${sep}with ${items.length} item${items.length === 1 ? "" : "s"}`
        });
        items.forEach(walk);
        out.push({
          time: new Date().toLocaleTimeString(),
          url: pageHref(),
          style: useStyle,
          selector: getCssSelector(node),
          srCategory: "Lists & Tables",
          text: `out of list`
        });
        return;
      }

      const atomicRoles = new Set(["heading", "button", "link", "textbox", "searchbox", "combobox", "listbox", "checkbox", "radio", "switch", "graphic", "separator", "tab"]);
      if (atomicRoles.has(role)) {
        const line = generateSrScript(node, useStyle);
        if (line) {
          out.push({
            time: new Date().toLocaleTimeString(),
            url: pageHref(),
            style: useStyle,
            selector: getCssSelector(node),
            srCategory: classifySrCategory(line, role),
            text: line
          });
        }
        return;
      }

      const clickCue = hasOwnClickableCue(node);
      if (clickCue.clickable && node.children.length <= 3) {
        const txt = (node.innerText || "").replace(/\s+/g, " ").trim().slice(0, 90);
        if (txt) {
          out.push({
            time: new Date().toLocaleTimeString(),
            url: pageHref(),
            style: useStyle,
            selector: getCssSelector(node),
            srCategory: "Warnings (Clickable / Unlabeled)",
            text: `clickable${sep}${txt}  [non-action <${tag}>]`
          });
        }
      }

      for (const child of node.children) {
        walk(child);
        if (out.length >= 220) break;
      }
    }

    walk(document.body);
    srHistory = [...out, ...srHistory].slice(0, 250);
    saveSrHistory();
    return { count: out.length, entries: out };
  }

  // --- LIVE FLOATING SR SCRIPT BAR ---
  function ensureSrBar() {
    if (srBar && document.body.contains(srBar)) return srBar;
    srBar = document.createElement("div");
    srBar.id = "__a11ylens_sr_viewer__";
    srBar.setAttribute("aria-hidden", "true");
    srBar.style.cssText = `
      position: fixed;
      bottom: 12px;
      left: 50%;
      transform: translateX(-50%);
      width: 96vw;
      max-width: 1400px;
      min-width: 360px;
      background: #fbfbfc;
      color: #33373d;
      border: 1px solid #dde1e5;
      border-radius: 12px;
      padding: 12px 16px;
      font: 14px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 8px 24px rgba(40,48,56,0.16);
      z-index: 2147483647;
      display: flex;
      align-items: center;
      gap: 14px;
    `;
    srBar.innerHTML = `
      <span id="__a11ylens_sr_badge__" style="background:#edf1f5;color:#34495a;font-weight:800;font-size:12px;padding:2px 10px;border-radius:999px;white-space:nowrap;">${srStyle} SCRIPT</span>
      <span id="__a11ylens_sr_text__" style="flex:1;font-weight:600;word-break:break-word;">Press Tab to inspect live screen reader output... (auto-saved to SR Log)</span>
      <span id="__a11ylens_sr_count__" style="font-size:12px;color:#636a72;white-space:nowrap;">${srHistory.length} saved</span>
      <button id="__a11ylens_sr_copy__" type="button" style="background:#fbfbfc;border:1px solid #858c94;color:#33373d;border-radius:6px;min-height:28px;padding:0 10px;cursor:pointer;font-size:12px;font-weight:700;">Copy</button>
      <button id="__a11ylens_sr_close__" type="button" aria-label="Close" style="background:transparent;border:1px solid #858c94;color:#33373d;border-radius:6px;min-height:28px;min-width:28px;padding:0 8px;cursor:pointer;font-size:12px;font-weight:700;">✕</button>
    `;
    document.body.appendChild(srBar);
    srBar.querySelector("#__a11ylens_sr_copy__").addEventListener("click", () => {
      const txt = document.getElementById("__a11ylens_sr_text__").textContent;
      navigator.clipboard.writeText(txt).catch(() => {});
      const btn = srBar.querySelector("#__a11ylens_sr_copy__");
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = "Copy"), 1200);
    });
    srBar.querySelector("#__a11ylens_sr_close__").addEventListener("click", () => {
      toggleSrViewer(false, srStyle, srSpeakEnabled);
    });
    return srBar;
  }

  function announceToSrViewer(el) {
    if (!srListenerActive || !el) return;
    if (srBar && srBar.contains(el)) return;
    const text = generateSrScript(el, srStyle);
    if (!text) return;
    ensureSrBar();
    const badge = document.getElementById("__a11ylens_sr_badge__");
    const txt = document.getElementById("__a11ylens_sr_text__");
    const cnt = document.getElementById("__a11ylens_sr_count__");
    if (badge) badge.textContent = `${srStyle} STYLE · ESTIMATED`;
    if (txt) txt.textContent = text;

    srHistory.unshift({
      time: new Date().toLocaleTimeString(),
      url: pageHref(),
      style: srStyle,
      selector: redactText(getCssSelector(el)),
      srCategory: classifySrCategory(text, getEffectiveRole(el)),
      text: redactPageText(text)
    });
    if (srHistory.length > 250) srHistory.pop();
    saveSrHistory();
    if (cnt) cnt.textContent = `${srHistory.length} saved`;

    if (srSpeakEnabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/•/g, ", "));
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    }
  }

  function onFocusIn(e) { announceToSrViewer(e.target); }
  function onChangeOrClick(e) {
    setTimeout(() => announceToSrViewer(document.activeElement || e.target), 40);
  }

  function toggleSrViewer(enable, style, speak) {
    srStyle = style || srStyle;
    srSpeakEnabled = Boolean(speak);
    srListenerActive = Boolean(enable);

    if (srListenerActive) {
      ensureSrBar();
      document.addEventListener("focusin", onFocusIn, true);
      document.addEventListener("change", onChangeOrClick, true);
      const docTitleText = document.title ? `${document.title}  •  document` : "Untitled document";
      const h1El = document.querySelector("h1");
      const h1Text = h1El && (h1El.innerText || "").trim()
        ? `  |  ${h1El.innerText.trim().slice(0, 60)}  •  heading  •  level 1`
        : "";
      const badge = document.getElementById("__a11ylens_sr_badge__");
      const txt = document.getElementById("__a11ylens_sr_text__");
      if (badge) badge.textContent = `${srStyle} STYLE · ESTIMATED · PAGE TITLE`;
      if (txt) txt.textContent = docTitleText + h1Text;
      srHistory.unshift({
        time: new Date().toLocaleTimeString(),
        url: pageHref(),
        style: srStyle,
        selector: "document <title>",
        srCategory: "Document & Landmarks",
        text: redactPageText(docTitleText + h1Text)
      });
      if (srHistory.length > 250) srHistory.pop();
      saveSrHistory();
      if (document.activeElement && document.activeElement !== document.body) {
        setTimeout(() => announceToSrViewer(document.activeElement), 800);
      }
    } else {
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("change", onChangeOrClick, true);
      if (srBar) { srBar.remove(); srBar = null; }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
    return { active: srListenerActive, style: srStyle, speak: srSpeakEnabled, history: srHistory };
  }

  function getFocusableElements() {
    const selector = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
    const raw = [...document.querySelectorAll(selector)].filter(el => isVisible(el) && !el.disabled);
    return raw.map((el, domIdx) => {
      const tiAttr = el.getAttribute("tabindex");
      const ti = tiAttr !== null ? parseInt(tiAttr, 10) : 0;
      return { el, domIdx, ti: isNaN(ti) ? 0 : ti };
    }).sort((a, b) => {
      if (a.ti > 0 && b.ti > 0) return a.ti - b.ti || a.domIdx - b.domIdx;
      if (a.ti > 0) return -1;
      if (b.ti > 0) return 1;
      return a.domIdx - b.domIdx;
    }).map(x => x.el);
  }

  // --- ALPHA-COMPOSITED COLOR & ACCESSIBLE HEX SOLVER ---
  function parseRgb(str) {
    const m = str && str.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return { r: Math.round(+m[1]), g: Math.round(+m[2]), b: Math.round(+m[3]), a: m[4] === undefined ? 1 : +m[4] };
  }

  function blendColors(fg, bg) {
    const a = Math.max(0, Math.min(1, fg.a));
    return {
      r: Math.round(fg.r * a + bg.r * (1 - a)),
      g: Math.round(fg.g * a + bg.g * (1 - a)),
      b: Math.round(fg.b * a + bg.b * (1 - a)),
      a: 1
    };
  }

  function rgbToHex(c) {
    const h = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return `#${h(c.r)}${h(c.g)}${h(c.b)}`.toUpperCase();
  }

  function luminance({ r, g, b }) {
    const s = [r, g, b].map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
  }

  function contrastRatio(c1, c2) {
    const l1 = luminance(c1), l2 = luminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function getEffectiveBg(el) {
    const layers = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const bg = parseRgb(getComputedStyle(cur).backgroundColor);
      if (bg && bg.a > 0) {
        layers.unshift(bg);
        if (bg.a >= 0.99) break;
      }
      cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (const layer of layers) {
      base = blendColors(layer, base);
    }
    return base;
  }

  function suggestAccessibleColor(fg, bg, targetRatio) {
    const bgLum = luminance(bg);
    const darken = bgLum > 0.18;
    let best = darken ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
    let lo = 0, hi = 1;
    for (let step = 0; step < 18; step++) {
      const t = (lo + hi) / 2;
      const cand = darken
        ? { r: fg.r * (1 - t), g: fg.g * (1 - t), b: fg.b * (1 - t) }
        : { r: fg.r + (255 - fg.r) * t, g: fg.g + (255 - fg.g) * t, b: fg.b + (255 - fg.b) * t };
      if (contrastRatio(cand, bg) >= targetRatio) {
        best = cand;
        hi = t;
      } else {
        lo = t;
      }
    }
    return rgbToHex(best);
  }

  // --- DEEP DIAGNOSTIC AUDIT ENGINE ---
  function runAudit(preserveOverlays) {
    if (!preserveOverlays) clearOverlays();
    const issues = [];
    const elementsMap = [];
    const allNodes = document.querySelectorAll("*");

    function addIssue(el, data) {
      const idx = issues.length;
      const targetEl = el && el.nodeType === 1 ? el : document.body;
      elementsMap.push(targetEl);
      issues.push({
        idx,
        ruleId: data.ruleId,
        standard: data.standard || "WCAG 2.2 / axe-core",
        pour: data.pour || "Robust",
        category: data.category || "ARIA & Semantics",
        summary: redactPageText(data.summary),
        description: redactPageText(data.description),
        wcag: data.wcag,
        level: data.level,
        severity: data.severity,
        confidence: data.confidence || "High",
        verdict: data.verdict,
        vpatImpact: data.vpatImpact || (data.verdict.includes("Valid") ? `Downgrades WCAG ${data.wcag} to Partially Supports` : `Advisory — Does not downgrade VPAT`),
        explanation: redactPageText(data.explanation),
        rootCause: redactPageText(data.rootCause || data.description),
        ariaFix: redactPageText(data.ariaFix),
        colorMeta: data.colorMeta || null,
        srScript: redactPageText(generateSrScript(targetEl, srStyle)),
        srImpact: Boolean(data.srImpact),
        pageUrl: pageHref(),
        routePath: pageRoute(),
        pageTitle: redactLevel === "strict" ? "[text]" : redactText(document.title || "Untitled Page"),
        uiRegion: getUiRegion(targetEl),
        uiLocation: redactPageText(getUiLocation(targetEl)),
        selector: redactText(getCssSelector(targetEl)),
        uniqueSelector: redactText(getUniqueSelector(targetEl)),
        xpath: redactText(getXPath(targetEl)),
        domPath: redactText(getDomPath(targetEl)),
        snippet: redactSnippet(targetEl),
        redacted: redactMode,
        redactLevel,
        shadowHost: data.shadowHost || null
      });
    }

    // 1. Document Language (3.1.1 A)
    const htmlLang = (document.documentElement.getAttribute("lang") || "").trim();
    if (!htmlLang || !/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(htmlLang)) {
      addIssue(document.documentElement, {
        ruleId: "html-has-lang",
        standard: "WCAG 2.2 / axe / IBM Equal Access",
        pour: "Understandable",
        category: "Document & Landmarks",
        summary: htmlLang ? `Invalid <html lang="${htmlLang}"> Tag` : "Missing <html lang> Attribute",
        description: "The root <html> element lacks a valid BCP-47 language subtag.",
        wcag: "3.1.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Root <html> lang attribute is ${htmlLang ? `"${htmlLang}" (malformed)` : "missing"}. Assistive technologies fall back to OS locale, mispronouncing text.`,
        explanation: "Screen readers rely on <html lang> to load the proper phonetic voice synthesizer.",
        ariaFix: `<html lang="en">`
      });
    }

    // 2. Document Title (2.4.2 A)
    const docTitle = (document.title || "").trim();
    if (!docTitle) {
      addIssue(document.documentElement, {
        ruleId: "document-title",
        standard: "WCAG 2.2 / WAVE / IBM",
        pour: "Operable",
        category: "Document & Landmarks",
        summary: "Missing Document <title>",
        description: "The page lacks a non-empty <title> element.",
        wcag: "2.4.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `document.title is empty on ${location.pathname}. Screen readers announce the raw URL instead of page context.`,
        explanation: "Screen readers announce the document <title> first upon page load and browser tab switching.",
        ariaFix: `<head>\n  <title>Page Purpose — Application Name</title>\n</head>`
      });
    }

    // 3. Skip Link & Target Focusability (2.4.1 A)
    const skipCandidates = [...document.querySelectorAll("a[href^='#']")].slice(0, 6);
    const skipLink = skipCandidates.find(a => /skip|main|content/i.test((a.textContent || a.getAttribute("aria-label") || "")));
    if (!skipLink) {
      addIssue(document.body, {
        ruleId: "bypass-skip-link",
        standard: "USWDS / Carbon / WCAG 2.2",
        pour: "Operable",
        category: "Keyboard & Focus",
        summary: "Missing 'Skip to Main Content' Bypass Link",
        description: "No skip-navigation anchor link was detected near the start of the DOM.",
        wcag: "2.4.1", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Checked top anchor elements; none provide a keyboard bypass link targeting main content.`,
        explanation: "Keyboard and switch-device users must tab through repeated global navigation bars on every page view.",
        ariaFix: `<a href="#main-content" class="skip-link">Skip to main content</a>\n...\n<main id="main-content" tabindex="-1">`
      });
    } else {
      const targetId = (skipLink.getAttribute("href") || "").slice(1);
      const skipTarget = targetId ? document.getElementById(targetId) : null;
      if (!targetId || !skipTarget) {
        addIssue(skipLink, {
          ruleId: "broken-skip-link-target",
          standard: "axe-core / USWDS / WCAG 2.2",
          pour: "Operable",
          category: "Keyboard & Focus",
          summary: `Broken Skip Link Target (href="#${targetId}")`,
          description: "Skip link points to an ID that does not exist on the page.",
          wcag: "2.4.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `Skip link "${(skipLink.textContent || "").trim()}" references #${targetId}, but document.getElementById("${targetId}") is null. Activating it fails to move keyboard focus.`,
          explanation: "When a skip link target is missing, pressing Enter leaves keyboard focus trapped in the header.",
          ariaFix: `<a href="#main-content">Skip to Content</a>\n<!-- Ensure target exists and accepts programmatic focus: -->\n<main id="main-content" tabindex="-1">`
        });
      }
    }

    // 4. Landmarks: Main & Unique Landmark Naming & Redundant Words (1.3.1 A / IBM Equal Access)
    const mains = [...document.querySelectorAll("main, [role='main']")].filter(isVisible);
    if (mains.length === 0) {
      addIssue(document.body, {
        ruleId: "landmark-main-missing",
        standard: "IBM Equal Access / ARC / USWDS",
        pour: "Perceivable",
        category: "Document & Landmarks",
        summary: "Missing <main> Landmark Region",
        description: "No visible <main> or role='main' landmark exists on the page.",
        wcag: "1.3.1", level: "A", severity: "moderate", verdict: "Valid (Best Practice)", srImpact: true,
        vpatImpact: "Advisory / Best Practice (Recommended for WCAG 1.3.1 / 2.4.1 landmark navigation)",
        rootCause: "0 visible <main> or [role='main'] elements found. Screen reader users cannot press 'D' or 'M' to jump to primary content.",
        explanation: "Landmarks give blind users an instant structural map of the page.",
        ariaFix: `<main id="main-content">\n  <!-- Primary page content -->\n</main>`
      });
    }

    const navs = [...document.querySelectorAll("nav, [role='navigation']")].filter(isVisible);
    if (navs.length > 1) {
      const navNames = new Map();
      navs.forEach(n => {
        const info = getAccessibleNameInfo(n);
        const nm = (info.source !== "textContent" ? info.name : "").toLowerCase();
        if (!nm) {
          addIssue(n, {
            ruleId: "landmark-unique",
            standard: "IBM Equal Access / axe-core",
            pour: "Perceivable",
            category: "Document & Landmarks",
            summary: `Unlabeled <nav> Landmark (${navs.length} Navigation Regions on Page)`,
            description: "Multiple navigation landmarks exist without distinct aria-label or aria-labelledby names.",
            wcag: "1.3.1", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `Page renders ${navs.length} visible navigation landmarks, and this <nav> has no aria-label/aria-labelledby. NVDA/JAWS list multiple identical "navigation landmark" entries.`,
            explanation: "When a page has primary, sidebar, and pagination navs, each needs a unique label (e.g., 'Primary', 'Pagination').",
            ariaFix: `<nav aria-label="Primary">\n<!-- Note: omit the word 'navigation' inside aria-label -->`
          });
        } else {
          if (/\b(navigation|nav|landmark)\b/i.test(nm)) {
            addIssue(n, {
              ruleId: "landmark-redundant-word",
              standard: "IBM Equal Access / GOV.UK / ARC",
              pour: "Perceivable",
              category: "ARIA & Screen Reader",
              summary: `Redundant Word "navigation" in <nav aria-label="${info.name}">`,
              description: "Navigation landmark label repeats the role name, causing double announcement.",
              wcag: "1.3.1", level: "A", severity: "minor", verdict: "Valid (Best Practice)", srImpact: true,
              vpatImpact: "Advisory / SR Polish",
              rootCause: `aria-label="${info.name}" includes the role word, causing NVDA/JAWS to read "${info.name} navigation landmark".`,
              explanation: "Screen readers automatically append 'navigation landmark' to <nav>, so repeating 'navigation' creates speech clutter.",
              ariaFix: `<nav aria-label="${info.name.replace(/\b(navigation|nav|landmark)\b/gi, "").trim() || "Pagination"}">`
            });
          }
          navNames.set(nm, (navNames.get(nm) || 0) + 1);
        }
      });
    }

    // 5. Fragmented Single-Item Lists (1.3.1 A — card-per-UL anti-pattern)
    const lists = [...document.querySelectorAll("ul, ol")].filter(isVisible);
    let singleItemStreak = [];
    lists.forEach((ul, idx) => {
      const liKids = [...ul.children].filter(c => c.tagName === "LI");
      const nextUl = lists[idx + 1];
      if (liKids.length === 1 && ul.parentElement && nextUl && nextUl.parentElement === ul.parentElement) {
        singleItemStreak.push(ul);
      } else {
        if (singleItemStreak.length >= 2) {
          singleItemStreak.push(ul);
          const firstUl = singleItemStreak[0];
          addIssue(firstUl.parentElement || firstUl, {
            ruleId: "fragmented-single-item-lists",
            standard: "WCAG 2.2 / ARC Toolkit / NVDA Audit",
            pour: "Perceivable",
            category: "Document & Landmarks",
            summary: `Fragmented List Markup (${singleItemStreak.length} Adjacent 1-Item <${firstUl.tagName.toLowerCase()}> Wrappers)`,
            description: "Items are wrapped in separate 1-item <ul>/<ol> elements instead of a single consolidated list.",
            wcag: "1.3.1", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `Detected ${singleItemStreak.length} sibling <${firstUl.tagName.toLowerCase()}> containers under ${getDomPath(firstUl.parentElement)}, each holding 1 <li>. NVDA announces "list with 1 item ... out of list" ${singleItemStreak.length} times instead of "list with ${singleItemStreak.length} items".`,
            explanation: "Screen reader users rely on list item counts (e.g., 'list with 10 items') to gauge result set size and jump with 'I'.",
            ariaFix: `<!-- Merge sibling <ul> wrappers into one parent <ul>: -->\n<ul>\n  <li>Item 1</li>\n  <li>Item 2</li>\n</ul>`
          });
        }
        singleItemStreak = [];
      }
    });

    // 6. Headings Hierarchy & Empty Headings (1.3.1 A / 2.4.6 AA)
    const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6, [role='heading']")].filter(isVisible);
    const h1Count = headings.filter(h => h.tagName === "H1" || (h.getAttribute("role") === "heading" && h.getAttribute("aria-level") === "1")).length;
    if (h1Count === 0) {
      addIssue(document.body, {
        ruleId: "missing-h1",
        standard: "WAVE / USWDS / axe",
        pour: "Perceivable",
        category: "Document & Landmarks",
        summary: "Missing Visible <h1> Main Heading",
        description: "No visible <h1> heading was found on the page.",
        wcag: "1.3.1", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Scanned ${headings.length} visible headings; 0 are level 1 (<h1>).`,
        explanation: "Screen reader users press '1' immediately after page load to locate the primary page heading.",
        ariaFix: `<h1>Primary Page Heading</h1>`
      });
    }
    let prevLevel = 0;
    headings.forEach(h => {
      const lvl = /^H[1-6]$/.test(h.tagName) ? parseInt(h.tagName[1], 10) : parseInt(h.getAttribute("aria-level") || "2", 10);
      const hText = getAccessibleName(h);
      if (!hText) {
        addIssue(h, {
          ruleId: "empty-heading",
          standard: "WAVE / axe-core",
          pour: "Perceivable",
          category: "Document & Landmarks",
          summary: `Empty Heading Element (<h${lvl}>)`,
          description: "Heading tag contains no readable text or accessible label.",
          wcag: "2.4.6", level: "AA", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `<h${lvl}> at ${getDomPath(h)} has 0 characters of accessible text.`,
          explanation: "Screen readers announce 'heading level " + lvl + ", blank', confusing users navigating by headings ('H').",
          ariaFix: `Remove empty <h${lvl}></h${lvl}> or provide descriptive heading text.`
        });
      } else if (prevLevel > 0 && lvl - prevLevel > 1) {
        addIssue(h, {
          ruleId: "heading-skip",
          standard: "WAVE / ARC / IBM",
          pour: "Perceivable",
          category: "Document & Landmarks",
          summary: `Skipped Heading Level (<h${prevLevel}> → <h${lvl}>: "${hText.slice(0, 38)}")`,
          description: `Heading outline jumps from level ${prevLevel} directly to level ${lvl}.`,
          wcag: "1.3.1", level: "A", severity: "minor", verdict: "Needs Review", srImpact: true,
          confidence: "High",
          vpatImpact: "Advisory / Check if heading level conveys misleading subsection hierarchy",
          rootCause: `Previous visible heading was <h${prevLevel}>; this element uses <h${lvl}> (skipping <h${prevLevel + 1}>) likely for visual font sizing.`,
          explanation: "Skipped heading ranks suggest missing intermediate sections to blind users browsing the heading tree (Insert+F7).",
          ariaFix: `<h${prevLevel + 1} class="visual-h${lvl}-style">${hText.slice(0, 50)}</h${prevLevel + 1}>`
        });
      }
      prevLevel = lvl;
    });

    // 7. Duplicate IDs Referenced by ARIA or <label for> (4.1.2 A / 1.3.1 A)
    const idBuckets = new Map();
    document.querySelectorAll("[id]").forEach(el => {
      const id = el.getAttribute("id");
      if (!id || id.startsWith("__a11ylens")) return;
      if (!idBuckets.has(id)) idBuckets.set(id, []);
      idBuckets.get(id).push(el);
    });
    idBuckets.forEach((els, id) => {
      if (els.length > 1) {
        const isReferenced = Boolean(
          document.querySelector(`label[for="${CSS.escape(id)}"], [aria-labelledby~="${CSS.escape(id)}"], [aria-describedby~="${CSS.escape(id)}"], [aria-controls~="${CSS.escape(id)}"]`)
        );
        if (isReferenced) {
          addIssue(els[0], {
            ruleId: "duplicate-id-aria",
            standard: "axe-core / WCAG 2.2",
            pour: "Robust",
            category: "ARIA & Screen Reader",
            summary: `Duplicate DOM ID Referenced by Label/ARIA (id="${id}" used ${els.length}×)`,
            description: "Multiple elements share an id targeted by <label for> or aria-* attributes.",
            wcag: "4.1.2", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `id="${id}" appears on ${els.length} elements (${els.slice(0, 3).map(getDomPath).join(", ")}). Browsers bind <label for> and aria-labelledby only to the first match!`,
            explanation: "Second and subsequent form controls silently lose their label or bind to the wrong control's description.",
            ariaFix: `Generate unique IDs per instance (e.g., id="${id}-1", id="${id}-2") and update matching for/aria-* attributes.`
          });
        }
      }
    });

    // 8. Forms: Labels, Placeholder-Only, Visual Required (*), Autocomplete, Duplicate Labels
    const labelCount = new Map();
    const formControls = [...document.querySelectorAll("input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='reset']):not([type='image']), select, textarea")].filter(isVisible);
    formControls.forEach(el => {
      const info = getAccessibleNameInfo(el);
      const idVal = el.id || "input-id";
      const inputType = (el.getAttribute("type") || el.tagName.toLowerCase()).toLowerCase();

      if (!info.name) {
        addIssue(el, {
          ruleId: "missing-label",
          standard: "axe / WAVE / IBM / Carbon",
          pour: "Perceivable",
          category: "Forms & Validation",
          summary: `Missing Accessible Label on <${el.tagName.toLowerCase()}> (${inputType})`,
          description: "Form control has no programmatic <label>, aria-label, or aria-labelledby.",
          wcag: "1.3.1", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `Control at ${getDomPath(el)} (name="${el.name || ""}", id="${el.id || "none"}") computed accessibleName = "". NVDA/JAWS announce only "edit, blank".`,
          explanation: "Screen reader and voice-control users cannot identify what data this field expects.",
          ariaFix: `<label for="${idVal}">Descriptive Label</label>\n<${el.tagName.toLowerCase()} id="${idVal}" ... />`
        });
      } else {
        if (info.source === "placeholder" || info.source === "title") {
          addIssue(el, {
            ruleId: "placeholder-only-label",
            standard: "Carbon / USWDS / WCAG 3.3.2",
            pour: "Understandable",
            category: "Forms & Validation",
            summary: `Form Field Relies Solely on ${info.source} ("${info.name.slice(0, 34)}")`,
            description: "Input lacks a persistent visible <label> or programmatic aria-label/aria-labelledby.",
            wcag: "3.3.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `Accessible name "${info.name}" derives solely from ${info.source}. Once a user types a value, placeholder instructions disappear visually and inconsistently announce across screen readers.`,
            explanation: "Users with cognitive disabilities or screen readers lose field context as soon as text is entered.",
            ariaFix: `<label for="${idVal}">${info.name}</label>\n<input id="${idVal}" type="${inputType}" />`
          });
        }

        // Check visual asterisk (*) in label without aria-required / required
        if (info.name.includes("*") && !el.required && el.getAttribute("aria-required") !== "true") {
          addIssue(el, {
            ruleId: "visual-required-missing-aria",
            standard: "WCAG 1.3.1 / 3.3.2 / USWDS",
            pour: "Perceivable",
            category: "Forms & Validation",
            summary: `Visual Required Asterisk (*) Missing Programmatic required / aria-required`,
            description: `Label "${info.name.slice(0, 40)}" shows '*' visually, but the control lacks required or aria-required="true".`,
            wcag: "1.3.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `Label contains '*', so NVDA reads "star", yet input.required=false and aria-required is absent. Screen readers do not expose the "required" state.`,
            explanation: "Hide decorative asterisks with aria-hidden='true' and expose programmatic required state on the input.",
            ariaFix: `<label for="${idVal}">${info.name.replace(/\*/g, "").trim()} <span aria-hidden="true">*</span></label>\n<input id="${idVal}" required aria-required="true" />`
          });
        }

        // Scope key by nearest fieldset legend to respect proper grouping!
        const fieldset = el.closest("fieldset");
        const legendTxt = fieldset && fieldset.querySelector("legend") ? fieldset.querySelector("legend").textContent.trim().toLowerCase() : "";
        const scopeKey = `${legendTxt}::${info.name.toLowerCase()}`;
        if (!labelCount.has(scopeKey)) labelCount.set(scopeKey, []);
        labelCount.get(scopeKey).push({ el, rawName: info.name });
      }

      // WCAG 1.3.5 Autocomplete check on personal/auth inputs
      const hintStr = `${el.name || ""} ${el.id || ""} ${info.name || ""}`.toLowerCase();
      const autoAttr = (el.getAttribute("autocomplete") || "").trim();
      if (!autoAttr || autoAttr === "off") {
        let suggestedAuto = "";
        if (inputType === "password") suggestedAuto = "current-password";
        else if (inputType === "email" || /\bemail\b/.test(hintStr)) suggestedAuto = "email";
        else if (inputType === "tel" || /\b(phone|mobile|tel)\b/.test(hintStr)) suggestedAuto = "tel";
        else if (/\b(username|login\s*name)\b/.test(hintStr)) suggestedAuto = "username";
        if (suggestedAuto && inputType !== "search" && !el.closest("[role='search']")) {
          addIssue(el, {
            ruleId: "autocomplete-missing",
            standard: "WCAG 2.2 (1.3.5) / USWDS",
            pour: "Perceivable",
            category: "Forms & Validation",
            summary: `Missing autocomplete="${suggestedAuto}" on User/Auth Input`,
            description: "Input collecting user/login data lacks a programmatic autocomplete purpose token.",
            wcag: "1.3.5", level: "AA", severity: "minor", verdict: "Needs Review", srImpact: false,
            confidence: "Medium",
            rootCause: `Field "${info.name || el.name || inputType}" has autocomplete="${autoAttr || "none"}". Verify if field collects the user's own personal/login info.`,
            explanation: "Autocomplete tokens allow password managers and assistive tools for cognitive/motor disabilities to autofill accurately.",
            ariaFix: `<input id="${idVal}" type="${inputType}" autocomplete="${suggestedAuto}" />`
          });
        }
      }
    });

    labelCount.forEach((items) => {
      if (items.length > 1) {
        items.forEach(({ el, rawName }) => {
          addIssue(el, {
            ruleId: "duplicate-label",
            standard: "USWDS / WAVE / WCAG 2.4.6",
            pour: "Operable",
            category: "Forms & Validation",
            summary: `Duplicate Form Label ("${rawName.slice(0, 36)}" shared by ${items.length} fields)`,
            description: "Multiple form controls share an identical accessible name without group disambiguation.",
            wcag: "2.4.6", level: "AA", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `${items.length} controls share accessibleName="${rawName}" outside a distinguishing <fieldset><legend> or compound aria-labelledby.`,
            explanation: "Screen reader users navigating via Form Fields list (Insert+F7) cannot distinguish identical field names.",
            ariaFix: `<span id="sec-lbl">Group Context</span>\n<label id="fld-lbl" for="${el.id || 'f1'}">${rawName}</label>\n<input id="${el.id || 'f1'}" aria-labelledby="sec-lbl fld-lbl" />`
          });
        });
      }
    });

    // 9. ARIA 1.2 Role Completeness, Prohibited ARIA & aria-hidden Focus Traps (4.1.2 A)
    const REQUIRED_ARIA_BY_ROLE = {
      combobox: ["aria-expanded"],
      checkbox: ["aria-checked"],
      switch: ["aria-checked"],
      radio: ["aria-checked"],
      tab: ["aria-selected"],
      slider: ["aria-valuenow"],
      spinbutton: ["aria-valuenow"]
    };

    document.querySelectorAll("[role]").forEach(el => {
      if (!isVisible(el)) return;
      const role = getEffectiveRole(el);
      const reqs = REQUIRED_ARIA_BY_ROLE[role];
      if (reqs && !["INPUT", "SELECT"].includes(el.tagName)) {
        const missing = reqs.filter(a => !el.hasAttribute(a));
        if (missing.length > 0) {
          addIssue(el, {
            ruleId: "aria-required-attr",
            standard: "WAI-ARIA 1.2 / axe-core / Carbon",
            pour: "Robust",
            category: "ARIA & Screen Reader",
            summary: `role="${role}" Missing Required State (${missing.join(", ")})`,
            description: `Custom ARIA ${role} widget omits required state attribute(s).`,
            wcag: "4.1.2", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `<${el.tagName.toLowerCase()} role="${role}"> at ${getDomPath(el)} lacks ${missing.join(", ")}. Screen readers cannot announce whether it is expanded/checked/selected.`,
            explanation: "Custom ARIA widgets must explicitly maintain state attributes that native HTML controls provide automatically.",
            ariaFix: `<${el.tagName.toLowerCase()} role="${role}" ${missing.map(m => `${m}="false"`).join(" ")}>`
          });
        }
      }
      if ((role === "dialog" || role === "alertdialog") && !getAccessibleName(el)) {
        addIssue(el, {
          ruleId: "dialog-name-missing",
          standard: "WAI-ARIA 1.2 / axe-core",
          pour: "Robust",
          category: "ARIA & Screen Reader",
          summary: `Modal/Popup (role="${role}") Missing Accessible Name`,
          description: "Dialog container lacks aria-label or aria-labelledby pointing to its title.",
          wcag: "4.1.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `Element with role="${role}" at ${getDomPath(el)} has no accessible name; screen readers announce an unnamed dialog when opened.`,
          explanation: "Users need immediate confirmation of which modal or confirmation dialog just took focus.",
          ariaFix: `<div role="${role}" aria-modal="true" aria-labelledby="dialog-title">\n  <h2 id="dialog-title">Dialog Title</h2>\n</div>`
        });
      }
    });

    // Prohibited aria-label / aria-labelledby on generic unroled span/div
    document.querySelectorAll("span[aria-label], div[aria-label], span[aria-labelledby], div[aria-labelledby]").forEach(el => {
      if (!isVisible(el) || el.hasAttribute("role")) return;
      addIssue(el, {
        ruleId: "aria-prohibited-attr",
        standard: "WAI-ARIA 1.2 / axe-core / ARC",
        pour: "Robust",
        category: "ARIA & Screen Reader",
        summary: `Prohibited aria-label/aria-labelledby on Generic <${el.tagName.toLowerCase()}> Without Role`,
        description: "Naming attributes are prohibited on generic structural elements lacking a semantic role.",
        wcag: "4.1.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `<${el.tagName.toLowerCase()}> at ${getDomPath(el)} has aria-label/aria-labelledby="${(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || "").slice(0, 40)}" with no role attribute. Modern screen readers ignore it.`,
        explanation: "Per WAI-ARIA 1.2, generic <div> and <span> elements prohibit aria-label unless given a valid widget or landmark role.",
        ariaFix: `Remove aria-label from <${el.tagName.toLowerCase()}> (use visible text or visually-hidden text), or add an appropriate role (e.g., role="region" or <button>).`
      });
    });

    // aria-hidden="true" on or wrapping focusable controls
    document.querySelectorAll("[aria-hidden='true']").forEach(el => {
      if (el.id && el.id.startsWith("__a11ylens")) return;
      if (srBar && srBar.contains(el)) return;
      if (overlayContainer && overlayContainer.contains(el)) return;
      if (dockHost && (el === dockHost || dockHost.contains(el))) return;
      const focusableInside = el.matches('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
        ? el
        : el.querySelector('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (focusableInside && isVisible(focusableInside)) {
        addIssue(focusableInside, {
          ruleId: "aria-hidden-focus",
          standard: "axe-core / IBM Equal Access",
          pour: "Robust",
          category: "ARIA & Screen Reader",
          summary: `Focusable <${focusableInside.tagName.toLowerCase()}> Inside aria-hidden="true" Container`,
          description: "Keyboard-focusable element is hidden from the screen reader accessibility tree.",
          wcag: "4.1.2", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `${getDomPath(focusableInside)} is reachable via Tab, but ${el === focusableInside ? "it" : "ancestor " + getDomPath(el)} sets aria-hidden="true". Screen readers go completely silent on focus!`,
          explanation: "Never place focusable controls inside aria-hidden='true' without also setting tabindex='-1' / inert.",
          ariaFix: `Either remove aria-hidden="true" from ${getCssSelector(el)}, or add tabindex="-1" inert to hidden background controls.`
        });
      }
    });

    // Broken ARIA ID References
    document.querySelectorAll("[aria-labelledby], [aria-describedby], [aria-controls], [aria-errormessage]").forEach(el => {
      if (!isVisible(el)) return;
      ["aria-labelledby", "aria-describedby", "aria-controls", "aria-errormessage"].forEach(attr => {
        const val = el.getAttribute(attr);
        if (!val) return;
        if (attr === "aria-controls" && el.getAttribute("aria-expanded") === "false") return; // dynamic popup often mounts on open
        const missing = val.trim().split(/\s+/).filter(id => id && !document.getElementById(id));
        if (missing.length > 0) {
          addIssue(el, {
            ruleId: "broken-aria-ref",
            standard: "ARC Toolkit / axe-core / IBM",
            pour: "Robust",
            category: "ARIA & Screen Reader",
            summary: `Broken ${attr} Reference (Missing ID: "${missing.join(", ")}")`,
            description: `${attr} references DOM ID(s) that do not exist.`,
            wcag: "4.1.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `${getDomPath(el)} sets ${attr}="${val}", but #${missing.join(", #")} is absent from document.`,
            explanation: "Screen readers silently drop broken ID references, stripping labels, hints, or error associations.",
            ariaFix: `Ensure target element with id="${missing[0]}" is rendered in the DOM, or remove the dangling ${attr} attribute.`
          });
        }
      });
    });

    // 10. Non-Action Clickable Elements & Tabindex Issues (4.1.2 A / 2.1.1 A / 2.4.3 A)
    const interactiveTags = new Set(["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "SUMMARY", "LABEL"]);
    document.querySelectorAll("div, span, li, section, main, article, h1, h2, h3, h4, h5, h6, td, tr, p").forEach(el => {
      if (!isVisible(el) || el.hasAttribute("role")) return;
      if (el.closest("a[href], button, label, summary, [role='button'], [role='link'], [role='tab'], [role='menuitem'], [role='option'], [role='checkbox']")) return;
      const cue = hasOwnClickableCue(el);
      if (!cue.clickable) return;
      const txt = (el.innerText || "").replace(/\s+/g, " ").trim();
      if (txt.length > 0 && txt.length < 180 && el.children.length <= 5) {
        addIssue(el, {
          ruleId: "non-action-clickable",
          standard: "NVDA / JAWS / ARC / axe",
          pour: "Operable",
          category: "Keyboard & Focus",
          summary: `Non-Action Clickable <${el.tagName.toLowerCase()}> ("${txt.slice(0, 38)}")`,
          description: `Element exposes ${cue.reason} without a semantic <button>/<a> tag, ARIA role, or keyboard support.`,
          wcag: "4.1.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `<${el.tagName.toLowerCase()}> at ${getDomPath(el)} triggers "${cue.reason}" with role=none and tabindex=${el.getAttribute("tabindex") ?? "none"}. NVDA announces "clickable ${txt.slice(0, 30)}" and keyboard users cannot activate it via Enter/Space.`,
          explanation: "Interactive click targets must be keyboard-focusable and expose a button/link role; non-interactive wrappers must not set cursor:pointer or click listeners.",
          ariaFix: `If interactive: replace <${el.tagName.toLowerCase()}> with <button type="button">${txt.slice(0, 35)}</button>\nIf static container: remove ${cue.reason}.`
        });
      }
    });

    document.querySelectorAll("[tabindex]").forEach(el => {
      if (!isVisible(el)) return;
      const ti = parseInt(el.getAttribute("tabindex"), 10);
      if (isNaN(ti)) return;
      if (ti > 0) {
        addIssue(el, {
          ruleId: "positive-tabindex",
          standard: "axe-core / USWDS / WCAG 2.4.3",
          pour: "Operable",
          category: "Keyboard & Focus",
          summary: `Positive tabindex="${ti}" Disrupts Natural Focus Order`,
          description: "Element uses tabindex > 0, jumping ahead of all native page controls.",
          wcag: "2.4.3", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `${getDomPath(el)} sets tabindex="${ti}", forcing keyboard focus here before DOM order elements.`,
          explanation: "Positive tabindex values create unpredictable focus jumps across the viewport.",
          ariaFix: `Change tabindex="${ti}" to tabindex="0" and place the element in logical DOM order.`
        });
      } else if (ti === 0 && !interactiveTags.has(el.tagName) && !el.getAttribute("role")) {
        const isScrollable = el.scrollHeight > el.clientHeight + 16 && /auto|scroll/.test(getComputedStyle(el).overflowY);
        if (!isScrollable) {
          addIssue(el, {
            ruleId: "non-active-tabindex",
            standard: "ARC Toolkit / IBM / axe",
            pour: "Robust",
            category: "Keyboard & Focus",
            summary: `Non-Interactive <${el.tagName.toLowerCase()}> in Tab Order (tabindex="0")`,
            description: "Static element receives keyboard Tab focus without an interactive role.",
            wcag: "4.1.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `<${el.tagName.toLowerCase()} tabindex="0"> at ${getDomPath(el)} has no ARIA role and is not a scrollable region.`,
            explanation: "Keyboard users tab onto a dead stop that announces no role or action.",
            ariaFix: `Remove tabindex="0" (static text is read via screen reader arrow keys), or convert to <button type="button">.`
          });
        }
      }
    });

    // Scrollable region not keyboard accessible (WEB-NEW-139)
    document.querySelectorAll("div, section, article, pre, tbody").forEach(el => {
      if (!isVisible(el)) return;
      const cs = getComputedStyle(el);
      if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 32) {
        const hasFocusable = el.hasAttribute("tabindex") || Boolean(el.querySelector('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'));
        if (!hasFocusable) {
          addIssue(el, {
            ruleId: "scrollable-region-focusable",
            standard: "axe-core / WCAG 2.1.1",
            pour: "Operable",
            category: "Keyboard & Focus",
            summary: `Scrollable Container (${el.clientHeight}px viewport / ${el.scrollHeight}px content) Not Keyboard Focusable`,
            description: "Overflow scroll region contains no focusable elements and cannot be scrolled via keyboard arrow/PageDown keys.",
            wcag: "2.1.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: false,
            rootCause: `${getDomPath(el)} has overflow-y:${cs.overflowY} (${el.scrollHeight - el.clientHeight}px hidden overflow) with tabindex=none and 0 focusable descendants.`,
            explanation: "Keyboard-only users cannot scroll this panel with Up/Down arrow keys unless it can receive focus.",
            ariaFix: `<${el.tagName.toLowerCase()} tabindex="0" role="region" aria-label="Scrollable content">`
          });
        }
      }
    });

    // 11. Error Banners Missing role="alert" (3.3.1 A / 4.1.3 AA)
    document.querySelectorAll("[class*='error'], [class*='alert-danger'], [class*='invalid-feedback'], [id*='error']").forEach(el => {
      if (!isVisible(el)) return;
      if (["INPUT", "SELECT", "TEXTAREA", "LABEL", "FORM", "BODY"].includes(el.tagName)) return;
      if (el.closest("[role='alert'], [role='status'], [aria-live]")) return;
      const text = (el.innerText || "").replace(/\s+/g, " ").trim();
      if (text.length >= 6 && text.length <= 300) {
        addIssue(el, {
          ruleId: "error-missing-alert",
          standard: "Carbon / USWDS / axe",
          pour: "Understandable",
          category: "Forms & Validation",
          summary: `Visible Error Message Missing Live Region ("${text.slice(0, 40)}")`,
          description: "Error/validation message container lacks role='alert' or aria-live.",
          wcag: "4.1.3", level: "AA", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `Error container ${getDomPath(el)} displays "${text.slice(0, 60)}" without role="alert" or aria-live, and is not linked via aria-describedby/aria-errormessage.`,
          explanation: "Screen readers stay silent when dynamic validation messages appear unless exposed as a live region or focused.",
          ariaFix: `<div id="err-msg" role="alert" aria-live="assertive" aria-atomic="true">\n  ${text.slice(0, 80)}\n</div>`
        });
      }
    });

    // 12. Images & SVG Icons (1.1.1 A)
    document.querySelectorAll("img").forEach(img => {
      if (!isVisible(img)) return;
      if (img.getAttribute("aria-hidden") === "true" || img.getAttribute("role") === "presentation") return;
      if (!img.hasAttribute("alt")) {
        addIssue(img, {
          ruleId: "img-alt-missing",
          standard: "WAVE / axe / IBM",
          pour: "Perceivable",
          category: "Images & Media",
          summary: "Image Missing alt Attribute",
          description: "<img> element lacks an alt attribute.",
          wcag: "1.1.1", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `<img src="${(img.getAttribute("src") || "").slice(-45)}"> at ${getDomPath(img)} has no alt attribute; screen readers read the raw URL/filename.`,
          explanation: "Every <img> must carry descriptive alt text (if informative) or empty alt=\"\" (if decorative).",
          ariaFix: `Informative: <img src="..." alt="Clear description" />\nDecorative: <img src="..." alt="" />`
        });
      }
    });

    // 13. Tables & Grids (1.3.1 A)
    document.querySelectorAll("table").forEach(tbl => {
      if (!isVisible(tbl)) return;
      const role = tbl.getAttribute("role");
      if (role === "presentation" || role === "none") return;

      if (tbl.hasAttribute("summary")) {
        addIssue(tbl, {
          ruleId: "deprecated-table-summary",
          standard: "HTML5 / ARC / axe",
          pour: "Perceivable",
          category: "Tables & Grids",
          summary: "Obsolete HTML5 <table summary> Attribute",
          description: "The summary attribute on <table> is deprecated in HTML5.",
          wcag: "1.3.1", level: "A", severity: "minor", verdict: "Disputed / Optional", srImpact: false,
          rootCause: `<table summary="${(tbl.getAttribute("summary") || "").slice(0, 40)}"> uses obsolete HTML4 markup.`,
          explanation: "Modern browsers and screen readers prefer visible <caption> or aria-label/aria-labelledby.",
          ariaFix: `<table aria-label="Concise table purpose">\n  <caption>Visible Table Title</caption>\n</table>`
        });
      }

      const rows = tbl.querySelectorAll("tr");
      const ths = tbl.querySelectorAll("th");
      if (rows.length >= 2 && ths.length === 0) {
        addIssue(tbl, {
          ruleId: "table-missing-th",
          standard: "WAVE / IBM Equal Access / WCAG 1.3.1",
          pour: "Perceivable",
          category: "Tables & Grids",
          summary: `Table (${rows.length} rows) Missing <th> Header Cells or role="presentation"`,
          description: "Table contains no <th> column/row headers and is not marked as a layout table.",
          wcag: "1.3.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `Table at ${getDomPath(tbl)} has ${rows.length} rows and 0 <th> elements. Screen readers cannot announce column headers during cell navigation (Ctrl+Alt+Arrows).`,
          explanation: "Data tables require <th scope='col'> headers; visual layout tables require role='presentation'.",
          ariaFix: `If Data Table: use <thead><tr><th scope="col">Column Name</th></tr></thead>\nIf Layout Table: <table role="presentation">`
        });
      }

      ths.forEach(th => {
        if (!isVisible(th)) return;
        if (!getAccessibleName(th) && !th.querySelector("input, button")) {
          addIssue(th, {
            ruleId: "empty-th",
            standard: "WAVE / axe / IBM",
            pour: "Perceivable",
            category: "Tables & Grids",
            summary: "Empty Table Header Cell (<th>)",
            description: "Header cell contains no text or accessible label.",
            wcag: "1.3.1", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `Empty <th> at ${getDomPath(th)} exposes a blank column/row header to assistive tech.`,
            explanation: "Use <td> for intentional top-left corner spacers, or add an accessible label for action/icon columns.",
            ariaFix: `<th scope="col"><span class="sr-only">Actions</span></th>`
          });
        }
      });
    });

    // 14. Interactive Controls: Empty Names, Ambiguous Repeated Names & New Window Links
    const controlNameBuckets = new Map();
    const GENERIC_LINK_NAMES = new Set(["read more", "more", "click here", "here", "details", "learn more", "view", "link"]);
    const interactiveEls = [...document.querySelectorAll("button, a[href], [role='button'], [role='link']")].filter(isVisible);

    interactiveEls.forEach(el => {
      const name = getAccessibleName(el);
      const role = getEffectiveRole(el);
      if (!name) {
        addIssue(el, {
          ruleId: "empty-control-name",
          standard: "WAVE / axe / Carbon",
          pour: "Robust",
          category: "ARIA & Screen Reader",
          summary: `Unlabeled Interactive <${el.tagName.toLowerCase()}> (${role})`,
          description: "Button or link has no visible text, alt text, or aria-label.",
          wcag: "4.1.2", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `<${el.tagName.toLowerCase()}> at ${getDomPath(el)} (often an icon-only control) computes accessibleName = "". Screen readers announce only "${role}".`,
          explanation: "Icon-only buttons and links must provide a clear action name via aria-label or visually-hidden text.",
          ariaFix: `<${el.tagName.toLowerCase()} aria-label="Specific action (e.g., Search, Close dialog, Edit row)">`
        });
      } else {
        const clean = name.toLowerCase().trim();
        if (role === "link" && GENERIC_LINK_NAMES.has(clean)) {
          addIssue(el, {
            ruleId: "ambiguous-link-purpose",
            standard: "WCAG 2.4.4 / WAVE / USWDS",
            pour: "Operable",
            category: "Links & Controls",
            summary: `Ambiguous Link Text ("${name}") Lacks Destination Context`,
            description: "Generic link phrase does not convey destination when read in a Links List.",
            wcag: "2.4.4", level: "A", severity: "moderate", verdict: "Needs Review", srImpact: true,
            confidence: "Medium",
            rootCause: `Link at ${getDomPath(el)} announces only "${name}, link". Screen reader users scanning Links List (Insert+F7) hear repeated "${name}" links.`,
            explanation: "Include the item title in the link text or via aria-label / aria-labelledby.",
            ariaFix: `<a href="${el.getAttribute("href") || "#"}" aria-label="${name}: [Specific Item Title]">${name}</a>`
          });
        }
        const bKey = `${role}::${clean}`;
        if (!controlNameBuckets.has(bKey)) controlNameBuckets.set(bKey, []);
        controlNameBuckets.get(bKey).push({ el, name, role });

        if (role === "link" && el.getAttribute("target") === "_blank" && !/new\s*(tab|window)|external/i.test(name)) {
          addIssue(el, {
            ruleId: "new-window-no-warning",
            standard: "USWDS / GOV.UK / WCAG 3.2.5",
            pour: "Understandable",
            category: "Links & Controls",
            summary: `Link Opens New Tab (target="_blank") Without Screen Reader Warning`,
            description: `Link "${name.slice(0, 36)}" opens a new browser tab unexpectedly without warning.`,
            wcag: "2.4.4", level: "A", severity: "minor", verdict: "Valid (Best Practice)", srImpact: true,
            vpatImpact: "Advisory / Best Practice (Prevents unexpected context change & broken Back button expectation)",
            rootCause: `<a target="_blank"> at ${getDomPath(el)} has accessibleName="${name}" with no "(opens in new tab)" cue.`,
            explanation: "Opening a new tab disables the browser Back button; blind users should be informed beforehand.",
            ariaFix: `<a href="..." target="_blank" rel="noopener" aria-label="${name} (opens in a new tab)">${name}</a>`
          });
        }
      }
    });

    // Flag high-frequency identical non-navigation buttons (e.g. 5+ identical "KY" or "Delete" buttons without row/card context)
    controlNameBuckets.forEach((arr) => {
      if (arr.length >= 5 && arr[0].role === "button") {
        const sample = arr[0];
        addIssue(sample.el, {
          ruleId: "repeated-identical-buttons",
          standard: "WCAG 2.4.6 / IBM / USWDS",
          pour: "Understandable",
          category: "Links & Controls",
          summary: `Repeated Identical Button Label ("${sample.name}" appears ${arr.length}× without item context)`,
          description: `${arr.length} buttons share the exact accessible name "${sample.name}" across cards/rows.`,
          wcag: "2.4.6", level: "AA", severity: "minor", verdict: "Needs Review", srImpact: true,
          confidence: "Medium",
          vpatImpact: "Advisory / Disambiguate if buttons act on different items or toggle filters (use aria-pressed)",
          rootCause: `Found ${arr.length} visible buttons named "${sample.name}" (first at ${getDomPath(sample.el)}) with no aria-pressed state or card-specific aria-labelledby.`,
          explanation: "When filter tags or row action buttons repeat across cards, add item context or aria-pressed='true/false' if they toggle filters.",
          ariaFix: `<button type="button" aria-label="Filter by tag ${sample.name}" aria-pressed="false">${sample.name}</button>`
        });
      }
    });

    // 15. WCAG 2.2 SC 2.5.8 Target Size (Minimum) — Smart Geometry & Spacing Exception Engine
    const targetRects = interactiveEls.map(el => ({ el, rect: el.getBoundingClientRect() }));
    let targetSizeReported = 0;

    targetRects.forEach(({ el, rect }, idx) => {
      if (targetSizeReported >= 35) return;
      if (rect.width >= 24 && rect.height >= 24) return;

      // Normative Exception 1: Inline link/target inside a sentence or line of text
      const cs = getComputedStyle(el);
      if (el.tagName === "A" && cs.display === "inline") {
        const p = el.parentElement;
        if (p) {
          const siblingText = [...p.childNodes]
            .filter(n => n.nodeType === 3 && n.textContent.trim().length > 2)
            .length > 0;
          if (siblingText) return; // Exempt per WCAG 2.2 2.5.8 Inline exception!
        }
      }

      // Normative Exception 2: 24px Spacing Circle Check
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let minClearance = Infinity;
      let collidingEl = null;

      for (let j = 0; j < targetRects.length; j++) {
        if (j === idx) continue;
        const other = targetRects[j];
        if (el.contains(other.el) || other.el.contains(el)) continue;
        const r2 = other.rect;
        if (!r2.width && !r2.height) continue;
        // WCAG 2.5.8 spacing: the 24px circle on this target must not touch a
        // full-size neighbour, nor the 24px circle of another undersized target.
        // Both cases are expressed as an equivalent "clearance" compared with 12px.
        const clampedX = Math.max(r2.left, Math.min(cx, r2.right));
        const clampedY = Math.max(r2.top, Math.min(cy, r2.bottom));
        let clearance = Math.hypot(cx - clampedX, cy - clampedY); // circle must not touch the neighbour
        if (r2.width < 24 || r2.height < 24) {
          const ox = r2.left + r2.width / 2, oy = r2.top + r2.height / 2;
          clearance = Math.min(clearance, Math.hypot(cx - ox, cy - oy) - 12); // nor its 24px circle
        }
        if (clearance < minClearance) {
          minClearance = clearance;
          collidingEl = other.el;
        }
      }

      // A 24px diameter circle centered on the target has radius = 12px
      const failsSpacingException = minClearance < 12;
      if (failsSpacingException) {
        targetSizeReported++;
        const w = Math.round(rect.width), h = Math.round(rect.height);
        addIssue(el, {
          ruleId: "target-size-min",
          standard: "WCAG 2.2 (2.5.8 AA)",
          pour: "Operable",
          category: "Target Size & Motor",
          summary: `Undersized Target Fails 24px Spacing (${w}×${h}px; clearance ${minClearance.toFixed(1)}px of 12px)`,
          description: `Target is smaller than 24×24px and its 24px spacing circle intersects an adjacent control.`,
          wcag: "2.5.8", level: "AA", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: false,
          rootCause: `Target "${getAccessibleName(el).slice(0, 30) || getCssSelector(el)}" measures ${w}×${h}px, and its 24px spacing circle overlaps ${getCssSelector(collidingEl)} or that target's own spacing circle (clearance ${minClearance.toFixed(1)}px, needs 12px or more).`,
          explanation: "Closely packed small targets cause accidental taps/clicks for users with hand tremors or limited fine motor control.",
          ariaFix: `CSS Fix: set min-width: 24px; min-height: 24px; (or add margin/gap so center-to-neighbor clearance is >= 12px).`
        });
      }
    });

    // 16. Deep Alpha-Composited Text Contrast (1.4.3 AA) + Accessible Color Solver
    const contrastClusters = new Map();
    let contrastReported = 0;
    const textCandidates = document.querySelectorAll("h1, h2, h3, h4, h5, h6, p, a, button, label, span, li, td, th, div, strong, em, small");

    for (const el of textCandidates) {
      if (contrastReported >= 60) break;
      if (!isVisible(el)) continue;
      if (el.getAttribute("aria-hidden") === "true" || el.disabled) continue;

      const directText = [...el.childNodes]
        .filter(n => n.nodeType === 3)
        .map(n => n.textContent.trim())
        .join(" ")
        .trim();
      if (!directText || directText.length < 2) continue;

      const cs = getComputedStyle(el);
      const rawFg = parseRgb(cs.color);
      if (!rawFg) continue;
      const bg = getEffectiveBg(el);
      const elOpacity = parseFloat(cs.opacity);
      const effectiveAlpha = rawFg.a * (isNaN(elOpacity) ? 1 : elOpacity);
      const fg = effectiveAlpha < 0.99 ? blendColors({ ...rawFg, a: effectiveAlpha }, bg) : rawFg;

      const ratio = contrastRatio(fg, bg);
      const fontSize = parseFloat(cs.fontSize) || 16;
      const fontWeight = parseInt(cs.fontWeight, 10) || (cs.fontWeight === "bold" ? 700 : 400);
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const minReq = isLarge ? 3.0 : 4.5;

      if (ratio < minReq - 0.02) {
        const fgHex = rgbToHex(fg);
        const bgHex = rgbToHex(bg);
        const sig = `${el.tagName}::${fgHex}::${bgHex}::${Math.round(fontSize)}`;
        const seenCount = (contrastClusters.get(sig) || 0) + 1;
        contrastClusters.set(sig, seenCount);
        // Report up to 8 instances of identical color-pair tokens so systemic CSS token issues are clear without hiding other rules
        if (seenCount > 8) continue;

        contrastReported++;
        const fixAA = suggestAccessibleColor(fg, bg, minReq + 0.08);
        const fixAAA = suggestAccessibleColor(fg, bg, isLarge ? 4.55 : 7.05);

        addIssue(el, {
          ruleId: "color-contrast",
          standard: "WebAIM Contrast / WCAG 1.4.3",
          pour: "Perceivable",
          category: "Color & Visual Contrast",
          summary: `Low Text Contrast ${ratio.toFixed(2)}:1 < ${minReq.toFixed(1)}:1 (${fgHex} on ${bgHex})`,
          description: `Text "${directText.slice(0, 36)}" fails WCAG 1.4.3 ${isLarge ? "Large Text" : "Normal Text"} minimum contrast.`,
          wcag: "1.4.3", level: "AA", severity: ratio < 3.0 ? "serious" : "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: false,
          colorMeta: { fgHex, bgHex, fixAA, fixAAA, ratio: +ratio.toFixed(2), minReq },
          rootCause: `Computed Foreground ${fgHex} on Background ${bgHex} yields ${ratio.toFixed(2)}:1 (${fontSize.toFixed(1)}px, weight ${fontWeight}, ${isLarge ? "Large Text >= 3.0:1" : "Normal Text >= 4.5:1"}).`,
          explanation: "Insufficient luminance contrast makes text unreadable for low-vision users, older adults, and screens in bright glare.",
          ariaFix: `/* Replace ${fgHex} on ${bgHex} with AA-compliant token: */\ncolor: ${fixAA}; /* Achieves >= ${minReq.toFixed(1)}:1 AA (or ${fixAAA} for AAA) */`
        });
      }
    }


    // 17. Non-text Contrast (1.4.11 AA): form field boundaries and icon-only controls
    const ntcClusters = new Map();
    let ntcReported = 0;
    const composedParent = n => n.parentElement || (n.getRootNode && n.getRootNode().host) || null;
    const outerBgOf = n => { const p = composedParent(n); return p ? getEffectiveBg(p) : { r: 255, g: 255, b: 255, a: 1 }; };
    // True when the computed colour walk can't see the real backdrop: a background
    // image or gradient on the way up, or a positioned control with no solid
    // background beneath it (often sitting over a photo or slider).
    function backdropUncertain(n) {
      if (!n) return false;
      let cur = n, positioned = false;
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur);
        if (cs.backgroundImage && cs.backgroundImage !== "none") return true;
        const bg = parseRgb(cs.backgroundColor);
        // A solid layer under a positioned box may not be what is painted behind it.
        if (bg && bg.a >= 0.99) return positioned;
        if (/absolute|fixed|sticky/.test(cs.position)) positioned = true;
        cur = composedParent(cur);
      }
      return positioned;
    }
    function reportNtc(el, sig, data) {
      const seen = (ntcClusters.get(sig) || 0) + 1;
      ntcClusters.set(sig, seen);
      if (seen > 6 || ntcReported >= 30) return;
      ntcReported++;
      addIssue(el, data);
    }
    const fieldSel = "input:not([type='hidden']):not([type='checkbox']):not([type='radio']):not([type='button']):not([type='submit']):not([type='reset']):not([type='image']):not([type='range']):not([type='color']):not([type='file']), select, textarea";
    for (const el of document.querySelectorAll(fieldSel)) {
      if (!isVisible(el) || el.disabled || el.readOnly) continue;
      const cs = getComputedStyle(el);
      const outer = outerBgOf(el);
      const own = getEffectiveBg(el);
      let best = contrastRatio(own, outer);
      let source = `field fill ${rgbToHex(own)}`;
      ["Top", "Right", "Bottom", "Left"].forEach(side => {
        const w = parseFloat(cs[`border${side}Width`]) || 0;
        const st = cs[`border${side}Style`];
        const c = parseRgb(cs[`border${side}Color`]);
        if (w >= 1 && st !== "none" && st !== "hidden" && c && c.a > 0) {
          const bc = c.a < 0.99 ? blendColors(c, outer) : c;
          const r = contrastRatio(bc, outer);
          if (r > best) { best = r; source = `${side.toLowerCase()} border ${rgbToHex(bc)}`; }
        }
      });
      if (best >= 2.98) continue;
      const hasShadow = cs.boxShadow && cs.boxShadow !== "none";
      const fieldUnsure = hasShadow || backdropUncertain(composedParent(el));
      const outerHex = rgbToHex(outer);
      reportNtc(el, `field::${source}::${outerHex}`, {
        ruleId: "non-text-contrast",
        standard: "WCAG 2.2 SC 1.4.11",
        pour: "Perceivable",
        category: "Color & Visual Contrast",
        summary: `Low Field Boundary Contrast ${best.toFixed(2)}:1 < 3.0:1 (<${el.tagName.toLowerCase()}> on ${outerHex})`,
        description: "The visual edge that shows where this form field is has less than 3:1 contrast with its surroundings.",
        wcag: "1.4.11", level: "AA", severity: "moderate",
        verdict: fieldUnsure ? "Needs Review" : "Valid (WCAG Confirmed)",
        srImpact: false,
        colorMeta: { fgHex: source.split(" ").pop(), bgHex: outerHex, fixAA: suggestAccessibleColor(parseRgb(cs.borderBottomColor) || own, outer, 3.1), fixAAA: null, ratio: +best.toFixed(2), minReq: 3.0 },
        rootCause: `Strongest boundary is the ${source}, at ${best.toFixed(2)}:1 against ${outerHex}.${hasShadow ? " A box-shadow is also set; check whether it draws a visible edge." : ""}${fieldUnsure && !hasShadow ? " The backdrop includes an image or overlay that computed colours can't measure; check it visually." : ""}`,
        explanation: "Low-vision users cannot find where to click or type when a field's edge blends into the page.",
        ariaFix: `/* Give the field a boundary of at least 3:1 against ${outerHex} */\nborder: 1px solid ${suggestAccessibleColor(parseRgb(cs.borderBottomColor) || own, outer, 3.1)};`
      });
    }
    for (const el of interactiveEls) {
      if ((el.innerText || "").trim()) continue;
      const icon = el.querySelector("svg, i, [class*='icon']");
      if (!icon || !isVisible(icon)) continue;
      let col = null, how = "icon colour";
      if (icon.tagName.toLowerCase() === "svg") {
        const shape = icon.querySelector("path, circle, rect, polygon, ellipse, line, polyline, use") || icon;
        const scs = getComputedStyle(shape);
        col = scs.fill && scs.fill !== "none" ? parseRgb(scs.fill) : parseRgb(scs.stroke);
        how = scs.fill && scs.fill !== "none" ? "SVG fill" : "SVG stroke";
      } else {
        col = parseRgb(getComputedStyle(icon).color);
      }
      if (!col || col.a === 0) continue;
      const bg = getEffectiveBg(icon);
      const fg = col.a < 0.99 ? blendColors(col, bg) : col;
      const r = contrastRatio(fg, bg);
      if (r >= 2.98) continue;
      const fgHex = rgbToHex(fg), bgHex = rgbToHex(bg);
      const iconUnsure = backdropUncertain(icon);
      reportNtc(el, `icon::${fgHex}::${bgHex}`, {
        ruleId: "non-text-contrast",
        standard: "WCAG 2.2 SC 1.4.11",
        pour: "Perceivable",
        category: "Color & Visual Contrast",
        summary: `Low Icon Contrast ${r.toFixed(2)}:1 < 3.0:1 (${fgHex} on ${bgHex})`,
        description: "This control is shown only as an icon, and the icon has less than 3:1 contrast with its background.",
        wcag: "1.4.11", level: "AA", severity: iconUnsure ? "moderate" : (r < 2 ? "serious" : "moderate"), verdict: iconUnsure ? "Needs Review" : "Valid (WCAG Confirmed)", srImpact: false,
        colorMeta: { fgHex, bgHex, fixAA: suggestAccessibleColor(fg, bg, 3.1), fixAAA: suggestAccessibleColor(fg, bg, 4.6), ratio: +r.toFixed(2), minReq: 3.0 },
        rootCause: `Computed ${how} ${fgHex} on ${bgHex} yields ${r.toFixed(2)}:1. Icon-only controls need 3:1 so people can see what to press.${iconUnsure ? " The control sits on a background image, gradient or overlaid content that computed colours can't measure, so the real backdrop may differ; check it visually." : ""}`,
        explanation: "When the icon is the only way to identify a control, low contrast hides the control from low-vision users.",
        ariaFix: `/* Icon colour that reaches 3:1 on ${bgHex} */\ncolor: ${suggestAccessibleColor(fg, bg, 3.1)}; fill: currentColor;`
      });
    }

    // 18. Focus indicator styles in CSS (2.4.7 AA / 1.4.11 AA)
    let cssSheetsSkipped = 0, focusRulesChecked = 0;
    const focusSeen = new Set();
    const colorProbe = document.createElement("span");
    colorProbe.id = "__a11ylens_color_probe";
    colorProbe.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;";
    document.documentElement.appendChild(colorProbe);
    const cssColorToRgb = v => { colorProbe.style.color = ""; colorProbe.style.color = v; return colorProbe.style.color ? parseRgb(getComputedStyle(colorProbe).color) : null; };
    const firstVisibleFocusable = () => [...document.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")].find(n => isVisible(n) && n.tabIndex >= 0);
    function walkCssRules(list) {
      for (const rule of list) {
        if (focusSeen.size >= 8) return;
        if (rule.cssRules && !rule.selectorText) { try { walkCssRules(rule.cssRules); } catch (e) {} continue; }
        const selText = rule.selectorText || "";
        if (!/:focus/.test(selText)) continue;
        focusRulesChecked++;
        if (/:focus:not\(:focus-visible\)/.test(selText)) continue;
        const st = rule.style;
        const outlineGone = /^(none|hidden)$/.test(st.outlineStyle) || /^(none|0|0px)(\s|$)/.test(st.outline || "") || st.outlineWidth === "0px" || st.outlineWidth === "0";
        const replaced = (st.boxShadow && st.boxShadow !== "none") || st.borderColor || st.borderBottomColor || st.borderTopColor || st.backgroundColor || st.background || st.textDecorationLine || st.textDecoration || st.color || st.outlineColor && !outlineGone;
        let target = null;
        for (const s of selText.split(",")) {
          const base = s.replace(/:focus(-visible|-within)?/g, "").trim();
          if (!base || base === "*") { target = firstVisibleFocusable(); break; }
          try { target = [...document.querySelectorAll(base)].find(isVisible) || null; } catch (e) { target = null; }
          if (target) break;
        }
        if (!target) continue;
        if (outlineGone && !replaced) {
          if (focusSeen.has(selText)) continue;
          focusSeen.add(selText);
          addIssue(target, {
            ruleId: "focus-outline-removed",
            standard: "WCAG 2.2 SC 2.4.7",
            pour: "Operable",
            category: "Keyboard & Focus",
            summary: `CSS Removes the Focus Outline (${selText.slice(0, 60)})`,
            description: "A stylesheet rule turns off the focus outline and sets nothing visible in its place.",
            wcag: "2.4.7", level: "AA", severity: "serious", verdict: "Needs Review", srImpact: false,
            rootCause: `Rule "${selText.slice(0, 120)}" sets outline to none/0 without a box-shadow, border, background or text change. Another rule may still add a visible style, so confirm by tabbing to the element.`,
            explanation: "Keyboard users lose track of where they are on the page when focus is invisible.",
            ariaFix: `${selText.split(",")[0].trim()} {\n  outline: 2px solid #1F4E79;\n  outline-offset: 2px;\n}`
          });
        } else if (st.outlineColor && !outlineGone) {
          const oc = cssColorToRgb(st.outlineColor);
          if (!oc || oc.a === 0) continue;
          const outer = outerBgOf(target);
          const r = contrastRatio(oc.a < 0.99 ? blendColors(oc, outer) : oc, outer);
          if (r >= 2.98 || focusSeen.has("c::" + selText)) continue;
          focusSeen.add("c::" + selText);
          const ocHex = rgbToHex(oc), bgHex = rgbToHex(outer);
          addIssue(target, {
            ruleId: "non-text-contrast",
            standard: "WCAG 2.2 SC 1.4.11 / 2.4.7",
            pour: "Perceivable",
            category: "Color & Visual Contrast",
            summary: `Low Focus Ring Contrast ${r.toFixed(2)}:1 < 3.0:1 (${ocHex} on ${bgHex})`,
            description: "The focus outline colour set in CSS has less than 3:1 contrast with the background around the element.",
            wcag: "1.4.11", level: "AA", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: false,
            colorMeta: { fgHex: ocHex, bgHex, fixAA: suggestAccessibleColor(oc, outer, 3.1), fixAAA: null, ratio: +r.toFixed(2), minReq: 3.0 },
            rootCause: `Rule "${selText.slice(0, 120)}" sets outline-color ${ocHex}; against ${bgHex} that is ${r.toFixed(2)}:1.`,
            explanation: "A faint focus ring is almost as hard to follow as no ring at all.",
            ariaFix: `${selText.split(",")[0].trim()} {\n  outline-color: ${suggestAccessibleColor(oc, outer, 3.1)};\n}`
          });
        }
      }
    }
    for (const sheet of document.styleSheets) {
      let rules = null;
      try { rules = sheet.cssRules; } catch (e) { cssSheetsSkipped++; continue; }
      if (rules) walkCssRules(rules);
    }
    colorProbe.remove();

    // 19. Links told apart by colour alone (1.4.1 A)
    const linkClusters = new Map();
    let linkReported = 0;
    for (const a of document.querySelectorAll("a[href]")) {
      if (linkReported >= 15) break;
      if (!isVisible(a)) continue;
      const linkText = (a.innerText || "").trim();
      if (linkText.length < 2) continue;
      if (a.closest("nav, [role='navigation'], header, footer, [role='menubar'], [role='menu'], [role='tablist']")) continue;
      const block = a.parentElement;
      if (!block) continue;
      const around = [...block.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(" ").replace(/\s+/g, " ").trim();
      if (around.replace(/[|•·,\-–—\s]/g, "").length < 15) continue;
      const acs = getComputedStyle(a), pcs = getComputedStyle(block);
      if (!/inline/.test(acs.display)) continue;
      const decorated = n => /underline/.test(getComputedStyle(n).textDecorationLine);
      const underline = decorated(a) || [...a.querySelectorAll("*")].some(decorated);
      const bottomBorder = (parseFloat(acs.borderBottomWidth) || 0) > 0 && acs.borderBottomStyle !== "none";
      const weightDiff = Math.abs((parseInt(acs.fontWeight, 10) || 400) - (parseInt(pcs.fontWeight, 10) || 400)) >= 300;
      const styleDiff = acs.fontStyle !== pcs.fontStyle;
      const abg = parseRgb(acs.backgroundColor);
      const bgDiff = abg && abg.a > 0 && acs.backgroundColor !== pcs.backgroundColor;
      if (underline || bottomBorder || weightDiff || styleDiff || bgDiff) continue;
      const lc = parseRgb(acs.color), tc = parseRgb(pcs.color);
      if (!lc || !tc) continue;
      const r = contrastRatio(lc, tc);
      if (r >= 2.98) continue;
      const lHex = rgbToHex(lc), tHex = rgbToHex(tc);
      const sig = `${lHex}::${tHex}`;
      const seen = (linkClusters.get(sig) || 0) + 1;
      linkClusters.set(sig, seen);
      if (seen > 3) continue;
      linkReported++;
      addIssue(a, {
        ruleId: "link-color-only",
        standard: "WCAG 2.2 SC 1.4.1 (F73)",
        pour: "Perceivable",
        category: "Color & Visual Contrast",
        summary: `Inline Link Relies on Colour Alone (${lHex} vs text ${tHex}, ${r.toFixed(2)}:1)`,
        description: `The link "${linkText.slice(0, 36)}" sits in a sentence with no underline or other non-colour cue, and its colour is less than 3:1 from the surrounding text.`,
        wcag: "1.4.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: false,
        colorMeta: { fgHex: lHex, bgHex: tHex, fixAA: null, fixAAA: null, ratio: +r.toFixed(2), minReq: 3.0 },
        rootCause: `No underline, border, weight or style difference; link colour ${lHex} vs body text ${tHex} is ${r.toFixed(2)}:1 (needs 3:1 plus a cue on hover and focus, or an underline).`,
        explanation: "People who cannot tell the two colours apart cannot see that the words are a link.",
        ariaFix: `/* Simplest fix: keep links underlined inside text */\np a, li a { text-decoration: underline; }`
      });
    }

    // 20. Open shadow DOM: names, image alt and text contrast inside web components
    const shadowRoots = [];
    const isOwnHost = h => h === dockHost || h === inspectHost || (srBar && h === srBar) || (overlayContainer && h === overlayContainer) || (h.id || "").startsWith("__a11ylens");
    (function collectRoots(root) {
      root.querySelectorAll("*").forEach(h => {
        if (shadowRoots.length >= 50) return;
        if (h.shadowRoot && !isOwnHost(h)) { shadowRoots.push(h.shadowRoot); collectRoots(h.shadowRoot); }
      });
    })(document);
    const flatText = el => {
      let out = "";
      (function walk(n) {
        if (n.nodeType === 3) { out += n.textContent; return; }
        if (n.nodeType !== 1) return;
        if (n.tagName === "SLOT") { n.assignedNodes({ flatten: true }).forEach(walk); return; }
        if (n.tagName === "STYLE" || n.tagName === "SCRIPT") return;
        if (n.shadowRoot) n.shadowRoot.childNodes.forEach(walk); else n.childNodes.forEach(walk);
      })(el);
      return out.replace(/\s+/g, " ").trim();
    };
    const shadowName = el => {
      const root = el.getRootNode();
      const al = (el.getAttribute("aria-label") || "").trim();
      if (al) return al;
      const lb = el.getAttribute("aria-labelledby");
      if (lb) { const t = lb.split(/\s+/).map(id => { const r = root.getElementById && root.getElementById(id); return r ? flatText(r) : ""; }).join(" ").trim(); if (t) return t; }
      if (el.id && root.querySelector) { const l = root.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l && flatText(l)) return flatText(l); }
      const wrap = el.closest("label"); if (wrap && flatText(wrap)) return flatText(wrap);
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
        if (["button", "submit", "reset"].includes((el.type || "").toLowerCase()) && (el.value || "").trim()) return el.value.trim();
        const host = root.host; if (host && (host.getAttribute("aria-label") || "").trim()) return host.getAttribute("aria-label").trim();
        return (el.getAttribute("title") || "").trim();
      }
      const svgT = el.querySelector("svg title"); if (svgT && svgT.textContent.trim()) return svgT.textContent.trim();
      const img = el.querySelector("img[alt]"); if (img && img.alt.trim()) return img.alt.trim();
      return flatText(el) || (el.getAttribute("title") || "").trim();
    };
    let shadowReported = 0;
    const addShadowIssue = (el, data) => {
      if (shadowReported >= 40) return;
      shadowReported++;
      const host = el.getRootNode().host;
      const hostSel = host ? getCssSelector(host) : "";
      addIssue(el, Object.assign({}, data, {
        summary: `Shadow DOM: ${data.summary}`,
        rootCause: `Inside the open shadow root of <${host ? host.tagName.toLowerCase() : "?"}> (${hostSel}). ${data.rootCause}`
      }));
      const last = issues[issues.length - 1];
      last.shadowHost = hostSel;
      last.selector = `${hostSel} >>> ${last.selector}`;
      last.uniqueSelector = `${hostSel} >>> ${last.uniqueSelector}`;
    };
    for (const root of shadowRoots) {
      root.querySelectorAll("button, a[href], [role='button'], [role='link'], [role='checkbox'], [role='switch'], [role='tab'], [role='menuitem']").forEach(el => {
        if (!isVisible(el) || shadowName(el)) return;
        addShadowIssue(el, {
          ruleId: "empty-control-name", pour: "Robust", category: "Links & Controls",
          summary: `Unnamed <${el.tagName.toLowerCase()}> Control`, description: "This control has no accessible name, so a screen reader announces only its role.",
          wcag: "4.1.2", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: "No aria-label, aria-labelledby, text, slotted text, <title> or alt was found.",
          explanation: "Screen reader users hear 'button' with no purpose and cannot tell what it does.",
          ariaFix: `<${el.tagName.toLowerCase()} aria-label="Describe the action">…</${el.tagName.toLowerCase()}>`
        });
      });
      root.querySelectorAll("input:not([type='hidden']), select, textarea").forEach(el => {
        if (!isVisible(el) || shadowName(el)) return;
        addShadowIssue(el, {
          ruleId: "missing-label", pour: "Understandable", category: "Forms & Validation",
          summary: `Unlabelled <${el.tagName.toLowerCase()}> Field`, description: "This form field has no label inside its shadow root or on its host element.",
          wcag: "1.3.1", level: "A", severity: "serious", verdict: "Needs Review", srImpact: true,
          rootCause: "No <label>, aria-label or aria-labelledby resolves inside the shadow root. ElementInternals or slotted labels may still name it; confirm with a screen reader.",
          explanation: "Without a label, screen reader users don't know what to type.",
          ariaFix: `<label for="field">Field name</label>\n<input id="field">`
        });
      });
      root.querySelectorAll("img:not([alt])").forEach(el => {
        if (!isVisible(el)) return;
        addShadowIssue(el, {
          ruleId: "img-alt-missing", pour: "Perceivable", category: "Images & Media",
          summary: "Image Missing alt Attribute", description: "An image inside a web component has no alt attribute.",
          wcag: "1.1.1", level: "A", severity: "critical", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: "<img> has no alt; screen readers may read the file name.",
          explanation: "Blind users miss the image's meaning, or hear a meaningless file name.",
          ariaFix: `<img src="…" alt="Describe the image">  <!-- or alt="" if decorative -->`
        });
      });
      let rootContrast = 0;
      root.querySelectorAll("h1, h2, h3, h4, h5, h6, p, a, button, label, span, li, td, th, div, strong, small").forEach(el => {
        if (rootContrast >= 8 || !isVisible(el)) return;
        const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(" ").trim();
        if (txt.length < 2) return;
        const cs = getComputedStyle(el);
        const raw = parseRgb(cs.color); if (!raw) return;
        const bg = getEffectiveBg(el);
        const fg = raw.a < 0.99 ? blendColors(raw, bg) : raw;
        const ratio = contrastRatio(fg, bg);
        const size = parseFloat(cs.fontSize) || 16, weight = parseInt(cs.fontWeight, 10) || 400;
        const minReq = (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3.0 : 4.5;
        if (ratio >= minReq - 0.02) return;
        rootContrast++;
        const fgHex = rgbToHex(fg), bgHex = rgbToHex(bg);
        addShadowIssue(el, {
          ruleId: "color-contrast", standard: "WebAIM Contrast / WCAG 1.4.3", pour: "Perceivable", category: "Color & Visual Contrast",
          summary: `Low Text Contrast ${ratio.toFixed(2)}:1 < ${minReq.toFixed(1)}:1 (${fgHex} on ${bgHex})`,
          description: `Text "${txt.slice(0, 36)}" fails WCAG 1.4.3 minimum contrast.`,
          wcag: "1.4.3", level: "AA", severity: ratio < 3 ? "serious" : "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: false,
          colorMeta: { fgHex, bgHex, fixAA: suggestAccessibleColor(fg, bg, minReq + 0.08), fixAAA: suggestAccessibleColor(fg, bg, minReq === 3 ? 4.55 : 7.05), ratio: +ratio.toFixed(2), minReq },
          rootCause: `Computed ${fgHex} on ${bgHex} yields ${ratio.toFixed(2)}:1 (${size.toFixed(1)}px).`,
          explanation: "Insufficient contrast makes text unreadable for low-vision users.",
          ariaFix: `color: ${suggestAccessibleColor(fg, bg, minReq + 0.08)};`
        });
      });
    }

    // 21. Dialogs and popovers: focus moved in on open, returned on close (2.4.3 A)
    const openModalNow = [...document.querySelectorAll("dialog[open], [role='dialog'], [role='alertdialog'], [aria-modal='true']")]
      .find(d => !isOwnUiNode(d) && isOverlayShown(d) && (d.getAttribute("aria-modal") === "true" || (d.tagName === "DIALOG" && d.matches(":modal"))));
    if (openModalNow && !openModalNow.contains(document.activeElement) && !overlayWatch.events.some(e => e.el === openModalNow)) {
      overlayWatch.events.push({ type: "focus-not-in-open-modal", el: openModalNow, kind: overlayKind(openModalNow), at: Date.now(), desc: describeNode(openModalNow) });
    }
    const overlayRuleText = {
      "focus-not-moved": { s: "Focus Did Not Move Into the Opened {k}", d: "When this {k} opened, keyboard focus stayed behind it on the page.", f: "Move focus to the first control or the heading inside the {k} when it opens (dialog.showModal() does this for you).", v: "Valid (WCAG Confirmed)", sev: "serious" },
      "focus-not-in-open-modal": { s: "Focus Is Outside the Open {k}", d: "A modal is open but keyboard focus is on the page behind it.", f: "Move focus into the modal when it opens, and keep it there until it closes.", v: "Needs Review", sev: "serious" },
      "focus-not-returned": { s: "Focus Not Returned After the {k} Closed", d: "When this {k} closed, focus went to {landed} instead of back to the control that opened it.", f: "On close, call trigger.focus() on the button that opened the {k}.", v: "Valid (WCAG Confirmed)", sev: "serious" },
      "focus-moved-elsewhere": { s: "Focus Moved Somewhere Unexpected After the {k} Closed", d: "When this {k} closed, focus went to {landed} rather than the control that opened it.", f: "Return focus to the opening control unless the next step clearly needs focus elsewhere.", v: "Needs Review", sev: "moderate" }
    };
    const overlaySeen = new Set();
    for (const ev of overlayWatch.events) {
      const t = overlayRuleText[ev.type];
      if (!t) continue;
      const key = ev.type + "::" + ev.desc;
      if (overlaySeen.has(key)) continue;
      overlaySeen.add(key);
      const k = ev.kind || "dialog";
      const fill = s => s.replace(/\{k\}/g, k).replace(/\{landed\}/g, ev.landed || "the page");
      const when = new Date(ev.at).toLocaleTimeString();
      addIssue(ev.el && ev.el.isConnected ? ev.el : (ev.trigger && ev.trigger.isConnected ? ev.trigger : document.body), {
        ruleId: "dialog-focus-management",
        standard: "WCAG 2.2 SC 2.4.3 / WAI-ARIA APG Dialog",
        pour: "Operable",
        category: "Keyboard & Focus",
        summary: fill(t.s),
        description: fill(t.d),
        wcag: "2.4.3", level: "A", severity: t.sev, verdict: t.v, srImpact: true,
        rootCause: `Observed at ${when} on ${ev.desc}${ev.triggerDesc ? `, opened from ${ev.triggerDesc}` : ""}. A11yLens watches dialogs and popovers while the page is open and checks focus 400 ms after each change.`,
        explanation: "Keyboard and screen reader users get lost when focus stays behind an open dialog or drops to the top of the page after it closes.",
        ariaFix: fill(`// ${t.f}\nconst trigger = document.activeElement;\ndialog.showModal();\n// …on close:\ndialog.close();\ntrigger.focus();`)
      });
    }
    // 22. Complex widgets: data tables, date pickers, custom dropdowns and tabs (v15.2)
    const v152Counts = { component: 0, tooltip: 0, labelInName: 0 };
    const KB_FOCUSABLE = "a[href], button, input:not([type='hidden']), select, textarea, summary, [tabindex]:not([tabindex='-1']), [contenteditable='true']";
    const isKbFocusable = el => !!el && el.matches(KB_FOCUSABLE) && !el.disabled;
    const hasKbInside = el => !!el.querySelector(KB_FOCUSABLE);
    const alreadyFlagged = el => elementsMap.includes(el);
    const textOf = el => (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    const addComponent = (el, data) => { if (v152Counts.component >= 60) return; v152Counts.component++; addIssue(el, data); };

    for (const table of document.querySelectorAll("table, [role='grid'], [role='table']")) {
      if (isOwnUiNode(table) || !isVisible(table)) continue;
      const headers = [...table.querySelectorAll("th, [role='columnheader']")].filter(isVisible);
      const sortable = headers.filter(th => th.hasAttribute("aria-sort") || /\bsort/i.test(th.className + " " + [...th.querySelectorAll("*")].map(n => typeof n.className === "string" ? n.className : "").join(" ")) || th.hasAttribute("data-sort") || th.hasAttribute("data-sortable") || hasOwnClickableCue(th).clickable);
      if (sortable.length) {
        if (!headers.some(th => th.hasAttribute("aria-sort"))) {
          addComponent(sortable[0], {
            ruleId: "table-sort-state",
            standard: "WCAG 2.2 SC 1.3.1 / WAI-ARIA APG Sortable Table",
            pour: "Perceivable", category: "Tables & Grids",
            summary: `Sortable Table Doesn't Expose Its Sort Order (${sortable.length} sortable column${sortable.length > 1 ? "s" : ""})`,
            description: "These column headers look sortable, but no header has aria-sort, so screen reader users can't tell which column is sorted or in which direction.",
            wcag: "1.3.1", level: "A", severity: "moderate", verdict: "Needs Review", srImpact: true,
            rootCause: `Found sort cues (class names, data-sort or click handlers) on: ${sortable.slice(0, 4).map(th => `"${textOf(th).slice(0, 24)}"`).join(", ")}. None of the ${headers.length} headers sets aria-sort. If the table really sorts, the current state must be exposed.`,
            explanation: "Sighted users see an arrow on the sorted column; screen reader users only hear it when aria-sort is set.",
            ariaFix: `<th aria-sort="ascending">\n  <button type="button">Name</button>\n</th>\n<!-- Set aria-sort only on the column that is currently sorted -->`
          });
        }
        for (const th of sortable) {
          if (isKbFocusable(th) || hasKbInside(th) || !hasOwnClickableCue(th).clickable) continue;
          addComponent(th, {
            ruleId: "table-sort-keyboard",
            standard: "WCAG 2.2 SC 2.1.1",
            pour: "Operable", category: "Tables & Grids",
            summary: `Sort Control Works With a Mouse Only ("${textOf(th).slice(0, 30)}")`,
            description: "This column header sorts the table when clicked, but it isn't a button and can't be reached with the keyboard.",
            wcag: "2.1.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `The header has ${hasOwnClickableCue(th).reason} and no focusable control inside it.`,
            explanation: "Keyboard users can't sort the table if the sort trigger isn't focusable.",
            ariaFix: `<th aria-sort="none">\n  <button type="button">${textOf(th).slice(0, 30) || "Column"}</button>\n</th>`
          });
        }
      }
      let rowFlags = 0;
      for (const tr of table.querySelectorAll("tbody tr, [role='row']")) {
        if (rowFlags >= 3) break;
        if (!isVisible(tr) || alreadyFlagged(tr)) continue;
        const cue = hasOwnClickableCue(tr);
        if (!cue.clickable || isKbFocusable(tr) || tr.querySelector("a[href], button, [role='button'], [role='link']")) continue;
        rowFlags++;
        addComponent(tr, {
          ruleId: "table-row-clickable",
          standard: "WCAG 2.2 SC 2.1.1 / 4.1.2",
          pour: "Operable", category: "Tables & Grids",
          summary: `Table Row Opens on Click Only ("${textOf(tr).slice(0, 34)}")`,
          description: "The whole row reacts to a mouse click, but there's no link or button in it that keyboard and screen reader users can use.",
          wcag: "2.1.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: `Row has ${cue.reason}, no tabindex and no link or button inside.`,
          explanation: "Keyboard users can't open the record, and screen readers announce the row as plain text.",
          ariaFix: `<!-- Put a real link on the row's main cell -->\n<td><a href="/records/123">${textOf(tr.cells && tr.cells[0] ? tr.cells[0] : tr).slice(0, 24) || "Open record"}</a></td>`
        });
      }
      const rowControls = [...table.querySelectorAll("tbody input[type='checkbox'], tbody input[type='radio'], tbody [role='checkbox'], tbody [role='radio']")].filter(isVisible);
      if (rowControls.length >= 2) {
        const names = rowControls.map(c => getAccessibleName(c).toLowerCase());
        const counts = names.reduce((m, n) => (n ? m.set(n, (m.get(n) || 0) + 1) : m), new Map());
        const [dupName, dupCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || ["", 0];
        if (dupCount >= 2) {
          const first = rowControls[names.indexOf(dupName)];
          addComponent(first, {
            ruleId: "table-row-control-context",
            standard: "WCAG 2.2 SC 2.4.6 / 1.3.1",
            pour: "Understandable", category: "Tables & Grids",
            summary: `${dupCount} Row Selectors Share the Name "${dupName.slice(0, 30)}"`,
            description: "Each row's checkbox or radio has the same name, so screen reader users can't tell which row they're selecting.",
            wcag: "2.4.6", level: "AA", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
            rootCause: `${dupCount} of ${rowControls.length} row controls in this table are named "${dupName.slice(0, 40)}". Names should include the row's identifying cell.`,
            explanation: "Hearing 'Select, checkbox' ten times gives no clue which record each one belongs to.",
            ariaFix: `<input type="checkbox" id="sel-1" aria-labelledby="sel-1-lbl name-1">\n<span id="sel-1-lbl" hidden>Select</span>\n<td id="name-1">Jane Doe</td>`
          });
        }
      }
    }

    const DATE_TOKENS = new Set(["date", "dob", "birth", "birthday", "birthdate", "datepicker", "calendar", "dtpicker"]);
    const looksLikeDate = v => String(v).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).some(t => DATE_TOKENS.has(t));
    let dateFlags = 0;
    for (const inp of document.querySelectorAll("input")) {
      if (dateFlags >= 8 || !isVisible(inp) || isOwnUiNode(inp)) continue;
      const type = (inp.getAttribute("type") || "text").toLowerCase();
      const hint = [inp.id, inp.name, typeof inp.className === "string" ? inp.className : "", inp.getAttribute("placeholder") || "", inp.getAttribute("data-provide") || ""].join(" ");
      const isDate = type === "date" || (type === "text" && looksLikeDate(hint));
      if (!isDate) continue;
      const wrap = (inp.parentElement && inp.parentElement.closest(".input-group, .date, .datepicker, .form-group, .field, td, li")) || inp.parentElement;
      const trigger = wrap && [...wrap.querySelectorAll("button, a, span, i, svg, img, [role='button']")].find(n => n !== inp && isVisible(n) && /calendar|date|picker|cal\b|cal-|input-group-text|input-group-addon/i.test((typeof n.className === "string" ? n.className : (n.getAttribute && n.getAttribute("class")) || "") + " " + (n.getAttribute("aria-label") || "") + " " + (n.getAttribute("title") || "")));
      if (trigger) {
        const btn = trigger.closest("button, a[href], [role='button'], [tabindex]") || trigger;
        if (!isKbFocusable(btn)) {
          if (!alreadyFlagged(btn)) {
            dateFlags++;
            addComponent(btn, {
              ruleId: "datepicker-trigger",
              standard: "WCAG 2.2 SC 2.1.1 / 4.1.2 / WAI-ARIA APG Date Picker Dialog",
              pour: "Operable", category: "Forms & Validation",
              summary: `Calendar Button Can't Be Reached With the Keyboard (next to ${describeNode(inp)})`,
              description: "The calendar icon beside this date field opens the picker with a mouse, but it isn't a focusable button.",
              wcag: "2.1.1", level: "A", severity: "serious", verdict: "Needs Review", srImpact: true,
              rootCause: `Trigger <${btn.tagName.toLowerCase()}> has no button role and no tabindex. Confirm whether typing a date in the field is a full alternative; if not, this fails 2.1.1.`,
              explanation: "Keyboard users can't open the calendar, and screen readers don't announce that a picker exists.",
              ariaFix: `<button type="button" aria-label="Choose date" aria-haspopup="dialog">\n  <svg aria-hidden="true">…</svg>\n</button>`
            });
          }
        } else if (isKbFocusable(btn) && !btn.hasAttribute("aria-haspopup") && !btn.hasAttribute("aria-expanded")) {
          dateFlags++;
          addComponent(btn, {
            ruleId: "datepicker-trigger",
            standard: "WCAG 2.2 SC 4.1.2 / WAI-ARIA APG Date Picker Dialog",
            pour: "Robust", category: "Forms & Validation",
            summary: `Calendar Button Doesn't Say It Opens a Picker (${describeNode(btn)})`,
            description: "This calendar button has no aria-haspopup or aria-expanded, so screen readers don't announce that it opens a date picker.",
            wcag: "4.1.2", level: "A", severity: "minor", verdict: "Needs Review", srImpact: true,
            rootCause: "The trigger is focusable but exposes no popup state.",
            explanation: "Users expect to hear 'opens dialog' or 'collapsed' before a picker appears.",
            ariaFix: `<button type="button" aria-label="Choose date" aria-haspopup="dialog" aria-expanded="false">…</button>`
          });
        }
      }
      if (type === "text") {
        const nm = (getAccessibleName(inp) + " " + [...(inp.getAttribute("aria-describedby") || "").split(/\s+/)].map(id => { const d = id && document.getElementById(id); return d ? textOf(d) : ""; }).join(" ")).toLowerCase();
        if (!/(dd|mm|yy|yyyy|day|month|year|\d{1,2}\s*[\/.-]\s*\d{1,2})/.test(nm)) {
          dateFlags++;
          addComponent(inp, {
            ruleId: "datepicker-format-hint",
            standard: "WCAG 2.2 SC 3.3.2",
            pour: "Understandable", category: "Forms & Validation",
            summary: `Date Field Doesn't State the Expected Format (${describeNode(inp)})`,
            description: "The label and description don't say how to type the date (for example DD/MM/YYYY). A placeholder alone disappears once typing starts.",
            wcag: "3.3.2", level: "A", severity: "minor", verdict: "Needs Review", srImpact: true,
            rootCause: `Accessible name and description: "${nm.trim().slice(0, 80) || "(none)"}".`,
            explanation: "People who type dates, including screen reader and voice users, need the format before they start.",
            ariaFix: `<label for="dob">Date of birth</label>\n<p id="dob-hint">Use DD/MM/YYYY</p>\n<input id="dob" aria-describedby="dob-hint">`
          });
        }
      }
    }

    let ddFlags = 0;
    for (const t of document.querySelectorAll("[data-bs-toggle='dropdown'], [data-toggle='dropdown'], .dropdown-toggle, .select2-selection, .chosen-single, .ts-control, .choices__inner, [aria-haspopup='listbox']")) {
      if (ddFlags >= 8 || !isVisible(t) || isOwnUiNode(t) || alreadyFlagged(t)) continue;
      const role = getEffectiveRole(t);
      const missing = [];
      if (!t.hasAttribute("aria-expanded")) missing.push("aria-expanded");
      if (!isKbFocusable(t)) missing.push("keyboard focus");
      if (!/button|combobox|link|menuitem/.test(role)) missing.push("a button or combobox role");
      if (!missing.length) continue;
      ddFlags++;
      addComponent(t, {
        ruleId: "custom-dropdown-state",
        standard: "WCAG 2.2 SC 4.1.2 / 2.1.1 / WAI-ARIA APG Combobox",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `Custom Dropdown Is Missing ${missing.join(", ")} (${describeNode(t)})`,
        description: "This custom dropdown or select replacement doesn't expose everything assistive technology needs to operate it.",
        wcag: missing.includes("keyboard focus") ? "2.1.1" : "4.1.2", level: "A",
        severity: missing.includes("keyboard focus") ? "serious" : "moderate",
        verdict: missing.includes("aria-expanded") && missing.length === 1 ? "Needs Review" : "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Effective role: ${role || "none"}. Missing: ${missing.join(", ")}. Some libraries add aria-expanded only after the first open, so recheck after opening it once.`,
        explanation: "Screen reader users need to hear that this opens a list, and whether it's open; keyboard users need to reach it.",
        ariaFix: `<button type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="opts">Choose…</button>\n<ul id="opts" role="listbox" hidden>…</ul>`
      });
    }

    for (const list of document.querySelectorAll("[role='tablist']")) {
      if (isOwnUiNode(list) || !isVisible(list)) continue;
      const tabs = [...list.querySelectorAll("[role='tab']")].filter(isVisible);
      if (!tabs.length) continue;
      const selected = tabs.filter(t => t.getAttribute("aria-selected") === "true");
      const problems = [];
      if (selected.length !== 1) problems.push(`${selected.length} tabs have aria-selected="true" (expected 1)`);
      const badControls = tabs.filter(t => { const id = t.getAttribute("aria-controls"); const panel = id && document.getElementById(id); return !panel || panel.getAttribute("role") !== "tabpanel"; });
      if (badControls.length) problems.push(`${badControls.length} tab(s) don't point to a role="tabpanel" with aria-controls`);
      const tabStops = tabs.filter(t => t.tabIndex >= 0).length;
      if (tabs.length > 2 && tabStops === tabs.length) problems.push("every tab is a Tab stop (expected one, with arrow keys between tabs)");
      if (!problems.length) continue;
      addComponent(list, {
        ruleId: "tabs-pattern",
        standard: "WCAG 2.2 SC 4.1.2 / WAI-ARIA APG Tabs",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `Tab Widget Is Incomplete (${tabs.length} tabs)`,
        description: "This tablist doesn't follow the tabs pattern fully, so screen reader and keyboard users may not know which tab is active or where its content is.",
        wcag: "4.1.2", level: "A", severity: selected.length !== 1 ? "serious" : "moderate",
        verdict: selected.length !== 1 ? "Valid (WCAG Confirmed)" : "Needs Review", srImpact: true,
        rootCause: problems.join("; ") + ".",
        explanation: "Screen readers announce 'tab, selected, 2 of 4' only when the roles and states are complete.",
        ariaFix: `<div role="tablist" aria-label="Sections">\n  <button role="tab" id="t1" aria-selected="true" aria-controls="p1">Overview</button>\n  <button role="tab" id="t2" aria-selected="false" aria-controls="p2" tabindex="-1">Details</button>\n</div>\n<div role="tabpanel" id="p1" aria-labelledby="t1">…</div>`
      });
    }
    let navTabFlags = 0;
    for (const t of document.querySelectorAll("[data-bs-toggle='tab'], [data-toggle='tab'], [data-bs-toggle='pill'], [data-toggle='pill']")) {
      if (navTabFlags >= 1 || !isVisible(t) || t.closest("[role='tablist']") || t.getAttribute("role") === "tab") continue;
      navTabFlags++;
      const group = t.closest(".nav, ul, ol") || t;
      addComponent(group, {
        ruleId: "tabs-pattern",
        standard: "WCAG 2.2 SC 4.1.2 / WAI-ARIA APG Tabs",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `Tabs Are Not Exposed as Tabs (${describeNode(group)})`,
        description: "These controls switch panels like tabs, but have no tab roles, so screen readers announce them as plain links.",
        wcag: "4.1.2", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Found ${group.querySelectorAll("[data-bs-toggle='tab'], [data-toggle='tab'], [data-bs-toggle='pill'], [data-toggle='pill']").length} toggles with data-*-toggle="tab" and no role="tablist" around them.`,
        explanation: "Users don't hear which panel is selected or how many tabs there are.",
        ariaFix: `<ul class="nav nav-tabs" role="tablist">\n  <li role="presentation"><button class="nav-link active" role="tab" aria-selected="true" aria-controls="home" data-bs-toggle="tab">Home</button></li>\n</ul>`
      });
    }

    // 23. Content on hover or focus (1.4.13 AA) and mouse-only tooltips (2.1.1 A) (v15.2)
    const addTooltip = (el, data) => { if (v152Counts.tooltip >= 20) return; v152Counts.tooltip++; addIssue(el, data); };
    for (const t of document.querySelectorAll("[data-bs-toggle='tooltip'], [data-toggle='tooltip'], [data-tooltip], [data-tippy-content], [data-tip], [data-balloon], [aria-describedby]")) {
      if (!isVisible(t) || isOwnUiNode(t) || isKbFocusable(t) || hasKbInside(t) || alreadyFlagged(t)) continue;
      const desc = (t.getAttribute("aria-describedby") || "").split(/\s+/).map(id => id && document.getElementById(id)).find(d => d && d.getAttribute("role") === "tooltip");
      const isTip = t.matches("[data-bs-toggle='tooltip'], [data-toggle='tooltip'], [data-tooltip], [data-tippy-content], [data-tip], [data-balloon]") || desc;
      if (!isTip) continue;
      const tipText = t.getAttribute("data-tooltip") || t.getAttribute("data-tippy-content") || t.getAttribute("data-tip") || t.getAttribute("data-bs-original-title") || t.getAttribute("title") || (desc ? textOf(desc) : "");
      addTooltip(t, {
        ruleId: "tooltip-hover-only",
        standard: "WCAG 2.2 SC 2.1.1 / 1.4.13",
        pour: "Operable", category: "Keyboard & Focus",
        summary: `Tooltip Opens on Mouse Hover Only (${describeNode(t)})`,
        description: "This element shows a tooltip on hover, but it can't receive keyboard focus, so keyboard users never see the tooltip text.",
        wcag: "2.1.1", level: "A", severity: "moderate", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Tooltip text: "${String(tipText).slice(0, 60) || "(set by script)"}". The trigger <${t.tagName.toLowerCase()}> has no tabindex and isn't a control.`,
        explanation: "Information in a tooltip must also be available to people who don't use a mouse.",
        ariaFix: `<button type="button" aria-describedby="tip1">i</button>\n<div role="tooltip" id="tip1">${String(tipText).slice(0, 40) || "Help text"}</div>\n/* Show on :hover and :focus-visible; hide on Esc */`
      });
    }
    const focusSelectors = new Set();
    const hoverRules = [];
    const walkHover = list => {
      for (const rule of list) {
        if (rule.cssRules && !rule.selectorText) { try { walkHover(rule.cssRules); } catch (e) {} continue; }
        const sel = rule.selectorText || "";
        if (/:focus/.test(sel)) sel.split(",").forEach(x => focusSelectors.add(x.trim().replace(/:focus(-within|-visible)?/g, ":hover")));
        if (!/:hover/.test(sel) || hoverRules.length >= 200) continue;
        const st = rule.style;
        const reveals = (st.display && st.display !== "none") || st.visibility === "visible" || (st.opacity && parseFloat(st.opacity) > 0.5) || st.maxHeight && st.maxHeight !== "0px" && st.maxHeight !== "0";
        if (reveals) hoverRules.push(sel);
      }
    };
    for (const sheet of document.styleSheets) { try { walkHover(sheet.cssRules); } catch (e) {} }
    const hoverSeen = new Set();
    for (const selText of hoverRules) {
      for (const part of selText.split(",").map(x => x.trim())) {
        if (!/:hover\s+\S|:hover\s*>|:hover\s*[+~]/.test(part) || focusSelectors.has(part) || hoverSeen.has(part)) continue;
        const target = (() => { try { return [...document.querySelectorAll(part.replace(/:hover/g, ""))].find(n => !isOwnUiNode(n)); } catch (e) { return null; } })();
        const host = (() => { try { return document.querySelector(part.split(":hover")[0].trim() || "body"); } catch (e) { return null; } })();
        if (!target || !host || isOwnUiNode(host)) continue;
        hoverSeen.add(part);
        if (hoverSeen.size > 6) break;
        addTooltip(host, {
          ruleId: "hover-content-no-focus",
          standard: "WCAG 2.2 SC 1.4.13 / 2.1.1",
          pour: "Perceivable", category: "Keyboard & Focus",
          summary: `Content Shows on Hover but Not on Keyboard Focus (${part.slice(0, 50)})`,
          description: "A stylesheet reveals extra content when the pointer is over this element, with no matching :focus or :focus-within rule.",
          wcag: "1.4.13", level: "AA", severity: "moderate", verdict: "Needs Review", srImpact: false,
          rootCause: `Rule "${part.slice(0, 110)}" reveals content on hover. No :focus or :focus-within version was found in readable stylesheets; a script may still handle focus, so check by tabbing to it. Also check the content stays open while hovered and closes with Esc.`,
          explanation: "Keyboard users miss menus and hints that open on hover only, and pointer users lose them if they can't move onto them.",
          ariaFix: `${part.replace(/:hover/, ":hover")},\n${part.replace(/:hover/, ":focus-within")} {\n  /* same reveal styles */\n}`
        });
      }
      if (hoverSeen.size > 6) break;
    }
    const describedIds = new Set([...document.querySelectorAll("[aria-describedby], [aria-labelledby]")].flatMap(n => ((n.getAttribute("aria-describedby") || "") + " " + (n.getAttribute("aria-labelledby") || "")).split(/\s+/)).filter(Boolean));
    for (const tip of document.querySelectorAll("[role='tooltip']")) {
      if (!isVisible(tip) || isOwnUiNode(tip) || (tip.id && describedIds.has(tip.id))) continue;
      addTooltip(tip, {
        ruleId: "tooltip-not-linked",
        standard: "WCAG 2.2 SC 1.3.1 / WAI-ARIA APG Tooltip",
        pour: "Perceivable", category: "ARIA & Screen Reader",
        summary: `Visible Tooltip Isn't Linked to Its Control ("${textOf(tip).slice(0, 36)}")`,
        description: "This tooltip is on screen, but no control points to it with aria-describedby, so screen readers don't read it with the control.",
        wcag: "1.3.1", level: "A", severity: "minor", verdict: "Needs Review", srImpact: true,
        rootCause: `role="tooltip" ${tip.id ? `id="${tip.id}" ` : "with no id "}is not referenced by any aria-describedby or aria-labelledby.`,
        explanation: "Screen reader users hear the control without the hint that sighted users see.",
        ariaFix: `<button aria-describedby="${tip.id || "tip1"}">…</button>\n<div role="tooltip" id="${tip.id || "tip1"}">…</div>`
      });
    }

    // 24. Label in Name (2.5.3 A): the accessible name contains the visible label (v15.2)
    const normName = v => String(v || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
    for (const el of document.querySelectorAll("button, a[href], [role='button'], [role='link'], [role='tab'], [role='menuitem'], input:not([type='hidden']), select, textarea")) {
      if (v152Counts.labelInName >= 20) break;
      if (!isVisible(el) || isOwnUiNode(el)) continue;
      const info = getAccessibleNameInfo(el);
      if (info.source !== "aria-label" && info.source !== "aria-labelledby") continue;
      let visible = "";
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
        const lbl = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest("label");
        if (lbl) { const c = lbl.cloneNode(true); c.querySelectorAll("input, select, textarea").forEach(n => n.remove()); visible = (c.textContent || "").trim(); }
        if (!visible && ["button", "submit", "reset"].includes((el.type || "").toLowerCase())) visible = el.value || "";
      } else {
        visible = el.innerText || "";
      }
      const v = normName(visible), n = normName(info.name);
      if (v.length < 2 || v.length > 60 || !/\p{L}/u.test(v) || n.includes(v)) continue;
      const vWords = v.split(" "), overlap = vWords.filter(w => n.split(" ").includes(w)).length;
      v152Counts.labelInName++;
      addIssue(el, {
        ruleId: "label-in-name",
        standard: "WCAG 2.2 SC 2.5.3",
        pour: "Operable", category: "Links & Controls",
        summary: `Visible Label "${visible.trim().slice(0, 28)}" Isn't in the Accessible Name`,
        description: `The control shows "${visible.trim().slice(0, 40)}" but its ${info.source} gives the name "${info.name.slice(0, 40)}". Speech-input users who say what they see can't activate it.`,
        wcag: "2.5.3", level: "A", severity: "moderate",
        verdict: overlap === 0 ? "Valid (WCAG Confirmed)" : "Needs Review", srImpact: true,
        rootCause: `Visible text: "${visible.trim().slice(0, 60)}". Accessible name from ${info.source}: "${info.name.slice(0, 60)}". ${overlap === 0 ? "No words in common." : `${overlap} of ${vWords.length} visible words appear in the name; the name should contain the visible label, ideally at the start.`}`,
        explanation: "Voice control users say the label they can see. If the name differs, the command doesn't work, and screen reader users hear something different from what is shown.",
        ariaFix: `<!-- Start the name with the visible text, or remove the aria-label -->\n<${el.tagName.toLowerCase()} aria-label="${visible.trim().slice(0, 30)}${info.name ? " – " + info.name.slice(0, 20) : ""}">${visible.trim().slice(0, 30)}</${el.tagName.toLowerCase()}>`
      });
    }

    // 25. ARIA widget patterns: combobox, listbox, menu, accordion, slider, tree,
    //     carousels that move on their own and status messages (v15.3)
    const v153Counts = { widget: 0, criteria: 0 };
    // Skip an element only if it already has a finding for the same criterion.
    const flaggedFor = (el, wcag) => elementsMap.some((e, k) => e === el && issues[k] && issues[k].wcag === wcag);
    const addWidget = (el, data) => { if (v153Counts.widget >= 60 || flaggedFor(el, data.wcag)) return; v153Counts.widget++; addIssue(el, data); };
    const idRef = (el, attr) => (el.getAttribute(attr) || "").split(/\s+/).filter(Boolean).map(id => document.getElementById(id));
    const visibleAll = sel => [...document.querySelectorAll(sel)].filter(n => !isOwnUiNode(n) && isVisible(n));

    for (const cb of visibleAll("[role='combobox']").slice(0, 15)) {
      const problems = [];
      if (!getAccessibleName(cb)) problems.push("it has no accessible name");
      if (!cb.hasAttribute("aria-expanded")) problems.push("aria-expanded is missing");
      const popupRefs = [...idRef(cb, "aria-controls"), ...idRef(cb, "aria-owns")];
      const expanded = cb.getAttribute("aria-expanded") === "true";
      if (!popupRefs.length) problems.push("aria-controls doesn't point to its popup");
      else if (expanded && !popupRefs.some(r => r && /listbox|tree|grid|dialog/.test(r.getAttribute("role") || (r.tagName === "DATALIST" ? "listbox" : "")))) problems.push("the popup it controls is missing or has no listbox, tree, grid or dialog role");
      if (!isKbFocusable(cb) && !cb.querySelector(KB_FOCUSABLE)) problems.push("it can't receive keyboard focus");
      if (!problems.length) continue;
      addWidget(cb, {
        ruleId: "aria-combobox-pattern", standard: "WCAG 2.2 SC 4.1.2 / WAI-ARIA 1.2 combobox",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `Combobox Pattern Incomplete (${describeNode(cb)})`,
        description: "This combobox is missing parts screen readers need to announce its popup and the option in focus.",
        wcag: problems.some(p => p.includes("keyboard")) ? "2.1.1" : "4.1.2", level: "A",
        severity: problems.length > 1 ? "serious" : "moderate",
        verdict: problems.every(p => p.includes("aria-controls")) ? "Needs Review" : "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Problems: ${problems.join("; ")}.`,
        explanation: "With a complete combobox, screen readers say 'combo box, collapsed', then read each option as the user arrows through the list.",
        ariaFix: `<input role="combobox" aria-label="Unit" aria-expanded="false" aria-controls="unit-list" aria-autocomplete="list">\n<ul id="unit-list" role="listbox" hidden>\n  <li role="option" id="u1" aria-selected="false">North</li>\n</ul>`
      });
    }

    for (const lb of visibleAll("[role='listbox']").slice(0, 15)) {
      const opts = lb.querySelectorAll("[role='option']");
      const problems = [];
      if (!getAccessibleName(lb) && !document.querySelector(`[aria-controls~="${CSS.escape(lb.id || "-")}"]`)) problems.push("it has no accessible name");
      if (!opts.length) problems.push("it contains no role=\"option\" children");
      if (!problems.length) continue;
      addWidget(lb, {
        ruleId: "aria-listbox-pattern", standard: "WCAG 2.2 SC 4.1.2 / 1.3.1 / WAI-ARIA 1.2 listbox",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `Listbox Pattern Incomplete (${describeNode(lb)})`,
        description: "This listbox is missing a name or options, so screen reader users can't tell what they are choosing from.",
        wcag: opts.length ? "4.1.2" : "1.3.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Problems: ${problems.join("; ")}.`,
        explanation: "A listbox is announced with its name and the number of options; without them the list is meaningless.",
        ariaFix: `<ul role="listbox" aria-label="Choose a unit">\n  <li role="option" aria-selected="true">North</li>\n  <li role="option" aria-selected="false">South</li>\n</ul>`
      });
    }
    const orphanOption = visibleAll("[role='option']").find(o => !o.closest("[role='listbox'], [role='combobox'], select, datalist, [role='group']"));
    if (orphanOption) addWidget(orphanOption, {
      ruleId: "aria-required-parent", standard: "WCAG 2.2 SC 1.3.1 / WAI-ARIA 1.2 required context",
      pour: "Perceivable", category: "ARIA & Screen Reader",
      summary: `Option Outside a Listbox (${describeNode(orphanOption)})`,
      description: "Elements with role=\"option\" must sit inside a listbox. Outside one, screen readers may ignore them or announce them out of context.",
      wcag: "1.3.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
      rootCause: `No ancestor with role listbox or combobox was found for ${getCssSelector(orphanOption)}.`,
      explanation: "ARIA roles come in families; a child role without its parent breaks the structure assistive technology relies on.",
      ariaFix: `<div role="listbox" aria-label="…">\n  <div role="option">…</div>\n</div>`
    });

    const menuItems = visibleAll("[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio']");
    const orphanItems = menuItems.filter(m => !m.closest("[role='menu'], [role='menubar'], [role='group']"));
    if (orphanItems.length) addWidget(orphanItems[0], {
      ruleId: "aria-required-parent", standard: "WCAG 2.2 SC 1.3.1 / WAI-ARIA 1.2 required context",
      pour: "Perceivable", category: "ARIA & Screen Reader",
      summary: `${orphanItems.length} Menu Item${orphanItems.length > 1 ? "s" : ""} Outside a Menu`,
      description: "Elements with a menuitem role must sit inside role=\"menu\" or role=\"menubar\".",
      wcag: "1.3.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
      rootCause: `First: ${getCssSelector(orphanItems[0])}. No ancestor with role menu, menubar or group.`,
      explanation: "Screen readers switch into a special application mode for menus; broken menu structure leaves users stuck or confused.",
      ariaFix: `<!-- For site navigation, prefer plain links and buttons: -->\n<nav aria-label="Main"><ul><li><a href="/about">About</a></li></ul></nav>`
    });
    for (const menu of visibleAll("[role='menu'], [role='menubar']").slice(0, 10)) {
      if (menu.querySelector("[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio']")) continue;
      addWidget(menu, {
        ruleId: "aria-required-children", standard: "WCAG 2.2 SC 1.3.1 / WAI-ARIA 1.2 required owned elements",
        pour: "Perceivable", category: "ARIA & Screen Reader",
        summary: `Menu Has No Menu Items (${describeNode(menu)})`,
        description: "A role=\"menu\" or role=\"menubar\" must contain menu items. This one doesn't, so screen readers announce an empty menu.",
        wcag: "1.3.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `${getCssSelector(menu)} has a menu role but no menuitem descendants. This often happens when role="menu" is added to ordinary site navigation.`,
        explanation: "Users hear 'menu' and expect arrow-key navigation that isn't there.",
        ariaFix: `<!-- Remove role="menu" from site navigation, or give each item role="menuitem" and arrow-key support -->`
      });
    }

    let accFlags = 0;
    for (const t of visibleAll("[data-bs-toggle='collapse'], [data-toggle='collapse'], .accordion-button, .accordion-toggle, .collapsible-header, [aria-controls][aria-expanded]")) {
      if (accFlags >= 8) break;
      const problems = [];
      if (!t.hasAttribute("aria-expanded")) problems.push("aria-expanded is missing");
      const target = idRef(t, "aria-controls")[0] || (t.getAttribute("data-bs-target") || t.getAttribute("href") || "").startsWith("#") && document.querySelector(t.getAttribute("data-bs-target") || t.getAttribute("href"));
      if (t.hasAttribute("aria-controls") && !idRef(t, "aria-controls")[0]) problems.push("aria-controls points to an id that doesn't exist");
      if (!isKbFocusable(t)) problems.push("it can't receive keyboard focus");
      const role = getEffectiveRole(t);
      if (isKbFocusable(t) && !/button|link|tab|menuitem|combobox|switch|checkbox/.test(role || "")) problems.push("it has no button role");
      if (!problems.length) continue;
      accFlags++;
      addWidget(t, {
        ruleId: "disclosure-pattern", standard: "WCAG 2.2 SC 4.1.2 / 2.1.1 / WAI-ARIA APG Accordion and Disclosure",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `Expand/Collapse Control Incomplete (${describeNode(t)})`,
        description: "This control shows and hides content, but doesn't expose everything screen reader and keyboard users need.",
        wcag: problems.some(p => p.includes("keyboard")) ? "2.1.1" : "4.1.2", level: "A",
        severity: problems.some(p => p.includes("keyboard")) ? "serious" : "moderate",
        verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Problems: ${problems.join("; ")}.${target ? "" : " The panel it controls couldn't be found."}`,
        explanation: "Users need to hear 'button, collapsed' or 'expanded' to know a section can open and whether it is open.",
        ariaFix: `<h3><button type="button" aria-expanded="false" aria-controls="sec1">Fees</button></h3>\n<div id="sec1" hidden>…</div>`
      });
    }

    for (const sl of visibleAll("[role='slider'], [role='spinbutton'], [role='scrollbar'], [role='meter'], [role='progressbar']").slice(0, 12)) {
      const role = sl.getAttribute("role");
      const problems = [];
      const needsValue = role === "slider" || role === "spinbutton" || role === "scrollbar";
      if (needsValue && !sl.hasAttribute("aria-valuenow") && !sl.hasAttribute("aria-valuetext")) problems.push("aria-valuenow is missing");
      if (!getAccessibleName(sl) && role !== "scrollbar") problems.push("it has no accessible name");
      if ((role === "slider" || role === "spinbutton") && !isKbFocusable(sl)) problems.push("it can't receive keyboard focus");
      if (!problems.length) continue;
      addWidget(sl, {
        ruleId: "aria-range-pattern", standard: "WCAG 2.2 SC 4.1.2 / 2.1.1 / WAI-ARIA 1.2 range widgets",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `${role.charAt(0).toUpperCase() + role.slice(1)} Missing ${problems.map(p => p.replace(/ is missing| it /g, " ").trim()).join(", ")}`.slice(0, 120),
        description: `This ${role} doesn't expose its current value, name or focus, so screen reader users can't read or change it.`,
        wcag: problems.some(p => p.includes("keyboard")) ? "2.1.1" : "4.1.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `Problems: ${problems.join("; ")}.`,
        explanation: "Screen readers announce sliders as 'Volume, slider, 40'. Without a value and a name they announce nothing useful.",
        ariaFix: `<div role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="40"></div>\n<!-- or simply <input type="range" aria-label="Volume"> -->`
      });
    }

    for (const ti of visibleAll("[role='treeitem']").slice(0, 200)) {
      const hasGroup = ti.querySelector(":scope > [role='group'], :scope > ul[role='group']") || idRef(ti, "aria-owns").some(n => n && n.getAttribute("role") === "group");
      const notInTree = !ti.closest("[role='tree'], [role='treegrid']");
      if ((hasGroup && !ti.hasAttribute("aria-expanded")) || notInTree) {
        addWidget(ti, {
          ruleId: "aria-tree-pattern", standard: "WCAG 2.2 SC 4.1.2 / 1.3.1 / WAI-ARIA APG Tree View",
          pour: "Robust", category: "ARIA & Screen Reader",
          summary: notInTree ? `Tree Item Outside a Tree (${describeNode(ti)})` : `Tree Item With Children Missing aria-expanded (${describeNode(ti)})`,
          description: notInTree ? "role=\"treeitem\" must sit inside role=\"tree\"." : "This tree item has a nested group, but doesn't say whether it is expanded.",
          wcag: notInTree ? "1.3.1" : "4.1.2", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
          rootCause: notInTree ? "No ancestor with role tree or treegrid." : "A treeitem that owns a group needs aria-expanded=\"true\" or \"false\".",
          explanation: "Screen readers announce 'expanded, level 2, 3 of 5' only when the tree structure and states are complete.",
          ariaFix: `<ul role="tree" aria-label="Files">\n  <li role="treeitem" aria-expanded="false">Reports\n    <ul role="group"><li role="treeitem">2026.pdf</li></ul>\n  </li>\n</ul>`
        });
        break;
      }
    }

    for (const [box, n] of autoMotion.entries()) {
      if (!box.isConnected || isOwnUiNode(box) || n < 2) continue;
      const controls = [...box.querySelectorAll("button, [role='button'], a[href]")].concat([...(box.parentElement ? box.parentElement.querySelectorAll(":scope > button, :scope > [role='button']") : [])]);
      const pause = controls.find(c => /pause|stop|play|halt|freeze/i.test(`${getAccessibleName(c)} ${c.className || ""}`));
      if (pause) continue;
      addWidget(box, {
        ruleId: "auto-moving-content", standard: "WCAG 2.2 SC 2.2.2 Pause, Stop, Hide",
        pour: "Operable", category: "Keyboard & Focus",
        summary: `Carousel Moves on Its Own With No Pause Control (${describeNode(box)})`,
        description: `A11yLens saw this carousel change slides ${n} times without any keyboard or pointer input, and found no pause or stop button.`,
        wcag: "2.2.2", level: "A", severity: "serious", verdict: "Needs Review", confidence: "High", srImpact: true,
        rootCause: `Observed ${n} automatic slide changes since A11yLens was loaded on this page. No control named pause, stop or play was found inside or next to the carousel. Moving content that starts on its own and lasts more than 5 seconds needs a way to pause it; check whether a pause control exists under another name.`,
        explanation: "Moving content distracts people with attention and reading difficulties, and slides can change before screen reader or magnifier users finish reading.",
        ariaFix: `<button type="button" class="carousel-pause" aria-pressed="false">Pause slideshow</button>\n<!-- Also stop rotation while the carousel has focus or hover, and respect prefers-reduced-motion -->`
      });
    }

    let statusFlags = 0;
    for (const st of visibleAll(".toast, .alert, .snackbar, .notification, .flash, .flash-message, .notice, .message-success, .message-error, [class*='toast-'], [class*='snackbar']")) {
      if (statusFlags >= 4) break;
      if (st.closest("[role='status'], [role='alert'], [role='log'], [aria-live], output") || st.querySelector("[role='status'], [role='alert'], [aria-live]")) continue;
      if (st.closest("button, a, nav") || textOf(st).length < 3 || textOf(st).length > 300) continue;
      statusFlags++;
      addWidget(st, {
        ruleId: "status-message-live", standard: "WCAG 2.2 SC 4.1.3 Status Messages",
        pour: "Robust", category: "ARIA & Screen Reader",
        summary: `Message Box Isn't a Live Region ("${textOf(st).slice(0, 40)}")`,
        description: "This looks like a status, success or error message. If it appears after the page loads, screen readers won't announce it without role=\"status\", role=\"alert\" or aria-live.",
        wcag: "4.1.3", level: "AA", severity: "moderate", verdict: "Needs Review", srImpact: true,
        rootCause: `Class names suggest a message (${String(st.className).slice(0, 60)}), and no live region was found on it or around it. If this text was in the page from the start, it doesn't need to be announced; check by triggering the message.`,
        explanation: "Sighted users see 'Saved' appear; screen reader users hear nothing unless the message is in a live region.",
        ariaFix: `<div role="status" aria-live="polite">Changes saved.</div>\n<!-- Errors that need immediate attention: role="alert" -->`
      });
    }

    // 26. More WCAG 2.2 criteria: 1.2.2, 1.3.3, 1.3.4, 1.4.2, 1.4.4, 2.2.1, 2.4.11,
    //     2.5.2, 3.2.2, 3.3.1 and 3.3.8 (v15.3)
    const addCriterion = (el, data) => { if (v153Counts.criteria >= 40 || flaggedFor(el, data.wcag)) return; v153Counts.criteria++; addIssue(el, data); };

    const refresh = document.querySelector("meta[http-equiv='refresh' i]");
    if (refresh) {
      const secs = parseFloat(refresh.getAttribute("content") || "");
      if (isFinite(secs) && secs > 0 && secs < 72000) addCriterion(document.documentElement, {
        ruleId: "meta-refresh", standard: "WCAG 2.2 SC 2.2.1 Timing Adjustable",
        pour: "Operable", category: "Document & Landmarks",
        summary: `Page Refreshes or Redirects After ${secs} Seconds`,
        description: "A meta refresh reloads or redirects the page on a timer the user can't turn off, adjust or extend.",
        wcag: "2.2.1", level: "A", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `<meta http-equiv="refresh" content="${String(refresh.getAttribute("content")).slice(0, 60)}">`,
        explanation: "Screen reader and slow readers lose their place, or the page changes before they finish.",
        ariaFix: `<!-- Remove the meta refresh. Redirect on the server (HTTP 301), or let users choose to refresh. -->`
      });
    }
    const vp = document.querySelector("meta[name='viewport' i]");
    if (vp) {
      const c = (vp.getAttribute("content") || "").toLowerCase();
      const maxScale = parseFloat((c.match(/maximum-scale\s*=\s*([\d.]+)/) || [])[1]);
      if (/user-scalable\s*=\s*(no|0)/.test(c) || (isFinite(maxScale) && maxScale < 2)) addCriterion(document.documentElement, {
        ruleId: "meta-viewport-zoom", standard: "WCAG 2.2 SC 1.4.4 Resize Text",
        pour: "Perceivable", category: "Target Size & Motor",
        summary: "Viewport Blocks Pinch Zoom",
        description: "The viewport meta tag stops people zooming on phones and tablets.",
        wcag: "1.4.4", level: "AA", severity: "serious", verdict: "Valid (WCAG Confirmed)", srImpact: false,
        rootCause: `<meta name="viewport" content="${c.slice(0, 100)}">`,
        explanation: "People with low vision rely on pinch zoom to read text on small screens.",
        ariaFix: `<meta name="viewport" content="width=device-width, initial-scale=1">`
      });
    }

    for (const m of [...document.querySelectorAll("video, audio")].filter(n => !isOwnUiNode(n)).slice(0, 10)) {
      const isVideo = m.tagName === "VIDEO";
      const playing = !m.paused && !m.ended && m.currentTime > 0;
      if ((m.autoplay || playing) && !m.muted && (m.duration > 3 || !isFinite(m.duration) || isNaN(m.duration))) addCriterion(m, {
        ruleId: "media-autoplay-audio", standard: "WCAG 2.2 SC 1.4.2 Audio Control",
        pour: "Perceivable", category: "Images & Media",
        summary: `${isVideo ? "Video" : "Audio"} Plays Sound Automatically (${describeNode(m)})`,
        description: "Sound that starts on its own makes it hard for screen reader users to hear their screen reader.",
        wcag: "1.4.2", level: "A", severity: "serious", verdict: m.controls ? "Needs Review" : "Valid (WCAG Confirmed)", srImpact: true,
        rootCause: `autoplay=${m.autoplay}, muted=${m.muted}, controls=${m.controls}. If it plays for more than 3 seconds, users need a way to pause it or turn the volume down, near the top of the page.`,
        explanation: "Screen reader speech and page audio play over each other.",
        ariaFix: `<${isVideo ? "video" : "audio"} controls muted ...></${isVideo ? "video" : "audio"}>`
      });
      if (isVideo && isVisible(m) && !m.querySelector("track[kind='captions'], track[kind='subtitles']")) addCriterion(m, {
        ruleId: "video-captions", standard: "WCAG 2.2 SC 1.2.2 Captions (Prerecorded)",
        pour: "Perceivable", category: "Images & Media",
        summary: `Video Has No Caption Track (${describeNode(m)})`,
        description: "No <track kind=\"captions\"> was found. Captions may still be burned into the video or provided by the player; check by watching it.",
        wcag: "1.2.2", level: "A", severity: "serious", verdict: "Needs Review", srImpact: false,
        rootCause: "The <video> element has no captions or subtitles track.",
        explanation: "Deaf and hard of hearing users need captions for speech and important sounds.",
        ariaFix: `<video controls>\n  <source src="intro.mp4">\n  <track kind="captions" src="intro.en.vtt" srclang="en" label="English">\n</video>`
      });
    }

    let invalidFlags = 0;
    for (const f of [...document.querySelectorAll("[aria-invalid='true']")].filter(n => !isOwnUiNode(n) && isVisible(n))) {
      if (invalidFlags >= 6) break;
      const msgs = [...idRef(f, "aria-describedby"), ...idRef(f, "aria-errormessage")].filter(Boolean).map(textOf).join(" ").trim();
      if (msgs) continue;
      invalidFlags++;
      addCriterion(f, {
        ruleId: "error-not-associated", standard: "WCAG 2.2 SC 3.3.1 Error Identification",
        pour: "Understandable", category: "Forms & Validation",
        summary: `Invalid Field Has No Linked Error Message (${describeNode(f)})`,
        description: "The field is marked aria-invalid=\"true\", but no error text is linked with aria-describedby or aria-errormessage.",
        wcag: "3.3.1", level: "A", severity: "serious", verdict: "Needs Review", srImpact: true,
        rootCause: "Screen readers announce 'invalid entry' but not what is wrong. If an error message is visible nearby, link it to the field.",
        explanation: "Users need to know which field has an error and how to fix it.",
        ariaFix: `<input id="email" aria-invalid="true" aria-describedby="email-err">\n<p id="email-err">Enter an email address like name@example.com</p>`
      });
    }
    const styledInvalid = [...document.querySelectorAll(".is-invalid, .has-error input, .has-error select, .field-error input, .input-error, .error input")].filter(n => !isOwnUiNode(n) && isVisible(n) && /INPUT|SELECT|TEXTAREA/.test(n.tagName) && n.getAttribute("aria-invalid") !== "true");
    if (styledInvalid.length) addCriterion(styledInvalid[0], {
      ruleId: "error-state-not-exposed", standard: "WCAG 2.2 SC 3.3.1 / 4.1.2",
      pour: "Understandable", category: "Forms & Validation",
      summary: `${styledInvalid.length} Field${styledInvalid.length > 1 ? "s" : ""} Styled as Invalid Without aria-invalid`,
      description: "These fields look like they have an error (by class name), but don't tell assistive technology.",
      wcag: "3.3.1", level: "A", severity: "moderate", verdict: "Needs Review", srImpact: true,
      rootCause: `First: ${getCssSelector(styledInvalid[0])}. Error classes found, but aria-invalid isn't "true".`,
      explanation: "A red border alone isn't announced; set aria-invalid and link the message.",
      ariaFix: `<input class="is-invalid" aria-invalid="true" aria-describedby="err1">`
    });

    let onInputFlags = 0;
    for (const c of [...document.querySelectorAll("select[onchange], input[onchange], input[type='radio'][onclick], select[data-onchange]")].filter(n => !isOwnUiNode(n) && isVisible(n))) {
      const code = c.getAttribute("onchange") || c.getAttribute("onclick") || c.getAttribute("data-onchange") || "";
      if (onInputFlags >= 3 || !/location|href|submit\(|window\.open|navigate|\.go\(/i.test(code)) continue;
      onInputFlags++;
      addCriterion(c, {
        ruleId: "change-of-context-on-input", standard: "WCAG 2.2 SC 3.2.2 On Input",
        pour: "Understandable", category: "Forms & Validation",
        summary: `Changing This Control Navigates or Submits (${describeNode(c)})`,
        description: "Choosing an option runs code that changes the page or submits the form straight away.",
        wcag: "3.2.2", level: "A", severity: "serious", verdict: "Needs Review", srImpact: true,
        rootCause: `Inline handler: ${code.slice(0, 100)}. Keyboard users browsing options with the arrow keys can be sent away on the first option. It passes if users are told beforehand.`,
        explanation: "Changing a setting shouldn't change the context unless people know it will.",
        ariaFix: `<label for="unit">Unit</label>\n<select id="unit">…</select>\n<button type="submit">Go</button>`
      });
    }

    for (const pw of [...document.querySelectorAll("input[type='password'], input[autocomplete='one-time-code'], input[autocomplete='current-password'], input[autocomplete='username']")].filter(n => !isOwnUiNode(n) && isVisible(n)).slice(0, 4)) {
      const paste = (pw.getAttribute("onpaste") || "") + (pw.getAttribute("oncopy") || "") + (pw.getAttribute("ondrop") || "");
      const blocksPaste = /return\s+false|preventDefault/i.test(paste);
      const blocksManager = pw.type === "password" && (pw.getAttribute("autocomplete") || "").toLowerCase() === "off";
      if (!blocksPaste && !blocksManager) continue;
      addCriterion(pw, {
        ruleId: "auth-paste-blocked", standard: "WCAG 2.2 SC 3.3.8 Accessible Authentication (Minimum)",
        pour: "Understandable", category: "Forms & Validation",
        summary: blocksPaste ? `Sign-in Field Blocks Pasting (${describeNode(pw)})` : `Password Field Turns Off Autocomplete (${describeNode(pw)})`,
        description: blocksPaste ? "Blocking paste stops people using a password manager or copying a code, so they must remember and type it." : "autocomplete=\"off\" on a password field can stop password managers filling it in.",
        wcag: "3.3.8", level: "AA", severity: blocksPaste ? "serious" : "minor", verdict: blocksPaste ? "Valid (WCAG Confirmed)" : "Needs Review", srImpact: false,
        rootCause: blocksPaste ? `Inline handler: ${paste.slice(0, 80)}` : `<input type="password" autocomplete="off">. Most browsers ignore this for passwords, but some managers respect it.`,
        explanation: "Remembering or transcribing passwords and codes is a cognitive function test; people with memory or dyslexia-related difficulties are blocked.",
        ariaFix: `<input type="password" autocomplete="current-password">\n<!-- Don't block paste -->`
      });
    }

    const fixedTop = [...document.querySelectorAll("header, nav, div, [role='banner']")].slice(0, 4000).find(n => {
      if (isOwnUiNode(n) || !isVisible(n)) return false;
      const cs = getComputedStyle(n);
      if (cs.position !== "fixed" && cs.position !== "sticky") return false;
      const r = n.getBoundingClientRect();
      return r.top <= 2 && r.height >= 40 && r.height < innerHeight * 0.5 && r.width >= innerWidth * 0.6;
    });
    if (fixedTop) {
      const sp = getComputedStyle(document.documentElement).scrollPaddingTop;
      const spPx = parseFloat(sp) || 0;
      const h = Math.round(fixedTop.getBoundingClientRect().height);
      if (spPx < h - 4) addCriterion(fixedTop, {
        ruleId: "focus-obscured-sticky", standard: "WCAG 2.2 SC 2.4.11 Focus Not Obscured (Minimum)",
        pour: "Operable", category: "Keyboard & Focus",
        summary: `Sticky Header (${h}px) May Cover Focused Elements`,
        description: "When keyboard users tab backwards or jump to an anchor, the focused element can scroll under this fixed or sticky header.",
        wcag: "2.4.11", level: "AA", severity: "moderate", verdict: "Needs Review", srImpact: false,
        rootCause: `${getCssSelector(fixedTop)} is ${getComputedStyle(fixedTop).position} at the top and ${h}px tall; html scroll-padding-top is ${sp}. Check with Shift+Tab and with the focus path recording (Covered flag).`,
        explanation: "If the focused element is completely hidden, keyboard users can't see where they are.",
        ariaFix: `html { scroll-padding-top: ${h + 8}px; }`
      });
    }

    let sensoryFlags = 0;
    const sensoryRe = /\b(click|tap|press|select|use|see)\s+(the\s+)?(red|green|blue|orange|yellow|round|circular|square|left|right|top|bottom)\s+(button|icon|link|box|one|side|corner|arrow)\b|\b(in|on)\s+the\s+(left|right)(-hand)?\s+(column|side|sidebar|panel)\b/i;
    for (const n of [...document.querySelectorAll("p, li, label, .help, .hint, small, span")].filter(x => !isOwnUiNode(x)).slice(0, 3000)) {
      if (sensoryFlags >= 3) break;
      const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(" ");
      const m = own.match(sensoryRe);
      if (!m || !isVisible(n)) continue;
      sensoryFlags++;
      addCriterion(n, {
        ruleId: "sensory-instructions", standard: "WCAG 2.2 SC 1.3.3 Sensory Characteristics",
        pour: "Perceivable", category: "Document & Landmarks",
        summary: `Instruction Relies on Colour, Shape or Position ("${m[0].slice(0, 40)}")`,
        description: "Instructions that only say where something is, or what it looks like, don't work for screen reader users or people who can't see colour.",
        wcag: "1.3.3", level: "A", severity: "minor", verdict: "Needs Review", srImpact: true,
        rootCause: `Text: "${own.trim().slice(0, 120)}". Fine if the control's name is also given.`,
        explanation: "Name the control too: 'Select Submit (the green button)'.",
        ariaFix: `<p>Select <strong>Continue</strong> to go to the next step.</p>`
      });
    }

    let downFlags = 0;
    for (const d of [...document.querySelectorAll("[onmousedown], [ontouchstart], [onpointerdown]")].filter(n => !isOwnUiNode(n) && isVisible(n))) {
      const code = (d.getAttribute("onmousedown") || "") + (d.getAttribute("ontouchstart") || "") + (d.getAttribute("onpointerdown") || "");
      if (downFlags >= 3 || !/location|href|submit|delete|remove|open|navigate|\.click\(/i.test(code)) continue;
      downFlags++;
      addCriterion(d, {
        ruleId: "pointer-down-action", standard: "WCAG 2.2 SC 2.5.2 Pointer Cancellation",
        pour: "Operable", category: "Target Size & Motor",
        summary: `Action Runs on Pointer Down (${describeNode(d)})`,
        description: "The action starts as soon as the pointer goes down, so users can't slide off to cancel a mistaken press.",
        wcag: "2.5.2", level: "A", severity: "moderate", verdict: "Needs Review", srImpact: false,
        rootCause: `Inline handler: ${code.slice(0, 100)}`,
        explanation: "People with tremors often press the wrong target; acting on release lets them move away to cancel.",
        ariaFix: `<!-- Use click (fires on release) instead of mousedown/touchstart -->\n<button type="button" onclick="…">Delete</button>`
      });
    }

    const orientationLock = [];
    const walkOrientation = list => {
      for (const rule of list) {
        if (rule.media && /orientation\s*:\s*(portrait|landscape)/i.test(rule.media.mediaText || "")) {
          for (const inner of rule.cssRules || []) {
            const st = inner.style || {};
            if (/^(html|body|main|#app|#root|\.app|\.wrapper)\b/i.test(inner.selectorText || "") && (/rotate/.test(st.transform || "") || st.display === "none")) orientationLock.push(`${rule.media.mediaText} { ${inner.selectorText} }`);
          }
        } else if (rule.cssRules && !rule.selectorText) { try { walkOrientation(rule.cssRules); } catch (e) {} }
      }
    };
    for (const sheet of document.styleSheets) { try { walkOrientation(sheet.cssRules); } catch (e) {} }
    if (orientationLock.length) addCriterion(document.documentElement, {
      ruleId: "orientation-lock", standard: "WCAG 2.2 SC 1.3.4 Orientation",
      pour: "Perceivable", category: "Document & Landmarks",
      summary: "Stylesheet May Lock the Page to One Orientation",
      description: "A media query hides or rotates the whole page in portrait or landscape.",
      wcag: "1.3.4", level: "AA", severity: "serious", verdict: "Needs Review", srImpact: false,
      rootCause: `Rule: ${orientationLock[0].slice(0, 140)}. Check by rotating a phone or tablet.`,
      explanation: "People with devices mounted on wheelchairs can't rotate them.",
      ariaFix: `/* Remove orientation-only rotation or hiding; let the layout reflow instead */`
    });

    const extraChecks = {
      widgetPatternIssues: v153Counts.widget,
      moreCriteriaIssues: v153Counts.criteria,
      carouselsSeenMoving: [...autoMotion.values()].filter(n => n >= 2).length,
      componentIssues: v152Counts.component,
      tooltipIssues: v152Counts.tooltip,
      labelInNameIssues: v152Counts.labelInName,
      shadowRootsScanned: shadowRoots.length,
      cssSheetsSkipped,
      focusRulesChecked,
      overlaysObserved: overlayWatch.opened,
      overlayIssues: overlaySeen.size
    };

    // --- COMPUTE EXECUTIVE ANALYTICS, HEALTH SCORE & RULE CLUSTERS ---
    const sevWeights = { critical: 12, serious: 6, moderate: 3, minor: 1 };
    let penalty = 0;
    const pourCounts = { Perceivable: 0, Operable: 0, Understandable: 0, Robust: 0 };
    const clusterMap = new Map();

    issues.forEach(iss => {
      pourCounts[iss.pour] = (pourCounts[iss.pour] || 0) + 1;
      if (!clusterMap.has(iss.ruleId)) {
        clusterMap.set(iss.ruleId, {
          ruleId: iss.ruleId,
          wcag: iss.wcag,
          level: iss.level,
          severity: iss.severity,
          pour: iss.pour,
          category: iss.category,
          verdict: iss.verdict,
          sampleSummary: iss.summary,
          count: 0,
          selectors: []
        });
      }
      const cl = clusterMap.get(iss.ruleId);
      cl.count++;
      if (cl.selectors.length < 4) cl.selectors.push(iss.selector);
    });

    // Diminishing-return penalty per rule cluster so 25 identical contrast hits don't distort score vs 5 distinct critical blockers
    clusterMap.forEach(cl => {
      const w = sevWeights[cl.severity] || 2;
      penalty += w * (1 + Math.log2(cl.count));
    });

    const healthScore = Math.max(5, Math.min(100, Math.round(100 - penalty)));
    const grade = healthScore >= 90 ? "A" : healthScore >= 78 ? "B" : healthScore >= 62 ? "C" : healthScore >= 45 ? "D" : "F";
    const ruleClusters = [...clusterMap.values()].sort((a, b) => b.count - a.count);

    window.__a11yLensElements = elementsMap;
    lastKnownCount = issues.length;
    updateDockBadge(lastKnownCount);
    return {
      url: pageHref(),
      routePath: pageRoute(),
      title: redactLevel === "strict" ? "[text]" : redactText(document.title),
      redactLevel,
      timestamp: new Date().toISOString(),
      analytics: {
        domNodesScanned: allNodes.length,
        interactiveControlsCount: interactiveEls.length,
        headingsCount: headings.length,
        landmarksCount: document.querySelectorAll("header, nav, main, aside, footer, [role='banner'], [role='navigation'], [role='main'], [role='complementary'], [role='contentinfo']").length,
        healthScore,
        grade,
        pourCounts,
        ruleClusters,
        extraChecks
      },
      issues
    };
  }

  function drawFocusBox(el, borderColor, bgColor, labelText) {
    const rect = el.getBoundingClientRect();
    const c = ensureOverlayContainer();
    const box = document.createElement("div");
    box.style.cssText = `
      position: absolute;
      top: ${rect.top + window.scrollY - 3}px;
      left: ${rect.left + window.scrollX - 3}px;
      width: ${Math.max(12, rect.width + 6)}px;
      height: ${Math.max(12, rect.height + 6)}px;
      border: 2px solid ${borderColor};
      background: ${bgColor};
      border-radius: 6px;
      box-shadow: 0 0 0 2px #fbfbfc;
    `;
    if (labelText) {
      const tag = document.createElement("div");
      tag.textContent = labelText;
      tag.style.cssText = `
        position: absolute; top: -26px; left: -2px;
        background: ${borderColor}; color: #fff;
        font: bold 12px/18px system-ui, sans-serif; padding: 2px 8px;
        border-radius: 6px; white-space: nowrap;
      `;
      box.appendChild(tag);
    }
    c.appendChild(box);
  }

  function showNavigationFlow() {
    clearOverlays();
    const c = ensureOverlayContainer();
    const focusables = getFocusableElements();
    const points = [];
    const svgNS = "http://www.w3.org/2000/svg";
    const docW = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", String(docW));
    svg.setAttribute("height", String(docH));
    svg.style.cssText = "position:absolute;top:0;left:0;pointer-events:none;";

    focusables.forEach((el, i) => {
      const rect = el.getBoundingClientRect();
      points.push({ x: rect.left + window.scrollX + 10, y: rect.top + window.scrollY + 10 });
      const badge = document.createElement("div");
      badge.textContent = String(i + 1);
      badge.style.cssText = `
        position: absolute; top: ${rect.top + window.scrollY - 10}px; left: ${rect.left + window.scrollX - 10}px;
        min-width: 24px; height: 24px; padding: 0 6px;
        background: #fbfbfc; color: #34495a; font: bold 12px/20px system-ui, sans-serif;
        border-radius: 999px; text-align: center; border: 2px solid #4f6a80;
        box-shadow: 0 2px 6px rgba(40,48,56,0.25);
      `;
      c.appendChild(badge);
    });

    if (points.length > 1) {
      const poly = document.createElementNS(svgNS, "polyline");
      poly.setAttribute("points", points.map(p => `${p.x},${p.y}`).join(" "));
      poly.setAttribute("fill", "none");
      poly.setAttribute("stroke", "#6f8aa0");
      poly.setAttribute("stroke-width", "2");
      poly.setAttribute("stroke-dasharray", "6,4");
      svg.appendChild(poly);
      c.insertBefore(svg, c.firstChild);
    }

    const traverseList = focusables.map((el, i) => ({
      order: i + 1,
      tag: el.tagName.toLowerCase(),
      role: getEffectiveRole(el),
      name: getAccessibleName(el) || "(unlabeled)",
      tabindex: el.getAttribute("tabindex") || "native",
      action: getActionHint(el),
      srScript: generateSrScript(el, srStyle),
      selector: getCssSelector(el)
    }));

    window.__a11yLensFocusables = focusables;
    return { count: focusables.length, items: traverseList };
  }

  function focusTraverseItem(orderIdx) {
    clearOverlays();
    const list = window.__a11yLensFocusables || getFocusableElements();
    const el = list[orderIdx];
    if (!el) return { ok: false };
    el.scrollIntoView({ behavior: "instant", block: "center" });
    try { el.focus({ preventScroll: true }); } catch (e) {}
    announceToSrViewer(el);
    drawFocusBox(el, "#4f6a80", "rgba(79,106,128,0.12)", `#${orderIdx + 1} <${el.tagName.toLowerCase()}> ${getActionHint(el)}`);
    return { ok: true, srScript: generateSrScript(el, srStyle) };
  }

  function showHeadingsOverlay() {
    clearOverlays();
    const c = ensureOverlayContainer();
    const headingColors = { H1: "#8a3324", H2: "#34495a", H3: "#4f6a80", H4: "#3f6b6a", H5: "#6b5310", H6: "#5a3f69" };
    const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(isVisible);
    const items = [];
    let prev = 0;

    headings.forEach((h, i) => {
      const lvl = parseInt(h.tagName[1], 10);
      const skipped = prev > 0 && (lvl - prev > 1);
      prev = lvl;
      const color = headingColors[h.tagName] || "#34495a";
      const rect = h.getBoundingClientRect();

      const pill = document.createElement("div");
      pill.textContent = `${h.tagName}${skipped ? " ⚠ SKIP" : ""}`;
      pill.style.cssText = `
        position: absolute; top: ${rect.top + window.scrollY - 12}px; left: ${rect.left + window.scrollX}px;
        background: ${color}; color: #fff; font: bold 12px/18px system-ui, sans-serif;
        padding: 0 6px; border-radius: 6px; border: 1px solid #fbfbfc;
      `;
      c.appendChild(pill);

      const outline = document.createElement("div");
      outline.style.cssText = `
        position: absolute; top: ${rect.top + window.scrollY}px; left: ${rect.left + window.scrollX}px;
        width: ${rect.width}px; height: ${rect.height}px; border: 2px dashed ${color}; border-radius: 3px;
      `;
      c.appendChild(outline);

      items.push({ idx: i, tag: h.tagName, level: lvl, text: (h.innerText || "").trim().slice(0, 90) || "(empty heading)", skipped, selector: getCssSelector(h) });
    });

    window.__a11yLensHeadings = headings;
    return { count: items.length, items };
  }

  function showActionTagsOverlay() {
    clearOverlays();
    const c = ensureOverlayContainer();
    const targets = [...document.querySelectorAll("button, a[href], input:not([type='hidden']), select, textarea, [role='button'], [role='combobox'], [role='alert'], [role='dialog'], header, nav, main, footer")].filter(isVisible);
    let count = 0;
    targets.slice(0, 220).forEach(el => {
      const role = getEffectiveRole(el);
      const rect = el.getBoundingClientRect();
      if (rect.width < 6 || rect.height < 6) return;
      let color = "#34495a";
      if (role === "button") color = "#35552f";
      else if (["textbox", "searchbox", "combobox", "listbox", "checkbox", "radio"].includes(role)) color = "#6b5310";
      else if (["alert", "dialog"].includes(role)) color = "#8a3324";
      else if (["banner", "navigation", "main", "contentinfo"].includes(role)) color = "#5a3f69";
      const badge = document.createElement("div");
      badge.textContent = role.toUpperCase();
      badge.style.cssText = `
        position: absolute; top: ${rect.top + window.scrollY - 8}px; left: ${rect.left + window.scrollX}px;
        background: ${color}; color: #fff; font: bold 12px/16px system-ui, sans-serif;
        padding: 0 4px; border-radius: 4px; border: 1px solid #fbfbfc; white-space: nowrap;
      `;
      c.appendChild(badge);
      count++;
    });
    return { count };
  }


  // --- SHADOW-DOM COLLAPSIBLE EDGE LAUNCHER & IN-PAGE COLLAPSIBLE SIDE DRAWER ---
  function applyPagePushMargin() {
    if (drawerOpen && !drawerCollapsed && drawerPushPage) {
      document.documentElement.style.transition = "margin-right 0.2s ease";
      document.documentElement.style.marginRight = `${drawerWidth}px`;
    } else {
      document.documentElement.style.marginRight = "";
    }
  }

  function ensureDockHost() {
    if (dockHost && document.body.contains(dockHost)) return dockShadow;
    dockHost = document.createElement("div");
    dockHost.id = "__a11ylens_dock_host__";
    dockHost.setAttribute("aria-hidden", "true");
    dockHost.style.cssText = "position:fixed;top:0;right:0;width:0;height:0;z-index:2147483646;pointer-events:none;";
    dockShadow = dockHost.attachShadow({ mode: "open" });

    const panelUrl = chrome.runtime.getURL("sidepanel.html?mode=drawer");
    const iconUrl = chrome.runtime.getURL("icons/icon32.png");

    dockShadow.innerHTML = `
      <style>
        @font-face { font-family: "Atkinson Hyperlegible Next"; font-weight: 200 800; font-display: swap; src: url(${chrome.runtime.getURL("fonts/AtkinsonHyperlegibleNext.woff2")}) format("woff2"); }
        @font-face { font-family: "JetBrains Mono"; font-weight: 100 800; font-display: swap; src: url(${chrome.runtime.getURL("fonts/JetBrainsMono.woff2")}) format("woff2"); }
        :host {
          --font: "Atkinson Hyperlegible Next", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
          --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace;
          --surface: #fbfbfc; --surface-2: #f3f5f7; --surface-3: #e9ecef;
          --line: #dde1e5; --line-strong: #858c94;
          --text: #33373d; --text-2: #474c53; --muted: #636a72;
          --accent: #6f8aa0; --accent-soft: #edf1f5; --accent-soft-ink: #34495a;
          --crit: #a2452f; --crit-bg: #f7ece8; --crit-ink: #8a3324;
          --ser-bg: #f7efe6; --ser-ink: #7a4419;
          --mod-bg: #f5f1e2; --mod-ink: #66500f;
          --min-bg: #ebf0f2; --min-ink: #2f5566;
          --pass: #557a4d; --pass-bg: #ebf1e8; --pass-ink: #35552f;
          --warn-bg: #f8f4e8; --warn-line: #e8dfc4;
          --code-bg: #f3f5f7; --code-ink: #34495a;
          --lift: 0 8px 24px rgba(40, 48, 56, 0.14);
        }
        @media (prefers-color-scheme: dark) {
          :host {
            --surface: #25282c; --surface-2: #2c3035; --surface-3: #353a40;
            --line: #454b53; --line-strong: #8a929b;
            --text: #e8eaed; --text-2: #d3d7dc; --muted: #b4bac1;
            --accent: #b6c6d3; --accent-soft: #323b44; --accent-soft-ink: #dce6ee;
            --crit: #d99a8b; --crit-bg: #3a302e; --crit-ink: #f0d2ca;
            --ser-bg: #393330; --ser-ink: #eedcc6;
            --mod-bg: #37352b; --mod-ink: #e9e0bd;
            --min-bg: #2e353a; --min-ink: #d4e2e9;
            --pass: #9cb394; --pass-bg: #30382f; --pass-ink: #d3e4cc;
            --warn-bg: #36322a; --warn-line: #5e5640;
            --code-bg: #2c3035; --code-ink: #c6d6e3;
            --lift: 0 8px 24px rgba(0, 0, 0, 0.4);
          }
        }
        * { box-sizing: border-box; font-family: var(--font); }
        button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
        .edge-pill {
          position: fixed; right: 0; top: 42%; transform: translateY(-50%);
          background: var(--surface); color: var(--text);
          border: 1px solid var(--line); border-right: none; border-radius: 12px 0 0 12px;
          padding: 6px 8px 6px 10px; min-height: 40px;
          display: none; align-items: center; gap: 8px;
          box-shadow: var(--lift); pointer-events: auto; cursor: pointer; user-select: none;
          transition: padding-right 0.16s ease;
        }
        .edge-pill.visible { display: flex; }
        .edge-pill:hover { padding-right: 14px; background: var(--surface-2); }
        .edge-pill img { width: 20px; height: 20px; border-radius: 4px; }
        .pill-label { font-size: 12px; font-weight: 700; white-space: nowrap; }
        .pill-arrow { color: var(--muted); font-size: 12px; font-weight: 800; }
        .pill-count { background: var(--crit-bg); color: var(--crit-ink); font-size: 12px; font-weight: 800; padding: 0 8px; border-radius: 999px; display: none; }
        .pill-count.has-count { display: inline-block; }
        .pill-count.zero { background: var(--pass-bg); color: var(--pass-ink); }
        .pill-dismiss { background: transparent; border: none; color: var(--muted); font-size: 12px; cursor: pointer; min-width: 24px; min-height: 24px; border-radius: 6px; }
        .pill-dismiss:hover { color: var(--text); background: var(--surface-3); }

        .drawer-wrap {
          position: fixed; top: 0; right: 0; height: 100vh; width: 420px;
          background: var(--surface); border-left: 1px solid var(--line); box-shadow: var(--lift);
          display: none; flex-direction: column; pointer-events: auto;
          transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .drawer-wrap.open { display: flex; }
        .drawer-wrap.collapsed { transform: translateX(100%); }
        .drawer-handle {
          position: absolute; left: -32px; top: 46%; transform: translateY(-50%);
          width: 32px; padding: 12px 4px;
          background: var(--surface); color: var(--text);
          border: 1px solid var(--line); border-right: none; border-radius: 12px 0 0 12px;
          cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 6px;
          box-shadow: var(--lift); pointer-events: auto;
        }
        .drawer-handle:hover { background: var(--surface-2); }
        .handle-vert { writing-mode: vertical-rl; text-orientation: mixed; transform: rotate(180deg); font-size: 12px; font-weight: 800; color: var(--text); }
        .resize-grip { position: absolute; left: -4px; top: 0; width: 8px; height: 100%; cursor: ew-resize; z-index: 5; }
        .resize-grip:hover { background: var(--accent-soft); }
        .drawer-bar {
          background: var(--surface-2); color: var(--muted);
          padding: 6px 8px; font-size: 12px;
          display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;
          border-bottom: 1px solid var(--line);
        }
        .drawer-bar-title { font-weight: 700; color: var(--text); }
        .drawer-bar-btns { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
        .d-btn {
          background: var(--surface); color: var(--text);
          border: 1px solid var(--line-strong); border-radius: 6px;
          min-height: 28px; padding: 0 8px; font-size: 12px; font-weight: 700; cursor: pointer;
        }
        .d-btn:hover { background: var(--surface-3); }
        .d-btn.active { background: var(--accent-soft); color: var(--accent-soft-ink); border-color: var(--accent); }
        .drawer-frame { flex: 1; width: 100%; height: 100%; border: none; background: var(--surface); }
      </style>

      <div class="edge-pill" id="edgePill" title="Expand A11yLens Side Panel (drag vertically to reposition)">
        <span class="pill-arrow">◀</span>
        <img src="${iconUrl}" alt="" />
        <span class="pill-label">A11yLens</span>
        <span class="pill-count" id="pillCount">0</span>
        <button type="button" class="pill-dismiss" id="pillDismiss" title="Hide edge tab">✕</button>
      </div>

      <div class="drawer-wrap" id="drawerWrap">
        <div class="resize-grip" id="resizeGrip" title="Drag to resize side panel width"></div>
        <button type="button" class="drawer-handle" id="drawerHandle" title="Collapse / Expand Side Panel">
          <span id="handleChevron" aria-hidden="true" style="font-size:12px;font-weight:800;">▶</span>
          <span class="handle-vert">A11yLens</span>
        </button>
        <div class="drawer-bar">
          <span class="drawer-bar-title">◫ In-Page Collapsible Side Panel</span>
          <div class="drawer-bar-btns">
            <button type="button" class="d-btn" id="pushPageBtn" title="Push webpage layout left so side panel never overlaps content">⇄ Push Page</button>
            <button type="button" class="d-btn" id="popNativeBtn" title="Switch back to Chrome Native Side Panel">◫ Native Panel</button>
            <button type="button" class="d-btn" id="collapseDrawerBtn" title="Slide panel closed to edge tab">⇥ Collapse</button>
            <button type="button" class="d-btn" id="closeDrawerBtn" title="Close drawer">✕</button>
          </div>
        </div>
        <iframe class="drawer-frame" id="drawerFrame" allow="clipboard-read; clipboard-write" data-src="${panelUrl}"></iframe>
      </div>
    `;

    document.body.appendChild(dockHost);

    const edgePill = dockShadow.getElementById("edgePill");
    const pillDismiss = dockShadow.getElementById("pillDismiss");
    const drawerWrap = dockShadow.getElementById("drawerWrap");
    const drawerHandle = dockShadow.getElementById("drawerHandle");
    const handleChevron = dockShadow.getElementById("handleChevron");
    const pushPageBtn = dockShadow.getElementById("pushPageBtn");
    const popNativeBtn = dockShadow.getElementById("popNativeBtn");
    const collapseDrawerBtn = dockShadow.getElementById("collapseDrawerBtn");
    const closeDrawerBtn = dockShadow.getElementById("closeDrawerBtn");
    const resizeGrip = dockShadow.getElementById("resizeGrip");

    let isDraggingPill = false;
    let pillMoved = false;
    let startY = 0;
    let startTop = 0;

    edgePill.addEventListener("mousedown", (e) => {
      if (e.target === pillDismiss) return;
      isDraggingPill = true;
      pillMoved = false;
      startY = e.clientY;
      startTop = edgePill.getBoundingClientRect().top + edgePill.offsetHeight / 2;
    });

    window.addEventListener("mousemove", (e) => {
      if (!isDraggingPill) return;
      if (Math.abs(e.clientY - startY) > 5) {
        pillMoved = true;
        const nextTop = Math.max(40, Math.min(window.innerHeight - 40, startTop + (e.clientY - startY)));
        edgePill.style.top = `${nextTop}px`;
      }
    });

    window.addEventListener("mouseup", () => {
      isDraggingPill = false;
    });

    edgePill.addEventListener("click", (e) => {
      if (e.target === pillDismiss || pillMoved) return;
      chrome.runtime.sendMessage({ type: "OPEN_NATIVE_SIDEPANEL" }, (res) => {
        if (chrome.runtime.lastError || !res || !res.ok) {
          openInPageDrawer();
        } else {
          edgePill.classList.remove("visible");
        }
      });
    });

    pillDismiss.addEventListener("click", (e) => {
      e.stopPropagation();
      pillDismissed = true;
      edgePill.classList.remove("visible");
      chrome.storage.local.set({ a11ylens_show_pill_on_close: false });
    });

    function setDrawerCollapsed(collapsed) {
      drawerCollapsed = collapsed;
      drawerWrap.classList.toggle("collapsed", drawerCollapsed);
      handleChevron.textContent = drawerCollapsed ? "◀" : "▶";
      applyPagePushMargin();
    }

    drawerHandle.addEventListener("click", () => {
      setDrawerCollapsed(!drawerCollapsed);
    });

    collapseDrawerBtn.addEventListener("click", () => {
      setDrawerCollapsed(true);
    });

    pushPageBtn.addEventListener("click", () => {
      drawerPushPage = !drawerPushPage;
      pushPageBtn.classList.toggle("active", drawerPushPage);
      applyPagePushMargin();
    });

    popNativeBtn.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "OPEN_NATIVE_SIDEPANEL" }, (res) => {
        if (!chrome.runtime.lastError && res && res.ok) {
          closeInPageDrawer(false);
        }
      });
    });

    closeDrawerBtn.addEventListener("click", () => {
      closeInPageDrawer(true);
    });

    let isResizing = false;
    resizeGrip.addEventListener("mousedown", (e) => {
      e.preventDefault();
      isResizing = true;
      dockShadow.getElementById("drawerFrame").style.pointerEvents = "none";
    });
    window.addEventListener("mousemove", (e) => {
      if (!isResizing) return;
      drawerWidth = Math.max(330, Math.min(780, window.innerWidth - e.clientX));
      drawerWrap.style.width = `${drawerWidth}px`;
      applyPagePushMargin();
    });
    window.addEventListener("mouseup", () => {
      if (isResizing) {
        isResizing = false;
        const fr = dockShadow && dockShadow.getElementById("drawerFrame");
        if (fr) fr.style.pointerEvents = "auto";
      }
    });

    return dockShadow;
  }

  function updateDockBadge(count) {
    if (!dockShadow) return;
    const badge = dockShadow.getElementById("pillCount");
    if (!badge) return;
    if (typeof count === "number") {
      badge.textContent = String(count);
      badge.classList.add("has-count");
      badge.classList.toggle("zero", count === 0);
    } else {
      badge.classList.remove("has-count");
    }
  }

  function showCollapsedEdgePill(count) {
    if (drawerOpen) return;
    ensureDockHost();
    pillDismissed = false;
    chrome.storage.local.set({ a11ylens_show_pill_on_close: true });
    if (typeof count === "number") lastKnownCount = count;
    updateDockBadge(lastKnownCount);
    const edgePill = dockShadow.getElementById("edgePill");
    if (edgePill) edgePill.classList.add("visible");
  }

  function hideCollapsedEdgePill() {
    if (!dockShadow) return;
    const edgePill = dockShadow.getElementById("edgePill");
    if (edgePill) edgePill.classList.remove("visible");
  }

  function openInPageDrawer() {
    ensureDockHost();
    hideCollapsedEdgePill();
    const drawerWrap = dockShadow.getElementById("drawerWrap");
    const frame = dockShadow.getElementById("drawerFrame");
    const handleChevron = dockShadow.getElementById("handleChevron");
    if (frame && !frame.getAttribute("src")) {
      frame.setAttribute("src", frame.getAttribute("data-src"));
    }
    drawerOpen = true;
    drawerCollapsed = false;
    drawerWrap.style.width = `${drawerWidth}px`;
    drawerWrap.classList.add("open");
    drawerWrap.classList.remove("collapsed");
    if (handleChevron) handleChevron.textContent = "▶";
    applyPagePushMargin();
  }

  function closeInPageDrawer(showPillAfter) {
    if (!dockShadow) return;
    const drawerWrap = dockShadow.getElementById("drawerWrap");
    drawerOpen = false;
    drawerCollapsed = false;
    setInspectMode(false, inspectBlockClick);
    if (drawerWrap) drawerWrap.classList.remove("open", "collapsed");
    applyPagePushMargin();
    if (showPillAfter && !pillDismissed) {
      showCollapsedEdgePill(lastKnownCount);
    }
  }

  window.addEventListener("message", (ev) => {
    if (!ev.data || ev.data.source !== "a11ylens-panel") return;
    if (ev.data.type === "TOGGLE_DRAWER_COLLAPSE" && dockShadow) {
      const drawerWrap = dockShadow.getElementById("drawerWrap");
      const handleChevron = dockShadow.getElementById("handleChevron");
      drawerCollapsed = !drawerCollapsed;
      if (drawerWrap) drawerWrap.classList.toggle("collapsed", drawerCollapsed);
      if (handleChevron) handleChevron.textContent = drawerCollapsed ? "◀" : "▶";
      applyPagePushMargin();
    } else if (ev.data.type === "CLOSE_INPAGE_DRAWER") {
      closeInPageDrawer(true);
    }
  });


  // --- v15.0: LIVE CLICK-TO-INSPECT ENGINE WITH ANNOTATED VISUAL INDICATOR, SCREENSHOT PATH & COPY-FOR-DOC ---
  const CONTENT_WCAG_REF = {
    "1.1.1": { name: "Non-text Content", url: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html" },
    "1.3.1": { name: "Info and Relationships", url: "https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html" },
    "1.3.2": { name: "Meaningful Sequence", url: "https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html" },
    "1.3.3": { name: "Sensory Characteristics", url: "https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html" },
    "1.3.5": { name: "Identify Input Purpose", url: "https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html" },
    "1.4.1": { name: "Use of Color", url: "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html" },
    "1.4.3": { name: "Contrast (Minimum)", url: "https://webaim.org/resources/contrastchecker/" },
    "1.4.11": { name: "Non-text Contrast", url: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html" },
    "1.4.12": { name: "Text Spacing", url: "https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html" },
    "2.1.1": { name: "Keyboard", url: "https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html" },
    "2.1.2": { name: "No Keyboard Trap", url: "https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html" },
    "2.4.1": { name: "Bypass Blocks", url: "https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html" },
    "2.4.2": { name: "Page Titled", url: "https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html" },
    "2.4.3": { name: "Focus Order", url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html" },
    "2.4.4": { name: "Link Purpose (In Context)", url: "https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html" },
    "2.4.6": { name: "Headings and Labels", url: "https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html" },
    "2.4.7": { name: "Focus Visible", url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html" },
    "2.5.8": { name: "Target Size (Minimum)", url: "https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html" },
    "3.1.1": { name: "Language of Page", url: "https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html" },
    "3.3.1": { name: "Error Identification", url: "https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html" },
    "3.3.2": { name: "Labels or Instructions", url: "https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html" },
    "3.3.3": { name: "Error Suggestion", url: "https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html" },
    "4.1.2": { name: "Name, Role, Value", url: "https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html" },
    "4.1.3": { name: "Status Messages", url: "https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html" }
  };

  function escapeInspectHtml(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function buildScreenshotPaths(metrics, isIssue) {
    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, "0");
    const ts = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}_${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
    const routeSlug = String(metrics.routePath || "page")
      .replace(/^\/+|\/+$/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .slice(0, 28) || "home";
    const selSlug = String(redactText(metrics.uniqueSelector || metrics.tagName || "element"))
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 30) || "el";
    const statusTag = isIssue ? "ISSUE" : "PASSED";
    const fname = `a11ylens_${ts}_${routeSlug}_${selSlug}_${statusTag}.png`;
    return {
      fileName: fname,
      subPath: `A11yLens_Shots/${fname}`,
      displayPath: `Downloads/A11yLens_Shots/${fname}`
    };
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function annotateScreenshotWithIndicator(rawDataUrl, targetRect, opts) {
    return new Promise((resolve) => {
      if (!rawDataUrl) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const scale = img.width / Math.max(1, window.innerWidth);
          const footerH = Math.round(46 * scale);
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height + footerH;
          const ctx = canvas.getContext("2d");

          // 1. Draw clean base screenshot
          ctx.drawImage(img, 0, 0);

          const isIssue = Boolean(opts.isIssue);
          const accent = isIssue ? "#dc2626" : "#16a34a";
          const accentDark = isIssue ? "#991b1b" : "#166534";

          const pad = Math.round(5 * scale);
          const bx = Math.max(2, Math.round(targetRect.left * scale) - pad);
          const by = Math.max(2, Math.round(targetRect.top * scale) - pad);
          const bw = Math.min(img.width - bx - 2, Math.max(Math.round(18 * scale), Math.round(targetRect.width * scale) + pad * 2));
          const bh = Math.min(img.height - by - 2, Math.max(Math.round(18 * scale), Math.round(targetRect.height * scale) + pad * 2));

          // 2. Subtle peripheral spotlight dim around non-target area (keeps target 100% true-color!)
          ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
          ctx.fillRect(0, 0, img.width, by);
          ctx.fillRect(0, by + bh, img.width, Math.max(0, img.height - (by + bh)));
          ctx.fillRect(0, by, bx, bh);
          ctx.fillRect(bx + bw, by, Math.max(0, img.width - (bx + bw)), bh);

          // 3. White outer contrast halo + crisp status bounding box
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = Math.max(2, Math.round(6 * scale));
          ctx.strokeRect(bx, by, bw, bh);

          ctx.strokeStyle = accent;
          ctx.lineWidth = Math.max(2, Math.round(3.5 * scale));
          ctx.strokeRect(bx, by, bw, bh);

          // 4. Extra-bold L-shaped corner target reticle brackets
          const cLen = Math.min(Math.round(18 * scale), Math.max(Math.round(8 * scale), Math.floor(Math.min(bw, bh) * 0.42)));
          ctx.strokeStyle = accentDark;
          ctx.lineWidth = Math.max(3, Math.round(5.5 * scale));
          ctx.beginPath();
          // Top-left
          ctx.moveTo(bx - 1, by + cLen); ctx.lineTo(bx - 1, by - 1); ctx.lineTo(bx + cLen, by - 1);
          // Top-right
          ctx.moveTo(bx + bw - cLen, by - 1); ctx.lineTo(bx + bw + 1, by - 1); ctx.lineTo(bx + bw + 1, by + cLen);
          // Bottom-left
          ctx.moveTo(bx - 1, by + bh - cLen); ctx.lineTo(bx - 1, by + bh + 1); ctx.lineTo(bx + cLen, by + bh + 1);
          // Bottom-right
          ctx.moveTo(bx + bw - cLen, by + bh + 1); ctx.lineTo(bx + bw + 1, by + bh + 1); ctx.lineTo(bx + bw + 1, by + bh - cLen);
          ctx.stroke();

          // 5. Directional Callout Pointer Arrow + Visual Status Indicator Pill Badge
          const badgeLabel = opts.badgeText || (isIssue ? "⚠ ISSUE FOUND" : "✓ PASSED");
          const fontPx = Math.max(11, Math.round(12.5 * scale));
          ctx.font = `800 ${fontPx}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
          const textW = ctx.measureText(badgeLabel).width;
          const pillPadX = Math.round(12 * scale);
          const pillH = Math.round(28 * scale);
          const pillW = Math.min(img.width - Math.round(20 * scale), Math.round(textW + pillPadX * 2));
          const gap = Math.round(18 * scale);

          // Decide whether callout sits above or below target box
          const placeAbove = by >= (pillH + gap + Math.round(10 * scale));
          const pillY = placeAbove
            ? Math.max(Math.round(6 * scale), by - gap - pillH)
            : Math.min(img.height - pillH - Math.round(6 * scale), by + bh + gap);
          const targetCenterX = bx + bw / 2;
          const pillX = Math.max(
            Math.round(10 * scale),
            Math.min(img.width - pillW - Math.round(10 * scale), Math.round(targetCenterX - pillW / 2))
          );

          // Pointer stem + arrowhead pointing at target box edge
          const arrowTipX = Math.max(bx + Math.round(8 * scale), Math.min(bx + bw - Math.round(8 * scale), Math.round(targetCenterX)));
          const arrowTipY = placeAbove ? by - Math.round(3 * scale) : by + bh + Math.round(3 * scale);
          const arrowBaseY = placeAbove ? pillY + pillH : pillY;
          const headSz = Math.round(8 * scale);

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = Math.max(2, Math.round(5 * scale));
          ctx.beginPath();
          ctx.moveTo(arrowTipX, arrowBaseY);
          ctx.lineTo(arrowTipX, arrowTipY);
          ctx.stroke();

          ctx.strokeStyle = accent;
          ctx.lineWidth = Math.max(2, Math.round(3 * scale));
          ctx.beginPath();
          ctx.moveTo(arrowTipX, arrowBaseY);
          ctx.lineTo(arrowTipX, arrowTipY);
          ctx.stroke();

          ctx.fillStyle = accent;
          ctx.beginPath();
          if (placeAbove) {
            ctx.moveTo(arrowTipX, arrowTipY);
            ctx.lineTo(arrowTipX - headSz, arrowTipY - headSz);
            ctx.lineTo(arrowTipX + headSz, arrowTipY - headSz);
          } else {
            ctx.moveTo(arrowTipX, arrowTipY);
            ctx.lineTo(arrowTipX - headSz, arrowTipY + headSz);
            ctx.lineTo(arrowTipX + headSz, arrowTipY + headSz);
          }
          ctx.closePath();
          ctx.fill();

          // Pill badge background + white border
          ctx.save();
          ctx.shadowColor = "rgba(15, 23, 42, 0.38)";
          ctx.shadowBlur = Math.round(10 * scale);
          drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, Math.round(7 * scale));
          ctx.fillStyle = accentDark;
          ctx.fill();
          ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = "#ffffff";
          ctx.textBaseline = "middle";
          ctx.fillText(badgeLabel, pillX + pillPadX, pillY + pillH / 2, pillW - pillPadX * 2);

          // 6. Bottom Evidence Metadata Ribbon (Status Indicator + Element Path + Screenshot File Path)
          const fy = img.height;
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(0, fy, canvas.width, footerH);
          ctx.fillStyle = accent;
          ctx.fillRect(0, fy, Math.round(8 * scale), footerH);

          const metaFont1 = Math.max(10, Math.round(11.5 * scale));
          const metaFont2 = Math.max(9, Math.round(10 * scale));
          const padLeft = Math.round(16 * scale);

          ctx.font = `700 ${metaFont1}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
          ctx.fillStyle = "#f8fafc";
          const line1 = `${isIssue ? "🔴 [ISSUE FOUND]" : "🟢 [PASSED]"}  Element Path: ${opts.routePath || "/"}  →  ${opts.uniqueSelector || ""}`;
          ctx.fillText(line1, padLeft, fy + Math.round(15 * scale), canvas.width - padLeft * 2);

          ctx.font = `600 ${metaFont2}px ui-monospace, SFMono-Regular, Consolas, monospace`;
          ctx.fillStyle = "#7dd3fc";
          const line2 = `Screenshot Path: ${opts.screenshotPath || ""}  |  UI Region: ${opts.uiLocation || ""}`;
          ctx.fillText(line2, padLeft, fy + Math.round(32 * scale), canvas.width - padLeft * 2);

          resolve(canvas.toDataURL("image/png"));
        } catch (err) {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  }

  async function captureAnnotatedElementScreenshot(targetEl, validIssues, metrics, paths) {
    const prevInspectVis = inspectHost ? inspectHost.style.visibility : "";
    const prevDockVis = dockHost ? dockHost.style.visibility : "";
    const prevSrVis = srBar ? srBar.style.visibility : "";
    const prevOverlayVis = overlayContainer ? overlayContainer.style.visibility : "";

    if (inspectHost) inspectHost.style.visibility = "hidden";
    if (dockHost) dockHost.style.visibility = "hidden";
    if (srBar) srBar.style.visibility = "hidden";
    if (overlayContainer) overlayContainer.style.visibility = "hidden";

    applyShotRedaction(targetEl);
    // Wait one paint cycle so overlays disappear cleanly before captureVisibleTab
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 45)));

    let rawDataUrl = null;
    try {
      const res = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "CAPTURE_TAB_SCREENSHOT" }, (resp) => {
          if (chrome.runtime.lastError || !resp || !resp.ok) resolve(null);
          else resolve(resp.dataUrl);
        });
      });
      rawDataUrl = res;
    } catch (e) {}

    removeShotRedaction();
    if (inspectHost) inspectHost.style.visibility = prevInspectVis || "visible";
    if (dockHost) dockHost.style.visibility = prevDockVis || "visible";
    if (srBar) srBar.style.visibility = prevSrVis || "visible";
    if (overlayContainer) overlayContainer.style.visibility = prevOverlayVis || "visible";

    if (!rawDataUrl) return null;

    const r = targetEl.getBoundingClientRect();
    const isIssue = validIssues && validIssues.length > 0;
    const shortSel = String(metrics.uniqueSelector || metrics.tagName).slice(0, 38);
    let badgeText = `✓ PASSED (WCAG 2.2 AA • ${metrics.contrastRatio}:1) — ${shortSel}`;
    if (isIssue) {
      const top = validIssues[0];
      badgeText = `⚠ ISSUE (${top.severity.toUpperCase()} • WCAG ${top.wcag}) — ${shortSel}`;
    }

    return await annotateScreenshotWithIndicator(rawDataUrl, r, {
      isIssue,
      badgeText,
      routePath: metrics.routePath,
      uniqueSelector: metrics.uniqueSelector,
      uiLocation: metrics.uiLocation,
      screenshotPath: paths.displayPath
    });
  }

  function buildLiveInspectDocumentationBundle(payload) {
    const m = payload.metrics || {};
    const validIssues = payload.validIssues || [];
    const advisoryIssues = payload.advisoryIssues || [];
    const isIssue = payload.status === "ISSUE_FOUND" && validIssues.length > 0;
    const shotPath = payload.screenshotPath || "Not captured";
    const shotUrl = payload.screenshotUrl || "";

    const indicatorBg = isIssue ? "#991b1b" : "#166534";
    const indicatorBorder = isIssue ? "#dc2626" : "#16a34a";
    const indicatorPillBg = isIssue ? "#fee2e2" : "#dcfce7";
    const indicatorPillFg = isIssue ? "#991b1b" : "#166534";
    const topSeverity = isIssue ? validIssues[0].severity.toUpperCase() : "COMPLIANT";
    const indicatorText = isIssue
      ? `🔴 ISSUE FOUND — ${validIssues.length} Valid WCAG 2.2 Defect${validIssues.length > 1 ? "s" : ""} (Highest Severity: ${topSeverity})`
      : `🟢 PASSED — 0 Valid WCAG 2.2 Defects (Verified Compliant Element)`;

    let findingsHtml = "";
    let findingsPlain = "";

    if (isIssue) {
      findingsHtml = validIssues.map((iss, i) => {
        const ref = CONTENT_WCAG_REF[iss.wcag] || { name: "WCAG 2.2 Criterion", url: "https://www.w3.org/TR/WCAG22/" };
        return `
          <div style="border:1px solid #fecaca;border-left:4px solid #dc2626;background:#fffafa;padding:10px 12px;border-radius:5px;margin:8px 0;">
            <div style="font-size:12px;font-weight:bold;color:#991b1b;margin-bottom:4px;">
              Finding ${i + 1}: [${escapeInspectHtml(iss.severity.toUpperCase())}] ${escapeInspectHtml(iss.summary)}
            </div>
            <div style="font-size:12px;margin-bottom:4px;">
              <strong>Category:</strong> ${escapeInspectHtml(iss.category)} (${escapeInspectHtml(iss.pour)}) &nbsp;|&nbsp;
              <strong>WCAG 2.2:</strong> <a href="${escapeInspectHtml(ref.url)}">${escapeInspectHtml(iss.wcag)} ${escapeInspectHtml(ref.name)} (Level ${escapeInspectHtml(iss.level)})</a> &nbsp;|&nbsp;
              <strong>Verdict:</strong> ${escapeInspectHtml(iss.verdict)}
            </div>
            <div style="font-size:12px;margin-bottom:4px;"><strong>Root Cause:</strong> ${escapeInspectHtml(iss.rootCause)}</div>
            <div style="font-size:12px;margin-bottom:4px;"><strong>User Impact:</strong> ${escapeInspectHtml(iss.explanation)}</div>
            <div style="font-size:12px;margin-bottom:3px;"><strong>Recommended Fix (HTML / ARIA / CSS):</strong></div>
            <pre style="background:#1e293b;color:#f8fafc;padding:8px 10px;border-radius:4px;font-size:11.5px;white-space:pre-wrap;margin:0;">${escapeInspectHtml(iss.ariaFix)}</pre>
          </div>
        `;
      }).join("");

      findingsPlain = validIssues.map((iss, i) => {
        const ref = CONTENT_WCAG_REF[iss.wcag] || { name: "WCAG 2.2", url: "https://www.w3.org/TR/WCAG22/" };
        return [
          `FINDING ${i + 1}: [${iss.severity.toUpperCase()}] ${iss.summary}`,
          `  Category: ${iss.category} (${iss.pour}) | Verdict: ${iss.verdict}`,
          `  WCAG 2.2: ${iss.wcag} ${ref.name} (Level ${iss.level}) — ${ref.url}`,
          `  Root Cause: ${iss.rootCause}`,
          `  User Impact: ${iss.explanation}`,
          `  Suggested Fix:\n${iss.ariaFix}`
        ].join("\n");
      }).join("\n\n");
    } else {
      const advNote = advisoryIssues.length > 0
        ? `<p style="font-size:12px;color:#92400e;background:#fef3c7;padding:6px 8px;border-radius:4px;"><strong>Advisory Note:</strong> 0 normative WCAG failures (${advisoryIssues.length} optional review item: ${escapeInspectHtml(advisoryIssues[0].summary)}).</p>`
        : "";
      findingsHtml = `
        <div style="border:1px solid #bbf7d0;border-left:4px solid #16a34a;background:#f0fdf4;padding:10px 12px;border-radius:5px;margin:8px 0;font-size:12.5px;color:#14532d;">
          <strong>✓ Verified Compliance Metrics:</strong>
          Role: <code>${escapeInspectHtml(m.role)}</code> &nbsp;|&nbsp;
          Accessible Name: <strong>"${escapeInspectHtml(m.accessibleName)}"</strong> &nbsp;|&nbsp;
          Contrast Ratio: <strong>${m.contrastRatio}:1</strong> (Required &ge; ${m.contrastMinReq}:1) &nbsp;|&nbsp;
          Target Size: <strong>${m.width}&times;${m.height}px</strong> &nbsp;|&nbsp;
          Keyboard Focus: <strong>${m.focusable ? "Focusable" : "Static / Non-Tab"}</strong>
        </div>
        ${advNote}
      `;
      findingsPlain = [
        `VERIFIED COMPLIANCE METRICS:`,
        `  Role: ${m.role} | Accessible Name: "${m.accessibleName}"`,
        `  Contrast Ratio: ${m.contrastRatio}:1 (Required >= ${m.contrastMinReq}:1)`,
        `  Target Size: ${m.width}x${m.height}px | Keyboard Focus: ${m.focusable ? "Focusable" : "Static"}`
      ].join("\n");
    }

    const shotHtml = shotUrl
      ? `<div style="margin-top:10px;">
          <p style="margin:0 0 5px 0;font-size:12.5px;"><strong>Annotated Screenshot Evidence (with Visual Target Indicator):</strong><br/>
          <span style="font-size:11.5px;color:#475569;">File Path: <code>${escapeInspectHtml(shotPath)}</code></span></p>
          <img src="${shotUrl}" style="max-width:680px;width:100%;border:2px solid ${indicatorBorder};border-radius:6px;display:block;" alt="Annotated accessibility inspection screenshot with indicator" />
        </div>`
      : "";

    const richHtml = `
      <div style="font-family:Calibri,Arial,sans-serif;border:2px solid ${indicatorBorder};border-radius:8px;overflow:hidden;margin-bottom:16px;background:#ffffff;color:#0f172a;">
        <div style="background:${indicatorBg};color:#ffffff;padding:10px 14px;font-size:14px;font-weight:bold;">
          ${escapeInspectHtml(indicatorText)}
        </div>
        <div style="padding:12px 16px;">
          <table style="border-collapse:collapse;width:100%;font-size:12.5px;margin-bottom:10px;">
            <tr>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;width:185px;"><strong>Status Indicator</strong></td>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:${indicatorPillBg};color:${indicatorPillFg};font-weight:bold;">${escapeInspectHtml(indicatorText)}</td>
            </tr>
            <tr>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Page URL &amp; Route Path</strong></td>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;"><a href="${escapeInspectHtml(m.pageUrl)}">${escapeInspectHtml(m.pageUrl)}</a><br/><code>Route: ${escapeInspectHtml(m.routePath)}</code></td>
            </tr>
            <tr>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>UI Region &amp; Position</strong></td>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;"><strong>${escapeInspectHtml(m.uiRegion)}</strong> &bull; ${escapeInspectHtml(m.uiLocation)}</td>
            </tr>
            <tr>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Element CSS Selector Path</strong></td>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;"><code>&lt;${escapeInspectHtml(m.tagName)}&gt;</code> &rarr; <code>${escapeInspectHtml(m.uniqueSelector)}</code></td>
            </tr>
            <tr>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>XPath &amp; DOM Path</strong></td>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;"><strong>XPath:</strong> <code>${escapeInspectHtml(m.xpath)}</code><br/><strong>DOM:</strong> <code>${escapeInspectHtml(m.domPath)}</code></td>
            </tr>
            <tr>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Screenshot File Path</strong></td>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;"><code>${escapeInspectHtml(shotPath)}</code></td>
            </tr>
            <tr>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Screen Reader (NVDA/JAWS)</strong></td>
              <td style="padding:5px 8px;border:1px solid #cbd5e1;font-family:Consolas,monospace;">"${escapeInspectHtml(m.srScript)}"</td>
            </tr>
          </table>
          ${findingsHtml}
          ${shotHtml}
        </div>
      </div>
    `.trim();

    const plainText = [
      `============================================================`,
      `A11YLENS LIVE ELEMENT INSPECTION — ${indicatorText}`,
      `============================================================`,
      `STATUS INDICATOR : ${isIssue ? "ISSUE FOUND (" + topSeverity + ")" : "PASSED (WCAG 2.2 COMPLIANT)"}`,
      `PAGE URL         : ${m.pageUrl}`,
      `ROUTE PATH       : ${m.routePath}`,
      `UI REGION & POS  : ${m.uiRegion} | ${m.uiLocation}`,
      `CSS SELECTOR PATH: ${m.uniqueSelector}`,
      `XPATH LOCATOR    : ${m.xpath}`,
      `DOM BREADCRUMB   : ${m.domPath}`,
      `SCREENSHOT PATH  : ${shotPath}`,
      `SR ANNOUNCEMENT  : "${m.srScript}"`,
      `------------------------------------------------------------`,
      findingsPlain,
      `============================================================`
    ].join("\n");

    return { richHtml, plainText };
  }

  async function copyRichBundleToClipboard(richHtml, plainText) {
    // 1. Primary modern ClipboardItem API (works on HTTPS & localhost)
    if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([richHtml], { type: "text/html" }),
            "text/plain": new Blob([plainText], { type: "text/plain" })
          })
        ]);
        return { ok: true, mode: "rich-clipboard-api" };
      } catch (e) {}
    }

    // 2. Rich-HTML contenteditable selection fallback (works on HTTP internal dev/QA servers too!)
    try {
      const host = document.createElement("div");
      host.contentEditable = "true";
      host.setAttribute("aria-hidden", "true");
      host.style.cssText = "position:fixed;left:-99999px;top:0;width:680px;opacity:0;pointer-events:none;z-index:-1;";
      host.innerHTML = richHtml;
      document.body.appendChild(host);

      const range = document.createRange();
      range.selectNodeContents(host);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      const copied = document.execCommand("copy");
      sel.removeAllRanges();
      host.remove();
      if (copied) return { ok: true, mode: "rich-exec-command" };
    } catch (e2) {}

    // 3. Plain-text fallback
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(plainText);
      return { ok: true, mode: "plain-text" };
    }
    return { ok: false, mode: "failed" };
  }

  function triggerScreenshotDownload(payload, saveAsDialog, cb) {
    if (!payload || !payload.screenshotUrl) {
      if (cb) cb({ ok: false });
      return;
    }
    chrome.runtime.sendMessage(
      {
        type: "DOWNLOAD_SCREENSHOT",
        dataUrl: payload.screenshotUrl,
        subPath: payload.screenshotSubPath,
        saveAs: Boolean(saveAsDialog)
      },
      (res) => {
        if (chrome.runtime.lastError) {
          if (cb) cb({ ok: false });
        } else if (cb) {
          cb(res || { ok: false });
        }
      }
    );
  }

  function ensureInspectHost() {
    if (inspectHost && document.body.contains(inspectHost)) return inspectShadow;
    inspectHost = document.createElement("div");
    inspectHost.id = "__a11ylens_inspect_host__";
    inspectHost.setAttribute("aria-hidden", "true");
    inspectHost.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
    inspectShadow = inspectHost.attachShadow({ mode: "open" });

    inspectShadow.innerHTML = `
      <style>
        @font-face { font-family: "Atkinson Hyperlegible Next"; font-weight: 200 800; font-display: swap; src: url(${chrome.runtime.getURL("fonts/AtkinsonHyperlegibleNext.woff2")}) format("woff2"); }
        @font-face { font-family: "JetBrains Mono"; font-weight: 100 800; font-display: swap; src: url(${chrome.runtime.getURL("fonts/JetBrainsMono.woff2")}) format("woff2"); }
        :host {
          --font: "Atkinson Hyperlegible Next", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
          --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace;
          --surface: #fbfbfc; --surface-2: #f3f5f7; --surface-3: #e9ecef;
          --line: #dde1e5; --line-strong: #858c94;
          --text: #33373d; --text-2: #474c53; --muted: #636a72;
          --accent: #6f8aa0; --accent-soft: #edf1f5; --accent-soft-ink: #34495a;
          --crit: #a2452f; --crit-bg: #f7ece8; --crit-ink: #8a3324;
          --ser-bg: #f7efe6; --ser-ink: #7a4419;
          --mod-bg: #f5f1e2; --mod-ink: #66500f;
          --min-bg: #ebf0f2; --min-ink: #2f5566;
          --pass: #557a4d; --pass-bg: #ebf1e8; --pass-ink: #35552f;
          --warn-bg: #f8f4e8; --warn-line: #e8dfc4;
          --code-bg: #f3f5f7; --code-ink: #34495a;
          --lift: 0 8px 24px rgba(40, 48, 56, 0.14);
        }
        @media (prefers-color-scheme: dark) {
          :host {
            --surface: #25282c; --surface-2: #2c3035; --surface-3: #353a40;
            --line: #454b53; --line-strong: #8a929b;
            --text: #e8eaed; --text-2: #d3d7dc; --muted: #b4bac1;
            --accent: #b6c6d3; --accent-soft: #323b44; --accent-soft-ink: #dce6ee;
            --crit: #d99a8b; --crit-bg: #3a302e; --crit-ink: #f0d2ca;
            --ser-bg: #393330; --ser-ink: #eedcc6;
            --mod-bg: #37352b; --mod-ink: #e9e0bd;
            --min-bg: #2e353a; --min-ink: #d4e2e9;
            --pass: #9cb394; --pass-bg: #30382f; --pass-ink: #d3e4cc;
            --warn-bg: #36322a; --warn-line: #5e5640;
            --code-bg: #2c3035; --code-ink: #c6d6e3;
            --lift: 0 8px 24px rgba(0, 0, 0, 0.4);
          }
        }
        * { box-sizing: border-box; font-family: var(--font); }
        button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
        .hover-box {
          position: absolute; border: 2px dashed var(--accent); background: rgba(111, 138, 160, 0.10);
          border-radius: 4px; pointer-events: none; display: none;
          transition: top 0.04s linear, left 0.04s linear, width 0.04s linear, height 0.04s linear;
        }
        .hover-tag {
          position: absolute; top: -26px; left: -2px;
          background: var(--surface); color: var(--accent-soft-ink); border: 1px solid var(--line);
          font: 700 12px/18px var(--mono); padding: 2px 8px; border-radius: 6px; white-space: nowrap;
          box-shadow: var(--lift);
        }
        .select-box {
          position: absolute; border: 2px solid var(--pass); background: rgba(85, 122, 77, 0.10);
          border-radius: 6px; pointer-events: none; display: none; box-shadow: 0 0 0 2px #fbfbfc;
        }
        .select-box.is-issue { border-color: var(--crit); background: rgba(162, 69, 47, 0.10); }
        .select-badge {
          position: absolute; top: -28px; left: -2px;
          background: var(--pass-bg); color: var(--pass-ink); border: 1px solid var(--pass);
          font-size: 12px; font-weight: 800; padding: 2px 8px; border-radius: 6px; white-space: nowrap;
        }
        .select-box.is-issue .select-badge { background: var(--crit-bg); color: var(--crit-ink); border-color: var(--crit); }
        .inspect-card {
          position: fixed; width: 420px; max-width: calc(100vw - 24px); max-height: 80vh; overflow-y: auto;
          background: var(--surface); color: var(--text);
          border-radius: 12px; border: 1px solid var(--line); box-shadow: var(--lift);
          pointer-events: auto; display: none; z-index: 10; font-size: 12px;
        }
        .ic-hdr {
          padding: 8px 10px; display: flex; align-items: center; justify-content: space-between;
          gap: 6px; flex-wrap: wrap; position: sticky; top: 0; z-index: 2; border-bottom: 1px solid var(--line);
        }
        .ic-hdr.hdr-issue { background: var(--crit-bg); color: var(--crit-ink); }
        .ic-hdr.hdr-pass { background: var(--pass-bg); color: var(--pass-ink); }
        .ic-hdr-title { font-weight: 800; font-size: 14px; display: flex; align-items: center; gap: 6px; }
        .ic-hdr-btns { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .ic-top-btn, .ic-close, .ic-btn {
          background: var(--surface); color: var(--text);
          border: 1px solid var(--line-strong); border-radius: 6px;
          min-height: 28px; min-width: 28px; padding: 0 8px;
          font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap;
        }
        .ic-top-btn:hover, .ic-close:hover, .ic-btn:hover { background: var(--surface-3); }
        .ic-btn-primary { background: var(--accent-soft); color: var(--accent-soft-ink); border-color: var(--accent); }
        .ic-btn-green { background: var(--surface); }
        .ic-body { padding: 10px 12px; }
        .ic-path-box, .ic-shot-path {
          font-size: 12px; background: var(--surface-2); color: var(--text-2);
          padding: 6px 8px; border-radius: 6px; border: 1px solid var(--line); margin-bottom: 8px; word-break: break-all;
        }
        .ic-path-box code, .ic-shot-path code { font-family: var(--mono); color: var(--accent-soft-ink); font-weight: 700; }
        .ic-shot-img { width: 100%; border-radius: 6px; border: 1px solid var(--line); margin: 6px 0; display: block; }
        .ic-sr {
          font-family: var(--mono); font-size: 12px; background: var(--code-bg); color: var(--code-ink);
          padding: 6px 8px; border-radius: 6px; margin: 6px 0; word-break: break-word;
        }
        .ic-issue-item { border: 1px solid var(--line); background: var(--surface); border-radius: 8px; padding: 8px 10px; margin-bottom: 8px; }
        .ic-pills { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
        .ic-pill { font-size: 12px; font-weight: 700; padding: 0 8px; border-radius: 999px; }
        .p-crit { background: var(--crit-bg); color: var(--crit-ink); }
        .p-ser { background: var(--ser-bg); color: var(--ser-ink); }
        .p-mod { background: var(--mod-bg); color: var(--mod-ink); }
        .p-min { background: var(--min-bg); color: var(--min-ink); }
        .p-cat { background: var(--surface-2); color: var(--text-2); border: 1px solid var(--line); }
        .ic-sum { font-weight: 800; font-size: 12px; color: var(--text); margin-bottom: 4px; }
        .ic-root { font-size: 12px; background: var(--warn-bg); border: 1px solid var(--warn-line); padding: 6px 8px; border-radius: 6px; color: var(--text-2); margin-bottom: 6px; }
        .ic-fix { font-family: var(--mono); font-size: 12px; background: var(--code-bg); color: var(--text-2); padding: 6px 8px; border-radius: 6px; white-space: pre-wrap; word-break: break-word; margin: 6px 0; }
        .ic-actions { display: flex; gap: 6px; justify-content: flex-end; margin-top: 6px; flex-wrap: wrap; }
        .pass-grid {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 4px 8px;
          background: var(--pass-bg); border: 1px solid var(--line); padding: 8px 10px; border-radius: 6px;
          font-size: 12px; color: var(--pass-ink);
        }
        .ic-note { margin-top: 6px; font-size: 12px; color: var(--mod-ink); background: var(--mod-bg); padding: 4px 8px; border-radius: 6px; }
      </style>
      <div class="hover-box" id="hoverBox"><div class="hover-tag" id="hoverTag"></div></div>
      <div class="select-box" id="selectBox"><div class="select-badge" id="selectBadge"></div></div>
      <div class="inspect-card" id="inspectCard"></div>
    `;

    document.body.appendChild(inspectHost);
    return inspectShadow;
  }

  function isOurExtensionNode(node) {
    if (!node) return true;
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return true;
    if (el.id && el.id.startsWith("__a11ylens")) return true;
    if (dockHost && (el === dockHost || dockHost.contains(el))) return true;
    if (inspectHost && (el === inspectHost || inspectHost.contains(el))) return true;
    if (srBar && (el === srBar || srBar.contains(el))) return true;
    if (overlayContainer && (el === overlayContainer || overlayContainer.contains(el))) return true;
    return false;
  }

  function resolveInspectTarget(rawEl) {
    if (!rawEl || rawEl.nodeType !== 1) return document.body;
    const ctrl = rawEl.closest("button, a[href], input, select, textarea, summary, [role='button'], [role='link'], [role='combobox'], [role='checkbox'], [role='radio'], [role='tab'], [role='switch']");
    if (ctrl && ctrl !== rawEl) {
      const tag = rawEl.tagName.toLowerCase();
      if (["svg", "path", "g", "rect", "circle", "polygon", "use", "i", "span", "strong", "em", "b", "img"].includes(tag)) {
        return ctrl;
      }
    }
    if (rawEl.tagName === "LABEL" && rawEl.htmlFor) {
      const linked = document.getElementById(rawEl.htmlFor);
      if (linked) return linked;
    }
    return rawEl;
  }

  function computeElementLiveMetrics(el) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const rawFg = parseRgb(cs.color) || { r: 0, g: 0, b: 0, a: 1 };
    const bg = getEffectiveBg(el);
    const elOp = parseFloat(cs.opacity);
    const effA = rawFg.a * (isNaN(elOp) ? 1 : elOp);
    const fg = effA < 0.99 ? blendColors({ ...rawFg, a: effA }, bg) : rawFg;
    const ratio = +contrastRatio(fg, bg).toFixed(2);
    const fontSize = parseFloat(cs.fontSize) || 16;
    const fontWeight = parseInt(cs.fontWeight, 10) || (cs.fontWeight === "bold" ? 700 : 400);
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const minReq = isLarge ? 3.0 : 4.5;

    const nameInfo = getAccessibleNameInfo(el);
    const role = getEffectiveRole(el);
    const sr = generateSrScript(el, srStyle) || `${(el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60) || "<" + el.tagName.toLowerCase() + ">"}  •  ${role}`;
    const focusable = el.matches('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])');

    return {
      tagName: el.tagName.toLowerCase(),
      role,
      accessibleName: nameInfo.name || "(none)",
      nameSource: nameInfo.source,
      srScript: sr,
      fgHex: rgbToHex(fg),
      bgHex: rgbToHex(bg),
      contrastRatio: ratio,
      contrastMinReq: minReq,
      contrastPasses: ratio >= minReq - 0.02,
      width: Math.round(r.width),
      height: Math.round(r.height),
      focusable,
      pageUrl: pageHref(),
      routePath: pageRoute(),
      uiRegion: getUiRegion(el),
      uiLocation: getUiLocation(el),
      uniqueSelector: getUniqueSelector(el),
      xpath: getXPath(el),
      domPath: getDomPath(el)
    };
  }

  function positionInspectPopover(card, targetRect) {
    card.style.display = "block";
    const cardW = Math.min(420, window.innerWidth - 24);
    const cardH = Math.min(card.offsetHeight || 320, window.innerHeight * 0.80);
    let top = targetRect.bottom + 12;
    if (top + cardH > window.innerHeight - 12) {
      top = Math.max(12, targetRect.top - cardH - 12);
    }
    let left = targetRect.left;
    if (left + cardW > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - cardW - 12);
    }
    left = Math.max(12, left);
    card.style.top = `${Math.round(top)}px`;
    card.style.left = `${Math.round(left)}px`;
  }

  function renderOnPageInspectionCard(targetEl, payload) {
    ensureInspectHost();
    const hoverBox = inspectShadow.getElementById("hoverBox");
    const selectBox = inspectShadow.getElementById("selectBox");
    const selectBadge = inspectShadow.getElementById("selectBadge");
    const card = inspectShadow.getElementById("inspectCard");
    if (hoverBox) hoverBox.style.display = "none";

    const validIssues = payload.validIssues || [];
    const advisoryIssues = payload.advisoryIssues || [];
    const metrics = payload.metrics || {};
    const r = targetEl.getBoundingClientRect();
    const hasValidIssue = validIssues.length > 0;

    selectBox.className = "select-box" + (hasValidIssue ? " is-issue" : "");
    selectBox.style.display = "block";
    selectBox.style.top = `${r.top + window.scrollY - 3}px`;
    selectBox.style.left = `${r.left + window.scrollX - 3}px`;
    selectBox.style.width = `${Math.max(14, r.width + 6)}px`;
    selectBox.style.height = `${Math.max(14, r.height + 6)}px`;
    if (selectBadge) {
      selectBadge.textContent = hasValidIssue
        ? `⚠ ISSUE (${validIssues[0].severity.toUpperCase()} • WCAG ${validIssues[0].wcag})`
        : `✓ PASSED (WCAG 2.2)`;
    }

    card.className = "inspect-card " + (hasValidIssue ? "is-issue" : "is-pass");

    const pathBlockHtml = `
      <div class="ic-path-box">
        <div><strong>📍 Route &amp; Region:</strong> <code>${escapeInspectHtml(metrics.routePath)}</code> &bull; ${escapeInspectHtml(metrics.uiRegion)}</div>
        <div><strong>CSS Path:</strong> <code>${escapeInspectHtml(metrics.uniqueSelector)}</code></div>
        <div><strong>XPath:</strong> <code>${escapeInspectHtml(metrics.xpath)}</code></div>
      </div>
      <div class="ic-shot-path">
        <strong>🖼️ Screenshot Path:</strong> <code>${escapeInspectHtml(payload.screenshotPath || "Capturing...")}</code>
      </div>
    `;

    const shotPreviewHtml = payload.screenshotUrl
      ? `<img src="${payload.screenshotUrl}" class="ic-shot-img" alt="Annotated screenshot with target indicator" />`
      : "";

    const bottomActionsHtml = `
      <div class="ic-actions">
        <button type="button" class="ic-btn ic-copy-paths-btn" title="Copy URL, CSS Selector, XPath, and Screenshot Path">Copy Paths</button>
        <button type="button" class="ic-btn ic-btn-green ic-save-png-btn" title="Download annotated indicator PNG to Downloads/A11yLens_Shots/">💾 Save PNG</button>
        <button type="button" class="ic-btn ic-btn-primary ic-copy-doc-btn" title="Copy organized documentation card with embedded indicator screenshot, paths &amp; verdict">📋 Copy for Doc</button>
      </div>
    `;

    if (hasValidIssue) {
      const sevClass = (s) => s === "critical" ? "p-crit" : s === "serious" ? "p-ser" : s === "moderate" ? "p-mod" : "p-min";
      const itemsHtml = validIssues.map((iss, idx) => `
        <div class="ic-issue-item">
          <div class="ic-pills">
            <span class="ic-pill ${sevClass(iss.severity)}">${escapeInspectHtml(iss.severity)}</span>
            <span class="ic-pill p-cat">${escapeInspectHtml(iss.category)}</span>
            <span class="ic-pill p-cat">WCAG ${escapeInspectHtml(iss.wcag)} (${escapeInspectHtml(iss.level)})</span>
          </div>
          <div class="ic-sum">${idx + 1}. ${escapeInspectHtml(iss.summary)}</div>
          <div class="ic-root"><strong>Root Cause:</strong> ${escapeInspectHtml(iss.rootCause)}</div>
          <div class="ic-fix">${escapeInspectHtml(iss.ariaFix)}</div>
          <div class="ic-actions">
            <button type="button" class="ic-btn ic-copy-fix" data-fix="${escapeInspectHtml(iss.ariaFix)}">Copy Fix</button>
          </div>
        </div>
      `).join("");

      card.innerHTML = `
        <div class="ic-hdr hdr-issue">
          <div class="ic-hdr-title">🔴 ISSUE FOUND (${validIssues.length})</div>
          <div class="ic-hdr-btns">
            <button type="button" class="ic-top-btn ic-copy-doc-btn" title="Copy full issue card + annotated screenshot + paths for Docs/Word">📋 Copy for Doc</button>
            <button type="button" class="ic-top-btn ic-save-png-btn" title="Save annotated PNG">💾 PNG</button>
            <button type="button" class="ic-close" id="icCloseBtn" title="Close (Esc)">✕</button>
          </div>
        </div>
        <div class="ic-body">
          ${pathBlockHtml}
          <div class="ic-sr">SR: "${escapeInspectHtml(metrics.srScript)}"</div>
          ${itemsHtml}
          ${shotPreviewHtml}
          ${bottomActionsHtml}
        </div>
      `;
    } else {
      const advNote = advisoryIssues.length > 0
        ? `<div class="ic-note">ℹ Note: 0 normative WCAG failures (${advisoryIssues.length} advisory/review item: ${escapeInspectHtml(advisoryIssues[0].summary)}).</div>`
        : "";

      card.innerHTML = `
        <div class="ic-hdr hdr-pass">
          <div class="ic-hdr-title">🟢 PASSED — WCAG 2.2</div>
          <div class="ic-hdr-btns">
            <button type="button" class="ic-top-btn ic-copy-doc-btn" title="Copy verification proof + annotated screenshot + paths for Docs/Word">📋 Copy for Doc</button>
            <button type="button" class="ic-top-btn ic-save-png-btn" title="Save annotated PNG">💾 PNG</button>
            <button type="button" class="ic-close" id="icCloseBtn" title="Close (Esc)">✕</button>
          </div>
        </div>
        <div class="ic-body">
          ${pathBlockHtml}
          <div class="pass-grid">
            <div><strong>Role:</strong> ${escapeInspectHtml(metrics.role)}</div>
            <div><strong>Contrast:</strong> ${metrics.contrastRatio}:1 (≥${metrics.contrastMinReq}:1)</div>
            <div><strong>Size:</strong> ${metrics.width}×${metrics.height}px</div>
            <div><strong>Tab Focus:</strong> ${metrics.focusable ? "Focusable" : "Static / Non-Tab"}</div>
            <div style="grid-column:1/-1;"><strong>Accessible Name:</strong> ${escapeInspectHtml(metrics.accessibleName)}</div>
          </div>
          <div class="ic-sr">SR: "${escapeInspectHtml(metrics.srScript)}"</div>
          ${advNote}
          ${shotPreviewHtml}
          ${bottomActionsHtml}
        </div>
      `;
    }

    positionInspectPopover(card, r);

    const closeBtn = card.querySelector("#icCloseBtn");
    if (closeBtn) {
      closeBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hideInspectOverlays();
      });
    }

    card.querySelectorAll(".ic-copy-fix").forEach(btn => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const fixText = btn.getAttribute("data-fix") || "";
        navigator.clipboard.writeText(fixText).catch(() => {});
        btn.textContent = "✓ Copied!";
        setTimeout(() => (btn.textContent = "Copy Fix"), 1200);
      });
    });

    card.querySelectorAll(".ic-copy-paths-btn").forEach(btn => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const txt = [
          `Indicator: ${hasValidIssue ? "ISSUE FOUND" : "PASSED"}`,
          `Page URL: ${metrics.pageUrl}`,
          `Route Path: ${metrics.routePath}`,
          `UI Region & Position: ${metrics.uiRegion} | ${metrics.uiLocation}`,
          `CSS Selector Path: ${metrics.uniqueSelector}`,
          `XPath: ${metrics.xpath}`,
          `DOM Path: ${metrics.domPath}`,
          `Screenshot Path: ${payload.screenshotPath}`
        ].join("\n");
        navigator.clipboard.writeText(txt).catch(() => {});
        btn.textContent = "✓ Paths Copied!";
        setTimeout(() => (btn.textContent = "Copy Paths"), 1300);
      });
    });

    card.querySelectorAll(".ic-save-png-btn").forEach(btn => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const orig = btn.textContent;
        triggerScreenshotDownload(payload, false, (res) => {
          btn.textContent = res && res.ok ? "✓ Saved!" : "⚠ Retry";
          setTimeout(() => (btn.textContent = orig), 1500);
        });
      });
    });

    card.querySelectorAll(".ic-copy-doc-btn").forEach(btn => {
      btn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const orig = btn.textContent;
        const bundle = buildLiveInspectDocumentationBundle(payload);
        const res = await copyRichBundleToClipboard(bundle.richHtml, bundle.plainText);
        if (inspectAutoSavePng && payload.screenshotUrl) {
          triggerScreenshotDownload(payload, false);
        }
        btn.textContent = res.ok ? "✓ Copied for Doc!" : "⚠ Copy Failed";
        setTimeout(() => (btn.textContent = orig), 1600);
      });
    });
  }

  function hideInspectOverlays() {
    if (!inspectShadow) return;
    const hb = inspectShadow.getElementById("hoverBox");
    const sb = inspectShadow.getElementById("selectBox");
    const ic = inspectShadow.getElementById("inspectCard");
    if (hb) hb.style.display = "none";
    if (sb) sb.style.display = "none";
    if (ic) ic.style.display = "none";
  }

  function onInspectMouseMove(e) {
    if (!inspectModeActive) return;
    const path = e.composedPath ? e.composedPath() : [e.target];
    if (path.some(n => n === inspectHost || n === dockHost || n === srBar)) return;
    const raw = e.target;
    if (isOurExtensionNode(raw)) return;
    const target = resolveInspectTarget(raw);
    if (!target || target === document.documentElement || target === document.body) return;

    ensureInspectHost();
    const hb = inspectShadow.getElementById("hoverBox");
    const ht = inspectShadow.getElementById("hoverTag");
    const r = target.getBoundingClientRect();
    hb.style.display = "block";
    hb.style.top = `${r.top + window.scrollY - 2}px`;
    hb.style.left = `${r.left + window.scrollX - 2}px`;
    hb.style.width = `${Math.max(10, r.width + 4)}px`;
    hb.style.height = `${Math.max(10, r.height + 4)}px`;
    ht.textContent = `<${target.tagName.toLowerCase()}> ${getCssSelector(target)} • Click to inspect`;
  }

  async function inspectSpecificElement(rawEl) {
    const target = resolveInspectTarget(rawEl);
    const freshAudit = runAudit(true);
    const els = window.__a11yLensElements || [];

    const matchedIssues = freshAudit.issues.filter((iss) => {
      const issueEl = els[iss.idx];
      if (!issueEl) return false;
      if (issueEl === target || issueEl === rawEl) return true;
      if (issueEl === document.body || issueEl === document.documentElement) return false;
      if (target !== document.body && target !== document.documentElement && target.children.length <= 6 && target.contains(issueEl)) {
        return true;
      }
      if (issueEl.matches("button, a[href], label") && issueEl.contains(rawEl)) {
        return true;
      }
      return false;
    });

    const validIssues = matchedIssues.filter(i => i.verdict && i.verdict.includes("Valid"));
    const advisoryIssues = matchedIssues.filter(i => !i.verdict || !i.verdict.includes("Valid"));
    const metrics = computeElementLiveMetrics(target);
    const paths = buildScreenshotPaths(metrics, validIssues.length > 0);

    // Capture clean viewport & composite high-contrast Visual Target Indicator + Path Strip onto screenshot
    const annotatedScreenshotUrl = await captureAnnotatedElementScreenshot(target, validIssues, metrics, paths);

    // Attach annotated screenshot & file path onto matched audit issues too so exports include them!
    if (annotatedScreenshotUrl) {
      matchedIssues.forEach(iss => {
        iss.screenshotUrl = annotatedScreenshotUrl;
        iss.screenshotPath = paths.displayPath;
        iss.screenshotSubPath = paths.subPath;
      });
    }

    const payload = {
      status: validIssues.length > 0 ? "ISSUE_FOUND" : "PASSED",
      validIssues,
      advisoryIssues,
      matchedIdxs: validIssues.map(i => i.idx),
      metrics,
      screenshotUrl: annotatedScreenshotUrl,
      screenshotPath: paths.displayPath,
      screenshotSubPath: paths.subPath,
      inspectedAt: new Date().toLocaleTimeString()
    };

    lastInspectionPayload = payload;
    renderOnPageInspectionCard(target, payload);
    if (srListenerActive) announceToSrViewer(target);

    if (inspectAutoSavePng && annotatedScreenshotUrl) {
      triggerScreenshotDownload(payload, false);
    }

    try {
      chrome.runtime.sendMessage({
        type: "ELEMENT_INSPECTED",
        audit: freshAudit,
        inspection: payload
      }, () => { void chrome.runtime.lastError; });
    } catch (err) {}

    if (drawerOpen && dockShadow) {
      const frame = dockShadow.getElementById("drawerFrame");
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({
          source: "a11ylens-content",
          type: "ELEMENT_INSPECTED",
          audit: freshAudit,
          inspection: payload
        }, "*");
      }
    }
    return payload;
  }

  function onInspectClickCapture(e) {
    if (!inspectModeActive) return;
    const path = e.composedPath ? e.composedPath() : [e.target];
    if (path.some(n => n === inspectHost || n === dockHost || n === srBar)) return;
    if (isOurExtensionNode(e.target)) return;

    if (inspectBlockClick && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }

    inspectSpecificElement(e.target);
  }

  function onInspectKeyDown(e) {
    if (!inspectModeActive) return;
    if (e.key === "Escape") {
      hideInspectOverlays();
    }
  }

  function setInspectMode(enable, blockClick, autoSavePng) {
    inspectModeActive = Boolean(enable);
    if (typeof blockClick === "boolean") inspectBlockClick = blockClick;
    if (typeof autoSavePng === "boolean") inspectAutoSavePng = autoSavePng;

    if (inspectModeActive) {
      ensureInspectHost();
      document.addEventListener("mousemove", onInspectMouseMove, true);
      document.addEventListener("click", onInspectClickCapture, true);
      document.addEventListener("keydown", onInspectKeyDown, true);
    } else {
      document.removeEventListener("mousemove", onInspectMouseMove, true);
      document.removeEventListener("click", onInspectClickCapture, true);
      document.removeEventListener("keydown", onInspectKeyDown, true);
      hideInspectOverlays();
    }
    return { active: inspectModeActive, blockClick: inspectBlockClick, autoSavePng: inspectAutoSavePng };
  }

  startOverlayWatch();

  // --- v15.3 motion watcher --------------------------------------------------
  // Counts slide changes in carousels that happen with no keyboard, pointer or
  // wheel input in the previous 2 seconds (WCAG 2.2.2, used by rule 25).
  const autoMotion = new Map();
  let lastUserInputAt = 0;
  ["keydown", "pointerdown", "wheel", "touchstart"].forEach(t => document.addEventListener(t, () => { lastUserInputAt = Date.now(); }, { capture: true, passive: true }));
  try {
    const SLIDE_SEL = ".carousel-item, .swiper-slide, .slick-slide, .splide__slide, .glide__slide, .owl-item, [aria-roledescription='slide']";
    const BOX_SEL = ".carousel, .swiper, .slick-slider, .splide, .glide, .owl-carousel, [aria-roledescription='carousel']";
    new MutationObserver(muts => {
      if (Date.now() - lastUserInputAt < 2000) return;
      const seen = new Set();
      for (const m of muts) {
        const t = m.target;
        if (!t || t.nodeType !== 1 || !t.matches || !/active|current|is-visible/.test(t.className && t.className.baseVal === undefined ? t.className : "")) continue;
        if (!t.matches(SLIDE_SEL)) continue;
        const box = t.closest(BOX_SEL);
        if (!box || seen.has(box)) continue;
        seen.add(box);
        autoMotion.set(box, (autoMotion.get(box) || 0) + 1);
      }
    }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["class"] });
  } catch (e) {}

  // --- v15.3 passive scanning (per-site opt-in) -----------------------------
  // Only runs on sites the analyst allowed in the panel. Scans after load and
  // after the page changes (debounced, at most once every 5 s, paused while the
  // tab is hidden) and sends the counts to the background for the toolbar badge.
  let autoObs = null, autoTimer = null, autoDue = 0, lastAutoAt = 0, autoQuietUntil = 0;
  function maybeStartAutoScan() {
    if (autoScanAllowed && !autoObs && document.documentElement) {
      autoObs = new MutationObserver(muts => {
        if (Date.now() < autoQuietUntil) return;
        if (muts.every(m => isOwnUiNode(m.target) || [...m.addedNodes].some(n => n.nodeType === 1 && isOwnUiNode(n)))) return;
        scheduleAutoScan(2000);
      });
      // Class changes are left out: carousels and animations change classes
      // constantly. Added or removed content and state attributes are enough.
      autoObs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "aria-expanded", "aria-hidden", "open", "aria-modal"] });
      document.addEventListener("visibilitychange", onAutoVisibility);
      scheduleAutoScan(1200);
    } else if (!autoScanAllowed && autoObs) {
      autoObs.disconnect(); autoObs = null; clearTimeout(autoTimer); autoTimer = null;
      document.removeEventListener("visibilitychange", onAutoVisibility);
      try { chrome.runtime.sendMessage({ type: "AUTO_SCAN_RESULT", off: true }, () => void chrome.runtime.lastError); } catch (e) {}
    }
  }
  function onAutoVisibility() { if (!document.hidden && autoScanAllowed) scheduleAutoScan(800); }
  // A scan that is already due isn't pushed back by further changes, so pages
  // that keep changing are still scanned, at most once every 5 seconds.
  function scheduleAutoScan(delay) {
    const due = Date.now() + Math.max(delay, 5000 - (Date.now() - lastAutoAt));
    if (autoTimer && autoDue <= due) return;
    clearTimeout(autoTimer);
    autoDue = due;
    autoTimer = setTimeout(() => { autoTimer = null; runAutoScan(); }, due - Date.now());
  }
  function runAutoScan() {
    if (!autoScanAllowed || document.hidden) return;
    lastAutoAt = Date.now();
    let res;
    try { res = runAudit(true); } catch (e) { return; }
    autoQuietUntil = Date.now() + 600;
    const sev = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    res.issues.forEach(i => { if (sev[i.severity] !== undefined) sev[i.severity]++; });
    try { chrome.runtime.sendMessage({ type: "AUTO_SCAN_RESULT", count: res.issues.length, sev, url: res.url, at: res.timestamp }, () => void chrome.runtime.lastError); } catch (e) {}
  }

  // --- v15.3 accessibility tree verification: tag elements to compare ------
  // Tags the elements of the last audit's findings, then interactive controls,
  // headings, landmarks and images, up to `limit`. The panel looks them up in
  // Chrome's accessibility tree through the debugger, then calls AX_CLEANUP.
  function axPrepare(limit) {
    limit = Math.min(Number(limit) || 300, 600);
    document.querySelectorAll("[data-a11ylens-v]").forEach(n => n.removeAttribute("data-a11ylens-v"));
    const items = [], seen = new Set();
    const add = (el, issueIdx) => {
      if (!el || el.nodeType !== 1 || items.length >= limit || isOwnUiNode(el)) return;
      if (el.getRootNode && el.getRootNode() !== document) return; // shadow DOM not covered
      if (seen.has(el)) { if (issueIdx !== undefined) { const it = items.find(i => i.el === el); if (it) it.issueIdxs.push(issueIdx); } return; }
      seen.add(el);
      const key = String(items.length + 1);
      el.setAttribute("data-a11ylens-v", key);
      items.push({ el, key, issueIdxs: issueIdx !== undefined ? [issueIdx] : [] });
    };
    (window.__a11yLensElements || []).forEach((el, i) => { if (el && el !== document.documentElement && el !== document.body) add(el, i); });
    const SEL = "a[href], button, input:not([type=hidden]), select, textarea, [role], [tabindex]:not([tabindex='-1']), h1, h2, h3, h4, h5, h6, img, svg[aria-label], nav, main, header, footer, aside, form[aria-label], section[aria-label], dialog, iframe";
    for (const el of document.querySelectorAll(SEL)) {
      if (items.length >= limit) break;
      if (isVisible(el)) add(el);
    }
    return {
      ok: true, url: pageHref(), redactLevel,
      items: items.map(it => ({
        key: it.key, issueIdxs: it.issueIdxs,
        selector: redactText(getCssSelector(it.el)),
        tag: it.el.tagName.toLowerCase(),
        est: { role: getEffectiveRole(it.el), name: getAccessibleName(it.el) || "" }
      }))
    };
  }

  // --- v15.2 observed focus trace ------------------------------------------
  // Records where focus actually goes while the auditor presses Tab, and flags
  // focus that lands on hidden, off-screen or covered elements, jumps backwards
  // in reading order, or drops to the page body.
  const focusTrace = { on: false, events: [], els: [], raw: [], prev: null, lastKey: null, lastKeyAt: 0 };
  function traceKey(e) { if (e.key === "Tab") { focusTrace.lastKey = e.shiftKey ? "Shift+Tab" : "Tab"; focusTrace.lastKeyAt = Date.now(); } }
  function traceFocus(e) {
    const el = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!el || el.nodeType !== 1 || isOwnUiNode(el) || focusTrace.events.length >= 300) return;
    const via = Date.now() - focusTrace.lastKeyAt < 600 ? focusTrace.lastKey : "mouse or script";
    const r = el.getBoundingClientRect();
    const flags = [];
    if (!isVisible(el) || r.width < 1 || r.height < 1) flags.push("hidden");
    else if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) flags.push("offscreen");
    else {
      const cx = Math.min(innerWidth - 1, Math.max(0, r.left + Math.min(r.width / 2, 12)));
      const cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
      const top = document.elementFromPoint(cx, cy);
      if (top && top !== el && !el.contains(top) && !top.contains(el) && !isOwnUiNode(top) && !(top.closest && top.closest("label") && top.closest("label").contains(el))) flags.push("covered");
    }
    const prev = focusTrace.prev;
    if (via === "Tab" && prev && prev.isConnected && !prev.contains(el) && !el.contains(prev) && (prev.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)) flags.push("backwards");
    focusTrace.prev = el;
    focusTrace.els.push(el);
    let est = "";
    try { est = generateSrScript(el, srStyle) || ""; } catch (err) {}
    focusTrace.raw.push(est);
    focusTrace.events.push({
      step: focusTrace.events.length + 1, at: new Date().toISOString(), t: Date.now(), via, sr: redactPageText(est),
      role: getEffectiveRole(el), name: redactLevel === "strict" ? (getAccessibleName(el) ? "[text]" : "") : redactText(getAccessibleName(el) || ""), selector: redactText(getCssSelector(el)),
      flags
    });
  }
  function traceBlur() {
    if (!focusTrace.on) return;
    setTimeout(() => {
      if (!focusTrace.on || focusTrace.events.length >= 300) return;
      const a = document.activeElement;
      if ((!a || a === document.body || a === document.documentElement) && document.hasFocus()) {
        const last = focusTrace.events[focusTrace.events.length - 1];
        if (last && last.flags.includes("lost")) return;
        focusTrace.els.push(document.body);
        focusTrace.raw.push("");
        focusTrace.prev = null;
        focusTrace.events.push({ step: focusTrace.events.length + 1, at: new Date().toISOString(), t: Date.now(), sr: "", via: Date.now() - focusTrace.lastKeyAt < 600 ? focusTrace.lastKey : "mouse or script", role: "document", name: "(page body)", selector: "body", flags: ["lost"] });
      }
    }, 80);
  }
  function focusTraceCommand(cmd, idx) {
    if (cmd === "start" && !focusTrace.on) {
      focusTrace.on = true;
      document.addEventListener("keydown", traceKey, true);
      document.addEventListener("focusin", traceFocus, true);
      document.addEventListener("focusout", traceBlur, true);
    } else if (cmd === "stop" && focusTrace.on) {
      focusTrace.on = false;
      document.removeEventListener("keydown", traceKey, true);
      document.removeEventListener("focusin", traceFocus, true);
      document.removeEventListener("focusout", traceBlur, true);
    } else if (cmd === "clear") {
      focusTrace.events = []; focusTrace.els = []; focusTrace.raw = []; focusTrace.prev = null;
    } else if (cmd === "highlight") {
      const el = focusTrace.els[idx];
      clearOverlays();
      if (el && el.isConnected && el !== document.body) {
        el.scrollIntoView({ behavior: "instant", block: "center" });
        drawFocusBox(el, "#1b365d", "rgba(27,54,93,0.12)", `Focus step ${idx + 1}`);
      }
    }
    return { on: focusTrace.on, events: focusTrace.events };
  }

  // --- v15.3 NVDA speech pairing --------------------------------------------
  // Pairs what NVDA actually spoke (captured by the A11yLens NVDA add-on and
  // relayed by the native bridge) with each recorded focus step, by time, and
  // scores how close the A11yLens estimate was. Both texts follow redaction.
  function srTokens(s) { return String(s || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean); }
  function srScore(a, b) {
    const A = srTokens(a), B = srTokens(b);
    if (!A.length && !B.length) return 1;
    if (!A.length || !B.length) return 0;
    const bag = new Map(); B.forEach(w => bag.set(w, (bag.get(w) || 0) + 1));
    let hit = 0; A.forEach(w => { const n = bag.get(w); if (n) { hit++; bag.set(w, n - 1); } });
    return (2 * hit) / (A.length + B.length);
  }
  function nvdaCompare(utterances) {
    const ev = focusTrace.events, out = [];
    const utt = (utterances || []).filter(u => u && typeof u.text === "string" && isFinite(u.t)).sort((a, b) => a.t - b.t);
    for (let i = 0; i < ev.length; i++) {
      const start = (ev[i].t || 0) - 300;
      const end = i + 1 < ev.length ? (ev[i + 1].t || 0) - 300 : (ev[i].t || 0) + 3000;
      const spokenRaw = utt.filter(u => u.t >= start && u.t < end).map(u => u.text.trim()).filter(Boolean).join(" | ");
      const est = focusTrace.raw[i] || "";
      const score = spokenRaw ? srScore(est, spokenRaw) : 0;
      out.push({
        step: ev[i].step, role: ev[i].role, selector: ev[i].selector,
        estimate: ev[i].sr || "", spoken: redactPageText(spokenRaw),
        score: Math.round(score * 100),
        status: !spokenRaw ? "Nothing spoken" : score >= 0.6 ? "Match" : score >= 0.3 ? "Partial" : "Differs"
      });
    }
    return { ok: true, pairs: out, utterances: utt.length };
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    ensureHelperStyles();
    if (msg.type === "NVDA_COMPARE") { sendResponse(nvdaCompare(msg.utterances)); return true; }
    if (msg.type === "GET_PRIVACY_STATE") { sendResponse({ redactLevel, autoScan: autoScanAllowed, origin: location.origin, lastAutoAt }); return true; }
    if (msg.type === "AX_PREPARE") { sendResponse(axPrepare(msg.limit)); return true; }
    if (msg.type === "AX_CLEANUP") { document.querySelectorAll("[data-a11ylens-v]").forEach(n => n.removeAttribute("data-a11ylens-v")); sendResponse({ ok: true }); return true; }
    if (msg.type === "FOCUS_TRACE") { sendResponse(focusTraceCommand(msg.cmd, msg.idx)); return true; }
    if (msg.type === "RUN_AUDIT") sendResponse(runAudit());
    else if (msg.type === "HIGHLIGHT") {
      clearOverlays();
      const el = (window.__a11yLensElements || [])[msg.idx];
      if (el) {
        el.scrollIntoView({ behavior: "instant", block: "center" });
        drawFocusBox(el, "#dc2626", "rgba(220,38,38,0.14)", `Issue #${msg.idx + 1}`);
      }
      if (msg.hideUiForShot) {
        applyShotRedaction(el);
        if (dockHost) dockHost.style.visibility = "hidden";
        if (srBar) srBar.style.visibility = "hidden";
        if (inspectHost) inspectHost.style.visibility = "hidden";
      }
      sendResponse({ ok: true });
    } else if (msg.type === "RESTORE_UI_AFTER_SHOT") {
      removeShotRedaction();
      if (dockHost) dockHost.style.visibility = "visible";
      if (srBar) srBar.style.visibility = "visible";
      if (inspectHost) inspectHost.style.visibility = "visible";
      sendResponse({ ok: true });
    } else if (msg.type === "SET_INSPECT_MODE") {
      sendResponse(setInspectMode(msg.enable, msg.blockClick, msg.autoSavePng));
    } else if (msg.type === "CAPTURE_ANNOTATED_ISSUE_SHOT") {
      const el = (window.__a11yLensElements || [])[msg.idx];
      if (!el) {
        sendResponse({ ok: false });
      } else {
        el.scrollIntoView({ behavior: "instant", block: "center" });
        const metrics = computeElementLiveMetrics(el);
        const paths = buildScreenshotPaths(metrics, true);
        const fakeIssues = [msg.issue || { severity: "serious", wcag: "4.1.2" }];
        captureAnnotatedElementScreenshot(el, fakeIssues, metrics, paths).then((annotatedUrl) => {
          drawFocusBox(el, "#dc2626", "rgba(220,38,38,0.14)", `Issue #${msg.idx + 1}`);
          sendResponse({
            ok: Boolean(annotatedUrl),
            screenshotUrl: annotatedUrl,
            screenshotPath: paths.displayPath,
            screenshotSubPath: paths.subPath
          });
        });
        return true;
      }
    } else if (msg.type === "GET_INSPECT_MODE") {
      sendResponse({ active: inspectModeActive, blockClick: inspectBlockClick });
    } else if (msg.type === "NATIVE_PANEL_CLOSED") {
      if (!drawerOpen) setInspectMode(false, inspectBlockClick);
      if (msg.showPill) showCollapsedEdgePill(msg.count);
      sendResponse({ ok: true });
    } else if (msg.type === "SHOW_COLLAPSED_PILL") {
      showCollapsedEdgePill(msg.count);
      sendResponse({ ok: true });
    } else if (msg.type === "NATIVE_PANEL_OPENED") {
      hideCollapsedEdgePill();
      if (drawerOpen) closeInPageDrawer(false);
      sendResponse({ ok: true });
    } else if (msg.type === "OPEN_INPAGE_DRAWER") {
      openInPageDrawer();
      sendResponse({ ok: true });
    } else if (msg.type === "COLLAPSE_INPAGE_DRAWER") {
      if (drawerOpen && dockShadow) {
        drawerCollapsed = true;
        dockShadow.getElementById("drawerWrap").classList.add("collapsed");
        dockShadow.getElementById("handleChevron").textContent = "◀";
        applyPagePushMargin();
      }
      sendResponse({ ok: true });
    } else if (msg.type === "SHOW_NAV_FLOW") sendResponse(showNavigationFlow());
    else if (msg.type === "FOCUS_TRAVERSE") sendResponse(focusTraverseItem(msg.orderIdx));
    else if (msg.type === "SHOW_HEADINGS") sendResponse(showHeadingsOverlay());
    else if (msg.type === "HIGHLIGHT_HEADING") {
      clearOverlays();
      const h = (window.__a11yLensHeadings || [])[msg.idx];
      if (h) {
        h.scrollIntoView({ behavior: "instant", block: "center" });
        drawFocusBox(h, "#1b365d", "rgba(27,54,93,0.12)", h.tagName);
      }
      sendResponse({ ok: true });
    } else if (msg.type === "SHOW_ACTION_TAGS") sendResponse(showActionTagsOverlay());
    else if (msg.type === "TOGGLE_GRAYSCALE") {
      const on = document.documentElement.classList.toggle("__a11ylens_grayscale__");
      sendResponse({ on });
    } else if (msg.type === "TOGGLE_SPACING") {
      const on = document.documentElement.classList.toggle("__a11ylens_spacing__");
      sendResponse({ on });
    } else if (msg.type === "TOGGLE_SR_VIEWER") {
      sendResponse(toggleSrViewer(msg.enable, msg.style, msg.speak));
    } else if (msg.type === "GENERATE_PAGE_SR_TRANSCRIPT") {
      sendResponse(generateFullPageTranscript(msg.style));
    } else if (msg.type === "CLEAR_OVERLAYS") {
      clearOverlays();
      hideInspectOverlays();
      sendResponse({ ok: true });
    }
    return true;
  });
})();
