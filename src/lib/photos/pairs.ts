/** "IMG_0007.JPG" and "IMG_0007.mp4" are two halves of the same Live Photo. */
export const baseName = (file: { name: string }) => file.name.replace(/\.[^.]*$/, "").toLowerCase();

export const isClip = (file: { type: string }) => file.type === "video/mp4";

/** Includes HEIC, which Safari can open. A browser that can't will say so for that photo. */
const isPhoto = (file: { name: string; type: string }) => file.type.startsWith("image/") || /\.hei[cf]$/i.test(file.name);

export interface Selection<F> {
  /** Every photo, with its clip when one was chosen too. */
  items: { photo: F; clip: F | null }[];
  /** Clips with no photo of the same name. */
  unmatched: F[];
  /** Files this app can't take, such as Apple's original .mov clips. */
  unsupported: F[];
}

/** Sorts a mixed selection into photos and their clips. Nothing is dropped without being listed. */
export function pairFiles<F extends { name: string; type: string }>(files: F[]): Selection<F> {
  const clips = new Map(files.filter(isClip).map((file) => [baseName(file), file]));
  const items = files.filter(isPhoto).map((photo) => ({ photo, clip: clips.get(baseName(photo)) ?? null }));
  const names = new Set(items.map(({ photo }) => baseName(photo)));
  return {
    items,
    unmatched: files.filter((file) => isClip(file) && !names.has(baseName(file))),
    unsupported: files.filter((file) => !isClip(file) && !isPhoto(file) && !file.name.startsWith(".")),
  };
}

/**
 * Phones and tablets get a photo-only picker. Offering video there changes what
 * the picker shows, and an iPhone sends only the still of a Live Photo anyway.
 * An iPad calls itself a Mac, but unlike a Mac it has a touch screen.
 */
export function isPhoneOrTablet(device: { userAgent: string; maxTouchPoints: number }): boolean {
  return /iPhone|iPad|iPod|Android/.test(device.userAgent) || (/Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1);
}
