let lastAudit = null;
let lastTraverse = [];
let currentStopIdx = -1;
let lastHeadings = [];
let srLogCache = [];
let allCardsCollapsed = false;
let allGroupsCollapsed = false;
let activeCategoryChip = "ALL";
let collapsedGroupKeys = new Set();

const isDrawerMode = new URLSearchParams(location.search).get("mode") === "drawer";

let panelPort = null;
if (!isDrawerMode && chrome.runtime && chrome.runtime.connect) {
  try { panelPort = chrome.runtime.connect({ name: "a11ylens-sidepanel" }); } catch (e) {}
}

// --- INDUSTRY-STANDARD DEFECT CATEGORY TAXONOMY (ALIGNED WITH DEQUE AXE-CORE cat.* & WCAG 2.2) ---
const CATEGORY_META = {
  "Forms & Validation": {
    icon: "📝",
    axeTag: "cat.forms",
    owner: "Frontend / Forms Engineering",
    desc: "Programmatic form labels, required-state announcements, error live regions, and input purpose tokens."
  },
  "ARIA & Screen Reader": {
    icon: "🔊",
    axeTag: "cat.aria",
    owner: "Frontend / A11y Component Engineering",
    desc: "WAI-ARIA 1.2 widget states, roles, accessible names, broken ID references, and aria-hidden focus traps."
  },
  "Keyboard & Focus": {
    icon: "⌨️",
    axeTag: "cat.keyboard",
    owner: "Frontend / UI Interaction Engineering",
    desc: "Keyboard operability, non-action clickable containers, tabindex order, skip links, and scrollable regions."
  },
  "Color & Visual Contrast": {
    icon: "🎨",
    axeTag: "cat.color",
    owner: "UI/UX Design & CSS Theme Tokens",
    desc: "Alpha-composited text contrast ratios (WCAG 1.4.3 AA 4.5:1 / 3.0:1) and compliant hex color tokens."
  },
  "Document & Landmarks": {
    icon: "🏛️",
    axeTag: "cat.structure / cat.semantics",
    owner: "App Shell & Layout Engineering",
    desc: "Page language, <title>, landmark uniqueness, heading hierarchy (H1–H6), and semantic list structure."
  },
  "Tables & Grids": {
    icon: "📊",
    axeTag: "cat.tables",
    owner: "Data Grid / Table Component Engineering",
    desc: "Data table <th> column/row headers, empty header cells, and modern HTML5 table captions/labels."
  },
  "Links & Controls": {
    icon: "🔗",
    axeTag: "cat.name-role-value",
    owner: "Frontend & Content Engineering",
    desc: "Link purpose clarity, new-tab context warnings, and disambiguation of repeated action buttons."
  },
  "Target Size & Motor": {
    icon: "🎯",
    axeTag: "wcag22aa (2.5.8)",
    owner: "UI/UX Design & CSS Layout",
    desc: "WCAG 2.2 minimum 24×24px pointer target dimensions and 24px center-to-neighbor spacing clearance."
  },
  "Images & Media": {
    icon: "🖼️",
    axeTag: "cat.text-alternatives",
    owner: "Content & Frontend Engineering",
    desc: "Informative image alt descriptions and decorative image presentation roles."
  }
};

const POUR_META = {
  "Perceivable": { icon: "👁️", desc: "Information and UI components must be presentable to users in ways they can perceive." },
  "Operable": { icon: "⌨️", desc: "UI components and navigation must be operable via keyboard and assistive pointers." },
  "Understandable": { icon: "🧠", desc: "Information, labels, validation errors, and operation of the UI must be understandable." },
  "Robust": { icon: "🛡️", desc: "Content must expose valid names, roles, states, and IDs to assistive technologies." }
};

const SEVERITY_META = {
  "critical": { icon: "🛑", label: "Critical Blockers", rank: 1, desc: "Blocks core tasks for screen reader or keyboard users; remediate immediately." },
  "serious": { icon: "🔶", label: "Serious Defects", rank: 2, desc: "Substantially degrades accessibility conformance and usability; schedule in active sprint." },
  "moderate": { icon: "🟨", label: "Moderate Issues", rank: 3, desc: "Creates friction or redundant announcements; remediate alongside component updates." },
  "minor": { icon: "🔹", label: "Minor & Advisory", rank: 4, desc: "Best-practice polish, manual review items, or HTML5 modernization." }
};

const WCAG_REF_MAP = {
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
  "2.4.11": { name: "Focus Not Obscured (Minimum)", url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html" },
  "2.5.8": { name: "Target Size (Minimum)", url: "https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html" },
  "3.1.1": { name: "Language of Page", url: "https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html" },
  "3.3.1": { name: "Error Identification", url: "https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html" },
  "3.3.2": { name: "Labels or Instructions", url: "https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html" },
  "3.3.3": { name: "Error Suggestion", url: "https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html" },
  "4.1.2": { name: "Name, Role, Value", url: "https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html" },
  "4.1.3": { name: "Status Messages", url: "https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html" }
};

function getRefInfo(wcag) {
  return WCAG_REF_MAP[wcag] || { name: "WCAG 2.2 Specification", url: "https://www.w3.org/TR/WCAG22/" };
}

function csvCell(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function inferUiRegionFromIssue(item) {
  if (item.uiRegion) return item.uiRegion;
  const loc = String(item.uiLocation || "").toLowerCase();
  if (loc.includes("<dialog") || loc.includes("dialog")) return "Modal / Dialog (<dialog>)";
  if (loc.includes("<header") || loc.includes("banner")) return "Header / Banner (<header>)";
  if (loc.includes("<nav") || loc.includes("navigation")) return "Navigation (<nav>)";
  if (loc.includes("<form") || loc.includes("search")) return "Form / Search (<form>)";
  if (loc.includes("<footer") || loc.includes("contentinfo")) return "Footer (<footer>)";
  if (loc.includes("<main")) return "Main Content (<main>)";
  if (loc.includes("document / page")) return "Document / Global Level";
  return "Page Body / Unlandmarked Section";
}

function inferSrCategory(entry) {
  if (entry.srCategory) return entry.srCategory;
  const t = String(entry.text || "").toLowerCase();
  if (t.includes("[non-action") || t.includes("clickable") || t.includes("(unlabeled)")) return "Warnings (Clickable / Unlabeled)";
  if (t.includes("heading") || /level [1-6]/.test(t)) return "Headings (H1–H6)";
  if (/\b(edit|combobox|checkbox|radio|blank)\b/.test(t)) return "Forms & Inputs";
  if (/\b(button|link|tab)\b/.test(t)) return "Buttons & Links";
  if (/\b(list|out of list|table)\b/.test(t)) return "Lists & Tables";
  return "Document & Landmarks";
}

// --- GROUPING & CATEGORIZATION ENGINE ---
function getGroupInfoForIssue(item, mode) {
  if (mode === "severity") {
    const sm = SEVERITY_META[item.severity] || SEVERITY_META.minor;
    return {
      key: item.severity,
      icon: sm.icon,
      title: sm.label,
      subtitle: sm.desc,
      fixedOrder: sm.rank
    };
  }
  if (mode === "wcag") {
    const ref = getRefInfo(item.wcag);
    const key = `${item.wcag} (${item.level}) — ${ref.name}`;
    return {
      key,
      icon: "📘",
      title: `WCAG ${key}`,
      subtitle: `Official Spec: ${ref.url}`,
      fixedOrder: null
    };
  }
  if (mode === "pour") {
    const pm = POUR_META[item.pour] || { icon: "🧭", desc: "" };
    const orderMap = { Perceivable: 1, Operable: 2, Understandable: 3, Robust: 4 };
    return {
      key: item.pour || "Robust",
      icon: pm.icon,
      title: `${item.pour || "Robust"} Principle`,
      subtitle: pm.desc,
      fixedOrder: orderMap[item.pour] || 5
    };
  }
  if (mode === "uiRegion") {
    const reg = inferUiRegionFromIssue(item);
    return {
      key: reg,
      icon: "🗺️",
      title: reg,
      subtitle: "Grouped by structural DOM landmark / page zone",
      fixedOrder: null
    };
  }
  if (mode === "verdict") {
    const orderMap = {
      "Valid (WCAG Confirmed)": 1,
      "Valid (Best Practice)": 2,
      "Needs Review": 3,
      "Disputed / Optional": 4
    };
    return {
      key: item.verdict,
      icon: "⚖️",
      title: item.verdict,
      subtitle: item.verdict.includes("Valid (WCAG")
        ? "Confirmed normative WCAG 2.2 defect impacting VPAT conformance"
        : "Advisory, manual verification, or HTML5 modernization item",
      fixedOrder: orderMap[item.verdict] || 5
    };
  }
  // Default: Functional Defect Category ("category")
  const cat = item.category || "ARIA & Screen Reader";
  const cm = CATEGORY_META[cat] || { icon: "📂", axeTag: "cat.general", owner: "Frontend Engineering", desc: "" };
  return {
    key: cat,
    icon: cm.icon,
    title: cat,
    subtitle: `${cm.axeTag} • Owner: ${cm.owner}`,
    fixedOrder: null
  };
}

function buildCategorizedGroups(issues, mode) {
  const useMode = mode === "flat" ? "category" : (mode || "category");
  const map = new Map();

  issues.forEach(item => {
    const gInfo = getGroupInfoForIssue(item, useMode);
    if (!map.has(gInfo.key)) {
      map.set(gInfo.key, {
        key: gInfo.key,
        icon: gInfo.icon,
        title: gInfo.title,
        subtitle: gInfo.subtitle,
        fixedOrder: gInfo.fixedOrder,
        items: [],
        counts: { critical: 0, serious: 0, moderate: 0, minor: 0 },
        srCount: 0,
        validCount: 0
      });
    }
    const grp = map.get(gInfo.key);
    grp.items.push(item);
    grp.counts[item.severity] = (grp.counts[item.severity] || 0) + 1;
    if (item.srImpact) grp.srCount++;
    if (item.verdict && item.verdict.includes("Valid")) grp.validCount++;
  });

  const groups = [...map.values()].map(g => {
    g.highestSev = g.counts.critical > 0 ? "critical"
      : g.counts.serious > 0 ? "serious"
      : g.counts.moderate > 0 ? "moderate" : "minor";
    g.urgencyScore = g.counts.critical * 100 + g.counts.serious * 20 + g.counts.moderate * 5 + g.items.length;
    return g;
  });

  groups.sort((a, b) => {
    if (a.fixedOrder !== null && b.fixedOrder !== null) return a.fixedOrder - b.fixedOrder;
    return b.urgencyScore - a.urgencyScore;
  });

  return groups;
}

const ASSESSMENT_ITEMS = [
  { id: "kb-trap", wcag: "2.1.2 (A)", title: "No Keyboard Traps", desc: "Can you tab into and out of every widget, modal, combobox, and date picker using only Tab / Shift+Tab / Esc?" },
  { id: "focus-vis", wcag: "2.4.7 (AA)", title: "Focus Visible", desc: "Does every interactive control display a clear, high-contrast (>= 3:1) focus indicator?" },
  { id: "focus-obscured", wcag: "2.4.11 (AA)", title: "Focus Not Obscured (WCAG 2.2)", desc: "When tabbing through long pages, ensure sticky headers/footers or chat widgets do not cover focused elements." },
  { id: "use-color", wcag: "1.4.1 (A)", title: "Use of Color (Toggle Grayscale)", desc: "Enable Grayscale above—are validation errors, mandatory fields, and active tabs distinguishable without color?" },
  { id: "text-spacing", wcag: "1.4.12 (AA)", title: "Text Spacing (Toggle Spacing)", desc: "Enable Spacing above—verify no text, tooltip, or button label clips or overlaps." },
  { id: "live-regions", wcag: "4.1.3 (AA)", title: "Status Messages & Live Regions", desc: "Do dynamic search result counts, selection counters ('1 selected'), and toast alerts announce without moving focus?" },
  { id: "error-suggest", wcag: "3.3.3 (AA)", title: "Error Identification & Suggestions", desc: "Submit an invalid/empty form—does each error name the specific field and explain how to fix it?" }
];

const ASSESS_KEY = "a11ylens_assessment_v10";
let assessState = {};
try { assessState = JSON.parse(localStorage.getItem(ASSESS_KEY) || "{}"); } catch (e) {}

async function getActiveTab() {
  if (isDrawerMode && typeof chrome.tabs.getCurrent === "function") {
    const hostingTab = await new Promise(res => chrome.tabs.getCurrent(res));
    if (hostingTab && hostingTab.id) return hostingTab;
  }
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab) return tab;
  const [fallback] = await chrome.tabs.query({ active: true });
  return fallback;
}

async function sendToTab(msg) {
  const tab = await getActiveTab();
  try {
    return await chrome.tabs.sendMessage(tab.id, msg);
  } catch (e) {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    return await chrome.tabs.sendMessage(tab.id, msg);
  }
}

async function captureCleanScreenshot(idx, issueObj) {
  try {
    const annotated = await sendToTab({
      type: "CAPTURE_ANNOTATED_ISSUE_SHOT",
      idx,
      issue: issueObj ? { severity: issueObj.severity, wcag: issueObj.wcag } : null
    });
    if (annotated && annotated.ok && annotated.screenshotUrl) {
      if (issueObj) {
        issueObj.screenshotUrl = annotated.screenshotUrl;
        issueObj.screenshotPath = annotated.screenshotPath;
        issueObj.screenshotSubPath = annotated.screenshotSubPath;
      }
      return annotated.screenshotUrl;
    }
  } catch (e) {}

  await sendToTab({ type: "HIGHLIGHT", idx, hideUiForShot: true });
  await new Promise(r => setTimeout(r, 180));
  let dataUrl = null;
  try {
    const tab = await getActiveTab();
    dataUrl = await chrome.tabs.captureVisibleTab(tab ? tab.windowId : null, { format: "png" });
  } catch (e) {
    try {
      const tab = await getActiveTab();
      const bgRes = await chrome.runtime.sendMessage({ type: "CAPTURE_TAB_SCREENSHOT", windowId: tab ? tab.windowId : null });
      if (bgRes && bgRes.ok) dataUrl = bgRes.dataUrl;
    } catch (e2) {}
  }
  await sendToTab({ type: "RESTORE_UI_AFTER_SHOT" }).catch(() => {});
  if (dataUrl && issueObj && !issueObj.screenshotPath) {
    const slug = String(issueObj.uniqueSelector || issueObj.selector || "issue").replace(/[^a-zA-Z0-9]+/g, "-").slice(0, 28);
    issueObj.screenshotSubPath = `A11yLens_Shots/a11ylens_issue_${idx + 1}_${slug}_ISSUE.png`;
    issueObj.screenshotPath = `Downloads/${issueObj.screenshotSubPath}`;
  }
  return dataUrl;
}

function downloadAnnotatedPng(dataUrl, subPath, cb) {
  if (!dataUrl) {
    if (cb) cb({ ok: false });
    return;
  }
  chrome.runtime.sendMessage(
    {
      type: "DOWNLOAD_SCREENSHOT",
      dataUrl,
      subPath: subPath || "A11yLens_Shots/a11ylens_capture.png",
      saveAs: false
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

function notifyExtras(auditObj) {
  if (window.A11yExtras && auditObj) window.A11yExtras.onAudit(auditObj);
}

function cacheAuditSnapshot(auditObj) {
  if (!auditObj || !auditObj.url) return;
  try {
    const slimIssues = (auditObj.issues || []).map(it => {
      const copy = { ...it };
      delete copy.screenshotUrl;
      return copy;
    });
    const slimAudit = { ...auditObj, issues: slimIssues };
    chrome.storage.local.set({
      a11ylens_last_count: slimIssues.length,
      a11ylens_audit_cache: slimAudit
    });
  } catch (e) {}
}

function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach(b => {
    const active = b.dataset.tab === tabName;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".tab-view").forEach(v => {
    const active = v.id === `view-${tabName}`;
    v.classList.toggle("active", active);
    v.hidden = !active;
  });
  if (tabName === "srlog") loadAndRenderSrLog();
  if (tabName === "clusters") renderClustersAndVpat();
}

document.querySelectorAll(".tab").forEach(btn => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));

function updateKpiStrip() {
  const strip = document.getElementById("kpiStrip");
  if (!lastAudit) {
    strip.hidden = true;
    return;
  }
  strip.hidden = false;
  const issues = lastAudit.issues;
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  const cats = new Set();
  let srCount = 0;
  issues.forEach(i => {
    counts[i.severity] = (counts[i.severity] || 0) + 1;
    if (i.srImpact) srCount++;
    if (i.category) cats.add(i.category);
  });
  const an = lastAudit.analytics || {};
  document.getElementById("kpiHealth").textContent = `${an.healthScore ?? "--"}/100 (${an.grade || "-"})`;
  document.getElementById("kpiCritSer").textContent = `${counts.critical} / ${counts.serious}`;
  document.getElementById("kpiModMin").textContent = `${counts.moderate} / ${counts.minor}`;
  document.getElementById("kpiSr").textContent = String(srCount);
  document.getElementById("kpiCats").textContent = `${cats.size} Active`;
}

function buildDocHtmlForIssue(item) {
  const pageUrl = item.pageUrl || (lastAudit ? lastAudit.url : "");
  const routePath = item.routePath || (lastAudit ? lastAudit.routePath : "");
  const ref = getRefInfo(item.wcag);
  const shotPath = item.screenshotPath || "Not captured";
  const imgHtml = item.screenshotUrl
    ? `<p><strong>Annotated Screenshot Evidence (with Visual Target Indicator):</strong><br/>
       <span style="font-size:11.5px;color:#475569;">Screenshot Path: <code>${escapeHtml(shotPath)}</code></span><br/>
       <img src="${item.screenshotUrl}" style="max-width:680px;width:100%;border:2px solid #dc2626;border-radius:6px;margin-top:4px;" alt="Annotated screenshot with visual indicator" /></p>`
    : "";

  return `
    <div style="font-family:Calibri,Arial,sans-serif;border:2px solid #dc2626;border-radius:8px;overflow:hidden;margin-bottom:16px;background:#ffffff;color:#0f172a;">
      <div style="background:#991b1b;color:#ffffff;padding:9px 14px;font-size:13.5px;font-weight:bold;">
        🔴 ISSUE INDICATOR: [${escapeHtml(item.severity.toUpperCase())}] ${escapeHtml(item.summary)}
      </div>
      <div style="padding:12px 16px;">
        <table style="border-collapse:collapse;width:100%;font-size:12.5px;margin-bottom:8px;">
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;width:185px;"><strong>Status / Verdict Indicator</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#fee2e2;color:#991b1b;font-weight:bold;">🔴 ISSUE FOUND — ${escapeHtml(item.severity.toUpperCase())} — ${escapeHtml(item.verdict)}</td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Defect Category</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;"><strong>${escapeHtml(item.category)}</strong> (${escapeHtml(item.pour)})</td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Page URL &amp; Route Path</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;"><a href="${escapeHtml(pageUrl)}">${escapeHtml(pageUrl)}</a> (<code>${escapeHtml(routePath)}</code>)</td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>UI Region &amp; Position</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;"><strong>${escapeHtml(inferUiRegionFromIssue(item))}</strong> &bull; ${escapeHtml(item.uiLocation || "")}</td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Element CSS Selector Path</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;"><code>${escapeHtml(item.uniqueSelector || item.selector)}</code></td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>XPath / DOM Path</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;"><code>${escapeHtml(item.xpath || "")}</code><br/><small>${escapeHtml(item.domPath)}</small></td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Screenshot File Path</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;"><code>${escapeHtml(shotPath)}</code></td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>WCAG 2.2 Criterion</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;"><a href="${escapeHtml(ref.url)}">${escapeHtml(item.wcag)} ${escapeHtml(ref.name)} (Level ${escapeHtml(item.level)})</a></td></tr>
          <tr><td style="padding:4px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>SR Announcement</strong></td><td style="padding:4px 8px;border:1px solid #cbd5e1;font-family:Consolas,monospace;">"${escapeHtml(item.srScript || "")}"</td></tr>
        </table>
        <p style="margin:6px 0;"><strong>Deep Root-Cause Diagnosis:</strong> ${escapeHtml(item.rootCause)}</p>
        <p style="margin:6px 0;"><strong>User Impact:</strong> ${escapeHtml(item.explanation)}</p>
        <p style="margin:6px 0;"><strong>Recommended Remediation (HTML / ARIA / CSS):</strong></p>
        <pre style="background:#1e293b;color:#f8fafc;padding:8px 10px;border-radius:4px;font-size:12px;">${escapeHtml(item.ariaFix)}</pre>
        ${imgHtml}
      </div>
    </div>
  `.trim();
}

async function copyIssueForDoc(item, btnEl) {
  if (!item.screenshotUrl) {
    const shot = await captureCleanScreenshot(item.idx, item);
  if (document.getElementById('inspectAutoPngChk') && document.getElementById('inspectAutoPngChk').checked && item.screenshotUrl) {
    downloadAnnotatedPng(item.screenshotUrl, item.screenshotSubPath);
  }
    if (shot) {
      item.screenshotUrl = shot;
      renderIssues();
    }
  }
  const richHtml = buildDocHtmlForIssue(item);
  const pageUrl = item.pageUrl || (lastAudit ? lastAudit.url : "");
  const ref = getRefInfo(item.wcag);
  const plainText = [
    `CATEGORY: ${item.category} (${item.pour})`,
    `ISSUE: ${item.summary}`,
    `PAGE URL: ${pageUrl}`,
    `UI LOCATION: ${item.uiLocation || ""}`,
    `DEVTOOLS CSS SELECTOR: ${item.uniqueSelector || item.selector}`,
    `XPATH: ${item.xpath || ""}`,
    `SCREENSHOT PATH: ${item.screenshotPath || "Not captured"}`,
    `SEVERITY: ${item.severity.toUpperCase()} | VERDICT: ${item.verdict}`,
    `WCAG: ${item.wcag} ${ref.name} (Level ${item.level}) — ${ref.url}`,
    `SR SCRIPT: "${item.srScript || ""}"`,
    `ROOT CAUSE: ${item.rootCause}`,
    `SUGGESTED FIX:\n${item.ariaFix}`
  ].join("\n");

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([richHtml], { type: "text/html" }),
        "text/plain": new Blob([plainText], { type: "text/plain" })
      })
    ]);
    document.getElementById("summaryBar").innerHTML = `Copied <strong>"${escapeHtml(item.summary.slice(0, 42))}"</strong> (categorized card + screenshot) for Docs/Word!`;
    if (btnEl) {
      btnEl.textContent = "✓ Copied!";
      setTimeout(() => (btnEl.textContent = "📋 Copy for Doc"), 1500);
    }
  } catch (err) {
    await navigator.clipboard.writeText(plainText);
    document.getElementById("summaryBar").textContent = "Copied categorized issue details as plain text.";
  }
}

