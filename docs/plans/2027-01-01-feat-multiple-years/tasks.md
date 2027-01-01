# Multiple years: Tasks

Plan: [requirements](requirements.md)

Every task also passes `npm run typecheck && npm run lint && npm test && npm run build`. Manual checks use the test database and the `test` storage prefix, never production.

## Design notes

- **What makes a year "started":** it has a record in `reviews`, whose id is already the year. 2026 has one because it was revealed, so there's nothing to migrate (N4). Marking ready stops creating that record. Only starting a year does.
- **Which year can be started:** the current calendar year in Pacific time, if it's newer than every started year. The server decides, so a browser with the wrong date can't create a stray year. Two people pressing at once is harmless.
- **API:** the year moves into the address: `/api/years/:year/review`, `.../photos`, `.../show` and so on. One shared wrapper checks the year and answers 404 if it hasn't been started. The old addresses are removed, not redirected, so an old open page gets an error and can't add to the wrong year (N5). `/api/family-links` already works by year and stays.
- **Pages:** `/` redirects to the newest year, or offers to start one if there are none. `/:year` and `/:year/show` are new. `/show` redirects to `/`. `/show/local` and `/family/:token` don't change.
- **Switching during an upload:** switcher links load a full page. In-app navigation would skip the browser's warning (N3).
- **Adding after the reveal:** upload requests carry a confirmation flag. Without it, the server refuses photos and clips for a revealed year (N2).

## Tasks

- [x] **1. feat(years): list and start years**
  - Covers: R4, N4
  - Change: add repo and service functions to list started years and start the current one. Add `GET` and `POST /api/years`.
  - Verify: service tests: only the current year can be started, not one that's older, later or already started, including around midnight on Dec 31 Pacific time. Database tests: two starts at once give one record, and starting never changes an existing record. Manual: none

- [x] **2. feat(years): give each year its own pages and API**
  - Covers: R1, R2, R5, R6, N1, N4, N5
  - Change: move the photo, review and show routes under `/api/years/:year`. Add `/:year` and `/:year/show`. Make `/` open the newest year, or offer to start one when there are none. Marking ready no longer creates a year. Remove `REVIEW_YEAR` from the code and `.env.example`.
  - Verify: service tests with 2026 revealed and 2027 not: the 2027 show is refused, its review gives only the count and ready state, and a photo can't be edited or deleted through another year. Route tests: bad and unstarted years get 404. Gate tests cover the new addresses. Manual: open 2026, watch its show, and open `/1999` and see "not found"

- [ ] **3. feat(years): add the year switcher and start button**
  - Covers: R3, R4, R7, N3
  - Change: add the switcher to each year's page, with "Start 2027" when it's available. Show only that year's family link on its page.
  - Verify: manual, on a computer and a phone: start 2027, see it in the other account, switch between years, check that an existing 2026 family link still plays, and see the warning when switching during an upload

- [ ] **4. feat(photos): confirm before adding to a finished show**
  - Covers: R8, R11, N2
  - Change: refuse new photos and clips for a revealed year unless the request is confirmed. Add the dialog to the uploader.
  - Verify: service tests: photos and clips are refused without confirmation and accepted with it, a reveal partway through an upload blocks the rest, and edits and deletes still work. Manual: add a photo to the revealed test year, cancel once, then confirm and see it in the show

- [ ] **5. feat(photos): warn about photos from another year**
  - Covers: R9, R10
  - Change: read the dates of the chosen photos before uploading. Extend the dialog from task 4 with the count and the three choices. A photo that's left out takes its clip with it.
  - Verify: unit tests for sorting photos into this year, another year and undated, including Dec 31 and Jan 1. Manual: choose a mix for 2027 and try each choice, then the same for the revealed year and see one dialog

- [ ] **6. docs: close out multiple-years plan**
  - Change: update the README with starting a year, switching, and adding after the reveal. Delete `docs/plans/2027-01-01-feat-multiple-years/`. Open the PR into `develop`, closing #3.
  - Verify: README links resolve, and the plan folder is gone

**After the release:** check 2026 in production, start 2027, then remove `REVIEW_YEAR` from Netlify. Keep it until then, because rolling back to the old version needs it.

## Coverage

| Requirement | Tasks |
|---|---|
| R1, R2, R5, R6 | 2 |
| R3, R7 | 3 |
| R4 | 1, 3 |
| R8, R11 | 4 |
| R9, R10 | 5 |
| N1, N5 | 2 |
| N2 | 4 |
| N3 | 3 |
| N4 | 1, 2 |
