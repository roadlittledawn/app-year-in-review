import { BadRequest, filesOf, playsClip, type AppServices } from "./service";
import type { FamilyLink, FamilyLinksResponse, FamilyShow } from "./types";

/** These find a year only once its show has started, so a link can't exist before the reveal. */
export interface FamilyLinkRepo {
  /** Every revealed year, newest first, with or without a link. */
  list(): Promise<FamilyLink[]>;
  /** Saves this token unless the year already has one. Returns the one it ends up with. */
  create(year: number, token: string): Promise<string | null>;
  /** Saves this token, or none. False when the year isn't revealed. */
  set(year: number, token: string | null): Promise<boolean>;
  /** The year this token opens, or null. */
  findYear(token: string): Promise<number | null>;
}

/** 256 random bits. Knowing it is all it takes to watch, so it must be impossible to guess. */
export const newToken = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

function parseYear(value: string): number {
  if (!/^\d{4}$/.test(value)) throw new BadRequest("year isn't valid");
  return Number(value);
}

const notRevealed = () => new BadRequest("That year's show hasn't started yet");

export async function listFamilyLinks(s: Pick<AppServices, "familyLinks">): Promise<FamilyLinksResponse> {
  return { links: await s.familyLinks.list() };
}

/** Keeps a link that already exists, so both people can press this without breaking the other's. */
export async function createFamilyLink(s: Pick<AppServices, "familyLinks">, yearText: string): Promise<FamilyLink> {
  const year = parseYear(yearText);
  const token = await s.familyLinks.create(year, newToken());
  if (!token) throw notRevealed();
  return { year, token };
}

/** The old link stops working. */
export async function replaceFamilyLink(s: Pick<AppServices, "familyLinks">, yearText: string): Promise<FamilyLink> {
  const year = parseYear(yearText);
  const token = newToken();
  if (!(await s.familyLinks.set(year, token))) throw notRevealed();
  return { year, token };
}

export async function turnOffFamilyLink(s: Pick<AppServices, "familyLinks">, yearText: string): Promise<FamilyLink> {
  const year = parseYear(yearText);
  if (!(await s.familyLinks.set(year, null))) throw notRevealed();
  return { year, token: null };
}

/**
 * The show for someone with the link, who isn't signed in. Null for any link that doesn't work,
 * with no reason given. The year comes from the link, so a link keeps showing its own year.
 */
export async function getFamilyShow(s: Pick<AppServices, "familyLinks" | "repo" | "storage">, token: string): Promise<FamilyShow | null> {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const year = await s.familyLinks.findYear(token);
  if (year === null) return null;
  const photos = await s.repo.listAll(year);
  const slides = await Promise.all(
    // Each field is named, so anything added to a photo later stays private.
    photos.map(async (photo) => {
      const { _id: id, takenAt, caption, place, videoSeconds } = photo;
      const [medium, clip] = await Promise.all([
        s.storage.viewUrl(year, filesOf(photo), "medium"),
        playsClip(photo) ? s.storage.viewUrl(year, filesOf(photo), "clip") : undefined,
      ]);
      return { id, takenAt, caption, place, videoSeconds, urls: { medium, clip } };
    }),
  );
  return { year, slides };
}
