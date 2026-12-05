# Reference patterns — quiz/test apps (owner-supplied, 2026-12-05)

**Source:** the owner uploaded `Referance Learning ONline Test application UI.zip`. It contains Mobbin captures: Brilliant iOS (Oct 2026, 132 screens), Duolingo iOS (Oct 2026, 572), Duolingo ABC iOS (May 2026, 123) and Coursera iOS (Apr 2025, 133).

These are third-party products' screens. They are used **for interaction patterns only**: nothing is copied or published, and the screenshots are not committed to this repo.

**Owner's priority references (Dribbble, could not be opened from this session; the host is unreachable):**
- P1 "Aced — Exam Prep Quiz App" (shot 27939071)
- P2 "Exam Quiz Mobile UI — Minimal MCQ Design, Score Tracking" (shot 27260734)
- P3 "EdTech Dashboard — Exam Prep Analytics" (shot 27555204)

These are **not yet reviewed**. Screenshots are needed in Figma.

## Patterns that fit Bdjobs' high-stakes test (screen numbers = file numbers in each pack)
| Pattern | Where seen | Use for Bdjobs | Adapt / caution |
|---|---|---|---|
| Agreement before starting a graded test ("Honor Code", type your name, *I agree / I reject*) | Coursera 060–061 | Readiness step: rules + consent before the clock starts | Explain the camera/photo purpose; no legal claims |
| One question per screen, "Question 1/4", radio vs checkbox, Previous / Next → **Submit** on the last question | Coursera 062–067 | Reviewable mode navigation | "Submit" stays reserved for the whole test |
| Results list: per-question status, points, "To pass 75%", Try again / View feedback | Coursera 068–070 | Post-exam *receipt* (scores only if Bdjobs policy shows them) | Bdjobs may not reveal correctness; show receipt, not grades, unless the policy allows |
| Thin top progress bar + close (X), one question, one sticky primary button | Brilliant 029–047; Duolingo 023–047 | Calm Focus question screen (already aligned) | — |
| Bottom feedback sheet after Check ("Correct! / Why? / Continue", "Not quite / Try again") | Brilliant 033, 038, 080–081; Duolingo 025, 032, 042 | **Not for graded exams** (instant correctness). Reuse the *sheet* pattern for **save confirmation / errors** | Never reveal answers during a real exam; practice mode only |
| "Are you sure? If you quit, you'll lose your progress" — Keep learning / Quit | Brilliant 084 | Exit/back-out confirmation during the test | State the exam-specific consequence (policy) |
| Timed challenge: ring countdown around a mascot, live count of completed items, **"Time is up!"** moment, then a calm result | Duolingo ABC 039–044 | Final-minute + time's-up storytelling (Scenario 2) | Keep it calm; no gamified pressure in a hiring test |
| Result summary as **three stat tiles** (e.g. XP / accuracy % / time) | Duolingo 049, 210, 245, 258; Brilliant 039 | Receipt tiles: *Answered 19/20 · Time used 14:12 · Ref. OT-…* | No XP/streaks for a job test |
| "Pass this test to jump ahead" + fail state "You didn't unlock…, try again later" | Duolingo 240, 244 | Practice/sample test intro and outcome | Real test: no retake unless the policy allows |
| Clear selected state (filled + check), large tap targets, generous whitespace | All four | Already in Calm Focus | — |
| Lesson-complete celebration (mascot, confetti, streak) | Brilliant 039–040; Duolingo 048–052 | **Practice mode only** | Too playful for the real exam receipt |

## Patterns to avoid in the real test
- Hearts/lives, XP, streaks, leaderboards, chests and quests (Duolingo). These are motivational mechanics that add pressure and are irrelevant to a hiring assessment.
- Instant correct/incorrect feedback per question. That only fits if Bdjobs explicitly allows it, for example in a practice test.
