import { beforeEach, describe, expect, it, vi } from "vitest";
import { placeName } from "./place";
import { BadRequest, getReview, presign, savePhoto, type Services } from "./service";
import type { PhotoRecord } from "./types";

const ME = "me@example.com";
const OTHER = "other@example.com";
let saved: PhotoRecord[];
let missing: string[];
let s: Services;

beforeEach(() => {
  saved = [];
  missing = [];
  const same = (p: PhotoRecord, q: Pick<PhotoRecord, "year" | "ownerEmail" | "fingerprint">) =>
    p.year === q.year && p.ownerEmail === q.ownerEmail && p.fingerprint === q.fingerprint;
  s = {
    year: 2026,
    repo: {
      listByOwner: async (year, ownerEmail) => saved.filter((p) => p.year === year && p.ownerEmail === ownerEmail),
      countByOthers: async (year, ownerEmail) => saved.filter((p) => p.year === year && p.ownerEmail !== ownerEmail).length,
      hasFingerprint: async (year, ownerEmail, fingerprint) => saved.some((p) => same(p, { year, ownerEmail, fingerprint })),
      insert: async (photo) => {
        if (saved.some((p) => p._id === photo._id || same(p, photo))) return false;
        saved.push(photo);
        return true;
      },
    },
    storage: {
      uploadUrl: async (year, id, size) => `put:${year}/${id}/${size}`,
      viewUrl: async (year, id, size) => `get:${year}/${id}/${size}`,
      exists: async (_year, _id, size) => !missing.includes(size),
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

describe("placeName", () => {
  it("names the town and region, never the street", () => {
    const us = { Locality: "Portland", Region: { Name: "Oregon" }, Country: { Code2: "US", Name: "United States" }, Street: "Main St" };
    expect(placeName(us)).toBe("Portland, Oregon");
    expect(placeName({ Locality: "Lisbon", Country: { Code2: "PT", Name: "Portugal" } })).toBe("Lisbon, Portugal");
    expect(placeName({ Locality: "Singapore", Country: { Code2: "SG", Name: "Singapore" } })).toBe("Singapore");
    expect(placeName(undefined)).toBeNull();
  });
});
