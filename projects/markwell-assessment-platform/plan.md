# Plan

## Design work (done)
1. Product brief + screen inventory (`product/PRODUCT_BRIEF.md`).
2. Visual identity, tokens and components in Figma (W0).
3. Candidate web and mobile flows; examiner web flows; sign-in; coding hiring test.
4. Accessibility: contrast audit of coding screens with axe-core, fixes, accessibility widget and side drawer on 123 screens, examiner locks (E59).

## Case-study package (approved by the owner, 2026-12-21)
Request: "create a advance ux and product case studies along with the consideration of accessibility need (html, css, js) zip file."
Owner answers: approve plan; Markwell only; credit the owner as designer with no mention of AI assistance.

- `showcase/index.html`, `css/style.css`, `js/main.js`: static, offline, no external runtime dependencies, relative paths, CSS scoped under `.mw`.
- Sections: overview and role, problem and hypotheses, users and roles, scope (plans, question types, proctoring), flows, key decisions with approval status, accessibility by design, contrast audit, design system, screen gallery (21 Figma exports), what was and wasn't checked, limits and next steps.
- Interactive parts: reading settings (text size 100–200%, high contrast, wider spacing, reduce motion; saved in localStorage with try/catch), ARIA tabs, native `<dialog>` lightbox with focus return, TOC section highlighting. Works without JS (all screen groups shown).
- Build: `npm run build` → `dist/markwell-assessment-platform.zip`.

## Portfolio-style restyle (requested by the owner, 2026-12-21)
Request: "as like my project works style, - https://www.shahriarshanto.online/work just change the colour, - you can follow my this case study style https://www.shahriarshanto.online/case-studies/a11ypilot"

- Rebuilt `showcase/` on the structure and patterns of the owner's a11ypilot case study (read-only reference; the live portfolio was not changed): deep topbar, grid hero with device mockups, cycle nav, "project in 90 seconds", evidence-label legend, numbered decisions, ledger, finding/fix pairs, check rows, deep footer.
- Colour changed to the Markwell indigo palette (light and dark theme; dark theme saved in localStorage).
- Same fonts as the portfolio, bundled locally (Bricolage Grotesque, Atkinson Hyperlegible Next, JetBrains Mono; SIL OFL 1.1, licences in `showcase/assets/fonts/`).
- Credit by name, as on the portfolio ("Shahriar Shanto, UX Engineer"); still no mention of AI assistance. Only external references are two links back to the portfolio's Work page.
- Reading settings kept: text size, wider spacing, reduce motion.
- Dedicated "Mobile" section added after Screens (owner request): the five-step candidate phone flow, always visible.

## Not in scope
Publishing to the live portfolio or any deployment (needs separate approval).
