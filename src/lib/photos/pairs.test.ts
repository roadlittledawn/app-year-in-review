import { describe, expect, it } from "vitest";
import { isPhoneOrTablet, pairFiles } from "./pairs";

const file = (name: string, type: string) => ({ name, type });
const names = (files: { name: string }[]) => files.map((f) => f.name);

describe("pairFiles", () => {
  it("pairs clips with photos of the same name, whatever the case, and lists everything else", () => {
    const { items, unmatched, unsupported } = pairFiles([
      file("IMG_1.JPG", "image/jpeg"),
      file("IMG_2.png", "image/png"),
      file("img_1.mp4", "video/mp4"),
      file("IMG_9.mp4", "video/mp4"),
      file("IMG_2.mov", "video/quicktime"),
      file("IMG_3.MOV", ""),
      file("img_1.mov", "video/quicktime"),
      file("IMG_8.mov", "video/quicktime"),
      file("notes.pdf", "application/pdf"),
      file("IMG_3.HEIC", "image/heic"),
      file("IMG_4.heic", ""),
      file(".DS_Store", ""),
    ]);
    expect(items.map(({ photo, clip }) => [photo.name, clip?.name ?? null])).toEqual([
      ["IMG_1.JPG", "img_1.mp4"],
      ["IMG_2.png", "IMG_2.mov"],
      ["IMG_3.HEIC", "IMG_3.MOV"],
      ["IMG_4.heic", null],
    ]);
    expect(names(unmatched)).toEqual(["IMG_9.mp4", "IMG_8.mov"]);
    expect(names(unsupported)).toEqual(["notes.pdf"]);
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
