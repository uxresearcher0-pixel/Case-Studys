# References register

| ID | Reference | Location | Use | Status |
|---|---|---|---|---|
| R-01 | Runway Training — Eng & Maths Exam Platform (Dribbble 27913671, Andrey / krowst) | Figma Source 3 `98:222` (9 screenshots) | Feature/concept inspiration: section rail, question grid, timer/progress/finish header, listen, calculator, working-out, rich-text answers, canvas drawing, charts | Viewed |
| R-02 | EduVerse — Social Learning Exam Preparation App (Dribbble 27675811) | — | — | **Not viewed** (Dribbble unreachable) |
| R-03 | Owner's quiz-app packs (Brilliant, Duolingo, Duolingo ABC, Coursera) | see Bdjobs `research/REFERENCE_PATTERNS_QUIZ_APPS.md` | Honor code, question map, time's-up patterns | Viewed |
| R-04 | Aced, Minimal MCQ, EdTech dashboard (P1–P3) | Figma Source 3 `98:191` | Stat tiles, question map, answer sheet | Viewed |

# Claims register for the case-study showcase (2026-12-21)

| Claim in showcase | Class | Source |
|---|---|---|
| Concept product, not shipped, not user-tested | Verified | Owner brief; no research or testing exists |
| Owner is sole product and UX designer | Verified | Owner instruction (credit the owner only) |
| 11 question types in brief; coding added later | Verified | `product/PRODUCT_BRIEF.md`, `FULL_SYSTEM_PLAN.md` (Coding question) |
| Plans and features; "Price to be confirmed" | Proposed | `PRODUCT_BRIEF.md` |
| Passwordless sign-in, 10 min expiry, 30 s resend | Verified (owner approval 2026-12-20) | `FULL_SYSTEM_PLAN.md` Sign-in screens |
| Monitoring disclosure; honest save states | Proposed (product brief principle) | `PRODUCT_BRIEF.md` |
| Soft style outside exam, calm exam mode | Verified (owner approved redesign of 9 screens) | `FULL_SYSTEM_PLAN.md` Soft style |
| Saved answers carry over between devices | Verified (owner approval 2026-12-21) | `FULL_SYSTEM_PLAN.md` CM33 |
| Phone coding (CM34) vs notice (CM33); run limits; sample org | Proposed | `FULL_SYSTEM_PLAN.md` |
| One filled action; Review & submit outline on 22 screens | Observed (Figma change) | `ACCESSIBILITY_AUDIT_CODING.md` |
| 36 colour pairs checked with axe-core 4.10.2; 7 failed; fixed; ratios | Observed (tool output) | `ACCESSIBILITY_AUDIT_CODING.md` |
| Muted token #52525B reached 2,884 text fills | Observed (Figma script count) | `FULL_SYSTEM_PLAN.md` |
| Widget on 123 screens (89 web, 34 mobile) | Observed (Figma layer scan) | `ACCESSIBILITY_AUDIT_CODING.md` |
| Drawer contents; owner review outcomes; settings saved to account | Verified (owner decisions 2026-12-21) | `FULL_SYSTEM_PLAN.md` Accessibility side drawer |
| Listening-test caption lock exception | Verified (owner approval 2026-12-21) | `FULL_SYSTEM_PLAN.md` E59 |
| Adjustments override locks | Proposed | `FULL_SYSTEM_PLAN.md` E59 |
| WCAG 2.2 AA | Target only, no conformance claim | `PRODUCT_BRIEF.md` |
| Screens shown | Observed (Figma exports via get_screenshot, page Final Design, 2026-12-21) | `showcase/assets/img/` |
| Third-party references | Patterns only; no images or names reproduced | R-01–R-04 above |

All people, organisations and emails in screenshots are fictional samples (`.example` domain).

## Showcase validation log (2026-12-21)