async function copyCategoryGroupForDoc(grp, btnEl) {
  const headerHtml = `
    <div style="font-family:Calibri,Arial,sans-serif;background:#0f172a;color:#ffffff;padding:10px 14px;border-radius:6px;margin-bottom:10px;">
      <h2 style="margin:0;font-size:16px;">${escapeHtml(grp.icon)} Category: ${escapeHtml(grp.title)} (${grp.items.length} Findings)</h2>
      <p style="margin:4px 0 0;font-size:12px;color:#bae6fd;">${escapeHtml(grp.subtitle)} | Critical: ${grp.counts.critical}, Serious: ${grp.counts.serious}, Moderate: ${grp.counts.moderate}, Minor: ${grp.counts.minor}</p>
    </div>
  `;
  const cardsHtml = grp.items.map(it => buildDocHtmlForIssue(it)).join("\n");
  const fullHtml = `<div>${headerHtml}${cardsHtml}</div>`;
  const plainText = `=== CATEGORY: ${grp.title} (${grp.items.length} Findings) ===\n` +
    grp.items.map((it, idx) => `${idx + 1}. [${it.severity.toUpperCase()} | WCAG ${it.wcag}] ${it.summary}\n   URL: ${it.pageUrl || lastAudit.url}\n   Locate: ${it.uniqueSelector || it.selector}\n   Root Cause: ${it.rootCause}\n   Fix: ${it.ariaFix}`).join("\n\n");

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([fullHtml], { type: "text/html" }),
        "text/plain": new Blob([plainText], { type: "text/plain" })
      })
    ]);
    document.getElementById("summaryBar").innerHTML = `Copied entire category <strong>"${escapeHtml(grp.title)}"</strong> (${grp.items.length} issues) for Google Docs / Word!`;
    if (btnEl) {
      btnEl.textContent = "✓ Copied!";
      setTimeout(() => (btnEl.textContent = "📋 Copy Group"), 1500);
    }
  } catch (e) {
    await navigator.clipboard.writeText(plainText);
    document.getElementById("summaryBar").textContent = `Copied category "${grp.title}" (${grp.items.length} issues) as plain text.`;
  }
}

