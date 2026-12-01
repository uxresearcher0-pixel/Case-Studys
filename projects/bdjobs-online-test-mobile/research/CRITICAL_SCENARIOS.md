# Focused Prototype and Evaluation — The Final Minute

## Anchor scenario
A candidate edits an answer with **60 seconds remaining**, then attempts to finish the test.

Why: This concentrates three risks — answer persistence, navigation/locking, and final submission acknowledgement — without relying on speculative metrics.

## Scenario 1 — Normal completion
1. Candidate edits an answer with 60 seconds remaining.
2. UI announces/selects the answer.
3. Candidate can identify Unsaved / Saving / Saved status.
4. Candidate reviews unanswered questions (when review mode permits).
5. Candidate chooses **Submit test**.
6. The exam shows a confirmation summary and only shows a receipt once server acknowledgement is confirmed.

Observe: correct interpretation of save state and finality; accidental actions; successful independent completion.

## Scenario 2 — Expiry while save is pending
1. Candidate edits just before timer expiry.
2. Save enters pending state.
3. Timer expires before confirmation.
4. Candidate must know whether latest edit was stored and which actions remain permitted.

Do not fabricate a guaranteed outcome; simulate only after the product policy/backend behavior is established.

## Scenario 3 — Connection loss after Submit test
1. Candidate chooses Submit test.
2. Network drops before client sees acknowledgement.
3. UI must distinguish **received**, **not received**, and **not yet verifiable**.
4. Provide a permitted recovery/status-check route.

Measure whether candidate falsely assumes successful submission and whether they can recover without help.

## UX evaluation questions
- Can candidate identify whether the latest edit is saved?
- Can candidate predict the consequence of Skip / Continue?
- Can candidate determine whether the exam attempt was received?
- How often are saves missed or final actions accidental? (Only record if actually tested)
- Can candidate recover without facilitator intervention?

## Accessibility evaluation questions
- Does TalkBack/VoiceOver announce question index and answer selection?
- Are state changes and important time warnings perceivable?
- Are dialog focus and recovery predictable?
- Is the editor operable with on-screen keyboard and enlarged text?
- Are actual tap target dimensions usable on a physical device?

## Evidence logging
Record task/scenario, participant or AT setup, environment, expected behavior, actual behavior, pass/fail, notes, timestamp, and relevant evidence. Never substitute simulated walkthrough results for actual user or AT testing.
