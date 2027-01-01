import { baseName, isClip, pairFiles } from "./pairs";

/** A choice of files, and which of its photos weren't taken in the year they're being added to. */
export interface YearCheck<F> {
  files: F[];
  photoCount: number;
  otherCount: number;
  /** The years those photos are from, earliest first. */
  otherYears: number[];
  /** The files without those photos and their clips. */
  withoutOthers: F[];
}

/** Photos without a date, including any that can't be read, count as this year's. */
export async function checkYears<F extends { name: string; type: string }>(
  files: F[],
  year: number,
  readDate: (photo: F) => Promise<string | null>,
): Promise<YearCheck<F>> {
  const { items } = pairFiles(files);
  const others = new Map<F, number>();
  let next = 0;
  const reader = async () => {
    while (next < items.length) {
      const { photo } = items[next++];
      const takenAt = await readDate(photo).catch(() => null); // The upload will report what's wrong with it.
      const taken = takenAt ? Number(takenAt.slice(0, 4)) : year;
      if (taken !== year) others.set(photo, taken);
    }
  };
  await Promise.all(Array.from({ length: 8 }, reader));

  const kept = items.filter(({ photo }) => !others.has(photo)).map(({ photo }) => photo);
  const names = (photos: Iterable<F>) => new Set([...photos].map(baseName));
  const [leftNames, keptNames] = [names(others.keys()), names(kept)];
  return {
    files,
    photoCount: items.length,
    otherCount: others.size,
    otherYears: [...new Set(others.values())].sort((a, b) => a - b),
    // A clip goes with its photo. Two photos can share one, and it stays if either of them does.
    withoutOthers: files.filter((file) => !others.has(file) && !(isClip(file) && leftNames.has(baseName(file)) && !keptNames.has(baseName(file)))),
  };
}