| Test | Tool / environment | Expected | Observed | Result |
|---|---|---|---|---|
| Automated accessibility, full rule set (wcag2a, 2aa, 21a, 21aa, 22aa, best-practice) | axe-core 4.10.2, Playwright Chromium, `file://` | 0 violations | 0 violations at 1440, 390 and 320 px; with settings panel open; at 200% text + high contrast + wide spacing; on each gallery tab; with lightbox open | Pass |
| axe "incomplete" colour-contrast on hero gradient (title, lead, caption) and brand mark | Manual WCAG formula | ≥ 4.5:1 | Worst case #52525B on #E9E5FF = 6.30:1; white on #7C3AED = 5.70:1 | Pass |
| Reflow / horizontal scroll | Playwright, document scrollWidth | 0 px | 0 px at 1440, 390, 320 px and at 200% text (data tables scroll inside their own labelled regions) | Pass |
| Keyboard: skip link, settings panel (Esc closes, focus returns), tabs (Arrow/Home/End), lightbox (Enter opens, focus on Close, Esc closes, focus returns) | Scripted keyboard in Playwright | As described | As described | Pass |
| Reduced motion | Playwright `reducedMotion: reduce` | No transitions | transition-duration 0s | Pass |
| Without JavaScript | Playwright, JS disabled | All screen groups visible; settings button hidden | As expected | Pass |
| Assets and links | Script | 21 local images present; 0 external URLs | 21 present, 0 missing, 0 external | Pass |
| Screen reader (NVDA / VoiceOver) | — | — | — | Not tested |
| Real-device mobile testing, browser matrix beyond Chromium | — | — | — | Not tested |

## Showcase validation log — portfolio-style restyle (2026-12-21)

The page was rebuilt in the a11ypilot case-study style; the log above covers the earlier design and is kept for history.

