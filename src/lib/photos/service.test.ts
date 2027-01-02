import { beforeEach, describe, expect, it, vi } from "vitest";
import { placeName } from "./place";
import { BadRequest, checkPhotos, deletePhoto, editPhoto, getPreview, getReview, getShow, NotFound, NotRevealed, presign, presignClip, presignTrim, saveClip, savePhoto, saveTrim, setReady, ShowStarted, startShow, type ReviewState, type Services } from "./service";
import type { PhotoRecord } from "./types";

const ME = "me@example.com";
const OTHER = "other@example.com";
let saved: PhotoRecord[];
let missing: string[];
let removedFiles: string[];
let state: ReviewState;
let s: Services;

beforeEach(() => {
  saved = [];
  missing = [];
  removedFiles = [];
  state = { ready: [], revealedAt: null };
  const same = (p: PhotoRecord, q: Pick<PhotoRecord, "year" | "ownerEmail" | "fingerprint">) =>
    p.year === q.year && p.ownerEmail === q.ownerEmail && p.fingerprint === q.fingerprint;
  s = {
    year: 2026,
    contributors: [ME, OTHER],
    reviews: {
      get: async () => state,
      setReady: async (_year, email, ready) => {
        if (state.revealedAt) return false;
        state.ready = [...state.ready.filter((e) => e !== email), ...(ready ? [email] : [])];
        return true;
      },
      reveal: async (_year, everyone) => {
        if (!state.revealedAt && !everyone.every((e) => state.ready.includes(e))) return false;
        state.revealedAt ??= new Date();
        return true;
      },
    },
    years: { list: async () => [], start: async () => {} },
    familyLinks: { list: async () => [], create: async () => null, set: async () => false, findYear: async () => null },
    repo: {
      listAll: async (year) => saved.filter((p) => p.year === year),
      listByOwner: async (year, ownerEmail) => saved.filter((p) => p.year === year && p.ownerEmail === ownerEmail),
      countByOthers: async (year, ownerEmail) => saved.filter((p) => p.year === year && p.ownerEmail !== ownerEmail).length,
      hasFingerprint: async (year, ownerEmail, fingerprint) => saved.some((p) => same(p, { year, ownerEmail, fingerprint })),
      insert: async (photo) => {
        if (saved.some((p) => p._id === photo._id || same(p, photo))) return false;
        saved.push(photo);
        return true;
      },
      findByFingerprint: async (year, ownerEmail, fingerprint) => saved.find((p) => same(p, { year, ownerEmail, fingerprint })) ?? null,
      markClip: async (_year, ownerEmail, id) => {
        const found = saved.find((p) => p._id === id && p.ownerEmail === ownerEmail);
        return found ? Object.assign(found, { hasClip: true }) : null;
      },
      update: async (year, ownerEmail, id, change) => {
        const found = saved.find((p) => p._id === id && p.year === year && p.ownerEmail === ownerEmail);
        return found ? Object.assign(found, change) : null;
      },
      remove: async (year, ownerEmail, id) => {
        const before = saved.length;
        saved = saved.filter((p) => !(p._id === id && p.year === year && p.ownerEmail === ownerEmail));
        return saved.length < before;
      },
      find: async (year, ownerEmail, id) => structuredClone(saved.find((p) => p._id === id && p.year === year && p.ownerEmail === ownerEmail) ?? null),
      setPendingFiles: async (_year, ownerEmail, id, pendingFileId) => {
        Object.assign(saved.find((p) => p._id === id && p.ownerEmail === ownerEmail) ?? {}, { pendingFileId });
      },
      usePendingFiles: async (_year, ownerEmail, id, pendingFileId, videoSeconds) => {
        const found = saved.find((p) => p._id === id && p.ownerEmail === ownerEmail && p.pendingFileId === pendingFileId);
        if (!found) return null;
        delete found.pendingFileId;
        return Object.assign(found, { fileId: pendingFileId, videoSeconds });
      },
    },
    storage: {
      uploadUrl: async (year, id, size) => `put:${year}/${id}/${size}`,
      viewUrl: async (year, id, size) => `get:${year}/${id}/${size}`,
      exists: async (_year, _id, size) => !missing.includes(size),
      remove: async (_year, id) => void removedFiles.push(id),
    },
    findPlace: vi.fn(async () => "Portland, Oregon"),
  };
});

