# Proposed Redesign — Not Yet Approved

## Scope
Potentially redesign the candidate's high-stakes mobile online-test journey, especially **response saved vs unsaved**, **revisit eligibility**, **final attempt submission**, and **receipt verification**.

## Constraints
- Original Figma represents observable UI labels/patterns, not validated backend behavior.
- Two action patterns may be alternative exam modes or historical iterations.
- Assessment integrity and accessibility requirements must coexist.
- Do not remove security policy safeguards on assumption alone.
- Do not modify the historical source Figma or live application unless explicitly authorized.

## Suggested screens/states
1. Pre-exam schedule showing Room opens / Test starts / Test ends
2. Practice entry with distinctive practice status
3. Readiness with camera purpose, permission, field-specific recovery
4. Multiple choice: unsaved → saving → saved / error
5. Reviewable exam navigation and unanswered summary
6. Forward-only exam navigation and irreversible lock notice
7. Written-answer editor with keyboard open/large text
8. Image question with appropriate assessment alternative
9. Warning before expiry + pending save resolution
10. Timeout / network interruption / policy-stopped states
11. Final review with answer counts and clear Submit test action
12. Submission acknowledgement, uncertain receipt and recovery
13. Completion receipt, exit, optional Send feedback

## Prototype priority
**Final-minute sequence**: edit answer at T-60 seconds → save state → Submit test → receipt; variants pending-save expiry and disconnect after tap.

## Approval requirements
1. Confirm product policy and whether exam modes differ.
2. Approve conceptual UI redesign scope and design-system direction.
3. Approve final workflow/prototype scenarios.
4. Approve any external source system edits separately.
5. Approve public portfolio publication after evidence and NDA review.

Status: PROPOSED — no design production authorized.
