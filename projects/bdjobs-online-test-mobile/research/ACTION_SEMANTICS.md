# Exam Action Semantics — Decision Record

**Central principle:** Response state, question navigation, and complete-attempt submission are separate operations. Avoid using “Submit” for both an answer and a whole test.

## Source interaction patterns
**Pattern A (reported):** Save; Previous; Next.
**Pattern B (reported):** Skip; Submit & Next; Submit & Finish.

**Open decision:** Are they separate exam modes, content types, or successive iterations? Do not merge them into one hypothetical rule without confirmation.

| Candidate action | Current ambiguity | Proposed interaction direction | Policy dependency |
|---|---|---|---|
| Select/edit answer | Does selection count as recorded? | Explicit Unsaved → Saving → Saved feedback; Answered means recorded, not merely selected | Autosave/explicit save implementation |
| Navigate | Can answer be edited later? | Reviewable: preserve response and visibly identify unanswered; irreversible: explain beforehand and label “Lock answer and continue” | Reviewable vs forward-only mode |
| Skip | Can candidate revisit? Is current selection cleared? | State exact consequence at action; distinguish Skip, Clear answer, Undo edit | Exam rules |
| Submit entire test | Is acknowledgement received? | Reserve “Submit test” for whole attempt, show answered/unanswered summary, and a receipt only after acknowledged | Backend acknowledgement and retry policy |
| Timeout | Does pending save count? | Distinguish saved, pending, unsaved and unknown states; avoid false certainty | Timer and persistence rules |
| Connection interruption | Was submission transmitted? | Show acknowledgement uncertainty and permitted recovery, never falsely assert success | Server receipt/check status |

## UI state model proposal (not verified backend behavior)
Question response:
- Not answered
- Edited / unsaved
- Saving
- Saved
- Failed to save
- Locked (only if forward-only rule applies)

Attempt:
- In progress
- Final submission requested
- Awaiting acknowledgement
- Received / receipt available
- Submission status uncertain
- Expired / stopped (separate reason, with policy-specific recovery)

## Required product decisions
- What does “Answered” measure?
- Which actions irreversibly lock a response?
- Does a pending save commit after timer expiry?
- Are resuming and retries allowed?
- How is final submission acknowledged and audited?
- Are accommodations and extended time supported? Under what rules?
