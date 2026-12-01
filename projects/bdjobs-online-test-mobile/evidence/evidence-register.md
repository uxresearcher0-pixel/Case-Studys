# Evidence Register — Bdjobs Online Test Platform

The IDs below refer to observations in the **user-supplied written audit**. Exact Figma frame IDs/screenshots and runtime confirmation remain pending.

| ID | Supplied observation or hypothesis | Source | Status | Publication readiness |
|---|---|---|---|---|
| E-001 | Save with Previous/Next appears in one question flow | User audit: Save and navigate | Observed in supplied audit; Figma verification pending | Needs authorized screenshot |
| E-002 | Skip, Submit & Next, Submit & Finish appear in another flow | User audit: Skip and submit | Observed in supplied audit; mode/iteration unknown | Needs authorized screenshot |
| E-003 | Candidate needs to distinguish answer recorded, revisit allowed, exam received | User's analytical framing | Proposed hypothesis | Requires validation |
| E-004 | Schedule combines activity date, exam date, countdown, confirmation | User audit: Schedule | Observed in supplied audit | Needs original design evidence |
| E-005 | Practice repeats live-exam controls/rules | User audit: Sample test | Observed in supplied audit | Need policy confirmation |
| E-006 | Missing photo blocks progression; repeated generic validation errors | User audit: Pre-test validation | Observed in supplied audit | Need app behavior and permission test |
| E-007 | Written response editor combines keyboard, toolbar, Undo and Save | User audit: Written-answer editor | Observed in supplied audit | Need device/a11y test |
| E-008 | A question depends on an image | User audit: Image question | Observed in supplied audit | Requires assessment-owner review for alternatives |
| E-009 | Timeout and unauthorized-attempt screens exist | User audit: Timeout / Unauthorized attempt | Observed in supplied audit | Need exact policy and behavior |
| E-010 | Completion screen has a second Submit for feedback | User audit: Completion | Observed in supplied audit | Need screen verification |
| E-011 | Candidate may lose track of pending saves at expiry | User-proposed critical scenario | Proposed; not tested | Not a finding |
| E-012 | Submission acknowledgement may be uncertain after connection drop | User-proposed critical scenario | Proposed; not tested | Not a finding |
| E-013 | TalkBack/VoiceOver announcements may be insufficient | User's testing questions | Not verified | Test mobile build before claiming |
| E-014 | Saved vs pending states should be made explicit | User's proposed improvement | Proposed | Label conceptual solution |

## Update 2026-12-01 — Figma verified (see `SOURCE_INVENTORY.md`)
| ID | Observation | Source (Figma node) | Status |
|---|---|---|---|
| E-001 | Save + Prev/Next + Complete & Exit pattern | 1:8809, 1:11848, 1:11242 | **Verified in Figma** (runtime unverified) |
| E-002 | Skip + Submit & Next / Submit & Finish pattern; no list or counter | 1:11162, 1:11009 | **Verified in Figma**; mode vs iteration still unknown |
| E-015 | Save label white on #13A10E = 3.42:1 | 1:8809 (layer + pixels) | Verified, design-level, WCAG 2.2 SC 1.4.3 |
| E-016 | Prev/Next labels 8 px; Prev container 38×13 px | 1:8809 metadata | Verified design-level; target-size risk SC 2.5.8, needs device check |
| E-017 | "Answered: 2" vs 4 check marks; "All Questions(20)" vs "Total Questions: 05" | 1:11690 | Verified inconsistency in design |
| E-018 | Timer 17:07 vs "Exam Duration: 15 minutes" | 1:8809 vs 1:11438 | Verified inconsistency in design |
| E-019 | Rule "Skipped questions will not be answerable later" shown alongside the Prev/Next design | 1:11438, 1:11339 | Verified; conflict needs policy answer |
| E-020 | Submission dialog generic Yes/No, no coverage summary | 1:10613 | Verified |
| E-021 | Unsaved-answer Yes/No dialog; Remove irreversible warning | 1:10722, 1:10910 | Verified |
| E-022 | Timeout screen does not state what was submitted; moves to feedback | 1:10507, 1:9158 | Verified |
| E-023 | Completion shows rating and second "Submit"; full personal name | 1:10206 | Verified; PII redaction needed |
| E-024 | Unauthorized attempt groups app switching with notifications and calls; "Try Again" | 1:9458 | Verified copy; consequence of Try Again unknown |
| E-025 | Pattern B Skip renders grey on grey, looks disabled | 1:11162 pixels | Verified visually; contrast not measured |
| E-026 | Source 2: third pattern (per-question "Submit Answer", Sort/True-False/descriptive) in different visual style | 11:5117–11:5554 | Verified exists; relation to Bdjobs **unknown** |
| E-027 | Source 2 contains owner name, phone, account numbers, CVV (sample payments) | 11:2726–11:3123 | Privacy flag; exclude |
