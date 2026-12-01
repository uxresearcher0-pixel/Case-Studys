# Redesign v1 — Final-minute core flow (PROPOSED / CONCEPTUAL)

**Status:** First pass built in Figma on the **New UI (Here)** page (6:145) on 2026-12-01, after the owner said "first need to redesign the UI of online test system". This is not shipped and has not been tested with users or assistive technology. The Source and Source 2 pages were not modified.

## Decisions the owner made before the build (2026-12-01)
| Question | Decision |
|---|---|
| Where to build | Figma "New UI (Here)" page. Original pages untouched |
| Which exam rule | Design **both** modes: Reviewable and Forward-only, each labelled as a policy assumption |
| How answers save | **Autosave with visible status** (assumes backend support) |
| First-pass scope | **Final-minute core flow** (about 15 screens) |

## Figma layout (page 6:145)
| Section | Node | Contents |
|---|---|---|
| 00 · Foundations & components | 12:29 | Variable collection "Exam UI / Tokens" (17 colours, 8 spacing/radius/size). Components: Button (Primary/Secondary/Tertiary/Danger) 12:38, SaveStatus (Not answered/Unsaved/Saving/Saved/Failed/Offline) 12:64, AnswerOption (Default/Selected) 12:76, TimerChip (Normal/Warning/Critical) 12:92, NavCell (Saved/Not answered/Current/Pending) 12:105 |
| 01 · Answering & save states | 13:2 | R1 MCQ saved · R2 final minute, edit saving · R3 save failed/offline · R4 written answer with keyboard open · R5 image question · F1 forward-only question |
| 02 · Navigation, review & submission | 14:137 | N1 All-questions sheet · F2 skip confirmation · S1 review before submitting · S2 submitting (awaiting acknowledgement) |
| 03 · Outcomes & recovery | 15:203 | Flow strip · S3 submission received · S4 couldn't confirm receipt · S5 time's up with pending edit · policy-assumption board A1–A7 |

Each screen has a purple annotation listing the source frames it replaces, what changed, the accessibility spec and the open policy items.

## Screen → source → problem addressed
| Screen | Replaces source | Main problem addressed |
|---|---|---|
| R1 | 1:8809, 1:11848 | Manual Save easy to miss. Save label at 3.42:1. Prev/Next at 8 px. "Answered" ambiguous |
| R2 | (new) | Scenario 1/2: is my T−60 s edit saved? Timer only by colour |
| R3 | (new) | No failure/offline state in source |
| R4 | 1:15298, 1:11935, 1:10722 | Dense toolbar, separate Undo/Save, "You did not save" Yes/No |
| R5 | 1:15384 | Image dependency, no alternative. Typo |
| F1/F2 | 1:11162, 1:11009, 1:10910 | "Submit & Next" overloads "Submit". Skip looks disabled. Irreversibility only stated in instructions |
| N1 | 1:11690, 1:11532 | Counts disagree (Answered 2 vs 4 checks, 20 vs 05) |
| S1 | 1:10613 | Generic Yes/No submission dialog, no coverage summary |
| S2 | (new) | Source jumps from "Yes" straight to "Test Completed" |
| S3 | 1:10206, 1:9957, 1:9707 | Receipt mixed with feedback. Second "Submit". Personal name shown |
| S4 | (new) | Scenario 3: no uncertain-receipt state |
| S5 | 1:10507, 1:9158 | Timeout doesn't say what was submitted |

## Labelling rules applied
- "Submit" is reserved for the whole test ("Submit test"). Per-question actions are "Lock answer & next" or "Lock answer & finish test" (forward-only), or none (reviewable, autosave).
- "Saved" appears only after server acknowledgement. The "Saving…" state is shown while a save is in flight.
- Feedback uses "Send feedback (optional)".
- Sample data only: "OT-0000-SAMPLE" references, no candidate names.

## Contrast of new tokens (computed with the WCAG relative-luminance formula; not tool-audited)
| Pair | Ratio |
|---|---|
| White on brand #3167A8 (primary button, app bar) | 5.78:1 |
| Success #0B7A08 on #E7F5E6 (Saved pill) | 4.89:1 |
| Warning #8A5300 on #FFF4E0 | 5.81:1 |
| Danger #B42318 on #FDECEA | 5.75:1 |
| White on danger (critical timer) | 6.57:1 |
| Text-secondary #52606D on white / on #F5F7FA | 6.46:1 / 6.02:1 |
| Radio ring #7B8794 on white (non-text, 3:1 needed) | 3.66:1 |
| Answer-card border #C5CED8 on white | 1.59:1. Decorative only, since the radio ring identifies the control. **Review** |
| Source Save label for comparison | 3.42:1 (fails 4.5:1) |

## Accessibility specifications written into annotations (not yet verified on a device)
- Answer options are radios in a group named by the question. The whole row is the target (≥56 px).
- Save status is announced politely ("Answer B saved"). The offline banner is announced once with role=alert.
- Timer announcements at 5 min, 1 min and 30 s only, never every tick. Level is shown by text + icon + colour.
- Focus moves into dialogs and sheets and returns to the trigger. The safe action gets initial focus in F2.
- All interactive targets are ≥48 px in the design.

## Known gaps in v1 (not designed yet)
- Schedule, practice, readiness/camera permission recovery, waiting room, interruption/"unauthorized attempt" screens, feedback screen.
- Question types found only on Source 2 (Sort/order, True/False). These need the owner to confirm Source 2's relationship first.
- Large-text (200%) variants, dark mode, a Bangla-language check.
- No prototype links (Figma interactions) yet.

## Validation status
| Check | Result |
|---|---|
| Visual composition screenshots of sections 00–03 | Done. Fixed spacer, clipped-button and collapsed-dialog bugs found along the way |
| Token contrast (calculated) | Pass for all text pairs listed. One decorative border flagged |
| Automated a11y tool (axe etc.) | **Not run.** Figma frames are not a runtime |
| TalkBack / VoiceOver / large text on device | **Not tested** |
| Usability test of the three scenarios | **Not conducted** |
| Policy assumptions A1–A7 confirmed by Bdjobs | **Open** |
