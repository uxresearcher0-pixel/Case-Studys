# Source Inventory — Figma file `ctFMCjqfsj4zjhlQ65i3ZI` (read-only inspection)

Inspected 2026-12-01 through the Figma MCP (metadata, text layers and rendered screenshots). The **Source** and **Source 2** pages were not edited. Screenshots were inspected locally and are **not committed**, because publication rights are unconfirmed.

Status key: **Verified** = read directly from the Figma layer data or rendered pixels. **Inferred** = an interpretation that needs confirmation.

## Pages
| Page | ID | Contents |
|---|---|---|
| Thumbnail | 0:1 | Cover |
| Source | 1:8808 | 39 top-level 360 px mobile frames: the Bdjobs online-test candidate flow |
| Source 2 | 11:145 | 277 top-level nodes, added by the owner on 2026-12-01. Mixed content (see below) |
| New UI (Here) | 6:145 | Empty at kickoff. Now holds the proposed redesign (see `../redesign/FIGMA_REDESIGN_V1.md`) |

## Source page — verified frame inventory (1:8808)
Ordered left to right on the canvas. Copy is quoted from the text layers.

| Stage | Frame ID(s) | Verified content |
|---|---|---|
| Schedule (before room opens) | 1:14251 | "Time Left for Online Test for Design: 5 Days"; Date 14 Apr 2022, 3:00 PM; "Add to Calender"; Confirmed / "Your request has been sent to the employer" / Change; User Guide · Test Instructions · Sample Test; "button will be available 1 hour before the test" |
| Schedule (room open) | 1:14386 | Same, plus "Enter Test Room" and a countdown of 00:03:17 |
| Sample-test instructions sheet | 1:14084, 1:13909 | "5 questions … within 60 seconds"; Do & Don'ts: use the mobile app, "Camera access must be enabled during the Test time", do not use other apps |
| Readiness form | 1:13576, 1:12703, 1:14522 | Countdown 00:08:12; 5 rules, including "Each wrong answer will deduct a 0.25 mark" and "Skipped questions will not be answerable later"; Your Picture *; district/country *; location type * |
| Readiness validation | 1:14858 | "You can't go further without taking picture."; "Provide this information." (generic error, repeated) |
| Camera | 1:13537 (aspect ratios 1:1, 3:4, 9:16, Full), 1:13287 (Preview, Loading), 1:13039 (Preview, Retake) | — |
| Waiting / start | 1:12441 (00:01:12), 1:12182 ("You can start the test now", Start Test) | — |
| In-test rules | 1:11438, 1:11339 | "Exam Duration: 15 minutes"; the same five rules plus mobile do's and don'ts |
| **Pattern A** question screens | 1:8809, 1:11848, 1:11242, 1:15197 (MCQ); 1:12109, 1:15298 (written); 1:15384 (image MCQ); 1:8900, 1:11935 (editor with toolbar/keyboard); 1:9069, 1:8985 (Remove) | "All Questions(20)", timer "17: 07", "Answered: 2", "Prev", "Q(3/20)", "Next", green "Save", "Complete & Exit" (on most frames) |
| Pattern A dialogs | 1:10910 (Remove: "…you can not undo this action" No / Yes, Continue); 1:10722 ("You did not save your answer. Do you want to save your answer?" No / Yes); 1:10613 ("You are submitting your answer script. Do you want to continue?" No / Yes); 1:10507 ("Timeout ! Your exam time has been finished." Okay) | — |
| Question list | 1:11690, 1:11532 | "Test Duration: 15 minutes", "Total Marks: 50", "Total Questions: 05", 7+ question cards with check marks |
| **Pattern B** question screens | 1:11162 (Q3/20: Skip, Submit & Next), 1:11009 (Q20/20: Skip, Submit & Finish) | No question list, no "Answered" count, no Prev |
| Completion | 1:10206 (Test Completed + rating + comment + Submit), 1:9957 (feedback thanks), 1:9707 (sample test completed) | "Back To Test Details" |
| Unauthorized attempt | 1:9458 | Lists "Leaving test screen", "switching to another tab/app", "Minimizing", "Background running apps", "Pop up Notifications", "Mobile calls", "screen lock"; button "Try Again" |
| Timeout + feedback | 1:9158 | "Your exam time has been finished. Thank you for participating." + rating + Submit |

