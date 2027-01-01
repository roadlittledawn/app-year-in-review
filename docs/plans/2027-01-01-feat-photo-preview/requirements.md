# Preview my photos: Requirements

Status: Approved
Date: 2027-01-01
Branch: feat/photo-preview
Issue: [#19](https://github.com/roadlittledawn/app-year-in-review/issues/19)

## Problem

Before the reveal, the only way to see how our photos will look in the show is `/show/local`. It needs the original files on that computer, and leaves out captions, places and other changes made in the app.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Player | The same start screen and player as the real show | The preview and the show can't drift apart |
| When it's offered | Until that year's show has started | After that, the real show has everything |
| `/show/local` | Keep it as a backup, unlinked as it is now | User agreed. It still works if sign-in, the database or storage is down on the night. |

## Functional requirements

- **R1.** Before a year's reveal, its page has a **Preview my photos** button once I've added at least one photo.
- **R2.** The preview plays my photos for that year as they'll appear in the show: dates, captions, places and Live Photo clips. Clips I've switched off play as stills.
- **R3.** Theme, seconds per photo, order, captions, places and Live Photos can be set as in the show, and are remembered with the same settings.
- **R4.** The start screen says it's a preview with only my photos, and that nothing has been revealed.
- **R5.** Leaving the preview returns to that year's page.
- **R6.** With no photos, the preview's address says there's nothing to preview yet.

## Non-functional requirements

- **N1.** The server picks the photos by who is signed in, never by anything in the request. The preview never contains the other person's photos, links, count or ready state.
- **N2.** Previewing changes nothing: not ready states, the reveal or any photo.
- **N3.** The real show's API stays closed until the reveal.
- **N4.** It works on a phone as well as a computer.
- **N5.** Opening the preview during an upload gives the browser's warning first.

## Out of scope

- Previewing a single photo or a selection
- Sharing a preview

## Success criteria

- Each of us can watch our own 2027 photos at any point in the year, on a phone or a computer, and learn nothing about the other's.
