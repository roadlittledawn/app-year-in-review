# Multiple years: Requirements

Status: Approved
Date: 2027-01-01
Branch: feat/multiple-years
Issue: [#3](https://github.com/roadlittledawn/app-year-in-review/issues/3)

## Problem

The app works on one year at a time, set by hand in `REVIEW_YEAR`. Moving it to 2027 would hide 2026 from both of us. Leaving it at 2026 would put new photos straight into a show that's finished and shared with family. We want to collect 2027 photos all year and still be able to go back to 2026.

## Decisions

Settled during planning. Don't reopen these without a reason.

| Topic | Decision | Why |
|---|---|---|
| Navigation | Each year has its own address, such as `/2027`, and a year switcher | User agreed. Works with bookmarks and the back button. |
| Home page | Opens the newest started year | User agreed. It's the one we're adding to. |
| Starting a year | A button in the app replaces `REVIEW_YEAR` | User agreed. No settings change or deploy each January. |
| After the reveal | Captions, dates, places, clip playback and deletions stay open. Adding photos needs confirmation. | User agreed. Family sees additions too. |
| Dates from another year | Warn, but allow them | User agreed. Camera dates can be wrong. |
| Albums from before 2026 | A separate issue | User agreed. Nothing here depends on it. |

## Functional requirements

**Years**
- **R1.** Each started year has its own page with my photos, uploads, ready states and reveal.
- **R2.** The home page opens the newest started year.
- **R3.** A switcher on each year's page lists every started year, newest first.
- **R4.** When the current calendar year hasn't been started, either person can start it with one button. Both then see it.
- **R5.** A year that hasn't been started, or an address that isn't a year, shows "not found".
- **R6.** Each revealed year's show can be replayed from that year's page.
- **R7.** A revealed year's family link is managed on that year's page. Existing links keep working.

**Adding photos**
- **R8.** Adding photos or clips to a revealed year asks for confirmation first, and says that they'll appear in the finished show, including for family.
- **R9.** When chosen photos have dates outside the page's year, the app says how many and offers to add them all, leave those out, or cancel. Photos without a date don't count.
- **R10.** When both R8 and R9 apply, there's one dialog, not two.
- **R11.** Editing and deleting my own photos works the same before and after the reveal.

## Non-functional requirements

- **N1.** Before a year's reveal, nothing in the app or its API gives away the other person's photos for that year beyond the count and ready state. Other years being revealed makes no difference.
- **N2.** The server enforces R8. If one person starts the show while the other is uploading, the remaining uploads are refused until confirmed.
- **N3.** Leaving a year's page during an upload gives the browser's warning, as closing the tab does now.
- **N4.** All 2026 photos, its reveal and its family link carry over with no migration.
- **N5.** A page left open from before the release can't add photos to the wrong year.

## Out of scope

- Importing albums from before 2026, or starting a year that was skipped
- Moving a photo to another year
- Undoing a started year
- Previewing my own photos (#19), which comes next
- A way for family to browse several years

## Open questions

None.

## Success criteria

- We start 2027 in the app, add photos to it, and can still watch 2026.
- The 2026 show and its family link are unchanged by anything we add to 2027.
