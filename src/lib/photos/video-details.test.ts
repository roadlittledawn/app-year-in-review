import { describe, expect, it } from "vitest";
import { readVideoDetails } from "./video-details";

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const text = (value: string) => [...value].map((c) => c.charCodeAt(0));
const zeros = (n: number) => Array<number>(n).fill(0);
const box = (type: string | number[], ...body: number[][]): number[] => [...u32(body.flat().length + 8), ...(typeof type === "string" ? text(type) : type), ...body.flat()];

const header = (seconds: number, created = 0) => box("mvhd", zeros(4), u32(created), zeros(4), u32(600), u32(seconds * 600), zeros(80));
const apple = (details: Record<string, string>, extra: number[] = []) =>
  box("meta", extra, box("hdlr", zeros(24)), box("keys", zeros(4), u32(Object.keys(details).length), ...Object.keys(details).map((key) => box("mdta", text(`com.apple.quicktime.${key}`)))),
    box("ilst", ...Object.values(details).map((value, i) => box(u32(i + 1), box("data", u32(1), zeros(4), text(value))))));
const file = (...parts: number[][]) => new Blob([new Uint8Array([...box("ftyp", zeros(8)), ...box("mdat", zeros(50)), ...box("moov", ...parts)])]);

const details = { make: "Apple", "location.ISO6709": "+45.5231-122.6765+015.200/", creationdate: "2026-12-31T23:30:00-0800" };

describe("readVideoDetails", () => {
  it("reads an iPhone video's length, local time and location", async () => {
    const expected = { seconds: 12.5, takenAt: "2026-12-31T23:30:00", lat: 45.5231, lng: -122.6765 };
    expect(await readVideoDetails(file(header(12.5, 3_880_562_739), apple(details)))).toEqual(expected);
    // The same, as an MP4 lays it out.
    expect(await readVideoDetails(file(header(12.5), apple(details, zeros(4))))).toEqual(expected);
  });

  it("uses the clock here when only the worldwide time is known", async () => {
    const filmed = new Date(2026, 6, 4, 18, 22, 10);
    const created = (filmed.getTime() - Date.UTC(1904, 0, 1)) / 1000;
    expect(await readVideoDetails(file(header(3, created)))).toEqual({ seconds: 3, takenAt: "2026-07-04T18:22:10", lat: null, lng: null });
  });

  it("leaves out a date or location that makes no sense", async () => {
    const odd = { "location.ISO6709": "+00.0000+000.0000/", creationdate: "soon" };
    expect(await readVideoDetails(file(header(3, 5), apple(odd)))).toEqual({ seconds: 3, takenAt: null, lat: null, lng: null });
  });

  it("gives null for anything that isn't a video", async () => {
    for (const blob of [new Blob([]), new Blob(["hello, this is not a video"]), file(), file(box("mvhd", zeros(5))), file(header(0))]) {
      expect(await readVideoDetails(blob)).toBeNull();
    }
  });
});