### Measurements (verified)
- Save button fill #13A10E, confirmed from both layer data and rendered pixels. White 14 px label contrast is **3.42:1**, below the 4.5:1 required by WCAG 2.2 SC 1.4.3.
- The "Prev"/"Next" labels are Roboto Regular 8 px (text box 16×9). The Prev container is 38×13 px. Treat this as a **design-level** target-size risk under SC 2.5.8 (24×24 minimum). The real hit area needs an app build to confirm.
- Font: Roboto throughout (Regular 8/12, Medium 12, Bold 14).

### Inconsistencies inside the source (verified, design-level)
1. Timer "17: 07" while the duration is "15 minutes" (1:8809 and others vs 1:11438).
2. "All Questions(20)" next to "Total Questions: 05" in the same frame (1:11690).
3. Header "Answered: 2", but the list shows 4 check marks (Q1, Q2, Q3, Q5) (1:11690).
4. An option appears selected while "Answered: 2" doesn't reveal whether it is saved (1:8809).
5. The rule "Skipped questions will not be answerable later" contradicts Pattern A's Prev/Next and question list. It *matches* Pattern B. **Inferred:** Pattern A and Pattern B may be different modes or different iterations. Still unconfirmed.
6. Pattern B Skip is grey on grey and looks disabled (1:11162).
7. Typos: "Calender", "asnwer", "submiting", "None of abobe", "Probition".

### Privacy flags
- 1:10206 and 1:9158 contain a real-looking full candidate name. 1:14251 to 1:13909 contain a test-account and job name. **Do not publish without redaction.**

## Source 2 page (11:145) — summary, relationship to Bdjobs NOT confirmed
| Group | Example IDs | Relevance |
|---|---|---|
| "Class Test" readiness/camera/countdown | 11:4340–11:5062 (Screens 19–27) | Same Bdjobs readiness form and countdown, retitled "Class Test 4 / Physics". **Inferred:** reused in another product |
| "Class Test" question screens (third pattern) | 11:5117–11:5554 (Screens 28–35), 11:5903–11:6948 (152–160) | Per-question "Submit Answer", "3/10" progress bar, "3 Min" timer chip, marks badge. Types: MCQ, image MCQ, **Sort/order**, **True/False**, **descriptive** with rich-text toolbar and 0/100 counter. Different visual style (indigo, rounded) |
| Quiz authoring app | 11:8625, 11:5966, 11:18433 … ("Create Quiz", time limit, points, Puzzle, Poll, Narrate, Audio) | Creator side. Not candidate exam UX |
| Education/LMS app | 11:2077–11:4170 (courses, payments, homework, schedule, class test list) | Out of scope |
| Placeholder rectangles "N_Light_…" + navigation markers | 11:5780–11:5888, 11:5672–11:5897 | Look like a third-party UI-kit reference. Out of scope and not publishable |

**Privacy flag:** Source 2 contains the owner's name, a phone number, account numbers and a CVV in sample payment screens (11:2726–11:3123). Exclude from any public artifact.

## Slack reconciliation (#bdjobs-online-test-redesign, kickoff thread 2026-12-01)
| Slack item | GitHub before this update | Reconciled |
|---|---|---|
| Brief, roles, 5-phase plan, "New UI page empty at kickoff" | Not recorded | Recorded here and in the redesign log |
| 7 prioritized findings with exact Figma node links and measurements (3.42:1 contrast, 8 px labels, ~37×13 px containers, 16 px icons) | Only generic paraphrase, no node IDs | Node IDs and measurements re-verified above; the icon size was not re-measured |
| Deep-dive with links to schedule 1:14386, sample 1:13909, validation 1:14858, remove 1:10910, final Q 1:11009, editor 1:11935, image 1:15384, completion 1:10206 | Missing | Verified, see table |
| "Complete & Exit opens a generic Yes/No dialog" | Missing | Verified (1:10613) |
| GitHub E-001 "Save with Previous/Next" and E-002 "Skip/Submit & Next/Finish" | Marked "Figma verification pending" | Now **Verified** (1:8809, 1:11162, 1:11009) |
| Source 2 | Not mentioned anywhere | New. Relationship to Bdjobs is an open question |
