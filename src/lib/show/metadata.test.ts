import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { findExifBlock, parseExifDate, readMetadata } from "./metadata";

const base = () => sharp({ create: { width: 40, height: 30, channels: 3, background: "#268" } }).jpeg();

describe("readMetadata", () => {
  it("reads date, location and caption", async () => {
    const jpeg = await base()
      .withExif({
        IFD2: { DateTimeOriginal: "2026:07:04 18:22:10" },
        IFD3: {
          GPSLatitudeRef: "N",
          GPSLatitude: "45/1 30/1 0/1",
          GPSLongitudeRef: "W",
          GPSLongitude: "122/1 45/1 0/1",
        },
      })
      .withXmp(
        `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:description><rdf:Alt><rdf:li xml:lang="x-default">Café by the lake</rdf:li></rdf:Alt></dc:description></rdf:Description></rdf:RDF></x:xmpmeta>`,
      )
      .toBuffer();
    expect(await readMetadata(jpeg)).toEqual({
      takenAt: "2026-07-04T18:22:10",
      caption: "Café by the lake",
      place: null,
      lat: 45.5,
      lng: -122.75,
    });
  });

  it("gives nulls for a photo without metadata, or a file that isn't a photo", async () => {
    const empty = { takenAt: null, caption: null, place: null, lat: null, lng: null };
    expect(await readMetadata(await base().toBuffer())).toEqual(empty);
    expect(await readMetadata(new TextEncoder().encode("not a photo"))).toEqual(empty);
  });
});

describe("parseExifDate", () => {
  it("rejects blank camera dates", () => {
    expect(parseExifDate("0000:00:00 00:00:00")).toBeNull();
    expect(parseExifDate(undefined)).toBeNull();
  });
});

describe("findExifBlock", () => {
  it("finds the block after its marker, and ignores a marker with nothing behind it", () => {
    const bytes = new TextEncoder().encode("ftypheic Exif\0\0nope Exif\0\0MM\0*rest");
    expect(new TextDecoder().decode(findExifBlock(bytes)!)).toBe("MM\0*rest");
    expect(findExifBlock(new TextEncoder().encode("Exif"))).toBeNull();
  });
});
