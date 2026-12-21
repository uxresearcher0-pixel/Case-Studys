# Accessibility audit: coding question screens (2026-12-21)

Scope (Figma file `ctFMCjqfsj4zjhlQ65i3ZI`, page Final Design):
- WC32 · Coding question (301:2591)
- WC33 · Coding question · accessibility panel (307:2906)
- E58 · Question editor · code (302:2596)
- CM33 · Coding needs a larger screen (304:2601)
- CM34 · Coding question, mobile (307:2618)
- CM35 · Coding · accessibility settings, mobile (307:2740)

## Method

1. A read-only Figma script listed every visible text layer in the six frames, with its text colour, size and weight. The background is the nearest filled parent layer. For text behind a dimmed overlay (CM33, CM35), only the sheet was checked.
2. Each distinct colour pair (36 in all) was rendered as HTML and checked with **axe-core 4.10.2** (`color-contrast` rule) in headless Chromium. axe applies the WCAG 2.1 AA thresholds: 4.5:1 for normal text, 3:1 for large text.
3. The same script listed the sizes of interactive layers, checked against the owner's rule: at least 24 px on web and 44 px on mobile.

This checks the **design values**, not a built product. axe was run on test HTML made from the Figma colours, not on real screens, because there is no built UI yet. NVDA was not run: it needs a built UI and Windows. Keyboard and focus order were not tested.

## Code colours (contrast check)

| Colour | Use | On #FFFFFF | On active line #F3F6FF | On #F8FAFC (E58) |
|---|---|---|---|---|
| #6D28D9 | keywords | 7.1 pass | 6.57 pass | 6.79 pass |
| #4338CA | function names | 7.9 pass | 7.31 pass | 7.55 pass |
| #B45309 | docstrings | 5.02 pass | 4.64 pass | — |
| #1D4ED8 | builtins | 6.7 pass | 6.2 pass | — |
| #BE123C | numbers | 6.28 pass | 5.81 pass | — |
| #0F172A | plain code | 17.85 pass | — | — |
| #64748B | comments (E58) | — | — | 4.54 pass (narrow) |

All code colours pass AA. The docstring on the active line (4.64) and the E58 comment (4.54) pass with little margin.

## Failures found

| Finding | Where | Result | Status |
|---|---|---|---|
| Line numbers #94A3B8 | WC32, WC33, E58, CM34, CM35 | 2.34–2.56 : 1 (fail) | **Fixed**: now #475569 (6.91–7.57 : 1, re-checked with axe) |
| Muted text #71717A on grey #F4F4F5 | segmented options, extra-time note, sign-in note, E58 sidebar, CM34 tabs | 4.39 : 1 (fail) | **Fixed (owner approved 2026-12-21)**: muted-foreground token, Indigo mode, now #52525B. Re-checked with axe: 7.72 on #FFFFFF, 7.38 on #F8FAFC, 7.03 on #F4F4F5, 7.05 on #F1F5F9. |
| Language select 32 px tall on mobile | CM34, CM35 | below the 44 px mobile rule | **Fixed**: 44 px |
| Question counter 37 px tall | mobile exam header (all CM exam screens, pre-existing) | below the 44 px rule; meets WCAG 2.5.8 (24 px) | Not fixed (shared header) |
| Switches 44×24 | CM35 (and CM25 pattern) | below 44 px unless the whole row is the tap target | Not fixed: spec the whole row as the target |
| Two filled buttons (Review & submit, Next question) | WC32, WC33 header + footer | breaks the one-filled-action rule (not a WCAG rule) | Not fixed (pre-existing on WC32) |

All other pairs passed (29 of 36 on the first run). After the two fixes, no contrast failures remain among the checked pairs.

## What the accessibility widget covers

WC33 (web panel) and CM35 (mobile sheet) are opened from an accessibility button. That button is in the header on web and in the editor's file bar on mobile. The panel contains:

- **Text and code size:** 100–200% (WCAG 1.4.4).
- **Wrap long lines:** on by default on mobile, so there is no side-scrolling (1.4.10 Reflow).
- **High contrast:** includes code colours. The high-contrast code palette is not designed yet.
- **Reduce motion.**
- **Dyslexia-friendly spacing.**
- **Tab key moves focus** (web): Tab indents code by default. "Esc, then Tab" always leaves the editor, so keyboard users are never trapped (2.1.2 No Keyboard Trap).
- **Read aloud** (web).
- **Extra time:** read-only, shows the label only.

## Not done

- No axe run on a built UI and no NVDA testing: both need code.
- No keyboard or focus-order test.
- No check of white text on the gradient hero screens.
- No high-contrast code palette.
