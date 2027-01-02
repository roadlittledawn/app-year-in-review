import { describe, expect, it } from "vitest";
import { isPhoneOrTablet, leaveOutHeic, sortFiles, type Item } from "./pairs";

const file = (name: string, type: string) => ({ name, type });
const names = (files: { name: string }[]) => files.map((f) => f.name);

const details = (seconds: number) => ({ seconds, takenAt: null, lat: null, lng: null });
/** Every clip lasts 3 seconds, except the ones listed here. */
const sort = (files: ReturnType<typeof file>[], lengths: Record<string, number | null> = {}) =>
  sortFiles(files, async ({ name }) => {
    const seconds = name in lengths ? lengths[name] : 3;
    return seconds === null ? null : details(seconds);
  });
const shape = (items: Item<{ name: string }>[]) => items.map(({ file, clip, video }) => [file.name, clip?.name ?? null, video?.seconds ?? null]);

describe("sortFiles", () => {
  it("pairs clips with photos of the same name, whatever the case, and lists everything else", async () => {
    const { items, unsupported } = await sort([
      file("IMG_1.JPG", "image/jpeg"),
      file("IMG_2.png", "image/png"),
      file("img_1.mp4", "video/mp4"),
      file("IMG_2.mov", "video/quicktime"),
      file("IMG_3.MOV", ""),
      file("img_1.mov", "video/quicktime"),
      file("notes.pdf", "application/pdf"),
      file("IMG_3.HEIC", "image/heic"),
      file("IMG_4.heic", ""),
      file(".DS_Store", ""),
    ]);
    expect(shape(items)).toEqual([
      ["IMG_1.JPG", "img_1.mp4", null],
      ["IMG_2.png", "IMG_2.mov", null],
      ["IMG_3.HEIC", "IMG_3.MOV", null],
      ["IMG_4.heic", null, null],
    ]);
    expect(names(unsupported)).toEqual(["notes.pdf"]);
  });

  it("takes a clip as a video when it has no photo, or is too long for a Live Photo", async () => {
    const files = [file("a.mov", "video/quicktime"), file("b.jpg", "image/jpeg"), file("b.mov", "video/quicktime"), file("c.jpg", "image/jpeg"), file("c.mp4", "video/mp4")];
    expect(shape((await sort(files, { "b.mov": 10.5, "c.mp4": 10 })).items)).toEqual([["a.mov", null, 3], ["b.jpg", null, null], ["b.mov", null, 10.5], ["c.jpg", "c.mp4", null]]);
  });

  it("lists a video it can't read, but leaves a photo's clip for the converter to report", async () => {
    const files = [file("a.mov", "video/quicktime"), file("b.jpg", "image/jpeg"), file("b.mov", "video/quicktime")];
    const { items, unsupported } = await sort(files, { "a.mov": null, "b.mov": null });
    expect(shape(items)).toEqual([["b.jpg", "b.mov", null]]);
    expect(names(unsupported)).toEqual(["a.mov"]);
  });
});

describe("leaveOutHeic", () => {
  const items = async () =>
    (await sort([
      file("a.HEIC", "image/heic"), file("a.mov", "video/quicktime"),
      file("b.heif", ""), file("b.mp4", "video/mp4"),
      file("c.jpg", "image/jpeg"), file("c.mov", "video/quicktime"),
      file("d.heic", "image/heic"), file("d.jpg", "image/jpeg"), file("d.mov", "video/quicktime"),
      file("alone.mov", "video/quicktime"),
    ])).items;

  it("leaves HEIC photos and their clips out where they can't be opened, but not videos", async () => {
    const left = await leaveOutHeic(await items(), async () => false);
    expect(shape(left.items)).toEqual([["c.jpg", "c.mov", null], ["d.jpg", "d.mov", null], ["alone.mov", null, 3]]);
    expect(left.heicCount).toBe(3);
  });

  it("keeps everything when any of the first few opens", async () => {
    const all = await items();
    expect(await leaveOutHeic(all, async (photo) => photo.name === "b.heif")).toEqual({ items: all, heicCount: 0 });
  });

  it("tries a few at most, and nothing when there's no HEIC", async () => {
    let tries = 0;
    const never = async () => (tries++, false);
    await leaveOutHeic((await sort(Array.from({ length: 50 }, (_, i) => file(`${i}.heic`, "image/heic")))).items, never);
    expect(tries).toBe(3);
    expect(await leaveOutHeic((await sort([file("a.jpg", "image/jpeg")])).items, never)).toMatchObject({ heicCount: 0 });
    expect(tries).toBe(3);
  });
});

describe("isPhoneOrTablet", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
  it.each([
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5, true],
    ["iPad, which says it's a Mac", mac, 5, true],
    ["Android", "Mozilla/5.0 (Linux; Android 15; Pixel 9)", 5, true],
    ["Mac", mac, 0, false],
    ["Windows with a touch screen", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 10, false],
  ])("%s", (_name, userAgent, maxTouchPoints, expected) => {
    expect(isPhoneOrTablet({ userAgent, maxTouchPoints })).toBe(expected);
  });
});
