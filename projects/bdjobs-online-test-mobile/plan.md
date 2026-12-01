# Case Study Execution Plan — Awaiting Approval

## Type
**HYBRID:** UX redesign case study + accessibility audit. Redesign remains **proposed**, not approved. No public showcase or app modifications yet.

## Narrative headline
**The Final Minute: Designing Trust in a High-Stakes Mobile Exam**

## Thesis
A candidate near deadline must distinguish response persistence, ability to revisit, and confirmed delivery of the entire exam. Ambiguous action labels can undermine that mental model.

## Proposed case study TOC
1. Hero: test-taking under time pressure — scope/status and personal role
2. Product context, candidates, exam policies and constraints
3. Source inventory: original screens and observed labels
4. Problem statement: three separate decisions that look like one
5. Existing candidate journey: scheduling → readiness → questions → interruption → submission → receipt
6. Interaction model ambiguity: Save/Previous/Next versus Skip/Submit & Next/Submit & Finish
7. UX and accessibility audit by journey stage (with exact evidence references)
8. Exam policy decisions still unresolved
9. Design principles and response/attempt state model
10. Proposed redesign alternatives (clearly conceptual)
11. Critical prototype: answer edited with 60 seconds left
12. Scenario variants: pending save at expiry; post-submit disconnect
13. Inclusive design: screen-reader announcements, keyboard, large text, hit targets, timing
14. Task-based UX and accessibility test plan
15. Findings and iteration **only when actual results exist**
16. Proposed states and acceptance criteria
17. Verified outcomes / limitations (do not fabricate metrics)
18. Reflection, next steps and sources

## Work packages
| Phase | Output | Acceptance criterion | Approval |
|---|---|---|---|
| 1 | Source/Figma inspection and state inventory | Each cited screen mapped to exact frame or screenshot | Plan-level |
| 2 | Policy decision record | Revisiting, save/expiry, resume, accommodation rules resolved or marked unknown | Product owner |
| 3 | IA/interaction model | Answer, navigation, attempt receipt semantics independently documented | Design approval |
| 4 | Concept redesign and prototype | Normal and edge-case last-minute flows; accurate labels | Explicit redesign approval |
| 5 | UX and accessibility evaluation | Reproducible scenarios, real participant/AT records, limitations | Test plan review |
| 6 | Portfolio narrative/showcase | Evidence-based HTML/CSS/JS, diagrams and source captions | Publication approval |
| 7 | Final QA/ZIP handoff | Responsive, keyboard-accessible, validated, private data removed | Publication approval |

## Portfolio visuals requested
- Authorized original screens: schedule, practice, photo/readiness, question variations, text editor, image question, timeout, unauthorized attempt, completion
- Existing-versus-proposed interaction state diagram
- Journey map showing consequence ambiguities and candidate decision points
- Response/attempt-state model (design proposal unless verified)
- Final-minute prototype sequence: 60-second edit, pending save/expiry, disconnect after Submit test
- Accessibility annotated examples and test evidence where performed
- Before/after comparison, with prominent conceptual/implemented labels

## Research and evaluation criteria
- Candidate identifies whether latest answer edit is recorded
- Candidate predicts allowed navigation and skip consequences
- Candidate identifies attempt submission receipt or uncertainty
- TalkBack/VoiceOver announces position, selection, save state, important time warnings
- Dialog focus, large text, keyboard-open editor and real touch target sizes evaluated on device

## Explicitly excluded for now
Changes to live Bdjobs platform, live portfolio or source Figma. Claimed quantified UX improvements, backend reliability conclusions, real-user results, and WCAG conformance declarations without testing.

**Approval gate: Awaiting owner's review.**