const photo = (change: object = {}) => ({
  id: crypto.randomUUID(),
  fingerprint: crypto.randomUUID(),
  takenAt: "2026-07-04T18:22:10",
  caption: " Lake ",
  lat: 45.5,
  lng: -122.6,
  ...change,
});

describe("uploads", () => {
  it("gives an address for each size, and spots a photo already added", async () => {
    const first = await presign(s, ME, { fingerprint: "a" });
    expect(first).toMatchObject({ duplicate: false, urls: { thumb: expect.stringContaining("/thumb") } });
    await savePhoto(s, ME, photo({ fingerprint: "a" }));
    expect(await presign(s, ME, { fingerprint: "a" })).toEqual({ duplicate: true });
    // Saying "duplicate" to the other person would give the photo away.
    expect(await presign(s, OTHER, { fingerprint: "a" })).toMatchObject({ duplicate: false });
  });

  it("saves the details under the signed-in person, whatever the request says", async () => {
    await savePhoto(s, ME, photo({ ownerEmail: OTHER, year: 1999 }));
    expect(saved[0]).toMatchObject({
      ownerEmail: ME,
      year: 2026,
      takenAt: "2026-07-04T18:22:10",
      caption: "Lake",
      place: "Portland, Oregon",
    });
  });

  it("saves a photo that has no date, caption or location", async () => {
    await savePhoto(s, ME, { id: crypto.randomUUID(), fingerprint: "bare" });
    expect(saved[0]).toMatchObject({ takenAt: null, caption: null, place: null, lat: null });
    expect(s.findPlace).not.toHaveBeenCalled();
  });

  it("refuses a photo whose files haven't all arrived", async () => {
    missing = ["large"];
    await expect(savePhoto(s, ME, photo())).rejects.toThrow("hasn't finished uploading");
    expect(saved).toHaveLength(0);
  });

  it("returns null when the photo is already saved", async () => {
    const same = photo();
    expect(await savePhoto(s, ME, same)).not.toBeNull();
    expect(await savePhoto(s, ME, same)).toBeNull();
    expect(saved).toHaveLength(1);
  });

  it.each([
    null,
    [],
    photo({ id: "../../other" }),
    photo({ fingerprint: "" }),
    photo({ takenAt: "yesterday" }),
    photo({ takenAt: "2026-02-30T10:00:00" }),
    photo({ caption: "x".repeat(501) }),
    photo({ lat: 91 }),
    photo({ lng: null }),
    photo({ lat: "45" }),
  ])("refuses a bad request (%#)", async (body) => {
    await expect(savePhoto(s, ME, body)).rejects.toBeInstanceOf(BadRequest);
  });
});

describe("checking for photos already added", () => {
  const ask = async (photos: unknown, year = 2026) => (await checkPhotos({ ...s, year }, ME, { photos })).results;
  const at = "2026-07-04T18:22:10";

  it("tells the same file, the same moment and a new photo apart", async () => {
    await savePhoto(s, ME, photo({ fingerprint: "a", takenAt: at }));
    await savePhoto(s, ME, photo({ fingerprint: "undated", takenAt: null }));
    const asked = [{ fingerprint: "a", takenAt: at }, { fingerprint: "b", takenAt: at }, { fingerprint: "c", takenAt: "2026-07-04T18:22:11" }, { fingerprint: "d", takenAt: null }, { fingerprint: "a" }];
    expect(await ask(asked)).toEqual(["added", "similar", "new", "new", "added"]);
    expect(await ask(asked, 2027)).toEqual(["new", "new", "new", "new", "new"]);
    expect(await ask([])).toEqual([]);
    expect(saved).toHaveLength(2);
  });

  it("never hints at the other person's photos", async () => {
    await savePhoto(s, OTHER, photo({ fingerprint: "a", takenAt: at }));
    expect(await ask([{ fingerprint: "a", takenAt: at }, { fingerprint: "b", takenAt: at }])).toEqual(["new", "new"]);
  });

  it("refuses a bad request", async () => {
    for (const photos of [undefined, "a", [null], [{}], [{ fingerprint: "a", takenAt: "soon" }], Array(5001).fill({ fingerprint: "a" })]) {
      await expect(ask(photos)).rejects.toBeInstanceOf(BadRequest);
    }
  });
});

