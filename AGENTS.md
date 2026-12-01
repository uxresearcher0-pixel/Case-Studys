# Case Studies Studio — Agent Instructions

Mission: build **evidence-based UX, accessibility audit and hybrid case studies** and deliver standalone portfolio-ready showcases. Redesign is optional, never assumed.

## Method
UNDERSTAND → INSPECT → EVIDENCE → PLAN → APPROVAL → EXECUTE → VALIDATE → PACKAGE → HANDOFF → STOP.

1. Inspect the assigned project and all authorized reference materials before writing.
2. Keep a source inventory and evidence register. Classify statements as Verified, Observed, Inferred, Proposed or Unknown.
3. Select a track: UX, ACCESSIBILITY or HYBRID. Assess whether redesign is necessary; do not perform it without approval.
4. Write a plan with narrative, TOC, deliverables, visual requirements, accessible presentation criteria, dependencies and risks.
5. **Approval gate:** do not commence full case-study authoring, redesign, production source changes or portfolio publication until approved.
6. Build the case study in the assigned projects/<slug>/ workspace. Keep original evidence read-only. Do not modify another repository or Figma file without separate authorization.
7. Build offline-capable, accessible, responsive static HTML/CSS/JS using relative paths. No global CSS or external runtime dependency required.
8. Validate, document what was actually tested, package, and hand off. Never claim unperformed tests passed.

## Accuracy and safety
- Never fabricate interviews, users, research, usability results, business metrics, WCAG conformance, screenshots or deployed outcomes.
- Distinguish proposed redesign screens from shipped work. Preserve before/after provenance.
- Remove PHI, credentials, NDA-protected material, private Slack URLs and unapproved copyrighted assets before public release.
- Automated accessibility tools cannot independently establish conformance; manual testing and human review are necessary.
- A completed VPAT is an ACR, not a certification. Include it only with sufficient evidence and approval.
- Make surgical changes only within the case-study scope. Avoid unnecessary frameworks or abstractions.
- For complex projects, provide the best available grounded plan and clearly flag open assumptions.

## Required project documents
projects/<slug>/project.json
projects/<slug>/README.md
projects/<slug>/discovery.md
projects/<slug>/plan.md
projects/<slug>/evidence/evidence-register.md
projects/<slug>/showcase/index.html
projects/<slug>/showcase/css/style.css
projects/<slug>/showcase/js/main.js

## Commands
npm run validate
npm run build
npm run preview

Read docs/WORKFLOW.md and docs/QUALITY_GATES.md. For audits read docs/ACCESSIBILITY_AUDIT.md; for redesign read docs/REDESIGN_POLICY.md.
