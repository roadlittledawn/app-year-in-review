# Videos in the slideshow: Tasks

Plan: [requirements](requirements.md) · [design](design.md)

Every task also passes `npm run typecheck && npm run lint && npm test && npm run build`. Manual checks use the test database and the `test` storage prefix, never production. Family videos are never committed.

## Tasks

- [x] **1. feat(videos): convert part of a video with the right colors**
  - Covers: N1, N3, N5, N6
  - Change: a function that cuts and converts a chosen part, and makes its still. Settle Safari's color and sound questions.
  - Verify: run it on all five samples in Safari and Chrome. Compare colors with macOS's own conversion, and check length, direction, sound and location data. Test sound starting by itself after one click. **Stop and agree on the fallback if Safari's colors can't be fixed.**

- [ ] **2. feat(videos): store videos**
  - Covers: R4, R6, N2, N4
  - Change: add `kind` and `seconds`, accept them when saving, and hide videos whose file hasn't arrived
  - Verify: service tests: length limits, unfinished uploads stay hidden, family links and previews include the new fields, and the other person's status shows no sign of videos

- [ ] **3. feat(videos): add short videos from a computer**
  - Covers: R1, R2, R4, R5, R6, R12
  - Change: recognize videos, read their details, upload them, and show them in the grid and editor. Until task 5 adds the trimmer, short videos are added whole and longer ones are reported.
  - Verify: unit tests for telling videos from Live Photo clips, and for dates and places. Manual: add the short samples, check their details, and play them in the editor

- [ ] **4. feat(show): play videos with sound**
  - Covers: R13, R14, R15, R16, R17
  - Verify: unit tests for when a video slide moves on. Manual: play the preview with videos between photos, in Safari and Chrome: sound, pause, back, next, both themes, and the sound switch

- [ ] **5. feat(videos): choose which part to keep**
  - Covers: R2, R3, R7, R8, R9, R10, R11, R18
  - Verify: unit tests for moving and resizing, including both ends and the limits. Manual: pick about 6 seconds from a long sample and from a short one, by mouse and by keyboard; skip one; add the remaining short ones with one button; and check that the preview matches what's added

- [ ] **6. feat(videos): trim a video that's already added**
  - Covers: R19, R20, R21
  - Change: add **Trim** to the video's editor, and switch the record to the new files once they've arrived
  - Verify: service tests: only the owner can, it can't get longer, a failed or unfinished upload changes nothing, old files are deleted only after the switch, and details are kept. Manual: trim an added video, and check that the grid, preview and a family link show the new cut

- [ ] **7. docs: close out videos plan**
  - Change: update the README, create the issue for adding videos from a phone, delete this folder, and open the PR into `develop`, closing #6
  - Verify: README links resolve

## Coverage

| Requirement | Tasks |
|---|---|
| R1, R5, R12 | 3 |
| R2 | 3, 5 |
| R3, R7, R8, R9, R10, R11, R18 | 5 |
| R4, R6 | 2, 3 |
| R13, R14, R15, R16, R17 | 4 |
| R19, R20, R21 | 6 |
| N1, N3, N5, N6 | 1 |
| N2, N4 | 2 |
