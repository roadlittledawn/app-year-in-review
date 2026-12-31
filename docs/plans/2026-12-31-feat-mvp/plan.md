# Year in Review MVP: Plan

Status: Draft
Date: 2026-12-31
Branch: feat/mvp

One file instead of three, because it has to be used tonight.

## Problem

Every Dec 31 we watch a slideshow of our favorite photos of the year. A shared Apple Photos album lets each of us see the other's picks beforehand, and its slideshow is buggy. This app keeps each person's photos hidden until both are ready, then plays them together full screen.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Repo and address | Private `roadlittledawn/app-year-in-review`, at `yearinreview.clintonlangosch.com` | `app-*` naming. clang-auth needs a subdomain. |
| Separate from clang-photo-manager | Yes | That app has no photo ownership, which is the core of this one |
| Hosting | Netlify | User's choice. DNS and CLI are already there. |
| Stack | TypeScript, Next.js, Tailwind, Vitest, GitHub Actions | dev-standards defaults |
| API style | A few REST route handlers, not GraphQL | Only a handful of endpoints, used by one app |
| Data | MongoDB Atlas, own project and free cluster | Matches the other apps |
| Photos | New private S3 bucket, uploaded directly from the browser with presigned URLs | Avoids function body limits |
| Image processing | In the browser: read metadata, then make three JPEGs: thumbnail (480px), medium (2048px), large (3840px) | Safari can decode HEIC. Sharp's prebuilt binaries can't. |
| Originals | Not stored | They stay in Apple Photos |
| Reveal | Both mark ready, then either starts the show | User's choice |
| TV | Mac browser over AirPlay | Apple TV has no browser |
| Place names | Amazon Location reverse geocoding, called by the server with `IntendedUse: Storage` | User chose an online service. AWS already holds the photos. |

## Functional requirements

**Access**
- **R1.** Signed-out visitors go to the clang-auth login and return afterward.
- **R2.** Only the two contributors can use the app.

**Photos**
- **R3.** A contributor can select and upload many photos at once, with progress and retry per photo.
- **R4.** Date taken, GPS location and caption are read from the file when present.
- **R5.** A contributor can edit the date, caption and place of their own photos.
- **R6.** A contributor can delete their own photos.
- **R7.** Photos with no date are flagged so they can be fixed.

**Surprise**
- **R8.** Before the reveal, a contributor sees only a count of the other's photos and whether they're ready.
- **R9.** Each contributor can mark themselves ready, and undo it until the show starts.
- **R10.** Once both are ready, either can start the show. Starting it is the reveal, and it can't be undone.

**Slideshow**
- **R11.** It plays both people's photos full screen, one per slide. Classic never crops a photo.
- **R12.** Order is by date taken, earliest first by default, or latest first.
- **R13.** Captions and place names can each be turned on or off.
- **R14.** Seconds per slide can be set from 3 to 30. The default is 8.
- **R15.** Keyboard controls: play/pause, next, back, full screen, exit.
- **R16.** Backup mode plays photos chosen from the Mac without uploading them.
- **R17.** A theme can be chosen: Classic (crossfade, the default) or Ken Burns (slow pan and zoom).
- **R18.** Theme, seconds, order, caption and place settings are chosen before the show, can be changed while it plays, and are remembered on that device.

## Non-functional requirements

- **N1.** The server enforces R8: no response before the reveal contains the other person's photo URLs, captions, dates or places.
- **N2.** The show starts once 10 photos are downloaded (or all, if fewer), then downloads the rest in the background. Each photo is decoded before its transition, and only a few stay decoded. If the large copy is late it uses the medium one, then skips.
- **N3.** The show keeps running if the sign-in token expires partway through, and the Mac's screen stays awake.
- **N4.** The bucket is private. Photo links are signed and expire.
- **N5.** Test photos never mix with the real 2026 photos.
- **N6.** The photo grid loads only thumbnails, as they scroll into view.
- **N7.** A 300-photo show of large images plays with no late or skipped slides.

## Out of scope (GitHub issues)

Multi-photo themes (mosaic, origami), tvOS app, music, family viewing link, videos, browsing several years.

## Design

**Data** (every record carries `year`, so more years can come later)
- `photos`: `year`, `ownerEmail`, `thumbKey`, `mediumKey`, `largeKey`, `takenAt` (local wall-clock time), `caption`, `place`, `lat`, `lng`
- `reviews`: `year`, `ready` (per person), `revealedAt`

**Endpoints**

| Route | Does |
|---|---|
| `GET /api/review` | My photos, the other person's count, ready states |
| `POST /api/photos/presign` | Upload URLs for one photo |
| `POST /api/photos` | Save the photo's details and look up its place |
| `PATCH`, `DELETE /api/photos/:id` | Owner only |
| `PUT /api/review/ready` | Set my own ready state |
| `POST /api/review/start` | Refused unless both are ready. Sets `revealedAt`. |
| `GET /api/show` | Every slide with signed URLs. Refused before the reveal. |

**Pages:** `/` (my photos, upload, ready), `/show` (slideshow), `/show/local` (backup mode). Both slideshows use the same player. A theme is a separate component that receives already-decoded photos, so new themes don't touch loading or timing.

**Auth:** adapted from clang-photo-manager, including its same-origin check on writes. Contributor emails live in an environment variable, not the repo.

**Risks**

| Risk | Response |
|---|---|
| iPhone Safari drops the date or location | Test with one real iPhone photo in task 3. Fields stay editable. |
| Deploy, DNS or certificate delays | Deploy first. Backup mode runs locally. |
| AirPlay stutters | Rehearse in task 2. HDMI is the alternative. |
| Place lookup returns a nearby business | Show town and region, not the business name |

## Tasks

- [x] **1. feat: scaffold app with clang-auth and deploy** (manual check pending)
  - Covers: R1, R2
  - Verify: auth tests (missing, expired, wrong app, not a contributor); manual: sign in at the real address
- [x] **2. feat(show): add slideshow player with local backup mode** (TV check pending)
  - Covers: R4, R11, R12, R13, R14, R15, R16, R17, R18, N2, N3, N7
  - Verify: sort, metadata and loading tests; a sped-up run of 300 generated large photos; manual: play your exported photos on the TV
- [x] **3. feat(photos): add uploads with date, caption and place** (real upload and iPhone check pending)
  - Covers: R3, R4, N4, N5, N6
  - Verify: endpoint tests; manual: one photo from the iPhone keeps its date and place
- [x] **4. feat(photos): edit and delete own photos**
  - Covers: R5, R6, R7
  - Verify: tests that another person's photo can't be changed; manual: edit one photo
- [x] **5. feat(review): add ready states and reveal**
  - Covers: R8, R9, R10, N1
  - Verify: tests that nothing leaks before the reveal; manual: full rehearsal using test data
- [x] **5b. feat(show): play Live Photo clips** (added on the day; TV check pending)
  - A muted clip plays once, then fades to the still. It can be switched off. Clips are MP4, matched to photos by file name and fingerprint.
- [ ] **6. docs: close out mvp plan**
  - Change: move lasting notes to README and AGENTS.md, delete this folder
  - Verify: links resolve. Can wait until after tonight.

Every R and N above is covered by at least one task.