describe("Live Photo clips", () => {
  it("attaches a clip to the matching photo, keeping its edits", async () => {
    const mine = (await savePhoto(s, ME, photo({ fingerprint: "a" })))!;
    await editPhoto(s, ME, mine.id, { caption: "Edited" });
    expect(await presignClip(s, ME, { fingerprint: "a" })).toEqual({ status: "upload", url: `put:2026/${mine.id}/clip` });
    expect(await saveClip(s, ME, { fingerprint: "a" })).toMatchObject({ id: mine.id, hasClip: true, caption: "Edited" });
    expect(await presignClip(s, ME, { fingerprint: "a" })).toEqual({ status: "attached" });
  });

  it("never matches the other person's photo, or an unfinished upload", async () => {
    await savePhoto(s, OTHER, photo({ fingerprint: "a" }));
    expect(await presignClip(s, ME, { fingerprint: "a" })).toEqual({ status: "no-photo" });
    await expect(saveClip(s, ME, { fingerprint: "a" })).rejects.toBeInstanceOf(NotFound);
    missing = ["clip"];
    await expect(saveClip(s, OTHER, { fingerprint: "a" })).rejects.toThrow("hasn't finished uploading");
    expect(saved[0].hasClip).toBeUndefined();
  });

  it("is in the show only for photos that have one", async () => {
    await savePhoto(s, ME, photo({ fingerprint: "a" }));
    await savePhoto(s, ME, photo({ fingerprint: "b" }));
    await saveClip(s, ME, { fingerprint: "a" });
    state = { ready: [ME, OTHER], revealedAt: new Date() };
    expect((await getShow(s)).slides.map((slide) => !!slide.urls.clip)).toEqual([true, false]);
  });
});

describe("videos", () => {
  const video = (change: object = {}) => photo({ videoSeconds: 6.5, ...change });
  const reveal = () => void (state = { ready: [ME, OTHER], revealedAt: new Date() });

  it("gets an address for the video itself too", async () => {
    expect(await presign(s, ME, { fingerprint: "a", video: true })).toMatchObject({ urls: { large: expect.any(String), clip: expect.stringContaining("/clip") } });
    expect(await presign(s, ME, { fingerprint: "a" })).not.toHaveProperty("urls.clip");
  });

  it("is saved with its length, date and place, and plays in the preview and the show", async () => {
    expect(await savePhoto(s, ME, video())).toMatchObject({
      videoSeconds: 6.5, hasClip: true, takenAt: "2026-07-04T18:22:10", place: "Portland, Oregon", clipUrl: expect.stringContaining("/clip"),
    });
    reveal();
    for (const { slides } of [await getPreview(s, ME), await getShow(s)]) {
      expect(slides).toMatchObject([{ videoSeconds: 6.5, urls: { clip: expect.stringContaining("/clip") } }]);
    }
    // There's no switch for this on a video.
    await editPhoto(s, ME, saved[0]._id, { playClip: false });
    expect((await getShow(s)).slides[0].urls.clip).toBeDefined();
  });

  it("isn't saved at all until every file has arrived", async () => {
    for (const file of ["clip", "large"]) {
      missing = [file];
      await expect(savePhoto(s, ME, video())).rejects.toThrow("video hasn't finished uploading");
    }
    expect(saved).toHaveLength(0);
    expect((await getReview(s, ME)).photos).toEqual([]);
  });

  it("can be up to 30 seconds long", async () => {
    await savePhoto(s, ME, video({ videoSeconds: 45.1 - 15.1 }));
    expect(saved[0].videoSeconds).toBe(30);
    for (const videoSeconds of [30.01, 0, -1, NaN, Infinity, "6", true]) {
      await expect(savePhoto(s, ME, video({ videoSeconds }))).rejects.toBeInstanceOf(BadRequest);
    }
  });

  it("is added once, and isn't taken for a photo from the same moment", async () => {
    const takenAt = "2026-07-04T18:22:10";
    await savePhoto(s, ME, video({ fingerprint: "a" }));
    expect(await presign(s, ME, { fingerprint: "a", video: true })).toEqual({ duplicate: true });
    const photos = [{ fingerprint: "a", takenAt, video: true }, { fingerprint: "b", takenAt, video: true }, { fingerprint: "c", takenAt }];
    expect((await checkPhotos(s, ME, { photos })).results).toEqual(["added", "similar", "new"]);
  });

  it("gives the other person no hint before the reveal", async () => {
    await savePhoto(s, ME, photo());
    const before = JSON.stringify(await getReview(s, OTHER));
    saved = [];
    await savePhoto(s, ME, video());
    expect(JSON.stringify(await getReview(s, OTHER))).toBe(before);
    expect((await getPreview(s, OTHER)).slides).toEqual([]);
  });

  it("keeps photos free of anything about videos", async () => {
    await savePhoto(s, ME, photo());
    expect(saved[0]).not.toHaveProperty("videoSeconds");
    expect((await getReview(s, ME)).photos[0].videoSeconds).toBeNull();
  });
});

