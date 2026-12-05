# AI Handoff — Bdjobs Online Test Redesign (as of 2026-12-03)

Read this first.

> **Update 2026-12-05 — read first.** The Figma file was renamed "Online-Test-Platform" and reorganised.
> - Pages are now: V1 (a separate green **"Sage"** concept, not made in this session), **V2 · Exam Sheet (P1-led)** (`102:2`, the latest direction; see `redesign/V2_EXAM_SHEET_P1.md`), Source, Source 2, **Source 3** (references, including the P1–P3 Dribbble shots in frame `98:191`), and **Archive** (`51:2294`, all earlier explorations).
> - The node IDs in section 2 below **changed when the work moved to Archive**. Find sections there by name.
> - Kit components still resolve: iOS Status Bar `34:2113`, Home Indicator `34:2181`, iPhone 16 Pro bezel `34:2190`.
> - Quiz-app reference patterns: `research/REFERENCE_PATTERNS_QUIZ_APPS.md`.

 Then read `../../AGENTS.md`, `../../CLAUDE.md`, and the files linked below.

## 1. Links
- **Figma file:** https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled (file key `ctFMCjqfsj4zjhlQ65i3ZI`)
- **GitHub repo:** https://github.com/uxresearcher0-pixel/Case-Studys
- **Working branch:** `claude/blissful-ride-gxu2cv`, at https://github.com/uxresearcher0-pixel/Case-Studys/tree/claude/blissful-ride-gxu2cv/projects/bdjobs-online-test-mobile. Not merged to `main`.
- **Tracking issue:** https://github.com/uxresearcher0-pixel/Case-Studys/issues/2
- **Slack:** private channel `#bdjobs-online-test-redesign`, kickoff thread on 2026-12-01. Never paste Slack links into public artifacts.

## 2. Current state (latest direction = "Calm Focus" on official kits)
The owner rejected two earlier visual styles as too busy ("clumsy, too much information, increases cognitive load"). The current direction is **Calm Focus: one question · one decision · one button**. Its layout and palette come from the owner's Figma **Source 2 "Class Test"** screens. It is built on the **iOS 26 UI kit** and the **Material 3 Design Kit** frame structure that the owner pointed to.

Everything is **proposed / conceptual**. Nothing has been shipped or tested with users, TalkBack, VoiceOver or axe.

### Figma nodes (page "New UI (Here)" = `6:145`)
| What | Node | Link |
|---|---|---|
| **Calm Focus · iOS** (7 screens, 402×874, iOS 26 kit) | `42:1798` | https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled?node-id=42-1798 |
| **Calm Focus · Android** (7 screens, 412×917, M3 kit) | `43:2094` | https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled?node-id=43-2094 |
| Calm Focus first concept (Montserrat, with a before/after) | `39:1635` | https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled?node-id=39-1635 |
| Owner's kit-structure reference (iOS `Examples/Picker`, M3 `Examples/Reviews-Mobile`, empty iPhone 18 Pro Max + 2 Android Compact frames; **leave untouched**) | `34:3464` | https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled?node-id=34-3464 |
| Superseded v2: M3 theme + 13 screens × Android/iOS × light/dark | `35:444`, `36:410`, `37:649`, `37:1588`, `37:2475` | https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled?node-id=36-410 |
| Archive (v1, styles A/B/C, Aurora, D·Fresh) at x = −9000 | `12:29` … `29:379` | — |
| Success illustration (original, Figma AI) | `29:582` | — |

Screen IDs:
- iOS: C1 `42:1802`, C2 `42:2044`, C3 `42:2248`, C4 `42:2354`, C5 `42:2473`, C6 `42:2566`, C7 `42:2603`.
- Android: C1 `43:2098`, C2 `43:2215`, C3 `43:2330`, C4 `43:2467`, C5 `43:2542`, C6 `43:2641`, C7 `43:2684`.
- What each screen is: C1 question saved · C2 final minute, still saving · C3 all-questions sheet · C4 review & submit · C5 submitted · C6 couldn't confirm receipt · C7 time's up.

