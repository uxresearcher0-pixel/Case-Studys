# Bdjobs Online Test Platform — Mobile UX and Accessibility Case Study

**Status:** Redesign v2 (Android Material 3 + iOS Liquid Glass, Ofspace-green theme, light + dark) built in Figma, 2026-12-01. v1 archived. **Not shipped, not tested.** **Track:** HYBRID (UX + accessibility). **Optional redesign:** Proposed only. **Publishable:** No.

## Story thesis
The issue is not simply visual inconsistency: candidates may need to distinguish **whether an answer is recorded**, **whether it can be revisited**, and **whether the entire test has been received** under time pressure. Controls such as Save, Skip, Submit & Next, and Submit & Finish communicate overlapping consequences. This is the central hypothesis to test.

## Provenance
This project is based on a user-provided written audit summary referencing a legacy Figma source and an existing Slack project thread. The present repository does not include original Figma screenshots, app binaries, usability recordings, policy documentation or an independently verified backend. **The written audit is a source for planning, not proof of actual runtime behavior.**

Source design: https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled?node-id=1-8808

## Important distinctions
- **Visible Figma evidence:** labels and interface patterns reported in the supplied audit.
- **Unresolved design interpretation:** two action patterns may represent different exam modes or iterations.
- **Unverified user impact:** candidate confusion, lost answers, recovery failure, and AT behavior are hypotheses.
- **Unresolved platform policy:** revisit permissions, pending saves at expiry, resume rules, accommodations.
- **Proposed redesign:** must not be represented as implemented or validated.

## Work products
- [Discovery](discovery.md)
- [Case-study plan](plan.md)
- [Evidence register](evidence/evidence-register.md)
- [Action semantics](research/ACTION_SEMANTICS.md)
- [Journey audit](research/JOURNEY_AUDIT.md)
- [Critical last-minute scenarios](research/CRITICAL_SCENARIOS.md)
- [Acceptance criteria](research/ACCEPTANCE_CRITERIA.md)
- [Proposed redesign brief](redesign/REDESIGN_PLAN.md)

## Next action (updated 2026-12-01)
Review redesign v2 ([log](redesign/FIGMA_REDESIGN_V2.md); interaction rationale in [v1 log](redesign/FIGMA_REDESIGN_V1.md), [source inventory](evidence/SOURCE_INVENTORY.md)) on the Figma New UI page. Confirm policy assumptions A1–A7 and Source 2's relationship. Resolve exam-policy questions with product owners; approve the case-study scope, then prototype and test high-stakes last-minute scenarios. No production redesign work is authorized by this intake.
