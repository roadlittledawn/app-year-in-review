import type { Item } from "./pairs";
import type { PhotoSize } from "./types";

const OUTPUTS: { size: PhotoSize; longest: number; quality: number }[] = [
  { size: "large", longest: 3840, quality: 0.88 },
  { size: "medium", longest: 2048, quality: 0.85 },
  { size: "thumb", longest: 480, quality: 0.8 },
];

export function fitWithin(width: number, height: number, longest: number) {
  const scale = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Identifies a file by its contents, so the same photo isn't added twice. */
export async function fingerprint(file: File): Promise<string> {
  // Only available on https, so plain-http development falls back to the file's details.
  if (!globalThis.crypto?.subtle) return `file:${file.size}:${file.lastModified}:${file.name}`.slice(0, 300);
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return `sha256:${[...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

const SAMPLE = 1024 * 1024;

/**
 * The same for a video, which may be too large to read whole: its size, and a piece from its
 * start, middle and end.
 */
export async function videoFingerprint(file: File): Promise<string> {
  if (!globalThis.crypto?.subtle || file.size <= 3 * SAMPLE) return fingerprint(file);
  const middle = Math.floor((file.size - SAMPLE) / 2);
  const pieces = new File([0, middle, file.size - SAMPLE].map((start) => file.slice(start, start + SAMPLE)), file.name);
  return `video:${file.size}:${await fingerprint(pieces)}`;
}

export const itemFingerprint = ({ file, video }: Item<File>) => (video ? videoFingerprint(file) : fingerprint(file));

async function open(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function canOpen(file: Blob): Promise<boolean> {
  const url = URL.createObjectURL(file);
  try {
    await open(url);
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Makes the three JPEG sizes, turned upright. Each is drawn from the one before, which is faster. */
export async function resize(file: Blob): Promise<Record<PhotoSize, Blob>> {
  const url = URL.createObjectURL(file);
  const canvases: HTMLCanvasElement[] = [];
  try {
    const image = await open(url).catch(() => {
      throw new Error("This photo couldn't be opened. It may be damaged.");
    });
    let source: CanvasImageSource = image;
    const result = {} as Record<PhotoSize, Blob>;
    for (const { size, longest, quality } of OUTPUTS) {
      const canvas = document.createElement("canvas");
      canvases.push(canvas);
      Object.assign(canvas, fitWithin(image.naturalWidth, image.naturalHeight, longest));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This device ran out of memory. Reload and try again.");
      context.fillStyle = "#fff"; // Behind transparent PNGs, which would turn black.
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (!blob) throw new Error("This photo couldn't be converted.");
      result[size] = blob;
      source = canvas;
    }
    return result;
  } finally {
    URL.revokeObjectURL(url);
    // iPhones have little canvas memory. Shrinking hands it back at once.
    for (const canvas of canvases) canvas.width = canvas.height = 0;
  }
}
