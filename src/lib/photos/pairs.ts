import type { VideoPart } from "./convert-video";
import type { VideoDetails } from "./video-details";

/** "IMG_0007.HEIC" and "IMG_0007.mov" are two halves of the same Live Photo. */
export const baseName = (file: { name: string }) => file.name.replace(/\.[^.]*$/, "").toLowerCase();

export const isMp4 = (file: { type: string }) => file.type === "video/mp4";

/** Apple Photos exports clips as MOV. */
export const isClip = (file: { name: string; type: string }) => isMp4(file) || file.type === "video/quicktime" || /\.mov$/i.test(file.name);

/** What iPhones take. Only Safari can open it. */
export const isHeic = (file: { name: string; type: string }) => /^image\/hei[cf]/.test(file.type) || /\.hei[cf]$/i.test(file.name);

const isPhoto = (file: { name: string; type: string }) => file.type.startsWith("image/") || isHeic(file);

/** One thing to add: a photo, perhaps with its clip, or a video. */
export interface Item<F> {
  file: F;
  /** The moving part of a Live Photo. */
  clip: F | null;
  /** Null for a photo. */
  video: VideoDetails | null;
  /** The part of a video to keep, once chosen. */
  part?: VideoPart;
}

export interface Selection<F> {
  items: Item<F>[];
  /** Files this app can't take. */
  unsupported: F[];
}

/** Live Photo clips last about 3 seconds. Anything longer is a video that happens to share a photo's name. */
const LONGEST_CLIP = 10;

/** Sorts a mixed selection into photos, their clips, and videos. Nothing is dropped without being listed. */
export async function sortFiles<F extends { name: string; type: string }>(
  files: F[],
  readVideo: (file: F) => Promise<VideoDetails | null>,
): Promise<Selection<F>> {
  const names = new Set(files.filter(isPhoto).map(baseName));
  const clips = new Map<string, F>();
  const videos = new Map<F, VideoDetails>();
  const unreadable = new Set<F>();
  // MP4s last, so they replace a MOV of the same name: it's the same clip, already converted.
  for (const file of files.filter(isClip).sort((a, b) => Number(isMp4(a)) - Number(isMp4(b)))) {
    const details = await readVideo(file);
    const hasPhoto = names.has(baseName(file));
    if (details && (!hasPhoto || details.seconds > LONGEST_CLIP)) videos.set(file, details);
    else if (hasPhoto) clips.set(baseName(file), file); // Even when unreadable: converting it will say what's wrong.
    else unreadable.add(file);
  }
  return {
    items: files.flatMap((file): Item<F>[] => {
      if (isPhoto(file)) return [{ file, clip: clips.get(baseName(file)) ?? null, video: null }];
      const video = videos.get(file);
      return video ? [{ file, clip: null, video }] : [];
    }),
    unsupported: files.filter((file) => unreadable.has(file) || (!isClip(file) && !isPhoto(file) && !file.name.startsWith("."))),
  };
}

/**
 * Leaves out the HEIC photos, with their clips, when this browser can't open them. Asks about
 * a few rather than one, in case the first is damaged.
 */
export async function leaveOutHeic<F extends { name: string; type: string }>(
  items: Item<F>[],
  canOpen: (photo: F) => Promise<boolean>,
): Promise<{ items: Item<F>[]; heicCount: number }> {
  const heic = items.filter(({ file }) => isHeic(file));
  for (const { file } of heic.slice(0, 3)) if (await canOpen(file)) return { items, heicCount: 0 };
  return { items: items.filter((item) => !heic.includes(item)), heicCount: heic.length };
}

/**
 * Phones and tablets get a photo-only picker. Offering video there changes what
 * the picker shows, and an iPhone sends only the still of a Live Photo anyway.
 * An iPad calls itself a Mac, but unlike a Mac it has a touch screen.
 */
export function isPhoneOrTablet(device: { userAgent: string; maxTouchPoints: number }): boolean {
  return /iPhone|iPad|iPod|Android/.test(device.userAgent) || (/Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1);
}
