# Markwell — full system UI plan (for the next session)

**Status (2026-12-05):** the confirmed UI is on the Figma page **Final Design** (`136:2054`). The next session completes the rest of the system on that page, in the same style.

## What's on Final Design now (confirmed)
| Row | Where | Contents |
|---|---|---|
| W0 · Theme & components | section `118:188` (moved here; master components) | Collection "Markwell · shadcn theme". Button `118:200`, Badge `118:215`, Switch `118:222`, Checkbox `118:227` (24 px target), AnswerRow `118:237` |
| M2 · Candidate mobile | frames `136:2575`–`136:2904` (placed by the owner) | CM1 True/False · CM2 Identification + decimal keypad · CM3 Markup · CM4 Question map · CM5 MCQ · CM6 Broad rich text + keyboard |
| W1 · Candidate web | frames `136:3122`–`136:3780` (placed by the owner) | WC1 MCQ · WC2 Multiple select (images) · WC3 Ordering · WC4 Broad rich text · WC5 Markup · WC6 Question map · WC7 Review & submit |
| W2 · Examiner web | section `137:254` (copy) | E1 Dashboard · E2 Question builder · E3 Import (mapping) · E4 Settings & proctoring |

The Concept page (`106:2`) keeps the working copies and the superseded explorations.

## Rules every new screen must follow
- shadcn/ui conventions, white and minimal, Ofspace green accent. Green text and buttons use #15803D; #5AB46C is decorative only.
- Geist and Geist Mono. Type scale 12 / 14 / 16 / 20 / 24 / 30. Text at least 12 px. **Line height auto.**
- **Even whole numbers** for all specs. The only exceptions are 1 px hairlines and the heights of text boxes driven by glyph metrics.
- Targets at least 24 px (mobile 44 px or more). Web frames 1440×900. Mobile frames iPhone 16 Pro 402×874, with 18 px top breathing space below the status bar.
- Clear hierarchy: the question or page title is the largest text, and there is one filled primary action per screen.
- Interaction truths: "Saved" appears only after the server confirms; "Submit exam" is used only for the whole exam; honest "couldn't confirm" states; drag and markup always have a keyboard/button alternative; every broad answer uses the rich-text editor.
- Never claim testing, metrics or WCAG conformance that hasn't been done.

## Remaining screens to design
### Candidate (web + mobile unless noted)
1. Invite link / sign-in, and a candidate home (upcoming and past exams)
2. Lobby: rules, a device and camera check showing only the proctoring this exam enables, consent; waiting room with countdown
3. Question types still missing — web: True/False, Type answer/identification, Slider/numeric, Audio response, Say the word, Poll. Mobile: Multiple select (images), Ordering, Slider, Audio, Say the word, Poll
4. States: saving failed/offline, reconnecting, 5-minute and 1-minute warnings, time's up (what was submitted), submitting, receipt (submission received), couldn't confirm receipt
5. Proctoring prompts (left the tab, exited full screen), exit-exam confirmation, accessibility settings (text size, contrast, extra time shown)
6. Results view (only if the examiner releases results)

### Examiner (web)
7. Question editor for each type: True/False, multiple select with images, type answer (accepted variants and tolerance), broad (rubric and allowed formatting), ordering, markup (answer zones), slider, audio, say the word, poll
8. Question bank (search, tags, reuse)
9. Import: review step (the 2 flagged rows) and an import-complete screen; Google Forms connect
10. Candidates and groups: invite, CSV upload, accommodations (extra time)
11. Schedule (calendar view) and publish confirmation
12. Live monitoring: candidates in progress, proctoring flags, time adjustments
13. Marking: broad answers with rubric, audio playback, moderation
14. Results and analytics, and exports (Excel / PDF dialog)
15. Organisation settings: members and roles, white-label branding, billing and plans (Personal/Tutor · Educational · Enterprise), integrations
16. Onboarding: sign up, choose a plan, create the organisation
17. Empty, loading (skeleton) and error states for the main tables

### Design system (W0) to add as each is first needed
Input, Select, Textarea, Tabs, Table, Dialog, Sheet, Toast, Alert, Progress, Tooltip, Dropdown menu, Command, Avatar, Calendar, Stepper, rich-text toolbar, a **QuestionCell** component, iOS keyboard and keypad.

## Known debt to fix first
- Mobile CM4's 12 question cells are still instances of the **superseded** M0 QuestionCell (styled through overrides). Build a W0 QuestionCell and swap them.
- The mobile and W1 annotations (rationale notes) stayed on the Concept page. Decide whether Final Design shows them.

## Open decisions for the owner
- Product name ("Markwell" is a placeholder).
- Dark mode: in scope or not?
- Should the examiner side also get a mobile or tablet view (for example, live monitoring)?

## Progress log
- **2026-12-05, session 2:**
  - W0 gained QuestionCell `141:350` (Compact/Labelled × Answered/Current/Flagged/Open), Input `141:371` (Default/Focus/Error/Disabled), Alert `141:403` (Info/Warning/Destructive/Success) and Toast `141:404`. W0 now sits at y = 1100 on Final Design.
  - Debt fixed: CM4's cells (on Final Design and Concept) now use the W0 QuestionCell. Nothing links to the superseded M0 any more.
  - **W3 · Candidate web — remaining question types** (y = 5860): WC8 True/False `142:331` · WC9 Type answer `142:425` · WC10 Slider/numeric `142:512` · WC11 Audio response `142:619` · WC12 Say the word `142:757` · WC13 Poll `142:853`.
- **2026-12-05, session 3:**
  - **W4 · Candidate journey** (label y = 6920; rows y = 6980 / 8040): WC14 Candidate home `144:391` · WC15 Lobby & system check `144:474` · WC16 Waiting room `144:596` · WC21 Submission received `144:642` · WC22 Couldn't confirm submission `144:695` · WC25 Results (released) `144:744`. Checked by screenshot; pill radii changed from 999 to half the height.
  - **W5 · Candidate exam states** (label y = 9100; rows y = 9160 / 10220), each cloned from WC1: WC17 Offline / save failed `146:415` · WC18 5-minute warning `146:507` · WC19 Time's up `146:581` · WC20 Submitting `146:685` · WC23 Proctoring prompt `146:758` · WC24 Exit confirm `146:833` · WC26 Accessibility settings sheet `146:914`. Checked by screenshot.
  - Spec audit (script) on all 13 new screens: no text under 12 px, no odd font sizes, line height auto everywhere, no odd padding, gaps or radii. Badge widths follow their text (a glyph-driven exception).
  - Dialog and Sheet are built inline for now; turning them into W0 components is still to do.
  - Still to do on the candidate side: invite/sign-in, the 1-minute warning and reconnecting variants, and the mobile versions (missing question types, lobby, states).
