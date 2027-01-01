# Apple Photos exports: Tasks

Plan: [requirements](requirements.md)

Every task also passes `npm run typecheck && npm run lint && npm test && npm run build`. Manual checks use the test database and the `test` storage prefix, never production. Family photos are never committed.

## Design notes

- **Clips:** every clip goes through Mediabunny, which writes H.264 video and AAC audio, turned upright, with no tags. An MP4 that's already in that format is copied without re-encoding, but still loses its tags (N1). Conversions take turns with photo resizing, to limit memory (N4).
- **HEIC support:** tried, not guessed from the browser's name. If the first few HEIC photos all fail to open, HEIC is treated as unsupported.
- **Duplicates:** a new read-only `POST /api/years/:year/photos/check` takes each photo's fingerprint and date, and answers `added`, `similar` or `new`, from my photos only. Knowing what's already added also stops the other-years warning from asking about the same photos again, a limitation today.
- **Dialog:** checkboxes replace the separate buttons: "Skip 3 that look already added" and "Leave out 2 from 2025", both ticked, then **Add 145 photos**.
- **Local testing needs https:** browsers offer video conversion only on secure pages, and `http://yearinreview.localtest.me` isn't one. Production is. Task 1 adds an https option for local development with a self-signed certificate. It needs `https://yearinreview.localtest.me:3010` registered in the local clang-auth, and allowed by the photo bucket's CORS rules.

## Tasks

- [x] **1. chore(dev): add an https option for local development**
  - Covers: what R6 and N4 need in order to be tested
  - Change: add `npm run dev:https` and a README note. The certificate stays out of git. Add the https address to the bucket's CORS rules. That bucket also holds the real photos, so the exact change is shown for approval first.
  - Verify: manual: sign in at the https address in Safari and add a JPEG

- [x] **2. feat(photos): convert Live Photo clips in the browser**
  - Covers: R3, R5, R6, R7, N1, N3, N4
  - Change: accept MOV on a computer, pair it by name, and convert each clip before sending it
  - Verify: unit tests for pairing, including a MOV and an MP4 of the same name. Run real clips through the same conversion code in Safari and Chrome, including upside-down ones, which the first test didn't cover, and an MP4 with location data. Check length, direction, sound and tags with ffprobe. Manual: add several Live Photos and play them in the preview

- [x] **3. feat(photos): accept HEIC photos on a computer**
  - Covers: R1, R2, R4
  - Verify: unit tests for leaving HEIC photos out with their clips. Manual: add HEIC photos in Safari with dates and places kept; choose the same folder in Chrome and see one message

- [ ] **4. feat(photos): ask about photos that look already added**
  - Covers: R8, R9, R10, N2
  - Verify: service tests: exact, same-second and new photos; nothing about the other person's photos; nothing across years; bad requests refused. Unit tests for what each combination of checkboxes adds. Manual: choose the same folder twice and see no questions; add a JPEG copy of an added HEIC and see it offered as a skip

- [ ] **5. docs: close out apple-photos-exports plan**
  - Covers: R1
  - Change: rewrite the README's Mac section around Safari, with the script as a fallback. Delete this folder. Open the PR into `develop`, closing #20.
  - Verify: manual: add a whole export in one go (N4). README links resolve

## Coverage

| Requirement | Tasks |
|---|---|
| R1, R2, R4 | 3 |
| R3, R5, R6, R7 | 2 |
| R8, R9, R10 | 4 |
| N1, N3 | 2 |
| N2 | 4 |
| N4 | 2, 5 |
