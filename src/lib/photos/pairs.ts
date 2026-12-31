/** "IMG_0007.JPG" and "IMG_0007.mp4" are two halves of the same Live Photo. */
export const baseName = (file: { name: string }) => file.name.replace(/\.[^.]*$/, "").toLowerCase();

export const isClip = (file: { type: string }) => file.type === "video/mp4";

/** Matches each clip to the photo with the same name. */
export function pairClips<F extends { name: string; type: string }>(files: F[]): { pairs: { photo: F; clip: F }[]; alone: F[] } {
  const photos = new Map(files.filter((file) => file.type.startsWith("image/")).map((file) => [baseName(file), file]));
  const pairs: { photo: F; clip: F }[] = [];
  const alone: F[] = [];
  for (const clip of files.filter(isClip)) {
    const photo = photos.get(baseName(clip));
    if (photo) pairs.push({ photo, clip });
    else alone.push(clip);
  }
  return { pairs, alone };
}
