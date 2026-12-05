# Product brief — Markwell (working name)

## Problem
Exam tools are either academic-only, hiring-only, or spreadsheets glued to Google Forms. Small tutors and large institutions both need to build exams fast (often from files they already have), deliver them fairly, and get results out — with exactly the integrity controls their context needs, no more.

## Customers & plans (proposed; pricing TBD)
| Plan | For | Indicative limits / features |
|---|---|---|
| Personal / Tutor | Private tutors | Small candidate quota, all 5 question types, manual + CSV import, PDF/Excel export, basic proctoring (full-screen + tab-switch log) |
| Educational / Academic | Coaching centres, schools, universities | Seats for multiple examiners, classes/rosters, all imports (Google Forms, DOCX, Excel, CSV), rubric grading, camera snapshots |
| Enterprise / Recruiter | Companies, recruiters, large institutions | SSO, custom branding, API, advanced proctoring (camera + mic + screen, ID check), audit logs, data retention controls |

## Roles
Owner/Admin (billing, members) · Examiner (build, schedule, grade) · Reviewer (second marking, optional) · Candidate (sits exams on web or mobile).

## Question types
| Type | Candidate interaction | Grading |
|---|---|---|
| MCQ | Single or multiple answer; letter options | Auto (partial credit option) |
| True / False | Two large choices (+ optional "justify") | Auto |
| Identification | Short typed answer (term, value, unit) | Auto with accepted variants / tolerance; manual override |
| Broad | **Always a rich-text editor** (owner decision 2026-12-05): headings, bold/italic/underline/strike, lists, quote, link, table, code, sub/superscript and equations, undo/redo, word count. The examiner can limit which formatting is allowed | Manual / rubric |
| Markup | Place pins / draw shapes / label regions on an image | Auto by answer zones (hotspots) or manual |
| Multiple select (with images) | Checkbox options, text or image tiles, "choose N" stated | Auto (partial credit option) |
| Ordering / sort | Drag to reorder, with Move up/down buttons as the keyboard and screen-reader alternative | Auto (exact or partial) |
| Slider / numeric | Slider plus a typed number field, tolerance stated | Auto with tolerance |
| Audio response | Record an answer (time limit, re-record count shown) | Manual |
| Say the word | Speak a given word or phrase | Manual (auto later, if speech scoring is added) |
| Poll | Opinion question, never graded | None |

Extra types come from the owner's reference frames on the Figma Source pages (`113:824`, `113:1106`). They were used for patterns only.

## Proctoring (examiner toggles per exam, limited by plan)
Full-screen lock · tab/app-switch log · copy-paste block · camera snapshots · continuous camera · microphone · screen recording · ID verification · IP/location restriction.
Candidates always see, before starting, **exactly which are on**, why, and what is stored — then consent. Features not in the plan appear locked with the plan that includes them.

## Imports & exports
Imports: manual, CSV, Excel, DOCX, Google Forms → **map fields → preview with row-level errors → fix or skip → add to question bank**.
Exports: results to Excel/CSV/PDF; in-app dashboards per exam, candidate, question.

## Candidate experience principles (carried from the Bdjobs research)
One question in focus · always-visible time and progress · "Saved" only after the server confirms · flag & review · "Submit exam" only for the whole exam · honest "couldn't confirm" state · accessible by default (WCAG 2.2 AA target: keyboard, screen reader, zoom, extended time accommodation).

## First design scope (this iteration)
**Candidate — desktop (1440):** Lobby & system check (shows enabled proctoring) · MCQ · Broad (passage + editor) · Markup (image tools) · Review & submit.
**Candidate — mobile (iOS 402):** True/False · Identification · Markup · Question map.
**Examiner — desktop:** Question builder (Markup with answer zones) · Import wizard (map + preview errors) · Exam settings & schedule (plan-gated proctoring toggles).

## Acceptance criteria (design level)
- Every question type is answerable by touch and keyboard; targets ≥ 44 px; text contrast ≥ 4.5:1.
- Timer, progress and save state visible on every question screen on both form factors.
- Proctoring disclosure lists only the features enabled for that exam.
- Import preview shows row-level problems with a fix path before anything is saved.
- Locked (plan) features explain which plan unlocks them, without blocking the rest of the form.
- No real people's data; all concept screens labelled "Concept".

## Current direction — shadcn/ui web app, white + Ofspace green (2026-12-05)