describe("trimming a video that's already here", () => {
  let id: string;
  const placeOf = (url: string) => url.split("/")[1];
  beforeEach(async () => {
    id = (await savePhoto(s, ME, photo({ fingerprint: "v", videoSeconds: 20 })))!.id;
  });

  it("switches to the new files, deletes the old ones, and keeps the details", async () => {
    await editPhoto(s, ME, id, { caption: "Chorus" });
    const place = placeOf((await presignTrim(s, ME, id)).urls.clip);
    expect(place).not.toBe(id);
    expect(removedFiles).toEqual([]);
    const trimmed = await saveTrim(s, ME, id, { videoSeconds: 6 });
    expect(trimmed).toMatchObject({ id, videoSeconds: 6, caption: "Chorus", place: "Portland, Oregon", takenAt: "2026-07-04T18:22:10" });
    expect([trimmed.clipUrl!, trimmed.thumbUrl, trimmed.mediumUrl].map(placeOf)).toEqual([place, place, place]);
    expect(removedFiles).toEqual([id]);
    const { urls } = (await getPreview(s, ME)).slides[0];
    expect([urls.medium, urls.large, urls.clip!].map(placeOf)).toEqual([place, place, place]);

    // Again, and then deleting it: nothing is left behind.
    const second = placeOf((await presignTrim(s, ME, id)).urls.clip);
    await saveTrim(s, ME, id, { videoSeconds: 3 });
    await deletePhoto(s, ME, id);
    expect(removedFiles).toEqual([id, place, second]);
  });

  it("changes nothing when the upload doesn't finish", async () => {
    await expect(saveTrim(s, ME, id, { videoSeconds: 6 })).rejects.toThrow("hasn't finished uploading");
    const abandoned = placeOf((await presignTrim(s, ME, id)).urls.clip);
    missing = ["clip"];
    await expect(saveTrim(s, ME, id, { videoSeconds: 6 })).rejects.toThrow("hasn't finished uploading");
    expect((await getReview(s, ME)).photos[0]).toMatchObject({ videoSeconds: 20, clipUrl: `get:2026/${id}/clip` });
    expect(removedFiles).toEqual([]);
    // Trying again clears away the first try.
    await presignTrim(s, ME, id);
    expect(removedFiles).toEqual([abandoned]);
  });

  it("still succeeds when the old files can't be deleted", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    await presignTrim(s, ME, id);
    s.storage.remove = async () => Promise.reject(new Error("offline"));
    expect(await saveTrim(s, ME, id, { videoSeconds: 6 })).toMatchObject({ videoSeconds: 6 });
  });

  it("only makes a video shorter", async () => {
    await presignTrim(s, ME, id);
    for (const videoSeconds of [20, 25, 31, 0, -1, null, undefined, "6"]) {
      await expect(saveTrim(s, ME, id, { videoSeconds })).rejects.toBeInstanceOf(BadRequest);
    }
    expect(saved[0].videoSeconds).toBe(20);
  });

  it("is only for videos, and only their owner's", async () => {
    for (const email of [OTHER, "nobody@example.com"]) {
      await expect(presignTrim(s, email, id)).rejects.toBeInstanceOf(NotFound);
      await expect(saveTrim(s, email, id, { videoSeconds: 6 })).rejects.toBeInstanceOf(NotFound);
    }
    const still = (await savePhoto(s, ME, photo()))!;
    await expect(presignTrim(s, ME, still.id)).rejects.toThrow("Only videos");
    // Where the files go is never up to the request.
    await presignTrim(s, ME, id);
    await saveTrim(s, ME, id, { videoSeconds: 6, fileId: still.id, pendingFileId: still.id });
    expect(saved[0].fileId).not.toBe(still.id);
  });

  it("works after the reveal, and still counts as the same file", async () => {
    state = { ready: [ME, OTHER], revealedAt: new Date() };
    await presignTrim(s, ME, id);
    await saveTrim(s, ME, id, { videoSeconds: 6 });
    expect(await presign(s, ME, { fingerprint: "v", video: true })).toEqual({ duplicate: true });
  });
});