function getBaseFilteredIssues() {
  if (!lastAudit) return [];
  const sevFilter = document.getElementById("sevFilter").value;
  const q = (document.getElementById("searchInput").value || "").trim().toLowerCase();

  return lastAudit.issues.filter(i => {
    if (sevFilter === "VALID_ONLY" && !i.verdict.includes("Valid")) return false;
    else if (sevFilter === "SR_ONLY" && !i.srImpact) return false;
    else if (!["ALL", "VALID_ONLY", "SR_ONLY"].includes(sevFilter) && i.severity !== sevFilter) return false;

    if (q) {
      const hay = `${i.summary} ${i.wcag} ${i.ruleId} ${i.pageUrl || ""} ${i.routePath || ""} ${i.uiLocation || ""} ${i.uiRegion || ""} ${i.uniqueSelector || ""} ${i.xpath || ""} ${i.selector} ${i.domPath} ${i.rootCause} ${i.explanation} ${i.srScript || ""} ${i.category} ${i.pour}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function createIssueCardElement(item, displayNum) {
  const li = document.createElement("li");
  li.dataset.issueIdx = String(item.idx);
  const isCollapsed = item._collapsed !== undefined ? item._collapsed : allCardsCollapsed;
  li.className = "card" + (isCollapsed ? " is-collapsed" : "");
  const ref = getRefInfo(item.wcag);
  const srPill = item.srImpact ? `<span class="pill sr-pill">SR Impact</span>` : "";
  const verdictCls = item.verdict.includes("Valid") ? "verdict" : "verdict-warn";
  const shotHtml = item.screenshotUrl ? `<div class="shot-path-strip"><strong>🖼️ Screenshot Path:</strong> <code>${escapeHtml(item.screenshotPath || "Captured")}</code></div><img src="${item.screenshotUrl}" alt="Annotated screenshot with visual indicator" class="shot-preview" />` : "";
  const scriptHtml = item.srScript ? `<div class="sr-script-box">SR: "${escapeHtml(item.srScript)}"</div>` : "";

  let swatchHtml = "";
  if (item.colorMeta) {
    const cm = item.colorMeta;
    swatchHtml = `<div class="swatch-row">
      <span><span class="swatch" style="background:${escapeHtml(cm.fgHex)};"></span>FG <code>${escapeHtml(cm.fgHex)}</code></span>
      <span><span class="swatch" style="background:${escapeHtml(cm.bgHex)};"></span>BG <code>${escapeHtml(cm.bgHex)}</code></span>
      ${cm.fixAA ? `<span>→ AA Fix: <span class="swatch" style="background:${escapeHtml(cm.fixAA)};"></span><code>${escapeHtml(cm.fixAA)}</code></span>` : ""}
      <button type="button" class="btn btn-xs cc-open" data-fg="${escapeHtml(cm.fgHex)}" data-bg="${escapeHtml(cm.bgHex)}">Open in contrast checker</button>
    </div>`;
  }

  const uSel = item.uniqueSelector || item.selector;

  li.innerHTML = `
    <div class="top">
      <span class="pill sev-${item.severity}">${escapeHtml(item.severity)}</span>
      <span class="pill ${verdictCls}">${escapeHtml(item.verdict)}</span>
      <span class="pill pour-pill">${escapeHtml(item.category)}</span>
      ${srPill}
      <span class="wcag-tag">WCAG ${escapeHtml(item.wcag)} (${escapeHtml(item.level)})</span>
      ${item.axVerdict ? `<span class="pill ax-pill ax-${/Confirmed/.test(item.axVerdict) ? "ok" : "warn"}" title="${escapeHtml(item.axNote || "")}">${escapeHtml(item.axVerdict)}</span>` : ""}
    </div>
    <div class="card-head-toggle" title="Click to collapse or expand issue details">
      <div class="title">${escapeHtml(displayNum)} ${escapeHtml(item.summary)}</div>
      <span class="card-chevron">${isCollapsed ? "▸" : "▾"}</span>
    </div>
    <div class="card-body">
      <div class="loc-strip">
        <strong>📍 Locate:</strong> <code>${escapeHtml(item.routePath || "/")}</code> &bull; ${escapeHtml(item.uiLocation || "")}
      </div>
      ${swatchHtml}
      <div class="root-box"><strong>Root Cause:</strong> ${escapeHtml(item.rootCause)}</div>
      ${scriptHtml}
      <div class="aria-box">${escapeHtml(item.ariaFix)}</div>
      <details class="deep-details">
        <summary>🔍 Full URL, DevTools CSS/XPath Locators &amp; VPAT Metadata</summary>
        <div class="deep-meta-grid">
          <div><strong>Page URL:</strong> <a href="${escapeHtml(item.pageUrl || lastAudit.url)}" target="_blank">${escapeHtml(item.pageUrl || lastAudit.url)}</a></div>
          <div><strong>UI Page Region:</strong> ${escapeHtml(inferUiRegionFromIssue(item))}</div>
          <div><strong>Unique CSS Selector:</strong> <code>${escapeHtml(uSel)}</code></div>
          <div><strong>Exact XPath:</strong> <code>${escapeHtml(item.xpath || "")}</code></div>
          <div><strong>DOM Breadcrumb:</strong> <code>${escapeHtml(item.domPath)}</code></div>
          <div><strong>POUR / Category:</strong> ${escapeHtml(item.pour)} — ${escapeHtml(item.category)} (Confidence: ${escapeHtml(item.confidence)})</div>
          <div><strong>Standard &amp; Spec:</strong> ${escapeHtml(item.standard)} — <a href="${escapeHtml(ref.url)}" target="_blank">${escapeHtml(ref.name)} ↗</a></div>
          <div><strong>VPAT Impact:</strong> ${escapeHtml(item.vpatImpact)}</div>
          <div><strong>User Impact:</strong> ${escapeHtml(item.explanation)}</div>
        </div>
      </details>
      <div class="footer">
        <span class="sel" title="${escapeHtml(uSel)}">${escapeHtml(uSel)}</span>
        <div style="display:flex;gap:4px;">
          <button type="button" class="btn-xs copy-loc-btn" title="Copy Unique CSS Selector + XPath for DevTools Ctrl+F">Copy Locator</button>
          <button type="button" class="btn-xs copy-fix-btn">Copy Fix</button>
          <button type="button" class="btn-xs hl-btn">Highlight</button>
          <button type="button" class="btn-xs shot-btn">Shot</button>
          <button type="button" class="btn-xs btn-copy-doc copy-doc-btn">📋 Copy for Doc</button>
          <button type="button" class="btn-xs copy-ticket-btn" title="Copy this finding as a Markdown ticket">Copy ticket</button>
        </div>
      </div>
      ${shotHtml}
    </div>
  `;

  li.querySelector(".card-head-toggle").addEventListener("click", () => {
    const next = !li.classList.contains("is-collapsed");
    item._collapsed = next;
    li.classList.toggle("is-collapsed", next);
    li.querySelector(".card-chevron").textContent = next ? "▸" : "▾";
  });

  li.querySelector(".copy-loc-btn").addEventListener("click", (ev) => {
    const locPayload = `URL: ${item.pageUrl || lastAudit.url}\nCategory: ${item.category}\nUI Location: ${item.uiLocation || ""}\nCSS Selector: ${uSel}\nXPath: ${item.xpath || ""}`;
    navigator.clipboard.writeText(locPayload).catch(() => {});
    ev.target.textContent = "Copied!";
    setTimeout(() => (ev.target.textContent = "Copy Locator"), 1200);
  });
  li.querySelector(".copy-fix-btn").addEventListener("click", (ev) => {
    navigator.clipboard.writeText(item.ariaFix).catch(() => {});
    ev.target.textContent = "Copied!";
    setTimeout(() => (ev.target.textContent = "Copy Fix"), 1200);
  });
  li.querySelector(".hl-btn").addEventListener("click", () => sendToTab({ type: "HIGHLIGHT", idx: item.idx }));
  li.querySelector(".shot-btn").addEventListener("click", async () => {
    const dataUrl = await captureCleanScreenshot(item.idx, item);
    if (dataUrl) {
      item.screenshotUrl = dataUrl;
      renderIssues();
    } else {
      document.getElementById("summaryBar").textContent = "Screenshot blocked on this internal browser page.";
    }
  });
  const ticketBtn = li.querySelector(".copy-ticket-btn");
  if (ticketBtn) ticketBtn.addEventListener("click", () => {
    if (!window.A11yTickets) return;
    navigator.clipboard.writeText(window.A11yTickets.ticket(item, lastAudit)).then(() => {
      ticketBtn.textContent = "Copied";
      setTimeout(() => { ticketBtn.textContent = "Copy ticket"; }, 1400);
    }).catch(() => {});
  });
  const copyBtn = li.querySelector(".copy-doc-btn");
  copyBtn.addEventListener("click", () => copyIssueForDoc(item, copyBtn));

  return li;
}

function renderCategoryChips(groups, totalFiltered, mode) {
  const bar = document.getElementById("categoryChipsBar");
  if (!lastAudit || mode === "flat" || groups.length === 0) {
    bar.hidden = true;
    bar.innerHTML = "";
    return;
  }
  bar.hidden = false;
  bar.innerHTML = "";

  // Validate activeCategoryChip still exists
  if (activeCategoryChip !== "ALL" && !groups.some(g => g.key === activeCategoryChip)) {
    activeCategoryChip = "ALL";
  }

  const allChip = document.createElement("button");
  allChip.type = "button";
  allChip.className = "cat-chip" + (activeCategoryChip === "ALL" ? " active" : "");
  allChip.textContent = `All (${totalFiltered})`;
  allChip.addEventListener("click", () => {
    activeCategoryChip = "ALL";
    renderIssues();
  });
  bar.appendChild(allChip);

  groups.forEach(g => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "cat-chip" + (activeCategoryChip === g.key ? " active" : "");
    const shortTitle = g.title.length > 24 ? g.title.slice(0, 22) + "…" : g.title;
    chip.textContent = `${g.icon} ${shortTitle} (${g.items.length})`;
    chip.title = `${g.title} — ${g.items.length} finding(s)`;
    chip.addEventListener("click", () => {
      activeCategoryChip = (activeCategoryChip === g.key) ? "ALL" : g.key;
      renderIssues();
    });
    bar.appendChild(chip);
  });
}

function renderIssues() {
  const listEl = document.getElementById("issueList");
  listEl.innerHTML = "";
  if (!lastAudit) return;

  const mode = document.getElementById("groupBySel").value;
  const baseFiltered = getBaseFilteredIssues();

  if (baseFiltered.length === 0) {
    document.getElementById("categoryChipsBar").hidden = true;
    listEl.innerHTML = `<li class="card"><div class="title">No matching issues found for current filter/search.</div></li>`;
    return;
  }

  if (mode === "flat") {
    document.getElementById("categoryChipsBar").hidden = true;
    baseFiltered.forEach(item => {
      listEl.appendChild(createIssueCardElement(item, `#${item.idx + 1}`));
    });
    return;
  }

  const allGroups = buildCategorizedGroups(baseFiltered, mode);
  renderCategoryChips(allGroups, baseFiltered.length, mode);

  const visibleGroups = activeCategoryChip === "ALL"
    ? allGroups
    : allGroups.filter(g => g.key === activeCategoryChip);

  visibleGroups.forEach((grp, gIdx) => {
    const groupLi = document.createElement("li");
    const isGrpCollapsed = collapsedGroupKeys.has(grp.key);
    groupLi.className = `cat-group sev-border-${grp.highestSev}` + (isGrpCollapsed ? " group-collapsed" : "");

    const sevPills = [];
    if (grp.counts.critical) sevPills.push(`<span class="pill sev-critical">${grp.counts.critical} Crit</span>`);
    if (grp.counts.serious) sevPills.push(`<span class="pill sev-serious">${grp.counts.serious} Ser</span>`);
    if (grp.counts.moderate) sevPills.push(`<span class="pill sev-moderate">${grp.counts.moderate} Mod</span>`);
    if (grp.counts.minor) sevPills.push(`<span class="pill sev-minor">${grp.counts.minor} Min</span>`);
    if (grp.srCount) sevPills.push(`<span class="pill sr-pill">${grp.srCount} SR</span>`);

    groupLi.innerHTML = `
      <div class="cat-group-hdr" title="Click to collapse or expand ${escapeHtml(grp.title)}">
        <div class="cat-hdr-left">
          <span>${escapeHtml(grp.icon)}</span>
          <span class="cat-hdr-title">${gIdx + 1}. ${escapeHtml(grp.title)}</span>
          <span class="cat-count-badge">${grp.items.length}</span>
        </div>
        <div class="cat-hdr-right">
          ${sevPills.slice(0, 3).join("")}
          <button type="button" class="btn-xs copy-grp-btn" title="Copy entire category section for Google Docs / Word">📋 Copy Group</button>
          <span class="grp-chevron" style="font-size:11px;font-weight:800;color:#475569;">${isGrpCollapsed ? "▸" : "▾"}</span>
        </div>
      </div>
      <div class="cat-sub-meta">
        <span>${escapeHtml(grp.subtitle)}</span>
        <span>${((grp.items.length / (baseFiltered.length || 1)) * 100).toFixed(0)}% of view</span>
      </div>
      <ul class="cat-group-list"></ul>
    `;

    const hdr = groupLi.querySelector(".cat-group-hdr");
    const copyGrpBtn = groupLi.querySelector(".copy-grp-btn");
    copyGrpBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      copyCategoryGroupForDoc(grp, copyGrpBtn);
    });

    hdr.addEventListener("click", (e) => {
      if (e.target === copyGrpBtn) return;
      const nowCollapsed = !groupLi.classList.contains("group-collapsed");
      if (nowCollapsed) collapsedGroupKeys.add(grp.key);
      else collapsedGroupKeys.delete(grp.key);
      groupLi.classList.toggle("group-collapsed", nowCollapsed);
      groupLi.querySelector(".grp-chevron").textContent = nowCollapsed ? "▸" : "▾";
    });

    const innerList = groupLi.querySelector(".cat-group-list");
    grp.items.forEach((item, subIdx) => {
      innerList.appendChild(createIssueCardElement(item, `${gIdx + 1}.${subIdx + 1} (#${item.idx + 1})`));
    });

    listEl.appendChild(groupLi);
  });
}

function renderClustersAndVpat() {
  const container = document.getElementById("clustersContainer");
  if (!lastAudit) return;
  const an = lastAudit.analytics || {};
  const clusters = an.ruleClusters || [];
  const catGroups = buildCategorizedGroups(lastAudit.issues, "category");

  const catMatrixRows = catGroups.map(g => {
    const cm = CATEGORY_META[g.key] || { axeTag: "cat.general", owner: "Frontend Eng" };
    return `
      <tr>
        <td><strong>${escapeHtml(g.icon)} ${escapeHtml(g.key)}</strong><br/><span style="color:#64748b;font-size:9.5px;">${escapeHtml(cm.owner)}</span></td>
        <td style="text-align:center;">${g.counts.critical || 0}</td>
        <td style="text-align:center;">${g.counts.serious || 0}</td>
        <td style="text-align:center;">${g.counts.moderate || 0}</td>
        <td style="text-align:center;">${g.counts.minor || 0}</td>
        <td style="text-align:center;color:#6b21a8;font-weight:700;">${g.srCount}</td>
        <td style="text-align:right;font-weight:800;">${g.items.length}</td>
      </tr>
    `;
  }).join("");

  const byWcag = new Map();
  lastAudit.issues.forEach(i => {
    if (!byWcag.has(i.wcag)) byWcag.set(i.wcag, { level: i.level, total: 0, valid: 0 });
    const entry = byWcag.get(i.wcag);
    entry.total++;
    if (i.verdict.includes("Valid")) entry.valid++;
  });

  const clusterRows = clusters.map(c => `
    <tr>
      <td><strong>${escapeHtml(c.ruleId)}</strong><br/><span style="color:#64748b;font-size:10px;">${escapeHtml(c.category)}</span></td>
      <td><span class="pill sev-${c.severity}">${escapeHtml(c.severity)}</span></td>
      <td><strong>${escapeHtml(c.wcag)}</strong> (${escapeHtml(c.level)})</td>
      <td style="text-align:right;font-weight:700;">${c.count}</td>
      <td><code>${escapeHtml(c.selectors.slice(0, 2).join(", "))}</code></td>
    </tr>
  `).join("");

  const vpatRows = [...byWcag.entries()].sort((a, b) => b[1].total - a[1].total).map(([sc, info]) => {
    const ref = getRefInfo(sc);
    const status = info.valid > 0 ? `<span class="pill sev-serious">Partially Supports (${info.valid} valid)</span>` : `<span class="pill verdict">Supports (Advisory Only)</span>`;
    return `
      <tr>
        <td><strong>${escapeHtml(sc)} (${escapeHtml(info.level)})</strong></td>
        <td><a href="${escapeHtml(ref.url)}" target="_blank">${escapeHtml(ref.name)} ↗</a></td>
        <td style="text-align:right;">${info.total}</td>
        <td>${status}</td>
      </tr>
    `;
  }).join("");

  container.innerHTML = `
    <div class="card">
      <div class="title">1. Functional Defect Category Matrix</div>
      <div class="exp">URL: <strong>${escapeHtml(lastAudit.routePath || lastAudit.url)}</strong> • DOM Scanned: <strong>${an.domNodesScanned || 0}</strong> nodes • Categories Triggered: <strong>${catGroups.length}</strong></div>
      <table class="cluster-table">
        <thead><tr><th>Category &amp; Owner</th><th>Crit</th><th>Ser</th><th>Mod</th><th>Min</th><th>SR</th><th>Total</th></tr></thead>
        <tbody>${catMatrixRows || '<tr><td colspan="7">0 defects detected.</td></tr>'}</tbody>
      </table>
    </div>
    <div class="card">
      <div class="title">2. Systemic Component Clusters ("Fix Once, Close Many")</div>
      <table class="cluster-table">
        <thead><tr><th>Rule / Category</th><th>Severity</th><th>WCAG</th><th>Count</th><th>Sample Selectors</th></tr></thead>
        <tbody>${clusterRows || '<tr><td colspan="5">0 clusters detected.</td></tr>'}</tbody>
      </table>
    </div>
    <div class="card">
      <div class="title">3. VPAT 2.5Rev Criterion Conformance Preview</div>
      <table class="cluster-table">
        <thead><tr><th>WCAG SC</th><th>Criterion</th><th>Hits</th><th>Estimated VPAT Disposition</th></tr></thead>
        <tbody>${vpatRows || '<tr><td colspan="4">All audited WCAG 2.2 criteria pass automated checks.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

// --- CATEGORIZED SR SCRIPT LOG & FULL-PAGE VIRTUAL BUFFER ---
function createSrEntryCard(entry) {
  const srCat = inferSrCategory(entry);
  const isWarn = srCat.startsWith("Warnings");
  const li = document.createElement("li");
  li.className = "card";
  li.innerHTML = `
    <div class="top">
      <span class="pill role-pill">${escapeHtml(entry.style || "NVDA")}</span>
      <span class="pill ${isWarn ? "sev-serious" : "pour-pill"}">${escapeHtml(srCat)}</span>
      <span class="sel">${escapeHtml(entry.selector || "")}</span>
      <span class="wcag-tag">${escapeHtml(entry.time || "")}</span>
    </div>
    <div class="sr-script-box">"${escapeHtml(entry.text)}"</div>
    <div class="footer">
      <span class="sel" style="max-width:520px;">${escapeHtml(entry.url || "")}</span>
      <button type="button" class="btn-xs copy-one-sr">Copy</button>
    </div>
  `;
  li.querySelector(".copy-one-sr").addEventListener("click", () => {
    navigator.clipboard.writeText(entry.text).catch(() => {});
  });
  return li;
}

function loadAndRenderSrLog() {
  chrome.storage.local.get(["a11ylens_sr_history"], (res) => {
    srLogCache = Array.isArray(res.a11ylens_sr_history) ? res.a11ylens_sr_history : [];
    const listEl = document.getElementById("srLogList");
    listEl.innerHTML = "";
    if (srLogCache.length === 0) {
      listEl.innerHTML = `<li class="card"><div class="title">No saved SR scripts yet.</div><div class="exp">Click <strong>⚡ Full-Page SR</strong> above to generate the entire page's categorized NVDA/JAWS virtual-buffer transcript, or enable <strong>Live SR Bar</strong> and press <strong>Tab</strong>.</div></li>`;
      return;
    }

    const catFilter = document.getElementById("srCatFilter").value;
    const grouped = document.getElementById("srGroupChk").checked;
    const filtered = srLogCache.filter(e => catFilter === "ALL" || inferSrCategory(e) === catFilter);

    if (filtered.length === 0) {
      listEl.innerHTML = `<li class="card"><div class="title">No SR entries in "${escapeHtml(catFilter)}".</div></li>`;
      return;
    }

    if (!grouped) {
      filtered.forEach(entry => listEl.appendChild(createSrEntryCard(entry)));
      return;
    }

    const buckets = new Map();
    filtered.forEach(entry => {
      const cat = inferSrCategory(entry);
      if (!buckets.has(cat)) buckets.set(cat, []);
      buckets.get(cat).push(entry);
    });

    buckets.forEach((entries, cat) => {
      const grpLi = document.createElement("li");
      grpLi.className = "cat-group " + (cat.startsWith("Warnings") ? "sev-border-serious" : "sev-border-minor");
      grpLi.innerHTML = `
        <div class="cat-group-hdr">
          <div class="cat-hdr-left">
            <span class="cat-hdr-title">${escapeHtml(cat)}</span>
            <span class="cat-count-badge">${entries.length}</span>
          </div>
          <span class="grp-chevron" style="font-size:11px;font-weight:800;color:#475569;">▾</span>
        </div>
        <ul class="cat-group-list"></ul>
      `;
      const hdr = grpLi.querySelector(".cat-group-hdr");
      hdr.addEventListener("click", () => {
        const c = grpLi.classList.toggle("group-collapsed");
        grpLi.querySelector(".grp-chevron").textContent = c ? "▸" : "▾";
      });
      const ul = grpLi.querySelector(".cat-group-list");
      entries.forEach(e => ul.appendChild(createSrEntryCard(e)));
      listEl.appendChild(grpLi);
    });
  });
}

