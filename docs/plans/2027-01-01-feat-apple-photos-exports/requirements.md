# Apple Photos exports: Requirements

Status: Approved
Date: 2027-01-01
Branch: feat/apple-photos-exports
Issue: [#20](https://github.com/roadlittledawn/app-year-in-review/issues/20)

## Problem

Apple Photos exports originals as HEIC photos and MOV clips. Adding them means running a script in a terminal with ffmpeg installed, so in practice only one of us can add Live Photos. The app should take the exported folder's contents as they are.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Where clips are converted | In the browser, with the Mediabunny library | Tested on 15 real clips in both Safari and Chrome: all converted, in 0.4 to 1.4 seconds each, with sound and no location data. No server work. |
| HEIC outside Safari | Left out, with one message to use Safari | User agreed. Chrome opened none of 5 test photos. A decoder is a large download to maintain. |
| The same photo from two places | Ask, based on the same date and time to the second | User agreed. The phone's JPEG and the Mac's HEIC are different files. Burst photos can share a second, so it can't be automatic. |
| Conversion script | Keep it, as a fallback | It still helps someone who can't use Safari |

## Functional requirements

**Choosing files**
- **R1.** On a computer, **Add photos** accepts HEIC, JPEG and PNG photos, and MOV and MP4 clips.
- **R2.** On a phone or tablet, the picker still offers only photos, and an iPhone still sends JPEGs.
- **R3.** A MOV is attached to the photo with the same name. If there's an MP4 of that name too, the MP4 is used.
- **R4.** When the browser can't open HEIC, those photos and their clips are left out. One message says how many, and to use Safari. Everything else can still be added.
- **R5.** Clips with no matching photo, and files the app can't use, are listed by name, as now.

**Adding**
- **R6.** Clips play in the show on current Safari and Chrome, the right way up, at their full length, and keep their sound in the stored file. The show plays clips muted, as now.
- **R7.** If a clip can't be converted, its photo is still added. The clip is reported and can be retried.
- **R8.** Choosing the same files again adds nothing, and doesn't ask about photos that are already there.
- **R9.** When a new photo has the same date and time as one of mine in that year, the app says how many and offers to skip them. Skipping is the default.
- **R10.** Questions about a finished show, other years and likely duplicates appear in one dialog, which shows how many photos will be added.

## Non-functional requirements

- **N1.** No clip added through the app contains location data, including MP4s.
- **N2.** The duplicate check looks only at the signed-in person's photos. It never hints at the other person's.
- **N3.** The conversion library loads only when there's a clip to convert, never on a phone that's just adding photos.
- **N4.** A full export, about 150 photos and 115 clips, can be added in one go without the page running out of memory.

## Out of scope

- Standalone videos (#6)
- Live Photo clips from an iPhone (#28)
- Adding a clip to a photo that was added from a phone. Skipping a likely duplicate skips its clip too. To get the clip, delete the phone's copy and add the exported one.
- Crops and edits made in Apple Photos. **Export Unmodified Original** leaves them out, as it does today.
- Spotting a likely duplicate after its date has been edited in the app

## Success criteria

- Brie can export from Apple Photos, choose everything in the folder in Safari, and see the Live Photos play in the preview, with no terminal and no help.