### Original evidence (read-only; **never edit**)
- **Source** page `1:8808`: the 39 original Bdjobs frames. Inventory: `evidence/SOURCE_INVENTORY.md`.
- **Source 2** page `11:145`: the "Class Test" pattern (`11:5117`–`11:5554`), plus unrelated quiz/LMS/UI-kit material. It contains private sample data (names, phone, account numbers, CVV) that must never be published.
- **Page 5** `25:1044`: the owner's Dribbble reference screenshots. The Ofspace theme frame is `31:1097`. Use them for patterns only; never copy them.

## 3. Repo documents (`projects/bdjobs-online-test-mobile/`)
- `evidence/SOURCE_INVENTORY.md`: verified frame inventory, measurements, design inconsistencies, privacy flags, Slack reconciliation.
- `evidence/evidence-register.md`: E-001 to E-027.
- `research/ACTION_SEMANTICS.md`, `JOURNEY_AUDIT.md`, `CRITICAL_SCENARIOS.md`, `ACCEPTANCE_CRITERIA.md`: interaction model, journey audit, the three final-minute scenarios and 20 acceptance criteria.
- `redesign/FIGMA_REDESIGN_V1.md`: the interaction rationale per screen. Still valid.
- `redesign/FIGMA_REDESIGN_V2.md`: the M3 + iOS Liquid Glass version (superseded visually).
- `redesign/CONCEPT_V3_CALM_FOCUS.md`: the current direction and the kit rebuild.

## 4. Rules that must hold
1. Interaction truths are unchanged:
   - "Saved" appears only after server acknowledgement.
   - "Submit" is reserved for the whole test.
   - A receipt appears only after acknowledgement.
   - An honest "couldn't confirm" state.
   - Pending-save honesty at expiry.
2. **Policy assumptions A1–A7 are still UNCONFIRMED** by Bdjobs: autosave; reviewable vs forward-only modes; auto-submit at expiry; in-flight save not guaranteed; receipt and idempotent status check; offline is not an "unauthorized attempt"; skip scores 0. Label them as assumptions.
3. Never fabricate research, usability results, metrics or WCAG conformance. A text-layer "before/after count" was tried and **discarded as unreliable**.
4. Text contrast must be ≥ 4.5:1. Source 2 indigo #5468FF with white is 4.37:1 (fails), so **#4757F0 (5.40:1)** is used.
5. Do not modify the Source pages, the owner's empty kit frames, the live portfolio or the Bdjobs app without permission. Publishing needs approval. `project.json` has `publishable: false`.

## 5. Open decisions (ask the owner)
1. Brand colour: **Source 2 indigo** (current) or **Ofspace green**?
2. iOS device: iPhone 16 Pro 402×874 (current; matches the kit bezel) or the owner's **iPhone 18 Pro Max 440×956** frame?
3. Should the key screens be placed into the owner's empty kit frames?
4. Is Source 2 part of Bdjobs, and are Sort and True/False question types in scope?
5. Confirm A1–A7.

## 6. Next work (after approval)
- The remaining 6 screens in Calm Focus: forward-only question + skip confirm, written answer with keyboard, image question, offline/couldn't save, submitting.
- Dark mode, ideally using the kits' mode options or a variable collection.
- Prototype links.
- 200% text and Bangla checks.
- Then the case-study narrative and HTML package (approval gate).

## 7. Figma build gotchas learned
- The kit libraries are **not enabled** in the file, so `search_design_system` returns nothing. Reuse components through `getMainComponentAsync()` on the pasted instances in `34:3464`.
  - Useful sets: iOS Navigation Bar `34:2162`, `_Materials` `34:2096`, Row `34:2312`, trailing accessory `34:2280`, Segmented Control `34:2259`; M3 App bar `34:3918`, tonal icon button `34:3505`, Button-outline `34:4094`.
- Match variants **exactly** by parsing `name.split(", ")`. A substring check matched "Style=Default" to "Default Modal Stack".
- `resize()` after `layoutSizingHorizontal="FILL"` resets the width to FIXED. Set FILL again after resizing.
- For the M3 Button-outline used as a primary button, put the fill and `cornerRadius` on the **instance root** and clear the inner `Content` fill. Otherwise it renders square or label-width.
- After `swapComponent`, nested instance IDs change. Collect the targets before swapping.
