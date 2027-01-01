# Preview my photos: Tasks

Plan: [requirements](requirements.md)

Every task also passes `npm run typecheck && npm run lint && npm test && npm run build`. Manual checks use test data, never production.

## Design notes

- `GET /api/years/:year/preview` returns the same shape as the show, built from the signed-in person's photos only. Both use one function to turn a photo into a slide, so a change to one reaches the other.
- It's a separate route, so the reveal check on `/show` isn't touched or loosened (N3).
- `/:year/preview` reuses the show's page component with its own address and wording.

## Tasks

- [x] **1. feat(preview): add an API for my own slides**
  - Covers: R2, N1, N2, N3
  - Verify: service tests before the reveal: only my photos come back, nothing about the other person's is in the response, switched-off clips are left out, ready and revealed states don't change, and the real show is still refused. Route tests: the request can't name another person, signed-out visitors are refused, and unstarted years aren't found. Manual: none

- [ ] **2. feat(preview): add the preview page and button**
  - Covers: R1, R3, R4, R5, R6, N4, N5
  - Verify: manual: preview 2027 on a computer, with a caption, a place and a switched-off clip; exit and return to 2027; check there's no button on 2026; try it at phone width

- [ ] **3. docs: close out photo-preview plan**
  - Change: update the README, delete this folder, and open the PR into `develop`, closing #19
  - Verify: README links resolve

## Coverage

| Requirement | Tasks |
|---|---|
| R1, R3, R4, R5, R6 | 2 |
| R2 | 1 |
| N1, N2, N3 | 1 |
| N4, N5 | 2 |
