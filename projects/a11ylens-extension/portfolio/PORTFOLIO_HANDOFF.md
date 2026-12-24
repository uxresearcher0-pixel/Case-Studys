# A11yLens: portfolio handoff

This file prepares the A11yLens case study for shahriarshanto.online, following the same pattern as the live Markwell page. Nothing has been published: the owner uploads and links it.

## 1. Upload the files
Unzip `dist/a11ylens-portfolio-upload.zip` at the root of the site's public folder. It contains `case-studies/a11ylens/`, so the page is served at:

`https://shahriarshanto.online/case-studies/a11ylens`

**What's different from `showcase/`, matching the live Markwell page:**
- Every asset, CSS and JS path is root-absolute (`/case-studies/a11ylens/...`).
- It adds a favicon link (`/favicon.ico`) and Open Graph and Twitter tags.
- The brand link and the closing button point to `/work?view=case-studies`.
- It includes `assets/thumbnail.webp`, 1600×1200 and the same style as the Markwell cover.

To use a different slug, replace `/case-studies/a11ylens/` in `index.html`.

## 2. Add the card on /work?view=case-studies

| Field | Value |
|---|---|
| Link | `/case-studies/a11ylens` |
| Badge | Independent |
| Tags | Product Design · Accessibility · UX Engineering |
| Title | A11yLens: From Finding a Barrier to Documenting It |
| Summary | A Chrome extension I designed and built for accessibility analysts: a 74-rule WCAG 2.2 audit, click-to-inspect cards, screen reader preview checked against Chrome and NVDA, annotated screenshots, privacy by default, retesting, VPAT-ready reports and an MCP server for AI coding agents. The case study runs from ideation to development, an accessible interface rebuild, an audit of a live university site and the v15.1 to v15.3 releases. The rebuild and v15.1 to v15.3 are regression- and axe-tested; not yet released. |
| Stat 1 | **41** · Audit rules for WCAG 2.2 AA and ARIA |
| Stat 2 | **7** · Ways to group findings for triage |
| Stat 3 | **139** · Findings on a live site (pu.edu.bd) |
| Read time | 17 min read (about 4,000 words) |
| Thumbnail | `/case-studies/a11ylens/assets/thumbnail.webp` |
| Thumbnail alt | A11yLens cover: the title "From finding a barrier to documenting it, in one panel" beside the A11yLens side panel showing 139 findings and an inspect card open on the Presidency University home page, with labels for 41 audit rules and WCAG 2.2 AA checks. |

## 3. Checks run on the package (2026-12-22)
The package was served locally at `/case-studies/a11ylens/` and checked in headless Chromium at 1440 px:
- No failed requests.
- All three fonts loaded.
- No broken images.
- axe-core: 0 violations.

The source page passed axe at 1440, 390 and 320 px in light and dark, and the keyboard checks also passed (see `evidence/evidence-register.md`).

## 4. v15.1 update (2026-12-23)
The page gained an "Iterate · v15.1" section with three new live captures from pu.edu.bd: non-text contrast findings, a retest, and guided tests. The facts, nav, development and evidence sections were updated to match, and the thumbnail now reads 41 rules. The rebuilt package was served at `/case-studies/a11ylens/` in headless Chromium at 1440 px: no failed requests, all three fonts loaded, all images rendered, and axe-core reported 0 violations. Not published.

## Fact notes for the owner
- The "From practice" user needs and the "before A11yLens" workflow are written from the product's features, not from a study. Confirm them before publishing.
- "139 findings" is the desktop run. A second run found 135, because the hero slider rotates; the page explains this.
- The v15.1 section says A11yLens was compared with "a colleague's accessibility extension", without naming the colleague or the tool. You confirmed on 2026-12-23 that this stays.
- The retest example uses a trial fix made only in the browser (darker field borders), not a change to the live site. The page says so.
- Nothing on the page claims WCAG conformance for pu.edu.bd or for A11yLens.

## 5. v15.2 update (2026-12-24)
The page gained an "Iterate · v15.2" section (features 10–14) with live captures from pu.edu.bd, in light and dark, with redaction on:
- the new 1.4.13 hover checks;
- the axe-core cross-check (57 shared, 100 A11yLens only, 8 axe-core only);
- a two-page journey report (15 issues repeated, 9 in the main menu);
- the contrast checker (3.79:1);
- focus path recording (24 steps, 0 flagged).

It also lists what was not built. The facts, nav, evidence and next steps were updated, and the thumbnail now reads 53 audit rules. The open graph description mentions v15.2.

The rebuilt package was served at `/case-studies/a11ylens/` in headless Chromium at 1440 px: no failed requests, all three fonts loaded, all images rendered, and axe-core reported 0 violations. Not published.

## 6. v15.3 update (2026-12-24)
The page gained an "Iterate · v15.3" section (features 15–18) with live captures from pu.edu.bd in light and dark, at the default redaction level:
- Privacy on by default: Standard redaction, a level per site, automatic scanning for one site, and Delete saved data.
- Screen reader verification: the accessibility tree check (290 of 300 elements agree with Chrome; 6 missing names confirmed, 0 contradicted) and the NVDA bridge, labelled as not tested in real NVDA.
- New checks: 5 carousels seen moving with no pause control (2.2.2); 0 axe-core-only findings, down from 8.
- Passive scanning, Markdown tickets, the MCP server and the live agent bridge.

The facts, hero, nav, evidence table and register, lessons and next steps were updated. The thumbnail now reads 74 audit rules, and the Open Graph description mentions v15.1 to v15.3. Not published.