document.getElementById("srCatFilter").addEventListener("change", loadAndRenderSrLog);
document.getElementById("srGroupChk").addEventListener("change", loadAndRenderSrLog);

document.getElementById("fullPageSrBtn").addEventListener("click", async () => {
  const style = document.getElementById("srStyleSel").value;
  document.getElementById("summaryBar").textContent = `Generating categorized full-page ${style} Virtual Buffer transcript...`;
  const res = await sendToTab({ type: "GENERATE_PAGE_SR_TRANSCRIPT", style });
  loadAndRenderSrLog();
  document.getElementById("summaryBar").innerHTML = `Generated &amp; categorized <strong>${res.count}</strong> ${escapeHtml(style)} Browse-Mode transcript lines.`;
});

document.getElementById("copyAllSrBtn").addEventListener("click", () => {
  const txt = srLogCache.map(e => `[${e.time}] (${e.style} | ${inferSrCategory(e)}) ${e.url} | ${e.selector}: "${e.text}"`).join("\n");
  navigator.clipboard.writeText(txt).catch(() => {});
  document.getElementById("summaryBar").textContent = `Copied ${srLogCache.length} categorized SR script entries.`;
});

document.getElementById("saveSrTxtBtn").addEventListener("click", () => {
  const txt = srLogCache.map(e => `[${e.time}] (${e.style}) [${inferSrCategory(e)}] ${e.url} | ${e.selector}\n  SR: "${e.text}"`).join("\n\n");
  const blob = new Blob([txt], { type: "text/plain;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "a11ylens_categorized_sr_log.txt";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("saveSrCsvBtn").addEventListener("click", () => {
  const headers = ["Timestamp", "SR_Style", "SR_Category", "Page_URL", "Element_Selector", "Spoken_Script"];
  const rows = srLogCache.map(e => [
    csvCell(e.time || ""), csvCell(e.style || "NVDA"), csvCell(inferSrCategory(e)), csvCell(e.url || ""), csvCell(e.selector || ""), csvCell(e.text || "")
  ]);
  const csv = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "a11ylens_categorized_sr_log.csv";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("clearSrLogBtn").addEventListener("click", () => {
  chrome.storage.local.set({ a11ylens_sr_history: [] }, () => {
    srLogCache = [];
    loadAndRenderSrLog();
    document.getElementById("summaryBar").textContent = "Saved SR script log cleared.";
  });
});

function renderTraverse() {
  const listEl = document.getElementById("traverseList");
  const statusEl = document.getElementById("stopStatus");
  listEl.innerHTML = "";
  statusEl.textContent = lastTraverse.length ? `Step ${currentStopIdx + 1} / ${lastTraverse.length}` : "Step 0 / 0";

  lastTraverse.forEach((item, idx) => {
    const li = document.createElement("li");
    li.className = "card" + (idx === currentStopIdx ? " active-stop" : "");
    li.innerHTML = `
      <div class="top">
        <span class="pill role-pill">#${item.order} ${escapeHtml(item.role)}</span>
        <span class="pill action-pill">${escapeHtml(item.action)}</span>
        <span class="wcag-tag">tabindex: ${escapeHtml(item.tabindex)}</span>
      </div>
      <div class="title">${escapeHtml(item.name)}</div>
      <div class="sr-script-box">SR: "${escapeHtml(item.srScript)}"</div>
      <div class="footer">
        <span class="sel">&lt;${escapeHtml(item.tag)}&gt; ${escapeHtml(item.selector)}</span>
        <button type="button" class="btn-xs step-btn">Focus Stop</button>
      </div>
    `;
    li.querySelector(".step-btn").addEventListener("click", () => {
      currentStopIdx = idx;
      sendToTab({ type: "FOCUS_TRAVERSE", orderIdx: idx });
      renderTraverse();
    });
    listEl.appendChild(li);
  });
}

function renderHeadings() {
  const listEl = document.getElementById("headingList");
  listEl.innerHTML = "";
  if (lastHeadings.length === 0) {
    listEl.innerHTML = `<li class="card"><div class="title">No visible headings found on page.</div></li>`;
    return;
  }
  lastHeadings.forEach(h => {
    const li = document.createElement("li");
    li.className = "card";
    li.style.marginLeft = `${(h.level - 1) * 14}px`;
    const skipBadge = h.skipped ? `<span class="pill sev-critical">SKIPPED</span>` : "";
    li.innerHTML = `
      <div class="top">
        <span class="pill role-pill">${escapeHtml(h.tag)}</span>
        ${skipBadge}
        <span class="sel">${escapeHtml(h.selector)}</span>
      </div>
      <div class="title">${escapeHtml(h.text)}</div>
      <div class="footer">
        <span class="wcag-tag">Level ${h.level}</span>
        <button type="button" class="btn-xs h-hl-btn">Highlight</button>
      </div>
    `;
    li.querySelector(".h-hl-btn").addEventListener("click", () => sendToTab({ type: "HIGHLIGHT_HEADING", idx: h.idx }));
    listEl.appendChild(li);
  });
}

function renderAssessment() {
  // Guided manual tests (steps, pass / fail / N/A, notes) live in sidepanel-extras.js.
  if (window.A11yExtras) window.A11yExtras.renderGuided();
}

async function syncSrViewer() {
  const enable = document.getElementById("srEnableChk").checked;
  const style = document.getElementById("srStyleSel").value;
  const speak = document.getElementById("srSpeakChk").checked;
  await sendToTab({ type: "TOGGLE_SR_VIEWER", enable, style, speak });
  document.getElementById("summaryBar").textContent = enable
    ? `Live ${style} Speech Viewer active (page title announced & auto-categorized in SR Log).`
    : "Live SR Script Bar turned off.";
}

document.getElementById("srEnableChk").addEventListener("change", syncSrViewer);
document.getElementById("srStyleSel").addEventListener("change", syncSrViewer);
document.getElementById("srSpeakChk").addEventListener("change", syncSrViewer);

document.getElementById("scanBtn").addEventListener("click", async () => {
  const bar = document.getElementById("summaryBar");
  bar.textContent = "Running deep DOM, URL/path locator, CSS luminance & categorized WAI-ARIA 1.2 audit...";
  const res = await sendToTab({ type: "RUN_AUDIT" });
  lastAudit = res;
  activeCategoryChip = "ALL";
  collapsedGroupKeys.clear();
  cacheAuditSnapshot(res);
  updateTargetRouteStrip(res.routePath || res.url);
  updateKpiStrip();
  const srCount = res.issues.filter(i => i.srImpact).length;
  const catGroups = buildCategorizedGroups(res.issues, "category");
  const an = res.analytics || {};
  bar.innerHTML = `Audited <strong>${an.domNodesScanned || 0}</strong> nodes → <strong>${res.issues.length}</strong> findings organized into <strong>${catGroups.length}</strong> categories (<strong>${srCount}</strong> SR-impact).`;

  const hasIssues = res.issues.length > 0;
  document.getElementById("exportExcelBtn").disabled = !hasIssues;
  document.getElementById("exportCsvBtn").disabled = !hasIssues;
  document.getElementById("exportHtmlBtn").disabled = !hasIssues;

  switchTab("issues");
  renderIssues();
  notifyExtras(res);
});

document.getElementById("navFlowBtn").addEventListener("click", async () => {
  const res = await sendToTab({ type: "SHOW_NAV_FLOW" });
  lastTraverse = res.items || [];
  currentStopIdx = lastTraverse.length ? 0 : -1;
  document.getElementById("summaryBar").innerHTML = `Navigation flow mapped across <strong>${res.count}</strong> focusable tab stops.`;
  switchTab("traverse");
  renderTraverse();
});

document.getElementById("prevStopBtn").addEventListener("click", () => {
  if (!lastTraverse.length) return;
  currentStopIdx = Math.max(0, currentStopIdx - 1);
  sendToTab({ type: "FOCUS_TRAVERSE", orderIdx: currentStopIdx });
  renderTraverse();
});

document.getElementById("nextStopBtn").addEventListener("click", () => {
  if (!lastTraverse.length) return;
  currentStopIdx = Math.min(lastTraverse.length - 1, currentStopIdx + 1);
  sendToTab({ type: "FOCUS_TRAVERSE", orderIdx: currentStopIdx });
  renderTraverse();
});

document.getElementById("headingsBtn").addEventListener("click", async () => {
  const res = await sendToTab({ type: "SHOW_HEADINGS" });
  lastHeadings = res.items || [];
  document.getElementById("summaryBar").innerHTML = `Highlighted <strong>${res.count}</strong> heading tags (H1–H6) on page.`;
  switchTab("headings");
  renderHeadings();
});

document.getElementById("actionsBtn").addEventListener("click", async () => {
  const res = await sendToTab({ type: "SHOW_ACTION_TAGS" });
  document.getElementById("summaryBar").innerHTML = `Labeled <strong>${res.count}</strong> interactive roles &amp; landmarks.`;
});

document.getElementById("grayBtn").addEventListener("click", async (e) => {
  const res = await sendToTab({ type: "TOGGLE_GRAYSCALE" });
  e.target.classList.toggle("is-on", res.on);
});

document.getElementById("spacingBtn").addEventListener("click", async (e) => {
  const res = await sendToTab({ type: "TOGGLE_SPACING" });
  e.target.classList.toggle("is-on", res.on);
});

document.getElementById("clearBtn").addEventListener("click", async () => {
  await sendToTab({ type: "CLEAR_OVERLAYS" });
  document.getElementById("grayBtn").classList.remove("is-on");
  document.getElementById("spacingBtn").classList.remove("is-on");
  document.getElementById("summaryBar").textContent = "All visual overlays & simulation filters cleared.";
});

document.getElementById("sevFilter").addEventListener("change", renderIssues);
document.getElementById("searchInput").addEventListener("input", renderIssues);
document.getElementById("groupBySel").addEventListener("change", () => {
  activeCategoryChip = "ALL";
  collapsedGroupKeys.clear();
  allGroupsCollapsed = false;
  document.getElementById("toggleGroupsBtn").textContent = "⊟ Groups";
  renderIssues();
});

// === CATEGORIZED EXECUTIVE REPORT ANALYTICS BUILDER (SHARED ACROSS EXCEL, CSV, HTML) ===
function buildReportStats(audit) {
  const issues = audit.issues;
  const total = issues.length;
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  const byWcag = {};
  const byVerdict = {};
  let srCount = 0, shotCount = 0, validCount = 0;

  issues.forEach(i => {
    counts[i.severity] = (counts[i.severity] || 0) + 1;
    if (i.srImpact) srCount++;
    if (i.screenshotUrl) shotCount++;
    if (i.verdict.includes("Valid")) validCount++;
    if (!byWcag[i.wcag]) byWcag[i.wcag] = { count: 0, valid: 0, level: i.level };
    byWcag[i.wcag].count++;
    if (i.verdict.includes("Valid")) byWcag[i.wcag].valid++;
    byVerdict[i.verdict] = (byVerdict[i.verdict] || 0) + 1;
  });

  const an = audit.analytics || {};
  const clusters = an.ruleClusters || [];
  const catMatrixGroups = buildCategorizedGroups(issues, "category");
  const uiMode = document.getElementById("groupBySel").value;
  const exportGroupMode = uiMode === "flat" ? "category" : uiMode;
  const exportGroups = buildCategorizedGroups(issues, exportGroupMode);

  const topCat = catMatrixGroups[0];
  const topCluster = clusters[0];
  const vpatImpacted = Object.values(byWcag).filter(x => x.valid > 0).length;

  const takeaways = [];
  if (total === 0) {
    takeaways.push({ tag: "PASS", level: "low", text: "0 automated WCAG 2.2 Level A/AA violations detected." });
  } else {
    if (counts.critical > 0) {
      takeaways.push({ tag: "URGENT BLOCKER", level: "critical", text: `${counts.critical} CRITICAL defect(s) block core access (unlabeled controls, focusable aria-hidden, duplicate ARIA IDs, or silent validation alerts) — remediate first.` });
    }
    if (topCat) {
      const cm = CATEGORY_META[topCat.key] || { owner: "Frontend Engineering" };
      takeaways.push({ tag: "TOP DEFECT CATEGORY", level: "serious", text: `'${topCat.key}' leads urgency with ${topCat.items.length} finding(s) (${topCat.counts.critical} Crit, ${topCat.counts.serious} Ser) — route to ${cm.owner}.` });
    }
    if (topCluster) {
      takeaways.push({ tag: "SYSTEMIC CLUSTER", level: "moderate", text: `Rule '${topCluster.ruleId}' (WCAG ${topCluster.wcag}) accounts for ${topCluster.count} of ${total} findings (${((topCluster.count / total) * 100).toFixed(1)}%) on ${audit.routePath || audit.url} — fixing shared CSS/component templates closes these together.` });
    }
    if (srCount > 0) {
      takeaways.push({ tag: "SR IMPACT", level: "sr", text: `${srCount} finding(s) directly degrade NVDA, JAWS, or VoiceOver speech output, landmark navigation, or form announcements.` });
    }
    takeaways.push({ tag: "VPAT 2.5Rev IMPACT", level: "vpat", text: `${vpatImpacted} WCAG 2.2 criterion/criteria currently carry confirmed defects ('Partially Supports'); ${validCount} confirmed valid vs. ${total - validCount} advisory/review item(s).` });
  }

  return { issues, total, counts, byWcag, byVerdict, srCount, shotCount, validCount, an, clusters, catMatrixGroups, exportGroupMode, exportGroups, vpatImpacted, takeaways };
}

// 1. CATEGORIZED EXECUTIVE CSV EXPORT (UTF-8 BOM + CATEGORY MATRIX + GROUPED SECTIONS)
document.getElementById("exportCsvBtn").addEventListener("click", () => {
  if (!lastAudit) return;
  const st = buildReportStats(lastAudit);
  const lines = [];

  lines.push([csvCell("A11YLENS — CATEGORIZED WCAG 2.2 & VPAT 2.5Rev EXECUTIVE ACCESSIBILITY AUDIT")].join(","));
  lines.push([csvCell("Target URL"), csvCell(lastAudit.url), csvCell("Route Path"), csvCell(lastAudit.routePath || "/"), csvCell("Page Title"), csvCell(lastAudit.title || "N/A")].join(","));
  lines.push([csvCell("Audit Timestamp"), csvCell(lastAudit.timestamp), csvCell("DOM Nodes Scanned"), st.an.domNodesScanned || 0, csvCell("Categorized By"), csvCell(st.exportGroupMode.toUpperCase())].join(","));
  lines.push("");

  lines.push([csvCell("1. EXECUTIVE KPI SNAPSHOT")].join(","));
  lines.push([
    "KPI: Health Score", "KPI: Total Findings", "KPI: Active Categories", "KPI: Confirmed Valid",
    "KPI: Critical", "KPI: Serious", "KPI: Moderate", "KPI: Minor", "KPI: SR-Impact", "KPI: VPAT Criteria Affected"
  ].map(csvCell).join(","));
  lines.push([
    csvCell(`${st.an.healthScore || "--"}/100 (Grade ${st.an.grade || "-"})`),
    st.total, st.catMatrixGroups.length, st.validCount,
    st.counts.critical, st.counts.serious, st.counts.moderate, st.counts.minor, st.srCount, st.vpatImpacted
  ].join(","));
  lines.push("");

  lines.push([csvCell("2. HIGHLIGHTED KEY POINTS & PRIORITY ACTIONS")].join(","));
  lines.push(["Priority Tag", "Executive Insight & Actionable Recommendation"].map(csvCell).join(","));
  st.takeaways.forEach(t => lines.push([csvCell(`[${t.tag}]`), csvCell(t.text)].join(",")));
  lines.push("");

  lines.push([csvCell("3. FUNCTIONAL DEFECT CATEGORY BREAKDOWN MATRIX")].join(","));
  lines.push(["Functional Category", "Axe-Core Taxonomy", "Recommended Remediation Owner", "Critical", "Serious", "Moderate", "Minor", "SR-Impact", "Total", "% Share"].map(csvCell).join(","));
  st.catMatrixGroups.forEach(g => {
    const cm = CATEGORY_META[g.key] || { axeTag: "cat.general", owner: "Frontend Engineering" };
    lines.push([
      csvCell(g.key), csvCell(cm.axeTag), csvCell(cm.owner),
      g.counts.critical, g.counts.serious, g.counts.moderate, g.counts.minor,
      g.srCount, g.items.length, csvCell(((g.items.length / (st.total || 1)) * 100).toFixed(1) + "%")
    ].join(","));
  });
  lines.push("");

  lines.push([csvCell("4. SYSTEMIC COMPONENT & RULE CLUSTERS (FIX ONCE, CLOSE MANY)")].join(","));
  lines.push(["Page URL", "Route Path", "Rule ID", "Category", "POUR", "WCAG SC", "Severity", "Occurrences", "% Share", "Sample Selectors"].map(csvCell).join(","));
  st.clusters.forEach(c => {
    lines.push([
      csvCell(lastAudit.url), csvCell(lastAudit.routePath || "/"),
      csvCell(c.ruleId), csvCell(c.category), csvCell(c.pour), csvCell(`${c.wcag} (${c.level})`),
      csvCell(c.severity.toUpperCase()), c.count, csvCell(((c.count / (st.total || 1)) * 100).toFixed(1) + "%"),
      csvCell(c.selectors.join(", "))
    ].join(","));
  });
  lines.push("");

  lines.push([csvCell("5. WCAG 2.2 VPAT 2.5Rev CONFORMANCE & OFFICIAL REFERENCE MAPPING")].join(","));
  lines.push(["WCAG SC", "Level", "Criterion Name", "Total Hits", "Confirmed Valid", "VPAT 2.5Rev Status", "Volume Flag", "Official Reference URL"].map(csvCell).join(","));
  Object.entries(st.byWcag).sort((a, b) => b[1].count - a[1].count).forEach(([sc, info]) => {
    const ref = getRefInfo(sc);
    const vpatStatus = info.valid > 0 ? "Partially Supports (Remediation Required)" : "Supports (Advisory / Review Only)";
    const flag = info.count >= 5 ? "★ HIGH VOLUME" : "Standard";
    lines.push([
      csvCell(sc), csvCell(info.level), csvCell(ref.name), info.count, info.valid,
      csvCell(vpatStatus), csvCell(flag), csvCell(ref.url)
    ].join(","));
  });
  lines.push("");

  lines.push([csvCell(`6. CATEGORIZED ISSUE-BY-ISSUE TECHNICAL AUDIT LOG (GROUPED BY: ${st.exportGroupMode.toUpperCase()})`)].join(","));
  lines.push([
    "Cat #", "Global #", "Category Group", "Functional Category", "POUR", "UI Page Region",
    "Page URL", "Route Path", "UI Section & Coordinates",
    "Unique DevTools CSS Selector", "XPath Locator", "DOM Breadcrumb Path",
    "Severity", "Verdict", "SR Impact", "WCAG SC", "Level", "Criterion Name",
    "VPAT 2.5Rev Impact", "Rule ID", "Issue Summary", "Deep Root-Cause & Computed Metrics",
    "User Impact Explanation", "NVDA/JAWS SR Script", "Recommended HTML / ARIA / CSS Fix",
    "Official Reference Link", "Screenshot Status"
  ].map(csvCell).join(","));

  st.exportGroups.forEach((grp, gIdx) => {
    lines.push([
      csvCell(`=== GROUP ${gIdx + 1}/${st.exportGroups.length}: ${grp.title.toUpperCase()} (${grp.items.length} Findings | Crit:${grp.counts.critical}, Ser:${grp.counts.serious}, Mod:${grp.counts.moderate}, Min:${grp.counts.minor} | SR:${grp.srCount}) ===`)
    ].join(","));

    grp.items.forEach((i, subIdx) => {
      const ref = getRefInfo(i.wcag);
      lines.push([
        csvCell(`${gIdx + 1}.${subIdx + 1}`),
        i.idx + 1,
        csvCell(grp.title),
        csvCell(i.category),
        csvCell(i.pour),
        csvCell(inferUiRegionFromIssue(i)),
        csvCell(i.pageUrl || lastAudit.url),
        csvCell(i.routePath || lastAudit.routePath || "/"),
        csvCell(i.uiLocation || ""),
        csvCell(i.uniqueSelector || i.selector),
        csvCell(i.xpath || ""),
        csvCell(i.domPath),
        csvCell(i.severity.toUpperCase()),
        csvCell(i.verdict),
        csvCell(i.srImpact ? "YES" : "No"),
        csvCell(i.wcag),
        csvCell(i.level),
        csvCell(ref.name),
        csvCell(i.vpatImpact),
        csvCell(i.ruleId),
        csvCell(i.summary),
        csvCell(i.rootCause),
        csvCell(i.explanation),
        csvCell(i.srScript || ""),
        csvCell(i.ariaFix),
        csvCell(ref.url),
        csvCell(i.screenshotPath ? `${i.screenshotPath} (Embedded in HTML)` : (i.screenshotUrl ? "Captured (Embedded in HTML)" : "Not captured"))
      ].join(","));
    });
  });

  if (window.A11yExtras) lines.push("", ...window.A11yExtras.csvSection());
  const csv = "\uFEFF" + lines.join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "a11ylens_categorized_audit.csv";
  a.click();
  URL.revokeObjectURL(url);
});

// 2. STYLED CATEGORIZED EXCEL WORKBOOK (.xls) EXPORT
document.getElementById("exportExcelBtn").addEventListener("click", () => {
  if (!lastAudit) return;
  const st = buildReportStats(lastAudit);
  const pc = st.an.pourCounts || {};

  const sevStyle = (sev) => {
    if (sev === "critical") return "background:#FEE2E2;color:#991B1B;font-weight:bold;";
    if (sev === "serious") return "background:#FFEDD5;color:#9A3412;font-weight:bold;";
    if (sev === "moderate") return "background:#FEF9C3;color:#854D0E;font-weight:bold;";
    return "background:#E0F2FE;color:#075985;font-weight:bold;";
  };

  const takeawayRows = st.takeaways.map(t => {
    const bg = t.level === "critical" ? "#FEE2E2" : t.level === "serious" ? "#FFEDD5" : t.level === "sr" ? "#F3E8FF" : t.level === "vpat" ? "#E0F2FE" : "#FEF9C3";
    const fg = t.level === "critical" ? "#991B1B" : t.level === "serious" ? "#9A3412" : t.level === "sr" ? "#6B21A8" : t.level === "vpat" ? "#075985" : "#854D0E";
    return `<tr>
      <td colspan="2" style="background:${bg};color:${fg};font-weight:bold;border:1px solid #CBD5E1;padding:6px 10px;">${escapeHtml(t.tag)}</td>
      <td colspan="11" style="background:#FFFBEB;border:1px solid #CBD5E1;padding:6px 10px;">${escapeHtml(t.text)}</td>
    </tr>`;
  }).join("");

  const catMatrixRows = st.catMatrixGroups.map((g, idx) => {
    const bg = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
    const cm = CATEGORY_META[g.key] || { axeTag: "cat.general", owner: "Frontend Engineering" };
    return `<tr>
      <td colspan="2" style="background:${bg};font-weight:bold;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(g.icon)} ${escapeHtml(g.key)}</td>
      <td colspan="2" style="background:${bg};font-family:Consolas,monospace;font-size:9.5pt;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(cm.axeTag)}</td>
      <td colspan="2" style="background:${bg};border:1px solid #CBD5E1;padding:6px;">${escapeHtml(cm.owner)}</td>
      <td style="background:${g.counts.critical ? "#FEE2E2" : bg};color:${g.counts.critical ? "#991B1B" : "#475569"};font-weight:bold;text-align:center;border:1px solid #CBD5E1;padding:6px;">${g.counts.critical}</td>
      <td style="background:${g.counts.serious ? "#FFEDD5" : bg};color:${g.counts.serious ? "#9A3412" : "#475569"};font-weight:bold;text-align:center;border:1px solid #CBD5E1;padding:6px;">${g.counts.serious}</td>
      <td style="background:${g.counts.moderate ? "#FEF9C3" : bg};color:${g.counts.moderate ? "#854D0E" : "#475569"};text-align:center;border:1px solid #CBD5E1;padding:6px;">${g.counts.moderate}</td>
      <td style="background:${bg};text-align:center;border:1px solid #CBD5E1;padding:6px;">${g.counts.minor}</td>
      <td style="background:${g.srCount ? "#F3E8FF" : bg};color:${g.srCount ? "#6B21A8" : "#475569"};font-weight:bold;text-align:center;border:1px solid #CBD5E1;padding:6px;">${g.srCount}</td>
      <td style="background:${bg};font-weight:bold;text-align:right;border:1px solid #CBD5E1;padding:6px;">${g.items.length}</td>
      <td style="background:${bg};text-align:right;border:1px solid #CBD5E1;padding:6px;">${((g.items.length / (st.total || 1)) * 100).toFixed(1)}%</td>
    </tr>`;
  }).join("");

  const wcagRows = Object.entries(st.byWcag).sort((a, b) => b[1].count - a[1].count).map(([sc, info], idx) => {
    const ref = getRefInfo(sc);
    const bg = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
    const vpatCell = info.valid > 0
      ? `<td colspan="2" style="background:#FFEDD5;color:#9A3412;font-weight:bold;border:1px solid #CBD5E1;padding:6px;">Partially Supports (${info.valid} valid)</td>`
      : `<td colspan="2" style="background:#DCFCE7;color:#166534;font-weight:bold;border:1px solid #CBD5E1;padding:6px;">Supports (Advisory Only)</td>`;
    const flagCell = info.count >= 5
      ? `<td colspan="2" style="background:#FEF3C7;color:#92400E;font-weight:bold;border:1px solid #CBD5E1;padding:6px;">★ HIGH VOLUME</td>`
      : `<td colspan="2" style="background:${bg};border:1px solid #CBD5E1;padding:6px;">Standard</td>`;
    return `<tr>
      <td style="background:${bg};font-weight:bold;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(sc)} (${escapeHtml(info.level)})</td>
      <td colspan="3" style="background:${bg};border:1px solid #CBD5E1;padding:6px;">${escapeHtml(ref.name)}</td>
      <td style="background:${bg};text-align:right;font-weight:bold;border:1px solid #CBD5E1;padding:6px;">${info.count}</td>
      <td style="background:${bg};text-align:right;border:1px solid #CBD5E1;padding:6px;">${((info.count / (st.total || 1)) * 100).toFixed(1)}%</td>
      ${vpatCell}
      ${flagCell}
      <td colspan="3" style="background:${bg};border:1px solid #CBD5E1;padding:6px;"><a href="${escapeHtml(ref.url)}">${escapeHtml(ref.url)}</a></td>
    </tr>`;
  }).join("");

  const categorizedIssueBlocks = st.exportGroups.map((grp, gIdx) => {
    const bannerBg = grp.counts.critical > 0 ? "#7F1D1D" : grp.counts.serious > 0 ? "#7C2D12" : "#1E3A8A";
    const bannerRow = `<tr>
      <td colspan="13" style="background:${bannerBg};color:#FFFFFF;font-size:11pt;font-weight:bold;padding:8px 12px;border:1px solid #0F172A;">
        ${escapeHtml(grp.icon)} CATEGORY ${gIdx + 1} OF ${st.exportGroups.length}: ${escapeHtml(grp.title.toUpperCase())} &nbsp;—&nbsp; ${grp.items.length} Finding(s) [Critical: ${grp.counts.critical} | Serious: ${grp.counts.serious} | Moderate: ${grp.counts.moderate} | Minor: ${grp.counts.minor} | SR-Impact: ${grp.srCount}] &nbsp;|&nbsp; ${escapeHtml(grp.subtitle)}
      </td>
    </tr>`;

    const rows = grp.items.map((i, subIdx) => {
      const bg = subIdx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
      const pUrl = i.pageUrl || lastAudit.url;
      const rPath = i.routePath || lastAudit.routePath || "/";
      const uSel = i.uniqueSelector || i.selector;
      return `<tr>
        <td style="background:${bg};text-align:center;font-weight:bold;border:1px solid #CBD5E1;padding:6px;">${gIdx + 1}.${subIdx + 1}<br/><span style="font-size:8.5pt;color:#64748B;">(#${i.idx + 1})</span></td>
        <td style="background:#F0F9FF;border:1px solid #CBD5E1;padding:6px;">
          <a href="${escapeHtml(pUrl)}"><strong>${escapeHtml(rPath)}</strong></a><br/>
          <span style="font-size:9pt;color:#475569;">${escapeHtml(pUrl)}</span>
        </td>
        <td style="background:#F0FDF4;color:#14532D;border:1px solid #CBD5E1;padding:6px;">
          <strong>${escapeHtml(inferUiRegionFromIssue(i))}</strong><br/>
          <span style="font-size:9pt;">${escapeHtml(i.uiLocation || "")}</span>
        </td>
        <td style="background:${bg};font-family:Consolas,monospace;font-size:9.5pt;border:1px solid #CBD5E1;padding:6px;">
          <strong>CSS:</strong> ${escapeHtml(uSel)}<br/>
          <strong>XPath:</strong> ${escapeHtml(i.xpath || "")}<br/>
          <span style="color:#64748B;"><strong>DOM:</strong> ${escapeHtml(i.domPath)}</span>
        </td>
        <td style="${sevStyle(i.severity)}text-align:center;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.severity.toUpperCase())}</td>
        <td style="background:${bg};border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.verdict)}</td>
        <td style="background:${bg};font-weight:bold;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.category)}<br/><span style="font-weight:normal;font-size:9pt;color:#475569;">${escapeHtml(i.pour)}</span></td>
        <td style="background:${i.srImpact ? "#F3E8FF" : bg};color:${i.srImpact ? "#6B21A8" : "#475569"};font-weight:${i.srImpact ? "bold" : "normal"};text-align:center;border:1px solid #CBD5E1;padding:6px;">${i.srImpact ? "YES" : "No"}</td>
        <td style="background:${bg};font-weight:bold;text-align:center;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.wcag)} (${escapeHtml(i.level)})</td>
        <td style="background:${bg};font-weight:bold;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.summary)}</td>
        <td style="background:#FFFBEB;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.rootCause)}</td>
        <td style="background:${bg};font-family:Consolas,monospace;font-size:10pt;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.srScript || "")}</td>
        <td style="background:${bg};font-family:Consolas,monospace;font-size:10pt;border:1px solid #CBD5E1;padding:6px;">${escapeHtml(i.ariaFix)}</td>
      </tr>`;
    }).join("");

    return bannerRow + rows;
  }).join("");

  const xlsHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
  <head><meta charset="UTF-8"><style>
    body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; color: #0F172A; }
    table { border-collapse: collapse; table-layout: fixed; }
    td, th { vertical-align: top; word-wrap: break-word; mso-number-format:"\\@"; }
    th { background: #0F172A; color: #FFFFFF; font-weight: bold; padding: 8px; border: 1px solid #0F172A; text-align: left; }
    .kpi-lbl { background: #1E293B; color: #BAE6FD; font-size: 9pt; font-weight: bold; text-align: center; padding: 6px; border: 1px solid #0F172A; }
    .kpi-val { font-size: 15pt; font-weight: bold; text-align: center; padding: 9px; border: 1px solid #CBD5E1; }
  </style></head><body>
  <table>
    <colgroup>
      <col width="62" />
      <col width="225" />
      <col width="215" />
      <col width="270" />
      <col width="95" />
      <col width="145" />
      <col width="155" />
      <col width="80" />
      <col width="85" />
      <col width="240" />
      <col width="280" />
      <col width="205" />
      <col width="280" />
    </colgroup>
    <tr><td colspan="13" style="background:#0F172A;color:#FFFFFF;font-size:15pt;font-weight:bold;padding:12px;">A11yLens — Categorized WCAG 2.2 &amp; VPAT 2.5Rev Executive Accessibility Report</td></tr>
    <tr><td colspan="13" style="background:#E0F2FE;color:#0F172A;padding:8px;border:1px solid #CBD5E1;"><strong>Target URL:</strong> <a href="${escapeHtml(lastAudit.url)}">${escapeHtml(lastAudit.url)}</a> &nbsp;|&nbsp; <strong>Route:</strong> ${escapeHtml(lastAudit.routePath || "/")} &nbsp;|&nbsp; <strong>Page Title:</strong> ${escapeHtml(lastAudit.title || "N/A")} &nbsp;|&nbsp; <strong>Grouped By:</strong> ${escapeHtml(st.exportGroupMode.toUpperCase())} &nbsp;|&nbsp; <strong>Audited:</strong> ${escapeHtml(lastAudit.timestamp)}</td></tr>
    <tr><td colspan="13" style="height:10px;"></td></tr>
    <tr>
      <td colspan="2" class="kpi-lbl">HEALTH SCORE</td><td class="kpi-lbl">TOTAL FINDINGS</td><td class="kpi-lbl">CATEGORIES</td><td class="kpi-lbl">CRITICAL</td>
      <td class="kpi-lbl">SERIOUS</td><td class="kpi-lbl">MODERATE</td><td class="kpi-lbl">MINOR</td><td class="kpi-lbl">SR-IMPACT</td>
      <td colspan="2" class="kpi-lbl">VPAT AFFECTED</td><td colspan="2" class="kpi-lbl">POUR (P · O · U · R)</td>
    </tr>
    <tr>
      <td colspan="2" class="kpi-val" style="background:#DCFCE7;color:#166534;">${st.an.healthScore || "--"} (${escapeHtml(st.an.grade || "-")})</td>
      <td class="kpi-val" style="background:#F8FAFC;color:#0F172A;">${st.total}</td>
      <td class="kpi-val" style="background:#E0F2FE;color:#075985;">${st.catMatrixGroups.length}</td>
      <td class="kpi-val" style="background:#FEE2E2;color:#991B1B;">${st.counts.critical}</td>
      <td class="kpi-val" style="background:#FFEDD5;color:#9A3412;">${st.counts.serious}</td>
      <td class="kpi-val" style="background:#FEF9C3;color:#854D0E;">${st.counts.moderate}</td>
      <td class="kpi-val" style="background:#E0F2FE;color:#075985;">${st.counts.minor}</td>
      <td class="kpi-val" style="background:#F3E8FF;color:#6B21A8;">${st.srCount}</td>
      <td colspan="2" class="kpi-val" style="background:#FFEDD5;color:#9A3412;">${st.vpatImpacted} SC</td>
      <td colspan="2" class="kpi-val" style="background:#F8FAFC;color:#334155;font-size:13pt;">${pc.Perceivable || 0} · ${pc.Operable || 0} · ${pc.Understandable || 0} · ${pc.Robust || 0}</td>
    </tr>
    <tr><td colspan="13" style="height:12px;"></td></tr>
    <tr><th colspan="13" style="background:#1E3A8A;">1. HIGHLIGHTED KEY POINTS &amp; EXECUTIVE RECOMMENDATIONS</th></tr>
    ${takeawayRows}
    <tr><td colspan="13" style="height:12px;"></td></tr>
    <tr><th colspan="13" style="background:#1E3A8A;">2. FUNCTIONAL DEFECT CATEGORY BREAKDOWN MATRIX (AXE-CORE &amp; WCAG 2.2 TAXONOMY)</th></tr>
    <tr><th colspan="2">Functional Category</th><th colspan="2">Axe Taxonomy</th><th colspan="2">Recommended Owner</th><th>Crit</th><th>Ser</th><th>Mod</th><th>Min</th><th>SR</th><th>Total</th><th>% Share</th></tr>
    ${catMatrixRows}
    <tr><td colspan="13" style="height:12px;"></td></tr>
    <tr><th colspan="13" style="background:#1E3A8A;">3. WCAG 2.2 VPAT 2.5Rev CONFORMANCE &amp; OFFICIAL REFERENCE MAPPING</th></tr>
    <tr><th>WCAG SC</th><th colspan="3">Criterion Name</th><th>Count</th><th>% Share</th><th colspan="2">Estimated VPAT 2.5Rev Status</th><th colspan="2">Volume Flag</th><th colspan="3">Official Reference Link</th></tr>
    ${wcagRows}
    <tr><td colspan="13" style="height:12px;"></td></tr>
    <tr><th colspan="13" style="background:#1E3A8A;">4. CATEGORIZED ISSUE-BY-ISSUE TECHNICAL AUDIT LOG (GROUPED BY: ${escapeHtml(st.exportGroupMode.toUpperCase())})</th></tr>
    <tr>
      <th>Cat #</th>
      <th>Page URL &amp; Route Path</th>
      <th>UI Region &amp; Coordinates</th>
      <th>DevTools Locator (CSS / XPath / DOM)</th>
      <th>Severity</th>
      <th>Verdict</th>
      <th>Category / POUR</th>
      <th>SR Impact</th>
      <th>WCAG</th>
      <th>Issue Summary</th>
      <th>Deep Root-Cause &amp; Computed Metrics</th>
      <th>NVDA/JAWS SR Script</th>
      <th>Recommended HTML / ARIA / CSS Fix</th>
    </tr>
    ${categorizedIssueBlocks}
  </table>
  ${window.A11yExtras ? window.A11yExtras.htmlSection(true) : ""}
  </body></html>`;

  const blob = new Blob(["\uFEFF" + xlsHtml], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "a11ylens_categorized_executive_report.xls";
  a.click();
  URL.revokeObjectURL(url);
});

// 3. CATEGORIZED INTERACTIVE HTML + EMBEDDED SCREENSHOTS REPORT (WITH JUMP-TO-CATEGORY TOC & COLLAPSIBLE SECTIONS)
document.getElementById("exportHtmlBtn").addEventListener("click", () => {
  if (!lastAudit) return;
  const st = buildReportStats(lastAudit);
  const pc = st.an.pourCounts || {};

  const takeawayItems = st.takeaways.map(t => `<li style="margin-bottom:6px;"><strong>[${escapeHtml(t.tag)}]</strong> ${escapeHtml(t.text)}</li>`).join("");

  const catMatrixRows = st.catMatrixGroups.map((g, idx) => {
    const cm = CATEGORY_META[g.key] || { axeTag: "cat.general", owner: "Frontend Engineering" };
    return `<tr>
      <td><strong>${escapeHtml(g.icon)} ${escapeHtml(g.key)}</strong></td>
      <td><code>${escapeHtml(cm.axeTag)}</code></td>
      <td>${escapeHtml(cm.owner)}</td>
      <td>${g.counts.critical}</td><td>${g.counts.serious}</td><td>${g.counts.moderate}</td><td>${g.counts.minor}</td>
      <td><strong>${g.srCount}</strong></td>
      <td><strong>${g.items.length}</strong> (${((g.items.length / (st.total || 1)) * 100).toFixed(1)}%)</td>
    </tr>`;
  }).join("");

  const wcagRows = Object.entries(st.byWcag).sort((a, b) => b[1].count - a[1].count).map(([sc, info]) => {
    const ref = getRefInfo(sc);
    const vpat = info.valid > 0 ? `Partially Supports (${info.valid} valid)` : `Supports (Advisory Only)`;
    return `<tr><td><strong>${escapeHtml(sc)} (${escapeHtml(info.level)})</strong></td><td>${escapeHtml(ref.name)}</td><td>${info.count}</td><td>${escapeHtml(vpat)}</td><td><a href="${escapeHtml(ref.url)}" target="_blank">${escapeHtml(ref.url)}</a></td></tr>`;
  }).join("");

  const tocLinks = st.exportGroups.map((g, idx) =>
    `<a href="#cat-sec-${idx + 1}" style="display:inline-block;background:#0f172a;color:#38bdf8;text-decoration:none;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;margin:3px;">${escapeHtml(g.icon)} ${idx + 1}. ${escapeHtml(g.title)} (${g.items.length})</a>`
  ).join("");

  const categorizedSectionsHtml = st.exportGroups.map((grp, gIdx) => {
    const cards = grp.items.map((i, subIdx) => {
      const ref = getRefInfo(i.wcag);
      const pUrl = i.pageUrl || lastAudit.url;
      const rPath = i.routePath || lastAudit.routePath || "/";
      const uSel = i.uniqueSelector || i.selector;
      const swatch = i.colorMeta
        ? `<p style="margin:6px 0;font-size:13px;"><strong>Color Tokens:</strong> <span style="display:inline-block;width:13px;height:13px;background:${escapeHtml(i.colorMeta.fgHex)};border:1px solid #64748b;vertical-align:middle;"></span> <code>${escapeHtml(i.colorMeta.fgHex)}</code> on <span style="display:inline-block;width:13px;height:13px;background:${escapeHtml(i.colorMeta.bgHex)};border:1px solid #64748b;vertical-align:middle;"></span> <code>${escapeHtml(i.colorMeta.bgHex)}</code> (${i.colorMeta.ratio}:1)${i.colorMeta.fixAA ? ` &rarr; Suggested AA: <span style="display:inline-block;width:13px;height:13px;background:${escapeHtml(i.colorMeta.fixAA)};border:1px solid #64748b;vertical-align:middle;"></span> <code>${escapeHtml(i.colorMeta.fixAA)}</code>` : ""}</p>`
        : "";
      const imgHtml = i.screenshotUrl
        ? `<div style="margin-top:10px;"><strong>Screenshot Evidence:</strong><br/><img src="${i.screenshotUrl}" style="max-width:100%;border:1px solid #cbd5e1;border-radius:6px;margin-top:4px;" alt="Issue screenshot"/></div>`
        : "";
      return `
        <div style="border:1px solid #cbd5e1;border-left:5px solid #0284c7;border-radius:8px;padding:14px 16px;margin-bottom:12px;background:#fff;page-break-inside:avoid;">
          <div style="font-size:12px;margin-bottom:6px;color:#334155;">
            <strong>#${gIdx + 1}.${subIdx + 1} (Global #${i.idx + 1})</strong> &bull;
            <span style="text-transform:uppercase;font-weight:700;color:#991b1b;">${escapeHtml(i.severity)}</span> &bull;
            <span>${escapeHtml(i.verdict)}</span> &bull;
            <span><strong>${escapeHtml(i.category)}</strong> (${escapeHtml(i.pour)})</span> &bull;
            <span>WCAG ${escapeHtml(i.wcag)} (${escapeHtml(i.level)})</span>
            ${i.srImpact ? " &bull; <strong style='color:#6b21a8;'>SR Impact</strong>" : ""}
          </div>
          <h4 style="margin:0 0 8px 0;font-size:15px;color:#0f172a;">${escapeHtml(i.summary)}</h4>
          <div style="background:#f0f9ff;border:1px solid #bae6fd;border-left:4px solid #0284c7;padding:8px 12px;border-radius:5px;margin-bottom:8px;font-size:12.5px;">
            <div><strong>📍 Page URL:</strong> <a href="${escapeHtml(pUrl)}" target="_blank">${escapeHtml(pUrl)}</a> &nbsp;|&nbsp; <strong>Route:</strong> <code>${escapeHtml(rPath)}</code></div>
            <div><strong>UI Region &amp; Position:</strong> <strong>${escapeHtml(inferUiRegionFromIssue(i))}</strong> &bull; ${escapeHtml(i.uiLocation || "")}</div>
            <div><strong>Unique DevTools CSS Selector:</strong> <code>${escapeHtml(uSel)}</code></div>
            <div><strong>Exact XPath:</strong> <code>${escapeHtml(i.xpath || "")}</code></div>
          </div>
          ${swatch}
          <p style="margin:5px 0;font-size:13px;background:#fffbeb;border-left:3px solid #d97706;padding:6px 10px;"><strong>Deep Root-Cause Diagnosis:</strong> ${escapeHtml(i.rootCause)}</p>
          <p style="margin:5px 0;font-size:13px;"><strong>User Impact:</strong> ${escapeHtml(i.explanation)}</p>
          <p style="margin:4px 0;font-size:12.5px;"><strong>VPAT 2.5Rev Impact:</strong> ${escapeHtml(i.vpatImpact)} | <strong>Reference:</strong> <a href="${escapeHtml(ref.url)}" target="_blank">${escapeHtml(ref.name)} ↗</a></p>
          ${i.srScript ? `<p style="margin:6px 0;font-size:12px;background:#0f172a;color:#38bdf8;padding:6px 10px;border-radius:4px;font-family:monospace;">SR: "${escapeHtml(i.srScript)}"</p>` : ""}
          <pre style="background:#1e293b;color:#e2e8f0;padding:8px 10px;border-radius:5px;font-size:12px;overflow-x:auto;">${escapeHtml(i.ariaFix)}</pre>
          ${imgHtml}
        </div>`;
    }).join("");

    return `
      <details id="cat-sec-${gIdx + 1}" open style="background:#e2e8f0;border:1px solid #cbd5e1;border-radius:10px;padding:12px 14px;margin-bottom:18px;">
        <summary style="cursor:pointer;font-size:16px;font-weight:800;color:#0f172a;padding:4px 0;">
          ${escapeHtml(grp.icon)} Category ${gIdx + 1}: ${escapeHtml(grp.title)} — ${grp.items.length} Finding(s)
          <span style="font-size:12px;font-weight:600;color:#475569;margin-left:8px;">(Crit: ${grp.counts.critical} | Ser: ${grp.counts.serious} | Mod: ${grp.counts.moderate} | Min: ${grp.counts.minor} | SR: ${grp.srCount})</span>
        </summary>
        <p style="margin:4px 0 12px;font-size:12.5px;color:#334155;">${escapeHtml(grp.subtitle)}</p>
        ${cards}
      </details>
    `;
  }).join("");

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>A11yLens Categorized Executive Report</title>
  <style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#f1f5f9;color:#0f172a;margin:0;padding:24px;line-height:1.5;}
  .wrap{max-width:1140px;margin:0 auto;} .hdr{background:#0f172a;color:#fff;padding:20px 24px;border-radius:10px;border-bottom:4px solid #38bdf8;margin-bottom:18px;}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:18px;}
  .kpi{background:#fff;border:1px solid #cbd5e1;border-top:4px solid #0284c7;border-radius:8px;padding:12px;}
  .kpi span{font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;} .kpi b{font-size:22px;display:block;margin-top:2px;}
  .box{background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:14px 18px;margin-bottom:18px;}
  table{width:100%;border-collapse:collapse;background:#fff;margin-bottom:18px;font-size:13px;}
  th,td{padding:8px 10px;border:1px solid #cbd5e1;text-align:left;} th{background:#0f172a;color:#fff;} code{background:#f1f5f9;padding:1px 5px;border-radius:3px;word-break:break-all;}
  </style></head><body><div class="wrap">
  <div class="hdr"><h1 style="margin:0;">A11yLens — Categorized Accessibility &amp; VPAT Report</h1>
  <p style="margin:6px 0 0;color:#bae6fd;"><a href="${escapeHtml(lastAudit.url)}" style="color:#7dd3fc;">${escapeHtml(lastAudit.url)}</a> &bull; Route: ${escapeHtml(lastAudit.routePath || "/")} &bull; Grouped By: ${escapeHtml(st.exportGroupMode.toUpperCase())} &bull; ${escapeHtml(lastAudit.timestamp)}</p></div>
  <div class="kpis">
    <div class="kpi" style="border-top-color:#16a34a;"><span>Health Score</span><b>${st.an.healthScore || "--"}/100 (${escapeHtml(st.an.grade || "-")})</b></div>
    <div class="kpi"><span>Total / Categories</span><b>${st.total} / ${st.catMatrixGroups.length}</b></div>
    <div class="kpi" style="border-top-color:#dc2626;"><span>Critical / Serious</span><b>${st.counts.critical} / ${st.counts.serious}</b></div>
    <div class="kpi" style="border-top-color:#d97706;"><span>Moderate / Minor</span><b>${st.counts.moderate} / ${st.counts.minor}</b></div>
    <div class="kpi" style="border-top-color:#7c3aed;"><span>SR-Impact / Shots</span><b>${st.srCount} / ${st.shotCount}</b></div>
    <div class="kpi"><span>POUR (P·O·U·R)</span><b>${pc.Perceivable || 0}·${pc.Operable || 0}·${pc.Understandable || 0}·${pc.Robust || 0}</b></div>
  </div>
  <div class="box"><h2 style="margin-top:0;">1. Highlighted Executive Key Takeaways</h2><ul style="margin:0;padding-left:20px;">${takeawayItems}</ul></div>
  <h2>2. Functional Defect Category Breakdown Matrix</h2>
  <table><thead><tr><th>Functional Category</th><th>Axe Taxonomy</th><th>Recommended Owner</th><th>Crit</th><th>Ser</th><th>Mod</th><th>Min</th><th>SR</th><th>Total (% Share)</th></tr></thead><tbody>${catMatrixRows}</tbody></table>
  <h2>3. WCAG 2.2 VPAT 2.5Rev Conformance &amp; Official Reference Mapping</h2>
  <table><thead><tr><th>WCAG SC</th><th>Criterion</th><th>Count</th><th>Estimated VPAT Disposition</th><th>Official Reference Link</th></tr></thead><tbody>${wcagRows}</tbody></table>
  <div class="box"><h2 style="margin-top:0;">4. Jump to Category (${escapeHtml(st.exportGroupMode.toUpperCase())})</h2>${tocLinks}</div>
  ${categorizedSectionsHtml}
  ${window.A11yExtras ? window.A11yExtras.htmlSection(false) : ""}
  </div></body></html>`;

  const blob = new Blob(["\uFEFF" + html], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "a11ylens_categorized_report_with_screenshots.html";
  a.click();
  URL.revokeObjectURL(url);
});

// === COLLAPSIBLE SIDE PANEL CONTROLS, GROUP/CARD ACCORDIONS & TAB SYNC ===
function updateTargetRouteStrip(text) {
  const el = document.getElementById("targetRoute");
  if (el) el.textContent = `🌐 ${text}`;
}

if (isDrawerMode) {
  const dockBtn = document.getElementById("dockModeBtn");
  if (dockBtn) dockBtn.style.display = "none";
}

document.getElementById("toggleDeckBtn").addEventListener("click", (e) => {
  const deck = document.getElementById("controlDeck");
  const collapsed = deck.classList.toggle("collapsed");
  e.currentTarget.setAttribute("aria-expanded", String(!collapsed));
  e.currentTarget.textContent = collapsed ? "Show controls" : "Hide controls";
});

document.getElementById("toggleGroupsBtn").addEventListener("click", (e) => {
  if (!lastAudit) return;
  const mode = document.getElementById("groupBySel").value;
  if (mode === "flat") return;
  allGroupsCollapsed = !allGroupsCollapsed;
  collapsedGroupKeys.clear();
  if (allGroupsCollapsed) {
    const grps = buildCategorizedGroups(getBaseFilteredIssues(), mode);
    grps.forEach(g => collapsedGroupKeys.add(g.key));
  }
  e.currentTarget.textContent = allGroupsCollapsed ? "⊞ Groups" : "⊟ Groups";
  renderIssues();
});

document.getElementById("toggleCardsBtn").addEventListener("click", (e) => {
  allCardsCollapsed = !allCardsCollapsed;
  if (lastAudit && lastAudit.issues) {
    lastAudit.issues.forEach(it => { delete it._collapsed; });
  }
  e.currentTarget.textContent = allCardsCollapsed ? "⊞ Cards" : "⊟ Cards";
  renderIssues();
});

document.getElementById("dockModeBtn").addEventListener("click", async () => {
  if (lastAudit) cacheAuditSnapshot(lastAudit);
  try {
    await sendToTab({ type: "OPEN_INPAGE_DRAWER" });
    window.close();
  } catch (err) {
    document.getElementById("summaryBar").textContent = "In-page drawer unavailable on internal Chrome pages.";
  }
});

document.getElementById("collapsePanelBtn").addEventListener("click", async () => {
  if (lastAudit) cacheAuditSnapshot(lastAudit);
  if (isDrawerMode) {
    window.parent.postMessage({ source: "a11ylens-panel", type: "TOGGLE_DRAWER_COLLAPSE" }, "*");
    return;
  }
  try {
    await sendToTab({
      type: "SHOW_COLLAPSED_PILL",
      count: lastAudit && Array.isArray(lastAudit.issues) ? lastAudit.issues.length : null
    });
  } catch (e) {}
  window.close();
});

async function syncWithActiveTab() {
  try {
    const tab = await getActiveTab();
    if (!tab || !tab.url) return;
    let routeDisplay = tab.url;
    try {
      const u = new URL(tab.url);
      routeDisplay = `${u.hostname}${u.pathname}`;
    } catch (e) {}
    updateTargetRouteStrip(routeDisplay);

    chrome.storage.local.get(["a11ylens_audit_cache"], (st) => {
      const cached = st.a11ylens_audit_cache;
      if (cached && cached.url === tab.url) {
        lastAudit = cached;
        updateKpiStrip();
        const hasIssues = Array.isArray(cached.issues) && cached.issues.length > 0;
        document.getElementById("exportExcelBtn").disabled = !hasIssues;
        document.getElementById("exportCsvBtn").disabled = !hasIssues;
        document.getElementById("exportHtmlBtn").disabled = !hasIssues;
        renderIssues();
        const catCount = buildCategorizedGroups(cached.issues || [], "category").length;
        document.getElementById("summaryBar").innerHTML = `Restored <strong>${cached.issues.length}</strong> findings across <strong>${catCount}</strong> categories for <code>${escapeHtml(cached.routePath || routeDisplay)}</code>.`;
        notifyExtras(cached);
      }
    });
  } catch (e) {}
}


// === v15.0: LIVE INSPECT SYNC + COPY FOR DOCUMENTATION (SCREENSHOT + PATH + INDICATOR) ===
async function syncInspectModeToTab() {
  const enable = document.getElementById("inspectEnableChk").checked;
  const blockClick = document.getElementById("inspectLockChk").checked;
  const autoSavePng = document.getElementById("inspectAutoPngChk").checked;
  const barEl = document.querySelector(".inspect-bar");
  if (barEl) barEl.classList.toggle("is-off", !enable);
  try {
    await sendToTab({ type: "SET_INSPECT_MODE", enable, blockClick, autoSavePng });
  } catch (e) {}
}

document.getElementById("inspectEnableChk").addEventListener("change", async () => {
  await syncInspectModeToTab();
  const on = document.getElementById("inspectEnableChk").checked;
  document.getElementById("summaryBar").innerHTML = on
    ? `<strong>🎯 Live Inspect Active:</strong> Click any element to inspect &amp; copy documentation with indicator screenshot &amp; path.`
    : `Live Inspect paused — normal webpage clicks active.`;
});

document.getElementById("inspectLockChk").addEventListener("change", syncInspectModeToTab);
document.getElementById("inspectAutoPngChk").addEventListener("change", syncInspectModeToTab);

function buildSidePanelInspectionDocBundle(inspection) {
  const m = inspection.metrics || {};
  const validIssues = inspection.validIssues || [];
  const advisoryIssues = inspection.advisoryIssues || [];
  const isIssue = inspection.status === "ISSUE_FOUND" && validIssues.length > 0;
  const shotPath = inspection.screenshotPath || "Not captured";
  const shotUrl = inspection.screenshotUrl || "";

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
      const ref = getRefInfo(iss.wcag);
      return `
        <div style="border:1px solid #fecaca;border-left:4px solid #dc2626;background:#fffafa;padding:10px 12px;border-radius:5px;margin:8px 0;">
          <div style="font-size:12px;font-weight:bold;color:#991b1b;margin-bottom:4px;">
            Finding ${i + 1}: [${escapeHtml(iss.severity.toUpperCase())}] ${escapeHtml(iss.summary)}
          </div>
          <div style="font-size:12px;margin-bottom:4px;">
            <strong>Category:</strong> ${escapeHtml(iss.category)} (${escapeHtml(iss.pour)}) &nbsp;|&nbsp;
            <strong>WCAG 2.2:</strong> <a href="${escapeHtml(ref.url)}">${escapeHtml(iss.wcag)} ${escapeHtml(ref.name)} (Level ${escapeHtml(iss.level)})</a> &nbsp;|&nbsp;
            <strong>Verdict:</strong> ${escapeHtml(iss.verdict)}
          </div>
          <div style="font-size:12px;margin-bottom:4px;"><strong>Root Cause:</strong> ${escapeHtml(iss.rootCause)}</div>
          <div style="font-size:12px;margin-bottom:4px;"><strong>User Impact:</strong> ${escapeHtml(iss.explanation)}</div>
          <div style="font-size:12px;margin-bottom:3px;"><strong>Recommended Fix (HTML / ARIA / CSS):</strong></div>
          <pre style="background:#1e293b;color:#f8fafc;padding:8px 10px;border-radius:4px;font-size:11.5px;white-space:pre-wrap;margin:0;">${escapeHtml(iss.ariaFix)}</pre>
        </div>
      `;
    }).join("");

    findingsPlain = validIssues.map((iss, i) => {
      const ref = getRefInfo(iss.wcag);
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
      ? `<p style="font-size:12px;color:#92400e;background:#fef3c7;padding:6px 8px;border-radius:4px;"><strong>Advisory Note:</strong> 0 normative WCAG failures (${advisoryIssues.length} optional review item: ${escapeHtml(advisoryIssues[0].summary)}).</p>`
      : "";
    findingsHtml = `
      <div style="border:1px solid #bbf7d0;border-left:4px solid #16a34a;background:#f0fdf4;padding:10px 12px;border-radius:5px;margin:8px 0;font-size:12.5px;color:#14532d;">
        <strong>✓ Verified Compliance Metrics:</strong>
        Role: <code>${escapeHtml(m.role)}</code> &nbsp;|&nbsp;
        Accessible Name: <strong>"${escapeHtml(m.accessibleName)}"</strong> &nbsp;|&nbsp;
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
        <span style="font-size:11.5px;color:#475569;">Screenshot File Path: <code>${escapeHtml(shotPath)}</code></span></p>
        <img src="${shotUrl}" style="max-width:680px;width:100%;border:2px solid ${indicatorBorder};border-radius:6px;display:block;" alt="Annotated accessibility inspection screenshot with indicator" />
      </div>`
    : "";

  const richHtml = `
    <div style="font-family:Calibri,Arial,sans-serif;border:2px solid ${indicatorBorder};border-radius:8px;overflow:hidden;margin-bottom:16px;background:#ffffff;color:#0f172a;">
      <div style="background:${indicatorBg};color:#ffffff;padding:10px 14px;font-size:14px;font-weight:bold;">
        ${escapeHtml(indicatorText)}
      </div>
      <div style="padding:12px 16px;">
        <table style="border-collapse:collapse;width:100%;font-size:12.5px;margin-bottom:10px;">
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;width:185px;"><strong>Status Indicator</strong></td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:${indicatorPillBg};color:${indicatorPillFg};font-weight:bold;">${escapeHtml(indicatorText)}</td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Page URL &amp; Route Path</strong></td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;"><a href="${escapeHtml(m.pageUrl)}">${escapeHtml(m.pageUrl)}</a><br/><code>Route: ${escapeHtml(m.routePath)}</code></td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>UI Region &amp; Position</strong></td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;"><strong>${escapeHtml(m.uiRegion)}</strong> &bull; ${escapeHtml(m.uiLocation)}</td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Element CSS Selector Path</strong></td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;"><code>&lt;${escapeHtml(m.tagName)}&gt;</code> &rarr; <code>${escapeHtml(m.uniqueSelector)}</code></td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>XPath &amp; DOM Path</strong></td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;"><strong>XPath:</strong> <code>${escapeHtml(m.xpath)}</code><br/><strong>DOM:</strong> <code>${escapeHtml(m.domPath)}</code></td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Screenshot File Path</strong></td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;"><code>${escapeHtml(shotPath)}</code></td>
          </tr>
          <tr>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;background:#f8fafc;"><strong>Screen Reader (NVDA/JAWS)</strong></td>
            <td style="padding:5px 8px;border:1px solid #cbd5e1;font-family:Consolas,monospace;">"${escapeHtml(m.srScript)}"</td>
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

function renderLiveInspectionPanel(inspection) {
  const panel = document.getElementById("liveInspectPanel");
  if (!panel || !inspection) return;
  const m = inspection.metrics || {};
  const validIssues = inspection.validIssues || [];
  const advisoryIssues = inspection.advisoryIssues || [];
  const isIssue = inspection.status === "ISSUE_FOUND" && validIssues.length > 0;

  panel.hidden = false;
  panel.className = "live-inspect-panel " + (isIssue ? "status-issue" : "status-pass");

  const shotPathHtml = `
    <div class="shot-path-strip">
      <strong>🖼️ Screenshot Path:</strong> <code>${escapeHtml(inspection.screenshotPath || "Not captured")}</code>
    </div>
  `;
  const shotImgHtml = inspection.screenshotUrl
    ? `<img src="${inspection.screenshotUrl}" alt="Annotated element screenshot with visual indicator" class="shot-preview" />`
    : "";

  const headerButtons = `
    <div style="display:flex;gap:4px;align-items:center;">
      <button type="button" class="btn-xs" id="lipCopyDocBtn" style="background:#0f172a;border:1px solid rgba(255,255,255,0.45);" title="Copy formatted documentation block with embedded indicator screenshot &amp; paths">📋 Copy for Doc</button>
      <button type="button" class="btn-xs" id="lipSavePngBtn" style="background:#15803d;border:1px solid rgba(255,255,255,0.35);" title="Save annotated PNG to Downloads/A11yLens_Shots/">💾 PNG</button>
      <button type="button" class="btn-xs" id="lipCopyPathsBtn" style="background:rgba(15,23,42,0.65);" title="Copy element locator paths + screenshot path">Paths</button>
      <button type="button" class="btn-xs" id="lipCloseBtn" style="background:rgba(255,255,255,0.2);">✕</button>
    </div>
  `;

  if (isIssue) {
    const issueRowsHtml = validIssues.map((iss, i) => `
      <div style="border-top:${i > 0 ? "1px solid #fecaca" : "none"};padding-top:${i > 0 ? "6px" : "0"};margin-top:${i > 0 ? "6px" : "0"};">
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px;">
          <span class="pill sev-${escapeHtml(iss.severity)}">${escapeHtml(iss.severity)}</span>
          <span class="pill pour-pill">${escapeHtml(iss.category)}</span>
          <span class="pill pour-pill">WCAG ${escapeHtml(iss.wcag)} (${escapeHtml(iss.level)})</span>
        </div>
        <div style="font-weight:800;color:#0f172a;margin-bottom:3px;">#${iss.idx + 1} ${escapeHtml(iss.summary)}</div>
        <div class="root-box"><strong>Root Cause:</strong> ${escapeHtml(iss.rootCause)}</div>
        <div class="aria-box">${escapeHtml(iss.ariaFix)}</div>
      </div>
    `).join("");

    panel.innerHTML = `
      <div class="lip-hdr hdr-issue">
        <span>🔴 ISSUE FOUND (${validIssues.length})</span>
        ${headerButtons}
      </div>
      <div class="lip-body">
        <div class="loc-strip">
          <strong>📍 Path:</strong> <code>${escapeHtml(m.routePath)}</code> &bull; <code>${escapeHtml(m.uniqueSelector)}</code><br/>
          <span><strong>XPath:</strong> <code>${escapeHtml(m.xpath)}</code></span>
        </div>
        ${shotPathHtml}
        <div class="sr-script-box">SR: "${escapeHtml(m.srScript)}"</div>
        ${issueRowsHtml}
        ${shotImgHtml}
      </div>
    `;
  } else {
    const advHtml = advisoryIssues.length > 0
      ? `<div style="margin-top:4px;font-size:10px;color:#92400e;background:#fef3c7;padding:3px 6px;border-radius:4px;">ℹ 0 normative WCAG failures (${advisoryIssues.length} advisory review note: ${escapeHtml(advisoryIssues[0].summary)}).</div>`
      : "";

    panel.innerHTML = `
      <div class="lip-hdr hdr-pass">
        <span>🟢 PASSED (WCAG 2.2)</span>
        ${headerButtons}
      </div>
      <div class="lip-body">
        <div class="loc-strip">
          <strong>📍 Path:</strong> <code>${escapeHtml(m.routePath)}</code> &bull; <code>${escapeHtml(m.uniqueSelector)}</code><br/>
          <span><strong>XPath:</strong> <code>${escapeHtml(m.xpath)}</code></span>
        </div>
        ${shotPathHtml}
        <div class="lip-grid">
          <div><strong>Role:</strong> ${escapeHtml(m.role)}</div>
          <div><strong>Contrast:</strong> ${m.contrastRatio}:1 (≥${m.contrastMinReq}:1)</div>
          <div><strong>Size:</strong> ${m.width}×${m.height}px</div>
          <div><strong>Tab Focus:</strong> ${m.focusable ? "Focusable" : "Static"}</div>
          <div style="grid-column:1/-1;"><strong>Accessible Name:</strong> ${escapeHtml(m.accessibleName)}</div>
        </div>
        <div class="sr-script-box">SR: "${escapeHtml(m.srScript)}"</div>
        ${advHtml}
        ${shotImgHtml}
      </div>
    `;
  }

  const copyDocBtn = panel.querySelector("#lipCopyDocBtn");
  if (copyDocBtn) {
    copyDocBtn.addEventListener("click", async () => {
      const bundle = buildSidePanelInspectionDocBundle(inspection);
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([bundle.richHtml], { type: "text/html" }),
            "text/plain": new Blob([bundle.plainText], { type: "text/plain" })
          })
        ]);
      } catch (err) {
        await navigator.clipboard.writeText(bundle.plainText).catch(() => {});
      }
      if (document.getElementById("inspectAutoPngChk").checked && inspection.screenshotUrl) {
        downloadAnnotatedPng(inspection.screenshotUrl, inspection.screenshotSubPath);
      }
      copyDocBtn.textContent = "✓ Copied!";
      setTimeout(() => (copyDocBtn.textContent = "📋 Copy for Doc"), 1500);
      document.getElementById("summaryBar").innerHTML = `Copied <strong>${isIssue ? "Issue" : "Passed"} Documentation Card</strong> (with indicator screenshot &amp; paths) for Google Docs / Word!`;
    });
  }

  const savePngBtn = panel.querySelector("#lipSavePngBtn");
  if (savePngBtn) {
    savePngBtn.addEventListener("click", () => {
      downloadAnnotatedPng(inspection.screenshotUrl, inspection.screenshotSubPath, (res) => {
        savePngBtn.textContent = res && res.ok ? "✓ Saved!" : "⚠ Retry";
        setTimeout(() => (savePngBtn.textContent = "💾 PNG"), 1500);
        if (res && res.ok) {
          document.getElementById("summaryBar").innerHTML = `Saved annotated screenshot to <code>${escapeHtml(inspection.screenshotPath)}</code>`;
        }
      });
    });
  }

  const copyPathsBtn = panel.querySelector("#lipCopyPathsBtn");
  if (copyPathsBtn) {
    copyPathsBtn.addEventListener("click", () => {
      const txt = [
        `Status Indicator: ${isIssue ? "ISSUE FOUND" : "PASSED"}`,
        `Page URL: ${m.pageUrl}`,
        `Route Path: ${m.routePath}`,
        `UI Region & Position: ${m.uiRegion} | ${m.uiLocation}`,
        `CSS Selector Path: ${m.uniqueSelector}`,
        `XPath: ${m.xpath}`,
        `DOM Path: ${m.domPath}`,
        `Screenshot Path: ${inspection.screenshotPath || ""}`
      ].join("\n");
      navigator.clipboard.writeText(txt).catch(() => {});
      copyPathsBtn.textContent = "✓ Copied!";
      setTimeout(() => (copyPathsBtn.textContent = "Paths"), 1300);
    });
  }

  const closeBtn = panel.querySelector("#lipCloseBtn");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      panel.hidden = true;
    });
  }
}

function handleIncomingElementInspection(auditData, inspection) {
  if (auditData) {
    lastAudit = auditData;
    cacheAuditSnapshot(auditData);
    notifyExtras(auditData);
    updateTargetRouteStrip(auditData.routePath || auditData.url);
    updateKpiStrip();
    const hasIssues = Array.isArray(auditData.issues) && auditData.issues.length > 0;
    document.getElementById("exportExcelBtn").disabled = !hasIssues;
    document.getElementById("exportCsvBtn").disabled = !hasIssues;
    document.getElementById("exportHtmlBtn").disabled = !hasIssues;
  }

  switchTab("issues");

  const matchedSet = new Set(inspection.matchedIdxs || []);
  if (matchedSet.size > 0 && lastAudit && Array.isArray(lastAudit.issues)) {
    activeCategoryChip = "ALL";
    document.getElementById("sevFilter").value = "ALL";
    document.getElementById("searchInput").value = "";

    const mode = document.getElementById("groupBySel").value;
    lastAudit.issues.forEach(it => {
      if (matchedSet.has(it.idx)) {
        it._collapsed = false;
        if (inspection.screenshotUrl) {
          it.screenshotUrl = inspection.screenshotUrl;
          it.screenshotPath = inspection.screenshotPath;
          it.screenshotSubPath = inspection.screenshotSubPath;
        }
        if (mode !== "flat") {
          const gInfo = getGroupInfoForIssue(it, mode);
          collapsedGroupKeys.delete(gInfo.key);
        }
      }
    });
  }

  renderIssues();
  renderLiveInspectionPanel(inspection);

  if (matchedSet.size > 0) {
    document.querySelectorAll(".card.inspected-focus").forEach(el => el.classList.remove("inspected-focus"));
    const targetCards = [...document.querySelectorAll(`#issueList .card[data-issue-idx]`)].filter(el =>
      matchedSet.has(Number(el.dataset.issueIdx))
    );
    targetCards.forEach(el => el.classList.add("inspected-focus"));
    if (targetCards[0]) {
      targetCards[0].scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    document.getElementById("summaryBar").innerHTML = `<strong>🔴 Valid Issue Expanded:</strong> Clicked <code>${escapeHtml(inspection.metrics.uniqueSelector)}</code> — click <strong>📋 Copy for Doc</strong> to paste with screenshot, path &amp; indicator.`;
  } else {
    document.querySelectorAll(".card.inspected-focus").forEach(el => el.classList.remove("inspected-focus"));
    document.getElementById("summaryBar").innerHTML = `<strong>🟢 PASSED:</strong> Clicked <code>${escapeHtml(inspection.metrics.uniqueSelector)}</code> — click <strong>📋 Copy for Doc</strong> to paste pass proof, screenshot &amp; path.`;
  }
}

if (chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (msg && msg.type === "ELEMENT_INSPECTED") {
      getActiveTab().then(activeTab => {
        if (!sender || !sender.tab || !activeTab || sender.tab.id === activeTab.id) {
          handleIncomingElementInspection(msg.audit, msg.inspection);
        }
      });
    }
  });
}

window.addEventListener("message", (ev) => {
  if (ev.data && ev.data.source === "a11ylens-content" && ev.data.type === "ELEMENT_INSPECTED") {
    handleIncomingElementInspection(ev.data.audit, ev.data.inspection);
  }
});

if (!isDrawerMode && chrome.tabs) {
  chrome.tabs.onActivated.addListener(() => {
    syncWithActiveTab().then(() => syncInspectModeToTab());
  });
  chrome.tabs.onUpdated.addListener((tabId, info) => {
    if (info.status === "complete") {
      syncWithActiveTab().then(() => syncInspectModeToTab());
    }
  });
}

renderAssessment();
loadAndRenderSrLog();
syncWithActiveTab().then(() => syncInspectModeToTab());
