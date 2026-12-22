# Case Study Plan

Status:
- **Redesign:** approved and built.
- **Portfolio case study:** built in `showcase/` at the owner's request ("Build case study", following the style of their portfolio case studies). Not approved for publication.

## Approvals (owner, in this session)
- **Plan:** "Approve plan": restyle the side panel, in-page drawer and on-page cards, keeping every ID, button and behaviour, and prove it by re-running the functional test.
- **Colour direction, in order:**
  1. "Refined navy + sky".
  2. "Can we avoid black?": changed to navy blue.
  3. "Use minimal soft neutral and natural colours": changed to warm neutrals with a sage accent.
  4. From four options, "Dusty blue". Plus a lighter main button, a neutral logo and a cooler background.
  5. "Adjust more": softer severity colours, fewer coloured borders, a paler accent and flatter surfaces. The dark theme stays.
- **Scope extension:** "Apply to drawer" (drawer, edge tab, inspect card, overlays and screen reader bar).

## Track
HYBRID: a UX redesign of a working accessibility tool, plus an accessibility audit of its own interface.

## Case-study narrative (as built, 2026-12-22)
The owner asked for a product presentation, from ideation to development, centred on accessibility analysts' needs. The rebuild is one chapter of it.

1. **Brief.**
2. **Ideate:** the six-step manual workflow for one finding, and the "How might we" question.
3. **Define:**
   - Users: the accessibility analyst is primary; developers and designers are secondary.
   - A table mapping each analyst need to a feature.
   - Four product principles.
4. **Build:**
   - Six features, each set out as need, what it does, and what it gives the analyst.
   - Development: the MV3 architecture and the v13–v15 history.
5. **Rebuild:** why (the self-audit), the regression constraint, colour rounds, decisions, and screens.
6. **Use:** the pu.edu.bd live run.
7. **Evidence, lessons and next steps.**

**Sources for the facts:**
- The v15 source: rule ids, grouping modes, NVDA/JAWS options, manual checklist, `Alt+Shift+L`, and background `captureVisibleTab`.
- The v14 release notes: click-to-inspect, Lock click, and v13's categorised output.

**Needs the owner's review:** the users, needs and the "before A11yLens" workflow are labelled "From practice". They are written from the product's features and the owner's role, not from a study. The owner should confirm or correct them.

## Deliverables
- The redesigned extension, plus the zip in `dist/`.
- The evidence register and the archived tests.
- Later, after approval: the showcase in `showcase/`, in the portfolio case-study style.

## Accessible presentation criteria (showcase)
- Text at least 12 px; targets at least 24 px; contrast of at least 4.5:1 for text.
- Visible focus, alt text for every screenshot, and layouts that still work at 200% text size.
- Comparisons labelled "Proposed / Conceptual redesign" until the redesigned version is released.

## Risks
- Results come from headless Chromium and one demo page.
- Dark-mode coverage of the inline colours in `sidepanel.js` depends on attribute matching. New inline colours added later could slip through.
