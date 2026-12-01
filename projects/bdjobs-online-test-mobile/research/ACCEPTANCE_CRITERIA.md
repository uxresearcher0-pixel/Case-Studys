# Acceptance Criteria — Draft, Policy-Dependent

These are **proposed acceptance criteria**, not verified outcomes or formal exam requirements.

| ID | Criterion | Acceptance check | Dependency |
|---|---|---|---|
| AC-01 | Visible response persistence state | After selection/edit, current response shows a distinct Unsaved, Saving, Saved or failed state as applicable | Save API design |
| AC-02 | Accurate Answered count | Number counts only responses meeting defined persisted/locked rule; wording explains semantics | What counts as recorded |
| AC-03 | Navigation policy disclosed before exam | Candidate can identify whether return/edit is allowed before the first question | Exam mode |
| AC-04 | Irreversible actions explicitly labeled | In forward-only mode, control communicates answer locking and no-return rule before action | Exam mode |
| AC-05 | Skip consequences explicit | Candidate sees relevant consequence at point of action; clearing separate from skip/undo | Skip policy |
| AC-06 | Submit test reserved for final attempt | Per-question submission does not use identical final-test terminology | Product language decision |
| AC-07 | Final confirmation shows coverage | Answered and unanswered counts correctly reflect persisted answers | Persistence + mode |
| AC-08 | Receipt shown only upon acknowledgement | Success receipt requires confirmed server result, contains permitted reference/next step | Backend receipt API |
| AC-09 | Uncertain receipt distinguished | On connectivity interruption, UI says status is unknown if it cannot confirm and provides policy-permitted recovery | Backend/API rules |
| AC-10 | Expiry preserves truthful status | Pending save is not falsely shown as saved; copy matches actual commit/expiry behavior | Save-at-expiry rule |
| AC-11 | Readiness permission recovery | Camera denial/failure has labeled recovery; entered fields remain available where technically permitted | Camera/privacy policy |
| AC-12 | Specific field validation | Error identifies field, issue and correction; focus/announcement is accessible | Field schemas |
| AC-13 | Written answer remains operable | At supported zoom/large-text and keyboard open, question, editor and save feedback remain reachable | Actual device testing |
| AC-14 | Image-dependent tasks have valid equivalent | Alternative preserves skill; avoid answer-revealing description; assessment owner approves | Assessment integrity |
| AC-15 | Time, interruption, policy stop distinct | Candidate sees specific state, answer consequence and next step | Product/anti-cheat policy |
| AC-16 | Feedback distinct from exam submission | Optional action named Send feedback; rating announced with name and selected value | Feedback flow |
| AC-17 | Screen-reader state communications | AT can perceive question position, selection, save result and non-disruptive meaningful time alerts | AT implementation |
| AC-18 | Focus managed through critical dialogs | Focus enters dialog appropriately and returns on close, with valid accessible name and instructions | Mobile UI technology |
| AC-19 | Actual touch targets measured | Targets meet applicable platform and WCAG 2.2 target-size rules or valid exceptions | Device/layout constraints |
| AC-20 | No unsupported efficacy claims | Case study labels source observation, policy assumption, conceptual UI and tested result separately | Portfolio review |

## Release/test gates
- **Policy confirmed** before finalizing action wording.
- **Working prototype/app build available** before testing persistence, connectivity or assistive technology behavior.
- **Human evidence review** before claiming improvement, conformance or production impact.
