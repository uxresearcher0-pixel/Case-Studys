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

## Proposed case-study narrative (for later approval)
1. **Context:** what A11yLens is, who uses it (accessibility testers, designers and engineers), and the owner's role.
2. **Problem:** the measured issues in v15. These are small text, contrast failures, inaccessible tabs and collapse controls, a dense control area and no dark mode.
3. **Constraint:** no lost functionality. Every ID, label hook and behaviour is kept.
4. **Process:** the colour iterations, each driven by owner feedback (navy, then neutral, then dusty blue, then flatter), with the four-option comparison.
5. **Solution:** before-and-after screens for the panel, drawer, inspect card and overlays, in light and dark.
6. **Validation:**
   - What was actually tested: the functional regression against v15, axe-core in every tab and both themes, and text-size and target-size measurements.
   - What wasn't tested: users and assistive technology.
7. **Next steps:** testing with NVDA and VoiceOver, user feedback, and possibly restyling the exported documents.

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
