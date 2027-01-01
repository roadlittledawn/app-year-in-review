import { describe, expect, it } from "vitest";
import { checkYears } from "./other-years";

const file = (name: string, takenAt: string | null = null) => ({ name, type: name.endsWith("mp4") ? "video/mp4" : name.endsWith("mov") ? "video/quicktime" : "image/jpeg", takenAt });
type TestFile = ReturnType<typeof file>;
const check = (files: TestFile[], year = 2027) => checkYears(files, year, async (photo) => photo.takenAt);
const names = (files: TestFile[]) => files.map((f) => f.name);

describe("checkYears", () => {
  it("finds photos from other years, right up to midnight on New Year's Eve", async () => {
    const result = await check([
      file("old.jpg", "2026-12-31T23:59:59"),
      file("first.jpg", "2027-01-01T00:00:00"),
      file("last.jpg", "2027-12-31T23:59:59"),
      file("next.jpg", "2028-01-01T00:00:00"),
      file("older.jpg", "2026-02-01T00:00:00"),
      file("undated.jpg"),
    ]);
    expect(result).toMatchObject({ photoCount: 6, otherCount: 3, otherYears: [2026, 2028] });
    expect(names(result.withoutOthers)).toEqual(["first.jpg", "last.jpg", "undated.jpg"]);
  });

  it("leaves a photo's clip out with it, but keeps files that upload reports on", async () => {
    const result = await check([file("a.jpg", "2026-05-05T05:05:05"), file("a.mp4"), file("b.jpg", "2027-05-05T05:05:05"), file("b.mp4"), file("alone.mp4")]);
    expect(names(result.withoutOthers)).toEqual(["b.jpg", "b.mp4", "alone.mp4"]);
  });

  it("keeps a clip that another photo still needs", async () => {
    const result = await check([file("a.jpg", "2026-05-05T05:05:05"), file("a.png", "2027-05-05T05:05:05"), file("a.mp4")]);
    expect(names(result.withoutOthers)).toEqual(["a.png", "a.mp4"]);
  });

  it("leaves out both copies of a clip", async () => {
    const result = await check([file("a.jpg", "2026-05-05T05:05:05"), file("a.mov"), file("a.mp4"), file("b.jpg"), file("b.mov")]);
    expect(names(result.withoutOthers)).toEqual(["b.jpg", "b.mov"]);
  });

  it("finds nothing when every photo fits, or can't be read", async () => {
    const files = Array.from({ length: 30 }, (_, i) => file(`${i}.jpg`, "2027-05-05T05:05:05"));
    expect(await check(files)).toMatchObject({ photoCount: 30, otherCount: 0, otherYears: [], withoutOthers: files });
    expect(await checkYears(files, 2027, () => Promise.reject(new Error("broken")))).toMatchObject({ otherCount: 0 });
  });
});
