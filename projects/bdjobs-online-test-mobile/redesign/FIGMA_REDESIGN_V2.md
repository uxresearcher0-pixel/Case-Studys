# Redesign v2 — Android (Material 3) + iOS (Liquid Glass) · Ofspace-green theme (PROPOSED / CONCEPTUAL)

**Status:** Built in Figma on the **New UI (Here)** page (6:145) on 2026-12-01. It supersedes the v1 visual style (see `FIGMA_REDESIGN_V1.md` for the interaction rationale, which still applies). Not shipped. Not tested with users, TalkBack, VoiceOver or axe.

## How the style was chosen (owner decisions, 2026-12-01)
1. The owner rejected the v1 style ("must be trendy, creative").
2. Three explorations were offered (A Aurora, B Neo-brutalist, C Focus dark). The owner first chose A in light with C as its dark mode, then put that on hold.
3. The owner shared Dribbble references (Ofspace education app, Porikkha mock exam, a tablet exam screen and others) as images on Figma "Page 5". A "D · Fresh" sample was built from their common patterns.
4. **Final direction (owner):** "Forget Aurora. Use Material 3 and iOS 27 UI concepts, following the theme of the Ofspace reference (Figma node 31:1097)." Two full platform sets, with light and dark modes.

The reference shots are other studios' published work. They were used for **patterns and palette only**: no layouts, illustrations or assets were copied. The success illustration is original, generated with Figma AI (the owner chose this, and it used their AI credits).

## iOS 27 note
Apple had not published iOS 27 design guidance at build time, as far as this session could verify. The iOS set follows the **iOS 26 Liquid Glass** conventions: translucent, blurred navigation and floating toolbar; capsule buttons; inset-grouped lists; a centred glass alert; an inset sheet with a grabber; a Dynamic Island frame. Revisit it when iOS 27 guidance is public.

## Figma layout (page 6:145)
| Section | Node | Contents |
|---|---|---|
| 20 · Design system | 35:444 | Variable collection "Exam · M3 Theme (Ofspace green)" with **Light/Dark** modes (M3 colour roles plus a custom warning role, accent tints, glass, scrim, keyboard; M3 shape scale). Components: Shared/StatusChip (6 states), Shared/QuestionBubble (Saved/Not answered/Current/Saving), Shared/TimerChip (Normal/Warning/Critical), Android/M3 Button (Filled/Tonal/Outlined/Text), Android/M3 AnswerOption (radio list item), iOS/Button (Prominent/Glass/Plain/Destructive), iOS/AnswerOption (checkmark row) |
| 21 · Android · Material 3 · Light | 36:410 | 13 screens, 360×800 |
| 22 · iOS · Liquid Glass · Light | 37:649 | 13 screens, 393×852 |
| 23 · Android · Dark | 37:1588 | Copy of section 21 with the Dark variable mode |
| 24 · iOS · Dark | 37:2475 | Copy of section 22 with the Dark variable mode |
| ARCHIVE · … (x = −9000) | 12:29 … 29:379 | v1 sections, visual explorations A/B/C, Aurora system and screens, D·Fresh sample. Kept for history, not deleted |

## Screens (same content and logic on both platforms)
R1 answer saved · R2 final minute, still saving · R3 offline/couldn't save · R4 written answer with keyboard · R5 image question · F1 forward-only question · F2 skip confirmation · N1 all-questions sheet · S1 review before submitting · S2 submitting · S3 submission received · S4 couldn't confirm receipt · S5 time's up with an edit still saving.

## Platform idioms applied
| Element | Android (M3) | iOS (Liquid Glass) |
|---|---|---|
| Type | DM Sans headings (brand, Ofspace-like), Roboto body | SF Pro |
| Top bar | Small top app bar with title left and timer chip | Glass nav bar: circular glass "Rules & help", centred title, timer chip |
| Answer | List item with leading radio; selected = primary-container + 2dp border | Inset-grouped row; selected = tint + border + trailing checkmark |
| Actions | Bottom app bar, Tonal + Filled buttons, gesture bar | Floating glass capsule toolbar, Glass + Prominent buttons, home indicator |
| Confirmation | M3 basic dialog (28 radius), stacked actions | Centred glass alert, stacked capsule buttons, destructive style for "Skip" |
| All questions | Modal bottom sheet with drag handle | Inset sheet with grabber |
| Progress | Circular indicator (indeterminate) | Activity indicator |

## Contrast (computed with the WCAG formula; not tool-audited)
- Light: on-primary/primary **5.30:1**. Container pairs 8.3–10.3:1. on-surface-variant on surfaces ≥ **7.59:1**. Primary text on surface-container **4.59:1** (lowest pair). Outline vs surfaces ≥ **3.88:1**.
- Dark: all text pairs ≥ **6.32:1**. Outline ≥ **5.19:1**.
- Reference-style bright green (#5AB46C-ish) with white text would be about 1.9–3.4:1, so the deeper primary #1E7B3F is used for filled controls.

## Defects found and fixed during build
- The scrim rendered opaque. Fixed by moving opacity to the node.
- The M3 dialog actions overflowed. Fixed by stacking them and letting the row hug its height.
- The bubble strip overflowed at 360 px. Fixed with 4 bubbles plus "All 20".
- Dark-section labels had low contrast. Fixed.

## Still not done
- Prototype links (Figma interactions).
- 200% text and Bangla-language variants.
- Journey screens outside the final-minute flow: schedule, readiness/camera, waiting room, interruption/unauthorized attempt, feedback.
- Dark-mode illustration variant: the light illustration is reused.
- Policy assumptions A1–A7 are still unconfirmed by Bdjobs.

## Validation status
| Check | Result |
|---|---|
| Composition screenshots of all sections (light and dark) | Done |
| Token contrast (calculated) | Pass, as listed above |
| axe / TalkBack / VoiceOver / device large-text | **Not run.** Figma frames are not a runtime |
| Usability testing of the three final-minute scenarios | **Not conducted** |