describe("switching a clip off", () => {
  beforeEach(async () => {
    for (const fingerprint of ["a", "b"]) {
      await savePhoto(s, ME, photo({ fingerprint }));
      await saveClip(s, ME, { fingerprint });
    }
  });
  const clipsInShow = async () => {
    state = { ready: [ME, OTHER], revealedAt: new Date() };
    return (await getShow(s)).slides.map((slide) => !!slide.urls.clip);
  };

  it("leaves that clip out of the show, but keeps it for its owner", async () => {
    const edited = await editPhoto(s, ME, saved[0]._id, { playClip: false });
    expect(edited).toMatchObject({ hasClip: true, playClip: false, clipUrl: expect.stringContaining("/clip"), caption: "Lake" });
    expect(await clipsInShow()).toEqual([false, true]);
    await editPhoto(s, ME, saved[0]._id, { playClip: true });
    expect(await clipsInShow()).toEqual([true, true]);
  });

  it("stays off when the same clip is chosen again", async () => {
    await editPhoto(s, ME, saved[0]._id, { playClip: false });
    expect(await presignClip(s, ME, { fingerprint: "a" })).toEqual({ status: "attached" });
    expect(await saveClip(s, ME, { fingerprint: "a" })).toMatchObject({ playClip: false });
  });

  it("is only for the owner, and only true or false", async () => {
    await expect(editPhoto(s, OTHER, saved[0]._id, { playClip: false })).rejects.toBeInstanceOf(NotFound);
    await expect(editPhoto(s, ME, saved[0]._id, { playClip: "no" })).rejects.toBeInstanceOf(BadRequest);
    expect(await clipsInShow()).toEqual([true, true]);
  });
});

describe("editing and deleting", () => {
  it("changes only what was sent, and clears empty text", async () => {
    const mine = (await savePhoto(s, ME, photo()))!;
    expect(await editPhoto(s, ME, mine.id, { place: "Yosemite" })).toMatchObject({ place: "Yosemite", caption: "Lake" });
    expect(await editPhoto(s, ME, mine.id, { caption: "  ", takenAt: null })).toMatchObject({ caption: null, takenAt: null });
    expect(saved[0]).toMatchObject({ ownerEmail: ME, place: "Yosemite" });
  });

  it("refuses bad or empty changes, and ignores fields nobody may change", async () => {
    const mine = (await savePhoto(s, ME, photo()))!;
    await expect(editPhoto(s, ME, mine.id, { takenAt: "soon" })).rejects.toBeInstanceOf(BadRequest);
    await expect(editPhoto(s, ME, mine.id, { ownerEmail: OTHER })).rejects.toBeInstanceOf(BadRequest);
  });

  it("can't touch the other person's photo, or tell that it exists", async () => {
    const theirs = (await savePhoto(s, OTHER, photo()))!;
    await expect(editPhoto(s, ME, theirs.id, { caption: "mine now" })).rejects.toBeInstanceOf(NotFound);
    await expect(deletePhoto(s, ME, theirs.id)).rejects.toBeInstanceOf(NotFound);
    expect(saved[0].caption).toBe("Lake");
    expect(removedFiles).toEqual([]);
  });

  it("deletes the files and the details", async () => {
    const mine = (await savePhoto(s, ME, photo()))!;
    await deletePhoto(s, ME, mine.id);
    expect(saved).toEqual([]);
    expect(removedFiles).toEqual([mine.id]);
  });
});

describe("getReview", () => {
  it("shows my photos and only a count of the other person's", async () => {
    await savePhoto(s, ME, photo({ caption: "mine" }));
    await savePhoto(s, OTHER, photo({ caption: "secret", place: "Hidden Town" }));
    const review = await getReview(s, ME);
    expect(review.photos.map((p) => p.caption)).toEqual(["mine"]);
    expect(review.otherCount).toBe(1);
    const sent = JSON.stringify(review);
    for (const secret of ["secret", "Hidden Town", OTHER, saved[1]._id]) expect(sent).not.toContain(secret);
  });
});

