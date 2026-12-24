// A11yLens — accessibility tree verification (v15.3)
//
// Compares what A11yLens estimates a screen reader will hear (role and name,
// computed from the DOM) with what Chrome's own accessibility tree exposes to
// assistive technology. Chrome's tree is what NVDA, JAWS and VoiceOver read
// from in Chrome, so a match is strong evidence; it is still not a recording of
// a real screen reader (see the NVDA bridge for that).
//
// Used in three places with different transports:
//   - side panel: chrome.debugger ("debugger" permission, required: Chrome does not allow it as optional)
//   - MCP server: a Playwright CDP session
//   - tests
// Each passes send(method, params) => Promise<result>.
// Elements are found by the data-a11ylens-v attribute that the content script
// adds in AX_PREPARE and removes in AX_CLEANUP. Shadow DOM is not covered.
(function (root) {
  "use strict";

  // Chrome role names that mean the same thing as A11yLens' ARIA-style roles.
  const ROLE_ALIASES = {
    graphic: ["image", "img", "graphics-symbol"],
    img: ["image", "graphic"],
    image: ["img", "graphic"],
    textbox: ["textbox", "searchbox"],
    searchbox: ["searchbox", "textbox"],
    combobox: ["combobox", "comboboxselect", "comboboxmenubutton", "textfieldwithcombobox", "popupbutton"],
    listbox: ["listbox", "comboboxselect"],
    generic: ["generic", "none", "genericcontainer", "section", "div", "span", "paragraph", "group"],
    banner: ["banner", "header", "sectionheader"],
    contentinfo: ["contentinfo", "footer", "sectionfooter"],
    separator: ["separator", "splitter"],
    form: ["form"],
    region: ["region"],
    link: ["link"],
    button: ["button", "togglebutton", "popupbutton"],
    menuitem: ["menuitem"],
    presentation: ["none", "presentation", "generic"],
    none: ["none", "presentation", "generic"]
  };
  // Tags that A11yLens returns as a role when no ARIA role applies.
  const GENERIC_TAGS = new Set(["div", "span", "p", "section", "article", "label", "i", "b", "em", "strong", "small", "svg", "figure", "fieldset", "legend", "td", "th", "tr", "dd", "dt", "dl"]);

  // Icon fonts (Font Awesome and similar) put private-use characters into the
  // accessible name through CSS ::before. Screen readers don't read them as
  // words, so they are dropped before comparing.
  const PRIVATE_USE = /[\uE000-\uF8FF]|[\uDB80-\uDBFF][\uDC00-\uDFFF]/g;
  function norm(s) {
    return String(s || "").replace(PRIVATE_USE, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }
  function iconOnly(s) { return Boolean(String(s || "").trim()) && !norm(s); }
  function rolesMatch(est, ax) {
    const e = norm(est), a = norm(ax).replace(/\s+/g, "");
    if (!e) return true;
    if (e === a) return true;
    if (GENERIC_TAGS.has(e)) return ["generic", "none", "paragraph", "labeltext", "group", "statictext", "article", "figure", "cell", "row", "columnheader", "rowheader", "definition", "term", "descriptionlist", "legend", "svgroot", "section", "region", "emphasis", "strong"].includes(a) || a === e;
    const alias = ROLE_ALIASES[e];
    return Boolean(alias && alias.includes(a));
  }
  function namesMatch(est, ax) {
    const e = norm(est), a = norm(ax);
    if (e === a) return "match";
    if (!e || !a) return "differs";
    // Ignore A11yLens' own markers such as "(no name)" and trailing state words.
    if (a.startsWith(e) || e.startsWith(a)) return "close";
    return "differs";
  }

  function compare(est, ax) {
    if (!ax) return { status: "Not found", detail: "Chrome returned no accessibility node for this element." };
    // "uninteresting" means Chrome pruned a plain wrapper; its text is still read.
    const prunedOnly = ax.ignored && (ax.ignoredReasons || []).length > 0 && ax.ignoredReasons.every(r => /^(uninteresting|ignoredByDefault)$/.test(r.name));
    if (prunedOnly && (GENERIC_TAGS.has(norm(est.role)) || norm(est.role) === "generic")) return { status: "Match", detail: "Plain container. Chrome leaves the wrapper out but reads its text as content." };
    if (prunedOnly) return { status: "Not exposed as a control", detail: `A11yLens estimated ${est.role || "?"}, but Chrome treats this element as a plain wrapper, so screen readers won't announce it as a ${est.role || "control"}.` };
    if (ax.ignored) {
      const why = (ax.ignoredReasons || []).map(r => r.name).filter(Boolean).join(", ");
      return { status: "Hidden from AT", detail: `Chrome leaves this element out of the accessibility tree${why ? ` (${why})` : ""}. Screen readers won't announce it.` };
    }
    const roleOk = rolesMatch(est.role, ax.role);
    let n = namesMatch(est.name, ax.name);
    // Paragraphs, list items and other text containers don't take a name from
    // their content in the accessibility tree; their text is read as content.
    if (n === "differs" && !norm(ax.name) && (GENERIC_TAGS.has(norm(est.role)) || ["listitem", "list", "region", "generic", "paragraph"].includes(norm(est.role)))) n = "match";
    if (!roleOk && n === "differs") return { status: "Role and name differ", detail: `A11yLens estimated ${est.role || "?"} "${est.name || ""}"; Chrome exposes ${ax.role} "${ax.name}".` };
    if (!roleOk) return { status: "Role differs", detail: `A11yLens estimated role ${est.role || "?"}; Chrome exposes ${ax.role}.` };
    if (n === "differs") return { status: "Name differs", detail: `A11yLens estimated "${est.name || ""}"; Chrome exposes "${ax.name}".` };
    return { status: n === "close" ? "Close match" : "Match", detail: `${ax.role} "${ax.name}"` };
  }

  // Rules whose finding is "this element has no accessible name".
  const NAME_RULES = new Set(["empty-control-name", "missing-label", "img-alt-missing", "dialog-name-missing"]);
  // Widget rules that sometimes report a missing name among other problems.
  const MAYBE_NAME_RULES = new Set(["aria-combobox-pattern", "aria-listbox-pattern", "aria-range-pattern"]);

  function confirmIssue(issue, ax) {
    if (!issue || !ax) return null;
    const nameRule = NAME_RULES.has(issue.ruleId) || (MAYBE_NAME_RULES.has(issue.ruleId) && /no accessible name/i.test(`${issue.rootCause} ${issue.summary}`));
    if (!nameRule) return null;
    if (ax.ignored && (ax.ignoredReasons || []).every(r => /^(uninteresting|ignoredByDefault)$/.test(r.name))) return { verdict: "Confirmed by accessibility tree", note: "Chrome doesn't expose this element as a control at all, so screen readers have nothing to announce." };
    if (ax.ignored) return { verdict: "Hidden from AT", note: "Chrome hides this element from assistive technology, so its missing name isn't announced at all. Check whether it should be exposed." };
    if (iconOnly(ax.name)) return { verdict: "Confirmed by accessibility tree", note: `Chrome's name for this ${ax.role || "element"} is only an icon-font character, which screen readers don't read as a word.` };
    if (!norm(ax.name)) return { verdict: "Confirmed by accessibility tree", note: `Chrome exposes ${ax.role || "the element"} with an empty name.` };
    return { verdict: "Contradicted by accessibility tree", note: `Chrome computes the name "${ax.name}". Review this finding; it may be a false positive.` };
  }

  function axValue(v) { return v && v.value !== undefined ? String(v.value) : ""; }

  // items: [{ key, est: { role, name }, issueIdx? }]
  async function run(send, items, opts) {
    opts = opts || {};
    const started = Date.now();
    await send("DOM.enable", {}).catch(() => {});
    await send("Accessibility.enable", {}).catch(() => {});
    const doc = await send("DOM.getDocument", { depth: 0 });
    const rootId = doc.root.nodeId;
    const results = [];
    for (const it of items) {
      let ax = null, error = "";
      try {
        const q = await send("DOM.querySelector", { nodeId: rootId, selector: `[data-a11ylens-v="${it.key}"]` });
        if (q && q.nodeId) {
          const t = await send("Accessibility.getPartialAXTree", { nodeId: q.nodeId, fetchRelatives: false });
          const node = (t.nodes || [])[0];
          if (node) {
            ax = {
              role: axValue(node.role),
              name: axValue(node.name),
              ignored: Boolean(node.ignored),
              ignoredReasons: (node.ignoredReasons || []).map(r => ({ name: r.name })),
              description: axValue(node.description),
              states: (node.properties || []).filter(p => ["expanded", "checked", "selected", "pressed", "disabled", "invalid", "required", "level", "valuetext", "focusable", "hasPopup"].includes(p.name)).map(p => `${p.name}=${axValue(p.value)}`)
            };
          }
        }
      } catch (e) { error = String(e && e.message || e); }
      const cmp = compare(it.est, ax);
      results.push(Object.assign({}, it, { ax, status: error ? "Error" : cmp.status, detail: error || cmp.detail }));
      if (opts.onProgress) opts.onProgress(results.length, items.length);
    }
    await send("Accessibility.disable", {}).catch(() => {});
    const counts = {};
    results.forEach(r => { counts[r.status] = (counts[r.status] || 0) + 1; });
    return { checked: results.length, counts, results, ms: Date.now() - started };
  }

  root.A11yAxVerify = { run, compare, confirmIssue, rolesMatch, namesMatch, norm, iconOnly, NAME_RULES, MAYBE_NAME_RULES };
  if (typeof module !== "undefined" && module.exports) module.exports = root.A11yAxVerify;
})(typeof self !== "undefined" ? self : globalThis);
