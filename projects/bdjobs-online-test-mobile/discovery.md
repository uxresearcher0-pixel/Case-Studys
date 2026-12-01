# Discovery and Source Assessment

## Known project background
- Product: Bdjobs candidate online-test experience for mobile.
- Historical context: the owner worked on this at Bdjobs and seeks a redesigned, portfolio-ready UX case study.
- Source design: https://www.figma.com/design/ctFMCjqfsj4zjhlQ65i3ZI/Untitled?node-id=1-8808
- Input: user-provided audit narrative covering candidate actions, schedule/practice, camera readiness, written-answer, image questions, interruption, timeout, completion.
- Referenced Slack project thread: exists according to the supplied text, but no thread ID/content independently retrieved here. Keep private Slack links out of public packages.

## Central risk and design hypothesis
Candidates must know (1) whether a response has been recorded, (2) whether revisiting is allowed, and (3) whether the entire attempt was received. Overlapping action terminology may impair prediction of consequences under time pressure.

## Observations reported from source design
- One action pattern: Save + Previous/Next.
- Another action pattern: Skip + Submit & Next + Submit & Finish.
- Scheduling UI combines activity date, exam date, countdown and confirmation.
- Readiness flow reportedly blocks without a photo and repeats generic field errors.
- Written-response editor combines keyboard, question, formatting toolbar, Undo and Save.
- Some questions depend on images.
- Timeout and unauthorized-attempt screens group distinct situations.
- Completion includes another Submit action for optional feedback.

**Evidence caution:** these observations are transcribed from the user's supplied summary; actual Figma frames and app runtime are not reproduced or independently retested in this commit.

## Unknowns requiring confirmation
1. Are the two navigation models different exam modes or different design iterations?
2. Does selection automatically save, or is explicit Save required? What does Answered count?
3. Which exam formats allow backward navigation, editing, skipping, clearing, or resuming?
4. How are pending saves handled at expiration?
5. How does the platform acknowledge test submission and recover after network failure?
6. What triggers unauthorized-attempt enforcement? What events are merely notifications?
7. Which approved accommodations and timing extensions are supported?
8. What is the actual implementation of camera use, photo retention and permission recovery?
9. What does AT announce in the running mobile app? What layouts survive large text and the keyboard?
10. Which original designs, code, screenshots, and project claims are approved for publication?

## Research needed
Task-based usability evaluation (not yet conducted), mobile TalkBack and VoiceOver trials (not yet conducted), interrupted-network testing (not yet conducted), timer/save behavior verification (not yet conducted), and direct source inspection.

## Publication controls
No internal/proprietary data, candidate personal data, assessment content or private Slack URLs in public artifacts without permission.