describe("the reveal", () => {
  const add = async () => {
    await savePhoto(s, ME, photo({ caption: "mine" }));
    await savePhoto(s, OTHER, photo({ caption: "secret", place: "Hidden Town", takenAt: "2026-03-03T03:03:03" }));
  };

  it("needs both people, and leaks nothing before that", async () => {
    await add();
    const theirs = saved[1]._id;
    for (const ready of [[], [ME], [OTHER], [ME, OTHER]]) {
      state = { ready, revealedAt: null };
      await expect(getShow(s)).rejects.toBeInstanceOf(NotRevealed);
      const sent = JSON.stringify(await getReview(s, ME));
      for (const secret of ["secret", "Hidden Town", "2026-03-03", theirs, OTHER]) expect(sent).not.toContain(secret);
    }
  });

  it("won't start until both are ready, and ready can be undone", async () => {
    await expect(startShow(s, ME)).rejects.toThrow("both need to be ready");
    expect(await setReady(s, ME, { ready: true })).toMatchObject({ meReady: true, otherReady: false });
    expect(await getReview(s, OTHER)).toMatchObject({ meReady: false, otherReady: true });
    await setReady(s, OTHER, { ready: true });
    await setReady(s, ME, { ready: false });
    await expect(startShow(s, OTHER)).rejects.toBeInstanceOf(BadRequest);
    expect(state.revealedAt).toBeNull();
  });

  it("shows everyone's photos once started, and can't be undone", async () => {
    await add();
    await setReady(s, ME, { ready: true });
    await setReady(s, OTHER, { ready: true });
    expect(await startShow(s, OTHER)).toMatchObject({ revealed: true });
    expect((await getShow(s)).slides.map((slide) => slide.caption)).toEqual(["mine", "secret"]);
    expect(JSON.stringify(await getShow(s))).not.toContain("@");
    await expect(setReady(s, ME, { ready: false })).rejects.toThrow("already started");
    expect(await startShow(s, ME)).toMatchObject({ revealed: true });
  });

  it("refuses to start with only one contributor, and a bad ready value", async () => {
    await expect(setReady(s, ME, { ready: "yes" })).rejects.toBeInstanceOf(BadRequest);
    s.contributors = [ME];
    state.ready = [ME];
    await expect(startShow(s, ME)).rejects.toThrow("two people");
    expect(await getReview(s, ME)).toMatchObject({ otherReady: false });
  });
});

describe("the preview", () => {
  it("has only my photos, as the show will play them, and changes nothing", async () => {
    await savePhoto(s, ME, photo({ fingerprint: "a", caption: "mine" }));
    await savePhoto(s, ME, photo({ fingerprint: "b", caption: "still" }));
    await savePhoto(s, OTHER, photo({ caption: "secret", place: "Hidden Town" }));
    for (const fingerprint of ["a", "b"]) await saveClip(s, ME, { fingerprint });
    await editPhoto(s, ME, saved[1]._id, { playClip: false, place: "Yosemite" });
    state = { ready: [OTHER], revealedAt: null };
    const before = structuredClone({ saved, state });

    const preview = await getPreview(s, ME);
    expect(Object.keys(preview).sort()).toEqual(["slides", "year"]);
    expect(preview.slides.map(({ caption, place, urls }) => [caption, place, !!urls.clip])).toEqual([
      ["mine", "Portland, Oregon", true],
      ["still", "Yosemite", false],
    ]);
    for (const secret of ["secret", "Hidden Town", saved[2]._id, "@"]) expect(JSON.stringify(preview)).not.toContain(secret);
    expect({ saved, state }).toEqual(before);
    await expect(getShow(s)).rejects.toBeInstanceOf(NotRevealed);

    // The same slides, once it's for real.
    state = { ready: [ME, OTHER], revealedAt: new Date() };
    expect((await getShow(s)).slides.slice(0, 2)).toEqual(preview.slides);
  });

  it("is empty, and no hint, when only the other person has photos", async () => {
    await savePhoto(s, OTHER, photo());
    expect(await getPreview(s, ME)).toEqual({ year: 2026, slides: [] });
  });
});

