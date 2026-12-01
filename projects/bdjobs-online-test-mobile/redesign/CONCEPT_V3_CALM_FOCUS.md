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

## Update 2026-12-01: rebuilt on the official kit frame structure
The owner asked to "follow this frame structure" (Figma frame 34:3464). That frame holds an **iOS 26 UI kit** example (`Examples/Picker`, iPhone 16 Pro 402×874), a **Material 3 Design Kit** example (`Examples/Reviews-Mobile`) and empty iPhone 18 Pro Max / Android Compact frames. The kit libraries are not enabled in the file, so their components were reused from those pasted instances.

| Section | Node | Structure |
|---|---|---|
| 31 · Calm Focus · iOS | 42:1798 | 7 screens at 402×874, mirroring `Examples/Picker`: `Contents` = kit **Navigation Bar** (Default / Large; or kit **Status Bar** on result screens) + `Content Area`. Answers in inset-grouped kit **Row**s with the kit trailing **checkmark**. Bottom toolbar uses the kit **`_Materials` (Regular)** Liquid Glass layer. Kit **Segmented Control** in the all-questions sheet. Kit **Home Indicator** and **iPhone 16 Pro bezel**. |
| 32 · Calm Focus · Android | 43:2094 | 7 screens at Android Compact 412×917, mirroring `Examples/Reviews-Mobile`: kit **status bar** → Header → Section header → **List items** (`state-layer` + kit **Divider**) → **Single large button** block (kit **tonal icon button** with `arrow_back` + kit **Button** with a primary-fill override) → kit **gesture bar**. Kit **App bar (Small)** on Review. Kit **Connected button group** in the sheet. |

Fixes made during the build:
- The variant picker had matched "Default Modal Stack". Swapped to the exact `Style=Default` / `Style=Large`.
- The save-status line pushed the timer off-screen. It now wraps.
- The glass material layer has been sized to its capsule.
- Primary button fills were made consistent: full-width pill on the instance root.
- A truncated connected-group label was shortened to "To answer".

Unchanged from before:
- The owner's empty kit frames (iPhone 18 Pro Max - 1, Android Compact - 1/2) were left untouched.
- iOS uses iPhone 16 Pro because that is the bezel the kit provides.
- Brand colour is still the Source 2-derived indigo #4757F0, pending the owner's colour choice.
- Dark mode and the remaining 6 screens are not built yet.
- Nothing has been tested with users or assistive technology.
