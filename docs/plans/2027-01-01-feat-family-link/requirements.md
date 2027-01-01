# Family viewing link: Requirements

Status: Approved
Date: 2027-01-01
Branch: feat/family-link
Issue: [#5](https://github.com/roadlittledawn/app-year-in-review/issues/5)

## Problem

After the reveal, family would like to watch the slideshow too, but every page that shows our photos requires being one of the two contributors. Family members shouldn't need a clang-auth account just to watch.

## Decisions

Settled during planning. Don't reopen these without a reason.

| Topic | Decision | Why |
|---|---|---|
| Access | A secret link, with no sign-in or password | User's choice. Nothing for family to register for or remember. |
| Photos | The whole show, including Live Photo clips | User's choice. Nothing extra to manage. |
| Details | Captions and place names are included | User's choice. Same as our own show. |
| Expiry | Works until turned off or replaced | User's choice. Family can rewatch any time. |
| Photo size | Medium (2048px) for every guest | User's choice. Starts faster and uses less data. |
| CDN | None for now | Medium photos should be light enough for a family audience. |
| Number of links | One working link per year, shared by both contributors | Simple to understand and to turn off |

## Functional requirements

**Managing the link** (contributors)
- **R1.** After the reveal, either contributor can create the family link for that year's show.
- **R2.** Before the reveal, a link can't be created, and the app doesn't offer one.
- **R3.** Either contributor can see the current link and copy it, including on a later visit.
- **R4.** Either contributor can turn the link off, after confirming.
- **R5.** Either contributor can replace the link with a new one, after confirming. The old one stops working.

**Watching** (guests)
- **R6.** Anyone who opens a working link can play the slideshow without signing in.
- **R7.** The show contains both people's photos, Live Photo clips, captions and places, as they are when the link is opened. A clip its owner switched off isn't included.
- **R8.** Guests have the same player controls and settings as contributors, remembered on their own device.
- **R9.** A link that is wrong, turned off or replaced shows a short message that it isn't working. The message is the same in every case.
- **R10.** A link keeps showing its own year's photos after the app moves on to another year.
- **R11.** The guest pages read correctly for family: no links to the contributors' pages, and no wording such as "from both of you".

## Non-functional requirements

- **N1.** A link can't be guessed: it contains at least 128 random bits.
- **N2.** A link gives read access to one year's show and nothing else. Every other page and API route still requires a contributor.
- **N3.** What guests receive never includes emails, names, who added a photo, GPS coordinates, or links to the large photos.
- **N4.** Turning off or replacing a link blocks new visits immediately. A show that's already open may keep loading photos for up to 18 hours, until its signed photo links expire.
- **N5.** The link isn't indexed by search engines, sent to other sites as a referrer, or written to the app's own logs.
- **N6.** The show works on current Safari and Chrome, on iPhone, Android and computers.
- **N7.** Requests from guests are rate-limited.

## Out of scope

- Hiding individual photos from family
- Passwords, expiry dates, or a separate link per person
- View counts, downloads and comments
- A CDN
- A page listing past years

## Open questions

None. The design settles rate limiting (N7) and managing an earlier year's link.

## Success criteria

- We text the link to a family member, and they watch the show on their phone without help or an account.
- After we turn the link off, opening it again shows the "isn't working" message.
