export interface PhotoMetadata {
  takenAt: string | null;
  caption: string | null;
  place: string | null;
  lat: number | null;
  lng: number | null;
}

type Tags = Record<string, unknown>;

/** EXIF "2026:07:04 18:22:10" to "2026-07-04T18:22:10". It stays the local time where the photo was taken. */
export function parseExifDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!m || m[1] === "0000" || m[2] === "00" || m[3] === "00") return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? "00"}`;
}

/** XMP text can be a string, a { lang, value } pair, or a list of them. */
function text(value: unknown): string | null {
  if (Array.isArray(value)) return text(value[0]);
  if (value && typeof value === "object") return text((value as Tags).value);
  return typeof value === "string" ? value.trim() || null : null;
}

const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/**
 * Some newer iPhone HEIC files are laid out in a way exifr can't follow. Their
 * EXIF block is still there, so this finds it: "Exif", two zeros, then a TIFF header.
 */
export function findExifBlock(bytes: Uint8Array): Uint8Array | null {
  for (let i = bytes.indexOf(0x45); i >= 0 && i < bytes.length - 10; i = bytes.indexOf(0x45, i + 1)) {
    const isMarker = bytes[i + 1] === 0x78 && bytes[i + 2] === 0x69 && bytes[i + 3] === 0x66 && !bytes[i + 4] && !bytes[i + 5];
    if (!isMarker) continue;
    const [a, b, c, d] = bytes.subarray(i + 6, i + 10);
    if ((a === 0x4d && b === 0x4d && c === 0 && d === 0x2a) || (a === 0x49 && b === 0x49 && c === 0x2a && d === 0)) {
      return bytes.slice(i + 6);
    }
  }
  return null;
}

const isHeic = (bytes: Uint8Array) => /^ftyp(heic|heix|mif1|msf1|heim|heis)/.test(String.fromCharCode(...bytes.subarray(4, 12)));

async function readTags(source: Blob | Uint8Array): Promise<Record<string, Tags | undefined>> {
  try {
    // Loaded on first use: it looks for Node modules when rendered on the server.
    const { default: exifr } = await import("exifr");
    const options = { tiff: true, exif: true, gps: true, iptc: true, xmp: true, mergeOutput: false, reviveValues: false };
    return (await exifr.parse(source, options)) ?? {};
  } catch {
    return {}; // Unreadable metadata: the photo can still be shown.
  }
}

/** Reads date, caption and location from a photo. A file without metadata gives nulls. */
export async function readMetadata(file: Blob | Uint8Array): Promise<PhotoMetadata> {
  let tags = await readTags(file);
  if (!tags.exif) {
    const bytes = file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : file;
    const block = isHeic(bytes) ? findExifBlock(bytes) : null;
    if (block) tags = { ...tags, ...(await readTags(block)) };
  }
  const { ifd0, exif, gps, iptc, dc, photoshop } = tags;
  const lat = number(gps?.latitude);
  const lng = number(gps?.longitude);
  const hasLocation = lat !== null && lng !== null && !(lat === 0 && lng === 0);
  const town = text(photoshop?.City) ?? text(iptc?.City);
  const region = text(photoshop?.State) ?? text(iptc?.State);
  return {
    takenAt: parseExifDate(exif?.DateTimeOriginal) ?? parseExifDate(exif?.CreateDate),
    caption: text(dc?.description) ?? text(iptc?.Caption) ?? text(ifd0?.ImageDescription),
    place: [town, region].filter(Boolean).join(", ") || null,
    lat: hasLocation ? lat : null,
    lng: hasLocation ? lng : null,
  };
}
