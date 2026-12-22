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
| Summary | A Chrome extension I designed and built for accessibility analysts: a 37-rule WCAG 2.2 audit, click-to-inspect cards, screen reader preview, annotated screenshots and VPAT-ready reports in one side panel. The case study runs from ideation to development, an accessible interface rebuild, and an audit of a live university site. The rebuild is regression- and axe-tested; not yet released. |
| Stat 1 | **37** · Audit rules for WCAG 2.2 AA and ARIA |
| Stat 2 | **7** · Ways to group findings for triage |
| Stat 3 | **139** · Findings on a live site (pu.edu.bd) |
| Read time | 15 min read (about 3,450 words) |
| Thumbnail | `/case-studies/a11ylens/assets/thumbnail.webp` |
| Thumbnail alt | A11yLens cover: the title "From finding a barrier to documenting it, in one panel" beside the A11yLens side panel showing 139 findings and an inspect card open on the Presidency University home page, with labels for 37 audit rules and WCAG 2.2 AA checks. |

## 3. Checks run on the package (2026-12-22)
The package was served locally at `/case-studies/a11ylens/` and checked in headless Chromium at 1440 px:
- No failed requests.
- All three fonts loaded.
- No broken images.
- axe-core: 0 violations.

The source page passed axe at 1440, 390 and 320 px in light and dark, and the keyboard checks also passed (see `evidence/evidence-register.md`).

## Fact notes for the owner
- The "From practice" user needs and the "before A11yLens" workflow are written from the product's features, not from a study. Confirm them before publishing.
- "139 findings" is the desktop run. A second run found 135, because the hero slider rotates; the page explains this.
- Nothing on the page claims WCAG conformance for pu.edu.bd or for A11yLens.
