# Concept v3 — "Calm Focus" (PROPOSED / CONCEPTUAL, awaiting owner choice)

**Date:** 2026-12-01. **Figma:** New UI (Here) page, section "30 · Calm Focus" (node 39:1635), 7 screens at 360×800 plus a copy of the v2 final-minute screen for comparison.

## Why
The owner's feedback on v2: "The UI seems too clumsy; it increases the cognitive load; too much information. You can also follow page Source 2. It's not mandatory to follow the previous UI; come up with new creative, trendy UI ideation."

## Principle
**One question · one decision · one button.** Persistent chrome is cut to what a candidate needs in the moment:
- **Kept:** "N / 20" counter (also the entry point to all questions), timer pill, segmented progress (filled = saved), one quiet save-status line, the question, its answers, a round back button and one primary button.
- **Removed from the question screen:** job title, mode tag, saved-count text, question-bubble row, banners, the status chip on the card, the second labelled button and the bottom app bar.
- **Final minute (C2):** no banner. Only the timer turns red, the status line says "Saving… · saved answers submit at 0:00", and the button becomes "Review & submit".

## Visual source
Layout and palette follow the owner's Figma **Source 2 "Class Test"** screens (11:5117–11:5554): navy #232C6A, mist #F0F6F8, indigo, Montserrat, single pill button. The Source 2 indigo #5468FF has 4.37:1 contrast with white, which fails 4.5:1, so primary is deepened to **#4757F0 (5.40:1)**. The success illustration is the original Figma-AI artwork from v2.

## Screens
C1 question saved · C2 final minute saving · C3 all questions (sheet from the counter) · C4 review & submit · C5 submitted · C6 not confirmed yet · C7 time's up.

## Notes
- The interaction logic is unchanged from v1/v2: Saved only after acknowledgement, a receipt only after the server confirms, an uncertain-receipt state, and pending-save honesty at expiry. Policy assumptions A1–A7 are still unconfirmed.
- An automatic "visible text layers" count was tried as a before/after metric. It was **discarded** because it was unreliable: it counted split labels and component internals inconsistently. No load reduction is claimed until it's tested with users.
- Not yet done: forward-only variant, written/image questions, iOS version, dark mode. All of these wait on the owner's approval of the direction.
