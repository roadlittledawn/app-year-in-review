# Videos in the slideshow: Requirements

Status: Approved
Date: 2027-01-01
Branch: feat/videos
Issue: [#6](https://github.com/roadlittledawn/app-year-in-review/issues/6)

## Problem

Some of the year's best moments are videos, and the app takes only photos and Live Photo clips. iPhone videos are large (one 56-second sample is 374 MB) and recorded in 4K HDR, so they can't be uploaded and played as they are. Most are also longer than anyone wants in a slideshow.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Longest video | 30 seconds | User agreed. Keeps the show moving, and a file to about 30 MB. |
| Choosing the part | A trimmer with a draggable window and handles | User's idea. Familiar from iPhone. |
| Which videos can be trimmed | Every one, not just those over 30 seconds | User's request. Often only a few seconds matter, such as the chorus of a song. |
| What's stored | Only the chosen part, as 1080p MP4 | User agreed. Originals would take over 10 times the space. |
| Trimming after adding | A video in the app can be made shorter. Getting back a part that was cut means deleting it and adding the original again. | User's request. Only the kept part is stored. |
| In the show | Plays its full length with sound, then moves on | User agreed |
| Phones | Computers first. A separate **Add a video** button for phones becomes its own issue. | User agreed. Mixing videos into the iPhone picker might change how photos arrive. |

## Functional requirements

**Adding**
- **R1.** On a computer, **Add photos** also accepts videos (MOV and MP4) that have no photo of the same name.
- **R2.** Every video opens in the trimmer before it uploads. One of 30 seconds or less starts with all of it chosen, so adding it whole takes one press.
- **R3.** Several videos open one after another, and each can be skipped. When all the remaining ones are 30 seconds or less, one button adds them all whole.
- **R4.** The date, time and place come from the video when it has them, and can be edited like a photo's.
- **R5.** Progress is shown for each video while it converts and uploads. One that fails can be retried without trimming it again.
- **R6.** Adding the same video file again adds nothing.

**Trimming**
- **R7.** The trimmer shows a strip of frames from the whole video, with a window that starts at 30 seconds long, or the whole video if it's shorter.
- **R8.** Dragging the window moves it. Dragging either end changes its length, from 1 second up to 30.
- **R9.** A large preview follows while dragging. **Play** repeats the chosen part, with sound.
- **R10.** The chosen length, and its start and end times, are always visible.
- **R11.** It works with a keyboard: each handle and the window can be focused and moved with the arrow keys, a tenth of a second at a time.
- **R18.** A short part of a long video can be chosen precisely: the strip can zoom in around the window, so 6 seconds of a 4-minute song isn't a sliver.

**In the app and the show**
- **R19.** I can trim a video I've already added, in the same trimmer. It can only get shorter.
- **R20.** Before saving, the app says that what's cut can't be brought back from the app. The date, caption and place are kept.
- **R21.** If saving a new trim fails, the video stays as it was.
- **R12.** My videos appear among my photos with a video label and their length. Opening one plays it, and allows editing and deleting.
- **R13.** In the show, a video plays once in full and then the show moves on, whatever the time per photo.
- **R14.** Pause, back, next, captions and places work as they do for photos.
- **R15.** **Video sound** can be switched off in the show settings. It's on by default. Live Photos stay silent.
- **R16.** Videos also play in the preview and through family links.
- **R17.** If a video can't play or loads too slowly, its still image is shown for the usual time, and the show continues.

## Non-functional requirements

- **N1.** Colors look natural. HDR videos aren't gray or washed out, whichever browser they're added from.
- **N2.** The original never leaves the computer, and nothing outside the chosen part is uploaded.
- **N3.** Stored videos contain no location data.
- **N4.** Before the reveal, nothing shows that the other person has added videos. The count stays a single number.
- **N5.** A 1 GB original doesn't make the page run out of memory.
- **N6.** Stored videos play on current Safari and Chrome, on a Mac, an iPhone and Android.

## Out of scope

- Adding videos from a phone
- Cropping, filters, joining videos, or several parts of one video in a single step
- Bringing back a part that was cut, without adding the original again
- Music, and lowering it under videos (#2)

## Success criteria

- We add a concert video, pick just the 6 seconds of the chorus, and see and hear it in the preview with the right colors.