describe("adding once the show has started", () => {
  const confirmed = { addToStartedShow: true };

  it("is refused until it's confirmed, even partway through an upload", async () => {
    const { id } = (await presign(s, ME, { fingerprint: "a" })) as { id: string };
    await savePhoto(s, ME, photo({ fingerprint: "b" }));
    state = { ready: [ME, OTHER], revealedAt: new Date() };
    for (const unsure of [{}, { addToStartedShow: "true" }, { addToStartedShow: false }]) {
      await expect(presign(s, ME, { fingerprint: "c", ...unsure })).rejects.toBeInstanceOf(ShowStarted);
      await expect(savePhoto(s, ME, photo({ id, fingerprint: "a", ...unsure }))).rejects.toBeInstanceOf(ShowStarted);
      await expect(presignClip(s, ME, { fingerprint: "b", ...unsure })).rejects.toBeInstanceOf(ShowStarted);
      await expect(saveClip(s, ME, { fingerprint: "b", ...unsure })).rejects.toBeInstanceOf(ShowStarted);
    }
    expect(saved).toHaveLength(1);
    expect(saved[0].hasClip).toBeUndefined();

    expect(await presign(s, ME, { fingerprint: "a", ...confirmed })).toMatchObject({ duplicate: false });
    expect(await savePhoto(s, ME, photo({ id, fingerprint: "a", ...confirmed }))).toMatchObject({ id });
    expect(await presignClip(s, ME, { fingerprint: "b", ...confirmed })).toMatchObject({ status: "upload" });
    expect(await saveClip(s, ME, { fingerprint: "b", ...confirmed })).toMatchObject({ hasClip: true });
    expect((await getShow(s)).slides).toHaveLength(2);
  });

  it("isn't needed for files that are already here", async () => {
    await savePhoto(s, ME, photo({ fingerprint: "a" }));
    await saveClip(s, ME, { fingerprint: "a" });
    state = { ready: [ME, OTHER], revealedAt: new Date() };
    expect(await presign(s, ME, { fingerprint: "a" })).toEqual({ duplicate: true });
    expect(await presignClip(s, ME, { fingerprint: "a" })).toEqual({ status: "attached" });
  });

  it("isn't needed to edit or delete", async () => {
    const mine = (await savePhoto(s, ME, photo()))!;
    state = { ready: [ME, OTHER], revealedAt: new Date() };
    expect(await editPhoto(s, ME, mine.id, { caption: "Fixed", playClip: false })).toMatchObject({ caption: "Fixed" });
    await deletePhoto(s, ME, mine.id);
    expect(saved).toEqual([]);
  });
});

describe("another year", () => {
  let next: Services;

  beforeEach(async () => {
    await savePhoto(s, ME, photo({ caption: "mine" }));
    await savePhoto(s, OTHER, photo({ caption: "theirs" }));
    s.reviews.get = async (year) => ({ ready: [], revealedAt: year === 2026 ? new Date() : null });
    next = { ...s, year: 2027 };
    await savePhoto(next, OTHER, photo({ caption: "secret", place: "Hidden Town" }));
  });

  it("stays hidden when an earlier year has been revealed", async () => {
    await expect(getShow(next)).rejects.toBeInstanceOf(NotRevealed);
    expect(await getReview(next, ME)).toEqual({ year: 2027, photos: [], otherCount: 1, meReady: false, otherReady: false, revealed: false });
    for (const sent of [await getShow(s), await getReview(s, ME)]) {
      for (const secret of ["secret", "Hidden Town", saved[2]._id]) expect(JSON.stringify(sent)).not.toContain(secret);
    }
    expect((await getShow(s)).slides.map((slide) => slide.caption)).toEqual(["mine", "theirs"]);
  });

  it("can't be used to change this year's photos", async () => {
    await expect(editPhoto(next, ME, saved[0]._id, { caption: "moved" })).rejects.toBeInstanceOf(NotFound);
    await expect(deletePhoto(next, ME, saved[0]._id)).rejects.toBeInstanceOf(NotFound);
    expect(saved[0].caption).toBe("mine");
    expect(removedFiles).toEqual([]);
  });
});

describe("placeName", () => {
  it("names the town and region, never the street", () => {
    const us = { Locality: "Portland", Region: { Name: "Oregon" }, Country: { Code2: "US", Name: "United States" }, Street: "Main St" };
    expect(placeName(us)).toBe("Portland, Oregon");
    expect(placeName({ Locality: "Lisbon", Country: { Code2: "PT", Name: "Portugal" } })).toBe("Lisbon, Portugal");
    expect(placeName({ Locality: "Singapore", Country: { Code2: "SG", Name: "Singapore" } })).toBe("Singapore");
    expect(placeName(undefined)).toBeNull();
  });
});