- **2026-12-05, session 3 (continued):**
  - **Owner feedback: the web exam pages feel too empty.** Proposal **WC1b** `151:575`, placed beside WC7 in the W1 row: a collapsible left question navigator (sections, this section's questions, a legend); two panes for questions with a figure (stimulus left, answers right); a private, unmarked rough-work pad; content top-aligned at 32 px. **Approved by the owner and applied** (see the next entry); the proposal frame was removed because WC1 now matches it.
  - **M3 · Candidate mobile** (label y = 11400):
    - Row 1 (y = 11460): CM7 Multiple select (images) `152:607` · CM8 Ordering (handles + up/down buttons + live region) `152:717` · CM9 Slider / numeric `152:859` · CM10 Audio response `152:949` · CM11 Say the word `152:1079` · CM12 Poll `152:1165`.
    - Row 2 (y = 12460): CM13 Lobby & system check `153:718` · CM14 Offline `153:827` · CM15 Time's up (bottom sheet) `153:905` · CM16 Submission received `153:983` · CM17 Leave exam (bottom sheet) `153:1068`.
    - All checked by screenshot. A spec audit found nothing to fix; the only values it flagged are inside the iOS status-bar kit instance (a system component, left as Apple ships it).
- **2026-12-05, WC1b layout applied (owner approved):**
  - The eight Q14 screens (WC1, WC17, WC18, WC19, WC20, WC23, WC24 and WC26) and the dimmed exam behind WC6 now use WC1b's main area: navigator, figure + answers, rough-work pad. WC17 drops the pad so the offline banner fits.
  - WC2–WC5 and WC8–WC13 got the navigator and top-aligned full-width content. The navigator's section highlight, counts and cell states are worked out from each screen's question number (10 questions per section). The rough-work pad was added only to WC8 True/False, WC9 Type answer and WC10 Slider.
  - Each header's "Section X" now matches its question. WC13 (Q30) footer now reads "Review & submit". WC6's question-map sheet data now matches the navigator.
  - WC7 Review & submit was left without the navigator: it is the overview itself.
  - Radius clean-up across Final Design: the W0 Badge master went from 999 to 12, and every remaining 999 or odd radius outside the iOS system kit is now an even value.

## Plan — built-in calculator and Working out (owner request, 2026-12-05)
The owner's reference is a third-party exam product (Figma `98:217`, `98:220`). We borrow **patterns only**:
- a calculator rule per section
- a scientific calculator with a history log
- a Working out field kept separate from the Answer field, which shows the unit

### Rules
1. **Policy per section, set by the examiner:** None · Basic · Scientific. Graphing is a later option. Whether this depends on the plan is an open decision.
2. **Candidates are told up front.**
   - The lobby rules and the navigator's section rule say "Scientific calculator allowed" or "No calculator in this section".
   - In a no-calculator section, the header Calculator button is **removed, not shown disabled**.
3. **Web calculator**
   - Opens **docked on the right** and pushes the content over, so it never covers the question. A pop-out button makes it float and draggable.
   - Fully keyboard operable, with results announced in a live region.
   - Deg/Rad toggle.
   - Each history line has an **Insert** button that adds it to Working out.
4. **Mobile calculator**
   - Opens as a bottom sheet with 44 px keys and an "Insert … into working" button.
   - The content scrolls so the working field stays visible above the sheet.
5. **Working out (marked)**
   - Turned on per question by the examiner ("Require working · method marks").
   - Rich text with a maths toolbar: x², x₂, √, π, fractions, ±, ×, ÷, °, symbols, table, undo. Clearing asks for confirmation.
6. **Rough work (not marked)** is a different thing: private, never sent for marking, and always available.
7. **Final Answer field:** separate from Working out, numbers only, with the unit fixed by the examiner (e.g. "N").
8. **Examiner side, still to design:**
   - Section setting: calculator type.
   - Question setting: require working, method marks, answer unit and tolerance.
   - Marking view: the working shown next to the answer, with method marks.

### Proposal screens (W6, label y = 13500; frames y = 13560)
- W0 gained **Calculator · Scientific** (web, 344 wide) and **Calculator · Mobile sheet** (402 wide, 70 × 44 keys), placed to the right of the existing W0 components.
- **WC27** Calculator section · working out `159:1235`: navigator rule, calculator docked, Working out + Answer with unit.
- **WC28** Non-calculator section `159:1561`: header Calculator button removed, navigator rule.
- **CM18** Working out (calculator section) `161:1193`.
- **CM19** Calculator sheet `161:1305`.
- Checked by screenshot. Spec audit: no fractional sizes, no odd padding or gaps.

### Open decisions for the owner
- ~~Roll this out?~~ **Yes** (owner, 2026-12-05). Done; see the rollout entry below.
- ~~Is calculator history stored or private?~~ **Private** (owner, 2026-12-05). History stays on the candidate's device and is never sent. It reaches the examiner only if the candidate inserts a line into Working out. The component header now reads "History · private to you".
- Is the calculator type tied to the plan? (Still open.)

### Rollout (2026-12-05)
- **Policy:** Section B (Forces, Q11–20) is the scientific-calculator section. Sections A (Q1–10) and C (Q21–30) don't allow a calculator.
- **Web:** every exam screen's navigator now shows the section rule.
  - The header Calculator button was removed on the A and C screens: WC2, WC3, WC8, WC9, WC11, WC12 and WC13 (WC28 already had none).
  - The B screens keep it: WC1, WC5, WC6, WC10, WC17–WC20, WC23, WC24, WC26 and WC27.
  - The lobby rules (WC15 and CM13) state the calculator rule for each section.
- **Mobile:** each screen's section label now states its policy ("B · Calculator" / "A · No calculator"), worked out from its question number. A Calculator button was added to the action bar of CM3 (Q16); CM18 and CM19 already had one.
  - CM2 (Q17, Section B) has the decimal keypad open and no action bar. The calculator is reachable once the keypad closes. A keypad-accessory button is a possible follow-up.

## Session 4 — W7 examiner question editors (2026-12-05)
Section W7 (label y = 14700). Each frame is a copy of E2's question-builder layout: outline | editor card | properties, plus a short note under it.
- **Row 1 (y = 14760):**
  - E5 Section settings · calculator dialog `166:1311`
  - E6 Numeric with working `166:1835`: require working, method marks, unit, tolerance
  - E7 True / False `166:2387`
  - E8 Multiple select · images `166:2909`
  - E9 Type answer `166:3451`
  - E10 Broad · rubric `166:3988`
- **Row 2 (y = 15880):**
  - E11 Ordering `169:1443`
  - E12 Markup · answer zones `169:2006`
  - E13 Slider · numeric `169:2540`
  - E14 Audio response `169:3078`
  - E15 Say the word `169:3601`
  - E16 Poll · not graded `169:4122`
- **Supporting changes:**
  - W0 Input Default value is now foreground, so filled values no longer read as placeholders.
  - Empty label and helper text in the inputs is hidden.
- **Honesty notes in the screens:** no automatic speech scoring is claimed (E14, E15), and polls are 0 marks and anonymous (E16).
- **Checks:** every frame checked by screenshot. In the spec audit, 3-way segmented controls in E5, E6 and E11 had fractional widths; these were fixed to whole even widths. Nothing else was flagged.
- **Next:**
  - Question bank
  - Import review and Google Forms connect
  - Candidates & groups
  - Schedule & publish
  - Live monitoring
  - Marking (rubric, audio, working with method marks)
  - Results & export
  - Org settings
  - Onboarding
  - Empty, loading and error states

### Sample content swap (2026-12-05, owner request)
The off-subject sample questions were replaced with maths and mechanics questions, so every screen fits "Applied Maths · Mock exam 3".

| Question | Before | After |
|---|---|---|
| Q3 | bike-share | Constant velocity → no resultant force (True / False) |
| Q7 | Renewables | Vector quantities: Velocity, Mass, Force, Temperature/Acceleration, with new icons |
| Q8 | Organelle | SI unit of force: Newton |
| Q9 / CM8 | Mitosis | Order these speeds, slowest first |
| Q16 | Fire exit | Beam pivot. The floor plan was replaced by a beam diagram with 40 N and 60 N loads and a 0–10 m scale. The zone at 6 m scores; the midpoint (5 m) is a common wrong answer. |
| Q22 / CM10 | Sky | Estimate a cliff's height by dropping a stone |
| Q24 | Photosynthesis | Say "perpendicular" |
| Q21 / Q25 | Bike-share report | Criticise the linear stopping-distance model. Uses the Highway Code stopping distances (12 / 36 / 96 m). |

Applied on the web screens (WC2, WC4, WC5, WC8, WC9, WC11, WC12, WC25, WC28), mobile (CM1, CM3, CM6, CM7, CM8, CM10, CM11) and the editors (E7–E16).

## W8 — Question bank (2026-12-05)
Label at y = 17100; frames at y = 17160.
- **E17 Question bank** `178:1558`:
  - Tabs by section, search, and Type and Tag filters.
  - The table shows question, author, type, marks, tags, "Used in" and "Updated".
  - Problems that block publishing are flagged in the row (e.g. "Alt text missing").
  - Selected rows get a bulk bar: Add to exam / Move / Tag / Delete.
  - Pagination.
- **E18 Add from question bank** `179:1599`: a dialog over the builder.
  - Results are scoped to the section being edited.
  - Questions already in the exam are shown but disabled.
  - Questions are copied into the exam, and the section's calculator rule is stated.
  - The footer shows the selected count and marks.
- **Checks:** both screens checked by screenshot; the spec audit found nothing.
- **Next:** import review and import complete, then connecting Google Forms.

### Mobile numbering aligned to web (2026-12-05, owner request)
The web numbering is now the reference for every question number:
- **Section A:** Q3 True/False, Q7 multi-select, Q8 type answer, Q9 ordering.
- **Section B:** Q14 multiple choice, Q15 short numeric, Q16 markup, Q17 slider, Q18 numeric with working.
- **Section C:** Q22 audio, Q24 say the word, Q25 broad, Q30 poll.

| Screens | Change |
|---|---|
| CM1 | Q6 → Q3 |
| CM2 | Q17 → Q15 |
| CM6 | Q21 → Q25 |
| CM7 | Q6 → Q7 |
| CM8 | Q7 → Q9 |
| CM10 | Q21 → Q22 |
| CM18 / CM19 / WC27 | Q14 → Q18. In the WC27 navigator, the "current" cell moved from 14 to 18. |
| CM5 / CM14 / CM15 / CM17 | Became Q14 in Section B (calculator), so each got the Calculator button in its action bar. CM15's "edits not included" now refers to Q14. |
| CM9 | Became the Q17 g-estimate slider: 0–20 m/s², step 0.1, value 9.8, Section B, plus a Calculator button. |
| CM12 | Poll wording now matches WC13. |
| CM4 | Map shows Section B as Q11–20 (cells 9 and 10 removed). Counts: A 10/10, B 6/10, and 6 answered, 1 flagged, 3 not answered. |

Fixes also made in this pass:
- WC3 ordering: the leftover "design process" content is replaced with the speeds question; four items.
- WC7 review: section names are now Mechanics, Forces and Written.

### W8 continued — Import (2026-12-05)
- **E19 Import · choose source** `183:1632`: a dialog over the bank.
  - Sources: Google Forms (selected and connected, read-only), Spreadsheet, Another exam, Word/PDF.
  - A form picker shows the question count and whether the form has an answer key.
  - "Import into" picks the destination.
  - Notes that respondents' answers are never read.
- **E20 Import review** `184:1677`:
  - Each source question is shown with its Google Forms type, what it becomes here, marks and status.
  - Statuses are Ready, Needs a fix (with a Fix button) or Skipped (with the reason).
  - An alert flags images that were copied without alt text.
  - "Import 17 questions" excludes the skipped question.
- **E21 Import complete** `185:1726`:
  - Counts: 14 ready, 3 drafts to fix, 1 skipped.
  - A "needs attention" list with Fix buttons, and a downloadable CSV report.
  - Next steps: View in bank, or Add to an exam.
  - Confirms the source form was not changed.
- **Checks:**
  - Every screen checked by screenshot.
  - The spec audit found fractional widths on the E21 stat cards and CM4 tabs; both were fixed. The only other flags were status-bar padding inside the iOS kit, which is an allowed exception.
- **Next:** Candidates & groups (invite, CSV, accommodations).

## W9 — Candidates & groups (2026-12-05)
Label at y = 18300; frames at y = 18360. The sidebar's active item is Candidates. All names and emails are invented samples on `.example` domains.
- **E22 Candidates** `188:1735`:
  - Tabs: People, Groups, Invited, Archived. Search, plus Group and Accommodations filters.
  - Rows show name and email, group badges, and accommodation labels (the label only, never a reason).
  - Each row has the last exam score and a status: Active, Invite sent, or Email bounced.
  - Selecting rows opens a bulk bar: Add to group, Assign exam, Resend invite, Archive.
- **E23 Invite candidates** `189:1777`:
  - A method switch: Email addresses, Join link or Upload CSV.
  - The email chip input marks an invalid address in place, with the reason.
  - Group select, plus an optional exam to assign.
  - A preview of the exact email; sign-in is by a one-time link that expires after 7 days.
  - Footer: "3 ready · 1 to fix".
- **E24 Upload candidates (CSV)** `190:1822`:
  - Shows the file, then column mapping with an example value per column. Notes are set to "Don't import", with a warning about sensitive details.
  - Row checks: 31 new, 2 already candidates (added to the group, details unchanged), 1 invalid with its row number.
  - Includes a template download.
- **E25 Candidate · accommodations** `191:1871`: a side panel opened from a candidate row.
  - Extra time options (None, +25%, +50%, +100%), with the effect stated: "1 h 30 min becomes 2 h 15 min".
  - Switches: rest breaks, screen reader mode, read aloud, larger text, no webcam required.
  - A note: record the adjustment only, never the reason.
  - Shows which exam the settings apply to. Changes are logged.
- **E26 Groups** `192:1922`:
  - Cards show size, how many people have accommodations (a count only) and the next exam, or "None scheduled".
  - One example group is marked private to its owner.
  - There is a dashed "New group" card.
- **Checks:**
  - Every screen checked by screenshot.
  - Spec audit: E25's extra-time options had fractional widths; fixed to 102 each. Nothing else was flagged.
  - The "Edit message" and "Download template" links were given 32 px targets.
- **Next:** Schedule & publish confirmation.

## W10 — Schedule & publish (2026-12-06)
Label at y = 19500; frames at y = 19560. "Publish exam" in the builder now opens a two-step publish page instead of publishing at once.
- **E27 Publish · schedule & assign** `195:1928`:
  - **When:** fixed start, open window or self-paced; date, start, duration (states the end time) and late entry. All times are shown with their time zone. An extra-time note gives the latest finish.
  - **Who:** group chips, a count of candidates and accommodations, and pending invites by name.
  - **Results:** a release setting plus a "show answers" switch.
  - **"Before you publish" checks panel:** a missing alt text on Q7 blocks publishing, with a Fix button and the reason. A pending invite is information only.
- **E28 Publish · confirm** `195:2417`:
  - All checks now pass.
  - A plain-words summary of When, Who, Questions (calculator in Section B only) and Results.
  - Options to email invitations now and send a reminder 24 hours before.
  - States what can still change before the start and that questions lock once it starts.
- **E29 Published · scheduled** `196:1978`:
  - A "Scheduled" badge and a published banner with a countdown.
  - A "What happens next" timeline: published, invites, reminder, lobby 08:45, start 09:00 with lock, end 10:30 or 11:15 with extra time, then marking.
  - A join link with Copy, invite status with Resend, and an explanation of what unpublishing does.
- **Checks:** every screen checked by screenshot; the spec audit found nothing.
- **Next:** Live monitoring.

## W11 — Live monitoring (2026-12-06)
Label at y = 20700; frames at y = 20760. Same exam (Applied Maths · Mock exam 3, Fri 13 Dec), shown at 09:42.
- **E30 Live monitor** `200:1986`:
  - Replaces the overview while the exam runs: "Live" badge, start/end times with extra-time finish and time zone, "Message candidates" and "End exam early".
  - Stats: in progress 59, needs attention 3, submitted 1, absent 2 (62 total), time left.
  - Candidate table sorted with needs-attention first: help requested, offline (timer paused), flagged. Each row shows accommodations as labels only, progress, time left and flags.
  - Activity feed with exact times, and Reply/Review actions on events that need one.
  - States that flags record events and decide nothing.
- **E31 Live · candidate detail** `201:1998`:
  - Side sheet for one candidate: status, progress, time left with real end time, connection.
  - Flags with times and durations; the candidate isn't told unless messaged.
  - Add time with presets, the new end time shown before applying, and a staff-only reason.
  - Message one candidate; pause timer; end attempt.
- **E32 Live · message candidates** `202:2023`:
  - Send to everyone sitting, a group or chosen people.
  - Optional link to one question (Q15), a character count and a preview of the candidate's banner. Timers keep running.
- **Checks:** every screen checked by screenshot. Spec audit: E31's sheet border took 1 px from the layout (479 px children); fixed by excluding the stroke from layout. Nothing else was flagged.
- **Next:** Marking (done, see W12).

## W12 — Marking (2026-12-06)
Label at y = 21900; frames at y = 21960 (x = 0, 1540, 3080, 4620, 6160). The exam has ended: 60 candidates sat and 2 were absent.
- **E33 Marking overview** `204:2039`:
  - Stats: 23 questions auto-marked (plus 1 poll, not graded); 169 of 360 answers left to mark by a person; 191 marked by 2 markers; 6 moderation samples ready (Q25); results not released.
  - Table of the six questions a person marks (Q18, Q21, Q22, Q24, Q25, Q28): progress, assigned marker, and Continue/Start/Done.
  - Setup: hide names while marking, one question at a time, second marker on a 10% sample, results released after moderation.
  - "Auto-marked · worth a look": Q8 near-miss spellings; Q15 answers just off 10 cm.
- **E34 Mark · broad with rubric** `205:2052`, Q25:
  - Anonymised candidate (K-17) with Previous/Skip.
  - Question and source link, answer with word count.
  - Rubric scored per criterion with one tap (0–3), a running total of 6/8, optional feedback, "Flag for 2nd marker" and "Save & next", plus keyboard shortcuts.
- **E35 Mark · working with method marks** `206:2057`, Q18:
  - Working out shown next to the final answer. Lines can be tagged (M1, slip); tags are seen only by markers.
  - M1 + M1 awarded. The answer mark (0/2, 154 N is outside 143–145) is set automatically from the answer box; overriding it asks for a logged reason.
  - Rough work is never shown.
- **E36 Mark · audio response** `207:2067`, Q22:
  - Player with waveform, back 5 s and a speed control. Timestamped notes jump to a moment in the recording.
  - Rubric 4/5. No automatic transcript or speech scoring is claimed.
- **E37 Moderation** `208:2079`, Q25:
  - Blind second-marking sample of 6 with a 1-mark tolerance: 2 agreed, 2 within tolerance, 2 need a decision.
  - The decision panel compares criteria side by side and shows both markers' notes. The final mark is Keep / Use / Agree, with a logged reason.
- **Checks:**
  - Every screen checked by screenshot.
  - Spec audit found nothing.
  - Fixed during review: E33's "Review" buttons overflowed their rows; the auto-marked count corrected from 24 to 23; Q28 added to the marking list.
- **Next:** Results & analytics, and the export dialog.

## W13 — Results & export (2026-12-06)
Label at y = 23100; frames at y = 23160 (x = 0, 1540, 3080, 4620). Results released Mon 16 Dec, 16:00. Tabs: Overview, By question, By candidate. All figures are sample design data.
- **E38 Results · overview** `210:2095`:
  - Average 38.5/60 (64%), middle score 39, highest 58, lowest 17, 2 not sat.
  - Score-spread histogram in 6-mark bands (60 candidates). The band holding the average is green; the rest are neutral grey at 4.8:1 contrast.
  - Section averages: A 72%, B 61%, C 58%.
  - "Questions worth a second look": Q16, most pins at the beam centre; Q9 doesn't separate stronger from weaker candidates.
  - Q30 poll answers shown separately, not graded.
- **E39 Results · by question** `211:2100`:
  - Every graded question, sorted lowest score first: average score with bar, "Separates" (Good/Weak, explained in plain words instead of a statistics term), and the most common wrong answer with how many gave it.
  - Section, type and sort filters.
- **E40 Results · by candidate** `212:2113`:
  - Names shown again after release: total with bar, section A/B/C percentages, and whether the candidate opened their result.
  - Selecting rows switches the toolbar to "2 selected · Export selected".
- **E41 Export results** `213:2142`:
  - Who: selected 2, everyone, or a group.
  - Format cards: Excel (a sheet per section plus analysis), PDF report (a page per candidate), CSV (scores only).
  - Include checklist, "Replace names with codes" and file name.
  - Accommodations are never exported. Exports are logged and the link expires after 24 hours.
- **Checks:**
  - Every screen checked by screenshot.
  - Spec audit found nothing.
  - Fixed during review: the histogram's pale bars were too faint (below 3:1) and are now grey; E41's format cards were made equal height.
- **Next:** Organisation settings: members and roles, branding, billing and plans, integrations.

## W14 — Organisation settings (2026-12-06)
Label at y = 24300; frames at y = 24360 (x = 0, 1540, 3080, 4620, 6160). Shared settings layout: a page title plus a left settings menu (Organisation, Members, Branding · Enterprise, Billing & plan, Integrations, Security & data · Enterprise). Plan features come from PRODUCT_BRIEF.md. Pricing is still TBD there, so prices show as "Price to be confirmed".
- **E42 Members & roles** `214:2191`:
  - Seat meter: 4 of 10 used, including 1 pending invite; reviewers don't use a seat.
  - Members table:
    - N. Hale, Owner.
    - R. Ahmed (you), Admin. This matches the sidebar's "Examiner · Admin"; you can't change your own role.
    - M. Osei, Examiner, Year 12 A/B.
    - J. Patel, Reviewer, second marking only.
    - A pending invite with Resend.
  - "What each role can do" panel. Owner and Admin both manage billing and members, per the brief; only the Owner can transfer or delete the organisation.
- **E43 Invite members** `215:2192`:
  - Email chips (paste a list).
  - Role cards for Admin, Examiner and Reviewer, each saying whether it uses a seat. Owner isn't offered.
  - Which exams they can work on.
  - The footer states the seat count after sending.
- **E44 Branding** `216:2196`:
  - Enterprise feature shown on Educational as "try it, save a draft, upgrade to apply".
  - Logo, name candidates see, brand colour with a live white-text contrast check (#0F766E teal = 5.4:1, calculated; was #0F4C81 navy, changed 2026-12-06), exam link domain, email sender name, hide "Powered by Markwell".
  - Live candidate preview.
  - Accessibility settings, timers and warnings keep Markwell's colours.
- **E45 Billing & plan** `217:2212`:
  - Current plan (Educational, yearly).
  - Usage meters: candidates this month 412 of 500 (shown in the warning colour above 80%), and seats.
  - Three equal-height plan cards with features from the brief.
  - Payment method and invoice email.
- **E46 Integrations** `218:2219`:
  - Google Forms is connected: read-only, with the account and last use shown.
  - Single sign-on, API and webhooks, and audit log export are shown with an "Enterprise" badge, not hidden.
  - "Request an integration" link.
  - The sidebar's own "Integrations" item is the active one on this screen.
- **Checks:**
  - Every screen checked by screenshot.
  - Spec audit: the integration cards were 435 px wide and are now 434 px with a 26 px gap. Nothing else was flagged.
  - E45's plan cards were clipped at first and were re-measured.
- **Next:** Onboarding (sign up, choose a plan, create the organisation), then empty, loading and error states.

## W15 — Onboarding (2026-12-06)

- **Placement:** label `221:2229` at y = 25500; frames at y = 25560, x = 0 / 1540 / 3080 / 4620 / 6160.
- **Shell:** setup happens before the app, so E47–E50 are full-width 1440×900 screens without the sidebar. E48–E50 share a top bar (product logo, four-step stepper Account → Plan → Organisation → Team, signed-in email, Sign out) and a footer bar with Back and one filled Continue button. The person setting up is N. Hale, who becomes the Owner.
- **E47 Sign up** `221:2230`:
  - Continue with Google, or full name, work email (nadia.hale@brightpath.example) and password, with the rule ("At least 12 characters") shown up front.
  - Terms and Privacy checkbox, Create account, Sign in link.
  - Right panel lists the four setup steps and says candidates never need an account.
- **E48 Choose a plan** `222:2246`:
  - Personal, Educational and Enterprise cards with features from the brief, equal height (526).
  - Every card says "Price to be confirmed". Seat and candidate limits are not given; a line says they're still to be confirmed.
  - Educational is selected (radio + 2 px green border), matching Brightpath Coaching.
- **E49 Create organisation** `224:2252`:
  - Organisation name (required), type as three icon cards (tutoring/coaching, school/university, company/recruiter; said not to limit the plan), country, time zone (Europe/London), optional logo upload.
  - Live "What candidates see" preview on a sample exam, labelled as a preview.
- **E50 Invite your team** `225:2261`:
  - Email + role rows for R. Ahmed (Admin), M. Osei (Examiner), J. Patel (Reviewer) and one empty row; Add another; paste-a-list tip.
  - "What each role can do" panel; 3 seats used, including the Owner (reviewers don't use a seat, as in E42), with no limit stated.
  - Skip for now (ghost) next to "Send 3 invites and finish".
- **E51 Getting started** `226:2265`:
  - Cloned app shell, Overview active, profile N. Hale · Owner.
  - Checklist: 2 of 6 done (organisation, team), then Build your first exam (the one filled button), Add candidates, Check proctoring settings, Schedule and send the link (unlocks after the first exam).
  - Side column: Educational plan with "Price to be confirmed", seats and candidates this month; pending invites with Manage members.
- **Checks:**
  - Every screen checked by screenshot. Fixes: E47 form column didn't fill the height; E49 selects were too narrow; E48 Enterprise audience line wrapped and was shortened; E51 progress bar width.
  - Spec audit: one flag (a 1 px spacer height in E50), fixed. Nothing else flagged.
  - Not tested with users or assistive technology. Contrast not tool-audited.
- **Open:** whether sign up needs email verification before the plan step; whether Enterprise should be "contact sales" instead of self-serve; real plan limits and prices.
- **Next:** Empty, loading and error states.

## W16 — Empty, loading & error states (2026-12-06)

- **Placement:** label `230:2276` at y = 26700; frames at y = 26760, x = 0 / 1540 / 3080 / 4620 / 6160. E52–E53 reuse the first-run shell (N. Hale, Owner); E54–E56 reuse the settings shell (R. Ahmed, Admin). The sidebar's active item matches each page.
- **E52 Exams · empty** `230:2277`: "No exams yet" with one sentence on what to do. Create exam (the only filled button; the header copy is hidden while empty) and Import questions, with supported sources listed.
- **E53 Exams · loading** `230:2466`: real title, Create exam and column headings; filters and six table rows as skeletons shaped like the real data. "Loading exams…" status. Rules: skeletons only after 300 ms, announced once, no animation with reduced motion.
- **E54 Candidates · no matches** `231:2279`: search "Okafur" + filter "Class: Year 12 A", "0 results". The message repeats both, suggests "Okafor", and offers Search all classes and Clear filters. Add candidates stays the primary action.
- **E55 Results · couldn't load** `231:2571`: breadcrumb and title stay; the content area shows what happened, that saved marks and answers aren't affected, Try again (primary) and Back, plus a copyable error reference (placeholder format `MW-RES-5023`).
- **E56 Settings · form errors** `231:2840`: Organisation settings after Save with two errors. An error summary with links to each field, Input components in the Error state with fix-it messages, entered text kept.
- **Checks:**
  - Every screen checked by screenshot. One fix: the E54 suggestion's "?" was spaced away from the link.
  - Spec audit: nothing flagged across E52–E56.
  - Not tested with users or assistive technology. Destructive-on-soft contrast is calculated, not tool-audited.
- **Open:** whether search should offer spelling suggestions (needs engineering input); the real error-reference format; offline and session-expired states are not designed yet (candidate offline handling exists in W11).
- **Next:** decide the open questions (product name, dark mode, examiner tablet view, calculator per plan, onboarding questions), then prototype links.

## Page sorted by device and user flow (2026-12-06)

At the owner's request, every frame on **Final Design** was re-laid out by device type, then in user-flow order. Frame names, node IDs and contents are unchanged; only positions moved. W0 (components) stays at y = 1100. The old row labels (W1–W16, M2–M3) were removed and replaced with device headings (30 px) and numbered flow rows (20 px), each with an "Originally W…" note so the progress log above still traces.

| Device (heading y) | Flow rows, in order |
|---|---|
| **Candidate · Web** (2100) | 1 Before the exam: WC14 home → WC15 lobby → WC16 waiting room → WC26 accessibility · 2 Answering: WC1, WC2, WC8, WC9, WC10, WC3, WC5, WC4, WC11, WC12, WC13, WC27, WC28 (wraps after 7) · 3 During: WC6 question map, WC17 offline, WC23 proctoring prompt, WC18 5-min warning, WC24 exit confirm · 4 Finishing: WC7 review → WC19 time's up → WC20 submitting → WC21 received / WC22 couldn't confirm → WC25 results |
| **Candidate · Mobile** (≈ 8430) | 1 Before: CM13 lobby · 2 Answering: CM5, CM7, CM1, CM2, CM9, CM8, CM3, CM6, CM10, CM11, CM12, CM18, CM19 · 3 During: CM4 question map, CM14 offline, CM17 leave confirm · 4 Finishing: CM15 time's up, CM16 received |
| **Examiner · Web** (≈ 13140) | 1 Onboarding E47–E51 · 2 Exams list & builder: E52, E53, W2 section (E1–E4), E2 with type picker open (`136:4219`, previously hidden behind WC9) · 3 Writing questions E5–E16 (wraps after 6) · 4 Question bank & import E17–E21 · 5 Candidates E22–E26, E54 · 6 Publish E27–E29 · 7 Live monitoring E30–E32 · 8 Marking E33–E37 · 9 Results E38–E41, E55 · 10 Settings E42–E46, E56 |

- Columns step 1540 px on web, 480 px on mobile; all positions even. An overlap check found no overlapping frames or labels.
- `136:4219` (a second "Web · E2 · Question builder" with the question-type popover open) was found overlapping WC9; it now sits after the W2 section as its own state.
- **Next:** prototype links (done, see below).

## Prototype links (2026-12-06)

Wired directly on the Final Design frames, so the prototype always shows the current design (no duplicate screens). Each click target is the button or row itself; the screen's title and annotation travel with it in Present mode, which suits a design review. Transitions are instant.

**Flows** (Present → choose a flow):
| Flow | Starts at | Path |
|---|---|---|
| 1 Candidate web — sit an exam | WC14 home | Go to lobby → WC15 → Start exam → WC16 (auto, 3 s) → WC1 → Next question through WC2, WC8, WC9, WC10, WC27, WC28, WC3, WC5, WC4, WC11, WC12, WC13 → Review & submit → WC7 → Submit exam → WC20 (auto, 2 s) → WC21 → Back to my exams. Previous = Back; Question map → WC6; home also opens WC21 receipt and WC25 results |
| 1b Candidate web — interruptions & states | WC17 | Auto-advances every 4 s: offline → 5-minute warning → proctoring prompt → exit confirm → accessibility → time's up → couldn't confirm. Each screen's own buttons still work |
| 2 Candidate mobile — sit an exam | CM13 lobby | Start exam → CM5 → Next question through CM7, CM1, CM2, CM9, CM18, CM8, CM3, CM6, CM10, CM11, CM12 → Review & submit → CM16. Tapping "Question 14 of 30" on CM5 opens the CM4 map. CM2 and CM6 show keyboards with no Next button, so they auto-advance after 3 s |
| 2b Candidate mobile — calculator & states | CM19 | Auto-advances: calculator sheet → offline → leave confirm → time's up |
| 3 Examiner — onboarding | E47 | E47 → E48 → E49 → E50 → E51; E51's checklist opens the builder, candidates, proctoring settings, billing and members |
| 4 Examiner — build & publish | E1 | New exam → E2; + Add question → type picker (`136:4219`) → each editor E6–E16; outline items open their editors; Section B → E5 → E6; Publish exam → E27 → E28 → E29; Preview as candidate → WC1. Import: E19 (Google Forms) → E20 → E21, or Spreadsheet → E3 mapping → E20; question bank E17 ↔ E18 |
| 5 Examiner — candidates | E22 | Invite → E23, Upload CSV → E24, Amara Okafor → E25, Groups → E26 |
| 6 Examiner — exam day & marking | E30 | Review → E31, Message candidates → E32; marking E33 → E34 → E35 → E36 → E37 → Finish moderation → E38 |
| 7 Examiner — results & export | E38 | Tabs E38 / E39 / E40, Export → E41 |
| 8 Examiner — settings | E42 | Settings menu links E42–E46 and Organisation → E56; Invite members → E43 |
| 9 Examiner — empty, loading & error states | E52 | Auto-advances: empty → loading → no matches → couldn't load |

- The examiner sidebar works on every examiner screen: Overview and Exams → E1, Question bank → E17, Candidates → E22, Results & exports → E38, Proctoring → E30, Integrations → E46, Settings → E42.
- Dialog cancel buttons use Back.
- **Checks:** 652 click or timer sources; every destination exists. Every frame on the page can be reached from a flow start. Not click-tested in Figma's Present view from this session.
- **Gaps:** there's no mobile review screen, so mobile "Review & submit" jumps to the receipt (CM16). No mobile candidate home, so "Back to my exams" returns to the lobby (CM13). The state tours are timed walkthroughs, not real triggers. One hotspot (a table cell in a results row) is 16 px tall.

## Mobile review screen and candidate home (2026-12-06)

Two new candidate mobile screens (402×874), built from CM16's device frame and CM4's exam header so they match the existing mobile set.

- **CM21 Candidate home** `241:2420`, placed first in Candidate · Mobile row 1 (CM13 moved one column right):
  - Brightpath Coaching · Candidate portal, account button (44 px).
  - "My exams" with the next exam as one highlighted card: "Opens in 12 min", Applied Maths · Mock exam 3, Today 09:00–10:30 · 30 questions · 90 min, Webcam + tab focus, and Go to lobby (the only filled button).
  - Upcoming (Physics Chapter 4 test, Chemistry quiz 8, both Scheduled) and Past (Essay set B being marked, with Receipt; Chemistry quiz 7 with results released, View results). Same content as WC14.
- **CM20 Review & submit** `241:2303`, placed first in Candidate · Mobile row 4 (CM15 and CM16 moved right):
  - Header "Review & submit" with 00:04:58 left (as WC7).
  - Equal tiles: 28 answered, 2 flagged, 2 not answered; "All answers are saved".
  - "Needs attention" rows (64 px): Q12 flagged, Q18 not answered, Q28 flagged, Q30 not answered (poll, not marked).
  - Irreversibility note; Keep working (outline) and Submit exam (filled).
- **Prototype:** flow 2 now starts at CM21. CM21 Go to lobby → CM13; Receipt → CM16. CM4 and CM12 "Review & submit" → CM20. CM20 Submit exam → CM16, Keep working → Back, each attention row → CM5 (the one designed mobile question, standing in for Q12/18/28/30). CM16 "Back to my exams" and CM17 "Leave exam" → CM21.
- **Checks:** both screens screenshot-checked. Fixes: CM20 header still read "Question 16 of 30"; tiles were uneven and 77 px high (now 78); two CM21 lines wrapped and were shortened. Spec audit of both bodies and action bars: nothing flagged; all targets 44 px or more.
- **Still open:** no mobile "submitting" screen (Submit exam goes straight to the receipt) and no mobile results screen (View results isn't linked). **Inconsistency found:** WC7 (web review) shows section counts 8/8, 11/12 and 9/10, while WC1 and CM4 use three sections of 10. CM20 follows the sections of 10 (A 10/10, B 9/10, C 9/10). WC7 wasn't changed.

## Mobile submitting and results (2026-12-06)

- **CM22 Submitting** `244:2337` (Candidate · Mobile row 4, after CM20; CM15, CM16 moved right): exam header without the exit button or question-map chevron, so nothing can be tapped. Spinner, "Submitting your exam…", "Please keep this app open…", "28 of 30 answered · 2 flagged". No buttons, as on WC20. Same rule: a receipt shows only after the server confirms; if no confirmation arrives in 20 s the candidate goes to "couldn't confirm" (web WC22; no mobile version yet).
- **CM23 Results** `244:2430` (end of row 4): back to My exams (44 px), "Your results", Applied Maths · Mock exam 3, released Mon 16 Dec · marked by R. Ahmed. Score card 46 / 60 · 77% · Pass, with pass mark 60% and time used 1:21:40. By question: Q14 Correct 2/2, Q16 Incorrect 0/3, Q21 Partly 5/8, with each result in words as well as badge colour. "All 30 questions" and "Download PDF" (outline; no filled button needed).
- **Prototype:** CM20 Submit exam → CM22 → (2 s) → CM16 receipt. CM21 View results → CM23; back → CM21.
- **Checks:** both screenshot-checked; spec audit found nothing; all targets 44 px or more.
- **Inconsistency found:** WC25 (web results) says "Released Fri 13 Dec", but the examiner side (W13) releases results Mon 16 Dec 16:00. CM23 uses Mon 16 Dec; WC25 wasn't changed. WC25's Q24 row has no marks, so CM23 shows only Q14, Q16 and Q21.
- **Still missing on mobile:** a "couldn't confirm submission" screen.

## Branding sample colour (2026-12-06)

- At the owner's request, E44's sample brand colour changed from navy #0F4C81 to teal **#0F766E** (Tailwind teal-700), so it sits closer to the rest of the design while still reading as the organisation's colour, not Markwell's green.
- Changed: the colour field value, swatch, logo tile, preview header and the preview's "Enter lobby" button (5 fills, all on E44; no other screen used the old colour).
- White text on #0F766E: **5.47:1** (calculated with the WCAG formula, not tool-audited), shown on screen as "5.4:1" (rounded down so it never overstates). Still passes 4.5:1 for normal text.
- Logo initials changed from "BC" to "B" (logo tile and preview bar) to match the sidebar. The light-blue Enterprise banner is the standard info alert and was not changed.
- Fix: the four brand-colour fills (logo tile, swatch, preview bar, preview button) had become bound to the theme `primary` (Markwell green) variable, so they showed green while the field read #0F766E. Cause unknown (a later edit or the old binding). They are now plain, unbound #0F766E fills so they can't follow the theme, and the "B" in the preview bar tile is teal too.

## Remaining mobile screens (2026-12-06)

These six screens complete the candidate mobile set: every candidate web screen (WC1–WC28) now has a mobile version. Each is 402×874 and built from existing mobile screens (CM13, CM17, CM22), so the header, progress bar and action bar match.

| Screen | Node | Place | Web match | Content |
|---|---|---|---|---|
| CM24 Waiting room | `251:2369` | Row 1, after CM13 | WC16 | "You're all set", "The exam opens in 02:14", "Keep this app open. The exam starts by itself at 09:00". System check passed / Consent given · 08:46 / Camera on. No buttons, like WC16. |
| CM25 Accessibility settings | `251:2462` | Row 3 | WC26 | Bottom sheet over the question. Text size 100–200% (44 px segments). Switches: high contrast, reduce motion, dyslexia-friendly spacing, read aloud. "Extra time: +25% applied" is read-only. Done is the only filled button. |
| CM26 Non-calculator section | `251:2579` | Row 2, after CM19 | WC28 | Question 8 of 30, "A · No calculator", type-answer question (Newton). The calculator button is removed from the action bar, not disabled, and the Next button widens to fill the space. |
| CM27 5-minute warning | `251:2681` | Row 3 | WC18 | Amber timer chip 04:58 (same fills as WC18), toast "5 minutes left · Your answers save as you go." with Review flagged (outline). |
| CM28 Switched apps | `251:2766` | Row 3 | WC23 | Neutral sheet: "You switched apps. We noted this at 10:12:04 and your examiner can see it. The timer kept running. Your answers are saved." "This is the 1st time…". One button: Back to the exam. |
| CM29 Couldn't confirm submission | `251:2864` | Row 4, end | WC22 | "We couldn't confirm your submission". What we know: 28 answers saved, last at 10:29:41; no reply yet on the final submit. Auto-check every 15 s. Check again (filled) and Contact Brightpath (outline). |

- **Where accessibility opens on mobile:** the exam header has no room for another button, so an "Accessibility" outline button was added to the question-map sheet (CM4), above Review & submit. This is the only change to an existing screen.
- **Prototype:**
  - CM13 Start exam → CM24 → (3 s) → CM5.
  - CM4 Accessibility → CM25; Done and Close → CM5.
  - New flow **2c**: CM26 Next question → CM27 → (4 s) → CM28 → Back to the exam → CM5. CM27 Review flagged → CM4.
  - New flow **2d**: CM29 Check again → CM16. Contact Brightpath isn't linked (no screen for it).
  - CM22 still auto-advances to the receipt (a frame can only have one timer), so CM29 is reached from its own flow start.
- **Fixes during the build:**
  - Clones of CM17 and CM22 carried those screens' timers (to CM15 and CM16); these were cleared or replaced.
  - The toast's second line was cut off; it now wraps.
  - A duplicate flow start on CM23 (named like flow 2, copied when CM23 was cloned from CM21) was removed.
- **Checks:**
  - All six screens and CM4 were screenshot-checked.
  - Spec audit (fonts at least 12 and even, line height auto, even padding, gaps and positions, click targets of 44 px or more): nothing flagged.
  - Not click-tested in Figma's Present view.
- **Still missing on both web and mobile:** invite link / sign-in, a "reconnecting" state and a 1-minute warning.

## Indigo palette (2026-12-20)

At the owner's request, the Final Design page now uses indigo as the primary colour, with green, red and amber kept for status only.

**How it was applied**
- The colour variables are shared with the **Concept** page (1,224 uses) and the **Thumbnail** page (636). Changing their values directly would have recoloured both.
- So the collection got a second mode, **Indigo**, and the Final Design page is set to it. Concept and Thumbnail stay on the original **Light** (green) mode. No other page uses these variables: checked V1, V2, Source, Source 2, Source 3 and Archive (0 uses each), and none of them was changed.

| Token | Light (concept, unchanged) | Indigo (Final Design) | Contrast (calculated, not tool-audited) |
|---|---|---|---|
| primary | #15803D | **#4338CA** | white on it 7.9:1 |
| primary-soft | #F0FDF4 | #EEF2FF | primary on it 7.07:1 |
| primary-soft-2 | #DCFCE7 | #E0E7FF | |
| primary-line | #16A34A | #6366F1 | 4.47:1 on white (non-text, needs 3:1) |
| primary-ink | #166534 | #3730A3 | 8.88:1 on primary-soft |
| ring | #16A34A | #6366F1 | 4.47:1 on white |
| foreground | #09090B | #0F172A (dark slate) | 17.85:1 on white |

- **New status tokens, the same in both modes:** success #15803D, success-soft #F0FDF4, success-ink #166534 (6.81:1 on success-soft), success-line #16A34A. destructive #B91C1C (6.47:1) and warning #B45309 (5.02:1) already matched the palette.

**Where each colour is used now**
- **Indigo:** buttons, active nav, selected answers, the question map's answered cells, progress bars and steppers, the timer's normal state, focus rings, and the editor's selected outline items. A selected answer during the exam is indigo, not green, so it can't read as "correct" before results.
- **Green (success):**
  - "Saved" / "✓ Saved" / "All changes saved" / "Recording saved".
  - Correct-answer markers in the editors, method marks (M1 ✓) in marking, "Ready" in import validation.
  - The receipt and time's-up icons, the waiting-room checks, and "28 answers were saved" on couldn't-confirm.
  - Every Success badge and alert.
- **Changes to existing items:**
  - The Badge (`118:215`) and Alert (`141:403`) Success variants now use the success tokens.
  - The mobile Badge component lives on the Concept page, so it wasn't edited; its 18 Success instances on Final Design were overridden instead.
  - 179 hard-coded green icon strokes are now bound to primary or primary-ink (they had been typed in directly). 138 success uses moved to the success tokens. No hard-coded green is left on the page.
- **Sample brand colour (E44):** teal is now part of the palette (practice and learning accents), so the sample organisation colour moved from teal #0F766E to plum **#86198F** (white text 8.24:1, shown as "8.2:1"). Changed: 5 fills, the colour field and the contrast note.
- **Annotations updated:** W0 theme note and title, WC1 ("turns light indigo with a check"), E48 ("2 px indigo border").

**Checks**
- Screenshot-checked WC1, E1, E44, CM5 and CM16.
- Script check: no "saved / correct / passed / received" text left in indigo, and no hard-coded greens left.
- Two misclassifications were caught and fixed: WC12's record button had turned green, and so had the mobile progress bars. Both are indigo again.

**Not done**
- **Page background:** the palette's soft grey #F8FAFC wasn't applied. The `background` token (white) is also used by inputs, outline buttons and cards. Making page canvases grey needs a separate pass on the app frames.
- **Teal:** there's no practice or learning mode in Markwell yet, so teal isn't used anywhere.
- **Not checked:** the Concept and Thumbnail pages weren't screenshot-checked after the change (their mode is unchanged). Not checked with an accessibility tool.

### Palette follow-up: mixed colours (2026-12-20)

- **E44 branding:** the logo tile, swatch, preview bar, its "B" and the preview's Enter lobby button were bound to `color/primary` from the old **Aurora / Theme** collection (#4A4AE8). Meanwhile the field read #86198F and Markwell uses #4338CA, so three colours were mixed. How the Aurora binding got there is unknown. At the owner's choice, all five now use Markwell `primary` (#4338CA). The field reads #4338CA and the note reads 7.9:1. These were the only nodes on Final Design bound to a variable outside the Markwell collection.
- **Green/indigo mixing:**
  - **Editor correct-answer rows (W2, E2, E5, E18):** these had a green fill inside an indigo focus outline, with an indigo tick box. The outline and tick box are now green, so the whole row reads "correct". A script check found no element left with both green and indigo colours.
- **Badges that only looked green because Success used to be the primary colour** are now indigo, since they aren't success states: Live (4), Opens in 12 min (2), Method marks / Marked · method marks (3), "2 marks" mark-scheme criteria (2), 31 new (1), Viewed (8).
- **Green is still used, on purpose, for:** saved, correct, complete, ready, uploaded, accepted, agreed, done, submitted, results released, active members, and passed system checks.
- The W2 section label was renamed from "white/green" to "white/indigo".

### Status colours now indigo too (2026-12-20)

- At the owner's request, nothing on Final Design is green any more. In the **Indigo** mode the success tokens now hold indigo: success #4338CA, success-soft #EEF2FF, success-ink #3730A3, success-line #6366F1. In **Light** mode (Concept page) they stay green.
- The success tokens stay separate from primary. If green status ever comes back, it's a four-value change, with no rebinding needed.
- **Saved, correct and complete states** now share the primary colour, so they rely on their words and ✓ icons ("✓ Saved", "Correct", "Submission received"), never colour alone. Incorrect stays red (#B91C1C) and flagged/partly stays amber (#B45309), so results still show three distinct states with text labels.
- **Checks:**
  - Script check: no hard-coded green fills left on Final Design.
  - Screenshot-checked CM5, CM16 and WC25.
  - The W0 theme note was updated.

### Soft grey page background (2026-12-20)

- New token **page-background**: #F8FAFC in the Indigo mode, #FFFFFF in Light (so the Concept page is unchanged). Only used for page canvases. `background` (white) stays the token for inputs, outline buttons and cards, so those now read as white surfaces on grey.
- **Applied to:**
  - **Examiner web:** the Main area (top bar and body) of all 53 sidebar screens, including the E52–E56 states. The sidebar keeps its muted fill.
  - **Candidate web, outside the exam:** the Main area of WC14 home, WC15 lobby, WC16 waiting room, WC21 receipt, WC22 couldn't confirm and WC25 results.
  - **Candidate mobile, outside the exam:** CM21 home, CM23 results, CM13 lobby, CM24 waiting room, CM16 receipt, CM22 submitting and CM29 couldn't confirm.
- **Kept white on purpose:**
  - Exam screens (every question type, question map, calculator, warnings), so question areas stay white as the palette suggests.
  - Onboarding (E47–E51), a focused single-column flow.
- **Contrast on #F8FAFC** (calculated, not tool-audited): muted text #71717A 4.62:1, muted-strong 7.39:1, foreground 17.06:1, indigo 7.55:1, amber 4.8:1, red 6.18:1. All pass 4.5:1.
- **Checks:** screenshot-checked E1, E2, E22, WC14 and CM21. Not click-tested. Grey and muted (#F4F4F5) are close, so muted chips on the grey canvas (for example the E1 filter tabs) have less separation than on white. They still have text labels.

## Soft style on sparse screens (2026-12-20)

The owner flagged nine screens as too empty and asked for a slightly creative look with less white space. They approved redesigning these nine; nothing else changed. A Figma version named "Before soft redesign of 9 sparse screens" was saved first, so this can be rolled back.

**Style ingredients:** indigo-to-violet gradient hero or banner (#4338CA → #7C3AED) with soft white decor circles; cards with 16–24 px radius and a soft shadow instead of a border; tinted icon tiles (indigo, violet and blue tints); pill buttons on gradients. Teal accents were replaced with blue so the screens stay within the all-indigo rule. Exam mode (WC7) gets no gradient to stay calm. Each screen keeps one main action.

| Screen | What was added (no new data invented; everything reuses values already on these screens) |
|---|---|
| WC14 Candidate home | Greeting header, gradient next-exam hero, date tiles on upcoming/past rows, side rail (get-ready tips, activity counts, help card) |
| WC15 Lobby | Gradient banner with duration/questions/sections, soft rules and system-check cards, new Sections card (A 8, B 12 with calculator, C 10) |
| WC16 Waiting room | Full-height gradient countdown card; rail with exam at a glance, while-you-wait tips, help card |
| WC7 Review & submit | Tinted count cards, soft table and alert, question map rail (Q1–30 by section; Q12/Q28 flagged, Q18/Q30 not answered) |
| WC21 Submission received | Gradient success banner with reference, soft receipt, answers-by-section bars, three-step "what happens next" timeline, receipt tip |
| WC22 Couldn't confirm | Soft amber banner with "checking again every 15 s", saved-answers card with section bars, "what you can do" steps |
| WC25 Results | Gradient score card with a bar against the 60% pass mark, soft table, "marked by" and receipt cards |
| E47 Sign up | Gradient info panel with headline, a sample preview card, white setup steps |
| E52 Exams empty | Tinted hero empty state, three "ways to start" cards, a three-step "how it works" strip |

Checks run: one screenshot per screen after composition (and after each fix). Spec values follow the type scale 12/14/16/20/24/30; the existing 02:14 countdown size is kept as before. Contrast of white text on the gradient is not tool-audited. A login / sign-in screen is still missing and was not part of this change. Not done: click-testing in Present view, an accessibility-tool audit.

**Follow-up: remaining white space filled.** WC7 gains a "Before you submit" checklist (28 saved; Q12/Q28 flagged; Q18/Q30 not answered) and the question map now runs the full height. WC21 gains an "Exam monitoring" card (webcam photos kept 30 days, as agreed in the lobby; tab focus logged) and a help card with the reference. WC22 gains a compact exam strip, and its steps card stretches to the bottom. WC25 gains an "Up next" strip (Physics · Chapter 4 test, Tue 17 Dec 10:00, taken from WC14). Gaps were tightened so each screen's content fits the 900 px frame. Screenshots were checked after each change.

## Sign-in screens (2026-12-20)

The owner asked for the missing login screens. Five frames were added to Final Design in the soft style:

| Frame | Node | What it does |
|---|---|---|
| E57 · Sign in (examiner, web) | 288:2521 | Email + password or Google, "Forgot password?" next to the password, "Keep me signed in", link to create an account. Right panel tells candidates to use their invite link or code instead. |
| WC29 · Join exam (invite link) | 289:2534 | Candidate opens the invite link: email is fixed by the invite, they confirm their name and ask for a one-time code. Option: "I have an exam code". Gradient card shows the exam and what to prepare. |
| WC30 · Enter sign-in code | 289:2743 | Six code boxes (accept paste), expiry, resend timer, "Wrong email? Contact Brightpath". |
| CM30 · Join exam (mobile) | 290:2545 | Mobile version of WC29 with 48 px fields and 52 px buttons. |
| CM31 · Enter sign-in code (mobile) | 290:2641 | Mobile version of WC30. |

Prototype: E47 "Sign in" → E57; E57 "Create an account" → E47; E57 "Sign in" → E1 dashboard; WC29 → WC30 → WC14; CM30 → CM31 → CM21.

**Approved by the owner (2026-12-20):** passwordless candidate sign-in by one-time email code.

**Approved by the owner (2026-12-20), later the same day:** the 10-minute code expiry, the 30-second resend wait, and the sample candidate "Ayesha Khan" (ayesha.khan@student.example) behind the "AK" avatar. The exam-code entry screen was built afterwards (see below). Checks run: one screenshot per frame. Not done: click-testing in Present view, an accessibility-tool audit.

**Exam-code route (2026-12-20).** Added WC31 · Enter exam code (web, 292:2575) and CM32 · Enter exam code (mobile, 292:2724). The page carries Markwell branding until the code is recognised; then the matching exam and organiser appear under the field so the candidate can check it's the right one. Then they enter their email and get the same one-time code (WC30 / CM31). On web, the right panel explains where to find the code. Prototype: WC29 "I have an exam code" → WC31 → WC30; WC31 "Back to invite link" → WC29; CM30 → CM32 → CM31, with back to CM30. **Approved by the owner (2026-12-20):** the code format "7KQ2-9XPA" (8 characters, not case-sensitive). **Approved by the owner (2026-12-20):** one shared code per exam. Checks run: one screenshot per frame.

## Coding question for hiring tests (2026-12-20)

The owner asked for a software-development hiring test that needs code as the answer, to show the code-input view. Two frames were added on Final Design:

| Frame | Node | What it shows |
|---|---|---|
| WC32 · Coding question (hiring test) | 301:2591 | Candidate view. Left: the question (Section B · Coding, 10 marks, Python 3), "Q5 · Merge overlapping intervals", an example block and constraints. Right: a code editor with a `solution.py` tab, language select, Reset, line numbers, syntax colours and an active-line highlight; "Run sample tests" (outline) with a results card (3 sample tests passed; hidden tests run on submit). The exam header and footer (Saved / Previous / Next question) are kept. No gradient, as in other exam-mode screens. |
| E58 · Question editor · code (hiring test) | 302:2596 | Examiner view. Question type set to Code; prompt; starter code; "Let candidates switch language" with Python 3 / JavaScript / Java; reference solution card (examiners only); test cases (3 sample, 4 hidden, weights 1,1,1,2,2,2,1 = 10 marks); "Your reference solution passes 7 of 7 tests"; marking switches (auto-mark with tests, let examiners review code) and run limits. |

Prototype: E58 "Preview as candidate" → WC32.

**Proposed, not approved:** the sample hiring organisation "Kestrel Software" and the role "Backend developer"; the question itself; the run limits (2 s per test, 256 MB memory); the test weights; the three starter languages; hidden tests only running on submit. Code runs would need a sandboxed runner; that is not designed yet. A mobile coding editor is not built; instead a phone shows a notice (below).

Checks run: one screenshot per frame after building (all 16 code lines visible in WC32; no overflow seen in E58). Not done: click-testing in Present view, an accessibility-tool audit, a contrast tool check of the syntax colours.

**Mobile notice (2026-12-21).** Added CM33 · Coding needs a larger screen (402:874 mobile, node 304:2601), built from CM28's bottom-sheet pattern. Behind the dimmed sheet is Q5 of the same hiring test (Kestrel, Question 5 of 8, 00:42:15, B · Coding). The sheet says the question needs a laptop or desktop, that the candidate can answer the other questions on the phone, and to sign in on the computer with the same email (ayesha.khan@student.example). Actions: "Skip to question 6" (primary) and "Email me the exam link" (outline).

**Approved by the owner (2026-12-21):** saved answers carry over when the candidate signs in on another device with the same email.

**Still proposed:** the "Email me the exam link" action; letting the rest of a coding test be answered on a phone. Not yet designed: what happens if the exam is open on two devices at once, and how the timer behaves during the switch.

Checks run: one screenshot after building and one after raising the question prompt from 12 to 14 px. Not done: Present-view click-test (no prototype links added), accessibility-tool audit.

## Mobile coding screen and accessibility widget (2026-12-21)

The owner asked for a mobile version of the coding screen and an accessibility widget on it.

| Frame | Node | What it shows |
|---|---|---|
| CM34 · Coding question (mobile) | 307:2618 | Q5 of the Kestrel hiring test on a phone. Tabs: Question / Code (selected) / Tests · 3/3. The editor shows solution.py, a Python 3 select and an accessibility button; long lines wrap, with a blank line number on each wrapped row. A row of code keys sits above the keyboard (Tab, ( ) [ ] : =; 44 px targets). Actions: Flag, "Run tests" (outline) and "Next" (primary). |
| CM35 · Coding · accessibility settings (mobile) | 307:2740 | Bottom sheet based on CM25: text and code size; wrap long lines (on); high contrast (includes code colours); reduce motion; dyslexia-friendly spacing; extra time (label only); Done. |
| WC33 · Coding question · accessibility panel (web) | 307:2906 | WC32 with the new header accessibility button pressed, and a 400 px panel with the same settings plus "Tab key moves focus" and "Read aloud". "Done" is secondary, so the screen keeps its existing filled actions. |

WC32 now has the accessibility button in its header (closed state).

Prototype links:
- WC32 accessibility button → WC33; WC33 Close or Done → WC32.
- CM34 accessibility button → CM35; CM35 Close or Done → CM34.

**Proposed, not approved:**
- Coding on phones (CM34) and the "needs a larger screen" notice (CM33) would both exist. The examiner would choose with a setting, such as "Allow coding on phones", which is not designed yet.
- The code keys row.
- Wrap on by default on mobile.
- The Tab-key setting and the "Esc, then Tab" escape.

Accessibility audit: see `ACCESSIBILITY_AUDIT_CODING.md`. The line-number colour was changed to #475569 after it failed contrast. **Approved by the owner (2026-12-21):** the muted-foreground token on the Indigo mode is now #52525B (was #71717A, 4.39:1 on grey). It changes all 2,884 bound text fills on Final Design, plus icons bound to the same token. The Concept and Thumbnail pages (Light mode) are unchanged.

## Accessibility widget everywhere (2026-12-21)

The owner asked for the accessibility widget on every screen. A shared component, "Accessibility widget" (312:2681), is placed on 123 screens on the right edge, vertically centred: a 24×56 tab on web and 44×44 on mobile. It opens an overlay with text size, high contrast, reduce motion, dyslexia-friendly spacing and read aloud. The overlays are 312:2682 (web) and 312:2745 (mobile). The coding screens keep their in-editor button.

The remaining audit items are also fixed: mobile question counters are 44 px tall, mobile switches have 44×44 hit areas, and the header "Review & submit" is outlined on 22 web exam screens. Details are in `ACCESSIBILITY_AUDIT_CODING.md`.

**Proposed, not approved:** the right-edge position; the tab overlapping content on mobile; the panel contents being the same for candidates and examiners.

## Accessibility side drawer (2026-12-21)

The owner asked for the widget to open as a side drawer with all possible accessibility features. Both overlays are now full-height drawers that slide in from the right over a dimmed backdrop: web 440 px wide (312:2682), mobile 362 px wide (312:2745). The header and the footer ("Reset all", outline; "Done", primary) stay fixed, and the body scrolls. Clicking the backdrop, Close or Done closes the drawer.

Sections:
- **Quick profiles:** Low vision, Dyslexia, Motion sensitive, Seizure safe, Focus (ADHD), Keyboard only.
- **Text:** size 100–200%; spacing Default/Wider/Widest; readable font (Atkinson Hyperlegible); align text left.
- **Colour and contrast:** contrast Default/High/Dark; colour overlay None/Cream/Blue/Peach/Lilac; low saturation; highlight links.
- **Reading and focus:** read aloud with speed 0.75–1.5×; reading guide; stronger focus outline; bigger cursor (web only).
- **Motion and sound:** reduce motion; captions and transcripts; sound alerts; vibrate (mobile only).
- **Code editor:** wrap long lines; Tab key moves focus (web only).
- **Your exam:** extra time, read-only and label only.
- **Help:** keyboard shortcuts (web only); report an accessibility problem.

Full-length spec frames show every row: "Spec · Accessibility drawer · web · all content" (315:3860) and "… mobile · all content" (315:4066). WC33 and CM35 (the coding open states) now use the same drawer.

**Owner review (2026-12-21): accepted my recommendations, and the drawers now match them.**

- **Approved:** text size, text spacing, readable font (Atkinson Hyperlegible; confirm the licence before build), align text left, high contrast, colour overlay tints, highlight links, read aloud with speed, reading guide, reduce motion (also follows the device setting), sound alerts, vibrate (mobile), wrap long lines, the Tab-key setting, extra time as a label only (shown only to candidates with adjustments), and keyboard shortcuts (the list is not designed yet).
- **Changed:**
  - Profiles are named after what they do: Larger text, Easier reading, Less motion, Fewer flashes, Fewer distractions, Keyboard only. What each profile switches on still needs writing down.
  - The focus outline is always on. The setting is now "Extra-thick focus outline".
  - Transcripts are always available. The setting is now "Captions", on by default.
- **On hold (removed from the drawers):**
  - The dark theme: it means a dark version of every screen.
  - "Report an accessibility problem": it needs a destination. On mobile the Help section is removed until then.
- **Dropped:** low saturation, bigger cursor.
- **Decisions:**
  - Settings are saved to the candidate's account, not the device.
  - Examiners can lock settings for an exam. WC33 and CM35 show Read aloud locked: the switch is disabled with "Turned off by your organiser for this exam", and the speed control is hidden. The examiner-side lock control is not designed yet.

Built-in product settings like these are not a substitute for an accessible base design.

Checks run: a screenshot of both spec frames, both overlays, WC33 and CM35. The colours reuse pairs already checked with axe: foreground, muted-foreground #52525B, and primary on white and muted. The icon (#4338CA) on the primary-soft tile was not tool-checked. Not done: a Present-view click-test, testing that the drawer body scrolls in the prototype, NVDA.

## Examiner accessibility locks (2026-12-21)

New screen: **E59 · Exam settings · accessibility** (wrapper 320:3471, screen 320:3720). It is a new "Accessibility" tab in each exam's settings, between "Settings & proctoring" and "Candidates".

- **Settings you can turn off:** only the two that can change what an exam measures.
  - Read aloud, for reading tests. Shown set to "Off for this exam".
  - Captions and transcripts, for listening tests. Shown as "Allowed".
  - Each uses an Allowed / Off for this exam control.
- **Candidates with an adjustment always keep it.** The note gives a count ("2 candidates have read aloud as an adjustment"), with a link to Candidates. No names or reasons are shown.
- **Always available:** the settings that can't be turned off (text size and spacing, readable font, align left, high contrast, colour overlay, highlight links, reading guide, focus outline, reduce motion, sound alerts and vibrate, code editor settings).
- **What candidates see:** the drawer row "Read aloud · Turned off by your organiser for this exam", greyed out, and a lobby message.

Prototype: the "Accessibility" tab was added to 16 exam tab bars (E2, E4, E5–E16, E18, and the second E2 frame) and links to E59. On E59, "Settings & proctoring" links to E4.

**Proposed, not approved:**
- That only these two settings can be locked.
- That adjustments always override a lock.
- The lobby message wording.
- Locking for the whole exam rather than per section.

**Approved by the owner (2026-12-21):** examiners may turn off captions and transcripts for listening tests only, where a text version would invalidate the test. Everywhere else, transcripts stay always available. The lock still needs a rule for which exams count as listening tests (for example, an exam or section marked "Listening"). That is not designed yet.

Checks run: a screenshot of E59 and of E4's tab bar. Not done: a Present-view click-test, an axe re-check (the colour pairs are ones already checked: primary-ink on primary-soft, muted-foreground on muted and white).
