# Candidate Journey — Source-Derived Audit and Proposed Direction

These observations are taken from the owner's written audit summary. They require exact Figma frame traceability and, for behavioral claims, app-build testing.

| Stage | Reported source problem | Proposed improvement | Verification |
|---|---|---|---|
| Schedule and practice | Activity date, exam date, countdown and confirmation coexist; practice repeats exam rules | Present Room opens / Test starts / Test ends together; label practice clearly; untimed when policy permits | Verify actual schedule data and practice mode |
| Photo and readiness | Missing photo blocks progress; generic “Provide this information” repeats | Explain purpose/retention before camera request; field-specific validation; preserve input and permission recovery | Camera permission denial, failure, and retry |
| Written answer | Keyboard competes with question, editor, toolbar, Undo/Save | Keep required formatting only; accessible names and states; visible save status; support zoom and keyboard-open layout | Real device with text enlargement and AT |
| Image question | Assessment depends on an image | Equivalent alternative preserving assessed skill; description where suitable, assessment-owner-defined equivalent item/accommodation when description reveals answer | Assessment owner review |
| Timeout and interruption | “Time is over” and grouped unauthorized triggers don't explain consequence | Distinguish expired, interrupted and policy-stopped; explain answer state and allowed next step | Network, timers, anti-cheat policy |
| Completion and feedback | Separate feedback Submit follows exam completion | Exam receipt primary; exit to details; optional Send feedback; accessible rating value | Actual receipt and feedback accessibility |

## Accessibility concerns to verify
- Live announcements for question position, selection and save outcome
- Useful time warnings that are perceptible but not disruptive
- Dialog focus and focus restoration
- Logical reading order under on-screen keyboard
- 200%+ text sizing/reflow with critical controls accessible
- Touch targets measured on actual mobile devices
- Images' alternatives preserve assessed skill rather than revealing answers
- Appropriate handling of timed assessments and approved accommodations