| Test | Tool / environment | Expected | Observed | Result |
|---|---|---|---|---|
| Automated accessibility, full rule set (wcag2a, 2aa, 21a, 21aa, 22aa, best-practice) | axe-core 4.10.2, Playwright Chromium, `file://` | 0 violations | 0 violations in light and dark at 1440, 390 and 320 px; dark with settings panel open; dark at 200% text + wider spacing + reduce motion; light with lightbox open | Pass |
| axe "incomplete" colour-contrast: hero text over the 48 px grid pattern | Manual WCAG formula on computed colours | ≥ 4.5:1 | Worst case over a grid line (#39368A) 5.09:1; on base background 8.02–14.12:1; dark theme ≥ 6.17:1 | Pass |
| axe "incomplete" items: decorative outlined decision numbers, float icons | Manual review | Decorative, hidden from AT | `aria-hidden="true"` | Pass |
| Reflow / horizontal scroll | Playwright, document scrollWidth | 0 px | 0 px at 1440, 390, 320 px and at 200% text (after hiding the brand name visually ≤ 400 px) | Pass |
| Keyboard: skip link, theme toggle (persists after reload), settings (Esc closes, focus returns), tabs (Arrow/Home/End), lightbox (focus on Close, Esc closes, focus returns) | Scripted keyboard in Playwright | As described | As described | Pass |
| Reduced motion | Playwright `reducedMotion: reduce` and the in-page setting | No float animation | animation none | Pass |
| Without JavaScript | Playwright, JS disabled | All tab panels visible; theme and settings buttons hidden | As expected | Pass |
| Assets, fonts and links | Script + `document.fonts` | All local files present; fonts load offline | 26 local references, 0 missing; 3 fonts loaded; external: 2 links to the portfolio Work page only | Pass |
| Visual comparison with the portfolio style | Manual, desktop and phone screenshots, light and dark | Same structure and type; colour changed | Matches; indigo replaces the portfolio palette | Pass (owner to confirm) |
| Screen reader (NVDA / VoiceOver) | — | — | — | Not tested |
| Real-device mobile testing, browser matrix beyond Chromium | — | — | — | Not tested |

### Owner review fixes (2026-12-21)

| Issue reported by the owner | Fix | Check | Result |
|---|---|---|---|
| Phone screenshots had a doubled, heavy outline | Removed the extra CSS frame; the Figma exports already include the bezel | Visual review, light and dark, gallery and hero | Pass |
| Square grey corners behind the phone in the expanded view | Made the grey surround of the 6 mobile exports transparent; clipped the rectangular scrim in the notice and drawer exports to the bezel's corner shape | Zoomed corner review on a dark background | Pass |
| Page behind the expanded view scrolled | Page scrolling locked while the dialog is open (`overflow: hidden` on `html`, `overscroll-behavior: contain` on the dialog) | Playwright: mouse wheel over backdrop and image while open; page position unchanged (11066 → 11066) in light and dark; scrolling works again after Escape | Pass |
| Regression | — | Full `check2.js` suite: axe 0 violations in all states, 0 px overflow, keyboard, no-JS, reduced motion, assets | Pass |

### Dedicated mobile section (requested by the owner, 2026-12-21)

Owner asked where the mobile view was shown (it sat behind a tab) and approved a dedicated section. Added `#mobile` ("Built for the phone, not shrunk to it") after Screens: four facts (402 px frame, 44 px targets, 12 px text, 34 screens with the drawer) and the five-step candidate flow (Join ✓ Approved, Answer ◇ Designed, Code ○ Proposed, Switch ✓ Approved, Adjust ✓ Approved), always visible. Screens tabs now cover candidate web and examiner; chapter nav gained "Mobile". All figures restate values already in this register; no new claims.

| Test | Tool / environment | Expected | Observed | Result |
|---|---|---|---|---|
| axe-core on `#mobile` only | axe-core 4.10.2, light and dark, 1440 and 390 px | 0 violations, 0 incomplete | 0 and 0 | Pass |
| Full `check2.js` suite (tabs test now uses the Examiner tab) | Playwright Chromium | As in the restyle log | 0 violations in all states; 0 px overflow; keyboard, no-JS, reduced motion, assets all as expected. New incomplete items are the added nav link only (same text on the dark band as the other nav links, reviewed manually) | Pass |
| Lightbox from the mobile section | Playwright | Opens with the phone's caption, focus on Close | As expected at 1440 and 390 px | Pass |
| Layout | Screenshots, 1440 light/dark and 390 light | 5 phones in a row on desktop, 2 per row on phone | As expected | Pass |

### Hero buttons touching the chapter nav (owner report, 2026-12-21)

On wide screens the hero text column was taller than the device mockup, and the hero had no bottom padding, so the buttons ended on the nav's top border (gap 0 px at 1905 px). Fix: bottom padding on the hero text column at ≥ 1000 px.

| Test | Tool / environment | Expected | Observed | Result |
|---|---|---|---|---|
| Gap between buttons and nav | Playwright, widths 1905, 1440, 1280, 1024, 1000 px | > 0, visibly separated | 70–88 px | Pass |
| Stacked layout below 1000 px | Playwright, 999, 768, 390, 320 px | Mockup keeps its own bottom space | As before | Pass |
| Full `check2.js` suite | axe-core 4.10.2, Playwright Chromium | 0 violations, 0 px overflow | 0 and 0 in all states, including 200% text | Pass |

### Chapter nav without a visible scrollbar (owner request, 2026-12-21)

Owner asked for the chapter nav to keep scrolling/dragging sideways without showing the bar. The bar is hidden (`scrollbar-width: none` and `::-webkit-scrollbar`); an edge fade shows on whichever side has more links (set by `main.js`); mouse drag-to-scroll added (touch and trackpads scroll natively; a drag doesn't trigger a link click); columns are at least as wide as their label, so labels no longer overlap at large text sizes.

While testing, the real 200% text setting was found to overflow on narrow screens (56–126 px at 768, 390 and 320 px; the earlier log tested 200% only at 1440 px). Fixed: the top bar wraps, long words in text elements wrap instead of widening the page, decision columns are constrained, and label pills wrap at full width.

| Test | Tool / environment | Expected | Observed | Result |
|---|---|---|---|---|
| Nav scrollbar | Playwright, 1905, 1440, 1024, 768, 390 px | Hidden | Height 0 at every width | Pass |
| Mouse drag | Playwright mouse down/move/up | Track scrolls; fade side updates | Scrolled 120–360 px; fade moved to start/both | Pass |
| Link click after drag, keyboard focus on last link | Playwright | Click navigates; focused link visible | `#people` reached; last link scrolled into view | Pass |
| Nav labels at 200% text | Playwright | No overlap | 0 overlaps at every width | Pass |
| Page overflow at the real 125–200% settings | Playwright, 768, 390, 320 px | 0 px | 0 px at every size | Pass |
| Full `check2.js` suite | axe-core 4.10.2, Playwright Chromium | 0 violations, 0 px overflow | 0 and 0 in all states | Pass |
