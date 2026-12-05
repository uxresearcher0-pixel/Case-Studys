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
| Broad | Rich-text answer, word count, optional source passage | Manual / rubric |
| Markup | Place pins / draw shapes / label regions on an image | Auto by answer zones (hotspots) or manual |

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

## Figma build log (2026-12-05) — page "Markwell · Concept (new portfolio project)" (`106:2`)
| Section | Node | Contents |
|---|---|---|
| M0 · Identity | `106:25` | Tokens collection "Markwell · Tokens" (Paper & Ink palette, radii). Components: Button (Primary/Secondary/Ghost/Danger), QuestionCell (Answered/Current/Flagged/Not answered), Option (Default/Selected), Chip (Saved/Saving/Not saved/Info/Warning) |
| M1 · Candidate · Desktop 1440 | `107:2` | CD1 Lobby & system check (shows only the proctoring enabled for this exam + consent) · CD2 Multiple choice (choose 2) · CD3 Broad (source + editor + word count) · CD4 Markup (pin tool, text list of marks, keyboard instructions) · CD5 Review & submit |
| M2 · Candidate · Mobile (iOS 402) | `109:77` | CM1 True/False · CM2 Identification (unit in field, numeric keypad, format stated) · CM3 Markup on touch ("Move with buttons" alternative) · CM4 Question map sheet |
| M3 · Examiner · Desktop | `110:145` | EB1 Question builder (Markup: answer zones, allowed tools, auto-scoring, required image description) · EB2 Import (Google Forms/DOCX/Excel/CSV → map columns → row-level problems with one-click fixes → import good rows) · EB3 Schedule & settings (accommodation extra time, reviewable/forward-only, plan-gated proctoring toggles + live "what candidates will see") |

**Identity:** Fraunces (display), Atkinson Hyperlegible Next (UI; designed for low-vision legibility), Geist Mono (timers/numbers). Paper #F7F4EE, ink #16181D (16.2:1), iris #4B37C8 (white 7.84:1), marigold flags, pastel status fills. All text pairs ≥ 5.47:1; outlines 3.68:1 (calculated, not tool-audited).

**Fixed during build:** consent tick recoloured invisible · Markup pin covering label · True/False cards collapsed · triangle label overlap · answer zones solid and image overflow · proctoring cards collapsed / page height.

**Not yet designed:** results & analytics, exports, pricing/plans page, onboarding/org setup, grading/rubric screens, dark mode, Bangla, prototype links. **Not tested** with users or assistive technology.
