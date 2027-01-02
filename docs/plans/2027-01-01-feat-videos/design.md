# Videos in the slideshow: Design

Status: Approved
Date: 2027-01-01
Requirements: [requirements.md](requirements.md)

## Overview

A video is stored like a photo that has a clip: three JPEG sizes of one frame, plus an MP4 in the existing `clip` file. Editing, deleting, ordering, previews, family links and the reveal rules then work without separate versions. What's new is choosing the part, converting it, and letting the player wait for a video to end.

## What testing showed

Four of five sample videos are 4K HDR (HLG, 10-bit) at 60 frames a second. Cutting 30 seconds to 1080p:

| | Chrome | Safari |
|---|---|---|
| 12 frames for the strip | under 1 second | 1–2 seconds |
| Converting 30 seconds | 5–6 seconds | 16–46 seconds |
| Color, against macOS's own conversion | Close | Washed out |

Task 1 settled both open questions:

- **Color:** Safari labels HDR frames as ordinary video. Putting the right label back fixes it, and all four HDR samples then match Chrome's. A 30-second cut takes about 21 seconds.
- **Sound:** after one click, videos started later play with sound in Safari and Chrome, with a new element for each.

## Data

Three optional fields on `photos`. No migration: a record without `kind` is a photo.

| Field | Type | Meaning |
|---|---|---|
| `kind` | `"video"`, or missing | A video rather than a photo |
| `seconds` | number | The stored video's length |
| `fileId` | string | Where its files are, when that isn't the record's own id. Set when a video is trimmed again. |

- `hasClip` is true only once the MP4 has arrived. A video without it isn't listed or played, so an interrupted upload never shows up as a photo.
- Slides in the show gain the same two fields, including for family links.
- If we went back to the previous version, a video would appear as a still with a silent clip. Nothing would break.

## Adding a video

1. **Recognize it.** A MOV or MP4 with no photo of the same name is a video. So is one with a matching name that's over 10 seconds, since Live Photo clips last about 3.
2. **Read it.** Length, local date and time, and location come from the file's details, without loading all of it.
3. **Fingerprint it.** Photos are hashed whole. That would load a whole video into memory, so a video's fingerprint is its size plus a hash of samples from its start, middle and end (N5).
4. **Choose the part** in the trimmer. A video of 30 seconds or less starts with all of it chosen.
5. **Convert and upload.** Mediabunny cuts the part and writes H.264 and AAC, at 1080p and 30 frames a second at most. The bit rate follows the picture size, so small videos don't grow. The still is the first frame of the chosen part. Time limits depend on progress rather than total time, because Safari slows down when hidden.

## The trimmer

- One element plays the original for the preview, moved as the handles move. Chrome and Safari both open the HDR samples directly.
- On a long video, the strip can zoom to the part around the window and scrolls as the window nears its edge. Frames for the zoomed part are made when it's needed.
- Strip frames are drawn one by one as they're ready, so the trimmer can be used straight away.
- The window and both handles are sliders to assistive technology, with the times as their values.
- The rules for moving and resizing live in a plain function with its own tests, apart from the drawing.

## Trimming again

- The trimmer opens the stored MP4, and the chosen part is converted again. Each time loses a little quality, which shouldn't be noticeable once or twice.
- The new MP4 and still are uploaded under a new `fileId`. Only when they've all arrived does the record switch to them, in one update. Then the old files are deleted. If anything fails before the switch, nothing has changed (R21).
- New files are needed in any case: browsers keep a copy of each file for up to a week, so replacing one in place could keep showing the old cut.
- The fingerprint doesn't change, so adding the original again still counts as already added. Deleting the video first allows it.
- It counts as an edit, so it works after the reveal without the "finished show" question. A show that's already open may miss that video until it's reloaded, and carries on.

## The player

- A video slide moves on when the video ends, not on the timer. If it stalls for several seconds, the slide falls back to its still (R17).
- The still appears first and the video starts over it, as Live Photos do now.
- **Sound:** browsers can refuse sound that doesn't start from a click. Pressing **Start slideshow** unlocks it. If sound is refused, the video plays silently with a **Turn on sound** button.
- In Ken Burns, videos aren't zoomed or panned.

## Risks

| Risk | Impact | Likelihood | Response |
|---|---|---|---|
| Safari's colors can't be fixed | High | Medium | Settle it first, in task 1. Options: take frames from Safari's own video playback, or convert HDR colors ourselves with WebGL. Fallback: ask people to add HDR videos in Chrome. |
| Safari refuses sound | Medium | Medium | Also tested in task 1, with the button as a fallback |
| Conversion is slow on an older Mac | Medium | Medium | Progress for each video, and a reminder to keep the page in view |
| Large downloads for family on phones | Medium | Low | Only nearby videos are downloaded, as with clips now |

## Alternatives considered

| Alternative | Why not |
|---|---|
| Convert on a server | Uploading a 374 MB original first, plus a service to run and pay for |
| A separate collection for videos | Every feature would need to handle two kinds of record |
| Trim with typed times | Hard to use without seeing the video |
