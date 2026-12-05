# V2 · Exam Sheet — led by the owner's P1 reference (PROPOSED / CONCEPTUAL)

**Date:** 2026-12-05. **Figma:** page **"V2 · Exam Sheet (P1-led)"** (`102:2`), section `102:3`, at https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Online-Test-Platform?node-id=102-3
Not shipped. Not tested with users, VoiceOver, TalkBack or axe.

## Owner's references (Figma page "Source 3", frame "From Dribbble" `98:191`)
| Priority | Shot | Figma | Taken from it |
|---|---|---|---|
| **P1** | Aced — Exam Prep Quiz App | `98:168`–`98:180` (5 images) | "Sit the real exam": exam header (exit · title · timer pill); **Question map** sheet with one legend line ("answered · flagged · not answered") and **Answer sheet / Hand in**; **OMR answer sheet**; Right/Wrong/Skipped tiles; grey answer rows with letter circles; **black pill buttons**; pastel cards; bold grotesk type |
| **P2** | Exam Quiz Mobile UI — Minimal MCQ | `98:189` | "Start quiz" structure (facts + instructions + timer next to the start button); "Q.3/5" + Previous/Next; result ring + stat tiles |
| **P3** | EdTech Dashboard — Exam Prep Analytics | `98:183`, `98:186` | Stat tiles (big number + label); "Time left" chip + numbered question grid with flags (desktop) |

These are other studios' published work. They were used as **pattern and style references only**: no assets copied, all screens rebuilt.

## Screens (iOS, iPhone 16 Pro 402×874; iOS 26 kit Status Bar, Home Indicator and bezel)
E1 before you start (3 rules + consent tick + 15:00 next to "Start test") · E2 question saved · E3 final minute, still saving · E4 question map sheet · E5 OMR answer sheet before submitting · E6 received (receipt tiles) · E7 couldn't confirm · E8 time's up with a pending edit.

## Design decisions
- **Typography:** Schibsted Grotesk (headings, close to the Aced grotesk) + Geist (UI).
- **Colour:** ink #121212 black pills (18.7:1); grey rows #F2F2EF (ink 16.7:1); one accent blue #2E4BE6 for selection and current item (6.43:1); pastel tiles (blue/yellow/green/pink, ink ≥ 13:1); red timer #D23B47 (white 4.71:1). Flag-yellow text was replaced with ink because it was 4.04:1. The outline grey was darkened from 2.82:1.
- **Kept truths:** "Saved" only after acknowledgement; "Submit test" only for the whole test; the receipt only after acknowledgement; honest "couldn't confirm"; pending-save honesty at expiry.
- **New relative to the source:** "Flag for review" (from P1). This is a feature proposal and needs a Bdjobs policy decision for forward-only tests.
- **Deliberately not adopted from P1:** right/wrong marking, ranks, battles, XP. These are not appropriate during or after a hiring test unless Bdjobs policy allows showing results.
- **OMR sheet** (E5) uses a format Bangladeshi candidates know from paper exams. It shows only what was marked, never correctness.

## Coexisting work in the file
The **V1** page now holds a separate green "Sage" concept (not made in this session). It was not modified. My earlier explorations are on the **Archive** page.

## Open items
Android version · dark mode · remaining states (written answer, image question, offline, submitting, forward-only/skip) · A1–A7 policy confirmation · whether "Flag for review" is in scope.
