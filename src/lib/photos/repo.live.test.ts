import { afterAll, describe, expect, it } from "vitest";
import { database, mongoPhotoRepo as repo } from "./repo";
import type { PhotoRecord } from "./types";

// Runs only against the test database: MONGODB_URI=… MONGODB_DB=yearinreview-test npm test
const live = !!process.env.MONGODB_URI && process.env.MONGODB_DB === "yearinreview-test";
const YEAR = 1900; // Kept apart from anything else in the test database.

describe.runIf(live)("mongoPhotoRepo", () => {
  afterAll(async () => void (await (await database()).collection("photos").deleteMany({ year: YEAR })));

  it("saves once, and keeps each person's photos apart", async () => {
    const make = (ownerEmail: string, fingerprint: string): PhotoRecord => ({
      _id: crypto.randomUUID(), year: YEAR, ownerEmail, fingerprint,
      takenAt: null, caption: null, place: null, lat: null, lng: null, createdAt: new Date(),
    });
    expect(await repo.insert(make("a@x.com", "one"))).toBe(true);
    expect(await repo.insert(make("a@x.com", "one"))).toBe(false);
    expect(await repo.insert(make("b@x.com", "one"))).toBe(true);
    expect((await repo.listByOwner(YEAR, "a@x.com")).map((p) => p.ownerEmail)).toEqual(["a@x.com"]);
    expect(await repo.countByOthers(YEAR, "a@x.com")).toBe(1);
    expect(await repo.hasFingerprint(YEAR, "a@x.com", "one")).toBe(true);
    expect(await repo.hasFingerprint(YEAR, "a@x.com", "two")).toBe(false);

    const [{ _id }] = await repo.listByOwner(YEAR, "a@x.com");
    expect(await repo.update(YEAR, "b@x.com", _id, { caption: "no" })).toBeNull();
    expect(await repo.update(YEAR, "a@x.com", _id, { caption: "yes" })).toMatchObject({ caption: "yes" });
    expect(await repo.findByFingerprint(YEAR, "a@x.com", "one")).toMatchObject({ _id });
    expect(await repo.markClip(YEAR, "b@x.com", _id)).toBeNull();
    expect(await repo.markClip(YEAR, "a@x.com", _id)).toMatchObject({ hasClip: true, caption: "yes" });
    expect(await repo.insert({ ...make("a@x.com", "video"), hasClip: true, videoSeconds: 6.5 })).toBe(true);
    expect(await repo.findByFingerprint(YEAR, "a@x.com", "video")).toMatchObject({ hasClip: true, videoSeconds: 6.5 });
    expect(await repo.find(YEAR, "b@x.com", _id)).toBeNull();
    expect(await repo.find(YEAR, "a@x.com", _id)).toMatchObject({ caption: "yes" });
    await repo.setPendingFiles(YEAR, "b@x.com", _id, "not theirs");
    await repo.setPendingFiles(YEAR, "a@x.com", _id, "new");
    expect(await repo.usePendingFiles(YEAR, "a@x.com", _id, "older", 3)).toBeNull();
    expect(await repo.usePendingFiles(YEAR, "b@x.com", _id, "new", 3)).toBeNull();
    const switched = await repo.usePendingFiles(YEAR, "a@x.com", _id, "new", 3);
    expect(switched).toMatchObject({ fileId: "new", videoSeconds: 3, caption: "yes" });
    expect(switched).not.toHaveProperty("pendingFileId");
    expect(await repo.remove(YEAR, "b@x.com", _id)).toBe(false);
    expect(await repo.remove(YEAR, "a@x.com", _id)).toBe(true);
  }, 30_000);
});