The owner rejected the Paper & Ink web UI and asked for [shadcn/ui](https://ui.shadcn.com/docs/components) conventions, a white minimal theme, the Ofspace green (`25:1049`), and the Aced/minimal MCQ layout (`98:174`, `98:189`).

| Section | Node | Contents |
|---|---|---|
| W0 · shadcn theme & components | `118:188` | Collection "Markwell · shadcn theme" (zinc neutrals, green primary). Components: Button `118:200`, Badge `118:215`, Switch `118:222`, Checkbox `118:227`, AnswerRow `118:237` |
| W1 · Candidate web (1440×900) | `119:158` | WC1 MCQ `119:160` · WC2 Multiple select with images `119:242` · WC3 Ordering `119:349` · WC4 Broad rich text `119:500` · WC5 Markup / drop pin `120:199` · WC6 Question map sheet `120:317` · WC7 Review & submit `120:458` |
| W2 · Examiner web (1440×900) | `122:2` | E1 Exams dashboard `122:4` (sidebar, org switcher, plan usage, stats, tabs, table) · E2 Question builder `125:25` (outline, MCQ editor, type picker listing all 11 types, properties) · E3 Import `126:37` (stepper, sources, column mapping, row validation) · E4 Settings & proctoring `126:337` (schedule, delivery, proctoring switches with Enterprise-locked tools, live candidate preview) |

**Contrast (calculated with the WCAG formula, not tool-audited):** Ofspace green #5AB46C with white text is 2.57:1, so it is decorative only. Buttons and green text use #15803D (5.02:1 with white). Selected outlines use #16A34A (3.3:1, non-text). Secondary text is zinc-600 #52525B.

**Fixed during build:** collapsed review column and table badges (WC7), dimmed background content under the sheet (WC6), search placeholder wrapping (E1), type picker covering the outline (E2), proctoring subtitle overflow (E4).

| M2 · Candidate mobile (iOS 402) | `109:77` | Moved to the W0 theme and components on 2026-12-05: every colour is bound to the shadcn collection, fonts are Geist, the save chips are W0 Badges, the main actions are W0 Buttons (48 px tall), radii are 8/12, and the question-map states match web WC6. Top spacing was increased after owner feedback: 18 px above the header, more room around the progress row and before the question. CM1 True/False `109:79` · CM2 Identification with an iOS decimal keypad `109:147` · CM3 Markup on touch `109:212` · CM4 Question map `109:311` · CM5 Multiple choice `133:124` (W0 AnswerRow) · CM6 Broad rich text `133:208` (formatting bar above the iOS keyboard, word limit, editor scrolls while typing) |

**Superseded:** Paper & Ink sections M0, M1 and M3 (moved to x = −8000), plus a Paper & Ink copy of M2 (`128:125`).

## Design rules (owner, 2026-12-05) — apply to every Markwell screen
- **Touch targets:** at least 24 × 24 px. Checkboxes have a 24 px target around a 16 px box. Table and editor icon actions sit in 32 px ghost buttons. Mobile actions and keys are 36–56 px.
- **Text size:** at least 12 px. Scale: 12 / 14 / 16 / 20 / 24 / 30 (web display 30, mobile question 22–24, broad question with the keyboard open 20).
- **Even whole numbers only:** font sizes, padding, gaps, corner radii, fixed widths and heights, and absolute positions. Two exceptions: (1) 1 px hairline borders and dividers; (2) text boxes, and frames that hug text, take their height from the font's glyph metrics, because line height is auto.
- **Line height:** always auto.
- **Visual hierarchy:** question text is the largest text on a screen. Labels and meta text are 12 px in a muted colour. One filled primary action per screen.

Normalisation pass, run 2026-12-05 on W0, W1, W2 and M2: every text layer set to auto line height; text under 12 px or at odd sizes raised (8/10/11 → 12, 13 → 14, 15 → 16); 23 paddings or gaps, 30 corner radii, 12 fixed sizes and 6 positions rounded to even values; 11 targets enlarged. A second audit found no remaining violations outside the two exceptions above.

## Earlier build log (2026-12-05, superseded) — page "Markwell · Concept (new portfolio project)" (`106:2`)
| Section | Node | Contents |
|---|---|---|
| M0 · Identity | `106:25` | Tokens collection "Markwell · Tokens" (Paper & Ink palette, radii). Components: Button (Primary/Secondary/Ghost/Danger), QuestionCell (Answered/Current/Flagged/Not answered), Option (Default/Selected), Chip (Saved/Saving/Not saved/Info/Warning) |
| M1 · Candidate · Desktop 1440 | `107:2` | CD1 Lobby & system check (shows only the proctoring enabled for this exam + consent) · CD2 Multiple choice (choose 2) · CD3 Broad (source + editor + word count) · CD4 Markup (pin tool, text list of marks, keyboard instructions) · CD5 Review & submit |
| M2 · Candidate · Mobile (iOS 402) | `109:77` | CM1 True/False · CM2 Identification (unit in field, numeric keypad, format stated) · CM3 Markup on touch ("Move with buttons" alternative) · CM4 Question map sheet |
| M3 · Examiner · Desktop | `110:145` | EB1 Question builder (Markup: answer zones, allowed tools, auto-scoring, required image description) · EB2 Import (Google Forms/DOCX/Excel/CSV → map columns → row-level problems with one-click fixes → import good rows) · EB3 Schedule & settings (accommodation extra time, reviewable/forward-only, plan-gated proctoring toggles + live "what candidates will see") |

**Identity:** Fraunces (display), Atkinson Hyperlegible Next (UI; designed for low-vision legibility), Geist Mono (timers/numbers). Paper #F7F4EE, ink #16181D (16.2:1), iris #4B37C8 (white 7.84:1), marigold flags, pastel status fills. All text pairs ≥ 5.47:1; outlines 3.68:1 (calculated, not tool-audited).

**Fixed during build:** consent tick recoloured invisible · Markup pin covering label · True/False cards collapsed · triangle label overlap · answer zones solid and image overflow · proctoring cards collapsed / page height.

**Not yet designed:** results & analytics, exports, pricing/plans page, onboarding/org setup, grading/rubric screens, dark mode, Bangla, prototype links. **Not tested** with users or assistive technology.
