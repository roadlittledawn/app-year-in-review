import { pairFiles, withoutPhotos } from "./pairs";
import type { PhotoCheck } from "./types";

/** What's worth asking about a choice of files, before any of it uploads. */
export interface Choice<F> {
  files: F[];
  /** Photos that aren't here yet. Only these are asked about. */
  fresh: Set<F>;
  /** Those taken in another year. */
  others: Set<F>;
  /** The years they're from, earliest first. */
  otherYears: number[];
  /** Those with the same date and time as a photo that's already here. */
  similar: Set<F>;
}

export interface PhotoDetails {
  fingerprint: string;
  takenAt: string | null;
}

/** Photos without a date, including any that can't be read, count as this year's. */
export async function inspectChoice<F extends { name: string; type: string }>(
  files: F[],
  year: number,
  read: (photo: F) => Promise<PhotoDetails>,
  check: (photos: PhotoDetails[]) => Promise<PhotoCheck[]>,
): Promise<Choice<F>> {
  const photos = pairFiles(files).items.map(({ photo }) => photo);
  const details: (PhotoDetails | null)[] = photos.map(() => null);
  let next = 0;
  const reader = async () => {
    while (next < photos.length) {
      const position = next++;
      details[position] = await read(photos[position]).catch(() => null); // The upload will report what's wrong with it.
    }
  };
  await Promise.all(Array.from({ length: 6 }, reader));

  const readable = details.flatMap((detail, position) => (detail ? [{ photo: photos[position], detail }] : []));
  // Only advice: without an answer, the upload itself still refuses an identical file.
  const answers = readable.length > 0 ? await check(readable.map(({ detail }) => detail)).catch(() => []) : [];

  const fresh = new Set(photos);
  const similar = new Set<F>();
  const others = new Map<F, number>();
  readable.forEach(({ photo, detail }, position) => {
    if (answers[position] === "added") return void fresh.delete(photo);
    if (answers[position] === "similar") similar.add(photo);
    const taken = detail.takenAt ? Number(detail.takenAt.slice(0, 4)) : year;
    if (taken !== year) others.set(photo, taken);
  });
  return { files, fresh, others: new Set(others.keys()), otherYears: [...new Set(others.values())].sort((a, b) => a - b), similar };
}

export interface Answers {
  skipSimilar: boolean;
  skipOthers: boolean;
}

/** The files to upload after the person has answered, and how many new photos that adds. */
export function applyAnswers<F extends { name: string; type: string }>(choice: Choice<F>, { skipSimilar, skipOthers }: Answers) {
  const skipped = new Set([...(skipSimilar ? choice.similar : []), ...(skipOthers ? choice.others : [])]);
  return { files: withoutPhotos(choice.files, skipped), count: [...choice.fresh].filter((photo) => !skipped.has(photo)).length };
}
