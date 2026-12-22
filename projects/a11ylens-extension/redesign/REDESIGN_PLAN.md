# Redesign

Status: **approved by the owner and built**. It is not yet released by the owner. Label comparisons "Proposed / Conceptual redesign" until it ships.

## Target
The A11yLens v15 interface:
- The Chrome side panel.
- The in-page drawer and edge tab.
- The on-page inspect card.
- The page overlays (tab order, headings, roles).
- The live screen reader bar.

## Verified barriers in v15
See `evidence/evidence-register.md` for method and numbers.
- **Contrast:** colour-contrast failures in all six panel tabs, plus a missing landmark.
- **Text size:** about 1,300 text elements under 12 px.
- **Target size:** 16 controls under 24 px.
- **Keyboard:**
  - The tabs had no arrow keys or panel relationships.
  - The collapse controls couldn't be reached by keyboard.
  - There was no visible focus.
- **Layout:** no dark theme, and the controls took about 45% of the panel before results appeared.

## Goals
- Keep every feature, ID and behaviour, proven by the same regression test before and after.
- Text at least 12 px, targets at least 24 px, text contrast at least 4.5:1, visible focus, and operable tabs and disclosures.
- A calm, minimal look in soft neutrals with no black. One quiet accent, with light and dark themes.
- Even, whole-number spacing and sizes.

## Exclusions
- Audit rules, scoring, the export builders, the canvas annotation and `background.js` are not changed.
- The "Copy for Doc" export and the annotated PNG keep the v15 styling for now.
- No new features.

## What was done
1. **Side panel structure:**
   - The header holds the brand, the controls and the target page.
   - Two labelled sections: "Audit this page" (one main button and six tools) and "Click to inspect" (switches).
   - The scores sit in a compact row.
   - The tabs use full tab semantics, and export is grouped.
2. **Keyboard and ARIA layer (`sidepanel-a11y.js`):**
   - Arrow, Home and End keys move between tabs, with a roving tabindex and panels hidden in sync.
   - The chevrons are keyboard-operable buttons with `aria-expanded`.
   - `aria-pressed` on toggle buttons and chips; focus returns after a re-render.
3. **Visual system:**
   - Soft cool greys (`#fbfbfc` background, `#33373d` text) and a dusty-blue accent (`#6f8aa0`, with `#34495a` for text).
   - Soft natural severity tints and no shadows. Colour appears only in small pills and state markers.
   - A matching dark theme (`#25282c`).
   - Fonts: Atkinson Hyperlegible Next and JetBrains Mono (OFL).
4. **In-page UI:** the same tokens are used inside the shadow DOM for the drawer, edge tab and inspect card. The overlays and SR bar are restyled, with 12 px text and buttons at least 28 px.
5. **Icon:** recoloured from navy to dusty blue.

## Iterations (owner feedback)
| Round | Result |
|---|---|
| 1 | Navy + sky |
| 2 | Navy blue instead of near-black |
| 3 | Warm neutrals with a sage accent |
| 4 | Four rendered accent options; dusty blue chosen, with cooler greys, a soft main button and a recoloured icon |
| 5 | Softer severity tints, colour borders removed, paler accent, flat surfaces |

The four options are in `colour-options.png`.

## Validation
- **Regression:** identical results to v15 apart from the relabelled text.
- **Feature test:** 0 errors.
- **axe-core:** 0 violations in every tab, in light and dark.
- **Sizes:** no text under 12 px and no buttons under 24 px in the panel or the in-page UI.

Not yet done: assistive-technology and user testing.
