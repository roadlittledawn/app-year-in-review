# Family viewing link: Design

Status: Approved
Date: 2027-01-01
Requirements: [requirements.md](requirements.md)

## Overview

Each year's review record gains an optional secret token. The family link is `https://yearinreview.clintonlangosch.com/family/<token>`. That page is the only new public address. The server checks the token, then renders the page with the slides and signed medium-size photo links already in it, so guests never call an API.

```mermaid
sequenceDiagram
  participant G as Guest's browser
  participant N as Netlify (rate limit)
  participant A as App
  participant D as MongoDB
  participant S as S3
  G->>N: GET /family/<token>
  N->>A: under the limit
  A->>D: find the revealed year with this token
  alt no match
    A-->>G: 404, "This link isn't working"
  else match
    A->>D: that year's photos
    A-->>G: page with slides and signed links
    G->>S: medium photos and clips, directly
  end
```

## Data model

One new field on `reviews` (one record per year):

| Field | Type | Meaning |
|---|---|---|
| `familyToken` | string, or null/missing | The working link's token. Null or missing means there's no link. |

- The token is 32 random bytes from a cryptographic generator, base64url-encoded: 43 characters, 256 bits (N1).
- It's stored as is, not hashed, because contributors need to see and copy it again later (R3).
- No migration: existing records have no field, which means no link. No index: there's one record per year.

## Interfaces

**Public page** (R6, R7, R9, R10)

`GET /family/:token` finds the record where `familyToken` matches and `revealedAt` is set. The year comes from that record, not from `REVIEW_YEAR`, so old links survive the move to a new year. A malformed, unknown, turned-off or replaced token gets the same 404 page. Responses are never cached.

Each slide has: `id`, `takenAt`, `caption`, `place`, the signed medium link, and the signed clip link when the clip is switched on. Slides are built field by field, so anything added to photo records later stays private by default (N3).

**Contributor API** (R1–R5), behind the existing sign-in and same-origin checks

| Route | Does | Returns |
|---|---|---|
| `GET /api/family-links` | Lists every revealed year, with its token if it has one | `{ links: [{ year, token \| null }] }` |
| `POST /api/family-links/:year` | Creates a link. If one exists, returns that one. | `{ year, token }` |
| `PUT /api/family-links/:year` | Replaces the link | `{ year, token }` |
| `DELETE /api/family-links/:year` | Turns the link off | `{ year, token: null }` |

- Creating and replacing require `revealedAt` to be set in the same database update, so nothing can slip through before the reveal (R2). An unrevealed year gets a 400.
- If both people press Create at once, both get the same link. If both press Replace at once, the last one wins.

**Home page:** a "Family link" section with a row for each revealed year: create, or copy, replace and turn off. It's absent when no year has been revealed. Because it lists every revealed year, the 2026 link can still be managed in 2027. This resolves that open question.

## The gate

The proxy lets a request through without sign-in only when it is a `GET` or `HEAD` for `/family/` plus exactly one path segment. Everything else keeps its current check (N2). The page itself validates the token.

## Playing the show

Contributors and guests share the start screen and player. Only the data source and wording differ (R8, R11). Two changes are needed:

- **Photo source.** The player preloads each photo's "large" copy and falls back to "medium" when it's late. Leaving out the large link would make it preload nothing, and fetch each photo only when its turn came. So the guest page supplies the medium photo as its main copy, and has no fallback.
- **Less downloading.** Today the player downloads the whole show in the background and keeps it. That suits a Mac on home Wi-Fi, but would use a lot of data and memory on a phone. Guests download about 15 photos ahead and release ones far behind. Going back reuses the browser's own cache. The contributors' show is unchanged.

iPhones don't offer full screen for web pages, so the full-screen button is hidden wherever the browser lacks it (N6).

## Rate limiting (N7)

A Netlify redirect rule on `/family/*` that leads back to the same address, limited to 60 requests per minute per IP. Netlify allows two rules like this per project on its free plan. This resolves the other open question, with one uncertainty: the docs don't say how such a rule behaves in front of a Next.js site. Task 3 tests it on a deploy preview. The fallback is a small Netlify edge function on the same path, which has a documented rate-limit setting.

The limit protects against runaway page requests. It isn't what keeps the link secret, since a 256-bit token can't be guessed. It also doesn't cover photo downloads, which go straight to S3. If a link is ever abused, turn it off.

## Security

| Concern | Handling |
|---|---|
| A forwarded link | Accepted: anyone with the link can watch. Replace it to cut off access (R5). |
| Link leaking to other sites | The existing referrer policy sends other sites only the domain, never the path (N5) |
| Search engines | The existing `noindex` header covers every page (N5) |
| Logs | The app never logs the token or the address. Netlify's own request logs, visible to the account owner, may contain it. |
| Previews in messaging apps | Title and description only, no photo |
| Photo links after turning off | Work for 12 to 18 hours after they were issued (N4) |

## Alternatives considered

| Alternative | Why not |
|---|---|
| Family accounts in clang-auth | Rejected in the requirements: family shouldn't have to register |
| A self-contained signed link (JWT), with nothing stored | Can't be turned off or shown again without storing something anyway |
| A separate `familyLinks` collection | Only useful for several links per year, which is out of scope |
| A public JSON API plus a page | Two public addresses to protect instead of one |
| Token after a `#`, so it never reaches server logs | Needs the extra public API, for little gain on a family app |

## Risks

| Risk | Impact | Likelihood | Response |
|---|---|---|---|
| The gate's exception is too wide and exposes private pages | High | Low | Tests for the exact paths and methods that get through, and for near misses |
| Guest data includes something private | High | Low | A test on the exact set of fields sent |
| The rate-limit rule doesn't work with Next.js | Low | Medium | Try it early, in task 3. Fall back to an edge function. |
| Phones struggle: controls don't reappear on tap, or the tab runs out of memory | Medium | Medium | Limit downloading ahead. Check on a real iPhone. |

## Testing, monitoring and rollback

- **Tests:** service tests for link rules and guest data, database tests for the reveal condition and simultaneous creation, gate tests, and loader tests for the download limit.
- **Monitoring:** none added. Errors already reach Netlify's function logs, which is enough at this scale.
- **Rollback:** redeploy the previous version. The extra field is ignored by older code, and links stop working until the feature returns.

## Build order

1. `feat(family): add link storage and contributor API`. R1–R5, N1
2. `feat(family): add public slideshow page`, including the gate. R6–R11, N2–N6
3. `feat(family): rate-limit the public page`, tested on a deploy preview. N7
4. `feat(show): limit how far guests download ahead`. N6
5. `feat(family): add link controls to the home page`. R1–R5
6. `docs: close out family-link plan`
