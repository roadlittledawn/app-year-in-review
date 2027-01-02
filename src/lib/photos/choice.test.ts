import { describe, expect, it } from "vitest";
import { applyAnswers, inspectChoice, type PhotoDetails } from "./choice";
import type { PhotoCheck } from "./types";

const type = (name: string) => (name.endsWith("mp4") ? "video/mp4" : name.endsWith("mov") ? "video/quicktime" : "image/jpeg");
const file = (name: string, takenAt: string | null = null, status: PhotoCheck = "new") => ({ name, type: type(name), takenAt, status });
type TestFile = ReturnType<typeof file>;
const names = (files: Iterable<TestFile>) => [...files].map((f) => f.name);

const inspect = (files: TestFile[], year = 2027) =>
  inspectChoice(files, year, async ({ name, takenAt }) => ({ fingerprint: name, takenAt }), async (photos: PhotoDetails[]) =>
    photos.map(({ fingerprint }) => files.find((f) => f.name === fingerprint)!.status));

describe("inspectChoice", () => {
  it("finds photos from other years, right up to midnight on New Year's Eve", async () => {
    const choice = await inspect([
      file("old.jpg", "2026-12-31T23:59:59"),
      file("first.jpg", "2027-01-01T00:00:00"),
      file("last.jpg", "2027-12-31T23:59:59"),
      file("next.jpg", "2028-01-01T00:00:00"),
      file("older.jpg", "2026-02-01T00:00:00"),
      file("undated.jpg"),
    ]);
    expect(names(choice.others)).toEqual(["old.jpg", "next.jpg", "older.jpg"]);
    expect(choice.otherYears).toEqual([2026, 2028]);
    expect(choice.fresh.size).toBe(6);
  });

  it("asks nothing about photos that are already here", async () => {
    const files = [file("a.jpg", "2026-05-05T05:05:05", "added"), file("a.mov"), file("b.jpg", "2027-05-05T05:05:05", "added")];
    const choice = await inspect(files);
    expect([choice.fresh.size, choice.others.size, choice.similar.size]).toEqual([0, 0, 0]);
    // They still go through, so a clip that was missing can be attached.
    expect(applyAnswers(choice, { skipSimilar: true, skipOthers: true })).toEqual({ files, count: 0 });
  });

  it("carries on when a photo can't be read or the check fails", async () => {
    const files = [file("a.jpg", "2026-05-05T05:05:05"), file("b.jpg")];
    const unread = await inspectChoice(files, 2027, () => Promise.reject(new Error("broken")), async () => []);
    expect([unread.fresh.size, unread.others.size]).toEqual([2, 0]);
    const offline = await inspectChoice(files, 2027, async (f) => ({ fingerprint: f.name, takenAt: f.takenAt }), () => Promise.reject(new Error("offline")));
    expect([offline.fresh.size, names(offline.others), offline.similar.size]).toEqual([2, ["a.jpg"], 0]);
  });
});

describe("applyAnswers", () => {
  it("uploads what the answers leave, with each photo's clip", async () => {
    const choice = await inspect([
      file("new.jpg", "2027-05-05T05:05:05"), file("new.mov"),
      file("twin.jpg", "2027-06-06T06:06:06", "similar"), file("twin.mov"), file("twin.mp4"),
      file("old.jpg", "2026-05-05T05:05:05"), file("old.mov"),
      file("both.jpg", "2026-07-07T07:07:07", "similar"),
      file("here.jpg", "2027-01-01T01:01:01", "added"),
      file("alone.mov"),
    ]);
    const after = (skipSimilar: boolean, skipOthers: boolean) => {
      const { files, count } = applyAnswers(choice, { skipSimilar, skipOthers });
      return [count, names(files).join(" ")];
    };
    expect(after(true, true)).toEqual([1, "new.jpg new.mov here.jpg alone.mov"]);
    expect(after(true, false)).toEqual([2, "new.jpg new.mov old.jpg old.mov here.jpg alone.mov"]);
    expect(after(false, true)).toEqual([2, "new.jpg new.mov twin.jpg twin.mov twin.mp4 here.jpg alone.mov"]);
    expect(after(false, false)).toEqual([4, names(choice.files).join(" ")]);
  });

  it("keeps a clip that another photo still needs", async () => {
    const choice = await inspect([file("a.jpg", "2026-05-05T05:05:05"), file("a.png", "2027-05-05T05:05:05"), file("a.mov")]);
    expect(names(applyAnswers(choice, { skipSimilar: true, skipOthers: true }).files)).toEqual(["a.png", "a.mov"]);
  });
});
