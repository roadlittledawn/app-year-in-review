# Family viewing link: Tasks

Plan: [requirements](requirements.md) · [design](design.md)

Every task also passes `npm run typecheck && npm run lint && npm test && npm run build`. Manual checks use the test database and the `test` storage prefix, never production.

## Tasks

- [x] **1. feat(family): add link storage and contributor API**
  - Covers: R1, R2, R3, R4, R5, N1
  - Change: add `familyToken` to the review record, with repo and service functions to list, create, replace and turn off links. Add the `/api/family-links` routes.
  - Verify: service tests: refused before the reveal, creating twice returns the same link, replacing changes it, turning off clears it, a bad year is refused, and the token is 43 characters. Database tests: the reveal condition, and two creates at once give one link. Manual: none

- [x] **2. feat(family): add public slideshow page**
  - Covers: R6, R7, R8, R9, R10, R11, N2, N3, N4, N5, N6
  - Change: add the `/family/<token>` page and its "isn't working" page. Let only that path through the proxy. Share the start screen between both shows, with family wording for guests. Use medium photos as the main copy. Hide the full-screen button where the browser doesn't support it.
  - Verify: gate tests: `GET` and `HEAD` for one segment get through; other methods, extra segments, `/family`, `/` and `/api/*` don't. Service tests: the exact fields sent, no large links, switched-off clips left out, an old year's link still works, and bad or turned-off tokens find nothing. Manual: open a test link in a private window on the computer and play it; change one character and see the message

- [x] **3. feat(family): rate-limit the public page** (iPhone check on the live site, after release)
  - Covers: N7
  - Change: add the Netlify rule for `/family/*`, at 60 requests per minute per IP. If it doesn't work with Next.js, use a small edge function and update the design.
  - Verify: on a deploy preview (needs your OK to push and open a draft PR): a test link plays, a wrong link still gives a 404, and about 70 quick requests start returning 429. Manual: play the preview link on a real iPhone; controls come back on tap

- [x] **4. feat(show): limit how far guests download ahead** (iPhone check on the live site, after release)
  - Covers: N6
  - Change: add an optional limit to the slide loader: download about 15 photos ahead and release ones far behind. Only the guest show uses it.
  - Verify: loader tests: stays within the limit, moves along with the show, reloads a released photo when going back, and changes nothing when no limit is set. Manual: play a test show on the iPhone, skip ahead and back, and change the order

- [x] **5. feat(family): add link controls to the home page**
  - Covers: R1, R2, R3, R4, R5
  - Change: add the "Family link" section, with a row for each revealed year: create, copy, replace and turn off. Replace and turn off ask for confirmation. It's hidden when no year is revealed.
  - Verify: manual: create a link, copy it, reload and see it again; replace it and check the old one stops working; turn it off and check the message; confirm the section is absent before a reveal

- [ ] **6. docs: close out family-link plan**
  - Change: add the family link to the README: how to share it, how to turn it off, and the 18-hour limit on links already opened. Delete `docs/plans/2027-01-01-feat-family-link/`. Mark the PR ready for `develop`, closing #5.
  - Verify: README links resolve, and the plan folder is gone

## Coverage

| Requirement | Tasks |
|---|---|
| R1, R2, R3, R4, R5 | 1, 5 |
| R6, R7, R8, R9, R10, R11 | 2 |
| N1 | 1 |
| N2, N3, N4, N5 | 2 |
| N6 | 2, 4 |
| N7 | 3 |
