# Year in Review

A private app for two people to collect their favorite photos of the year in secret, then watch them together. Live at [yearinreview.clintonlangosch.com](https://yearinreview.clintonlangosch.com), with sign-in through clang-auth.

## Using it

1. Start the year, if nobody has yet. Each person adds photos to it. Until the show starts, the other sees only how many there are.
2. Both press **I'm ready**, then either presses **Start the show**. That reveals everything and can't be undone.
3. On a Mac, open the show full screen and send it to the TV with AirPlay.

Before the show starts, **Preview my photos** plays the real slideshow with only your own photos. It doesn't reveal anything or mark you ready.

`/show/local` is a backup that plays photos straight from the computer. It doesn't need sign-in, and nothing is uploaded or revealed.

### Years

Each year has its own page, such as `/2026`, with its own photos, reveal and family link. The home page opens the newest one, and the buttons at the top switch between them.

When a new calendar year begins (Pacific time), a **Start** button appears for it. Either person can press it, and it can't be undone in the app. Earlier years stay as they are, and their shows can be watched again.

After a show has started, you can still edit and delete your own photos. Adding more asks for confirmation, because they appear in the show right away, including for family. The app also asks before adding photos dated in a different year. A photo can't be moved between years: delete it and add it to the other one.

### Sharing with family

Once the show has started, either person can create a **Family link** on that year's page. Anyone with the link can watch the slideshow without signing in, including captions and places. They can't see anything else.

Each year has one link, which works until someone replaces it or turns it off. That stops new visits right away, but a show that's already open can keep loading photos for up to 18 hours.

### Photos and Live Photos from a Mac

The app takes JPEG or PNG photos and MP4 clips. Apple Photos exports originals as HEIC and MOV, so convert the exported folder first:

```sh
scripts/convert-export.sh "$HOME/Desktop/My export"   # needs ffmpeg for the clips
```

Then press **Add photos** and choose everything in the new "(converted)" folder. A clip is matched to the photo with the same name. Choosing the folder again adds only what's missing. To show a Live Photo as a still, open it and switch off **Play Live Photo in the show**.

Phones offer photos only, and an iPhone sends just the still of a Live Photo.

## Development

Needs Node 24. Copy `.env.example` to `.env.local` and fill it in with **test** settings, never the production database or the `prod` storage prefix.

```sh
npm install
npm run dev     # http://yearinreview.localtest.me:3010, with clang-auth running locally
npm run dev:https # the same over https, which adding Live Photo clips needs
npm run typecheck && npm run lint && npm test && npm run build
```

The database tests run only when `MONGODB_URI` is set and `MONGODB_DB` is `yearinreview-test`.

Netlify deploy previews can't show photos: they have no AWS keys, and the photo bucket doesn't accept their address. Test photos and slideshows locally.

`/family/*` is limited to about 60 visits a minute from each address, in `netlify.toml`.

To sign in locally, clang-auth needs this app registered with the slug `yearinreview` and the origins `http://yearinreview.localtest.me:3010` and `https://yearinreview.localtest.me:3010`, and a user with access to it who is also in `CONTRIBUTOR_EMAILS`.

A year exists once it has a record in the `reviews` collection. Every API address that deals with photos or the show names its year, as in `/api/years/2026/show`.

## Releasing

Branch from `develop` and open a PR into it. To release, open a PR from `develop` to `main`. Merging it deploys production on Netlify. Both branches require CI and the Netlify preview to pass.
